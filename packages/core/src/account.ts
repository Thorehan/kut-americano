/**
 * Hesap ve bulut profil (İstişare §15 Faz 3). Sunucudan bağımsız saf mantık: Cloudflare
 * Worker (her hesap bir Durable Object) ve yerel Node sunucusu aynı işleyiciyi kullanır.
 *
 * Kimlik: anonim hesap. İstemci ilk açılışta hesap ister; sunucu rastgele bir kimlik (id) ve
 * gizli anahtar üretir, anahtarın yalnız SHA-256 özetini saklar. İstemci "id.anahtar"
 * jetonunu cihazda tutar ve her istekte Authorization: Bearer ile gönderir.
 *
 * Uç noktalar (JSON):
 *   POST   /v1/account  → 201 { id, token, rev: 0 }
 *   GET    /v1/profile  → 200 { profile, rev, updatedAt }
 *   PUT    /v1/profile  { profile, baseRev } → 200 { rev } · 409 { profile, rev } (sunucudaki daha yeni)
 *   DELETE /v1/account  → 200 { ok: true }  (tüm veri kalıcı olarak silinir)
 *   POST   /v1/redeem   { code } → 200 { reward, already? } · 404 geçersiz · 429 çok deneme
 *   GET    /v1/pass     → 200 { pass }  (§72 B; profil yanıtında da var)
 *   POST   /v1/pass/claim { lane: 'free', tier } → 200 { reward, pass, already? } · 403 ulaşılmadı / pass yolu
 */
import { REDEEM_CODES, REDEEM_LOCK_MS, REDEEM_MAX_FAILS, normalizeRedeemCode } from './redeem';
import { TESTER_REVOKED_TEXT, isTesterRecord } from './spectate';
import { cleanPublicCard, type PublicCard, type SocialData } from './social';
import { grantsView, type ReferralData } from './referral';
import { applyPassEvents, claimPass, passOf, passView, type PassData, type PassEvents } from './pass';

export interface AccountRecord {
  secretHash: string;
  profile: unknown;
  rev: number;
  createdAt: number;
  updatedAt: number;
  /** Kullanılan hediye kodlarının özetleri. */
  redeemed?: string[];
  /** Yanlış kod denemeleri (kaba denemeye karşı). */
  redeemFails?: { count: number; since: number };
  /** Arkadaşlar (§54 K8; sunucunun yönettiği, profilden ayrı). */
  social?: SocialData;
  /** Herkese açık özet: profil yazılırken istemcinin gönderdiği `card` (arkadaş listesinde görünür). */
  card?: PublicCard | null;
  /** Ad dizinindeki oyun adı (§61): anahtar, görünen ad, son seçilmiş değişiklik zamanı (0: hiç). */
  nameReg?: NameReg;
  /** Ad daha eski bir hesaba geçti (anahtar): istemci bir kez ücretsiz YENİ AD SEÇ gösterir. */
  nameLost?: string;
  /** Bırakılacak eski ad anahtarı (ad değişimi yarıda kesildiyse sonra tamamlanır). */
  nameFree?: string;
  /** §65: yapımcı test yetkisini kaldırdı (hesap silinmez; kod yeniden girilince reddedilir). */
  testerRevoked?: { at: number };
  /** Test oyuncusu dizinine son yazım (K10): ne zaman, hangi adla. */
  testerDir?: { at: number; name: string };
  /** Sahip: test oyuncusu listesine son bakış (K10; bundan sonra katılanlar YENİ). */
  ownerSeenAt?: number;
  /** §64 kuru sayım: kayıtlı ad bugünkü süzgece takıldı (yalnız sayım; ad değişmez). */
  nameAudit?: { name: string; at: number };
  /** §61 Faz B: davet ödülü (online oyun sayacı, davet eden / bekleyen davetler, bekleyen ödüller). */
  referral?: ReferralData;
  /** §72 B Küt Pass: bu ayın ilerlemesi (profilin dışında: eski istemcinin profil yazımı silemez). */
  pass?: PassData;
  /** §72 B: pass'ten kazanılmış eşyalar (kalıcı; istemci açılışta sahipliğe ekler). */
  passItems?: string[];
  /** N40: yapımcının yaptığı hesap silmelerinin kaydı (yalnız yapımcı hesabında; tam kimlik yazılmaz). */
  ownerLog?: OwnerLogEntry[];
}

/** Yapımcı işlem kaydı satırı (N40). */
export interface OwnerLogEntry {
  at: number;
  op: 'accountRemove';
  name: string;
  /** Kısa kimlik (K-XXXX). */
  short: string;
}

export interface NameReg {
  key: string;
  display: string;
  at: number;
}

/** Tek bir hesabın deposu (Durable Object'in kendi deposu ya da bellekteki bir kayıt). */
export interface AccountStore {
  load(): Promise<AccountRecord | null>;
  save(r: AccountRecord): Promise<void>;
  wipe(): Promise<void>;
}

export interface ApiResult {
  status: number;
  body: unknown;
}

/** Profil JSON'u için üst sınır (bayt). */
export const MAX_PROFILE_BYTES = 64 * 1024;
const ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';

function randomString(len: number, alphabet = ID_ALPHABET): string {
  const b = new Uint8Array(len);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => alphabet[x % alphabet.length]).join('');
}

/** Yeni hesap kimliği ve gizli anahtar. */
export function newAccountCredentials(): { id: string; secret: string } {
  return { id: 'k' + randomString(19), secret: randomString(40, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') };
}

export function isAccountId(id: string): boolean {
  return /^k[a-z2-9]{19}$/.test(id);
}

/** "Bearer id.anahtar" → { id, secret } */
export function parseToken(auth: string | null | undefined): { id: string; secret: string } | null {
  const m = /^Bearer\s+(k[a-z2-9]{19})\.([A-Za-z0-9]{20,80})$/.exec(auth?.trim() ?? '');
  return m ? { id: m[1], secret: m[2] } : null;
}

export async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
}

/** Kayıttaki anahtar özeti bu anahtarla eşleşiyor mu. */
export async function secretMatches(rec: AccountRecord, secret: string): Promise<boolean> {
  return sameHash(rec.secretHash, await sha256Hex(secret));
}

/** Sabit süreli karşılaştırma (zamanlama ile anahtar tahmini olmasın). */
function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const err = (status: number, message: string): ApiResult => ({ status, body: { error: message } });

/** Yeni hesap kaydı (kimlik ve anahtar çağıran tarafından üretilir; depo boş olmalı). */
export async function createAccount(store: AccountStore, id: string, secret: string, now = Date.now()): Promise<ApiResult> {
  if (await store.load()) return err(409, 'Hesap zaten var.');
  await store.save({ secretHash: await sha256Hex(secret), profile: null, rev: 0, createdAt: now, updatedAt: now });
  return { status: 201, body: { id, token: `${id}.${secret}`, rev: 0 } };
}

export type AccountOp = 'get' | 'put' | 'delete' | 'redeem' | 'tester' | 'pass' | 'passClaim';

/** §72 B: kaydın pass görünümü (ay değiştiyse sıfırlanmış hâli; yazmaz). */
export function passViewOf(rec: AccountRecord, now: number) {
  return passView(passOf(rec.pass, now), rec.passItems ?? [], now);
}

/** Kimliği doğrulanmış istekler: profil oku/yaz, hesabı sil. */
export async function accountRequest(
  store: AccountStore,
  op: AccountOp,
  secret: string,
  body: unknown,
  now = Date.now(),
  /** Silmeden önce (arkadaşlara haber, kodu bırakma); hata silmeyi durdurmaz. */
  beforeDelete?: (rec: AccountRecord) => Promise<void>,
  /** Profil yazıldıktan sonra (§61 ad eşitlemesi); dönen alanlar yanıta eklenir. */
  afterPut?: (body: Record<string, unknown>) => Promise<Record<string, unknown>>,
): Promise<ApiResult> {
  const rec = await store.load();
  if (!rec || !sameHash(rec.secretHash, await sha256Hex(secret))) return err(401, 'Hesap bulunamadı.');
  // §64 R1: oda koltuğu için kayıtlı oyun adı da döner (istemcinin gönderdiği adın yerine)
  if (op === 'tester') return { status: 200, body: { tester: isTesterRecord(rec), ...(rec.nameReg ? { name: rec.nameReg.display } : {}) } };
  if (op === 'get')
    return {
      status: 200,
      // §64 R2: test oyuncusu mu (hesap kaydındaki kod; istemci yerel işaretini buna göre düzeltir)
      body: { profile: rec.profile, rev: rec.rev, updatedAt: rec.updatedAt, tester: isTesterRecord(rec), ...(rec.nameReg ? { name: rec.nameReg.display } : {}), ...(rec.nameLost !== undefined ? { nameLost: true } : {}), ...(rec.referral?.grants?.length ? { grants: grantsView(rec) } : {}), pass: passViewOf(rec, now) },
    };
  if (op === 'pass') return { status: 200, body: { pass: passViewOf(rec, now) } };
  if (op === 'passClaim') {
    const b = (body ?? {}) as { lane?: unknown; tier?: unknown };
    const r = claimPass(passOf(rec.pass, now), rec.passItems ?? [], b.lane, b.tier);
    if (!r.ok) return err(r.status, r.error);
    if (!r.already) await store.save({ ...rec, pass: r.pass, passItems: r.items });
    return { status: 200, body: { reward: r.reward, pass: passView(r.pass, r.items, now), ...(r.already ? { already: true } : {}) } };
  }
  if (op === 'delete') {
    await beforeDelete?.(rec).catch(() => {});
    await store.wipe();
    return { status: 200, body: { ok: true } };
  }
  if (op === 'redeem') {
    const fails = rec.redeemFails && now - rec.redeemFails.since < REDEEM_LOCK_MS ? rec.redeemFails : { count: 0, since: now };
    if (fails.count >= REDEEM_MAX_FAILS) return err(429, 'Çok fazla yanlış deneme — biraz sonra tekrar dene.');
    const code = normalizeRedeemCode(String((body as { code?: unknown } | null)?.code ?? ''));
    const hash = await sha256Hex(code);
    const entry = code.length >= 6 ? REDEEM_CODES.find((c) => c.hash === hash) : undefined;
    if (!entry) {
      await store.save({ ...rec, redeemFails: { count: fails.count + 1, since: fails.since } });
      return err(404, 'Kod geçersiz.');
    }
    // §65: yapımcı kaldırdıysa test kodu geri getirmez ("zaten kullanılmış" yanıtından ÖNCE kesilir,
    // yoksa istemci test işaretini geri yakar); sayılmaz, deneme hakkından düşmez
    if (entry.reward.tester && rec.testerRevoked) return err(403, TESTER_REVOKED_TEXT);
    // zaten kullanılmış: ödül yeniden bildirilir (istemci yalnız kalıcı işaretleri geri yükler, KP tekrar verilmez)
    if (rec.redeemed?.includes(hash)) return { status: 200, body: { reward: entry.reward, already: true } };
    await store.save({ ...rec, redeemed: [...(rec.redeemed ?? []), hash], redeemFails: undefined });
    return { status: 200, body: { reward: entry.reward } };
  }
  const b = body as { profile?: unknown; baseRev?: unknown; card?: unknown; passEvents?: PassEvents } | null;
  if (!b || typeof b.profile !== 'object' || b.profile === null || Array.isArray(b.profile)) return err(400, 'Geçersiz profil.');
  if (JSON.stringify(b.profile).length > MAX_PROFILE_BYTES) return err(413, 'Profil çok büyük.');
  const baseRev = typeof b.baseRev === 'number' ? b.baseRev : -1;
  // başka bir cihaz daha yeni bir sürüm yazmış: istemci önce onu almalı
  if (baseRev < rec.rev) return { status: 409, body: { profile: rec.profile, rev: rec.rev } };
  // §54 K8: istemci herkese açık özeti de gönderir (eski istemci göndermez; eski kart kalır)
  const card = b.card === undefined ? rec.card : (cleanPublicCard(b.card) ?? rec.card);
  // §72 B: pass olayları aynı yazmayla (eski istemci göndermez; pass alanına dokunulmaz)
  const pass = b.passEvents ? applyPassEvents(passOf(rec.pass, now), b.passEvents, now) : rec.pass;
  const next: AccountRecord = { ...rec, profile: b.profile, rev: rec.rev + 1, updatedAt: now, ...(card ? { card } : {}), ...(pass ? { pass } : {}) };
  await store.save(next);
  const extra = afterPut ? await afterPut(b as Record<string, unknown>).catch(() => ({})) : {};
  return { status: 200, body: { ...extra, rev: next.rev, tester: isTesterRecord(next), pass: passViewOf(next, now) } };
}

/** Bellekte hesap deposu (yerel geliştirme sunucusu ve testler için). */
export function memoryAccounts() {
  const map = new Map<string, AccountRecord>();
  return {
    map,
    store(id: string): AccountStore {
      return {
        load: async () => map.get(id) ?? null,
        save: async (r) => void map.set(id, r),
        wipe: async () => void map.delete(id),
      };
    },
  };
}

/**
 * HTTP isteğini (yol, yöntem, başlıklar, gövde) hesap işlemine çevirir. Worker'da her hesap
 * ayrı bir Durable Object olduğundan, depo `storeFor(id)` ile seçilir.
 */
export async function routeAccountApi(
  method: string,
  path: string,
  auth: string | null,
  body: unknown,
  storeFor: (id: string) => AccountStore,
  now = Date.now(),
): Promise<ApiResult | null> {
  if (path === '/v1/account' && method === 'POST') {
    const { id, secret } = newAccountCredentials();
    return createAccount(storeFor(id), id, secret, now);
  }
  const isProfile = path === '/v1/profile' && (method === 'GET' || method === 'PUT');
  const isDelete = path === '/v1/account' && method === 'DELETE';
  const isRedeem = path === '/v1/redeem' && method === 'POST';
  const pass = passOpOf(method, path);
  if (!isProfile && !isDelete && !isRedeem && !pass) return null;
  const tok = parseToken(auth);
  if (!tok) return err(401, 'Giriş gerekli.');
  return accountRequest(storeFor(tok.id), pass ?? (isRedeem ? 'redeem' : isDelete ? 'delete' : method === 'GET' ? 'get' : 'put'), tok.secret, body, now);
}

/** §72 B: pass uçları → işlem (Worker ve yerel sunucu aynı eşlemeyi kullanır). */
export function passOpOf(method: string, path: string): 'pass' | 'passClaim' | null {
  if (path === '/v1/pass' && method === 'GET') return 'pass';
  if (path === '/v1/pass/claim' && method === 'POST') return 'passClaim';
  return null;
}
