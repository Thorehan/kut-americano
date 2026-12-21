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

/**
 * Çift Eli'nde çift okeyle bitirilen el (kullanıcı seçimi "Görünüm + ek ödül"): çift okey payı CIFT_OKEY.kp yerine bu
 * (OKEY_KP'nin üstüne; toplam 250). XP ve rozet süresi aynı; rozet mor çizilir (`ciftOkeyMor`, ayrı bitiş anı).
 */
export const CIFT_ELI_OKEY_KP = 200;

const int = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(20, Math.floor(n))) : 0);

/**
 * Oyunun okey ödülü. okeys: çift okeyler dahil bütün okeyle bitişler · cifts: bunların çift okey olanları · eli:
 * cifts'in Çift Eli'nde olanları (verilmezse 0: eski hesap). KP tavanı istemcinin tek ödül tavanıdır.
 */
export function okeyReward(okeys: number, cifts = 0, eli = 0): { kp: number; xp: number } {
  const o = int(okeys);
  const c = Math.min(o, int(cifts));
  const e = Math.min(c, int(eli));
  return { kp: Math.min(1000, o * OKEY_KP + (c - e) * CIFT_OKEY.kp + e * CIFT_ELI_OKEY_KP), xp: (o - c) * OKEY_XP + c * CIFT_OKEY.xp };
}

/** Şimdi kazanılan rozetin bitiş anı (yeniden kazanınca süre buradan yeniden başlar). */
export const ciftOkeyEnd = (now: number): number => now + CIFT_OKEY.days * 86_400_000;

/** Süren rozetin bitiş anı; yoksa ya da geçtiyse undefined. */
export const ciftOkeyOn = (until: unknown, now = Date.now()): number | undefined => (typeof until === 'number' && until > now ? until : undefined);

/**
 * Karta hesaptaki rozeti yazar (mor: Çift Eli'nde kazanılan rozetin bitiş anı; süren rozet morsa); kartta duran başka
 * değeri siler. Değişiklik yoksa aynı nesne döner.
 */
export function ciftOkeyCard<T extends { ciftOkey?: number; ciftOkeyMor?: number }>(until: unknown, card: T, now = Date.now(), mor?: unknown): T {
  const on = ciftOkeyOn(until, now);
  const purple = on ? ciftOkeyOn(mor, now) : undefined;
  if (card.ciftOkey === on && card.ciftOkeyMor === purple) return card;
  const { ciftOkey: _, ciftOkeyMor: __, ...rest } = card;
  return { ...rest, ...(on ? { ciftOkey: on } : {}), ...(purple ? { ciftOkeyMor: purple } : {}) } as T;
}
