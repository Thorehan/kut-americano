import { describe, expect, it } from 'vitest';
import { GorevBekleme, ISTEK, KART_ALTI, RUTIN_BALON, SERIT, hazirlikUyariyiKapatir, kartAltiYazi, kisaUyari, rutinBalon } from '../src/ui/masaBildirim';

describe('uyarının kapanma koşulu (hazırlık)', () => {
  it('geçerli hazırlık eski uyarıyı kapatır', () => {
    expect(hazirlikUyariyiKapatir({ gecerli: true, uyardi: false })).toBe(true);
  });
  it('geçersiz hazırlık uyarıyı kapatmaz (oyuncu hâlâ yanlış yolda)', () => {
    expect(hazirlikUyariyiKapatir({ gecerli: false, uyardi: false })).toBe(false);
  });
  it('hazırlığın kendisi uyarı doğurduysa o uyarı kapanmaz', () => {
    expect(hazirlikUyariyiKapatir({ gecerli: true, uyardi: true })).toBe(false);
    expect(hazirlikUyariyiKapatir({ gecerli: false, uyardi: true })).toBe(false);
  });
});

describe('görev bildiriminin zamanı', () => {
  it('el ortasında tamamlanan görev bekler, el bitince çıkar', () => {
    const b = new GorevBekleme<string>();
    expect(b.olay('open', ['kuralı aç'])).toEqual([]);
    expect(b.olay('lay', [])).toEqual([]);
    expect(b.olay('addToMeld', ['4 taş işle'])).toEqual([]);
    expect(b.sayi).toBe(2);
    expect(b.olay('roundEnd', ['3 el oyna'])).toEqual(['kuralı aç', '4 taş işle', '3 el oyna']);
    expect(b.sayi).toBe(0);
  });
  it('hiçbir görev kaybolmaz ve iki kez gösterilmez', () => {
    const b = new GorevBekleme<string>();
    b.olay('lay', ['a']);
    b.olay('lay', ['a']);
    expect(b.olay('roundEnd', [])).toEqual(['a']);
    expect(b.olay('gameEnd', ['oyun bitir'])).toEqual(['oyun bitir']);
    expect(b.olay('roundEnd', [])).toEqual([]);
  });
  it('el sonu ve oyun sonu olayları bekletmez', () => {
    const b = new GorevBekleme<string>();
    expect(b.olay('roundEnd', ['x'])).toEqual(['x']);
    expect(b.olay('gameEnd', ['y'])).toEqual(['y']);
  });
});

describe('yer değiştiren yalnız "yan taşı aldı / almadı"', () => {
  it('yalnız bu iki metin kartın altına iner', () => {
    expect(kartAltiYazi('Yan taşı aldı')).toBe('yan taşı aldı');
    expect(kartAltiYazi('Yan taşı almadı')).toBe('yan taşı almadı');
    for (const t of ['Per dizdi', 'İşledi', 'KURALI AÇTI!', 'İSTEDİ! +1', 'ÇİFTİ BENDE! +1', 'OKEYİ ALDI!', 'BİTTİ!', '+50 ceza', 'İŞLEK! Geri aldı +1 · +50'])
      expect(kartAltiYazi(t)).toBeNull();
  });
  it('küçük balon yalnız olağan hamlelerde', () => {
    expect(rutinBalon('Per dizdi')).toBe(true);
    expect(rutinBalon('İşledi')).toBe(true);
    for (const t of ['KURALI AÇTI!', 'İSTEDİ! +1', 'OKEYİ ALDI!', 'BİTTİ!', 'Yan taşı aldı']) expect(rutinBalon(t)).toBe(false);
  });
});

describe('ölçüler', () => {
  it('yazılar 13 birimden küçük değil, süreler okunacak kadar', () => {
    expect(RUTIN_BALON.boy).toBeGreaterThanOrEqual(13);
    expect(ISTEK.aciklamaBoy.enAz).toBeGreaterThanOrEqual(13);
    expect(SERIT.yaziEnCok).toBeGreaterThanOrEqual(13);
    expect(RUTIN_BALON.kalMs).toBeGreaterThanOrEqual(1500);
    expect(KART_ALTI.kalMs).toBeGreaterThanOrEqual(1500);
    expect(SERIT.sallanir).toBe(false);
  });
});

describe('kısa cümleler', () => {
  const C: [string, string][] = [
    [
      "Bu taşlar kuralı açmıyor: 3'lü Küt. Aynı sayıdan 3 farklı renk taş aç (ör. {k7}{s7}{m7}). (fazlalık taş o sırada inemez)",
      "Bu taşlar kuralı açmıyor: 3'lü Küt (fazlalık taş inmez)",
    ],
    [
      "Bu taşlar kuralı açmıyor: 4'lü Küt + 3'lü Seri. Bir 4'lü küt ve bir 3'lü seriyi aynı anda aç (7 taş). (fazlalık taş o sırada inemez)",
      "Bu taşlar kuralı açmıyor: 4'lü Küt + 3'lü Seri (fazlalık taş inmez)",
    ],
    [
      "Bu taşlar kuralı açmıyor: 2 Çift + 4'lü Küt. 2 Çift, 4'lü Küt: hepsini aynı anda aç (8 taş). Çift: aynı renk, aynı sayı. Sonra çift de dizebilirsin; atılan taşın eşi sendeyse +1 taşla al. (fazlalık taş o sırada inemez)",
      "Bu taşlar kuralı açmıyor: 2 Çift + 4'lü Küt (fazlalık taş inmez)",
    ],
    ["Açılışta sadece kural (5'li Seri) yere iner; diğer perlerini sonraki sıranda dizebilirsin.", "Açılışta yalnız kural iner (5'li Seri) · diğer perler sonraki sırada"],
    ['{k7} bu seriye girmez: bu seri dolu. Elinde kaldı.', '{k7} bu seriye girmez: bu seri dolu.'],
    ["{k1} bu küte girmez: küt 9'lardan oluşuyor. 2 taş daha uymadı; elinde kaldılar.", "{k1} bu küte girmez: küt 9'lardan oluşuyor · 2 taş daha uymadı"],
    ['{k7} bu seriye girmez: bu seriye {m3} ya da {m9} işlenir. Elinde kaldı.', '{k7} bu seriye girmez: {m3} ya da {m9} işlenir.'],
    [
      'Bu serinin bu ucuna bu sırada 2 taş işledin. Üçüncüyü başka pere ya da sonraki sıranda işle, ya da ayrı per diz.',
      'Bu uca bu sırada 2 taş işledin: üçüncüsü başka pere, ayrı pere ya da sonraki sıraya',
    ],
    ["Seri en fazla 5 taşla dizilir; fazlasını ayrı per yap (ör. 5'li + 3'lü) ya da sonraki sıranda işle.", 'Seri en fazla 5 taş: fazlasını ayrı per yap ya da sonraki sırada işle.'],
    ["Seri en fazla 5 taş: 5'li + 3'lü gibi ikiye böl (perleri ayrı ayrı bırak).", 'Seri en fazla 5 taş: ikiye böl, perleri ayrı ayrı bırak.'],
    ['Taşlar tek ve kesin bir şekilde perlere ayrılamadı: perleri ayrı ayrı bırak.', 'Perlere kesin ayrılamadı: perleri ayrı ayrı bırak.'],
    ['Elinin hepsini yere indiremezsin: bitmek için son taşı ortaya vurman gerekir. Bir taşı elinde bırak.', 'Elinin hepsi inmez: son taşı ortaya vurmak için bir taşı elinde bırak.'],
    ['Elden bitmede taşların hepsi dizilmez: 1 taş ortaya vurulur (elinde atacak bir taş kalmalı).', 'Elden bitmede hepsi dizilmez: 1 taş ortaya vurulur.'],
    ['Elin henüz tek seferde bitmiyor: 1 taş dışında hepsi perlere ayrılmalı (o taş ortaya vurulur).', 'Elin henüz bitmiyor: 1 taş dışında hepsi per olmalı.'],
    [
      'İşlek taş! Atarsan geri gelir + ortadan 1 taş, +50 ceza, sıra geçer · yine de atmak için tekrar at',
      'İşlek taş: atarsan geri gelir, +1 taş, +50 ceza, sıra geçer · atmak için tekrar at',
    ],
    ['İşlek taş geri geldi · ortadan 1 taş daha aldın', 'İşlek geri geldi · +1 taş aldın'],
  ];
  it.each(C)('%s', (uzun, kisa) => {
    expect(kisaUyari(uzun)).toBe(kisa);
    expect(kisa.length).toBeLessThan(uzun.length);
  });
  it('tanınmayan ya da zaten kısa metin olduğu gibi kalır', () => {
    for (const t of [
      'Sıranı bekle.',
      'Şu an açılabilecek bir dizilim yok.',
      'Kuralı açtığın sırada işleme yapılmaz; sonraki sıranda işleyebilirsin.',
      "Seri aynı renkte ardışık sayılardan olur (13'ten 1'e geçilmez; boşluğu okey doldurur).",
      "Görev tamamlandı: 2 elde kuralı aç · ödülünü Görevler'den al",
      '{k7} bu pere işlenemez.',
    ])
      expect(kisaUyari(t)).toBe(t);
  });
  it('taş işaretleri ve sayılar korunur', () => {
    const k = kisaUyari('{s11} bu seriye girmez: bu seriye {s3} ya da {s9} (okeyin yerine) işlenir. 3 taş daha uymadı; elinde kaldılar.');
    expect(k).toBe('{s11} bu seriye girmez: {s3} ya da {s9} (okeyin yerine) işlenir · 3 taş daha uymadı');
  });
});
