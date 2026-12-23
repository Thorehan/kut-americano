import { describe, expect, it } from 'vitest';
import { silAdimi, silIstendi, silsizAdres } from '../src/silBaglanti';

describe('hesap silme bağlantısı (?hesap=sil)', () => {
  it('yalnız tam değerle çalışır', () => {
    expect(silIstendi('?hesap=sil')).toBe(true);
    expect(silIstendi('?v=abc&hesap=sil')).toBe(true);
    for (const s of ['', '?hesap', '?hesap=', '?hesap=silme', '?oda=ABCD', '?sil=hesap']) expect(silIstendi(s)).toBe(false);
  });

  it('adresten yalnız kendini çıkarır', () => {
    expect(silsizAdres('https://ornek.test/?hesap=sil')).toBe('/');
    expect(silsizAdres('https://ornek.test/oyun/?v=1&hesap=sil&el=3#x')).toBe('/oyun/?v=1&el=3#x');
  });

  it('oturum kapalıysa giriş, ilerleme yoksa bilgi, yoksa onay', () => {
    expect(silAdimi('signedOut', true, true)).toBe('giris');
    expect(silAdimi('off', false, false)).toBe('bos');
    expect(silAdimi('guest', false, false)).toBe('bos');
    expect(silAdimi('off', false, true)).toBe('onay');
    expect(silAdimi('off', true, false)).toBe('onay');
    expect(silAdimi('registered', false, false)).toBe('onay');
  });
});
