import { BackId, FeltId, FrameId, RackId, TileId, cleanBackId, cleanFeltId, cleanFrameId, cleanRackId, cleanTileId } from './cosmetics';
import type { PlayerCard } from './game';
import { type Aralik, type KadroTempo, kadroTempo } from './kadro';
import type { MasaId, RoomPlayer } from './match';
import type { KadroAdlari } from './kadroAd';
import type { PublicCard } from './social';
import { checkNameText, nameKey } from './nametext';
import { cleanAvatar, isPassYuzu } from './yuzler';
import { TARZ_SAYISI } from './bot';
import { seriAlan, type SeriView } from './seri';

/**
 * Eşleşme kadrosu ayarı. İki gizli değişkenden gelir; değerleri ve adları depoya yazılmaz. Biri yoksa ya da herhangi bir
 * alanı bozuksa tamamı kapalıdır ve Maç Ara eskisi gibi işler.
 *
 * ESLESME_EK (JSON): bekle [ms, ms] · oran 0–1 · masalar [masa kimlikleri] · hazir [ms, ms] · tempo (kadro.ts KadroTempo) ·
 *   artis [günde oyun, oyun başına galibiyet, seviye başına oyun] (isteğe bağlı) · basla 'YYYY-AA-GG' (artis varsa şart)
 * ESLESME_KADRO (JSON): [ad, resim, renk, ıstaka, çerçeve, seviye, oyun, galibiyet, rozet, tarz] satırları; sonuna
 *   isteğe bağlı taş, taş arkası, masa örtüsü (yoksa ilk görünümler)
 */
export interface EslesmeEk {
  /** Aramadan sonra boş koltukların kadrodan dolacağı süre. */
  bekle: Aralik;
  /** Aramanın kadrodan dolma olasılığı. */
  oran: number;
  /** Yalnız bu masalarda (KADRO_MASALARI içinden); öbürlerinde eski kural. */
  masalar: readonly MasaId[];
  /** "Maç bulundu" sorusunda hazır olma süresi. */
  hazir: Aralik;
  tempo: KadroTempo;
  artis: { gunde: number; galibiyet: number; seviye: number; basla: number; /** Galibiyet serisinin sıfırdan başladığı gün; yoksa seri görünmez. */ seri?: number } | null;
  kadro: readonly KadroUyesi[];
}

export interface KadroUyesi {
  ad: string;
  /** Ayardaki adı; yalnız başka adla görünüyorsa (kadroAd.ts). */
  asil?: string;
  resim: string;
  renk: number;
  istaka: RackId;
  cerceve: FrameId;
  seviye: number;
  oyun: number;
  galibiyet: number;
  rozet: number;
  tarz: number;
  tas: TileId;
  arka: BackId;
  ortu: FeltId;
}

/** Kadronun oturabileceği masalar. Ayarda başka masa yazılıysa ayarın tamamı kapalıdır: üst masalarda KP yoktan oluşmasın. */
export const KADRO_MASALARI: readonly MasaId[] = ['caylak', 'esnaf'];

const SURE_UST = 10 * 60_000;
const GUN = 86_400_000;

const sayi = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const tam = (v: unknown, lo: number, hi: number): v is number => sayi(v, lo, hi) && Number.isInteger(v);
const aralik = (v: unknown): Aralik | null => (Array.isArray(v) && v.length === 2 && sayi(v[0], 0, SURE_UST) && sayi(v[1], v[0], SURE_UST) ? [v[0], v[1]] : null);

function uye(v: unknown): KadroUyesi | null {
  if (!Array.isArray(v) || v.length < 10 || v.length > 13) return null;
  const [ad, resim, renk, istaka, cerceve, seviye, oyun, galibiyet, rozet, tarz, tas = 'tile-klasik', arka = 'back-cini', ortu = 'felt-yesil'] = v as unknown[];
  const m = typeof ad === 'string' ? checkNameText(ad) : null;
  if (!m?.ok || m.name !== ad) return null; // oyuncuların uyduğu ad kuralı
  const r = cleanAvatar(resim);
  const i = cleanRackId(istaka);
  const c = cleanFrameId(cerceve);
  const t = cleanTileId(tas);
  const b = cleanBackId(arka);
  const f = cleanFeltId(ortu);
  if (!r || isPassYuzu(r) || !i || !c || !t || !b || !f) return null;
  if (!tam(renk, 0, 0xffffff) || !tam(seviye, 1, 999) || !tam(oyun, 0, 1e6) || !tam(galibiyet, 0, oyun) || !tam(rozet, 0, 999) || !tam(tarz, 0, TARZ_SAYISI - 1)) return null;
  return { ad, resim: r, renk, istaka: i, cerceve: c, seviye, oyun, galibiyet, rozet, tarz, tas: t, arka: b, ortu: f };
}

const gunOku = (v: unknown): number => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(v) : NaN);

/**
 * Ayar yoksa ya da bozuksa null. `seri` (ESLESME_SERI, isteğe bağlı, 'YYYY-AA-GG'): galibiyet serisinin başladığı gün;
 * yoksa, bozuksa ya da `artis` yoksa yalnız seri görünmez.
 */
export function eslesmeEkOku(ek: string | undefined | null, kadro: string | undefined | null, seri?: string | null): EslesmeEk | null {
  if (!ek || !kadro) return null;
  let e: Record<string, unknown>;
  let k: unknown;
  try {
    e = JSON.parse(ek);
    k = JSON.parse(kadro);
  } catch {
    return null;
  }
  if (!e || typeof e !== 'object' || !Array.isArray(k)) return null;
  const bekle = aralik(e.bekle);
  const hazir = aralik(e.hazir);
  const tempo = kadroTempo(e.tempo);
  if (!bekle || !hazir || !tempo || !sayi(e.oran, 0, 1)) return null;
  if (!Array.isArray(e.masalar) || !e.masalar.every((m) => KADRO_MASALARI.includes(m))) return null;
  let artis: EslesmeEk['artis'] = null;
  if (e.artis !== undefined) {
    const a = e.artis;
    const basla = gunOku(e.basla);
    const seriGun = gunOku(seri?.trim());
    if (!Array.isArray(a) || a.length !== 3 || !sayi(a[0], 0, 100) || !sayi(a[1], 0, 1) || !sayi(a[2], 1, 1e6) || !Number.isFinite(basla)) return null;
    artis = { gunde: a[0], galibiyet: a[1], seviye: a[2], basla, ...(Number.isFinite(seriGun) ? { seri: seriGun } : {}) };
  }
  const uyeler = k.map(uye);
  if (uyeler.length < 3 || uyeler.some((u) => !u)) return null;
  const list = uyeler as KadroUyesi[];
  if (new Set(list.map((u) => nameKey(u.ad))).size !== list.length) return null;
  return { bekle, oran: e.oran, masalar: e.masalar as MasaId[], hazir, tempo, artis, kadro: list };
}


/** Artışla o güne dek eklenen oyun. */
const ekOyun = (a: NonNullable<EslesmeEk['artis']>, now: number) => Math.floor(Math.max(0, Math.floor((now - a.basla) / GUN)) * a.gunde);

/** Üyenin galibiyet serisi. Yalnız güne bağlıdır: aynı gün aynı; en yüksek seri azalmaz ve karttaki galibiyet artışını geçmez. */
export function kadroSerisi(u: KadroUyesi, a: EslesmeEk['artis'], now: number): SeriView | undefined {
  if (!a || a.seri === undefined) return undefined;
  const bas = ekOyun(a, a.seri);
  const son = ekOyun(a, now);
  const artan = Math.floor(son * a.galibiyet) - Math.floor(bas * a.galibiyet);
  let tohum = 2166136261;
  for (const c of u.asil ?? u.ad) tohum = Math.imul(tohum ^ c.codePointAt(0)!, 16777619);
  let n = 0;
  let en = 0;
  for (let i = bas; i < son; i++) {
    let x = Math.imul(tohum ^ i, 0x9e3779b1);
    x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
    x ^= x >>> 13;
    n = (x >>> 0) / 2 ** 32 < a.galibiyet ? n + 1 : 0;
    en = Math.max(en, n);
  }
  return { simdi: Math.max(0, Math.min(n, artan)), en: Math.max(0, Math.min(en, artan)) };
}

/** Üyenin masadaki görünümü. İstatistik yalnız güne bağlıdır: aynı gün aynı, hiç azalmaz. */
export function kadroOyuncusu(u: KadroUyesi, artis: EslesmeEk['artis'], now: number): RoomPlayer & { kadro: number } {
  const ek = artis ? ekOyun(artis, now) : 0;
  const seri = kadroSerisi(u, artis, now);
  const card: PlayerCard = {
    level: Math.min(999, u.seviye + (artis ? Math.floor(ek / artis.seviye) : 0)),
    badges: u.rozet,
    games: u.oyun + ek,
    wins: u.galibiyet + (artis ? Math.floor(ek * artis.galibiyet) : 0),
    rack: u.istaka,
    frame: u.cerceve,
    tile: u.tas,
    back: u.arka,
    felt: u.ortu,
  };
  return { name: u.ad, avatar: u.resim, color: u.renk, card, kadro: u.tarz, ...(seri ? { seri } : {}) };
}

/** Kadro üyelerinin kullanımı: ad → son oturduğu an ve hâlâ masadaysa oda kodu ile en geç bırakılacağı an. */
export type KadroDefteri = Record<string, { son: number; oda?: string; bitis?: number }>;

/** Oda kapandığı bildirilmezse adın en geç bırakılacağı süre. */
export const KADRO_TUTMA_MS = 3 * 60 * 60_000;
/** Masada bağlı kimse kalmadı ama dönebilirler: ad bu kadar daha tutulur. */
export const KADRO_DONUS_MS = 30 * 60_000;

/**
 * Boştaki üyelerden `n` tanesi; yetmezse null. Bir ad aynı anda iki masada olmaz ve `disla` içindeki adlar (masadaki
 * oyuncular) seçilmez. Uzun süredir oturmayanlar yeğlenir. `adlar` (kadroAd.ts): üyelerin şimdiki adları; asıl adını bir
 * oyuncunun aldığı üye yeni adıyla da o oyuncunun masasına oturmaz, adına dizinde bakılmış üyeler yetiyorsa yalnız onlar seçilir.
 */
export function kadroSec(ek: EslesmeEk, defter: KadroDefteri, n: number, disla: readonly string[], now: number, rand: () => number, adlar?: Pick<KadroAdlari, 'ad' | 'denetli'> | null): KadroUyesi[] | null {
  const yok = new Set(disla.map(nameKey));
  const gorunen = (u: KadroUyesi) => (adlar ? adlar.ad(u) : u.ad);
  let bos = ek.kadro.filter((u) => {
    const ad = gorunen(u);
    return ad !== null && !yok.has(nameKey(u.ad)) && !yok.has(nameKey(ad)) && !((defter[u.ad]?.bitis ?? 0) > now);
  });
  const denetli = adlar ? bos.filter((u) => adlar.denetli(u)) : bos;
  if (denetli.length >= n) bos = denetli;
  if (bos.length < n) return null;
  const son = (u: KadroUyesi) => defter[u.ad]?.son ?? 0;
  const sira = bos.map((u) => ({ u, z: rand() })).sort((a, b) => son(a.u) - son(b.u) || a.z - b.z).map((x) => x.u);
  const havuz = sira.slice(0, Math.max(n, Math.ceil(sira.length / 2)));
  return Array.from({ length: n }, () => havuz.splice(Math.floor(rand() * havuz.length), 1)[0]);
}

/** Üyenin herkese açık kartı (arkadaşlık isteği gönderenin listesinde görünür). */
export function kadroKarti(ek: EslesmeEk, u: KadroUyesi, now = Date.now()): PublicCard {
  const { card, name, avatar, color, seri } = kadroOyuncusu(u, ek.artis, now);
  return { name, avatar, color, level: card!.level, badges: card!.badges, games: card!.games, wins: card!.wins, ...seriAlan(seri) };
}
