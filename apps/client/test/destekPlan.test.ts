import { describe, expect, it, vi } from 'vitest';
import { DESTEK_TUR, BILDIR_NEDEN, type BildirimView, type MesajView } from '@kut/core';
import { NEDENLER, SIL_NOT, TURLER, VERI_NOT, adDuruyor, anahtarci, formHal, isGun, isGunIc, isOzet, kirp, sayac, sayfaYazi, sonGun } from '../src/ui/destekPlan';

const GUN = 86_400_000;
const simdi = new Date(2026, 11, 24, 15).getTime();
const mesaj = (x: Partial<MesajView> = {}): MesajView => ({ k: 'mesaj', ref: 'a', durum: 'yeni', at: simdi, ad: 'Deniz', short: 'K-7M2Q', tur: 'hata', text: 'Düğme\ngeç çıkıyor.', surum: '0.5', cihaz: 'telefon', ...x });
const bildirim = (x: Partial<BildirimView> = {}): BildirimView => ({ k: 'bildirim', ref: 'b', durum: 'yeni', at: simdi, ad: 'Kerem', short: 'K-4F8T', kisi: 3, nedenler: { bekletme: 2, taciz: 1 }, son: [], ...x });

describe('mesaj formu', () => {
  it('kişisel veri notu silmek isteyeni Ayarlar\'a yönlendirir, başvuru yolunu kapatmaz', () => {
    expect(SIL_NOT).toContain('"Hesabı sil"');
    expect(VERI_NOT).toContain('en geç 30 gün');
  });

  it('sunucunun bütün konuları ve nedenleri ekranda var', () => {
    expect(TURLER.map((t) => t.tur).sort()).toEqual([...DESTEK_TUR].sort());
    expect(NEDENLER.map((n) => n[0]).sort()).toEqual([...BILDIR_NEDEN].sort());
    expect(TURLER.reduce((n, t) => n + t.w, 0) + 40).toBe(852); // satır formun eni kadar
  });

  it('konu ve metin olmadan gönderilmez', () => {
    expect(formHal(null, 'x', null, false).acik).toBe(false);
    expect(formHal('hata', '  \n', null, false).acik).toBe(false);
    expect(formHal('hata', 'x', null, false)).toEqual({ dugme: 'Gönder', acik: true, uyari: '' });
    expect(formHal('hata', 'x', null, true).acik).toBe(false);
  });

  it('bağlantı yoksa yeniden denenir; sınır dolunca düğme kapanır; türü bilinmeyen hatada kapanmaz', () => {
    expect(formHal('hata', 'x', { status: 0, message: 'm' }, false)).toEqual({ dugme: 'Yeniden dene', acik: true, uyari: 'Bağlantı yok. Yazdıkların duruyor.' });
    expect(formHal('hata', 'x', { status: 429, message: 'yarın' }, false)).toEqual({ dugme: 'Gönder', acik: false, uyari: 'yarın' });
    expect(formHal('hata', 'x', { status: 503, message: 'm' }, false)).toEqual({ dugme: 'Yeniden dene', acik: true, uyari: 'm' });
    expect(formHal('hata', 'x', { message: 'm' }, false)).toEqual({ dugme: 'Yeniden dene', acik: true, uyari: 'm' });
  });

  it('aynı metin aynı anahtarla gider, değişen metin yeni anahtar alır', () => {
    let n = 0;
    const uret = vi.fn(() => `k${++n}`);
    const a = anahtarci(uret);
    expect([a('hata:x'), a('hata:x'), a('hata:y'), a('hata:y')]).toEqual(['k1', 'k1', 'k2', 'k2']);
  });

  it('harf sayacı ve sınır simgeleri tek harf sayar', () => {
    expect(sayac('', 1000)).toBe('En çok 1000 harf');
    expect(sayac('aş👍', 1000)).toBe('997 harf kaldı');
    expect(kirp('👍👍👍', 2)).toBe('👍👍');
  });
});

describe('gelen kutusu', () => {
  it('satır özeti: mesajda konu ve tek satır metin, bildirimde sayı ve en çok gelen neden', () => {
    expect(isOzet(mesaj())).toBe('Hata · Düğme geç çıkıyor.');
    expect(isOzet(bildirim())).toBe('3 oyuncu bildirdi · en çok: Bekletiyor');
    expect(isOzet(bildirim({ kisi: 1, nedenler: { ad: 1 } }))).toBe('1 oyuncu bildirdi · Uygunsuz ad');
  });

  it('son gün yalnız yanıt bekleyen veri başvurusunda', () => {
    const son = simdi + 30 * GUN;
    expect(sonGun(mesaj({ tur: 'veri', son }), simdi)).toEqual({ text: 'Son gün 23 Ocak', gecti: false });
    expect(sonGun(mesaj({ tur: 'veri', son }), son + 1)).toEqual({ text: 'Süresi geçti', gecti: true });
    expect(sonGun(mesaj({ tur: 'veri', son, yanit: { text: 'x', at: simdi } }), simdi)).toBeNull();
    expect(sonGun(mesaj({ tur: 'veri', son, durum: 'kapali' }), simdi)).toBeNull();
    expect([sonGun(mesaj(), simdi), sonGun(bildirim(), simdi)]).toEqual([null, null]);
  });

  it('ad değiştiyse kaldırılacak ad yoktur; yalnız yazılışı değiştiyse vardır', () => {
    expect(adDuruyor(bildirim())).toBe(true);
    expect(adDuruyor(bildirim({ simdi: 'Kerem34' }))).toBe(false);
    expect(adDuruyor(bildirim({ simdi: 'KEREM' }))).toBe(true);
  });

  it('gün ve sayfa yazıları', () => {
    expect([isGun(simdi, simdi), isGun(simdi - GUN, simdi), isGun(simdi - 4 * GUN, simdi)]).toEqual(['Bugün', 'Dün', '20 Aralık']);
    expect([isGunIc(simdi, simdi), isGunIc(simdi - 4 * GUN, simdi)]).toEqual(['bugün', '20 Aralık']);
    expect([sayfaYazi(0, 9, false), sayfaYazi(1, 20, true), sayfaYazi(0, 0, false)]).toEqual(['1 / 3', '2 / 5+', '1 / 1']);
  });
});
