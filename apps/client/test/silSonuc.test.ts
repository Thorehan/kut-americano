import { describe, expect, it } from 'vitest';
import { silSonucu } from '../src/silSonuc';

describe('hesap silme sonucu', () => {
  it('yalnız sunucu sildiyse silindi denir', () => {
    expect(silSonucu({ ok: true })).toBe('silindi');
    expect(silSonucu({ ok: false, status: 401, reason: 'taninmadi', message: 'x' })).toBe('taninmadi');
  });

  it('sunucuya ulaşılamadı yazısı yalnız bağlantı yokken çıkar', () => {
    expect(silSonucu({ ok: false, status: 0, message: 'x' })).toEqual({ yazi: expect.stringContaining('Sunucuya ulaşılamadı') });
    expect(silSonucu({ ok: false, status: 500, message: 'Hesap silinemedi.' })).toEqual({ yazi: 'Hesap silinemedi.' });
    // oturumu kapalı kayıtlı hesap: tanınmadı sayılmaz, sunucunun nedeni yazılır
    expect(silSonucu({ ok: false, status: 401, reason: 'signedOut', message: 'Önce giriş yap.' })).toEqual({ yazi: 'Önce giriş yap.' });
  });
});
