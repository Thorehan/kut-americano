/**
 * Dünya koordinatları 1280×720 tasarım alanıdır. Tuval RENDER_SCALE kat büyük çizilir ve
 * kamera yakınlaştırmasıyla bu alana oturtulur → yazılar ve taşlar telefonda da keskin kalır.
 */
export const GAME_W = 1280;
export const GAME_H = 720;
export const RENDER_SCALE = 1.5;
export const TEXT_RES = 2;

export const FONT = 'Nunito, "Segoe UI", Roboto, Arial, sans-serif';

/**
 * "Çini" teması: gece turkuazı zemin, safran vurgu, krem yazı. Butonların malzemeleri
 * ui/Button.ts'de; buradaki renk kodları buton renk anahtarı olarak da kullanılır.
 */
export const UI = {
  bg: 0x0a2a2e,
  panel: 0x113a3f,
  panelHi: 0x1c5158,
  stroke: 0x4cc0b2,
  gold: 0xffc845,
  goldHex: '#ffc845',
  cream: '#fff4dc',
  muted: '#a9d2cb',
  white: '#ffffff',
  green: 0x2e9a5c,
  greenHex: '#7ee2a0',
  red: 0xc0453a,
  redHex: '#ff9c8f',
  blue: 0x2d68b8,
  amber: 0x8a6420,
  slate: 0x31574a,
  teamA: 0x3b8fe6,
  teamB: 0xe8743b,
};

export interface Zone {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

interface Pt {
  x: number;
  y: number;
}

/**
 * Masa düzeni iki hâlden biridir (§28 F): **normal** ve **basamak açık**. El 22 taşı bulunca ıstakanın
 * altında üçüncü bir ahşap sıra (alt basamak) açılır; ıstaka ve onun üstündeki her şey bir basamak
 * (88 birim) yukarı kayar, masa 396'dan 308'e kısalır, deste 44 yükselir, yan rakiplerin per alanı
 * 192'den 108'e iner. Alttaki iPhone ana ekran çubuğu payı (34) iki hâlde de aynıdır; butonlar yerinde kalır.
 * Aşağıdaki dışa açık nesneler (TABLE, DECK, RACK…) o anki hâlin değerlerini taşır: `applyRackStep`
 * değerleri yerinde değiştirir, okuyan kod her zaman güncel hâli görür.
 */
export interface TableLayout {
  /** Masa (çuha) alanı. */
  table: { x: number; y: number; w: number; h: number; r: number };
  /** Orta deste; sayısı ve "İSTEK YOK" rozeti desteye göre (dx, dy). hitH: dokunma alanı yüksekliği. */
  deck: { x: number; y: number; hitH: number; count: { dx: number; dy: number; ox: number; oy: number }; claim: { dx: number; dy: number; s: number } };
  /** Istaka sıralarının y'si: iki üst sıra + basamak (normalde ekran dışında, kullanılmaz). */
  rowY: number[];
  /** Istakanın kapladığı alan (basamak açıkken basamak dahil). Üst tahta her zaman 198 yüksekliğinde, bu alanın tepesinde. */
  board: { x: number; y: number; w: number; h: number };
  /** Koltuklar: 0 = sen (alt), 1 = sağ, 2 = üst, 3 = sol. */
  seats: Pt[];
  /** Atılan taşlar, sıradaki oyuncuya bakan köşede. */
  discards: Pt[];
  /** Her oyuncunun açtığı perler kendi önündeki alanda. */
  melds: Zone[];
  /** Hazırlık şeridi açıkken kendi perlerin (destenin altında, iki yandaki rakip alanlarının arasında). */
  meldUp: Zone;
  /** Hazırlık şeridi (ıstakanın hemen üstünde, masanın alt kenarına biner). */
  strip: { x: number; y: number; w: number; h: number };
  /** Durum yazısı: masa ile ıstaka arasında. */
  status: Pt;
}

/** Basamak yüksekliği: ıstaka sıra aralığı (tam boy taş, §28 F seçenek A). */
export const STEP_SHIFT = 88;
/** Istakanın üst tahtasının (iki sıra) yüksekliği. */
export const RACK_BOARD_H = 198;

export const LAYOUT_NORMAL: Readonly<TableLayout> = {
  table: { x: 150, y: 76, w: 980, h: 396, r: 46 },
  deck: { x: 640, y: 272, hitH: 110, count: { dx: 0, dy: 50, ox: 0.5, oy: 0 }, claim: { dx: 0, dy: 84, s: 1 } },
  rowY: [544, 632, 720],
  board: { x: 12, y: 488, w: 924, h: RACK_BOARD_H },
  seats: [
    { x: 474, y: 572 },
    { x: 1206, y: 272 },
    { x: 640, y: 40 },
    { x: 74, y: 272 },
  ],
  discards: [
    { x: 1074, y: 416 },
    { x: 1074, y: 130 },
    { x: 206, y: 130 },
    { x: 206, y: 416 },
  ],
  melds: [
    { x0: 268, x1: 1012, y0: 372, y1: 462 },
    { x0: 808, x1: 1122, y0: 178, y1: 370 },
    { x0: 268, x1: 1012, y0: 84, y1: 176 },
    { x0: 158, x1: 472, y0: 178, y1: 370 },
  ],
  meldUp: { x0: 476, x1: 804, y0: 336, y1: 384 },
  strip: { x: 238, y: 388, w: 796, h: 74 },
  status: { x: 640, y: 475 },
};

/**
 * Basamak açık: masa 76–384. Deste 228; sayısı destenin sağına, "İSTEK YOK" rozeti onun altına geçer
 * (destenin altı hazırlık şeridiyle kendi perlerine kalır). Yan per alanları 178–286 (alt atma
 * yuvalarının üstünde biter), kendi per alanın 292–374. Hazırlık şeridi açıkken: kendi perlerin
 * destenin hemen altında (266–314), şerit 316–374; durum yazısı masanın alt kenarında (387).
 */
export const LAYOUT_STEP: Readonly<TableLayout> = {
  table: { x: 150, y: 76, w: 980, h: 396 - STEP_SHIFT, r: 46 },
  deck: { x: 640, y: 228, hitH: 80, count: { dx: 34, dy: -10, ox: 0, oy: 0.5 }, claim: { dx: 60, dy: 16, s: 0.8 } },
  rowY: [544 - STEP_SHIFT, 632 - STEP_SHIFT, 632],
  board: { x: 12, y: 488 - STEP_SHIFT, w: 924, h: RACK_BOARD_H + STEP_SHIFT },
  seats: [
    { x: 474, y: 528 },
    { x: 1206, y: 228 },
    { x: 640, y: 40 },
    { x: 74, y: 228 },
  ],
  discards: [
    { x: 1074, y: 416 - STEP_SHIFT },
    { x: 1074, y: 130 },
    { x: 206, y: 130 },
    { x: 206, y: 416 - STEP_SHIFT },
  ],
  melds: [
    { x0: 268, x1: 1012, y0: 292, y1: 374 },
    { x0: 808, x1: 1122, y0: 178, y1: 286 },
    { x0: 268, x1: 1012, y0: 84, y1: 176 },
    { x0: 158, x1: 472, y0: 178, y1: 286 },
  ],
  meldUp: { x0: 476, x1: 804, y0: 266, y1: 314 },
  strip: { x: 238, y: 316, w: 796, h: 58 },
  status: { x: 640, y: 475 - STEP_SHIFT },
};

const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o)) as T;
const N = clone(LAYOUT_NORMAL);

/** Masa (çuha) alanı. */
export const TABLE = N.table;

/** Orta deste — her zaman masanın tam ortasında. */
export const DECK = N.deck;

/**
 * Istaka: 2 sıra × 15 yuva + gerektiğinde alt basamak (15 yuva; toplam 45). Taşlar üst üste binmez,
 * yuvalar sıklaşmaz (§28 F1). Alt blok (ıstaka + butonlar) ekranın dibinden ~34 px yukarıda durur:
 * iPhone'da alttaki ana ekran çubuğu (sekme hareketi) taşlara denk gelmesin.
 */
export const RACK = {
  cols: 15,
  rows: 2,
  slotW: 60,
  x0: 24,
  rowY: N.rowY,
  board: N.board,
  scale: 0.56,
};
/** Basamak bu taş sayısında açılır; taş sayısı bunun altına inip basamak boşalınca kapanır (§28 F3). */
export const STEP_OPEN_AT = 22;
/** Toplam yuva: iki üst sıra + basamak. Basamağın yuvaları 30–44. */
export const RACK_SLOTS = RACK.cols * (RACK.rows + 1);
export const STEP_START = RACK.cols * RACK.rows;

export const BTN = { cols: [1032, 1190], rows: [523, 585, 647], w: 150, h: 54 };

/** Koltuklar: 0 = sen (alt), 1 = sağ, 2 = üst, 3 = sol. Sıra: 0 → 1 → 2 → 3. */
export const SEAT_ANCHOR = N.seats;

/** Atılan taşlar, sıradaki oyuncuya bakan köşede durur. */
export const DISCARD_POS = N.discards;
export const DISCARD_SCALE = 0.44;

/** Her oyuncunun açtığı perler kendi önündeki alanda durur. */
export const MELD_ZONES: Zone[] = N.melds;

export const STATUS = N.status;

/**
 * Hazırlık şeridi: dizilip henüz yere inmemiş perler ıstakanın hemen üstünde, masanın alt
 * kenarına binen bu şeritte bekler (yalnız hazırlıkta per varken ya da sıran sende taş sürüklenirken
 * görünür). İki yandaki atma yuvalarına değmez; durum yazısı şeridin hemen altında kalır.
 * Şerit açıkken kendi per alanın yukarı sıkışır (MELD_ZONE_UP).
 */
export const STRIP = N.strip;
/** Şerit açıkken kendi perlerin: destenin altında, iki yandaki rakip alanlarının arasında. */
export const MELD_ZONE_UP: Zone = N.meldUp;

let stepOpen = false;

/** Alt basamak açık mı (o anki düzen hâli). */
export function rackStepOpen(): boolean {
  return stepOpen;
}

/** Düzen hâlini değiştirir: dışa açık nesnelerin değerleri yerinde güncellenir (referanslar aynı kalır). */
export function applyRackStep(open: boolean) {
  stepOpen = open;
  const L = clone(open ? LAYOUT_STEP : LAYOUT_NORMAL);
  Object.assign(TABLE, L.table);
  Object.assign(DECK, L.deck);
  RACK.rowY.splice(0, RACK.rowY.length, ...L.rowY);
  Object.assign(RACK.board, L.board);
  L.seats.forEach((p, i) => Object.assign(SEAT_ANCHOR[i], p));
  L.discards.forEach((p, i) => Object.assign(DISCARD_POS[i], p));
  L.melds.forEach((z, i) => Object.assign(MELD_ZONES[i], z));
  Object.assign(MELD_ZONE_UP, L.meldUp);
  Object.assign(STRIP, L.strip);
  Object.assign(STATUS, L.status);
}

/** Sol üstteki kural kartı. */
export const RULE_CARD = { x: 10, y: 6, w: 466, h: 82 };
/** Kural kartında açıklamanın satır genişliği. */
export const RULE_DESC_W = 302;
/** Kural kartı kapalıyken kalan sekme (§30 B3). hitH: dokunma alanı yüksekliği (ekran üstünden; kart kadar). */
export const RULE_PILL = { w: 330, h: 44, hitH: 86 };
