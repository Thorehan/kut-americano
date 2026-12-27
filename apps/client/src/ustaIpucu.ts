import { ogreticiBasladi } from './ogretici';
import { profile } from './profile';

/**
 * Usta'nın karşılaması ve ilk giriş ipuçları: neyin görüldüğü yalnız bu cihazda tutulur (hesaba yazılmaz).
 * Depolama kapalıysa bellekte kalır: aynı ipucu oturum içinde yinelenmez.
 */
export type IpucuYeri = 'menu' | 'mac' | 'bot' | 'lobi' | 'oda' | 'odaKatil' | 'profil' | 'gorevler' | 'rozetler' | 'magaza' | 'arkadaslar' | 'posta' | 'pass';

const KEY = 'kut-usta';

interface Durum {
  /** Kapatıldıysa true (varsayılan açık). */
  kapali?: boolean;
  gor: string[];
  /** Karşılama: 'davet' = davetle odaya gidildi, menüye ilk dönüşte çıkacak; 'tamam' = bitti. */
  hos?: 'davet' | 'tamam';
}

let bellek: Durum | null = null;

function oku(): Durum {
  try {
    const v = localStorage.getItem(KEY);
    if (v) {
      const d = JSON.parse(v) as Partial<Durum> | null;
      return { kapali: d?.kapali === true, gor: Array.isArray(d?.gor) ? d.gor.filter((x) => typeof x === 'string') : [], hos: d?.hos };
    }
    return { gor: [] };
  } catch {
    return bellek ?? { gor: [] };
  }
}

function yaz(yama: Partial<Durum>) {
  bellek = { ...oku(), ...yama };
  try {
    localStorage.setItem(KEY, JSON.stringify(bellek));
  } catch {
    // depolama kapalı: bellekteki geçerli
  }
}

export const ipucuAcik = (): boolean => !oku().kapali;
export const setIpucuAcik = (acik: boolean) => yaz({ kapali: !acik });
export const ipucuGoruldu = (yer: IpucuYeri): boolean => oku().gor.includes(yer);
export function ipucuGor(yer: IpucuYeri) {
  if (!ipucuGoruldu(yer)) yaz({ gor: [...oku().gor, yer] });
}
/** Odadaki balon: kurana "Masan kuruldu", kodla gelene "Odaya girdin". Oda balonunu bir kez gören, katılınca ikincisini görmez. */
export const odaIpucu = (kurucu: boolean): IpucuYeri => (kurucu || ipucuGoruldu('oda') ? 'oda' : 'odaKatil');
/** "Yeniden göster": ipuçları açılır, hepsi baştan çıkar. */
export const ipucuBastan = () => yaz({ kapali: false, gor: [] });

/** Öğreticiyi bitirmiş: bu cihazda ya da hesabın rozetinden (başka cihazda bitirdiyse). */
export function ogreticiBitti(): boolean {
  if (profile().badges.includes('tutorial')) return true;
  try {
    return localStorage.getItem('kut-tutorial-done') === '1';
  } catch {
    return false; // depolama yok
  }
}

/** Hiç oynamamış, öğretici görmemiş oyuncu. */
export function yeniOyuncu(): boolean {
  const p = profile();
  return p.stats.gamesPlayed === 0 && !ogreticiBitti() && !ogreticiBasladi(p);
}

/** Davet bağlantısıyla gelen yeni oyuncu doğrudan odaya gider; karşılama menüye ilk dönüşünde çıkar. */
export function davetleGeldi() {
  if (karsilamaBekliyor()) yaz({ hos: 'davet' });
}
export const karsilamaBitti = () => yaz({ hos: 'tamam' });

/** Karşılama çıkmalı mı (bir kez, yalnız yeni oyuncuya; deneyimini seçmiş olan yeni sayılmaz). */
export function karsilamaBekliyor(): boolean {
  if (profile().experience) return false;
  const { hos } = oku();
  // davetle birkaç oyun oynamış olabilir; çok oynanmış profil bu cihaza sonradan giren eski hesaptır
  return hos === 'davet' ? profile().stats.gamesPlayed < 10 : hos !== 'tamam' && yeniOyuncu();
}
