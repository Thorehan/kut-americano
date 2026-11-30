/**
 * Hediye kodları (Ayarlar → Hediye Kodu). Kodlar sunucuda doğrulanır; burada yalnızca
 * SHA-256 özetleri durur (kodun kendisi depoda görünmez). Her hesap bir kodu bir kez kullanır.
 * Yeni kod: normalize edilmiş kodun (büyük harf, yalnız harf/rakam) SHA-256 özetini ekle ve
 * sunucuyu yeniden dağıt.
 */

export interface RedeemReward {
  /** Görünen ad (ör. "Test oyuncusu", "Hoş geldin hediyesi"). */
  label: string;
  /** Test oyuncusu: profilde işaret; maçtan çıkış vb. cezaları almaz. */
  tester?: boolean;
  /** Küt Puanı hediyesi. */
  kp?: number;
}

export const REDEEM_CODES: { hash: string; reward: RedeemReward }[] = [
  // test oyuncuları (kod: geliştiriciden)
  { hash: 'f00da4215d5389f7ec89172949e86aaabab1e77c948f8fa35d107870fae6acf5', reward: { label: 'Test oyuncusu', tester: true } },
];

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
