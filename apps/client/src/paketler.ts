import { THEMES, profile, type ThemeItem } from './profile';

/**
 * Mağazadaki "KP Al" sekmesinin paketleri: fiyat, içerik ve adların TEK yeri.
 * Satın alma kapalı: burada ödeme, sipariş ya da KP verme yok (store.ts'e de bağlı değil); ekran yalnız gösterir.
 */

/**
 * "KP Al" sekmesi ve ona götüren iki "+" düğmesi, mağazanın yeni tasarımı bitene kadar gizli (kullanıcı kararı).
 * true yapılınca herkeste geri gelir. Test oyuncusu test araçlarından yalnız kendinde açar (`kpAlOnizle`); uygulama
 * yeniden açılınca yine gizlidir.
 */
export const KP_AL_ACIK: boolean = false;
let onizleme = false;

export function kpAlOnizle(v: boolean) {
  onizleme = v;
}

export const kpAlOnizleniyor = () => onizleme;

/** Sekme ve "+" düğmeleri bu oyuncuya çizilsin mi? */
export const kpAlGorunur = (): boolean => KP_AL_ACIK || (onizleme && !!profile().tester);

/** Gösterilen fiyat, kuruş olarak (ör. 2999 = 29,99 TL). */
export type Kurus = number;

export interface KpPaketi {
  kp: number;
  kurus: Kurus;
}

/** Küçükten büyüğe; "fazla" oranı ilk pakete göre. */
export const KP_PAKETLERI: readonly KpPaketi[] = [
  { kp: 5000, kurus: 2999 },
  { kp: 12000, kurus: 5999 },
  { kp: 30000, kurus: 12999 },
];

/** İlk alıma özel ek: bir kez, süresiz. */
export const ILK_ALIM = { kp: 2500, tema: 'frame-gumus' } as const;

export interface GorunumPaketi {
  ad: string;
  kp: number;
  kurus: Kurus;
  /** Tema kimlikleri. */
  temalar: readonly string[];
  /** Karttaki iki satır. */
  icerik: string;
}

export const GORUNUM_PAKETLERI: readonly GorunumPaketi[] = [
  {
    ad: 'Merhaba Paketi',
    kp: 4000,
    kurus: 2999,
    temalar: ['rack-mese', 'felt-lacivert', 'frame-cini'],
    icerik: 'Meşe ıstaka, Lacivert masa,\nÇini Halka çerçeve',
  },
  {
    ad: 'Keyif Paketi',
    kp: 12000,
    kurus: 7999,
    temalar: ['tile-kahve', 'back-altin', 'felt-kahve', 'rack-kahvehane'],
    icerik: 'Türk Kahvesi taş, Altın Yıldız arka,\nKahve masa, Kahvehane ıstaka',
  },
  {
    ad: 'Şölen Paketi',
    kp: 20000,
    kurus: 13499,
    temalar: ['tile-altin', 'back-altin', 'frame-altin', 'felt-gece', 'rack-bakir'],
    icerik: 'Altın taş, Altın Yıldız arka ve çerçeve,\nGece masa, Dövme Bakır ıstaka',
  },
];

export function paketTemasi(id: string): ThemeItem {
  const t = THEMES.find((q) => q.id === id);
  if (!t) throw new Error(`paket teması yok: ${id}`);
  return t;
}

/** 2999 → "29,99 TL". */
export function tlYaz(k: Kurus): string {
  return `${Math.floor(k / 100)},${String(k % 100).padStart(2, '0')} TL`;
}

/** 1 TL'ye düşen KP; aşağı yuvarlanır (gerçekte olduğundan fazla görünmesin). */
export function kpBirTl(p: KpPaketi): number {
  return Math.floor((p.kp * 100) / p.kurus);
}

/** İlk pakete göre yüzde kaç fazla KP; aşağı yuvarlanır. */
export function fazlaYuzde(p: KpPaketi): number {
  const ilk = KP_PAKETLERI[0];
  return Math.floor(((p.kp * ilk.kurus) / (p.kurus * ilk.kp) - 1) * 100);
}

/** Paketteki her şeyin tek tek KP karşılığı. */
export function tekTekToplam(p: GorunumPaketi): number {
  return p.kp + p.temalar.reduce((a, id) => a + paketTemasi(id).price, 0);
}

/** Oyuncuda zaten olan parçalar: kaç tane ve yerlerine gelecek KP (parçanın mağaza fiyatı). */
export function sendeOlan(p: GorunumPaketi, sahip: (id: string) => boolean): { adet: number; kp: number } {
  const var_ = p.temalar.filter(sahip);
  return { adet: var_.length, kp: var_.reduce((a, id) => a + paketTemasi(id).price, 0) };
}
