import { Capacitor } from '@capacitor/core';

/** Kısa adresleri site çözer (apps/site/public/_redirects): /oda/KOD → ?oda=KOD, /davet/KOD → ?davet=KOD. */
const SITE = 'https://kuralokey.com';
/** Canlı web oyununun alan adları: yeni adres ve çalışmayı sürdüren eski adres. */
const CANLI = ['oyna.kuralokey.com', 'thorehan.github.io'];

export type PaylasTur = 'oda' | 'davet';

/**
 * Paylaşılan bağlantı: canlı oyunda ve telefon uygulamasında kısa adres. Başka her yerde (yerel deneme, ağdaki
 * telefon) sayfanın kendi adresi; yoksa yerel oda kodu canlı oyuna giderdi. Oda daveti ile arkadaş ekleme ayrı
 * bağlantıdır. Gelen eski uzun adresler (`?oda=`, `?davet=`) menüde okunmaya devam eder.
 */
export function paylasAdresi(tur: PaylasTur, kod: string, yer: Pick<Location, 'origin' | 'pathname' | 'hostname'> = location, uygulama = Capacitor.isNativePlatform()): string {
  if (uygulama || CANLI.includes(yer.hostname)) return `${SITE}/${tur}/${kod}`;
  return `${yer.origin}${yer.pathname}?${tur}=${kod}`;
}
