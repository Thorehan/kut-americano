/**
 * Oyuncu kartındaki kozmetikler (§37 B5, K11): ıstaka, avatar çerçevesi, taş yüzü, taş arkası ve çuha.
 * Oyuncu kartıyla (`PlayerCard`) masadaki herkese gider; sunucu yalnız bu listedeki
 * kimlikleri kabul eder, bilinmeyen değer düşer ve istemci varsayılanı (Ceviz / Sade) çizer.
 * Taş yüzü, taş arkası ve çuha yalnız oyuncu profilinde gösterilir; masada herkes kendi seçtiğini görür.
 */

import { PASS_THEMES, isPaidPassItem } from './pass';

export const RACK_IDS = [
  'rack-ceviz',
  'rack-mese',
  'rack-kiraz',
  'rack-kahvehane',
  'rack-abanoz',
  'rack-cini',
  'rack-sedef',
  'rack-bakir',
  'rack-altin',
  // §72 A: iki usta ıstakası (rozetle açılır) + Gül setinin ıstakası
  'rack-usta-lale',
  'rack-usta-saray',
  'rack-gul',
  // §72 B Küt Pass: Kış Masalı (pass'te kazanılır, satılmaz)
  'rack-kis',
  // yalnız ücretli Pass (Kış Sarayı)
  'rack-kis-ustun',
  // ücretli Pass'in ana ürünü (Gece Gölü): 7 ana parçayla açılır
  'rack-kis-gol',
  // KP ile satılan yeni ıstakalar, iki set (kimlikler kalıcıdır)
  'rack-zeytin',
  'rack-mermer',
  'rack-celik',
  'rack-telkari',
  'rack-kehribar',
  'rack-zumrut',
  'rack-yakut',
  'rack-samanyolu',
  'rack-hasir',
  'rack-kundekari',
  'rack-kilim',
  'rack-ebru',
  'rack-turkuaz',
  'rack-tombak',
  // mağazada süreli satılanlar (Göl Kıyısı, Sabah Buzu; sureli.ts)
  'rack-gol-kiyisi',
  'rack-sabah-buzu',
  // Küt Pass: Cemre (sonrakiler ücretli yol; kardelen ana ürün)
  'rack-cemre',
  'rack-cemre-ustun',
  'rack-cemre-kardelen',
] as const;
export type RackId = (typeof RACK_IDS)[number];
export const DEFAULT_RACK: RackId = 'rack-ceviz';

export const FRAME_IDS = [
  'frame-yok',
  'frame-cini',
  'frame-lale',
  'frame-altin',
  'frame-gumus',
  'frame-zumrut',
  'frame-nar',
  'frame-gul',
  'frame-tac',
  // §72 A: iki usta çerçevesi + Gece setinin çerçevesi
  'frame-usta-lale',
  'frame-usta-saray',
  'frame-gece',
  // §72 B Küt Pass: Kış Masalı
  'frame-kis',
  'frame-kis-orgu',
  'frame-kis-ustun',
  // ücretli Pass, set dışı (Kuzey Işığı, Buz Kanadı, Çam Dalı, Kar Parsı, Kış Feneri, Ateş ve Buz)
  'frame-kis-isik',
  'frame-kis-kanat',
  'frame-kis-cam',
  'frame-kis-pars',
  'frame-kis-fener',
  'frame-kis-atesbuz',
  // Küt Pass: Cemre (ücretsiz yol iki çerçeve, sonrakiler ücretli yol)
  'frame-cemre',
  'frame-cemre-filiz',
  'frame-cemre-ustun',
  'frame-cemre-cig',
  'frame-cemre-kelebek',
  'frame-cemre-kardelen',
  'frame-cemre-kirlangic',
  'frame-cemre-gokkusagi',
  'frame-cemre-nergis',
  'frame-cemre-uckor',
] as const;
export type FrameId = (typeof FRAME_IDS)[number];

// Taş yüzü, taş arkası, çuha: istemcideki TILE_STYLES / BACK_STYLES / FELT_STYLES (textures.ts) ile aynı kimlikler;
// biri eksik kalırsa apps/client/test/kartEsya.test.ts düşer.
export const TILE_IDS = [
  'tile-klasik',
  'tile-gece',
  'tile-mermer',
  'tile-altin',
  'tile-gul',
  'tile-cini',
  'tile-lale',
  'tile-saray',
  'tile-buz',
  'tile-kahve',
  'tile-zumrut',
  'tile-yakut',
  'tile-usta-lale',
  'tile-usta-saray',
  'tile-nar',
  'tile-kis',
  'tile-kis-ustun',
  // KP ile satılan yeni taşlar (kimlikler kalıcıdır)
  'tile-kundekari',
  'tile-telkari',
  'tile-firuze',
  'tile-kehribar',
  'tile-samanyolu',
  // Küt Pass: Cemre, ücretli yolda Badem Çiçeği
  'tile-cemre',
  'tile-cemre-ustun',
] as const;
export type TileId = (typeof TILE_IDS)[number];

export const BACK_IDS = [
  'back-cini',
  'back-lacivert',
  'back-nar',
  'back-altin',
  'back-turkuaz',
  'back-mor',
  'back-gul',
  'back-gece',
  'back-sultan',
  'back-usta-lale',
  'back-usta-saray',
  'back-kis',
  'back-kis-ustun',
  // ücretli Pass, set dışı (Ayaz, Kutup Yıldızı)
  'back-kis-ayaz',
  'back-kis-yildiz',
  // KP ile satılan yeni taş arkaları (koy: Turkuaz Koy; back-turkuaz eski, düz Turkuaz)
  'back-kundekari',
  'back-kilim',
  'back-telkari',
  'back-ebru',
  'back-koy',
  'back-samanyolu',
  // Küt Pass: Cemre (sonrakiler ücretli yol)
  'back-cemre',
  'back-cemre-ustun',
  'back-cemre-yagmur',
  'back-cemre-leylek',
] as const;
export type BackId = (typeof BACK_IDS)[number];

export const FELT_IDS = [
  'felt-yesil',
  'felt-lacivert',
  'felt-bordo',
  'felt-mor',
  'felt-turkuaz',
  'felt-kahve',
  'felt-gul',
  'felt-gece',
  'felt-altin',
  'felt-usta-lale',
  'felt-usta-saray',
  'felt-kis',
  'felt-kis-ustun',
  // ücretli Pass, set dışı (Donmuş Göl)
  'felt-kis-gol',
  // Küt Pass: Cemre (sonrakiler ücretli yol)
  'felt-cemre',
  'felt-cemre-ustun',
  'felt-cemre-dere',
] as const;
export type FeltId = (typeof FELT_IDS)[number];

const PASS_RACKS: ReadonlySet<string> = new Set(Object.values(PASS_THEMES).map((t) => t.set.rack));

/** Rozetle ya da pass'le açılan ıstakalar (Altın Varak, usta ve ay ıstakaları): botlara verilmez. */
export function isEarnedRack(id: string): boolean {
  return id === 'rack-altin' || id.startsWith('rack-usta-') || PASS_RACKS.has(id) || isPaidPassItem(id);
}

/** Yalnız oyuncuların taktığı satılık ıstakalar: botlara verilmez. */
const NOT_FOR_BOTS: readonly RackId[] = [
  'rack-zeytin',
  'rack-mermer',
  'rack-celik',
  'rack-telkari',
  'rack-kehribar',
  'rack-zumrut',
  'rack-yakut',
  'rack-samanyolu',
  'rack-hasir',
  'rack-kundekari',
  'rack-kilim',
  'rack-ebru',
  'rack-turkuaz',
  'rack-tombak',
  'rack-gol-kiyisi',
  'rack-sabah-buzu',
];

/** Botların ıstakası: katalogdan rastgele, koltuğa sabit (rozetle açılanlar ve NOT_FOR_BOTS hariç). */
export const BOT_RACKS: readonly RackId[] = RACK_IDS.filter((id) => !isEarnedRack(id) && !NOT_FOR_BOTS.includes(id));

export function cleanRackId(v: unknown): RackId | undefined {
  return typeof v === 'string' && (RACK_IDS as readonly string[]).includes(v) ? (v as RackId) : undefined;
}

export function cleanFrameId(v: unknown): FrameId | undefined {
  return typeof v === 'string' && (FRAME_IDS as readonly string[]).includes(v) ? (v as FrameId) : undefined;
}

export function cleanTileId(v: unknown): TileId | undefined {
  return typeof v === 'string' && (TILE_IDS as readonly string[]).includes(v) ? (v as TileId) : undefined;
}

export function cleanBackId(v: unknown): BackId | undefined {
  return typeof v === 'string' && (BACK_IDS as readonly string[]).includes(v) ? (v as BackId) : undefined;
}

export function cleanFeltId(v: unknown): FeltId | undefined {
  return typeof v === 'string' && (FELT_IDS as readonly string[]).includes(v) ? (v as FeltId) : undefined;
}

/** Koltuğa rastgele bot ıstakası (rnd: 0–1). */
export function botRack(rnd: number): RackId {
  return BOT_RACKS[Math.min(BOT_RACKS.length - 1, Math.floor(rnd * BOT_RACKS.length))];
}
