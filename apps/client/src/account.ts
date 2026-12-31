import { CAP_TASI, VERSION_PATH, newAccountCredentials, type AuthProvider, type OwnerTestersReply, type RoomSummary, type GuestView, type LockState, type MasaView, type SeriView, type TableId, bindTesterPass, ciftOkeyOn, tableLock } from '@kut/core';
import { SERVER_URLS, bindAccountKey } from './net/connection';
import { bindSurenHesap, surenUnut } from './net/surenOyun';
import { kpFisleri, passYaniti } from './net/economy';
import { payGiftDebits } from './net/hediye';
import { bindGizlilikGonder, gizlilikKalsin, gizlilikUnut, gizlilikYaniti, kapidaBekle, kapiyiAc } from './net/gizlilikKayit';
import { bindProbe, reportNet } from './net/online';
import { type Gain, adoptProfile, grant, onProfile, playerCard, profile, resetProfile, saveProfile } from './profile';
import { applyMailReply, bindPosta, forgetPosta, postaActive, postaScreen, profilePath } from './posta';
import { applyIlk } from './ilkOdul';
import { applySureli } from './net/sureli';
import { applyParca, forgetParca, videolariGonder } from './parca';
import { applyOfflineReply, bindOfflineKp, forgetOfflineKp, offlineDays, pendingOfflineKp } from './offlineKp';
import { applyPassView, bindPassApi, mergePassItems, passEvents } from './pass';

/**
 * Hesap ve bulut yedeği (İstişare §15 Faz 3).
 *
 * İlk açılışta sunucudan sessizce anonim bir hesap alınır (gizlilik bilgilendirmesi açıksa o ekrandan sonra); jeton cihazda saklanır. Profil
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
  /** Giriş sistemi: hesap kayıtlı (ad + e-posta + parola ya da Apple / Google); user: giriş adı. */
  registered?: boolean;
  user?: string;
  /** Kayıtlı hesabın bu cihazdaki oturumu kapandı (başka cihazdan çıkış / yeni parola). */
  signedOut?: boolean;
  /** Hesabın bağlı olduğu sağlayıcılar (sunucunun son söylediği). */
  linked?: AuthProvider[];
  /** Bu cihazda "tarayıcıda devam et" bağlantısı alındı. */
  move?: boolean;
  /** Hesap oyunun başka adresine taşındı: buradaki anahtar kapandı. */
  tasindi?: boolean;
}

/** signedOut: kayıtlı hesabın oturumu kapandı, giriş istenir (yalnız giriş sistemi açıkken olur). */
/** dropped (N40): sunucu bu cihazdaki hesabı tanımadı (401). Yeni hesap SESSİZCE açılmaz; oyuncu karar verir. */
export type SyncState = 'none' | 'syncing' | 'synced' | 'pending' | 'offline' | 'dropped' | 'signedOut';

let acc: StoredAccount | null = load();
let state: SyncState = acc ? (acc.signedOut ? 'signedOut' : acc.tasindi ? 'offline' : acc.dirty ? 'pending' : 'synced') : 'none';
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

/**
 * Çift okey rozetim: sunucunun profil yanıtındaki bitiş anı. Son bilinen değer hesap kimliğiyle saklanır (açılışta ve
 * internetsizken görünsün); başka hesaba geçince kendiliğinden düşer.
 */
const CIFT_KEY = 'kut-cift-okey';
const ciftListeners = new Set<() => void>();

function savedCift(key: 'until' | 'mor', now: number): number | null {
  try {
    const c = JSON.parse(localStorage.getItem(CIFT_KEY) ?? 'null') as { id?: unknown; until?: unknown; mor?: unknown } | null;
    return acc && c?.id === acc.id ? (ciftOkeyOn(c[key], now) ?? null) : null;
  } catch {
    return null;
  }
}

/** Rozetin bittiği an (ms); yoksa ya da süresi geçtiyse null. */
export function ciftOkeyUntil(now = Date.now()): number | null {
  return savedCift('until', now);
}

/** Rozet Çift Eli'nde kazanıldıysa (mor çerçeve) mor hâlinin bittiği an (ms); değilse ya da geçtiyse null. */
export function ciftOkeyMorUntil(now = Date.now()): number | null {
  return ciftOkeyUntil(now) ? savedCift('mor', now) : null;
}

/** Rozet değişti (sunucu yanıtı geldi); sahne kapanınca çıkar. */
export function onCiftOkey(fn: () => void): () => void {
  ciftListeners.add(fn);
  return () => ciftListeners.delete(fn);
}

/** Sunucunun saydığı rozet sayıları (arkadaşla biten online oyun, ödüllü davet, ödenen hediye). */
export interface AccountCounts {
  friendGames: number;
  invites: number;
  gifts: number;
}
const COUNTS_KEY = 'kut-sayac';
const countListeners = new Set<() => void>();
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/**
 * Bu hesabın sunucudaki rozet sayıları. Son bilinen değer cihazda saklanır (internetsiz açılışta da okunur);
 * hiç gelmediyse (eski sunucu, başka hesap) hepsi 0.
 */
export function accountCounts(): AccountCounts {
  try {
    const c = JSON.parse(localStorage.getItem(COUNTS_KEY) ?? 'null') as ({ id?: string } & Partial<AccountCounts>) | null;
    if (c && acc && c.id === acc.id) return { friendGames: count(c.friendGames), invites: count(c.invites), gifts: count(c.gifts) };
  } catch {
    /* depolama kapalı ya da bozuk */
  }
  return { friendGames: 0, invites: 0, gifts: 0 };
}

/** Sayılar değişti (sunucu yanıtı geldi); sahne kapanınca çıkar. */
export function onAccountCounts(fn: () => void): () => void {
  countListeners.add(fn);
  return () => countListeners.delete(fn);
}

function applyCounts(body: { counts?: unknown }) {
  const c = body.counts as Partial<AccountCounts> | undefined;
  if (!c || typeof c !== 'object' || !acc) return; // eski sunucu: son bilinen kalır
  const next: AccountCounts = { friendGames: count(c.friendGames), invites: count(c.invites), gifts: count(c.gifts) };
  const prev = accountCounts();
  if (next.friendGames === prev.friendGames && next.invites === prev.invites && next.gifts === prev.gifts) return;
  try {
    localStorage.setItem(COUNTS_KEY, JSON.stringify({ id: acc.id, ...next }));
  } catch {
    /* depolama kapalı */
  }
  for (const l of [...countListeners]) l();
}

// ------------------------------------------------------------ online masa kilidi

const MASA_KEY = 'kut-masa';
const masaListeners = new Set<() => void>();

/**
 * Sunucunun saydığı online seviye ve masa galibiyetleri (son bilinen değer cihazda da durur). null: henüz bilinmiyor
 * ya da sunucu kilidi bilmiyor; o zaman masa kilitli gösterilmez, "Maç Ara"da sunucu denetler.
 */
export function onlineProgress(): MasaView | null {
  try {
    const c = JSON.parse(localStorage.getItem(MASA_KEY) ?? 'null') as { id?: string; v?: MasaView } | null;
    if (c && acc && c.id === acc.id && c.v?.tables) return c.v;
  } catch {
    /* depolama kapalı ya da bozuk */
  }
  return null;
}

/** Masanın kilit durumu: açık mı, koşullar ve bugünkü değerler (eşikler çekirdekte: TABLE_LOCKS). */
export function tableLockOf(table: TableId): LockState {
  const v = onlineProgress();
  return v ? tableLock(table, v) : { open: true };
}

/** Online seviye ya da galibiyet sayıları değişti; dönen işlev dinlemeyi bırakır. */
export function onOnlineProgress(fn: () => void): () => void {
  masaListeners.add(fn);
  return () => void masaListeners.delete(fn);
}

/** Sunucudan gelen sayılar. Profil yanıtında yoksa sunucu kilidi bilmiyordur: eldeki değer bırakılır. */
export function applyMasa(v: unknown) {
  if (!acc) return;
  const next = v && typeof v === 'object' && (v as MasaView).tables ? (v as MasaView) : null;
  if (JSON.stringify(next) === JSON.stringify(onlineProgress())) return;
  try {
    if (next) localStorage.setItem(MASA_KEY, JSON.stringify({ id: acc.id, v: next }));
    else localStorage.removeItem(MASA_KEY);
  } catch {
    /* depolama kapalı */
  }
  for (const l of [...masaListeners]) l();
}

// ------------------------------------------------------------ galibiyet serisi

const SERI_KEY = 'kut-seri';
const seriListeners = new Set<() => void>();

/** Sunucunun saydığı galibiyet serisi ve en yüksek seri (son bilinen değer cihazda da durur). null: henüz bilinmiyor. */
export function galibiyetSerisi(): SeriView | null {
  try {
    const c = JSON.parse(localStorage.getItem(SERI_KEY) ?? 'null') as { id?: string; v?: SeriView } | null;
    if (c && acc && c.id === acc.id && typeof c.v?.simdi === 'number' && typeof c.v.en === 'number') return c.v;
  } catch {
    /* depolama kapalı ya da bozuk */
  }
  return null;
}

/** Seri değişti (sunucu yanıtı geldi); dönen işlev dinlemeyi bırakır. */
export function onGalibiyetSerisi(fn: () => void): () => void {
  seriListeners.add(fn);
  return () => void seriListeners.delete(fn);
}

/** Yanıtta yoksa sunucu seriyi bilmiyordur: değer bilinmiyor sayılır. */
function applySeriYaniti(v: unknown) {
  if (!acc) return;
  const o = v as Partial<SeriView> | null | undefined;
  const next = typeof o?.simdi === 'number' && typeof o.en === 'number' ? { simdi: o.simdi, en: o.en } : null;
  if (JSON.stringify(next) === JSON.stringify(galibiyetSerisi())) return;
  try {
    if (next) localStorage.setItem(SERI_KEY, JSON.stringify({ id: acc.id, v: next }));
    else localStorage.removeItem(SERI_KEY);
  } catch {
    /* depolama kapalı */
  }
  for (const l of [...seriListeners]) l();
}

function applyCiftOkey(body: { ciftOkey?: unknown; ciftOkeyMor?: unknown }) {
  const until = ciftOkeyOn(body.ciftOkey) ?? null;
  const mor = until ? (ciftOkeyOn(body.ciftOkeyMor) ?? null) : null;
  if (until === ciftOkeyUntil() && mor === ciftOkeyMorUntil()) return;
  try {
    if (until && acc) localStorage.setItem(CIFT_KEY, JSON.stringify({ id: acc.id, until, ...(mor ? { mor } : {}) }));
    else localStorage.removeItem(CIFT_KEY);
  } catch {
    /* depolama kapalı */
  }
  for (const l of [...ciftListeners]) l();
}

/**
 * Botlarla oyunda okeyle bitiş KP'si yalnız test oyuncusu ve yapımcı hesabında verilir (kullanıcı kararı). Sunucunun
 * cevabı bu oturumda henüz gelmediyse (internetsiz açılış) son bilinen işaret geçerlidir.
 */
export function botOkeyReward(): boolean {
  return ownerFlag || (testerTruth ?? !!profile().tester);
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
  /** Posta kutusundan gelen ödülün başlığı (eski sunucuda yok). */
  title?: string;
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

/** Profil yanıtındaki posta kutusu (bkz. posta.ts); sunucu eskiyse bekleyen ödüller eski yoldan uygulanır. */
function applyMail(body: Record<string, unknown>) {
  const got = acc && applyMailReply(acc.id, body);
  if (!got) return applyGrants(body.grants);
  if (!got.length) return;
  grantQueue.push(...got.map(({ kp, title, text, gain }) => ({ kp, title, text, gain })));
  for (const l of [...grantListeners]) l();
}

/** Yolda kaybolan pot, iade ve Pass KP'si; ödül kartıyla gösterilir. */
function applyKpFis(raw: unknown) {
  const got = kpFisleri(raw);
  if (!got.length) return;
  grantQueue.push(...got);
  for (const l of [...grantListeners]) l();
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

// ------------------------------------------------------------ giriş sistemi (sunucuda GIRIS bayrağı)

/** Sunucuda giriş sistemi açık mı (profil yanıtındaki `login`). Kapalıyken aşağıdaki her şey etkisizdir. */
let loginOn = false;
/** Google / Apple ile koruma / giriş: açık sağlayıcılar (profil yanıtındaki `loginWith`); giriş sisteminden bağımsız açılabilir. */
let providersOpen: AuthProvider[] = [];
/** Misafirin online maç hakkı (profil yanıtındaki `misafir`); null: sınır yok, hesap kayıtlı ya da henüz bilinmiyor. */
let guest: GuestView | null = null;
const providerList = (v: unknown) => (Array.isArray(v) ? v.filter((p): p is AuthProvider => p === 'google' || p === 'apple') : []);
/** Ücretsiz oyun adı hakkı: 'needed' ilk ad sorulmalı · 'gift' öneriyi değiştirmeden geçti, bir hak duruyor. */
let nick: 'needed' | 'gift' | null = null;
const authListeners = new Set<() => void>();

const OFFLINE = 'Sunucuya ulaşılamadı, internetini kontrol et.';

export type AuthStatus =
  /** Giriş sistemi yok / kapalı: bugünkü oyun. */
  | 'off'
  /** Hesabını tamamla: çevrimiçi oynamak için kayıt gerekir (botlarla oyun serbest). */
  | 'guest'
  | 'registered'
  /** Bu cihazdaki oturum kapandı: yeniden giriş. */
  | 'signedOut';

export function authStatus(): AuthStatus {
  if (acc?.signedOut) return 'signedOut';
  if (!loginOn) return 'off';
  return acc?.registered ? 'registered' : 'guest';
}

/**
 * Çevrimiçi oyuna girilebilir mi (sunucu da ayrıca denetler). Misafir sınırı açıkken misafirde de true: arkadaş odası
 * hep serbesttir, "Maç Ara"dan önce ayrıca guestMatches() sorulur.
 */
export function canPlayOnline(): boolean {
  const s = authStatus();
  return s === 'off' || s === 'registered' || (s === 'guest' && !!guest);
}

/** Misafirin kalan online maç hakkı; null: sınır yok ya da hesap kayıtlı. `left` 0 iken "Maç Ara" kayıt ister. Değişince onAuthState. */
export function guestMatches(): GuestView | null {
  return acc?.registered || acc?.linked?.length ? null : guest;
}

/** Sunucunun bildirdiği hak (profil yanıtı ya da kayıt isteyen maç yanıtı). */
export function applyGuest(raw: unknown) {
  const v = raw as Partial<GuestView> | null | undefined;
  const next = v && typeof v.limit === 'number' && typeof v.left === 'number' ? { limit: v.limit, left: v.left } : null;
  if (JSON.stringify(next) === JSON.stringify(guest)) return;
  guest = next;
  authChanged();
}

/**
 * Google / Apple düğmesi gösterilebilir mi. Oturumu kapanmış, o sağlayıcıya bağlı hesapta da true (o hâlde sunucuya
 * sorulmaz; geri dönüş yolu odur).
 */
export function providerOpen(provider: AuthProvider): boolean {
  return providersOpen.includes(provider) || !!(acc?.signedOut && providerLinked(provider));
}

/** Bu cihazdaki hesap o sağlayıcıya bağlı mı (internetsizken son bilinen). authStatus() yalnız koruma açıkken 'off' kalır. */
export function providerLinked(provider: AuthProvider): boolean {
  return !!acc?.linked?.includes(provider);
}

/** Giriş adı (oyun içi ad değil); kayıtlı değilse null. */
export function loginName(): string | null {
  return acc?.user ?? null;
}

export function nickRight(): 'needed' | 'gift' | null {
  return authStatus() === 'registered' ? nick : null;
}

/** Giriş durumu, ad hakkı ya da oturum değişti; dönen işlev dinlemeyi bırakır. */
export function onAuthState(fn: () => void): () => void {
  authListeners.add(fn);
  return () => void authListeners.delete(fn);
}

function authChanged() {
  for (const l of [...authListeners]) l();
}

/** Profil yanıtı: `full` GET'tir (kayıt durumu ve ad hakkı yalnız orada gelir). */
function applyAuthReply(body: Record<string, unknown>, full: boolean) {
  const stamp = () => JSON.stringify([loginOn, providersOpen, nick, acc?.registered, acc?.linked]);
  const before = stamp();
  loginOn = body.login === true;
  providersOpen = providerList(body.loginWith);
  if (full) setLinked(body.providers);
  if (full && loginOn && acc) {
    nick = body.nick === 'needed' || body.nick === 'gift' ? body.nick : null;
    if (!!acc.registered !== (body.registered === true)) {
      if (body.registered === true) acc.registered = true;
      else {
        delete acc.registered;
        delete acc.user;
      }
      store();
    }
  }
  if (before !== stamp()) authChanged();
  applyGuest(body.misafir);
  applySureli(body.sureli);
  applyIlk(body.ilk);
}

function setLinked(raw: unknown) {
  const list = providerList(raw);
  if (!acc || String(acc.linked ?? []) === String(list)) return;
  if (list.length) acc.linked = list;
  else delete acc.linked;
  store();
}

/** Kayıtlı hesapta 401 { reason: 'signedOut' }: yeni hesap açılmaz, jeton ve ilerleme cihazda kalır. */
function markSignedOut() {
  if (!acc || acc.signedOut) return;
  acc.signedOut = true;
  store();
  if (timer) clearTimeout(timer);
  timer = null;
  state = 'signedOut';
  authChanged();
}

/** Eşitleme duruyor mu: oturum düştü, kapandı (karar oyuncunun) ya da hesap başka adrese taşındı. */
function halted(): boolean {
  return state === 'dropped' || state === 'signedOut' || !!acc?.tasindi;
}

function unauthorized(body: Record<string, unknown>) {
  if (body.reason === 'signedOut') markSignedOut();
  else if (body.reason === 'tasindi') markTasindi();
  else markDropped();
}

/** Sunucudaki kayıt durumunu ve ad hakkını tazele. */
export async function refreshAccount(): Promise<void> {
  if (busy) await busy;
  await sync();
}

export type AuthResult<T = object> = ({ ok: true } & T) | { ok: false; status: number; message: string; /** Sunucunun neden kodu (yoksa gelmez). */ reason?: string; /** Yalnız `signInWith` 'yok' yanıtında. */ mail?: true };

/** Giriş uçlarına çağrı. token=false: giriş, parola sıfırlama, hatırlatma (hesap anahtarı gönderilmez). */
async function auth(method: string, op: string, body?: unknown, token = true): Promise<AuthResult<{ body: Record<string, unknown> }>> {
  if (token && !acc) await sync();
  return sonuc(token && !acc ? null : await api(method, `/v1/auth/${op}`, body, false, token));
}

function sonuc(r: Reply | null): AuthResult<{ body: Record<string, unknown> }> {
  if (!r) return { ok: false, status: 0, message: OFFLINE };
  if (r.status < 200 || r.status > 299) return { ok: false, status: r.status, message: String(r.body.error ?? 'İşlem yapılamadı.'), ...(typeof r.body.reason === 'string' ? { reason: r.body.reason } : {}), ...(r.body.mail === true ? { mail: true as const } : {}) };
  return { ok: true, body: r.body };
}

const sentReply = (r: AuthResult<{ body: Record<string, unknown> }>): AuthResult<{ to: string; resendIn: number }> =>
  r.ok ? { ok: true, to: String(r.body.to ?? ''), resendIn: Number(r.body.resendIn ?? 0) } : r;

/** Giriş adı uygun mu (yazarken). */
export async function checkLoginName(username: string): Promise<AuthResult> {
  const r = await auth('GET', `check?username=${encodeURIComponent(username)}`);
  if (!r.ok) return r;
  return r.body.ok === true ? { ok: true } : { ok: false, status: 200, message: String(r.body.message ?? 'Bu ad olmaz') };
}

/**
 * Kayıt / "hesabını tamamla" (aynı işlem): bu cihazdaki hesaba giriş adı + e-posta + parola eklenir, kimlik ve
 * ilerleme aynı kalır. Adrese 6 haneli kod gider; `confirmCode` ile biter.
 */
export async function completeAccount(username: string, email: string, password: string): Promise<AuthResult<{ to: string; resendIn: number }>> {
  return sentReply(await auth('POST', 'protect', { username, email, password }));
}

export async function resendCode(): Promise<AuthResult<{ to: string; resendIn: number }>> {
  return sentReply(await auth('POST', 'resend', {}));
}

/** E-postadaki kod: kayıt (ya da adres değişikliği) tamamlanır. */
export async function confirmCode(code: string): Promise<AuthResult> {
  const r = await auth('POST', 'verify', { code });
  if (!r.ok) return r;
  if (acc) {
    acc.registered = true;
    if (typeof r.body.username === 'string') acc.user = r.body.username;
    store();
  }
  await refreshAccount(); // ad hakkı gelsin
  authChanged();
  return { ok: true };
}

/** İlk oyun adı önerisi (kutoyuncu4561). Seçim names.ts claimName(ad, false, true) ile yapılır. */
export async function suggestedNick(): Promise<string | null> {
  const r = await auth('GET', 'nick');
  return r.ok && typeof r.body.name === 'string' ? r.body.name : null;
}

/**
 * Giriş: bu cihaz o hesaba geçer, buluttaki ilerleme iner. Cihazdaki misafir ilerleme BİRLEŞTİRİLMEZ (ekran
 * önceden uyarır); misafir hesabın anahtarı `kut-account-eski`de kalır. Başarılıysa ekran oyunu yeniden yükler.
 */
export async function signIn(username: string, password: string, label?: string): Promise<AuthResult> {
  return adoptLogin(await auth('POST', 'login', { username, password, label }, false));
}

/** Parolamı unuttum: adres varlığı sızmasın diye yanıt her durumda aynıdır. */
export async function forgotPassword(username: string): Promise<AuthResult> {
  const r = await auth('POST', 'forgot', { username }, false);
  return r.ok ? { ok: true } : r;
}

/** Koddan sonra yeni parola; giriş de yapılmış olur (signIn gibi). */
export async function resetPassword(username: string, code: string, password: string, label?: string): Promise<AuthResult> {
  return adoptLogin(await auth('POST', 'reset', { username, code, password, label }, false));
}

/** Giriş adımı unuttum: ad(lar) adrese gönderilir. */
export async function remindLoginName(email: string): Promise<AuthResult> {
  const r = await auth('POST', 'remind', { email }, false);
  return r.ok ? { ok: true } : r;
}

export async function changePassword(old: string, password: string): Promise<AuthResult> {
  const r = await auth('POST', 'password', { old, password });
  return r.ok ? { ok: true } : r;
}

export async function changeEmail(password: string, email: string): Promise<AuthResult<{ to: string; resendIn: number }>> {
  return sentReply(await auth('POST', 'email', { password, email }));
}

// ------------------------------------------------------------ Google / Apple ("ilerlemeni koru")

/** Sağlayıcı düğmesinin verdiği belge (ID token) ve o düğmenin açıldığı tek kullanımlık değer. */
export interface LoginProof {
  token: string;
  nonce: string;
}

/** Düğme açılmadan önce: sağlayıcıya verilecek istemci kimliği (web) ve tek kullanımlık değer (validMs boyunca geçerli). */
export async function providerStart(provider: AuthProvider): Promise<AuthResult<{ nonce: string; clientId: string; validMs: number }>> {
  const r = await auth('POST', 'nonce', { provider }, false);
  return r.ok ? { ok: true, nonce: String(r.body.nonce), clientId: String(r.body.clientId), validMs: Number(r.body.validMs) } : r;
}

/**
 * Bu cihazdaki hesabı Google'a / Apple'a bağla: hesap ve ilerleme aynı kalır. `saved`: son ilerleme de buluta yazıldı.
 * reason 'baska': o kimlik başka oyun hesabına bağlı; aynı belgeyle `signInWith` o hesaba girer ·
 * 'dolu': bu hesapta aynı sağlayıcıdan başka kimlik var · 'belge': baştan (`providerStart`). Parolalı hesap parola ister (403).
 */
export async function linkProvider(provider: AuthProvider, proof: LoginProof, password?: string): Promise<AuthResult<{ saved: boolean }>> {
  if (!acc) await sync();
  const me = acc;
  const r = await auth('POST', 'link', { provider, token: proof.token, nonce: proof.nonce, ...(password !== undefined ? { password } : {}) });
  if (!r.ok) return r;
  if (acc && acc === me) {
    setLinked(r.body.providers);
    await refreshAccount();
    authChanged();
  }
  return { ok: true, saved: state === 'synced' };
}

/**
 * Google'a / Apple'a bağlı hesaba gir (signIn gibi: cihazdaki misafir ilerleme BİRLEŞTİRİLMEZ, ekran önceden uyarır).
 * reason 'yok': bağlı oyun hesabı yok, hiçbir şey değişmedi; aynı belgeyle `linkProvider` bu cihazdaki hesabı bağlar.
 * O yanıtta `mail`: aynı e-postayla açılmış bir hesap var.
 */
export async function signInWith(provider: AuthProvider, proof: LoginProof, label?: string): Promise<AuthResult> {
  return adoptLogin(await auth('POST', 'external', { provider, token: proof.token, nonce: proof.nonce, label }, false), provider);
}

/** Bağlantıyı kaldır. Hesabın başka giriş yolu yoksa reason 'tekYol'; parolalı hesap parola ister (403). */
export async function unlinkProvider(provider: AuthProvider, password?: string): Promise<AuthResult> {
  const r = await auth('POST', 'unlink', { provider, ...(password !== undefined ? { password } : {}) });
  if (!r.ok) return r;
  setLinked(r.body.providers);
  authChanged();
  return { ok: true };
}

// ------------------------------------------------------------ misafir hesabını başka tarayıcıda sürdürme

const MOVE_KEY = 'kut-devam';
const MOVE_RE = /^#devam=(k[a-z2-9]{19}\.[A-Za-z0-9]{20,80})$/;
/** Bu sayfa bir "tarayıcıda devam et" bağlantısıyla açıldı: bekleyen kod. */
let moveCode: string | null = null;

/** Adresteki kod alınır ve adresten silinir; sekme yenilenirse kaybolmasın diye oturum deposunda bekler. */
function readMove() {
  try {
    const code = MOVE_RE.exec(location.hash ?? '')?.[1];
    if (code) {
      if (code.split('.')[0] === acc?.id) return; // bağlantının alındığı tarayıcı: adres olduğu gibi kalır
      sessionStorage.setItem(MOVE_KEY, code);
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    moveCode = sessionStorage.getItem(MOVE_KEY);
  } catch {
    /* depolama kapalı */
  }
}

/**
 * Bu cihazdaki misafir hesabını başka tarayıcıda sürdürme bağlantısı (tek kullanımlık, `validMs` geçerli). Önce son
 * ilerleme buluta yazılır; yazılamazsa bağlantı verilmez. Bağlantı adres çubuğuna da konur: uygulamanın kendi
 * "tarayıcıda aç" menüsü de onu taşır.
 */
export async function startMove(): Promise<AuthResult<{ url: string; validMs: number }>> {
  if (!acc) await sync();
  if (acc?.dirty) await push();
  if (!acc || state !== 'synced') return { ok: false, status: 0, message: OFFLINE };
  const r = await auth('POST', 'move', {});
  if (!r.ok) return r;
  const path = `${location.pathname}${location.search}#devam=${String(r.body.code)}`;
  acc.move = true;
  store();
  try {
    history.replaceState(history.state, '', path);
  } catch {
    /* adres değişmese de bağlantı kopyalanır */
  }
  return { ok: true, url: location.origin + path, validMs: Number(r.body.validMs) };
}

/** Bu cihazdaki hesap bağlantıyla başka tarayıcıya geçti (buradaki oturum kapandı). */
export function movedAway(): boolean {
  return !!(acc?.signedOut && acc.move);
}

/** Sayfa "tarayıcıda devam et" bağlantısıyla mı açıldı. */
export function movePending(): boolean {
  return !!moveCode;
}

/** Onay ekranı için hesabın adı, seviyesi, KP'si ve rozet sayısı. reason 'bitti': süresi doldu ya da kullanıldı (bekleyen kod düşer). */
export async function moveInfo(): Promise<AuthResult<{ name: string; level: number; kp: number; badges: number }>> {
  const r = moveReply(await auth('POST', 'moveinfo', { code: moveCode }, false));
  return r.ok ? { ok: true, name: String(r.body.name), level: Number(r.body.level), kp: Number(r.body.kp), badges: Number(r.body.badges) } : r;
}

/**
 * Onaydan sonra: hesap bu kimliğe bağlanır ve bu tarayıcıda açılır (signInWith gibi: buradaki misafir ilerleme
 * BİRLEŞTİRİLMEZ, ekran önceden uyarır). reason 'baska': o kimlik başka oyun hesabına bağlı; aynı belgeyle `signInWith`
 * o hesaba girer · 'bitti' · 'belge': baştan (`providerStart`).
 */
export async function finishMove(provider: AuthProvider, proof: LoginProof, label?: string): Promise<AuthResult> {
  const r = moveReply(await auth('POST', 'moveend', { code: moveCode, provider, token: proof.token, nonce: proof.nonce, label }, false));
  if (r.ok) dropMove(); // kod harcandı
  return adoptLogin(r, provider);
}

/** Oyuncu vazgeçti: kod unutulur, bu tarayıcıdaki hesapla sürer. */
export function dropMove() {
  moveCode = null;
  try {
    sessionStorage.removeItem(MOVE_KEY);
  } catch {
    /* depolama kapalı */
  }
}

function moveReply<T>(r: AuthResult<T>): AuthResult<T> {
  if (!r.ok && r.reason === 'bitti') dropMove();
  return r;
}

/** `misafir`: gelen hesap kayıtsız (adres taşıma). */
async function adoptLogin(r: AuthResult<{ body: Record<string, unknown> }>, provider?: AuthProvider, misafir = false): Promise<AuthResult> {
  if (!r.ok) return r;
  const id = String(r.body.id);
  const token = String(r.body.token);
  if (busy) await busy; // süren eşitleme eski hesabındır
  if (timer) clearTimeout(timer);
  timer = null;
  const prev = acc;
  const prevState = state;
  acc = { id, token, rev: 0, dirty: false, ...(provider ? { linked: [provider] } : {}), ...(misafir || (provider && !loginOn) ? {} : { registered: true }), ...(typeof r.body.username === 'string' ? { user: r.body.username } : {}) };
  const p = await api('GET', profilePath());
  if (!p || p.status !== 200) {
    acc = prev;
    state = prevState;
    store(); // gelen hesap reddedildiyse cihazda önceki hesap yazılı kalsın
    return { ok: false, status: p?.status ?? 0, message: p ? 'Hesap açılamadı, yeniden dene.' : OFFLINE };
  }
  const rev = Number(p.body.rev ?? 0);
  // aynı hesaba yeniden giriş ve bulut o günden beri değişmemiş: cihazda biriken ilerleme korunur
  const keep = prev?.id === id && prev.dirty && prev.rev === rev;
  if (prev && prev.id !== id) backupDropped(prev);
  if (prev?.id !== id) surenUnut();
  if (!keep) {
    resetProfile();
    gizlilikKalsin();
    if (p.body.profile) adoptProfile(p.body.profile);
  }
  acc.rev = rev;
  acc.dirty = keep || !p.body.profile;
  store();
  state = acc.dirty ? 'pending' : 'synced';
  applyNameReply(p.body);
  setOwnerFlag(p.body.owner === true);
  applyTesterReply(p.body);
  applyCiftOkey(p.body);
  applyCounts(p.body);
  applyMasa(p.body.masa);
  applySeriYaniti(p.body.seri);
  applyMail(p.body);
  applyKpFis(p.body.kpFis);
  payGiftDebits(p.body.giftDebits);
  applyParca(p.body.parca); // buluttaki profil yerine konduktan sonra: işlenmemiş KP'yi de ekler
  applyPassView(p.body.pass);
  applyAuthReply(p.body, true);
  applyGizlilik(p.body.gizlilik);
  kapiyiAc();
  if (acc.dirty) await push();
  if (prevState === 'dropped') dropListeners.forEach((fn) => fn());
  authChanged();
  return { ok: true };
}

// ------------------------------------------------------------ misafir hesabını oyunun yeni adresine taşıma

/*
 * Uçlar ve sıra: core/adresTasima.ts. Tarayıcı deposu adrese bağlıdır; hesap eski sayfadan yenisine tek kullanımlık
 * kodla geçer, anahtar adrese hiç yazılmaz. Buradaki hiçbir şey kendiliğinden çalışmaz: pencereler, sunucu taşımayı
 * duyurduysa çağırır.
 */
const TASI_KOD = 'kut-tasi-kod';
const TASI_KEY = 'kut-tasi';
const KOD_RE = /^k[a-z2-9]{19}\.[A-Za-z0-9]{20,80}$/;
const BITTI = { ok: false, status: 410, reason: 'bitti', message: 'Bu bağlantının süresi doldu ya da kullanıldı, eski adresten yeniden dene.' } as const;

/** Sunucunun duyurduğu özellikler; hesap AÇMADAN okunur. Kısa sürede yanıt gelmezse null. */
export async function surumYetenek(ms = 3000): Promise<readonly string[] | null> {
  for (const base of API_URLS) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(base + VERSION_PATH, { method: 'GET', headers: {}, signal: ctrl.signal });
      const { protokol } = (await res.json()) as { protokol?: unknown };
      if (res.status === 200 && Array.isArray(protokol)) return protokol.filter((x): x is string => typeof x === 'string');
    } catch {
      /* sıradaki adres */
    } finally {
      clearTimeout(t);
    }
  }
  return null;
}

let hesapSozu: Promise<unknown> | null = null;
/** initAccount'tan önce: bu cihazda hesap yokken yenisi, söz bitmeden açılmaz (gizlilik kapısından ayrı). Hesap varken etkisiz. */
export function hesapBeklesin(soz: Promise<void>) {
  hesapSozu = soz.catch(() => {});
}

/** Sunucu söyledi: hesap başka adrese taşınmış. Jeton ve ilerleme cihazda kalır, yeni hesap açılmaz, eşitleme durur. */
function markTasindi() {
  if (!acc || acc.tasindi) return;
  acc.tasindi = true;
  store();
  if (timer) clearTimeout(timer);
  timer = null;
  state = 'offline';
  authChanged();
}

/** Bu cihazdaki hesap oyunun başka adresine taşındı (yeniden açılışta da). Değişince onAuthState. */
export function tasindiMi(): boolean {
  return !!acc?.tasindi;
}

/** Eski sayfa: bekleyen her şey gönderilir, sonra kod alınır. Biri gidemezse kod alınmaz ('gonderilemedi'); hesap burada açık kalır. */
export async function tasiBasla(): Promise<AuthResult<{ code: string; validMs: number }>> {
  const yetenek = await surumYetenek();
  if (!yetenek) return { ok: false, status: 0, message: OFFLINE };
  if (!yetenek.includes(CAP_TASI)) return { ok: false, status: 404, reason: 'kapali', message: 'Taşıma şu an kapalı.' };
  if (!acc) await sync();
  if (acc?.tasindi) return { ok: false, status: 401, reason: 'tasindi', message: 'Hesabın yeni adrese taşındı, oradan devam et.' };
  if (!acc) return { ok: false, status: 0, message: OFFLINE };
  if (halted()) return { ok: false, status: 401, message: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' };
  if (!(await hepsiniYaz()) || !(await videolariGonder())) return { ok: false, status: 0, reason: 'gonderilemedi', message: 'İlerlemen kaydedilemedi, internetini kontrol edip yeniden dene.' };
  const r = sonuc(await api('POST', '/v1/tasi/bas', {}));
  if (!r.ok) {
    if (r.reason === 'tasindi') markTasindi();
    return r;
  }
  return { ok: true, code: String(r.body.code), validMs: Number(r.body.validMs) };
}

/** Profil, internetsiz KP ve Pass puanı aynı yazmayla gider: değişiklik görünmese de yazılır. true: sunucu son hâli aldı. */
async function hepsiniYaz(): Promise<boolean> {
  for (let i = 0; i < 3; i++) {
    if (pushing) await pushing;
    if (!acc || halted()) return false;
    acc.dirty = true;
    const once = yazildi;
    await push();
    if (yazildi > once && !acc.dirty) return true;
    if (state === 'offline') return false; // öbür durumda (başka cihaz yazmış, bu sırada değişmiş) yeniden
  }
  return false;
}

let tasiKod: string | null = null;
/** Yeni sayfa: adresten okunan kod. Sekme yenilenirse kaybolmasın diye oturum deposunda bekler. */
export function tasiKodu(code: string) {
  if (!KOD_RE.test(code)) return;
  tasiKod = code;
  try {
    sessionStorage.setItem(TASI_KOD, code);
  } catch {
    /* depolama kapalı */
  }
}

function bekleyenKod(): string | null {
  try {
    tasiKod ??= sessionStorage.getItem(TASI_KOD);
  } catch {
    /* depolama kapalı */
  }
  return tasiKod;
}

function koduUnut() {
  tasiKod = null;
  try {
    sessionStorage.removeItem(TASI_KOD);
  } catch {
    /* depolama kapalı */
  }
}

interface YarimTasima {
  code: string;
  anahtar: string;
}

/** Oyuncu onayladı, yeni anahtar saklandı ama taşımanın bittiği görülmedi. */
function yarim(): YarimTasima | null {
  try {
    const y = JSON.parse(localStorage.getItem(TASI_KEY) ?? 'null') as Partial<YarimTasima> | null;
    return typeof y?.code === 'string' && KOD_RE.test(y.code) && typeof y.anahtar === 'string' ? (y as YarimTasima) : null;
  } catch {
    return null;
  }
}

const kimin = (code: string) => code.split('.')[0];

/** Yarım taşımanın anahtarı atılmaz, yedeğe geçer: sunucu onu kabul etmiş olabilir. */
function yarimiKaldir(yedekle: boolean) {
  const y = yarim();
  if (y && yedekle) backupDropped({ id: kimin(y.code), token: `${kimin(y.code)}.${y.anahtar}`, rev: 0, dirty: false });
  try {
    localStorage.removeItem(TASI_KEY);
  } catch {
    /* depolama kapalı */
  }
}

/** Bekleyen kod var ya da taşıma yarıda kalmış (bu sayfada başka hesap açılmış olsa da). */
export function tasiBekliyor(): boolean {
  return !!bekleyenKod() || !!yarim();
}

/** Oyuncu onayladı ama taşıma bitmedi: `tasiBitir` sormadan yeniden çağrılabilir. */
export function tasiYarim(): boolean {
  return !!yarim();
}

/** Onay ekranı için hesabın özeti. 'bitti': kod geçersiz (yarıda kalmamışsa unutulur). */
export async function tasiBilgi(): Promise<AuthResult<{ name: string; level: number; kp: number; badges: number }>> {
  const code = bekleyenKod() ?? yarim()?.code;
  if (!code) return BITTI;
  const r = sonuc(await api('POST', '/v1/tasi/bilgi', { code }, false, false));
  if (!r.ok) {
    if (r.reason === 'bitti' && !yarim()) koduUnut();
    return r;
  }
  return { ok: true, name: String(r.body.name), level: Number(r.body.level), kp: Number(r.body.kp), badges: Number(r.body.badges) };
}

let bitiyor: Promise<AuthResult> | null = null;
/**
 * Onaydan sonra: hesap bu sayfaya geçer, buluttaki ilerleme iner. Buradaki misafir ilerleme BİRLEŞTİRİLMEZ (ekran önceden
 * sorar), hesabı `kut-account-eski`de kalır. Yanıt gelmezse (status 0) yeniden çağrılınca aynı anahtarla sürer.
 * 'depo': bu tarayıcı saklayamıyor, taşıma başlamadı. Başarılıysa ekran oyunu yeniden yükler.
 */
export function tasiBitir(): Promise<AuthResult> {
  return (bitiyor ??= bitir().finally(() => (bitiyor = null)));
}

async function bitir(): Promise<AuthResult> {
  const kod = bekleyenKod();
  let y = yarim();
  if (kod && kod !== y?.code) {
    if (y) yarimiKaldir(true);
    y = { code: kod, anahtar: newAccountCredentials().secret };
    try {
      localStorage.setItem(TASI_KEY, JSON.stringify(y));
    } catch {
      /* aşağıda geri okunur */
    }
    // sunucuya gitmeden önce: saklanamayan anahtar hesabı ulaşılmaz bırakırdı
    if (yarim()?.anahtar !== y.anahtar) {
      yarimiKaldir(false);
      return { ok: false, status: 0, reason: 'depo', message: 'Bu tarayıcı oyunu saklayamıyor, hesabın eski adreste duruyor.' };
    }
  }
  if (!y) return BITTI;
  const id = kimin(y.code);
  const token = `${id}.${y.anahtar}`;
  const r = sonuc(await api('POST', '/v1/tasi/bitir', { code: y.code, anahtar: y.anahtar }, false, false));
  // kod düşmüş olsa da anahtar daha önce kabul edilmiş olabilir: hesap onunla açılıyorsa taşıma bitmiştir
  if (!r.ok && r.status !== 410 && r.status !== 404) return r;
  const a = await adoptLogin({ ok: true, body: { id, token } }, undefined, true);
  if (a.ok) {
    if (load()?.token === token) yarimiKaldir(false);
    koduUnut();
    return a;
  }
  if (a.status !== 401) return a;
  tasiVazgec();
  return r.ok ? BITTI : r;
}

/** Onaydan önce vazgeçildi ya da kod bitti: unutulur, bu sayfadaki hesapla sürülür. */
export function tasiVazgec() {
  koduUnut();
  yarimiKaldir(true);
}

/**
 * Bu cihazdan çık (all: bütün cihazlardan). Bekleyen yedek önce gönderilir; gönderilemezse çıkılmaz (ilerleme
 * kaybolmasın). Sonra cihaz boş misafir olur; hesap ve ilerleme sunucuda durur.
 */
export async function signOut(all = false): Promise<AuthResult> {
  if (acc && !acc.signedOut) {
    if (acc.dirty) await push();
    if (acc.dirty) return { ok: false, status: 0, message: OFFLINE };
    const r = await auth('POST', 'logout', all ? { all: true } : {});
    if (!r.ok && r.status !== 401) return r;
  }
  forgetAccount();
  // önceki hesabın işaretleri bu cihazda kalmaz
  testerTruth = null;
  owner = null;
  ownerAsked = false;
  setOwnerFlag(false);
  authChanged();
  return { ok: true };
}

/** Cihazdaki hesap ve ilerleme silinir (çıkış / hesap silme sonrası). */
function forgetAccount() {
  if (timer) clearTimeout(timer);
  timer = null;
  acc = null;
  store();
  state = 'none';
  nick = null;
  guest = null;
  resetProfile();
  gizlilikUnut();
  forgetPosta();
  forgetParca();
  forgetOfflineKp();
  surenUnut();
}

// kayıtsız hesapta alan hiç gitmez (giriş sistemi kapalıyken iletiler bugünkünün aynısı)
bindAccountKey(() => (acc?.registered && !acc.signedOut ? acc.token : null));
bindSurenHesap(() => acc?.id ?? null);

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

/** Silinen hesabın yedeği cihazda kalmaz (başka hesapların yedeğine dokunulmaz). */
function dropBackup(id: string) {
  try {
    const list = oldAccounts();
    const keep = list.filter((o) => o.id !== id);
    if (keep.length === list.length) return;
    if (keep.length) localStorage.setItem(OLD_KEY, JSON.stringify(keep));
    else localStorage.removeItem(OLD_KEY);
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

/**
 * Başarısı durum kodundan belli olan işlemler: gövdesi okunmasa da sonuç "oldu"dur. Yinelenirse sunucu "zaten yapılmış"
 * diye reddedebilir, oyuncuya boşuna hata gösterilmez.
 */
const DURUM_YETER = /^(DELETE \/v1\/account|POST \/v1\/(name|destek|bildir|mesaj\/(ayar|okundu)|friends\/(respond|withdraw|remove|block|settings)|owner\/posta\/off|auth\/(verify|password|logout|forgot|remind|link)))$/;

/** Yanıtın gövdesi; okunamadıysa (yolda kesildi, JSON değil) null. */
const govdeOku = async (res: Response): Promise<Record<string, unknown> | null> => {
  const v = (await res.json().catch(() => null)) as unknown;
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
};

/**
 * İsteği sırayla adreslere dener (asıl adres engelliyse yedek). Hiçbirine ulaşılamazsa null. Gövdesi okunamayan yanıt da
 * null'dır (başarı, 401 ve 409: anlamı gövdededir); sunucu isteği işlemiş olabileceğinden kendiliğinden yinelenmez.
 */
async function api(method: string, path: string, body?: unknown, keepalive = false, auth = true): Promise<Reply | null> {
  const sent = auth ? acc?.token : undefined;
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
      const okunan = await govdeOku(res);
      if (res.status < 500) reportNet(true);
      if (!okunan && ((res.status >= 200 && res.status < 300) || res.status === 401 || res.status === 409) && !DURUM_YETER.test(`${method} ${path}`)) return null;
      const json = okunan ?? {};
      // hangi çağrı olursa olsun: bu anahtarın oturumu kapandıysa giriş istenir
      if (res.status === 401 && json.reason === 'signedOut' && sent && acc?.token === sent) markSignedOut();
      return { status: res.status, body: json };
    } catch {
      /* sıradaki adres */
    } finally {
      clearTimeout(t);
    }
  }
  reportNet(false);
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

let gizlilikYanit: unknown;
let gizlilikGidiyor = false;

/** Profil yanıtındaki `gizlilik`: cihazda görülmüş ama hesapta yazmayan sürüm bildirilir (ulaşmazsa sonraki yanıtta yine). */
function applyGizlilik(raw: unknown) {
  gizlilikYanit = raw;
  const body = gizlilikYaniti(raw);
  if (!body || gizlilikGidiyor || !acc || halted()) return;
  const me = acc;
  gizlilikGidiyor = true;
  void api('POST', '/v1/gizlilik', body)
    .then((r) => {
      if (r?.status === 200 && acc === me) gizlilikYanit = r.body.gizlilik;
    })
    .finally(() => (gizlilikGidiyor = false));
}
// düğmeye basılınca: özellik bu oturumda duyulduysa hemen bildirilir
bindGizlilikGonder(() => acc && applyGizlilik(gizlilikYanit));

/** Uygulama açılışında bir kez: hesabı hazırla, buluttakiyle karşılaştır, değişiklikleri izle. */
export function initAccount() {
  if (started) return;
  started = true;
  readMove();
  onProfile(() => {
    if (!acc) return;
    acc.dirty = true;
    edited = true;
    store();
    if (halted()) return; // N40: düşen oturumda yedek gönderilmez (ilerleme cihazda birikir)
    state = 'pending';
    schedulePush();
  });
  // uygulama arka plana alınırken bekleyen yedeği hemen gönder
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && acc?.dirty && !halted()) void push(true);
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
  setTimeout(() => void (halted() ? undefined : sync()), 60_000);
}

/** Hesap bu açılışta kuruldu ve posta kutusu henüz okunmadı: ilk yedekten sonra bir kez okunur. */
let unread = false;

/** Hesap yoksa aç; varsa buluttakini oku (daha yeniyse al), sonra bekleyeni gönder. */
async function sync(): Promise<void> {
  if (busy) return busy;
  // adres taşıması sürüyor: gelen hesap varken boşuna yenisi açılmaz
  if (!acc && hesapSozu) await hesapSozu;
  // yeni oyuncu: hesap, gizlilik bilgilendirmesi görülünce açılır (kapı yoksa hemen)
  const kapi = !acc && !halted() ? kapidaBekle() : null;
  if (kapi) await kapi;
  if (busy) return busy;
  if (halted()) return; // N40: oyuncu karar verene kadar ne yeni hesap ne yedek
  busy = (async () => {
    state = 'syncing';
    if (acc) {
      const r = await api('GET', profilePath());
      if (!r) {
        goOffline();
        return;
      }
      if (r.status === 401) {
        // N40: sunucu hesabı tanımıyor. Jeton SİLİNMEZ, yeni hesap sessizce AÇILMAZ:
        // yedeklenir, durum 'dropped' olur; uyarıyı ekran gösterir, kararı oyuncu verir.
        unauthorized(r.body);
        return;
      } else {
        unread = false;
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
        applyCiftOkey(r.body);
        applyCounts(r.body);
        applyMasa(r.body.masa);
        applySeriYaniti(r.body.seri);
        applyMail(r.body);
        applyKpFis(r.body.kpFis);
        payGiftDebits(r.body.giftDebits); // masada ödenemeyen hediye (eski sunucu göndermez)
        applyParca(r.body.parca);
        applyAuthReply(r.body, true);
        applyGizlilik(r.body.gizlilik);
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
      unread = true;
      store();
    }
    if (pendingOfflineKp() > 0) acc.dirty = true; // K36: bekleyen internetsiz ödül profil yazmasıyla gider
    state = acc.dirty ? 'pending' : 'synced';
  })().finally(() => {
    busy = null;
  });
  await busy;
  if (acc?.dirty && !halted()) await push();
}

/** Süren yükleme (aynı anda tek yükleme); sonucu: sunucu yanıtladı ve yedek güncel. */
let pushing: Promise<boolean> | null = null;
/** Sunucunun kabul ettiği yazma sayısı. */
let yazildi = 0;
/** Yükleme başladığından beri profil kaydedildi mi. */
let edited = false;

/** Bekleyen yedeği gönderir. Süren yükleme varsa onu bekler, yalnız o sırada değişen bir şey varsa yeniden gönderir. */
async function push(keepalive = false): Promise<void> {
  while (pushing) {
    if (await pushing) continue;
    // yükleme olmadı: hemen üstüne gidilmez, bekleyen yedek sonra denenir
    if (acc?.dirty && !timer && !halted()) schedulePush(30_000);
    return;
  }
  pushing = upload(keepalive).finally(() => {
    pushing = null;
  });
  await pushing;
}

async function upload(keepalive: boolean): Promise<boolean> {
  if (!acc || !acc.dirty || halted()) return true;
  const me = acc;
  const before = JSON.stringify(profile());
  const sent = JSON.parse(before) as unknown;
  edited = false;
  // §54 K8: herkese açık özet (arkadaş listesinde görünür); eski sunucu yok sayar
  // §61 nameApi: ad /v1/name ile değişir; profil yolu adı değiştirmez, sunucu kayıtlı adı döner
  // §72 B: pass olayları aynı yazmayla (günün toplamı + tamamlanan görevler; tekrar güvenli)
  const passEv = passEvents();
  const offKp = offlineDays(); // K36: internetsiz bot oyununun gün toplamları (tekrar güvenli)
  const r = await api('PUT', '/v1/profile', { profile: sent, baseRev: acc.rev, card: publicCard(), nameApi: 1, ...(passEv ? { passEvents: passEv } : {}), ...(offKp ? { offlineKp: offKp } : {}) }, keepalive);
  if (acc !== me) return true; // bu arada başka hesaba geçildi / çıkıldı: yanıt eski hesabındır
  if (!r) {
    state = 'offline';
    schedulePush(30_000); // sonra tekrar dene
    return false;
  }
  if (r.status === 200) {
    yazildi++;
    acc.rev = Number(r.body.rev);
    // yükleme sürerken değişen ilerleme bu yedekte yok: ayrıca gönderilir (içerik aynıysa gönderilmez)
    acc.dirty = edited && JSON.stringify(profile()) !== before;
    state = acc.dirty ? 'pending' : 'synced';
    if (acc.dirty && !timer) schedulePush();
    store();
    applyNameReply(r.body);
    applyAuthReply(r.body, false);
    applyGizlilik(r.body.gizlilik);
    applyCiftOkey(r.body);
    applyCounts(r.body);
    applyMasa(r.body.masa);
    applySeriYaniti(r.body.seri);
    applyTesterReply(r.body); // yeni açılan hesapta GET olmadan da düzelir
    applyPassView(r.body.pass);
    applyParca(r.body.parca);
    if (applyOfflineReply(r.body.offlineKp, offKp)) setTimeout(() => void sync(), 0); // yeni mesaj kutuya insin
    if (unread && postaScreen()) setTimeout(() => void sync(), 0); // yeni hesabın kutusu (hoş geldin) ilk açılışta gelsin
  } else if (r.status === 409) {
    // başka cihaz daha yeni yazmış: buluttakini al
    const { grantsDone: had = [], giftsDone: paid = [] } = sent as { grantsDone?: string[]; giftsDone?: string[] };
    if (r.body.profile) adoptProfile(r.body.profile);
    // az önce alınan ödülün KP'si (ya da ödenen hediye) bu profille gitti ama fişi açık: hemen yeniden okunur ve işlenir
    if (had.some((id) => !profile().grantsDone?.includes(id)) || paid.some((k) => !profile().giftsDone?.includes(k))) setTimeout(() => void sync(), 0);
    mergePassItems(); // buluttaki profil pass eşyası olmadan yazılmış olabilir (eski istemci)
    acc.rev = Number(r.body.rev ?? acc.rev);
    acc.dirty = pendingOfflineKp() > 0; // bu yazma sayılmadı: bekleyen internetsiz ödül yeniden gider
    state = acc.dirty ? 'pending' : 'synced';
    if (acc.dirty && !timer) schedulePush();
  } else if (r.status === 401) {
    unauthorized(r.body); // N40: jeton kalır, yeni hesap açılmaz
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
 * Hesabı kalıcı olarak sil: sunucudaki veri + cihazdaki ilerleme. Sunucuya ulaşılamazsa ya da sunucu
 * hesabı tanımazsa cihazdan da bir şey silinmez ve false döner (yarım silme olmasın).
 */
export async function deleteAccount(): Promise<boolean> {
  return (await deleteAccountWith()).ok;
}

/**
 * Aynı silme; kayıtlı hesap parola ister (sunucu denetler), ret nedeni `message`dadır.
 * `reason: 'taninmadi'`: sunucu bu cihazdaki hesabı tanımıyor, silme yapılamadı (hesap sunucuda duruyor da olabilir,
 * önceden silinmiş de). Ekran bunu söyler ve isterse `forgetDevice()` ile yalnız cihazdaki kaydı siler.
 */
export async function deleteAccountWith(password?: string): Promise<AuthResult> {
  if (timer) clearTimeout(timer);
  if (acc) {
    const r = await api('DELETE', '/v1/account', password !== undefined ? { password } : undefined);
    if (!r) return { ok: false, status: 0, message: OFFLINE };
    if (r.status === 401 && r.body.reason === 'tasindi') {
      markTasindi();
      return { ok: false, status: 401, reason: 'tasindi', message: String(r.body.error ?? 'Hesabın yeni adrese taşındı.') };
    }
    // oturumu kapanmış kayıtlı hesap silinmiş sayılmaz: önce giriş
    if (r.status === 401 && r.body.reason !== 'signedOut') return { ok: false, status: 401, reason: 'taninmadi', message: 'Sunucu bu hesabı tanımıyor, silme yapılamadı.' };
    if (r.status !== 200) return { ok: false, status: r.status, message: String(r.body.error ?? 'Hesap silinemedi.') };
  }
  forgetDevice();
  return { ok: true };
}

/** Yalnız bu cihazdaki kaydı siler (hesap, ilerleme, jeton yedeği); sunucudaki hesaba dokunmaz. */
export function forgetDevice(): void {
  if (acc) dropBackup(acc.id);
  const wasDropped = state === 'dropped';
  forgetAccount();
  if (wasDropped) dropListeners.forEach((fn) => fn());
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
): Promise<{ ok: true; already: boolean; reward: { label: string; tester?: boolean; kp?: number }; mail?: string } | { ok: false; message: string }> {
  if (!acc) await sync();
  if (!acc) return { ok: false, message: 'Sunucuya ulaşılamadı, internetini kontrol et.' };
  // kutu ekranı açıksa KP'li kod kutuya düşer (yanıt kaybolsa da ödül durur)
  const r = await api('POST', '/v1/redeem', { code, ...(postaActive() ? { posta: 1 } : {}) });
  if (!r) return { ok: false, message: 'Sunucuya ulaşılamadı, internetini kontrol et.' };
  if (r.status !== 200) return { ok: false, message: String(r.body.error ?? 'Kod kullanılamadı.') };
  const reward = r.body.reward as { label: string; tester?: boolean; kp?: number };
  if (reward.tester) testerTruth = true; // sunucu kodu az önce doğruladı (§64 R2: hediye hemen verilir)
  if (typeof r.body.mail === 'string') {
    void sync();
    return { ok: true, already: false, reward: { ...reward, kp: undefined }, mail: r.body.mail }; // KP, kutudaki AL ile
  }
  return { ok: true, already: !!r.body.already, reward };
}

/** Herkese açık oyuncu özeti (arkadaş listesi, çağrı kartı; §54 K8). */
export function publicCard() {
  const p = profile();
  return { name: p.name, avatar: p.avatar, color: p.color, ...playerCard() };
}

bindPassApi(async (m, p, b) => {
  if (p !== '/v1/pass/claim') return accountApi(m, p, b);
  const r = await accountApi(m, p, { ...(b as object), fis: 1 }); // eski sunucu yok sayar
  return r?.status === 200 ? { ...r, body: passYaniti(r.body) } : r;
});
bindTesterPass(async (pass) => (await checkTesterPass(pass)).ok);
bindOfflineKp(() => (acc && !halted() ? acc.id : null));
// bağlantı yokken (yalnız bu bilgi kullanılıyorsa) olağan eşitleme denenir; oturum düşmüşse yalnız ulaşılıyor mu bakılır
bindProbe(() => (halted() ? api('GET', '/v1/profile') : sync()));
bindPosta({
  id: () => (acc && !halted() ? acc.id : null),
  api: (m, p, b) => accountApi(m, p, b),
  flush: async () => {
    if (!acc) return;
    acc.dirty = true;
    await push();
  },
  refresh: () => sync(),
});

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
export async function testerRooms(pass: string): Promise<{ ok: true; rooms: RoomSummary[] } | { ok: false; reason: TesterPassFail; message: string }> {
  const none = { ok: false as const, reason: 'baglanti' as const, message: 'Sunucuya ulaşılamadı.' };
  if (!acc) await sync();
  if (!acc) return none;
  const r = await api('POST', '/v1/rooms', { pass });
  if (!r) return none;
  if (r.status !== 200) return { ok: false, reason: r.status === 403 ? 'sifre' : r.status === 429 ? 'sinir' : 'baglanti', message: String(r.body.error ?? 'Liste alınamadı.') };
  return { ok: true, rooms: (r.body.rooms as RoomSummary[]) ?? [] };
}

/** Test şifresi neden geçmedi: yanlış (ya da yetki yok) · çok deneme · sunucuya ulaşılamadı. */
export type TesterPassFail = 'sifre' | 'sinir' | 'baglanti';

/** TEST ARAÇLARI şifresi doğru mu: yalnız sunucu bilir (eski sunucuda da aynı uç). `message` ekranda gösterilebilir. */
export async function checkTesterPass(pass: string): Promise<{ ok: true } | { ok: false; reason: TesterPassFail; message: string }> {
  const r = await testerRooms(pass);
  if (r.ok) return { ok: true };
  return { ...r, message: r.reason === 'sifre' ? 'Şifre yanlış.' : r.reason === 'sinir' ? r.message : 'Sunucuya ulaşılamadı.' };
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
  const off = 'Sunucuya ulaşılamadı, internetini kontrol et.';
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
