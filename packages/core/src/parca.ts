/**
 * Parça kutuları: kapalı kutudan eşya parçası çıkar, yedi ayrı parça tamamlanınca oyuncu eşyayı birleştirir.
 * Sunucudan bağımsız saf mantık (Worker'daki AccountDO ve yerel sunucu aynı işlevleri kullanır).
 *
 * - Kutunun içeriği AÇILIRKEN sunucuda belirlenir; kapalı kutunun içeriği hiçbir yerde yazılı değildir.
 * - Kayıt profilin dışındadır (`rec.parca`): eski istemcinin profil yazımı silemez.
 * - Olasılıklar, sınırlar ve KP karşılıkları burada DURMAZ: sunucu ayarından okunur (`parcaAyarOf`). Ayar yoksa ya da
 *   bozuksa özellik kapalıdır: yol yoktur, hiçbir alan oluşmaz. Oyuncuya gösterilecek olasılıklar görünümle gider.
 *
 * Uç noktalar (POST, Authorization: Bearer id.anahtar):
 *   /v1/parca/ac { id }           → { parca, sonuc }
 *   /v1/parca/birlestir { esya }  → { parca, esya }
 *   /v1/parca/gun {}              → { parca, kutu }          7. gün kutusu
 *   /v1/parca/al { key }          → { parca, kutu, borc }    KP ile alınan kutu
 *   /v1/parca/video { key }       → { parca, kutu? }         ödüllü video bitti; günün son videosu kutu verir
 *   /v1/parca/goruldu { ids }     → { parca }
 *   /v1/parca/test { op, … }      → { parca }                yalnız test oyuncusu
 */
import { type AccountRecord, type AccountStore, type ApiResult, isRegistered } from './account';
import { SHORT_ROUNDS } from './contracts';
import { addKpDebit, giftBalance } from './gifts';
import { addMail } from './posta';
import { passOf, passThemeOf, trDayNum, trWeekNum } from './pass';
import { type Rand, secureRand } from './rng';
import { isTesterRecord } from './spectate';

const DAY = 86_400_000;
const TR_OFFSET_MS = 3 * 3_600_000;

/** Bir eşyanın parça sayısı. */
export const PARCA_GEREK = 7;
const TAM = (1 << PARCA_GEREK) - 1;

export const PARCA_DERECE = ['seyrek', 'nadir', 'efsane'] as const;
export type ParcaDerece = (typeof PARCA_DERECE)[number];

/** Havuz. Elle tutulur, fiyattan hesaplanmaz: fiyat değişince toplanan parçanın derecesi değişmez. */
export const PARCA_ESYA: Readonly<Record<string, ParcaDerece>> = {
  'rack-abanoz': 'seyrek',
  'rack-cini': 'seyrek',
  'rack-sedef': 'seyrek',
  'rack-bakir': 'seyrek',
  'rack-zeytin': 'seyrek',
  'rack-hasir': 'seyrek',
  'tile-cini': 'seyrek',
  'tile-buz': 'seyrek',
  'tile-kahve': 'seyrek',
  'tile-zumrut': 'seyrek',
  'tile-saray': 'seyrek',
  'tile-altin': 'seyrek',
  'felt-kahve': 'seyrek',
  'felt-gul': 'seyrek',
  'felt-gece': 'seyrek',
  'back-gul': 'seyrek',
  'back-gece': 'seyrek',
  'back-altin': 'seyrek',
  'tile-kundekari': 'seyrek',
  'back-kundekari': 'seyrek',
  'back-kilim': 'seyrek',
  'back-telkari': 'seyrek',
  'back-ebru': 'seyrek',
  'back-koy': 'seyrek',
  'rack-mermer': 'nadir',
  'rack-kundekari': 'nadir',
  'rack-celik': 'nadir',
  'rack-kilim': 'nadir',
  'rack-telkari': 'nadir',
  'rack-ebru': 'nadir',
  'rack-kehribar': 'nadir',
  'rack-turkuaz': 'nadir',
  'tile-telkari': 'nadir',
  'tile-firuze': 'nadir',
  'tile-kehribar': 'nadir',
  'tile-samanyolu': 'nadir',
  'back-samanyolu': 'nadir',
  'rack-zumrut': 'efsane',
  'rack-tombak': 'efsane',
  'rack-yakut': 'efsane',
  'rack-samanyolu': 'efsane',
};
const HAVUZ: Record<ParcaDerece, string[]> = { seyrek: [], nadir: [], efsane: [] };
for (const [id, d] of Object.entries(PARCA_ESYA)) HAVUZ[d].push(id);

/** Derecenin mağazadaki en ucuz eşyası (set indirimiyle): parçaların KP karşılığı bunu geçemez. İstemci testi fiyatlarla karşılaştırır. */
export const PARCA_TABAN: Readonly<Record<ParcaDerece, number>> = { seyrek: 3750, nadir: 13500, efsane: 37500 };

const dereceOf = (esya: unknown): ParcaDerece | null => (typeof esya === 'string' && Object.prototype.hasOwnProperty.call(PARCA_ESYA, esya) ? PARCA_ESYA[esya] : null);

// ------------------------------------------------------------------ sunucu ayarı

type Dereceli = Record<ParcaDerece, number>;

/** PARCA_AYAR (JSON). Yüzdeler 0–100. */
export interface ParcaDeger {
  /** Derece olasılıkları; toplamı 100. */
  dagilim: Dereceli;
  /** Elde olan bir parçanın yeniden gelme yüzdesi. */
  tekrar: number;
  /** Bir parçanın KP karşılığı. */
  kp: Dereceli;
  /** Derece başına aynı anda toplanan en çok eşya. */
  acik: Dereceli;
  /** Oyun sonu kutusu: sıraya göre yüzde (birinciden dördüncüye). */
  sira: [number, number, number, number];
  /** Günde en çok oyun kutusu. */
  gunluk: number;
  /** Bekleyen kutu sınırı. */
  bekleyen: number;
  /**
   * 7. gün kutusu, hesabın açılışından ya da son kutudan en az bu kadar İstanbul takvim günü sonra. Yeni hesapta
   * 1. günden 7. güne 6 gün geçer: saatle değil günle sayılır ki gün içindeki saat farkı kutuyu geciktirmesin.
   */
  gunAra: number;
  /** KP ile alınan kutunun fiyatı ve haftalık sayısı. */
  fiyat: number;
  hafta: number;
  /** Günün kutusu için izlenecek video sayısı ve iki video arasında en az geçecek saniye. Yoksa bu kaynak kapalı. */
  video?: { sayi: number; ara: number };
}

export interface ParcaAyar extends ParcaDeger {
  /** acik: herkese · test: yalnız test oyuncusu hesaplarına · dur: yeni kutu gelmez, eldekiler açılır. */
  mod: 'acik' | 'test' | 'dur';
  /** KP ile kutu satışı açık. */
  satis: boolean;
  /** Hesap bağlama yolu açık: karşılama kutusu bağlı hesaba verilir. */
  kayit: boolean;
}

const sayi = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const tam = (v: unknown, min: number, max: number): v is number => sayi(v, min, max) && Number.isInteger(v);
const dereceli = (v: unknown, ok: (x: unknown) => boolean): v is Dereceli => !!v && typeof v === 'object' && PARCA_DERECE.every((d) => ok((v as Dereceli)[d]));

/** Ayarın metni → değerler; eksik, bozuk ya da KP kazandıran bir döngü kuran ayar null döner (özellik kapalı kalır). */
export function parcaDeger(raw: unknown): ParcaDeger | null {
  let v: ParcaDeger;
  try {
    v = JSON.parse(String(raw ?? '')) as ParcaDeger;
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  if (!dereceli(v.dagilim, (x) => sayi(x, 0, 100)) || Math.abs(PARCA_DERECE.reduce((n, d) => n + v.dagilim[d], 0) - 100) > 1e-6) return null;
  if (!sayi(v.tekrar, 0, 100) || !dereceli(v.kp, (x) => tam(x, 1, 1e6)) || !dereceli(v.acik, (x) => tam(x, 1, 100))) return null;
  if (!Array.isArray(v.sira) || v.sira.length !== 4 || !v.sira.every((x) => sayi(x, 0, 100))) return null;
  if (!tam(v.gunluk, 1, 100) || !tam(v.bekleyen, 1, 100) || !tam(v.gunAra, 1, 60) || !tam(v.fiyat, 1, 1e6) || !tam(v.hafta, 1, 100)) return null;
  if (v.video !== undefined && (!v.video || !tam(v.video.sayi, 1, 20) || !tam(v.video.ara, 0, 3600))) return null;
  // kutudan çıkan KP kutunun fiyatını, bir eşyanın eksik parçaları da eşyanın fiyatını geçemez
  if (PARCA_DERECE.some((d) => v.kp[d] >= v.fiyat || v.kp[d] * (PARCA_GEREK - 1) >= PARCA_TABAN[d])) return null;
  const { dagilim, tekrar, kp, acik, sira, gunluk, bekleyen, gunAra, fiyat, hafta, video } = v;
  return { dagilim, tekrar, kp, acik, sira, gunluk, bekleyen, gunAra, fiyat, hafta, ...(video ? { video: { sayi: video.sayi, ara: video.ara } } : {}) };
}

export interface ParcaEnv {
  /** '1' açar · 'test' yalnız test oyuncularına · 'dur' yeni kutu vermez. Başka her değer: özellik yok. */
  PARCA?: string;
  /** '1': KP ile kutu satışı. */
  PARCA_KUTU?: string;
  /** Değerler (JSON). Gizli değişken olarak girilir; depoya yazılmaz. */
  PARCA_AYAR?: string;
}

/** Sunucu ayarlarından özelliğin durumu; kapalıysa null. `kayit`: hesap bağlama yolu açık mı. */
export function parcaAyarOf(env: ParcaEnv, kayit: boolean): ParcaAyar | null {
  const mod: ParcaAyar['mod'] | null = env.PARCA === '1' ? 'acik' : env.PARCA === 'test' || env.PARCA === 'dur' ? env.PARCA : null;
  const deger = mod ? parcaDeger(env.PARCA_AYAR) : null;
  return mod && deger ? { ...deger, mod, satis: env.PARCA_KUTU === '1' && mod !== 'dur', kayit } : null;
}

export const CAP_PARCA = 'parca';
export const CAP_PARCA_KUTU = 'parcaKutu';
/** `/v1/surum` listesine: yalnız test oyuncularına açıkken yazılmaz (onlara profil yanıtındaki `parca` alanı gider). */
export const parcaCaps = (a: ParcaAyar | null): string[] => (!a || a.mod === 'test' ? [] : [CAP_PARCA, ...(a.satis ? [CAP_PARCA_KUTU] : [])]);

/** Özellik bu hesaba açık mı. */
export const parcaAcik = (rec: AccountRecord, a: ParcaAyar | null): a is ParcaAyar => !!a && (a.mod === 'acik' || (a.mod === 'dur' ? !!rec.parca : isTesterRecord(rec)));
const yeniKutu = (rec: AccountRecord, a: ParcaAyar | null): a is ParcaAyar => parcaAcik(rec, a) && a.mod !== 'dur';

// ------------------------------------------------------------------ kayıt

/** oyun: online oyun sonu · gun: 7. gün · hos: karşılama · kp: KP ile alınan · pass: Küt Pass kademesi · video: günün son videosu. */
export const KUTU_TUR = ['oyun', 'gun', 'hos', 'kp', 'pass', 'video'] as const;
export type KutuTur = (typeof KUTU_TUR)[number];

export interface ParcaKutu {
  id: string;
  k: KutuTur;
  at: number;
  /** Yalnız test aracının eklediği kutuda: istenen sonuç. Test yetkisi olmayan hesapta okunmaz. */
  t?: { derece?: ParcaDerece; sonuc?: 'parca' | 'kopya' | 'biten'; esya?: string };
}

export type ParcaSonuc =
  | { tur: 'parca'; esya: string; no: number; sayi: number; derece: ParcaDerece }
  | { tur: 'kopya'; esya: string; no: number; derece: ParcaDerece; kp: number; fis: string }
  | { tur: 'biten'; derece: ParcaDerece; kp: number; fis: string };

/** Oyuncu eşyayı satın aldı: elindeki parçalar KP oldu (ekranda bir kez gösterilir). */
export interface ParcaDonusen {
  id: string;
  esya: string;
  adet: number;
  kp: number;
}

export interface ParcaData {
  /** Eşya → eldeki numaralar (bit 0 = 1. parça). */
  n?: Record<string, number>;
  /** Birleştirilen eşyalar (kalıcı). */
  acik?: string[];
  kutu?: ParcaKutu[];
  /** Son açılışlar: yanıtı kaybolan istek yinelenince aynı sonuç döner. */
  son?: { id: string; sonuc: ParcaSonuc }[];
  /** İstemcinin henüz profile işlemediği KP (`grantsDone` ile kapanır). */
  fis?: { id: string; kp: number }[];
  donusen?: ParcaDonusen[];
  /** Son oyun kutusunun İstanbul günü, o günkü sayı ve oyunun kimliği. */
  gun?: { d: number; k: number; id: string };
  /** Son 7. gün kutusu. */
  gun7?: number;
  /** KP ile alınan kutular: İstanbul haftası ve sayı. */
  al?: { h: number; k: number };
  /** Son video sayılan İstanbul günü, o gün sayılan videoların anahtarları, sonuncunun zamanı ve günün kutusu. */
  video?: { d: number; key: string[]; at: number; kutu?: string };
  /** Karşılama kutusu verildi. */
  hos?: true;
}

const SON_MAX = 10;
const DONUSEN_MAX = 20;
/** Profildeki `grantsDone` son 50 kimliği tutar; Posta fişleriyle birlikte altında kalmalı. */
const FIS_MAX = 8;

const yeniId = (): string => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
const bitSay = (x: number): number => {
  let n = 0;
  for (let i = 0; i < PARCA_GEREK; i++) n += (x >> i) & 1;
  return n;
};
/** Bitler → numaralar (1–7). */
export const parcaNumaralari = (bit: number): number[] => Array.from({ length: PARCA_GEREK }, (_, i) => i + 1).filter((no) => bit & (1 << (no - 1)));

/** Oyuncunun zaten sahip olduğu eşyalar: profildeki sahiplik ve birleştirilenler. */
function sahipOf(rec: AccountRecord, profile: unknown = rec.profile): Set<string> {
  const raw = (profile as { ownedThemes?: unknown } | null)?.ownedThemes;
  return new Set([...(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []), ...(rec.parca?.acik ?? [])]);
}

/** Derecede parçası çıkabilecek eşyalar: sahip olunmayan ve yedisi tamamlanmamış. */
const eksikler = (p: ParcaData, sahip: Set<string>, d: ParcaDerece): string[] => HAVUZ[d].filter((id) => !sahip.has(id) && (p.n?.[id] ?? 0) !== TAM);

/** Bekleyenlere kutu ekler (aynı kimlik ikinci kez eklenmez). */
export function kutuEkle(rec: AccountRecord, kutu: ParcaKutu): AccountRecord {
  const eski = rec.parca?.kutu ?? [];
  return eski.some((x) => x.id === kutu.id) ? rec : { ...rec, parca: { ...rec.parca, kutu: [...eski, kutu] } };
}

// ------------------------------------------------------------------ açma

const sec = <T>(list: readonly T[], rand: Rand): T => list[rand.int ? rand.int(list.length) : Math.floor(rand() * list.length)];
const yuzde = (p: number, rand: Rand): boolean => rand() * 100 < p;

function dereceCek(a: ParcaDeger, rand: Rand): ParcaDerece {
  let x = rand() * 100;
  for (const d of PARCA_DERECE) if ((x -= a.dagilim[d]) < 0) return d;
  return PARCA_DERECE.filter((d) => a.dagilim[d] > 0).pop()!;
}

/** Parçası gelecek eşya: başlanmış eşya sayısı sınırdaysa onlardan biri, değilse yenisi. */
function esyaCek(p: ParcaData, aday: readonly string[], sinir: number, rand: Rand): string {
  const baslanan = aday.filter((id) => p.n?.[id]);
  const yeni = aday.filter((id) => !p.n?.[id]);
  return sec(baslanan.length >= sinir || !yeni.length ? baslanan : yeni, rand);
}

/** Kutunun içeriği. Derecede çıkacak parça kalmadıysa yukarı çıkılmaz, o derecenin KP karşılığı gelir. */
export function kutuAc(p: ParcaData, kutu: ParcaKutu, sahip: Set<string>, a: ParcaDeger, rand: Rand): { p: ParcaData; sonuc: ParcaSonuc } {
  const bitir = (sonuc: ParcaSonuc): { p: ParcaData; sonuc: ParcaSonuc } => ({
    p: {
      ...p,
      kutu: (p.kutu ?? []).filter((x) => x.id !== kutu.id),
      son: [...(p.son ?? []), { id: kutu.id, sonuc }].slice(-SON_MAX),
      ...(sonuc.tur === 'parca' ? { n: { ...p.n, [sonuc.esya]: (p.n?.[sonuc.esya] ?? 0) | (1 << (sonuc.no - 1)) } } : { fis: [...(p.fis ?? []), { id: sonuc.fis, kp: sonuc.kp }] }),
    },
    sonuc,
  });
  const ver = (esya: string, derece: ParcaDerece) => {
    const bit = p.n?.[esya] ?? 0;
    const no = sec(parcaNumaralari(TAM & ~bit), rand);
    return bitir({ tur: 'parca', esya, no, sayi: bitSay(bit) + 1, derece });
  };
  const fis = `pk:${kutu.id}`;
  const t = kutu.t;
  const istenen = dereceOf(t?.esya);
  if (istenen && eksikler(p, sahip, istenen).includes(t!.esya!)) return ver(t!.esya!, istenen);
  // karşılama kutusu: kesin bir Seyrek parça, olabildiğince ıstaka. Aynı anda toplanan eşya sınırı burada da geçerlidir:
  // sınır başka eşyalarla dolduysa onlardan birinin parçası gelir. Seyreklerin hepsi tamamsa olağan kutu gibi açılır.
  if (kutu.k === 'hos' && !t?.derece && !t?.sonuc) {
    const aday = eksikler(p, sahip, 'seyrek');
    const baslanan = aday.filter((id) => p.n?.[id]);
    const istaka = (l: string[]) => l.filter((id) => id.startsWith('rack-'));
    const liste = [istaka(baslanan), baslanan.length < a.acik.seyrek ? istaka(aday) : [], baslanan, aday].find((l) => l.length);
    if (liste) return ver(sec(liste, rand), 'seyrek');
  }
  const derece = t?.derece ?? dereceCek(a, rand);
  const elde = HAVUZ[derece].filter((id) => p.n?.[id] && !sahip.has(id));
  if (elde.length && (t?.sonuc ? t.sonuc === 'kopya' : yuzde(a.tekrar, rand))) {
    const [esya, no] = sec(elde.flatMap((id) => parcaNumaralari(p.n![id]).map((x) => [id, x] as const)), rand);
    return bitir({ tur: 'kopya', esya, no, derece, kp: a.kp[derece], fis });
  }
  const aday = eksikler(p, sahip, derece);
  if (!aday.length || t?.sonuc === 'biten') return bitir({ tur: 'biten', derece, kp: a.kp[derece], fis });
  return ver(esyaCek(p, aday, a.acik[derece], rand), derece);
}

// ------------------------------------------------------------------ oyun sonu

/** Oda → hesap: biten oyun. Kimlik oyun ve hesap başına tekildir. */
export interface KutuOyun {
  id: string;
  /** 1 = birinci (eşit puanda ikisi de). */
  place: number;
  hands: number;
  /** Eşleşmeyle kurulmamış oda: yalnız test oyuncusunun hesabında sayılır. */
  ozel?: true;
}

/** Maç Ara oyunu sonunda kutu verilemedi: bugünkü hak tamam ('gun') ya da bekleyen kutular dolu ('dolu'). İkisi birdense 'gun'. */
export type KutuYok = 'gun' | 'dolu';

/** Oyun sonu kutusu: çıktıysa kutunun kimliği, verilemediyse nedeni; şans tutmadıysa ya da hak yoksa null. Çıkmayınca kayda yazılmaz. */
export async function oyunKutusu(store: AccountStore, oyun: KutuOyun, a: ParcaAyar | null, now = Date.now(), rand: Rand = secureRand): Promise<string | { yok: KutuYok } | null> {
  const rec = await store.load();
  if (!rec || !yeniKutu(rec, a)) return null;
  // odanın bildirdiğine ek olarak hesabın kendi kaydı da denetlenir (yetki arada kaldırılmış olabilir)
  if (oyun.ozel && !isTesterRecord(rec)) return null;
  const p = rec.parca ?? {};
  const id = `o:${oyun.id}`;
  if (p.gun?.id === oyun.id || p.kutu?.some((x) => x.id === id) || p.son?.some((x) => x.id === id)) return null;
  const d = trDayNum(now);
  const bugun = p.gun?.d === d ? p.gun.k : 0;
  if (!oyun.ozel && bugun >= a.gunluk) return { yok: 'gun' };
  if ((p.kutu?.length ?? 0) >= a.bekleyen) return oyun.ozel ? null : { yok: 'dolu' };
  // uzun oyun: Kısa oyunun kaç katı el sürdüyse o kadar kez çekilir, yine en çok bir kutu
  const kez = Math.max(1, Math.min(3, Math.round(oyun.hands / SHORT_ROUNDS)));
  const oran = a.sira[Math.max(1, Math.min(4, oyun.place)) - 1];
  let cikti = false;
  for (let i = 0; i < kez && !cikti; i++) cikti = yuzde(oran, rand);
  if (!cikti) return null;
  const next = kutuEkle(rec, { id, k: 'oyun', at: now });
  await store.save({ ...next, parca: { ...next.parca, gun: { d, k: bugun + (oyun.ozel ? 0 : 1), id: oyun.id } } });
  return id;
}

/**
 * Karşılama kutusu: ilk Maç Ara oyunu bitmiş (ve bağlama yolu açıksa hesabı bağlanmış) oyuncunun Posta kutusuna bir kez.
 * Profil okunurken bakılır: iki koşulun sırası önemli değildir, eski oyuncular da alır. Değişiklik yoksa null.
 */
export function karsilamaKutusu(rec: AccountRecord, a: ParcaAyar | null, now: number): AccountRecord | null {
  if (!yeniKutu(rec, a) || rec.parca?.hos || (a.kayit && !isRegistered(rec))) return null;
  if (!Object.values(rec.masa?.tables ?? {}).some((t) => (t?.games ?? 0) > 0)) return null;
  return addMail({ ...rec, parca: { ...rec.parca, hos: true } }, { id: `h:${yeniId()}`, k: 'bilgi', title: 'Hoş geldin kutun', text: 'İçinden bir eşya parçası çıkar. Yedi ayrı parçayı topla, eşyayı birleştir.', at: now, kutu: true }, now);
}

// ------------------------------------------------------------------ Küt Pass

/** Bu ay ücretsiz yolda parça kutusu da gelen kademeler; bu hesaba yeni kutu verilmiyorsa undefined. */
export function passKutuKademe(rec: AccountRecord, a: ParcaAyar | null, now: number): readonly number[] | undefined {
  return yeniKutu(rec, a) ? passThemeOf(passOf(rec.pass, now).m)?.kutu : undefined;
}

/** Kademenin kutusu: ay ve kademe başına tek kimlik. */
export const passKutuId = (ay: string, kademe: number): string => `pass:${ay}:${kademe}`;

/**
 * Alınmış kademelerin verilmemiş kutularını bekleyenlere ekler (bekleyen sınırına bakılmaz: ödül kaybolmasın). Kademe
 * alınırken ve profil okunurken çağrılır: özellik ay içinde açılırsa kademeyi önceden alan da kutusunu bir kez alır.
 * Geçen ayın kutusu sonradan verilmez. Değişiklik yoksa aynı nesne.
 */
export function passKutulari(rec: AccountRecord, a: ParcaAyar | null, now: number): AccountRecord {
  const pass = passOf(rec.pass, now);
  const verilen = pass.kutu ?? [];
  const eksik = (passKutuKademe(rec, a, now) ?? []).filter((t) => pass.claimed.includes(t) && !verilen.includes(t));
  if (!eksik.length) return rec;
  return eksik.reduce<AccountRecord>((r, t) => kutuEkle(r, { id: passKutuId(pass.m, t), k: 'pass', at: now }), { ...rec, pass: { ...pass, kutu: [...verilen, ...eksik] } });
}

// ------------------------------------------------------------------ profil yazımı ve görünüm

/**
 * Profil yazılırken: KP'si işlenmiş fişler kapanır; satın alınmış eşyanın parçaları KP'ye döner. Yedisi de toplanmışsa
 * parçalar kalkar, KP verilmez (`acik` yalnız parçayla açılanları tutar). Kaydı olmayan hesapta hiçbir şey oluşmaz.
 */
export function parcaYaz(rec: AccountRecord, profile: unknown, a: ParcaAyar | null, now: number): AccountRecord {
  let p = rec.parca;
  if (!p) return rec;
  const raw = (profile as { grantsDone?: unknown } | null)?.grantsDone;
  if (p.fis?.length && Array.isArray(raw) && p.fis.some((f) => raw.includes(f.id))) p = { ...p, fis: p.fis.filter((f) => !raw.includes(f.id)) };
  const sahip = sahipOf(rec, profile);
  const alinan = Object.keys(p.n ?? {}).filter((id) => p!.n![id] && sahip.has(id));
  if (alinan.length && parcaAcik(rec, a) && (p.fis?.length ?? 0) < FIS_MAX) {
    const n = { ...p.n };
    const donusen: ParcaDonusen[] = [];
    for (const esya of alinan) {
      const d = dereceOf(esya);
      const adet = bitSay(n[esya]);
      if (n[esya] !== TAM && d) donusen.push({ id: `s:${yeniId()}`, esya, adet, kp: adet * a.kp[d] });
      delete n[esya];
    }
    const kp = donusen.reduce((t, x) => t + x.kp, 0);
    p = { ...p, n, ...(kp ? { fis: [...(p.fis ?? []), { id: `ps:${yeniId()}`, kp }], donusen: [...(p.donusen ?? []), ...donusen].slice(-DONUSEN_MAX) } : {}) };
  }
  return p === rec.parca ? rec : { ...rec, parca: p };
}

// ------------------------------------------------------------------ günün videoları

/** Bugün sayılan videoların anahtarları (İstanbul günü). */
const bugunVideo = (p: ParcaData, now: number): string[] => (p.video?.d === trDayNum(now) ? p.video.key : []);

/**
 * Bir video bitti. Sayan sunucudur: gün İstanbul günü, sayı hesap kaydında, günde en çok bir kutu. Aynı anahtar ikinci
 * kez sayılmaz. Mobilde reklam ağının sunucu bildirimi (apps/worker/src/ssv.ts) bağlanınca sayım oradan yapılacak.
 */
function videoBitti(rec: AccountRecord, key: string, v: { sayi: number; ara: number }, now: number): { rec: AccountRecord; kutu?: string } | { bekle: number } {
  const p = rec.parca ?? {};
  const d = trDayNum(now);
  const once = bugunVideo(p, now);
  if (once.includes(key)) return { rec, ...(once[v.sayi - 1] === key && p.kutu?.some((x) => x.id === p.video!.kutu) ? { kutu: p.video!.kutu } : {}) };
  if (once.length >= v.sayi) return { rec };
  const bekle = (p.video?.at ?? 0) + v.ara * 1000 - now;
  if (bekle > 0) return { bekle };
  const video = { d, key: [...once, key], at: now };
  if (video.key.length < v.sayi) return { rec: { ...rec, parca: { ...p, video } } };
  const kutu = `v:${yeniId()}`;
  return { rec: kutuEkle({ ...rec, parca: { ...p, video: { ...video, kutu } } }, { id: kutu, k: 'video', at: now }), kutu };
}

export type KutuRet = 'hafta' | 'dolu' | 'bitti';

export interface ParcaView {
  /** Eldeki parçaların numaraları; yedisi de varsa birleştirilebilir. */
  sahip: Record<string, number[]>;
  acik: string[];
  kutular: { id: string; k: KutuTur; at: number }[];
  /** Çıkacak parçası kalmayan dereceler (o derece KP verir). */
  biten: ParcaDerece[];
  /** 7. gün kutusu alınabilir; sıradakinin en erken zamanı (ms). Yeni kutu verilmiyorsa zaman yok. */
  gunAcik: boolean;
  gunAcilir?: number;
  /** Günün videoları: sayılan, kutu için gereken, bugünkü kutu verildi mi, sayacın yenileneceği an. Kaynak kapalıysa yok. */
  video?: { say: number; gerek: number; kutu: boolean; yenilenme: number };
  /**
   * Oyuncuya gösterilecek olasılıklar (yüzde), parçanın KP karşılığı ve derece başına aynı anda toplanan en çok eşya.
   * video: günün kaçıncı videosu kutu verir (kaynak kapalıysa yok).
   */
  oran: Dereceli & { tekrar: number; kp: Dereceli; acik: Dereceli; video?: number };
  /** KP ile alınan kutu; satış kapalıysa yok. yenilenme: haftalık hakkın yenileneceği an. */
  al?: { fiyat: number; kalan: number; neden?: KutuRet; yenilenme: number };
  donusen: ParcaDonusen[];
  /** Profile işlenmemiş KP: kimlik `grantsDone`da yoksa eklenir. */
  fis: { id: string; kp: number }[];
}

/** Sıradaki 7. gün kutusunun en erken zamanı: o İstanbul gününün başı. */
const gunAcilir = (rec: AccountRecord, a: ParcaDeger): number => (trDayNum(rec.parca?.gun7 ?? rec.createdAt) + a.gunAra) * DAY - TR_OFFSET_MS;
const buHafta = (p: ParcaData, now: number): number => (p.al?.h === trWeekNum(now) ? p.al.k : 0);
const bitenler = (p: ParcaData, sahip: Set<string>): ParcaDerece[] => PARCA_DERECE.filter((d) => !eksikler(p, sahip, d).length);

function alinamaz(p: ParcaData, sahip: Set<string>, a: ParcaDeger, now: number): KutuRet | null {
  if (buHafta(p, now) >= a.hafta) return 'hafta';
  if ((p.kutu?.length ?? 0) >= a.bekleyen) return 'dolu';
  return bitenler(p, sahip).includes('seyrek') ? 'bitti' : null;
}

/** Profil yanıtının `parca` alanı; bu hesaba kapalıysa null (alan hiç gitmez). */
export function parcaView(rec: AccountRecord, a: ParcaAyar | null, now: number): ParcaView | null {
  if (!parcaAcik(rec, a)) return null;
  const p = rec.parca ?? {};
  const sahip = sahipOf(rec);
  const neden = alinamaz(p, sahip, a, now);
  const video = a.mod === 'dur' ? undefined : a.video;
  const say = bugunVideo(p, now).length;
  return {
    sahip: Object.fromEntries(Object.entries(p.n ?? {}).filter(([, bit]) => bit).map(([id, bit]) => [id, parcaNumaralari(bit)])),
    acik: p.acik ?? [],
    kutular: (p.kutu ?? []).map(({ id, k, at }) => ({ id, k, at })),
    biten: bitenler(p, sahip),
    gunAcik: a.mod !== 'dur' && now >= gunAcilir(rec, a),
    ...(a.mod !== 'dur' ? { gunAcilir: gunAcilir(rec, a) } : {}),
    oran: { ...a.dagilim, tekrar: a.tekrar, kp: a.kp, acik: a.acik, ...(video ? { video: video.sayi } : {}) },
    ...(video ? { video: { say: Math.min(say, video.sayi), gerek: video.sayi, kutu: say >= video.sayi, yenilenme: (trDayNum(now) + 1) * DAY - TR_OFFSET_MS } } : {}),
    ...(a.satis ? { al: { fiyat: a.fiyat, kalan: Math.max(0, a.hafta - buHafta(p, now)), ...(neden ? { neden } : {}), yenilenme: (trWeekNum(now) + 7) * DAY - TR_OFFSET_MS } } : {}),
    donusen: p.donusen ?? [],
    fis: p.fis ?? [],
  };
}

export const parcaField = (rec: AccountRecord, a: ParcaAyar | null, now: number): { parca?: ParcaView } => {
  const v = parcaView(rec, a, now);
  return v ? { parca: v } : {};
};

// ------------------------------------------------------------------ istekler

export const PARCA_OPS = ['ac', 'birlestir', 'gun', 'al', 'video', 'goruldu', 'test'] as const;
export type ParcaOp = (typeof PARCA_OPS)[number];

export function parcaOpOf(method: string, path: string): ParcaOp | null {
  if (method !== 'POST' || !path.startsWith('/v1/parca/')) return null;
  return PARCA_OPS.find((op) => path === `/v1/parca/${op}`) ?? null;
}

const err = (status: number, message: string, extra: Record<string, unknown> = {}): ApiResult => ({ status, body: { error: message, ...extra } });
const BOZUK = err(400, 'Bir şeyler ters gitti, oyunu kapatıp yeniden aç.');
const RET: Record<KutuRet, string> = {
  hafta: 'Bu haftaki kutunu aldın.',
  dolu: 'Bekleyen kutuların çok, önce onları aç.',
  bitti: 'Seyrek eşyaların hepsi sende. Yeni eşyalar gelince kutu yeniden açılır.',
};

export async function parcaRequest(
  store: AccountStore,
  secret: string,
  op: ParcaOp,
  body: unknown,
  a: ParcaAyar | null,
  auth: (rec: AccountRecord, secret: string) => Promise<boolean>,
  now = Date.now(),
  rand: Rand = secureRand,
): Promise<ApiResult> {
  const first = await store.load();
  if (!first || !(await auth(first, secret))) return err(401, 'Hesap bulunamadı.');
  // anahtar doğrulanırken gelen kutu ezilmesin: buradan yazmaya kadar kesinti yok
  const rec = await store.load();
  if (!rec) return err(401, 'Hesap bulunamadı.');
  if (!parcaAcik(rec, a)) return err(404, 'Bulunamadı.');
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const p = rec.parca ?? {};
  const sahip = sahipOf(rec);
  const tamam = async (next: AccountRecord, extra: Record<string, unknown> = {}): Promise<ApiResult> => {
    if (next !== rec) await store.save(next);
    return { status: 200, body: { parca: parcaView(next, a, now), ...extra } };
  };

  if (op === 'ac') {
    if (typeof b.id !== 'string') return BOZUK;
    const once = p.son?.find((x) => x.id === b.id);
    if (once) return tamam(rec, { sonuc: once.sonuc });
    const kutu = p.kutu?.find((x) => x.id === b.id);
    if (!kutu) return err(404, 'Bu kutu artık yok.', { reason: 'yok' });
    if ((p.fis?.length ?? 0) >= FIS_MAX) return err(409, 'Önceki ödüllerin henüz kaydedilmedi, biraz sonra yeniden dene.', { reason: 'sync' });
    const r = kutuAc(p, isTesterRecord(rec) ? kutu : { id: kutu.id, k: kutu.k, at: kutu.at }, sahip, a, rand);
    return tamam({ ...rec, parca: r.p }, { sonuc: r.sonuc });
  }
  if (op === 'birlestir') {
    const esya = b.esya;
    if (!dereceOf(esya)) return BOZUK;
    const id = esya as string;
    if (p.acik?.includes(id)) return tamam(rec, { esya: id });
    if (p.n?.[id] !== TAM) return err(409, 'Bu eşyanın parçaları henüz tamam değil.', { reason: 'eksik' });
    const { [id]: _, ...n } = p.n;
    return tamam({ ...rec, parca: { ...p, n, acik: [...(p.acik ?? []), id] } }, { esya: id });
  }
  if (op === 'goruldu') {
    if (!Array.isArray(b.ids)) return BOZUK;
    const ids = b.ids;
    return tamam(p.donusen?.some((x) => ids.includes(x.id)) ? { ...rec, parca: { ...p, donusen: p.donusen.filter((x) => !ids.includes(x.id)) } } : rec);
  }
  if (op === 'test') return isTesterRecord(rec) ? testIslemi(rec, b, a, now, tamam) : err(403, 'Bunu yapma yetkin yok.');
  if (a.mod === 'dur' || (op === 'al' && !a.satis) || (op === 'video' && !a.video)) return err(404, 'Bulunamadı.');
  if (op === 'gun') {
    if (now < gunAcilir(rec, a)) return err(409, 'Yeni kutu için henüz erken.', { reason: 'erken' });
    const kutu: ParcaKutu = { id: `g:${yeniId()}`, k: 'gun', at: now };
    const next = kutuEkle(rec, kutu);
    return tamam({ ...next, parca: { ...next.parca, gun7: now } }, { kutu: kutu.id });
  }
  // video ve KP ile al: anahtarlı, yinelenen istek ikinci kez sayılmaz
  if (typeof b.key !== 'string' || !/^[\w-]{6,40}$/.test(b.key)) return BOZUK;
  if (op === 'video') {
    const r = videoBitti(rec, b.key, a.video!, now);
    if ('bekle' in r) return err(409, 'Biraz sonra yeniden dene.', { reason: 'erken', bekle: r.bekle });
    return tamam(r.rec, r.kutu ? { kutu: r.kutu } : {});
  }
  const id = `p:${b.key}`;
  const borc = { key: id, kp: a.fiyat };
  if (p.kutu?.some((x) => x.id === id) || p.son?.some((x) => x.id === id)) return tamam(rec, { kutu: id, borc });
  const neden = alinamaz(p, sahip, a, now);
  if (neden) return err(409, RET[neden], { reason: neden });
  if (giftBalance(rec) < a.fiyat) return err(402, 'KP yetmiyor.', { reason: 'kp' });
  const borclu = addKpDebit(rec, id, a.fiyat, now);
  if (!borclu) return err(409, 'Önceki harcamaların henüz kaydedilmedi, biraz sonra yeniden dene.', { reason: 'sync' });
  const next = kutuEkle(borclu, { id, k: 'kp', at: now });
  return tamam({ ...next, parca: { ...next.parca, al: { h: trWeekNum(now), k: buHafta(p, now) + 1 } } }, { kutu: id, borc });
}

/** Test araçları: kutu ver, eşyayı 6/7 yap, süreleri aç, sıfırla. Yetki çağıranda denetlenmiştir. */
async function testIslemi(rec: AccountRecord, b: Record<string, unknown>, a: ParcaAyar, now: number, tamam: (next: AccountRecord, extra?: Record<string, unknown>) => Promise<ApiResult>): Promise<ApiResult> {
  const p = rec.parca ?? {};
  const dolu = (p.kutu?.length ?? 0) >= a.bekleyen;
  const id = `t:${yeniId()}`;
  if (b.op === 'ver') {
    const k = b.k ?? 'oyun';
    const derece = b.derece as ParcaDerece | undefined;
    const sonuc = b.sonuc as 'parca' | 'kopya' | 'biten' | undefined;
    if (!KUTU_TUR.includes(k as KutuTur) || (derece !== undefined && !PARCA_DERECE.includes(derece)) || (sonuc !== undefined && !['parca', 'kopya', 'biten'].includes(sonuc))) return BOZUK;
    if (dolu) return err(409, RET.dolu, { reason: 'dolu' });
    return tamam(kutuEkle(rec, { id, k: k as KutuTur, at: now, ...(derece || sonuc ? { t: { ...(derece ? { derece } : {}), ...(sonuc ? { sonuc } : {}) } } : {}) }), { kutu: id });
  }
  if (b.op === 'eksik') {
    if (!dereceOf(b.esya)) return BOZUK;
    const esya = b.esya as string;
    if (sahipOf(rec).has(esya)) return err(409, 'Bu eşya zaten sende.', { reason: 'sahip' });
    if (dolu) return err(409, RET.dolu, { reason: 'dolu' });
    return tamam(kutuEkle({ ...rec, parca: { ...p, n: { ...p.n, [esya]: TAM >> 1 } } }, { id, k: 'oyun', at: now, t: { esya } }), { kutu: id });
  }
  if (b.op === 'sure') {
    const { al: _al, gun: _gun, video: _video, ...rest } = p;
    return tamam({ ...rec, parca: { ...rest, gun7: 0 } });
  }
  // işlenmemiş KP durur. geri: yalnız parçayla açılmış eşyalar; istemci bunları sahiplikten çıkarır, satın alınanlara dokunmaz
  // alınmış Pass kademelerinin kutuları sonraki profil okumasında yeniden gelir
  if (b.op === 'sifirla') return tamam({ ...rec, parca: p.fis?.length ? { fis: p.fis } : {}, ...(rec.pass?.kutu ? { pass: { ...rec.pass, kutu: [] } } : {}) }, { geri: p.acik ?? [] });
  return BOZUK;
}
