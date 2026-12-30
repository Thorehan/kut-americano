/** Rakip kartlarının yerleşimi: kartın ortasına göre, dünya birimi. Ölçüler (w, h) değişirse masadaki komşular da kayar. */
export const HALKA_R = 28;
/** Süre halkasının dış kenarı (r 28, çizgi 5). */
export const HALKA_DIS = HALKA_R + 2.5;

export const YAN = {
  w: 140,
  h: 154,
  avatar: { x: -36, y: -43 },
  /** Taş sırtlarının altındaki mini ıstaka. */
  istaka: { x: -2, y: -54, w: 38, h: 12 },
  sirt: { x: 14, y: -56, olcek: 0.19 },
  sayi: { x: 38, y: -56, boy: 20 },
  /** AÇTI / AÇMADI rozetinin ortası ve yazının iki yanındaki toplam pay. */
  rozet: { x: 31, y: -26, pay: 10 },
  /** Adın üst kenarı: altındaki sıra boşken ortalanır, doluyken yukarı çıkar. */
  ad: { bos: 4, dolu: -8, enCok: 124 },
  /** Adın altındaki sıranın ortası: seri simgesi ve çift okey rozeti (seri.ts siraYerleri), küçük hediye (simge + ×N) sağda. */
  sira: { y: 28, ara: 9, hediyeX: 26, hediyeY: 29, sinir: 11 },
  seriR: 9,
  serit: { y: 44, h: 30 },
  puan: { x: 0, y: 59, boy: 16, enCok: 124 },
  takim: { dx: 15, dy: 21 },
};

export const UST = {
  w: 290,
  h: 62,
  avatar: { x: -115, y: 0 },
  istaka: { x: -82, y: -11, w: 35, h: 12 },
  sirt: { x: -68, y: -15, olcek: 0.16 },
  sayi: { x: -45, y: -15, boy: 18 },
  rozet: { x: -46, y: 14, pay: 12 },
  ad: { x: -2, y: -26, enCok: 138 },
  puan: { x: -2, y: 3, boy: 14, enCok: 138 },
  /** Seri simgesi: sağ altta, puanın sağında (sağ kenarı). */
  seri: { x: 137, y: 14 },
  seriR: 9,
  takim: { dx: 19, dy: 18 },
};
