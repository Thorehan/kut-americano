import { expect, it } from 'vitest';
import { layWaitText } from '../src/view/layHint';
import { shortStatus } from '../src/view/statusShort';

it('uzun yönlendirmelerin kısası aynı işi söyler, her biri asıl yazıdan kısadır', () => {
  const texts = [
    'Sıra sende · ortadan çek ya da soldaki taşı al',
    'Sıra sende · ortadan çek',
    'Per diz · taş seçip pere dokunarak işle · taş at',
    'Çift, seri, küt diz · işle · taş at',
    'Kural açıldı! Fazlalıklar sonraki sırada · bir taş at',
    'Çiftler açıldı! Diğer perler sonraki sırada · bir taş at',
    "Sadece kuralı aç (4'lü Küt + 4'lü Seri) ya da taş at",
    'Tam 5 çiftle aç ("Öner") ya da taş at',
    'Tek seferde açabiliyorsan "Öner" · yoksa bir taş at',
    'El tek seferde bitmiyor · bir taş at ("Öner" ıstakayı diz)',
    'Bağlantın koptu · yerine bot oynuyor',
    'Yan taşı almadın · diğerlerine soruluyor, sonra ortadan çekeceksin…',
    layWaitText({ opened: true, need: 1, ok: [false], rule: '' }),
    layWaitText({ opened: false, need: 2, ok: [true], rule: '' }),
    layWaitText({ opened: false, need: 2, ok: [false, true], rule: "4'lü Küt" }),
    layWaitText({ opened: false, pairs: 5, need: 5, ok: [true, true], rule: '' }),
  ];
  for (const t of texts) {
    const list = shortStatus(t);
    expect(list.length, t).toBeGreaterThan(0);
    for (const s of list) expect(s.length, `${t} → ${s}`).toBeLessThan(t.length);
  }
  expect(shortStatus(texts[0])).toEqual(['Çek ya da soldaki taşı al', 'Ortadan çek']);
  expect(shortStatus(layWaitText({ opened: false, need: 2, ok: [true], rule: '' }))).toEqual(['1/2 per hazır']);
});

it('kalan süre korunur, en son o da düşer; kısası olmayan yazı boş döner', () => {
  expect(shortStatus('Per diz · taş seçip pere dokunarak işle · taş at · ⏱ 13 sn')).toEqual(['Per diz · işle · taş at · ⏱ 13 sn', 'Taş at · ⏱ 13 sn', 'Taş at']);
  expect(shortStatus('"Yere Koy"a bas')).toEqual([]);
  expect(shortStatus('Ayla oynuyor…')).toEqual([]);
});
