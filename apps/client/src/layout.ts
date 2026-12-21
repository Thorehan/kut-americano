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
/** Toplam yuva: iki ıstaka sırası + eklenti (arka ray). Eklentinin yuvaları 30–44. */
export const RACK_SLOTS = RACK.cols * (RACK.rows + 1);
export const STEP_START = RACK.cols * RACK.rows;
/**
 * Istaka eklentisi, arka ray (İstişare §39 A, seçenek C): ıstakanın arkasına iki kelepçeyle takılan
 * koyu ahşap ray, 15 yuva. Taşlar 1. sıranın arkasında, yükseltilmiş arka sıra gibi durur: üst kısımları
 * (sayı) masanın alt kenarına ≈30 birim taşar, alt uçları (nokta) 1. sıranın arkasında kalır. Masa
 * küçülmez, hiçbir şey kaymaz (A1, A3). Dokunulan taş öne/yukarı çıkar ve tam görünür.
 */
export const RAIL = { x: 16, y: 440, w: 916, h: 64, rowY: 482, lift: 18 };

/**
 * Raydaki taşın çizim yeri: taş havada durmaz, alt ucu ıstakanın ön dudağının arkasına girer (dudak + ince gölge taşın
 * önüne çizilir). seat: rowY'den kaç px yukarıda çizilir. 4 px yukarıda sayının alt kenarı (≈485) dudağın (488)
 * üstünde kalır ve taşın üst kenarı (≈438) kendi per alanına (MELD_ZONE_RAIL.y1) girmez; aşağı inse sayı kesilirdi.
 * Dokunma ve bırakma sınırları rowY'den hesaplanır, değişmez. depth: ray taşlarının (160+) ve tutamağın (165) üstünde,
 * durum yazısının (175), "EK +N" etiketinin (176) ve 1. sıranın (200+) altında; geniş elde (45+) da ray taşlarının üstünde.
 */
export const RAIL_LIP = { seat: 4, h: 36, depth: 174.5 };

/** Rayı elle açma tutamağı: kapalıyken ıstakanın, açıkken rayın sol üst kenarında. w/h: dokunma alanı; travel: çekiş yolu. */
export const RAIL_GRIP = { x: 133, y0: 480, w: 74, h: 84, travel: 46 };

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

/**
 * Ray (§39 A) görünürken kendi per alanın: aynı genişlik, yükseklik 88 (perler küçülmez), alt kenarı ray
 * taşlarının üst kenarının (≈442) üstünde; perlerin alt ucu raya ve "EK +N" etiketine girmez (§39 C gözlemi 2).
 */
export const MELD_ZONE_RAIL: Zone = { x0: 268, x1: 1012, y0: 350, y1: 438 };

export const STATUS = { x: 640, y: 475 };

/**
 * Ray (§39 A) kullanılırken (üstünde taş varken) rayla üst üste binen şeyler rayın tamamen üstüne çıkar (§52):
 * - soldaki atma yuvası y 416 → sideY (taşlar ≈352–420; seçilip 18 kalkan ray taşının üst kenarı ≈423);
 *   dokunma alanı aynı boyda (70×86), merkezi sideHitY: alt kenarı 423, ray taşlarının dokunuşunu örtmez;
 * - soldaki oyuncunun per alanının alt kenarı 370 → leftMeldY1 (yuvanın çerçevesine değmez);
 * - hazırlık şeridi stripDy kadar yukarı (alt kenarı rayın üst kenarında); şerit görünürken sağdaki oyuncunun
 *   per alanının alt kenarı rightMeldY1Strip (şeride değmez).
 * Ray kapalıyken hiçbir şey değişmez; geçiş rayın takılıp sökülmesiyle aynı sürede kayarak olur.
 */
export const RAIL_LIFT = { sideY: 388, sideHitY: 380, leftMeldY1: 350, stripDy: 22, rightMeldY1Strip: 362 };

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
export const RULE_CARD = { x: 10, y: 6, w: 466, h: 82 };
/**
 * Açık kartın büyütmesi (K13): kısa süre bakılıp kapatılır, üstteki oyuncuyu geçici örter. 699 × 123 px olur:
 * sağda ifade düğmesine, altta desteye, duruma ve ıstakaya değmez. Öğreticide kart hep açık durduğu için 1.
 */
export const RULE_OPEN = 1.5;
/** Kural kartında açıklamanın satır genişliği. */
export const RULE_DESC_W = 296; // K9: 302 → 296, "fazlalık" ile arası ≥ 9 px (en uzun satır 293)
/** Kural kartı kapalıyken kalan sekme (§30 B3). hitH: dokunma alanı yüksekliği (ekran üstünden; kart kadar). */
export const RULE_PILL = { w: 330, h: 44, hitH: 86 };
