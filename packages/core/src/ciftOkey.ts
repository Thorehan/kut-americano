/**
 * Okeyle bitişin ödülü ve çift okey rozeti: tutarlar ve süre yalnız burada.
 *
 * Rozeti sunucu verir (online oyun bitince, kendi oyun geçmişinden); bitiş anı hesap kaydında durur. Odaya, karta ve
 * profil yanıtına bu an gider: geçtiyse rozet yoktur. İstemcinin gönderdiği değer hiçbir yerde kullanılmaz.
 */

/** Okeyle (ya da çift okeyle) bitirilen her el için KP. */
export const OKEY_KP = 50;

/** Tek okeyle bitirilen her el için XP. Çift okeyli ele eklenmez (onun XP'si CIFT_OKEY.xp). */
export const OKEY_XP = 30;

/** Çift okeyle bitirilen her el: kp OKEY_KP'nin ÜSTÜNE eklenir (toplam 150), xp elin TOPLAM okey XP'sidir; days rozetin gün sayısı. */
export const CIFT_OKEY = { kp: 100, xp: 80, days: 7 } as const;

const int = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(20, Math.floor(n))) : 0);

/** Oyunun okey ödülü. okeys: çift okeyler dahil bütün okeyle bitişler · cifts: bunların çift okey olanları. KP tavanı istemcinin tek ödül tavanıdır. */
export function okeyReward(okeys: number, cifts = 0): { kp: number; xp: number } {
  const o = int(okeys);
  const c = Math.min(o, int(cifts));
  return { kp: Math.min(1000, o * OKEY_KP + c * CIFT_OKEY.kp), xp: (o - c) * OKEY_XP + c * CIFT_OKEY.xp };
}

/** Şimdi kazanılan rozetin bitiş anı (yeniden kazanınca süre buradan yeniden başlar). */
export const ciftOkeyEnd = (now: number): number => now + CIFT_OKEY.days * 86_400_000;

/** Süren rozetin bitiş anı; yoksa ya da geçtiyse undefined. */
export const ciftOkeyOn = (until: unknown, now = Date.now()): number | undefined => (typeof until === 'number' && until > now ? until : undefined);

/** Karta hesaptaki rozeti yazar; kartta duran başka değeri siler. Değişiklik yoksa aynı nesne döner. */
export function ciftOkeyCard<T extends { ciftOkey?: number }>(until: unknown, card: T, now = Date.now()): T {
  const on = ciftOkeyOn(until, now);
  if (card.ciftOkey === on) return card;
  const { ciftOkey: _, ...rest } = card;
  return (on ? { ...rest, ciftOkey: on } : rest) as T;
}
