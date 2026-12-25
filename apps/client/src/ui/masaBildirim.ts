/**
 * Masadaki bildirimlerin sakin hâli ("kısa yazı" kararı): süre, renk ve ölçü değerleri ile kısa uyarı metinleri
 * tek yerde. Phaser'a bağlı değildir (testleri: test/masaBildirim.test.ts).
 *
 * İlke: hiçbir bilgi kalkmaz, yalnız sakinleşir. Yer değiştiren tek şey "yan taşı aldı / almadı" yazısıdır
 * (balon yerine oyuncu kartının altındaki küçük yazı). Yeni vurgu ya da animasyon eklenmez.
 */
export type MasaTur = 'warn' | 'penalty' | 'info' | 'success';

/** Uyarı şeridi (ui/notice.ts `buildStrip`): aynı yerde, sallanmaz; zemin ve çerçeve soluk, tür rengi yalnız simgede. */
export const SERIT = {
  renk: { warn: 0xd9a24a, penalty: 0xd0584e, info: 0x4cc0b2, success: 0x4faf78 } as Record<MasaTur, number>,
  zemin: 0x1b4a4c,
  zeminAlfa: 0.94,
  cerceve: 0x3d7274,
  cerceveKalin: 1.5,
  /** Yazı en çok bu boyda (sahne daha büyüğünü verse de). */
  yaziEnCok: 20,
  /** Masada uyarı sallanmaz. */
  sallanir: false,
};

/** Yapılamayan hamlede taşın / perin çevresindeki çerçeve (TableScene `flashTarget`). */
export const HEDEF_CERCEVE = { kalin: 3, renk: 0xf0b95a };

/** Oyuncu kartındaki kısa parlama (TableScene `seatFlash`; cezada kırmızı). */
export const KART_PARLAMA = { kalin: 3, cizgiAlfa: 0.8, dolguAlfa: 0.06 };

/** Olağan hamle balonu ("Per dizdi", "İşledi"): küçük, koyu, kısa süre; büyüyerek açılmaz, yükselmez. */
export const RUTIN_BALON = { boy: 15, zemin: 0x17403f, cerceve: 0x3d7274, cerceveKalin: 1.5, belirMs: 160, kalMs: 1500, sonMs: 300 };

/** "Yan taşı aldı / almadı": oyuncu kartının altındaki küçük yazı (koltuğun durum yazısının yeri), bu kadar kalır. */
export const KART_ALTI = {
  kalMs: 1700,
  /** Üstteki (yatay) kartta yazının karta uzaklığı: olağan 8 yerine 1; yazı ile altındaki perler arasında ≥ 4 birim kalır. */
  ustBosluk: 1,
};

/**
 * "Yan taşı istiyor musun?" penceresi: aynı merkez, daha dar; düğmeler aynı boyda (130 × 50).
 * Genişlik: sağdaki oyuncunun perleri x ≈ 795'te başlar, soldakininkiler en çok ≈ 470'e uzanır; merkezi 640 olan
 * pencere 300 genişlikte ikisine de değmez (sağda ≈ 5, solda ≈ 20 birim boşluk).
 */
export const ISTEK = {
  w: 300,
  h: 176,
  /** Penceredeki taşın ölçeği. */
  tas: 0.52,
  /** Açıklama tek satır: sığana dek bu aralıkta küçülür. */
  aciklamaBoy: { enCok: 17, enAz: 14 },
  aciklama: 'Alırsan +2 taş (biri ortadan)',
  aciklamaCift: 'Çiftin var: önce sen alırsın (+2 taş)',
};

/** Koltuk balonu metni olağan hamle mi (küçük balon)? */
export function rutinBalon(text: string): boolean {
  return text === 'Per dizdi' || text === 'İşledi';
}

/** Koltuk balonu metni kartın altına inen yazı mı? Yer değiştiren yalnız bu ikisidir. */
export function kartAltiYazi(text: string): string | null {
  return text === 'Yan taşı aldı' || text === 'Yan taşı almadı' ? text.toLocaleLowerCase('tr') : null;
}

/**
 * Uyarı, hazırlık ("Per Ekle", sürükleyip bırakma) ile de kapanır mı: hazırlanan taşlar geçerli bir per (ya da
 * kesin biçimde perlere bölünen grup) ise ve bu hazırlık kendisi yeni bir uyarı doğurmadıysa evet.
 */
export function hazirlikUyariyiKapatir(h: { gecerli: boolean; uyardi: boolean }): boolean {
  return h.gecerli && !h.uyardi;
}

/**
 * "Görev tamamlandı" bildiriminin zamanı: el ortasında tamamlanan görev bekletilir, el bitince (o elin kendi
 * görevleriyle birlikte, tamamlanma sırasıyla) gösterilir. Bilgi kaybolmaz, yalnız zamanı değişir.
 */
export class GorevBekleme<T> {
  private bekleyen: T[] = [];

  /** Bir oyun olayında tamamlanan görevler; dönen liste şimdi gösterilecek olanlardır. */
  olay(tur: string, tamamlanan: T[]): T[] {
    for (const t of tamamlanan) if (!this.bekleyen.includes(t)) this.bekleyen.push(t);
    if (tur !== 'roundEnd' && tur !== 'gameEnd') return [];
    const hepsi = this.bekleyen;
    this.bekleyen = [];
    return hepsi;
  }

  get sayi(): number {
    return this.bekleyen.length;
  }
}

/** Kısa cümle kuralı: kalıp → kısa metin. Kurallar sırayla, hepsi uygulanır (neden + son ek birlikte kısalır). */
type Kural = [RegExp, string];

const KURALLAR: Kural[] = [
  // açılış: kuralın tarifi sol üstteki kural kartında durur, burada yinelenmez
  [/^(Bu taşlar kuralı açmıyor: .+?)\. [\s\S]*\(fazlalık taş o sırada inemez\)$/, '$1 (fazlalık taş inmez)'],
  [/^Açılışta sadece kural \((.+)\) yere iner; diğer perlerini sonraki sıranda dizebilirsin\.$/, 'Açılışta yalnız kural iner ($1) · diğer perler sonraki sırada'],
  // toplu işleme: taş zaten ıstakaya döner ("elinde kaldı" görünür); kaç taşın uymadığı kalır
  [/ Elinde kaldı\.$/, ''],
  [/\.? (\d+) taş daha uymadı; elinde kaldılar\.$/, ' · $1 taş daha uymadı'],
  [/bu seriye girmez: bu seriye (.+) işlenir/, 'bu seriye girmez: $1 işlenir'],
  [
    /^Bu serinin bu ucuna bu sırada (\d+) taş işledin\. Üçüncüyü başka pere ya da sonraki sıranda işle, ya da ayrı per diz\.$/,
    'Bu uca bu sırada $1 taş işledin: üçüncüsü başka pere, ayrı pere ya da sonraki sıraya',
  ],
  // seri sınırı
  [/^Seri en fazla (\d+) taşla dizilir; fazlasını ayrı per yap \(ör\. .+?\) ya da sonraki sıranda işle\.$/, 'Seri en fazla $1 taş: fazlasını ayrı per yap ya da sonraki sırada işle.'],
  [/^Seri en fazla (\d+) taş: .+? gibi ikiye böl \(perleri ayrı ayrı bırak\)\.$/, 'Seri en fazla $1 taş: ikiye böl, perleri ayrı ayrı bırak.'],
  [/^Taşlar tek ve kesin bir şekilde perlere ayrılamadı: perleri ayrı ayrı bırak\.$/, 'Perlere kesin ayrılamadı: perleri ayrı ayrı bırak.'],
  // bitiş
  [/^Elinin hepsini yere indiremezsin: bitmek için son taşı ortaya vurman gerekir\. Bir taşı elinde bırak\.$/, 'Elinin hepsi inmez: son taşı ortaya vurmak için bir taşı elinde bırak.'],
  [/^Elden bitmede taşların hepsi dizilmez: 1 taş ortaya vurulur \(elinde atacak bir taş kalmalı\)\.$/, 'Elden bitmede hepsi dizilmez: 1 taş ortaya vurulur.'],
  [/^Elin henüz tek seferde bitmiyor: 1 taş dışında hepsi perlere ayrılmalı \(o taş ortaya vurulur\)\.$/, 'Elin henüz bitmiyor: 1 taş dışında hepsi per olmalı.'],
  // işlek taş
  [/^İşlek taş! Atarsan geri gelir \+ ortadan 1 taş, (\+\d+) ceza, sıra geçer · yine de atmak için tekrar at$/, 'İşlek taş: atarsan geri gelir, +1 taş, $1 ceza, sıra geçer · atmak için tekrar at'],
  [/^İşlek taş geri geldi · ortadan 1 taş daha aldın$/, 'İşlek geri geldi · +1 taş aldın'],
];

/**
 * Masa şeridinde gösterilecek kısa cümle. Tanınmayan metin olduğu gibi kalır (hiçbir uyarı yutulmaz).
 * Taş işaretleri (`{k7}`) ve sayılar korunur.
 */
export function kisaUyari(text: string): string {
  for (const [re, kisa] of KURALLAR) text = text.replace(re, kisa);
  return text;
}

/** Test ve döküm için: kural sayısı. */
export const KISA_KURAL_SAYISI = (): number => KURALLAR.length;
