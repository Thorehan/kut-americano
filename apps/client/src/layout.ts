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

/** Masa (çuha) alanı. */
export const TABLE = { x: 150, y: 76, w: 980, h: 396, r: 46 };

/** Orta deste — her zaman masanın tam ortasında. */
export const DECK = { x: 640, y: 272 };

/**
 * Istaka: 2 sıra × 15 yuva. Alt blok (ıstaka + butonlar) ekranın dibinden ~34 px yukarıda durur:
 * iPhone'da alttaki ana ekran çubuğu (sekme hareketi) taşlara denk gelmesin.
 */
export const RACK = {
  cols: 15,
  rows: 2,
  slotW: 60,
  x0: 24,
  rowY: [544, 632],
  board: { x: 12, y: 488, w: 924, h: 198 },
  scale: 0.56,
};
/** Eklenti bu taş sayısında açılır; taş sayısı bunun altına inip eklenti boşalınca kapanır (§39 A4). */
export const STEP_OPEN_AT = 22;
/** Toplam yuva: iki ıstaka sırası + eklenti (üçüncü sıra). Eklentinin yuvaları 30–44. */
export const RACK_SLOTS = RACK.cols * (RACK.rows + 1);
export const STEP_START = RACK.cols * RACK.rows;
/**
 * Istaka eklentisi (15 yuva, eski adıyla "ray"): ıstakanın kendisi yukarı uzar ve 1. sıranın üstünde üçüncü bir sıra
 * açılır. Taşlar tam boyda ve tam görünür. y: uzamış ıstakanın üst kenarı, y + h: 1. sıranın üstündeki raf; ıstaka
 * yerinden oynamaz, masada yalnız alttaki yerler biraz yukarı sıkışır (RAIL_LIFT). lift: seçilen taşın kalkışı.
 */
export const RAIL = { x: 12, y: 416, w: 924, h: 88, rowY: 460, lift: 8 };

/** Eklentiyi elle açma tutamağı: ıstakanın sol üst kenarının arkasından çıkar, kenarla birlikte yükselir; soldaki yığınla atma yuvasının arasında. w/h: dokunma alanı; travel: çekiş yolu. */
export const RAIL_GRIP = { x: 150, y0: 482, w: 74, h: 84, travel: 72 };

export const BTN = { cols: [1032, 1190], rows: [523, 585, 647], w: 150, h: 54 };

/** Koltuklar: 0 = sen (alt), 1 = sağ, 2 = üst, 3 = sol. Sıra: 0 → 1 → 2 → 3. */
export const SEAT_ANCHOR = [
  { x: 474, y: 572 },
  { x: 1206, y: 272 },
  { x: 640, y: 40 },
  { x: 74, y: 272 },
];

/** Atılan taşlar, sıradaki oyuncuya bakan köşede durur. */
export const DISCARD_POS = [
  { x: 1074, y: 416 },
  { x: 1074, y: 130 },
  { x: 206, y: 130 },
  { x: 206, y: 416 },
];
export const DISCARD_SCALE = 0.44;
/** N24: son 5 taşta istenemeyen atma yuvalarındaki taşların koyulaşması (çarpımsal; saydamlık yok). */
export const DISCARD_SHUT_TINT = 0x7d878a;

export interface Zone {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Her oyuncunun açtığı perler kendi önündeki alanda durur. */
export const MELD_ZONES: Zone[] = [
  { x0: 268, x1: 1012, y0: 372, y1: 462 },
  { x0: 808, x1: 1122, y0: 178, y1: 370 },
  { x0: 268, x1: 1012, y0: 84, y1: 176 },
  { x0: 158, x1: 472, y0: 178, y1: 370 },
];

/** Eklenti kullanılırken kendi per alanın: aynı genişlik, tek satırda perler küçülmez; uzamış ıstakanın üst kenarına değmez. */
export const MELD_ZONE_RAIL: Zone = { x0: 268, x1: 1012, y0: 350, y1: 418 };

export const STATUS = { x: 640, y: 475 };

/**
 * Eklenti kullanılırken onunla üst üste binecek şeyler uzamış ıstakanın üstüne çıkar (§52):
 * - soldaki atma yuvası y 416 → sideY; dokunma alanı aynı boyda (70×86), merkezi sideHitY (alt kenarı ıstakaya değmez);
 * - yandaki oyuncuların per alanının alt kenarı 370 → sideMeldY1 (solda yuvaya, sağda kendi perlerime ya da şeride değmez);
 * - hazırlık şeridi stripDy kadar yukarı ve stripH yüksekliğinde; o sırada deste sayısı countDy kadar yukarıda.
 * Eklenti kapalıyken hiçbir şey değişmez. from: ıstaka bu oranda uzayınca yerler değişir (altındayken hiçbirine değmez).
 */
export const RAIL_LIFT = { sideY: 381, sideHitY: 372, sideMeldY1: 349, stripDy: 40, stripH: 64, countDy: 25, from: 0.28 };

/**
 * Hazırlık şeridi: dizilip henüz yere inmemiş perler ıstakanın hemen üstünde, masanın alt
 * kenarına binen bu şeritte bekler (yalnız hazırlıkta per varken ya da sıran sende taş sürüklenirken
 * görünür). İki yandaki atma yuvalarına değmez; durum yazısı şeridin hemen altında kalır.
 * Şerit açıkken kendi per alanın yukarı sıkışır (MELD_ZONE_UP).
 */
export const STRIP = { x: 238, y: 388, w: 796, h: 74 };
/** Şerit açıkken kendi perlerin: destenin altında, iki yandaki rakip alanlarının arasında. */
export const MELD_ZONE_UP: Zone = { x0: 476, x1: 804, y0: 336, y1: 384 };

/** Sol üstteki kural kartı (kendi ölçüsü; oyunda açık hâli RULE_OPEN katı görünür). */
export const RULE_CARD = { x: 10, y: 6, h: 82 };
/**
 * Açık kartın büyütmesi (K13). Oyundaki dar kartla 474 × 123 px olur: sağ ucu (484) üstteki oyuncunun panosuna (495)
 * değmez, adı, puanı ve hediye etiketi kart açıkken de görünür. Öğreticide kart hep açık durduğu için 1.
 */
export const RULE_OPEN = 1.5;
/** Oyunda açık kart masadaki taşların (300+) ve atma yuvası dokunmasının (400) önünde; tutulan taş (480+) onun önünde. */
export const RULE_DEPTH = 410;
/**
 * Kartın içi (büyütmesiz ölçü). play: oyundaki dar kart. tutorial: öğreticideki geniş kart (büyütülmediği için yazıları iri).
 * descW: açıklamanın satır genişliği; limit: ad + durum rozetinin sağ sınırı.
 */
export const RULE_INNER = {
  play: { w: 316, starX: 29, starR: 21.5, starEdge: 24, chip: 13, textX: 57, nameY: 5, name: 18, nameMin: 11, descY: 27, descGap: 0, desc: 12, descW: 208, extraX: 291, extraDy: 9.5, extraScale: 0.175, extraT: 9.5, extraTy: 7, lock: 11, lockY: 17, lockTextY: 17, lockH: 17, lockPad: 6, limit: 272, teamDx: 14, teamR: 9 },
  tutorial: { w: 466, starX: 40, starR: 29, starEdge: 32, chip: 17, textX: 82, nameY: 9, name: 22, nameMin: 16, descY: 38, descGap: 1, desc: 14, descW: 296, extraX: 408, extraDy: -6, extraScale: 0.32, extraT: 13, extraTy: 10, lock: 14, lockY: 22, lockTextY: 21, lockH: 22, lockPad: 8, limit: 379, teamDx: 17, teamR: 11 },
} as const;
/** Kural kartı kapalıyken kalan sekme (§30 B3). hitH: dokunma alanı yüksekliği (ekran üstünden; kart kadar). */
export const RULE_PILL = { w: 330, h: 44, hitH: 86 };

/**
 * DENEME (odak kipi, yakından bakma): iki parmakla açınca masa ekranı kaplar; ıstaka, deste ve bugünkü diziliş
 * (kimin perleri hangi yanda) aynı kalır. discard: atma yuvaları köşelerde. zoom/bg: masa zemininin büyümesi.
 */
export const ODAK = {
  zoom: 1.37,
  bg: { x: -236, y: -128 },
  discard: [
    { x: 1230, y: 410 },
    { x: 1230, y: 52 },
    { x: 50, y: 52 },
    { x: 50, y: 410 },
  ],
  liftY: 366,
  zones: [
    { x0: 110, x1: 1170, y0: 364, y1: 456 },
    { x0: 840, x1: 1270, y0: 100, y1: 360 },
    { x0: 110, x1: 1170, y0: 4, y1: 96 },
    { x0: 10, x1: 440, y0: 100, y1: 360 },
  ] as Zone[],
  /** Bölme açıkken kendi per alanın ve yandakilerin alt kenarı. */
  mineRail: { x0: 110, x1: 1170, y0: 330, y1: 412 } as Zone,
  sideY1: 322,
  grow: { leftX1: 560, rightX0: 720 },
  scales: [0.52, 0.49, 0.46, 0.43, 0.4, 0.36, 0.32, 0.28, 0.25, 0.22, 0.19, 0.16, 0.14],
  /** Bölme açıkken deste sayısı destenin üstünde (altında kendi perlerin var). */
  countLiftY: 190,
  /** Balonlar ortadaki boş çuhada (x sınırları, koltuk başına y). */
  bubble: { x0: 452, x1: 828, y: [194, 152, 116, 152] },
  holdMs: 380,
  peek: { x0: 70, x1: 1210, y0: 90, y1: 640 } as Zone,
  peekScales: [0.92, 0.84, 0.76, 0.68, 0.6, 0.54, 0.48, 0.42, 0.36, 0.3],
};
