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
import type { OdulSayaci } from './odulSinir';
import { type KpDefteri, type KpFisi, KP_FIS_PASS, kpFisEkle, kpFisKapat, kpKapananlar, kpYaz, passFisId } from './kpDefter';
import { REDEEM_CODES, REDEEM_LOCK_MS, REDEEM_MAX_FAILS, normalizeRedeemCode, type RedeemReward } from './redeem';
import { TESTER_MARK, TESTER_REVOKED_TEXT, isTesterRecord } from './spectate';
import { TEST_LIMITS, TOO_MANY, addTry, testCodeMatches, testPassMatches, triesLeft, type TestSecrets, type TryCount } from './testGate';
import { passIfadeleri } from './emotes';
import { passYuzleri, yuzAcik } from './yuzler';
import { cleanPublicCard, type PublicCard, type SocialData } from './social';
import { grantsView, pruneReferral, type ReferralData } from './referral';
import { addMail, applyOffline, closeReceipts, mailView, type MailData, type OfflineDay } from './posta';
import { ciftOkeyCard, ciftOkeyOn } from './ciftOkey';
import type { GizlilikKaydi } from './gizlilikKayit';
import type { OyunSayilari } from './oyunSayi';
import type { SayacIsareti } from './sayac';
import { type IlkAyar, type IlkData, ilkField, ilkHak } from './ilkOdul';
import { type UcretliAyar, type UcretliPassData, ucretliAcik, ucretliAl, ucretliSahip, ucretliSuz, ucretliTest, ucretliView } from './ucretliPass';
import { applyPassEvents, claimPass, eksikEsyalar, passOf, passView, type PassData, type PassEvents, type PassView } from './pass';
import { type ParcaAyar, type ParcaData, karsilamaKutusu, parcaField, parcaYaz, passKutuId, passKutuKademe, passKutulari } from './parca';
import type { AuthData } from './auth';
import { masaView, type MasaData } from './masa';
import { seriCard, seriView, type SeriData } from './seri';
import type { GorulmeData } from './hareketsiz';
import type { GuestData } from './misafir';
import type { DestekData } from './destek';
import type { HazirData } from './hazirmesaj';
import { DEFAULT_NAME_RE } from './nametext';
import { closeGiftDebits, type GiftDebit } from './gifts';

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
  /** Rozet sayaçları (yalnız sunucu yazar): arkadaşla biten online oyun, ödenen hediye. */
  counts?: { friendGames?: number; gifts?: number };
  /** Online masa kilidinin sayaçları: online XP, masa başına oyun / galibiyet (yalnız sunucu yazar). */
  masa?: MasaData;
  /** Görünen galibiyet serisi (seri.ts; yalnız sunucu yazar). */
  seri?: SeriData;
  /** Oda oyunlarının ve botlarla dolan online oyunların günlük ödül sayacı (odulSinir.ts). Yalnız sunucu yazar; ayar kapalıyken oluşmaz. */
  odul?: OdulSayaci;
  /** KP hareketleri (kpDefter.ts): yalnız kayıt, bakiye değildir. Yalnız sunucu yazar; ayar kapalıyken oluşmaz. */
  kpDefter?: KpDefteri;
  /** Cihaza ulaşmamış olabilecek KP (kpDefter.ts): profile işlenince kapanır. */
  kpFis?: KpFisi[];
  /** Misafirin sayılan online maçları (yalnız MISAFIR_MAC açıkken yazılır). */
  guest?: GuestData;
  /** Misafir hesabın son açılışı ve silme uyarısı (hareketsiz.ts); kayıtlı hesapta durmaz. */
  gorulme?: GorulmeData;
  /** Yanlış test şifresi denemeleri (yalnız test oyuncusunda). */
  passFails?: TryCount;
  /** Arkadaşlar (§54 K8; sunucunun yönettiği, profilden ayrı). */
  social?: SocialData;
  /** Herkese açık özet: profil yazılırken istemcinin gönderdiği `card` (arkadaş listesinde görünür). */
  card?: PublicCard | null;
  /** Ad dizinindeki oyun adı (§61): anahtar, görünen ad, son seçilmiş değişiklik zamanı (0: hiç). */
  nameReg?: NameReg;
  /** Ad daha eski bir hesaba geçti (anahtar): istemci bir kez ücretsiz YENİ AD SEÇ gösterir. */
  nameLost?: string;
  /** Yapımcının geri aldığı adlar (anahtar): bu hesap yeniden seçemez. */
  nameBan?: string[];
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
  /** Küt Pass'in ücretli yolu, ay başına (ucretliPass.ts). Yalnız sunucu yazar; özellik kapalıyken oluşmaz. */
  paidPass?: UcretliPassData;
  /** İlk oyuncu ödülü (ilkOdul.ts). Yalnız sunucu yazar; program kapalıyken oluşmaz. */
  ilk?: IlkData;
  /** Gizlilik bilgilendirmesi görüldü: yalnız metnin sürümü ve zaman (gizlilikKayit.ts). Onay değildir. */
  gizlilik?: GizlilikKaydi;
  /** Günlük sayaçların işareti (sayac.ts): son sayılan ve son oynanan gün. Yalnız sunucu yazar; ayar kapalıyken oluşmaz. */
  sayac?: SayacIsareti;
  /** Maç Ara maçlarının günlük sayıları (oyunSayi.ts; son 30 gün). Yalnız sunucu yazar; ayar kapalıyken oluşmaz. */
  oyunSayi?: OyunSayilari;
  /** Parça kutuları (parca.ts): parçalar, bekleyen kutular, birleştirilen eşyalar. Yalnız sunucu yazar; özellik kapalıyken oluşmaz. */
  parca?: ParcaData;
  /** Posta kutusu: hesaba özel mesajlar ve alınmış genel ödüller (bkz. posta.ts). */
  mail?: MailData;
  /** Hediyeler: gönderilmiş ama istemcinin henüz profilde kapatmadığı hediyelerin KP'si (gifts.ts). */
  giftDebits?: GiftDebit[];
  /** Çift okey rozetinin bittiği an (yalnız sunucu yazar; geçmişte kaldıysa rozet yok). */
  ciftOkey?: number;
  /** Çift Eli'nde kazanılan (mor) rozetin bittiği an; süren rozet bu an geçene kadar mor çizilir. Yalnız sunucu yazar. */
  ciftOkeyMor?: number;
  /** Son bir günde yapımcıya yazdıkları ve bildirimleri (yalnız sıklık sınırı için; içerik ve hedef yazılmaz). */
  destek?: DestekData;
  /** Arkadaşlarla hazır mesajlar (30 gün). */
  hazir?: HazirData;
  /** K36: son günlerin kutuya yazılmış internetsiz bot oyunu KP'si (gün başına; tekrar gelen paket eklemez). */
  offline?: OfflineDay[];
  /** N40: yapımcının işlem kaydı: hesap silme, genel mesaj (yalnız yapımcı hesabında; hesap adı ve kimliği yazılmaz). */
  ownerLog?: OwnerLogEntry[];
  /** Giriş sistemi: kullanıcı adı, parola özeti, e-posta, oturumlar, bekleyen kodlar (bayrak kapalıyken hiç oluşmaz). */
  auth?: AuthData;
  /** Oyun adı seçimi (yalnız kayıtlı hesapta): önerilen adla geçti / kendi adını seçti. Yoksa henüz sorulmadı. */
  nick?: 'suggested' | 'chosen';
  /** Adres taşıma (adresTasima.ts; yalnız ADRES_TASIMA açıkken başlar). */
  tasi?: TasiData;
  /** Son taşımada kapanan anahtarın özeti: eski sayfaya "taşındı" denebilsin diye. */
  tasindi?: string;
}

export interface TasiData {
  /** Kodun özeti ve geçerlilik sonu. */
  k: string;
  until: number;
  /** Taşınılan sayfanın anahtarının özeti. */
  h?: string;
  /** Yeni anahtarın ilk kullanıldığı an: eski anahtar o anda kapandı. */
  bitti?: number;
}

/** Yapımcı işlem kaydı satırı (N40). Hesap işlemlerinde yalnız tür ve zaman: hangi hesap olduğu yazılmaz. */
export interface OwnerLogEntry {
  at: number;
  op: 'accountRemove' | 'posta' | 'postaOff' | 'kutuYanit' | 'kutuAd';
  /** Genel mesajın başlığı (yalnız posta). */
  name?: string;
  /** Genel mesajdaki KP (yalnız posta). */
  short?: string;
}

/** Yapımcının kaydında tutulan en çok işlem satırı. */
export const OWNER_LOG_MAX = 100;

const POSTA_OPS: readonly OwnerLogEntry['op'][] = ['posta', 'postaOff'];

/** Eski satırlardaki hesap adı ve kısa kimlik çıkarılmış kayıt (değişiklik yoksa aynı nesne). */
export function cleanOwnerLog(rec: AccountRecord): AccountRecord {
  const bad = (x: OwnerLogEntry) => !POSTA_OPS.includes(x.op) && (x.name !== undefined || x.short !== undefined);
  if (!rec.ownerLog?.some(bad)) return rec;
  return { ...rec, ownerLog: rec.ownerLog.map((x) => (bad(x) ? { at: x.at, op: x.op } : x)) };
}

/** Yapımcının işlem kaydına satır ekler. */
export function addOwnerLog(rec: AccountRecord, entry: OwnerLogEntry): AccountRecord {
  return cleanOwnerLog({ ...rec, ownerLog: [...(rec.ownerLog ?? []), entry].slice(-OWNER_LOG_MAX) });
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

/** Giriş oturumu bu süre kullanılmazsa düşer (180 gün kayan). */
export const SESSION_MS = 180 * 24 * 60 * 60_000;

/**
 * Jetondaki anahtar bu hesabın geçerli bir anahtarı mı: ilk cihazın (misafir) anahtarı ya da
 * girişle açılmış, süresi geçmemiş bir oturum.
 */
export async function secretMatches(rec: AccountRecord, secret: string, now = Date.now()): Promise<boolean> {
  const h = await sha256Hex(secret);
  if (sameHash(rec.secretHash, h)) return true;
  if (tasiBekler(rec, h)) return true;
  return !!rec.auth?.sessions?.some((s) => sameHash(s.h, h) && now - s.seen < SESSION_MS);
}

/** Taşınılan sayfanın henüz kullanılmamış anahtarı mı. Hesap bu arada bağlandıysa geçmez (o girişle açılır). */
const tasiBekler = (rec: AccountRecord, h: string): boolean => !!rec.tasi?.h && !rec.tasi.bitti && !isRegistered(rec) && sameHash(rec.tasi.h, h);

/** Taşınan hesabın yeni anahtarı ilk kez kullanıldı: artık tek anahtar odur. Taşıma yoksa kayıt aynen döner, yazma yok. */
async function tasiKapat(store: AccountStore, rec: AccountRecord, secret: string, now: number): Promise<AccountRecord> {
  if (!rec.tasi?.h || rec.tasi.bitti) return rec;
  const h = await sha256Hex(secret);
  const cur = await store.load();
  if (!cur || !tasiBekler(cur, h)) return cur ?? rec;
  const next: AccountRecord = { ...cur, secretHash: h, tasindi: cur.secretHash, tasi: { ...cur.tasi!, bitti: now } };
  await store.save(next);
  return next;
}

/** Hesap kayıtlı mı: kullanıcı adı + parolası var ya da bir kimlik sağlayıcıya (Apple / Google) bağlı. */
export function isRegistered(rec: AccountRecord | null | undefined): boolean {
  return !!rec?.auth && (!!rec.auth.user || !!rec.auth.ids?.length);
}

/**
 * Ücretsiz oyun adı hakkı (yalnız kayıtlı hesapta):
 *  - 'needed': ad henüz seçilmedi (ilk girişte sorulur; hata yüzünden geçildiyse hak profilde durur),
 *  - 'gift': önerilen ad değiştirilmeden geçildi; bir kez ücretsiz değiştirilebilir,
 *  - null: hak yok (olağan kural: 7 gün, video).
 */
export function nickRight(rec: AccountRecord): 'needed' | 'gift' | null {
  if (!isRegistered(rec) || rec.nick === 'chosen') return null;
  if (rec.nick === 'suggested') return 'gift';
  // eski misafir yükseldi ve adını zaten kendisi seçmişti: yeniden sorulmaz
  if (rec.nameReg && rec.nameLost === undefined && !DEFAULT_NAME_RE.test(rec.nameReg.key)) return null;
  return 'needed';
}

/**
 * Geçersiz jeton yanıtı. Kayıtlı hesapta oturum kapanmıştır: istemci misafir hesap açmaz, giriş ister.
 * `h` (anahtarın özeti) verilirse adres taşımayla kapanmış anahtar ayrıca söylenir.
 */
export function authFail(rec: AccountRecord | null, h?: string): ApiResult {
  if (h && rec?.tasindi && sameHash(rec.tasindi, h)) return { status: 401, body: { error: 'Hesabın yeni adrese taşındı, oradan devam et.', reason: 'tasindi' } };
  return isRegistered(rec) ? { status: 401, body: { error: 'Oturum kapandı.', reason: 'signedOut' } } : err(401, 'Hesap bulunamadı.');
}

/** Oturumun son görülmesi (günde en çok bir yazma): değiştiyse yeni kayıt. */
async function touchSession(rec: AccountRecord, secret: string, now: number): Promise<AccountRecord | null> {
  const list = rec.auth?.sessions;
  if (!list?.length) return null;
  const h = await sha256Hex(secret);
  const i = list.findIndex((s) => s.h === h);
  if (i < 0 || now - list[i].seen < 24 * 60 * 60_000) return null;
  return { ...rec, auth: { ...rec.auth!, sessions: list.map((s, j) => (j === i ? { ...s, seen: now } : s)) } };
}

/** Sabit süreli karşılaştırma (zamanlama ile anahtar tahmini olmasın). */
export function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const err = (status: number, message: string): ApiResult => ({ status, body: { error: message } });

/** Kayıtsız hesabın sayılan maçları: sunucu kabı bunu istemciye `misafir` olarak çevirir (withGuest). */
const guestField = (rec: AccountRecord) => (isRegistered(rec) ? {} : { guestGames: rec.guest?.games ?? 0 });

/** Yeni hesap kaydı (kimlik ve anahtar çağıran tarafından üretilir; depo boş olmalı). */
export async function createAccount(store: AccountStore, id: string, secret: string, now = Date.now()): Promise<ApiResult> {
  if (await store.load()) return err(409, 'Hesap zaten var.');
  await store.save({ secretHash: await sha256Hex(secret), profile: null, rev: 0, createdAt: now, updatedAt: now });
  return { status: 201, body: { id, token: `${id}.${secret}`, rev: 0 } };
}

/** Sunucunun saydığı rozet sayısı bir artar (üst sınırlı). */
export function bumpCount(rec: AccountRecord, k: 'friendGames' | 'gifts'): AccountRecord {
  return { ...rec, counts: { ...rec.counts, [k]: Math.min((rec.counts?.[k] ?? 0) + 1, 1e6) } };
}

/** Profil yanıtındaki rozet sayıları: arkadaşla biten online oyun, ödüllü davet, ödenen hediye. Eski kayıtta 0. */
export function countsView(rec: AccountRecord): { friendGames: number; invites: number; gifts: number } {
  return { friendGames: rec.counts?.friendGames ?? 0, invites: rec.referral?.paid?.length ?? 0, gifts: rec.counts?.gifts ?? 0 };
}

/** testerPass: test araçları şifresi (yalnız sunucu içinden; oda listesi ve izleme). */
export type AccountOp = 'get' | 'put' | 'delete' | 'redeem' | 'tester' | 'testerPass' | 'pass' | 'passClaim' | 'passTest';

/** İstemcinin gönderdiği herkese açık kart: Pass resmi yalnız hesap kazandıysa kalır. */
export function hesapKarti(rec: AccountRecord, raw: unknown): PublicCard | null {
  const card = cleanPublicCard(raw);
  if (!card?.avatar || yuzAcik(card.avatar, passYuzleri(rec.passItems, isTesterRecord(rec)))) return card;
  const { avatar: _, ...rest } = card;
  return rest;
}

/** Alınmış Pass kademelerinin eksik eşyaları eklenmiş kayıt; eksik yoksa aynı nesne. */
function esyaliHak(rec: AccountRecord, now: number): AccountRecord {
  const items = rec.passItems ?? [];
  const next = rec.pass ? eksikEsyalar(passOf(rec.pass, now), items) : items;
  return next === items ? rec : { ...rec, passItems: next };
}

/** §72 B: kaydın pass görünümü (ay değiştiyse sıfırlanmış hâli; yazmaz). */
export function passViewOf(rec: AccountRecord, now: number, parca: ParcaAyar | null = null, ucretli: UcretliAyar | null = null): PassView {
  const kutu = passKutuKademe(rec, parca, now);
  const paid = ucretliView(rec, ucretli, now);
  return { ...passView(passOf(rec.pass, now), rec.passItems ?? [], now), ...(kutu ? { kutu } : {}), ...(paid ? { paid } : {}) };
}

/** Kimliği doğrulanmış istekler: profil oku/yaz, hesabı sil. */
export async function accountRequest(
  store: AccountStore,
  op: AccountOp,
  secret: string,
  body: unknown,
  now = Date.now(),
  /** Silmeden önce (arkadaşlara haber, kodu bırakma); hata silmeyi durdurmaz. */
  beforeDelete?: (rec: AccountRecord) => Promise<unknown>,
  /** Profil yazıldıktan sonra (§61 ad eşitlemesi); dönen alanlar yanıta eklenir. */
  afterPut?: (body: Record<string, unknown>) => Promise<Record<string, unknown>>,
  /** Test girişinin gizli ayarları (redeem ve testerPass); verilmezse test girişi kapalı. */
  secrets?: TestSecrets,
  /** Parça kutularının ayarı; null: özellik kapalı. */
  parca: ParcaAyar | null = null,
  /** Ücretli Pass yolunun ayarı; null: özellik ve eşya denetimi kapalı. */
  ucretli: UcretliAyar | null = null,
  /** İlk oyuncu ödülünün ayarı; null: program kapalı. */
  ilk: IlkAyar | null = null,
  /** KP hareketleri yazılsın mı (kpDefter.ts). */
  kpDefter = false,
): Promise<ApiResult> {
  let rec = await store.load();
  if (!rec || !(await secretMatches(rec, secret, now))) return authFail(rec, rec?.tasindi ? await sha256Hex(secret) : undefined);
  if (op === 'get' || op === 'put') rec = await tasiKapat(store, rec, secret, now);
  // anahtar doğrulanırken gelen ödül (oyun sonu kutusu, masa sayacı) bu yazmayla ezilmesin
  if (op === 'put' || op === 'passClaim' || op === 'passTest') {
    rec = await store.load();
    if (!rec) return authFail(rec);
  }
  const cift = ciftOkeyOn(rec.ciftOkey, now);
  const mor = cift ? ciftOkeyOn(rec.ciftOkeyMor, now) : undefined;
  const ciftField = cift ? { ciftOkey: cift, ...(mor ? { ciftOkeyMor: mor } : {}) } : {};
  // §64 R1: oda koltuğu için kayıtlı oyun adı da döner (istemcinin gönderdiği adın yerine)
  const ifade = op === 'tester' ? passIfadeleri(rec.passItems, isTesterRecord(rec)) : [];
  const yuz = op === 'tester' ? passYuzleri(rec.passItems, isTesterRecord(rec)) : [];
  if (op === 'tester') return { status: 200, body: { tester: isTesterRecord(rec), masa: masaView(rec.masa), seri: seriView(rec.seri, now), ...guestField(rec), ...(rec.nameReg ? { name: rec.nameReg.display } : {}), ...(isRegistered(rec) ? { registered: true } : {}), ...ciftField, ...(ifade.length ? { ifade } : {}), ...(yuz.length ? { yuz } : {}), ...(ucretli ? { ucretli: ucretliSahip(rec) } : {}) } };
  if (op === 'testerPass') {
    if (!isTesterRecord(rec)) return err(403, 'Bunu yapma yetkin yok.');
    const good = await testPassMatches((body as { pass?: unknown } | null)?.pass, secrets);
    // özet hesaplanırken başka istek kaydı değiştirmiş olabilir: sayaç güncelinden
    rec = await store.load();
    if (!rec) return authFail(rec);
    if (!triesLeft(rec.passFails, TEST_LIMITS.account, now)) return err(429, TOO_MANY);
    if (!good) {
      await store.save({ ...rec, passFails: addTry(rec.passFails, now) });
      return { status: 403, body: { error: 'Şifre yanlış.', reason: 'sifre' } };
    }
    if (rec.passFails) {
      const { passFails: _, ...rest } = rec;
      await store.save(rest);
    }
    return { status: 200, body: { ok: true } };
  }
  if (op === 'get') {
    const touched = await touchSession(rec, secret, now);
    if (touched) await store.save((rec = touched));
    // parça kutusunu bilen istemci: hak ettiyse karşılama kutusu Posta'ya düşer (bir kez), Pass'in eksik kutuları eklenir
    const kutulu = !!parca && !!(body as { parca?: unknown } | null)?.parca;
    if (kutulu) {
      rec = (await store.load()) ?? rec;
      const next = passKutulari(karsilamaKutusu(rec, parca, now) ?? rec, parca, now);
      if (next !== rec) await store.save((rec = next));
    }
    if (esyaliHak(rec, now) !== rec) {
      rec = (await store.load()) ?? rec;
      const next = esyaliHak(rec, now);
      if (next !== rec) await store.save((rec = next));
    }
    if (ilkHak(rec, ilk, now) !== rec) {
      rec = (await store.load()) ?? rec;
      const next = ilkHak(rec, ilk, now);
      if (next !== rec) await store.save((rec = next));
    }
    const right = nickRight(rec);
    return {
      status: 200,
      // §64 R2: test oyuncusu mu (hesap kaydındaki kod; istemci yerel işaretini buna göre düzeltir)
      body: { profile: ucretli ? ucretliSuz(rec, rec.profile) : rec.profile, rev: rec.rev, updatedAt: rec.updatedAt, tester: isTesterRecord(rec), ...(rec.nameReg ? { name: rec.nameReg.display } : {}), ...(rec.nameLost !== undefined ? { nameLost: true } : {}), ...((body as { posta?: unknown } | null)?.posta ? { mail: mailView(rec, now, kutulu) } : rec.referral?.grants?.length ? { grants: grantsView(rec) } : {}), ...(isRegistered(rec) ? { registered: true } : {}), ...(rec.auth?.ids?.length ? { providers: rec.auth.ids.map((x) => x.p) } : {}), ...(right ? { nick: right } : {}), ...ciftField, pass: passViewOf(rec, now, parca, ucretli), counts: countsView(rec), masa: masaView(rec.masa), seri: seriView(rec.seri, now), ...guestField(rec), ...parcaField(rec, parca, now), ...ilkField(rec, ilk, now), ...(rec.kpFis?.length ? { kpFis: rec.kpFis } : {}), ...(rec.giftDebits?.length ? { giftDebits: rec.giftDebits.map(({ key, kp }) => ({ key, kp })) } : {}) },
    };
  }
  if (op === 'pass') return { status: 200, body: { pass: passViewOf(rec, now, parca, ucretli), ...ilkField(rec, ilk, now) } };
  if (op === 'passTest') {
    if (!ucretliAcik(rec, ucretli)) return err(404, 'Bulunamadı.');
    const r = ucretliTest(rec, body, now);
    if (!('rec' in r)) return r;
    if (r.rec !== rec) await store.save(r.rec);
    return { status: 200, body: { pass: passViewOf(r.rec, now, parca, ucretli) } };
  }
  if (op === 'passClaim') {
    const b = (body ?? {}) as { lane?: unknown; tier?: unknown; fis?: unknown };
    if (b.lane === 'paid' && ucretliAcik(rec, ucretli)) {
      const u = ucretliAl(rec, b.tier, now);
      if (!u.ok) return err(u.status, u.error);
      if (!u.already) await store.save(u.rec);
      return { status: 200, body: { reward: u.reward, pass: passViewOf(u.rec, now, parca, ucretli), ...(u.already ? { already: true } : {}) } };
    }
    const r = claimPass(passOf(rec.pass, now), rec.passItems ?? [], b.lane, b.tier);
    if (!r.ok) return err(r.status, r.error);
    // kademede parça kutusu da varsa aynı yazmayla bekleyenlere eklenir
    let next = passKutulari(r.already ? rec : { ...rec, pass: r.pass, passItems: r.items }, parca, now);
    // KP ödülü deftere yazılır; fişi bilen istemciye fiş de açılır: yanıt yolda kaybolursa KP sonra ulaşır
    const fisId = passFisId(r.pass.m, b.tier as number);
    if (kpDefter && !r.already && r.reward.kind === 'kp') {
      next = kpYaz(next, [{ id: fisId, k: 'pass', kp: r.reward.kp }], now);
      if (b.fis) next = kpFisEkle(next, { id: fisId, kp: r.reward.kp, text: KP_FIS_PASS });
    }
    const fis = b.fis && next.kpFis?.some((x) => x.id === fisId) ? { fis: fisId } : {};
    if (next !== rec) await store.save(next);
    const alan = parcaField(next, parca, now);
    const kutu = alan.parca?.kutular.find((x) => x.id === passKutuId(r.pass.m, b.tier as number))?.id;
    return { status: 200, body: { reward: r.reward, pass: passViewOf(next, now, parca, ucretli), ...(r.already ? { already: true } : {}), ...fis, ...(kutu ? { kutu } : {}), ...alan } };
  }
  if (op === 'delete') {
    await beforeDelete?.(rec).catch(() => {});
    await store.wipe();
    return { status: 200, body: { ok: true } };
  }
  if (op === 'redeem') {
    const code = normalizeRedeemCode(String((body as { code?: unknown } | null)?.code ?? ''));
    const hash = await sha256Hex(code);
    const tester = await testCodeMatches(code, secrets);
    // özet hesaplanırken başka istek kaydı değiştirmiş olabilir: sayaç güncelinden
    rec = await store.load();
    if (!rec) return authFail(rec);
    const fails = rec.redeemFails && now - rec.redeemFails.since < REDEEM_LOCK_MS ? rec.redeemFails : { count: 0, since: now };
    if (fails.count >= REDEEM_MAX_FAILS) return err(429, 'Çok fazla yanlış deneme, biraz sonra yeniden dene.');
    const entry: { hash: string; reward: RedeemReward } | undefined = tester ? { hash: TESTER_MARK, reward: { label: 'Test oyuncusu', tester: true } } : code.length >= 6 ? REDEEM_CODES.find((c) => c.hash === hash) : undefined;
    if (!entry) {
      await store.save({ ...rec, redeemFails: { count: fails.count + 1, since: fails.since } });
      return err(404, 'Kod geçersiz.');
    }
    // §65: yapımcı kaldırdıysa test kodu geri getirmez ("zaten kullanılmış" yanıtından ÖNCE kesilir,
    // yoksa istemci test işaretini geri yakar); sayılmaz, deneme hakkından düşmez
    if (entry.reward.tester && rec.testerRevoked) return err(403, TESTER_REVOKED_TEXT);
    // zaten kullanılmış: ödül yeniden bildirilir (istemci yalnız kalıcı işaretleri geri yükler, KP tekrar verilmez)
    if (entry.reward.tester ? isTesterRecord(rec) : rec.redeemed?.includes(hash)) return { status: 200, body: { reward: entry.reward, already: true } };
    const used: AccountRecord = { ...rec, redeemed: [...(rec.redeemed ?? []), entry.hash], redeemFails: undefined };
    // posta kutusunu bilen istemci: KP kutuya düşer (yanıt kaybolsa da ödül durur); eski istemci KP'yi kendisi ekler
    if (entry.reward.kp && (body as { posta?: unknown }).posta) {
      const id = `k:${hash.slice(0, 16)}`;
      await store.save(addMail(used, { id, k: 'kod', title: 'Hediye kodu', text: entry.reward.label, kp: entry.reward.kp, at: now }, now));
      return { status: 200, body: { reward: entry.reward, mail: id } };
    }
    await store.save(used);
    return { status: 200, body: { reward: entry.reward } };
  }
  const b = body as { profile?: unknown; baseRev?: unknown; card?: unknown; passEvents?: PassEvents; offlineKp?: unknown } | null;
  if (!b || typeof b.profile !== 'object' || b.profile === null || Array.isArray(b.profile)) return err(400, 'Geçersiz profil.');
  if (JSON.stringify(b.profile).length > MAX_PROFILE_BYTES) return err(413, 'Profil çok büyük.');
  const baseRev = typeof b.baseRev === 'number' ? b.baseRev : -1;
  // başka bir cihaz daha yeni bir sürüm yazmış: istemci önce onu almalı
  if (baseRev < rec.rev) return { status: 409, body: { profile: ucretli ? ucretliSuz(rec, rec.profile) : rec.profile, rev: rec.rev } };
  // ücretli eşya yalnız kayıttan gelir: cihazın listesi hak doğurmaz
  const profile = ucretli ? ucretliSuz(rec, b.profile) : b.profile;
  // §54 K8: istemci herkese açık özeti de gönderir (eski istemci göndermez; eski kart kalır)
  const card = b.card === undefined ? rec.card : (hesapKarti(rec, b.card) ?? rec.card);
  // §72 B: pass olayları aynı yazmayla (eski istemci göndermez; pass alanına dokunulmaz)
  const pass = b.passEvents ? applyPassEvents(passOf(rec.pass, now), b.passEvents, now) : rec.pass;
  // posta: bu profilin taşıdığı ödüllerin fişi kapanır (aynı yazma)
  // parça: satın alınan eşyanın parçaları KP'ye döner
  const kapali = kpFisKapat(parcaYaz(closeGiftDebits(closeReceipts(rec, b.profile, now), b.profile), b.profile, parca, now), b.profile);
  const closed = kpDefter ? kpYaz(kapali, kpKapananlar(rec, kapali), now) : kapali;
  // K36: internetsiz bot oyununun KP'si aynı yazmayla kutuya düşer (alan yoksa hiçbir şey değişmez)
  const off = applyOffline(closed, b.offlineKp, `i:${rec.rev + 1}`, now);
  const next: AccountRecord = ilkHak({ ...pruneReferral(off?.rec ?? closed, now), profile, rev: rec.rev + 1, updatedAt: now, ...(card ? { card: seriCard(rec.seri, ciftOkeyCard(rec.ciftOkey, card, now, rec.ciftOkeyMor), now) } : {}), ...(pass ? { pass } : {}) }, ilk, now);
  await store.save(next);
  const extra = afterPut ? await afterPut(b as Record<string, unknown>).catch(() => ({})) : {};
  return { status: 200, body: { ...extra, rev: next.rev, tester: isTesterRecord(next), ...ciftField, pass: passViewOf(next, now, parca, ucretli), counts: countsView(next), masa: masaView(next.masa), seri: seriView(next.seri, now), ...guestField(next), ...parcaField(next, parca, now), ...ilkField(next, ilk, now), ...(off ? { offlineKp: off.reply } : {}) } };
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
  secrets?: TestSecrets,
  parca: ParcaAyar | null = null,
  ucretli: UcretliAyar | null = null,
  ilk: IlkAyar | null = null,
  kpDefter = false,
): Promise<ApiResult | null> {
  if (path === '/v1/account' && method === 'POST') {
    const { id, secret } = newAccountCredentials();
    return createAccount(storeFor(id), id, secret, now);
  }
  const isProfile = path === '/v1/profile' && (method === 'GET' || method === 'PUT');
  const isDelete = path === '/v1/account' && method === 'DELETE';
  const isRedeem = path === '/v1/redeem' && method === 'POST';
  const pass = passOpOf(method, path, !!ucretli);
  if (!isProfile && !isDelete && !isRedeem && !pass) return null;
  const tok = parseToken(auth);
  if (!tok) return err(401, 'Hesabın okunamadı, oyunu kapatıp yeniden aç.');
  return accountRequest(storeFor(tok.id), pass ?? (isRedeem ? 'redeem' : isDelete ? 'delete' : method === 'GET' ? 'get' : 'put'), tok.secret, body, now, undefined, undefined, secrets, parca, ucretli, ilk, kpDefter);
}

/** §72 B: pass uçları → işlem (Worker ve yerel sunucu aynı eşlemeyi kullanır). */
export function passOpOf(method: string, path: string, ucretli = false): 'pass' | 'passClaim' | 'passTest' | null {
  if (path === '/v1/pass' && method === 'GET') return 'pass';
  if (path === '/v1/pass/claim' && method === 'POST') return 'passClaim';
  if (ucretli && path === '/v1/pass/test' && method === 'POST') return 'passTest';
  return null;
}
