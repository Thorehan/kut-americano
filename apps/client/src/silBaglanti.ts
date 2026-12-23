import type { AuthStatus } from './account';

/**
 * Hesap silme bağlantısı: `?hesap=sil`. Sitedeki hesap silme sayfası oyunu bununla açar, oyun doğrudan
 * "Hesabı sil" penceresine gelir. Bağlantı kendi başına hiçbir şey silmez: onay adımları bugünkü gibidir.
 */
const AD = 'hesap';
const DEGER = 'sil';

/** Adreste silme bağlantısı var mı. */
export function silIstendi(search: string): boolean {
  return new URLSearchParams(search).get(AD) === DEGER;
}

/** Aynı adres, silme bağlantısı olmadan: silince ya da sayfa yenilenince pencere yeniden açılmasın. */
export function silsizAdres(href: string): string {
  const u = new URL(href);
  u.searchParams.delete(AD);
  return u.pathname + u.search + u.hash;
}

/**
 * Bağlantıyla gelince ne açılır:
 * 'giris' oturum kapalı, önce giriş · 'bos' bu tarayıcıda ilerleme yok (hesap büyük olasılıkla başka cihazda) · 'onay' silme onayı.
 */
export function silAdimi(status: AuthStatus, linked: boolean, progress: boolean): 'giris' | 'bos' | 'onay' {
  if (status === 'signedOut') return 'giris';
  return status === 'registered' || linked || progress ? 'onay' : 'bos';
}
