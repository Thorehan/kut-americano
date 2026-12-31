import { type GameLength, type GameState, type MasaId, ROOM_SUMMARY_TTL_MS } from '@kut/core';

/**
 * Süren online oyunun cihazda kalan kaydı: sekme kapansa da oyuna dönülebilsin. `connection.session`dan ayrıdır
 * (o yalnız bu sekmenindir ve menü ona kendiliğinden döner); bu kayıt hiçbir şeyi kendiliğinden başlatmaz.
 * Kaydı connection.ts yazar ve siler; ekranlar okur.
 */
export interface SurenKayit {
  code: string;
  /** Koltuk anahtarı: adrese (URL) ve ekrana yazılmaz. */
  token: string;
  /** Maç Ara odası. */
  mac?: true;
  /** Oyun başladıysa: uzunluk, eşli mi, Maç Ara masası, son görülen el ve toplam el. */
  uzunluk?: GameLength;
  esli?: true;
  masa?: MasaId;
  el?: number;
  toplam?: number;
}

interface Depo extends SurenKayit {
  /** Oyunda son görüldüğü an. */
  at: number;
  /** Açan hesap (biliniyorsa). */
  h?: string;
  /** Oyunun açık olduğu sekme. */
  sekme?: string;
}

const KEY = 'kut-suren';
/** Açık sekme işaretini bağlantı 25 sn'de bir tazeler; arka plandaki sekmede tarayıcı bunu dakikada bire indirebilir. */
const ACIK_MS = 150_000;
const SEKME = Math.random().toString(36).slice(2, 10);

let hesap: () => string | null = () => null;
/** Cihazdaki hesabın kimliği (account.ts bağlar): başka hesabın kaydı gösterilmez. */
export function bindSurenHesap(fn: () => string | null) {
  hesap = fn;
}

const dinleyen = new Set<() => void>();
/** Kayıt yazılınca, değişince ya da silinince (başka sekmede de) çağrılır. */
export function onSuren(fn: () => void): () => void {
  dinleyen.add(fn);
  return () => dinleyen.delete(fn);
}
const haber = () => [...dinleyen].forEach((fn) => fn());

function oku(): Depo | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Depo | null;
    if (!d || typeof d.code !== 'string' || typeof d.token !== 'string' || typeof d.at !== 'number') return null;
    if (Date.now() - d.at > ROOM_SUMMARY_TTL_MS) return null;
    const h = hesap();
    return d.h && h && d.h !== h ? null : d;
  } catch {
    return null;
  }
}
function yaz(d: Depo | null) {
  try {
    if (d) localStorage.setItem(KEY, JSON.stringify(d));
    else localStorage.removeItem(KEY);
  } catch {
    /* depolama yok */
  }
}

/** Dönülebilecek oyun; yoksa, süresi geçtiyse ya da başka hesabınsa null. */
export function surenKayit(): SurenKayit | null {
  const d = oku();
  if (!d) return null;
  const { at: _a, h: _h, sekme: _s, ...k } = d;
  return k;
}

/** Oyun bu tarayıcının başka bir sekmesinde açık görünüyor. Mobil uygulamada sekme yok: hep false. */
export function surenBaskaSekmede(): boolean {
  if ((globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) return false;
  const d = oku();
  return !!d?.sekme && d.sekme !== SEKME && Date.now() - d.at < ACIK_MS;
}

/** Kaydı siler. `token` verilirse yalnız o koltuğunkini (başka sekmenin yeni oyunu silinmesin). */
export function surenUnut(token?: string) {
  const d = oku();
  if (token !== undefined && d?.token !== token) return;
  yaz(null);
  if (d) haber();
}

/** Odaya girildi. `donus`: eski koltuğa dönüldü; bu arada başka sekmede başka oyuna girildiyse onun kaydı kalır. */
export function surenGiris(s: { code: string; token: string; mac?: true }, donus: boolean) {
  const d = oku();
  if (donus && d && d.token !== s.token) return;
  const h = hesap() ?? d?.h;
  yaz({ ...(d?.token === s.token ? d : {}), code: s.code, token: s.token, ...(s.mac ? { mac: true as const } : {}), ...(h ? { h } : {}), at: Date.now(), sekme: SEKME });
  haber();
}

/** Oyunun durumu geldi: tür, masa ve el yazılır; oyun bittiyse kayıt silinir. */
export function surenDurum(s: { code: string; token: string; mac?: true }, v: Pick<GameState, 'phase' | 'length' | 'mode' | 'masa' | 'roundIndex' | 'firstRound' | 'lastRound'>) {
  if (v.phase === 'gameOver') return surenUnut(s.token);
  const d = oku();
  if (d && d.token !== s.token) return;
  const el = v.roundIndex - v.firstRound + 1;
  const toplam = v.lastRound - v.firstRound + 1;
  if (d && d.el === el && d.toplam === toplam && d.uzunluk) return;
  if (!d) surenGiris(s, false); // odada yeni oyun başladı
  surenBilgi(s.token, { el, toplam, uzunluk: v.length ?? 'full', ...(v.mode === 'team' ? { esli: true as const } : {}), ...(v.masa?.seviye ? { masa: v.masa.seviye } : {}) });
}

/** Kayıttaki oyunun bilgileri (yerel durumdan ya da sunucunun yanıtından). */
export function surenBilgi(token: string, b: Partial<Omit<SurenKayit, 'code' | 'token'>>) {
  const d = oku();
  if (d?.token !== token) return;
  yaz({ ...d, ...b });
  haber();
}

/** Bağlantı sürüyor: süre ve açık sekme işareti tazelenir. */
export function surenAcik(token: string) {
  const d = oku();
  if (d?.token === token) yaz({ ...d, at: Date.now(), sekme: SEKME });
}

/** Bu sekme oyundan ayrıldı ya da kapanıyor: kayıt durur, "açık" işareti kalkar. */
export function surenKapandi() {
  const d = oku();
  if (d?.sekme !== SEKME) return;
  const { sekme: _s, ...k } = d;
  yaz(k);
  haber();
}

if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pagehide', surenKapandi);
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) haber();
  });
}
