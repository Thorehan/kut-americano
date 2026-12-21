/**
 * Hediye kodları (Ayarlar → Hediye Kodu), yalnız sunucuda doğrulanır. Her hesap bir kodu bir kez kullanır.
 * Test oyuncusu kodu burada DEĞİL: sunucunun gizli ayarında (bkz. testGate.ts). Buraya yalnız Küt Puanı kodu eklenir;
 * depo herkese açık olduğundan kod uzun ve rastgele olmalı (normalize edilmiş kodun SHA-256 özeti yazılır).
 */

export interface RedeemReward {
  /** Görünen ad (ör. "Test oyuncusu", "Hoş geldin hediyesi"). */
  label: string;
  /** Test oyuncusu: profilde işaret; maçtan çıkış vb. cezaları almaz. */
  tester?: boolean;
  /** Küt Puanı hediyesi. */
  kp?: number;
}

export const REDEEM_CODES: { hash: string; reward: Omit<RedeemReward, 'tester'> }[] = [];

/** "kut-test 1234" → "KUTTEST1234" */
export function normalizeRedeemCode(s: string): string {
  return String(s ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 40);
}

/** Yanlış kod denemesi sınırı (kaba denemeye karşı): bu kadar hatadan sonra bekleme. */
export const REDEEM_MAX_FAILS = 8;
export const REDEEM_LOCK_MS = 60 * 60_000;
