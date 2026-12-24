/** Kutu açma ve birleştirme anlarının zaman planı (ms) ve yedi dilimin biçimi. Çizim ui/parcaKutusu.ts ve ui/parcaCiz.ts'te. */

export interface Adim {
  bas: number;
  sure: number;
}

export interface KutuPlan {
  /** Kapak oluğunda yana kayar. */
  kapak: Adim;
  /** Kutunun içinden bir kez ışık geçer. */
  isik: Adim;
  /** Dilim yuvasından yükselir. */
  yuksel: Adim;
  /** Kutu çekilir, eşyanın gölgesi belirir. */
  golge: Adim;
  /** Dilim (ya da jeton) yerine gider. */
  yerles: Adim;
  bitis: number;
}

/** "Animasyon" kapalıyken bütün adımlar sıfır: sonuç hemen yerinde görünür. */
export function kutuPlan(az: boolean): KutuPlan {
  const a = (bas: number, sure: number): Adim => (az ? { bas: 0, sure: 0 } : { bas, sure });
  return { kapak: a(0, 500), isik: a(300, 350), yuksel: a(450, 350), golge: a(700, 300), yerles: a(950, 400), bitis: az ? 0 : 1400 };
}

export interface BirlesPlan {
  /** Yedi dilimin yerine oturmaya başladığı anlar (soldan sağa). */
  dilim: number[];
  dilimMs: number;
  isik: Adim;
  damga: Adim;
  bitis: number;
}

export function birlesPlan(az: boolean): BirlesPlan {
  if (az) return { dilim: Array(7).fill(0), dilimMs: 0, isik: { bas: 0, sure: 0 }, damga: { bas: 0, sure: 0 }, bitis: 0 };
  const dilim = Array.from({ length: 7 }, (_, i) => i * 130);
  const son = dilim[6] + 260;
  return { dilim, dilimMs: 260, isik: { bas: son + 60, sure: 350 }, damga: { bas: son + 440, sure: 150 }, bitis: son + 700 };
}

export type Nokta = readonly [number, number];

/**
 * Yedi dilimin çokgenleri, eşyanın w×h resmi içinde; no = dizin + 1. Aralarında boşluk ve binme yok.
 * - yatay (ıstaka, masa): yan yana yedi dilim, araları marangoz geçmesi gibi dişli.
 * - dikey (taş, taş arkası): ortada altıgen (4), çevresinde altı parça. Çevredekiler resmin dışına uzanır, çizen kırpar.
 */
export function dilimler(yatay: boolean, w: number, h: number): Nokta[][] {
  if (yatay) {
    const adim = w / 7;
    const dis = adim * 0.26;
    /** i. sınır, yukarıdan aşağı; dişler sırayla sağa ve sola bakar. */
    const sinir = (i: number): Nokta[] => {
      const x = i * adim;
      if (i === 0 || i === 7) return [[x, 0], [x, h]];
      const d = i % 2 ? dis : -dis;
      return [[x, 0], [x, h * 0.4], [x + d, h * 0.34], [x + d, h * 0.66], [x, h * 0.6], [x, h]];
    };
    return Array.from({ length: 7 }, (_, i) => [...sinir(i), ...sinir(i + 1).reverse()]);
  }
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * 0.27;
  const uzak = Math.hypot(w, h) * 2;
  const uc = (k: number, m: number): Nokta => {
    const a = -Math.PI / 2 + (k * Math.PI) / 3;
    return [cx + Math.cos(a) * m, cy + Math.sin(a) * m];
  };
  const cevre = Array.from({ length: 6 }, (_, k): Nokta[] => [uc(k, r), uc(k, uzak), uc(k + 1, uzak), uc(k + 1, r)]);
  const orta = Array.from({ length: 6 }, (_, k) => uc(k, r));
  return [...cevre.slice(0, 3), orta, ...cevre.slice(3)];
}

/** Dilimin resim içindeki göze görünen ortası (kutudan yükselirken yuvaya bununla hizalanır). */
export function dilimOrta(yatay: boolean, w: number, h: number, no: number): Nokta {
  if (yatay) return [(w / 7) * (no - 0.5), h / 2];
  if (no === 4) return [w / 2, h / 2];
  const k = no < 4 ? no - 1 : no - 2;
  const a = -Math.PI / 2 + ((k + 0.5) * Math.PI) / 3;
  return [w / 2 + Math.cos(a) * w * 0.33, h / 2 + Math.sin(a) * h * 0.33];
}
