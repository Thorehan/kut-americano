import { Capacitor } from '@capacitor/core';
import { CAP_TASI } from '@kut/core';
import { accountId, hesapBeklesin, movePending, providerLinked, surumYetenek, tasiBekliyor, tasiBilgi, tasiKodu, tasiYarim } from './account';
import { paketCoz, paketKodla, paketTopla, paketYaz } from './adresPaketi';
import { loadSave } from './savegame';

/**
 * Oyunun adresi değişti: eski adresteki hesabı yeni adrese götüren akışın kuralları (pencereler: ui/adresTasima.ts).
 * Tarayıcı deposu adrese bağlıdır; misafirin tek anahtarı orada durduğu için yönlendirme yetmez, hesap sorularak taşınır.
 * Sunucu `adresTasima` duyurmadıkça hiçbir şey çizilmez ve kimse yönlendirilmez; eski adreste oyun hep açılır.
 */
const adr = (v: unknown, asil: string) => new URL(typeof v === 'string' && v ? v : asil);
/** Yerel denemede iki adres derleme değişkeniyle verilir. */
export const ESKI = adr(import.meta.env.VITE_ESKI_ADRES, 'https://thorehan.github.io/kut-americano/');
export const YENI = adr(import.meta.env.VITE_YENI_ADRES, 'https://oyna.kuralokey.com/');

export type Taraf = 'eski' | 'yeni' | null;

export function tarafOf(yer: Pick<Location, 'origin' | 'pathname'>, uygulama: boolean): Taraf {
  if (uygulama) return null;
  if (yer.origin === YENI.origin) return 'yeni';
  return yer.origin === ESKI.origin && yer.pathname.startsWith(ESKI.pathname) ? 'eski' : null;
}

/** Öbür adresteki karşılığı: `?` sonrası (oda, davet, hesap…) aynen geçer, yalnız güncelleme işareti `v` atılır. */
export function gecisAdresi(hedef: URL, search: string, ek: Record<string, string> = {}): string {
  const u = new URL(hedef);
  const q = new URLSearchParams(search);
  q.delete('v');
  u.search = q.toString();
  u.hash = Object.entries(ek)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return u.toString();
}

const KOD = /^k[a-z2-9]{19}\.[A-Za-z0-9]{20,80}$/;

export interface Gelen {
  /** Misafir hesabının tek kullanımlık kodu. */
  aktar?: string;
  /** Hesap Google'a / Apple'a bağlı: burada giriş istenir. */
  giris?: boolean;
  /** Oyuncu yeni adresten "Eski adresi aç" ile geldi: aynı gün sorulduysa da sorulur. */
  getir?: boolean;
  /** Küçük paket, kodlanmış hâliyle. */
  yerel?: string;
}

/** Bağlantının `#` kısmı; bu işe ait bir şey yoksa null (`#devam=` ayrı iştir). */
export function gelenOku(hash: string): Gelen | null {
  const p = new Map(
    hash
      .replace(/^#/, '')
      .split('&')
      .map((x): [string, string] => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]),
  );
  const aktar = p.get('aktar');
  const yerel = p.get('yerel');
  const g: Gelen = {
    ...(aktar && KOD.test(aktar) ? { aktar } : {}),
    ...(p.get('giris') === '1' ? { giris: true } : {}),
    ...(p.get('getir') === '1' ? { getir: true } : {}),
  };
  if (!Object.keys(g).length) return null;
  return yerel ? { ...g, yerel } : g;
}

/** iPhone ana ekran simgesi: deposu Safari'den ayrıdır, hesap açılamayan bir pencerede kalabilir. Aktarma önerilmez. */
export const iphoneSimgesi = (n: { standalone?: boolean } = navigator as { standalone?: boolean }): boolean => n.standalone === true;

// ------------------------------------------------------------ oturum

const GIRIS_KEY = 'kut-tasi-giris';
const YEREL_KEY = 'kut-tasi-yerel';
const oturum = {
  al(k: string): string | null {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  yaz(k: string, v: string | null) {
    try {
      if (v === null) sessionStorage.removeItem(k);
      else sessionStorage.setItem(k, v);
    } catch {
      /* depolama kapalı */
    }
  },
};

let taraf: Taraf = null;
let acik: boolean | null = null;
let duyuru: Promise<boolean> = Promise.resolve(false);
let getir = false;
let hesapAc: () => void = () => {};

export const adresTarafi = (): Taraf => taraf;
/** Sunucu aktarmayı duyurdu mu; null: yanıt gelmedi. */
export const aktarmaDuyuldu = (): boolean | null => acik;
export const aktarmaDuyurusu = (): Promise<boolean> => duyuru;
export const getirIstendi = (): boolean => getir;
export const getirBitti = () => void (getir = false);
/** Yeni adreste Google / Apple ile giriş bekleniyor. */
export const girisBekliyor = (): boolean => taraf === 'yeni' && oturum.al(GIRIS_KEY) === '1';

let ozet: ReturnType<typeof tasiBilgi> | null = null;
/** Gelen hesabın özeti karar bekliyor. Kod geçersizse `tasiBekliyor` artık false'tur ama oyuncuya söylenmemiştir. */
export const ozetVar = (): boolean => !!ozet;
/** Gelen hesabın özeti: oyun yüklenirken istenir, karar verilene dek saklanır; ulaşılamadıysa yeniden istenir. */
export function hesapOzeti(): ReturnType<typeof tasiBilgi> {
  if (ozet) return ozet;
  // yanıtın gövdesi yolda kesildiyse alanlar boş gelir: ekrana yazılmaz, ulaşılamadı sayılır
  const p = tasiBilgi().then((r) => (r.ok && !(Number.isFinite(r.level) && Number.isFinite(r.kp)) ? { ok: false as const, status: 0, message: 'Sunucuya ulaşılamadı, internetini kontrol et.' } : r));
  ozet = p;
  void p.then((r) => {
    if (!r.ok && r.reason !== 'bitti' && ozet === p) ozet = null;
  });
  return p;
}

/** Yeni adresteki karar verildi (açıldı ya da vazgeçildi): hesabı olmayana hesap açılabilir. */
export function kararVerildi() {
  ozet = null;
  oturum.yaz(GIRIS_KEY, null);
  hesapAc();
}

/** Hesap bu adreste açıldı: cihazda duran küçük tercihler de yerine konur. */
export function yereliYerlestir() {
  const p = paketCoz(oturum.al(YEREL_KEY));
  oturum.yaz(YEREL_KEY, null);
  if (p) paketYaz(p);
}
export const yereliUnut = () => oturum.yaz(YEREL_KEY, null);

const bekle = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Yeni adres açılıyor mu; açılmıyorsa kimse gönderilmez. */
export async function yeniAdresAcik(): Promise<boolean> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), 4000);
  try {
    const r = await fetch(new URL(`version.json?t=${Date.now()}`, YENI).toString(), { cache: 'no-store', signal: c.signal });
    return r.ok && typeof ((await r.json()) as { id?: unknown }).id === 'string';
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

/** Aynı sekmede yeni adrese geçer. Sayfa birkaç saniyede değişmediyse false. */
export async function yeniAdreseGec(ek: { aktar?: string; giris?: string } = {}, yerine = false): Promise<boolean> {
  const url = gecisAdresi(YENI, location.search, { ...ek, ...(ek.aktar || ek.giris ? { yerel: paketKodla(paketTopla()) } : {}) });
  // tarayıcının geri tuşuyla dönülürse donmuş pencere değil, menü açılsın
  window.addEventListener('pageshow', (e) => e.persisted && location.reload(), { once: true });
  if (yerine) location.replace(url);
  else location.assign(url);
  await bekle(8000);
  return false;
}

export const eskiAdreseDon = () => location.assign(gecisAdresi(ESKI, location.search, { getir: '1' }));

/** Bu tarayıcıda hesap da oyun da yok. */
const bosZiyaretci = (ilerleme: () => boolean) => !accountId() && !ilerleme() && !loadSave();

/** Oyun açılırken, `initAccount`'tan ÖNCE bir kez. `ilerleme`: bu tarayıcıda oynanmış bir şey var mı. */
export function adresAcilisi(ilerleme: () => boolean) {
  taraf = tarafOf(location, Capacitor.isNativePlatform());
  if (!taraf) return;
  const g = gelenOku(location.hash);
  if (g) history.replaceState(history.state, '', location.pathname + location.search);
  duyuru = surumYetenek().then((y) => (acik = y ? y.includes(CAP_TASI) : null) === true);
  if (taraf === 'eski') {
    getir = !!g?.getir;
    if (bosZiyaretci(ilerleme) && !iphoneSimgesi() && !location.hash) {
      hesapBeklesin(
        duyuru.then(async (on) => {
          if (on && (await yeniAdresAcik()) && bosZiyaretci(ilerleme)) await yeniAdreseGec({}, true);
        }),
      );
    }
    return;
  }
  if (g?.aktar || g?.giris) oturum.yaz(YEREL_KEY, g.yerel ?? null);
  if (g?.aktar) tasiKodu(g.aktar);
  else if (g?.giris) oturum.yaz(GIRIS_KEY, '1');
  // giriş tamamlandı ve sayfa yenilendi
  if (girisBekliyor() && (providerLinked('google') || providerLinked('apple'))) {
    yereliYerlestir();
    oturum.yaz(GIRIS_KEY, null);
  }
  if (movePending()) return;
  if (tasiBekliyor() || girisBekliyor()) hesapBeklesin(new Promise<void>((r) => (hesapAc = r)));
  // pencere menüyle birlikte açılabilsin; onaylanmış ama yarıda kalmışta özet gerekmeyebilir
  if (tasiBekliyor() && !tasiYarim()) void hesapOzeti();
}
