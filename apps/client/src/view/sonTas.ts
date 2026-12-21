/**
 * Eli bitiren son taşın ortaya uçuşu. Bitiş anında cihaz çok iş yapar (olaylar, kayıt, yazılar); süreye bağlı
 * uçuş bu takılan karede yolun tamamını atlayıp taşı ışınlıyordu. Burada bir kare en çok `KARE_EN_COK` ilerletir:
 * takılma olsa da taş yolda görünür. Phaser'a bağlı değil.
 */
const KARE_EN_COK = 50;

/** Uçuş süresi (ms): yakından bırakılan taş kısa, ıstakadan çıkan uzun. Animasyon azsa çok kısa ve düz. */
export const sonTasMs = (uzaklik: number, az: boolean): number => (az ? 140 : 320 + 200 * Math.min(1, uzaklik / 500));

/** Bir kare sonra geçen süre (`delta`: karenin gerçek süresi). */
export const sonTasAdim = (gecen: number, delta: number, ms: number): number => Math.min(ms, gecen + Math.min(delta, KARE_EN_COK));

/** Yolun ne kadarı bitti (0–1): yumuşak kalkar, yumuşak iner. */
export const sonTasYol = (gecen: number, ms: number): number => (1 - Math.cos(Math.PI * Math.min(1, gecen / ms))) / 2;
