import type { IlkView } from '@kut/core';

/**
 * İlk oyuncu ödülü: bir aylık Küt Pass bileti. Durumu sunucu bildirir (account.ts ve pass yanıtları bağlar; istekler
 * pass.ts'te). Program kapalıysa alan gelmez, bilet ekranı hiç çizilmez. Cihazda saklanmaz. Phaser yok.
 */

let durum: IlkView | null = null;

/** Sunucunun `ilk` alanı; alan yoksa bilet yok. */
export function applyIlk(x: unknown) {
  const d = (x as { durum?: unknown } | null | undefined)?.durum;
  durum = d === 'kayit' || d === 'yol' || d === 'al' || d === 'bilet' ? (x as IlkView) : null;
}

export const ilkDurum = (): IlkView | null => durum;
