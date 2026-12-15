import type { OwnerTestersReply, RoomSummary } from '@kut/core';
import { SERVER_URLS } from './net/connection';
import { type Gain, adoptProfile, grant, onProfile, playerCard, profile, resetProfile, saveProfile } from './profile';
import { applyPassView, bindPassApi, mergePassItems, passEvents } from './pass';

/**
 * Hesap ve bulut yedeği (İstişare §15 Faz 3).
 *
 * İlk açılışta sunucudan sessizce anonim bir hesap alınır; jeton cihazda saklanır. Profil
 * (isim, KP, rozetler, temalar, görevler…) her değiştiğinde birkaç saniye içinde buluta
 * yazılır. Bağlantı yoksa oyun aynen çalışır, yedek sonra gönderilir. Hesap silinince
 * sunucudaki veri ve cihazdaki ilerleme kalıcı olarak silinir.
 */

const KEY = 'kut-account';
/** N40: sunucunun tanımadığı (401) hesapların jeton yedeği. Üstüne yazılmaz, yalnız eklenir (en çok 5). */
const OLD_KEY = 'kut-account-eski';
const OLD_MAX = 5;
const PUSH_DELAY_MS = 4000;
const TIMEOUT_MS = 8000;

interface StoredAccount {
  id: string;
  token: string;
  /** Sunucudaki son bilinen sürüm. */
  rev: number;
  /** Buluta gönderilmemiş değişiklik var mı. */
  dirty: boolean;
}

/** dropped (N40): sunucu bu cihazdaki hesabı tanımadı (401). Yeni hesap SESSİZCE açılmaz; oyuncu karar verir. */
export type SyncState = 'none' | 'syncing' | 'synced' | 'pending' | 'offline' | 'dropped';

let acc: StoredAccount | null = load();
let state: SyncState = acc ? (acc.dirty ? 'pending' : 'synced') : 'none';
let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let busy: Promise<void> | null = null;
/** §61: oyun adı daha eski bir hesaba geçti (sunucu söyler); menü bir kez YENİ AD SEÇ gösterir. */
let nameLost = false;
const nameListeners = new Set<() => void>();

export function nameLostFlag(): boolean {
  return nameLost;
}

/** Ad durumu değişti (YENİ AD SEÇ bayrağı); sahne kapanınca çıkar. */
export function onNameState(fn: () => void): () => void {
  nameListeners.add(fn);
  return () => nameListeners.delete(fn);
}

/**
 * §64: bu hesap oyunun yapımcısı mı (sunucu profil yanıtında `owner` der; OWNER_IDS + hesap anahtarı).
 * Yalnız kendi ekranındaki işaret içindir: başkalarına görünen işareti sunucu kendisi yazar. Açılışta
 * sunucu yanıtı gelene kadar son bilinen değer (bu hesap için) kullanılır.
 */
const OWNER_KEY = 'kut-yapimci';
let ownerFlag = (() => {
  try {
    return !!acc && localStorage.getItem(OWNER_KEY) === acc.id;
  } catch {
    return false;
  }
})();
const ownerListeners = new Set<() => void>();

export function isOwnerAccount(): boolean {
  return ownerFlag;
}

/** Yapımcı işareti değişti (sunucu yanıtı geldi); sahne kapanınca çıkar. */
export function onOwnerState(fn: () => void): () => void {
  ownerListeners.add(fn);
  return () => ownerListeners.delete(fn);
}

/**
 * §64 R2: sunucunun test oyuncusu cevabı (hesap kaydında test kodu var mı). null: bu oturumda henüz
 * gelmedi ya da sunucu eski (alan yok). Yerel `tester` işareti buna göre düzeltilir: başka cihazda kod
 * girmiş gerçek test oyuncusunda geri gelir, yerel depolamada elle açılmışsa kalkar. KP geri alınmaz.
 */
let testerTruth: boolean | null = null;
/** Sunucu `tester` alanını göndermiyor (eski sürüm): eski davranış, yerel işarete güvenilir. */
let legacyTesterServer = false;
const testerListeners = new Set<() => void>();

/** Sunucu bu oturumda hesabı test oyuncusu olarak doğruladı (100.000 KP hediyesi bundan sonra). */
export function testerConfirmed(): boolean {
  if (testerTruth !== null) return testerTruth;
  return legacyTesterServer && !!profile().tester;
}

/** Test oyuncusu cevabı geldi; sahne kapanınca çıkar. */
export function onTesterState(fn: () => void): () => void {
  testerListeners.add(fn);
  return () => testerListeners.delete(fn);
}

function applyTesterReply(body: Record<string, unknown>) {
  if (typeof body.tester !== 'boolean') {
    // eski sunucu: yerel işarete dokunulmaz, hediye eskisi gibi yerel işarete göre verilir
    legacyTesterServer = true;
    for (const l of [...testerListeners]) l();
    return;
  }
  testerTruth = body.tester;
  const p = profile();
  if (body.tester !== !!p.tester) {
    if (body.tester) p.tester = true;
    else delete p.tester;
    saveProfile();
  }
  for (const l of [...testerListeners]) l();
}

function setOwnerFlag(v: boolean) {
  if (v === ownerFlag) return;
  ownerFlag = v;
  try {
    if (v && acc) localStorage.setItem(OWNER_KEY, acc.id);
    else localStorage.removeItem(OWNER_KEY);
  } catch {
    /* depolama kapalı */
  }
  for (const l of [...ownerListeners]) l();
}

export function clearNameLost() {
  nameLost = false;
  for (const l of [...nameListeners]) l();
}

/**
 * Sunucunun yanıtındaki ad alanları (§61): kayıtlı ad cihazdakinden farklıysa (sunucu yeni varsayılan
 * verdi ya da ad başka cihazda değişti) cihazdaki ad güncellenir; nameLost YENİ AD SEÇ bayrağıdır.
 */
function applyNameReply(body: Record<string, unknown>) {
  if (typeof body.name === 'string' && body.name && body.name !== profile().name) {
    profile().name = body.name;
    saveProfile();
  }
  if (typeof body.nameLost === 'boolean' && body.nameLost !== nameLost) {
    nameLost = body.nameLost;
    for (const l of [...nameListeners]) l();
  }
}

// ---------------------------------------------------------------- §61 Faz B: sunucu ödülleri (davet)

/** Uygulanmış, ekranda gösterilmeyi bekleyen ödül (menü gösterir). */
export interface ShownGrant {
  kp: number;
  text: string;
  gain: Gain;
}
let grantQueue: ShownGrant[] = [];
const grantListeners = new Set<() => void>();

/** Yeni uygulanan ödüller (menü kartı); alınan kuyruktan düşer. */
export function takeGrants(): ShownGrant[] {
  const q = grantQueue;
  grantQueue = [];
  return q;
}

export function onGrants(fn: () => void): () => void {
  grantListeners.add(fn);
  return () => grantListeners.delete(fn);
}

/**
 * Sunucunun yazdığı bekleyen ödüller (GET /v1/profile `grants`): her biri bir kez uygulanır (kimliği profilde
 * saklanır; profil cihazlar arasında eşitlendiği için başka cihazda da tekrar verilmez), sonra onaylanır.
 */
function applyGrants(raw: unknown) {
  if (!Array.isArray(raw) || !raw.length) return;
  const p = profile();
  const done = new Set(p.grantsDone ?? []);
  const ids: string[] = [];
  let fresh = false;
  for (const g of raw as { id?: unknown; kp?: unknown; text?: unknown }[]) {
    if (!g || typeof g.id !== 'string' || typeof g.kp !== 'number' || !Number.isFinite(g.kp)) continue;
    ids.push(g.id);
    if (done.has(g.id)) continue;
    done.add(g.id);
    const kp = Math.max(0, Math.min(1000, Math.floor(g.kp)));
    p.grantsDone = [...done].slice(-50);
    grantQueue.push({ kp, text: typeof g.text === 'string' ? g.text.slice(0, 120) : 'Ödül', gain: grant(kp) });
    fresh = true;
  }
  if (fresh) for (const l of [...grantListeners]) l();
  if (ids.length) void api('POST', '/v1/referral/ack', { ids });
}

/** Menüye dönüldü (ör. online oyundan sonra): bekleyen ödül var mı bak. */
export function checkGrants() {
  if (acc && !busy) void sync();
}

/**
 * §61 Faz B: davet bağlantısıyla açılan YENİ hesap davet edene bağlanır (arkadaş + ödül kaydı).
 * 'old' / 'already' / 'self' / eski sunucu → null (bugünkü "istek gönder" akışı sürer).
 */
export async function claimReferral(code: string): Promise<{ name: string; need: number; you: number; them: number } | null> {
  if (!acc) await sync();
  if (!acc) return null;
  // davet edenin listesinde adın görünsün: kart (ad) önce sunucuya yazılır
  if (acc.dirty) await push();
  const r = await api('POST', '/v1/referral/claim', { code });
  if (!r || r.status !== 200 || r.body.state !== 'joined') return null;
  const kp = (r.body.kp ?? {}) as { you?: number; them?: number };
  return { name: String(r.body.name ?? ''), need: Number(r.body.need ?? 3), you: Number(kp.you ?? 100), them: Number(kp.them ?? 200) };
}

// ------------------------------------------------------------ N40: oturum düştü

const dropListeners = new Set<() => void>();

/** Düşen hesabın yedek kaydı (jeton cihazda kalır; depoya ya da sunucuya gönderilmez). */
interface OldAccount {
  id: string;
  token: string;
  rev: number;
  /** Düştüğünün fark edildiği an. */
  at: number;
}

function oldAccounts(): OldAccount[] {
  try {
    const raw = JSON.parse(localStorage.getItem(OLD_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? (raw as OldAccount[]).filter((o) => o && typeof o.id === 'string' && typeof o.token === 'string') : [];
  } catch {
    return [];
  }
}

/** Jetonu yedekler: aynı hesap ikinci kez yazılmaz, eski yedeklerin üstüne yazılmaz. */
function backupDropped(a: StoredAccount) {
  try {
    const list = oldAccounts();
    if (list.some((o) => o.id === a.id)) return;
    list.push({ id: a.id, token: a.token, rev: a.rev, at: Date.now() });
    localStorage.setItem(OLD_KEY, JSON.stringify(list.slice(-OLD_MAX)));
  } catch {
    /* depolama yok */
  }
}

/** Sunucu 401 dedi: jeton silinmez, yedeklenir; durum 'dropped' olur ve dinleyicilere haber verilir. */
function markDropped() {
  if (!acc) return;
  backupDropped(acc);
  if (timer) clearTimeout(timer);
  timer = null;
  const was = state;
  state = 'dropped';
  if (was !== 'dropped') dropListeners.forEach((fn) => fn());
}

/** Oturum düştü mü (sunucu bu cihazdaki hesabı tanımıyor). Uyarı ekranı bunu okur. */
export function sessionDropped(): boolean {
  return state === 'dropped';
}

/** Oturum düşünce ve düşmüş durum kapanınca (yeni hesap / geri gelme) çağrılır. Dönen işlev dinlemeyi bırakır. */
export function onSessionDropped(fn: () => void): () => void {
  dropListeners.add(fn);
  return () => void dropListeners.delete(fn);
}

/**
 * Düşen oturumu yeniden dener (geçici sunucu sorunu olabilir). 'ok': hesap geri geldi ·
 * 'dropped': sunucu hâlâ tanımıyor · 'offline': sunucuya ulaşılamadı.
 */
export async function retryDroppedSession(): Promise<'ok' | 'dropped' | 'offline'> {
  if (state !== 'dropped' || !acc) return state === 'dropped' ? 'dropped' : 'ok';
  const r = await api('GET', '/v1/profile');
  if (!r) return 'offline';
  if (r.status === 401) return 'dropped';
  state = acc.dirty ? 'pending' : 'synced';
  dropListeners.forEach((fn) => fn());
  await sync();
  return 'ok';
}

/**
 * Oyuncu uyarıyı görüp "yeni hesapla devam et" dedi: yeni hesap açılır, cihazdaki ilerleme ona yazılır.
 * Eski jeton `kut-account-eski` içinde kalır. Sunucuya ulaşılamazsa false (durum 'dropped' kalır).
 */
export async function startFreshAccount(): Promise<boolean> {
  if (state !== 'dropped') return !!acc;
  const r = await api('POST', '/v1/account', undefined, false, false);
  if (!r || r.status !== 201) return false;
  acc = { id: String(r.body.id), token: String(r.body.token), rev: 0, dirty: true };
  store();
  setOwnerFlag(false);
  state = 'pending';
  dropListeners.forEach((fn) => fn());
  await push();
  return true;
}

/**
 * Tarayıcıdan kalıcı depolama ister (N40): Safari/Chrome'un yer açmak için site verisini (jeton dahil)
 * kendiliğinden silmesini zorlaştırır. Yalnız destekleyen tarayıcıda; izin verilmezse ya da hata olursa
 * sessizce geçilir. Sonuç: true (kalıcı) · false (verilmedi) · null (desteklenmiyor / hata).
 */
export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    const st = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (!st || typeof st.persist !== 'function') return null;
    if (typeof st.persisted === 'function' && (await st.persisted())) return true;
    return await st.persist();
  } catch {
    return null;
  }
}

/** HTTP adresleri: oyun sunucusuyla aynı yer (wss → https, ws → http). */
const API_URLS = SERVER_URLS.map((u) => u.replace(/^ws/, 'http').replace(/\/$/, ''));

function load(): StoredAccount | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StoredAccount) : null;
  } catch {
    return null;
  }
}

function store() {
  try {
    if (acc) localStorage.setItem(KEY, JSON.stringify(acc));
    else localStorage.removeItem(KEY);
  } catch {
    /* depolama yok */
  }
}

export interface Reply {
  status: number;
  body: Record<string, unknown>;
}

/** İsteği sırayla adreslere dener (asıl adres engelliyse yedek). Hiçbirine ulaşılamazsa null. */
async function api(method: string, path: string, body?: unknown, keepalive = false, auth = true): Promise<Reply | null> {
  for (const base of API_URLS) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(base + path, {
        method,
        headers: {
          ...(acc && auth ? { authorization: `Bearer ${acc.token}` } : {}),
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: ctrl.signal,
        keepalive,
      });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: res.status, body: json };
    } catch {
      /* sıradaki adres */
    } finally {
      clearTimeout(t);
    }
  }
  return null;
}

export function accountId(): string | null {
  return acc?.id ?? null;
}

/** Ayarlarda gösterilen kısa kimlik (ör. K-7Q2M). */
export function shortAccountId(): string | null {
  return acc ? `K-${acc.id.slice(1, 5).toUpperCase()}` : null;
}

export function syncState(): SyncState {
  return state;
}

/** Uygulama açılışında bir kez: hesabı hazırla, buluttakiyle karşılaştır, değişiklikleri izle. */
export function initAccount() {
  if (started) return;
  started = true;
  onProfile(() => {
    if (!acc) return;
    acc.dirty = true;
    edited = true;
    store();
    if (state === 'dropped') return; // N40: düşen oturumda yedek gönderilmez (ilerleme cihazda birikir)
    state = 'pending';
    schedulePush();
  });
  // uygulama arka plana alınırken bekleyen yedeği hemen gönder
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && acc?.dirty && state !== 'dropped') void push(true);
  });
  void requestPersistentStorage();
  void sync();
}

function schedulePush(delay = PUSH_DELAY_MS) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void push();
  }, delay);
}

/** Sunucuya ulaşılamadı: bir dakika sonra tekrar dene (oyun etkilenmez). */
function goOffline() {
  state = 'offline';
  setTimeout(() => void (state === 'dropped' ? undefined : sync()), 60_000);
}

/** Hesap yoksa aç; varsa buluttakini oku (daha yeniyse al), sonra bekleyeni gönder. */
async function sync(): Promise<void> {
  if (busy) return busy;
  if (state === 'dropped') return; // N40: oyuncu karar verene kadar ne yeni hesap ne yedek
  busy = (async () => {
    state = 'syncing';
    if (acc) {
      const r = await api('GET', '/v1/profile');
      if (!r) {
        goOffline();
        return;
      }
      if (r.status === 401) {
        // N40: sunucu hesabı tanımıyor. Jeton SİLİNMEZ, yeni hesap sessizce AÇILMAZ:
        // yedeklenir, durum 'dropped' olur; uyarıyı ekran gösterir, kararı oyuncu verir.
        markDropped();
        return;
      } else {
        const rev = Number(r.body.rev ?? 0);
        if (rev > acc.rev && r.body.profile) {
          adoptProfile(r.body.profile);
          acc.rev = rev;
          acc.dirty = false;
          store();
        } else if (rev === 0) acc.dirty = true;
        applyNameReply(r.body);
        setOwnerFlag(r.body.owner === true);
        applyTesterReply(r.body);
        applyGrants(r.body.grants);
        applyPassView(r.body.pass); // §72 B (eski sunucu göndermez: önbellek kalır)
      }
    }
    if (!acc) {
      const r = await api('POST', '/v1/account');
      if (!r || r.status !== 201) {
        goOffline();
        return;
      }
      acc = { id: String(r.body.id), token: String(r.body.token), rev: 0, dirty: true };
      store();
    }
    state = acc.dirty ? 'pending' : 'synced';
  })().finally(() => {
    busy = null;
  });
  await busy;
  if (acc?.dirty && !sessionDropped()) await push();
}

/** Süren yükleme (aynı anda tek yükleme); sonucu: sunucu yanıtladı ve yedek güncel. */
let pushing: Promise<boolean> | null = null;
/** Yükleme başladığından beri profil kaydedildi mi. */
let edited = false;

/** Bekleyen yedeği gönderir. Süren yükleme varsa onu bekler, yalnız o sırada değişen bir şey varsa yeniden gönderir. */
async function push(keepalive = false): Promise<void> {
  while (pushing) {
    if (await pushing) continue;
    // yükleme olmadı: hemen üstüne gidilmez, bekleyen yedek sonra denenir
    if (acc?.dirty && !timer && state !== 'dropped') schedulePush(30_000);
    return;
  }
  pushing = upload(keepalive).finally(() => {
    pushing = null;
  });
  await pushing;
}

async function upload(keepalive: boolean): Promise<boolean> {
  if (!acc || !acc.dirty || state === 'dropped') return true;
  const before = JSON.stringify(profile());
  const sent = JSON.parse(before) as unknown;
  edited = false;
  // §54 K8: herkese açık özet (arkadaş listesinde görünür); eski sunucu yok sayar
  // §61 nameApi: ad /v1/name ile değişir; profil yolu adı değiştirmez, sunucu kayıtlı adı döner
  // §72 B: pass olayları aynı yazmayla (günün toplamı + tamamlanan görevler; tekrar güvenli)
  const passEv = passEvents();
  const r = await api('PUT', '/v1/profile', { profile: sent, baseRev: acc.rev, card: publicCard(), nameApi: 1, ...(passEv ? { passEvents: passEv } : {}) }, keepalive);
  if (!r) {
    state = 'offline';
    schedulePush(30_000); // sonra tekrar dene
    return false;
  }
  if (r.status === 200) {
    acc.rev = Number(r.body.rev);
    // yükleme sürerken değişen ilerleme bu yedekte yok: ayrıca gönderilir (içerik aynıysa gönderilmez)
    acc.dirty = edited && JSON.stringify(profile()) !== before;
    state = acc.dirty ? 'pending' : 'synced';
    if (acc.dirty && !timer) schedulePush();
    store();
    applyNameReply(r.body);
    applyTesterReply(r.body); // yeni açılan hesapta GET olmadan da düzelir
    applyPassView(r.body.pass);
  } else if (r.status === 409) {
    // başka cihaz daha yeni yazmış: buluttakini al
    if (r.body.profile) adoptProfile(r.body.profile);
    mergePassItems(); // buluttaki profil pass eşyası olmadan yazılmış olabilir (eski istemci)
    acc.rev = Number(r.body.rev ?? acc.rev);
    acc.dirty = false;
    state = 'synced';
  } else if (r.status === 401) {
    markDropped(); // N40: jeton kalır, yeni hesap açılmaz
    return false;
  } else {
    state = 'offline';
    store();
    return false;
  }
  store();
  return true;
}

/**
 * Hesabı kalıcı olarak sil: sunucudaki veri + cihazdaki ilerleme. Sunucuya ulaşılamazsa
 * hiçbir şey silinmez ve false döner (yarım silme olmasın).
 */
export async function deleteAccount(): Promise<boolean> {
  if (timer) clearTimeout(timer);
  if (acc) {
    const r = await api('DELETE', '/v1/account');
    if (!r || (r.status !== 200 && r.status !== 401)) return false;
  }
  const wasDropped = state === 'dropped';
  acc = null;
  store();
  state = 'none';
  if (wasDropped) dropListeners.forEach((fn) => fn());
  resetProfile();
  return true;
}

/**
 * Test aracı (§50): cihazdaki ilerlemeyi tümden sıfırla ve bulut yedeğini de boş profille ez.
 * Hesap kimliği kalır (test yetkisi hediye koduyla geri gelir). Yedek yazılamadıysa false
 * (cihaz yine de sıfırlanmıştır; yedek sonra gönderilir).
 */
export async function wipeProgressForTest(): Promise<boolean> {
  if (timer) clearTimeout(timer);
  timer = null;
  resetProfile();
  try {
    for (const k of ['kut-muted', 'kut-rule-hint', 'kut-rule-collapsed']) localStorage.removeItem(k);
  } catch {
    /* depolama yok */
  }
  saveProfile(); // yeni (boş) profil; dinleyici yedeği "gönderilecek" işaretler
  if (!acc) return true;
  acc.dirty = true;
  store();
  await push();
  return state === 'synced';
}

/**
 * Hediye kodu kullan (sunucuda doğrulanır; her hesap bir kodu bir kez). Ödül profile işlenir.
 */
export async function redeemCode(
  code: string,
): Promise<{ ok: true; already: boolean; reward: { label: string; tester?: boolean; kp?: number } } | { ok: false; message: string }> {
  if (!acc) await sync();
  if (!acc) return { ok: false, message: 'Sunucuya ulaşılamadı — internetini kontrol et.' };
  const r = await api('POST', '/v1/redeem', { code });
  if (!r) return { ok: false, message: 'Sunucuya ulaşılamadı — internetini kontrol et.' };
  if (r.status !== 200) return { ok: false, message: String(r.body.error ?? 'Kod kullanılamadı.') };
  const reward = r.body.reward as { label: string; tester?: boolean; kp?: number };
  if (reward.tester) testerTruth = true; // sunucu kodu az önce doğruladı (§64 R2: hediye hemen verilir)
  return { ok: true, already: !!r.body.already, reward };
}

/** Herkese açık oyuncu özeti (arkadaş listesi, çağrı kartı; §54 K8). */
export function publicCard() {
  const p = profile();
  return { name: p.name, avatar: p.avatar, color: p.color, ...playerCard() };
}

bindPassApi((m, p, b) => accountApi(m, p, b));

/** Kimliği doğrulanmış API çağrısı (hesap yoksa önce açılır). Ulaşılamazsa null. */
export async function accountApi(method: string, path: string, body?: unknown): Promise<Reply | null> {
  if (!acc) await sync();
  if (!acc) return null;
  return api(method, path, body);
}

/** Hesap anahtarı (test oyuncusu izleme bağlantısında sunucuya gönderilir). */
export function accountToken(): string | null {
  return acc?.token ?? null;
}

/** Test oyuncusu: süren odalar (hesap + şifre sunucuda doğrulanır). */
export async function testerRooms(pass: string): Promise<{ ok: true; rooms: RoomSummary[] } | { ok: false; message: string }> {
  if (!acc) await sync();
  if (!acc) return { ok: false, message: 'Sunucuya ulaşılamadı.' };
  const r = await api('POST', '/v1/rooms', { pass });
  if (!r) return { ok: false, message: 'Sunucuya ulaşılamadı.' };
  if (r.status !== 200) return { ok: false, message: String(r.body.error ?? 'Liste alınamadı.') };
  return { ok: true, rooms: (r.body.rooms as RoomSummary[]) ?? [] };
}

// ---------------------------------------------------------------- sahip (K10)

/**
 * Yalnız sahibe özel test oyuncusu listesi. Yetki sunucuda (OWNER_IDS + jeton); istemci yalnız
 * sonucu gösterir. Açılışta bir kez sorulur, yalnız test oyuncusu hesabında (sahip de test
 * oyuncusudur; sekme TEST ARAÇLARI'nda). 403 alan hesap bir gün boyunca açılışta sormaz; TEST ARAÇLARI
 * açılırken bir kez daha sorulur (§64).
 */
const OWNER_NO_KEY = 'kut-sahip-degil';
const OWNER_NO_MS = 24 * 60 * 60_000;
let owner: OwnerTestersReply | null = null;
let ownerAsked = false;

/** Bu oturumda sahip olduğu doğrulandıysa son liste (yoksa null: sekme çizilmez). */
export function ownerTestersCached(): OwnerTestersReply | null {
  return owner;
}

/** Listede sahibin henüz görmediği (YENİ) test oyuncuları. */
export function ownerNewTesters(r: OwnerTestersReply | null = owner) {
  return r ? r.testers.filter((t) => t.joinedAt > r.newSince) : [];
}

function ownerDeniedRecently(): boolean {
  try {
    const raw = JSON.parse(localStorage.getItem(OWNER_NO_KEY) ?? 'null') as { id?: string; at?: number } | null;
    return !!raw && raw.id === acc?.id && Date.now() - (raw.at ?? 0) < OWNER_NO_MS;
  } catch {
    return false;
  }
}

/**
 * Sahip listesini al. `seen`: sekme açıldı (sunucu bakışı kaydeder; YENİ'ler sonraki açılışta kalkar).
 * 'denied': sahip değil · null: ulaşılamadı.
 */
export async function fetchOwnerTesters(seen = false): Promise<OwnerTestersReply | 'denied' | null> {
  if (!acc) return null;
  const r = await api('GET', `/v1/owner/testers${seen ? '?seen=1' : ''}`);
  if (!r) return null;
  if (r.status === 403) {
    owner = null;
    try {
      localStorage.setItem(OWNER_NO_KEY, JSON.stringify({ id: acc.id, at: Date.now() }));
    } catch {
      /* depolama kapalı */
    }
    return 'denied';
  }
  if (r.status !== 200 || !Array.isArray(r.body.testers)) return null;
  // sahip doğrulandı: eski ret kaydı (OWNER_IDS sonradan girildiyse) silinir
  try {
    localStorage.removeItem(OWNER_NO_KEY);
  } catch {
    /* depolama kapalı */
  }
  const reply = r.body as unknown as OwnerTestersReply;
  // sekme açıldıysa sunucudaki bakış şimdi: rozet söner (bu pencerede YENİ'ler dönen yanıtla görünür)
  owner = seen ? { ...reply, newSince: reply.now } : reply;
  return reply;
}

/**
 * §65: yapımcı bir test oyuncusunun yetkisini kaldırır / geri verir. `ref`: listedeki satırın opak
 * anahtarı. Yetkiyi sunucu denetler (OWNER_IDS + oturum); burada yalnız sonuç metni.
 */
export async function ownerTesterAction(action: 'remove' | 'restore', ref: string): Promise<{ ok: true; name: string } | { ok: false; message: string }> {
  const off = 'Sunucuya ulaşılamadı — internetini kontrol et.';
  if (!acc) return { ok: false, message: off };
  const r = await api('POST', `/v1/owner/testers/${action}`, { ref });
  if (!r) return { ok: false, message: off };
  if (r.status === 200) return { ok: true, name: String(r.body.name ?? '') };
  // eski sunucu bu ucu tanımıyor (genel 404)
  if (r.status === 404 && r.body.error === 'Bulunamadı.') return { ok: false, message: 'Sunucu bunu henüz desteklemiyor.' };
  return { ok: false, message: String(r.body.error ?? 'İşlem yapılamadı.') };
}

let ownerRechecked = false;

/**
 * TEST ARAÇLARI açılırken (§64 kararı): ret kaydı yok sayılır, sahip mi diye oturumda bir kez daha
 * sorulur (OWNER_IDS sonradan girildiyse sekme hemen görünsün). Yanıt gelmezse pencere beklemeden açılır.
 */
export async function recheckOwner(timeoutMs = 3000): Promise<OwnerTestersReply | null> {
  if (owner || ownerRechecked || !acc) return owner;
  ownerRechecked = true;
  const r = await Promise.race([fetchOwnerTesters(false), new Promise<null>((res) => setTimeout(() => res(null), timeoutMs))]);
  return r && r !== 'denied' ? r : null;
}

/** Uygulama açılışında bir kez (menü): test oyuncusu hesabıysa sahip mi diye sorar. */
export async function checkOwnerOnce(): Promise<OwnerTestersReply | null> {
  if (ownerAsked) return owner;
  if (!profile().tester || !acc || ownerDeniedRecently()) return null;
  ownerAsked = true;
  const r = await fetchOwnerTesters(false);
  // ulaşılamadıysa bir sonraki menü açılışında yeniden denenir
  if (r === null) ownerAsked = false;
  return r && r !== 'denied' ? r : null;
}
