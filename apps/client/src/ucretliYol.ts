import { ucretliOdul, type PassReward, type PassTheme, type PassView } from '@kut/core';

/**
 * Küt Pass'in ücretli yolu (istemci kuralları; Phaser yok). Sunucu `paid` alanını göndermiyorsa yol bu oyuncuya
 * kapalıdır ve ekran eskisi gibi "yakında" der. Hangi kademenin alınabildiği sunucunun `tiers` listesinden gelir.
 */

export type UcretliOdul = Extract<PassReward, { kind: 'paid' }>;

/** Ücretli yol bu oyuncuya görünüyor mu (kilitli ya da açık). */
export const ucretliGorunur = (v: PassView | null): boolean => !!v?.active && !!v.paid;

/** Kademenin ödülü; içeriği hazır değilse (ya da bu sürüm tanımıyorsa) null: "İçeriği yakında açıklanır". */
export const kademeOdulu = (v: PassView, theme: PassTheme, tier: number): UcretliOdul | null => (v.paid?.tiers.includes(tier) ? ucretliOdul(theme, tier) : null);

/** Eldeki ana parçaların numaraları (1-7), sıralı. */
export const anaParcalar = (v: PassView | null): readonly number[] => v?.paid?.ana?.parca ?? [];

const BIRLES_KEY = 'kut-pass-ana';

const birlesenler = (): string[] => {
  try {
    const l = JSON.parse(localStorage.getItem(BIRLES_KEY) ?? '[]') as unknown;
    return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

/** Son parçayla gelen ürünün birleştirme gösterisi bu cihazda izlendi mi (ürün zaten oyuncunun). */
export const anaBirlesti = (item: string): boolean => birlesenler().includes(item);

export function anaBirlesir(item: string) {
  if (anaBirlesti(item)) return;
  try {
    localStorage.setItem(BIRLES_KEY, JSON.stringify([...birlesenler(), item]));
  } catch {
    /* depolama yok */
  }
}
