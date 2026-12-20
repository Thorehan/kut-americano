/**
 * Online oyunu durdurma (20 Aralık 2026 kararları). Sayılar ve süreler yalnız burada; kuralı Room uygular.
 * Oyuncular oylamayla, en çok PAUSE_MAX_MS; tester ve yapımcı tek başına, kendisi başlatana kadar durdurur.
 */

/** Takımın bir oyundaki istek hakkı; kabul edilmeyen istek de hakkı kullanır. Oylama yalnız takımlı oyunda var. */
export const PAUSE_TEAM_MAX = 2;
/** Bir elde masa oylamayla en çok bu kadar kez durur (tester/yapımcı duruşları ve kabul edilmeyen istek sayılmaz). */
export const PAUSE_ROUND_MAX = 1;
/** Oylamayla duran oyunun en uzun süresi (sondaki 3-2-1 dahil). */
export const PAUSE_MAX_MS = 5 * 60_000;
/** Durdurma isteğinin oylama süresi; dolarsa istek reddedilmiş sayılır. */
export const PAUSE_VOTE_MS = 20_000;
/** Tester/yapımcının durdurduğu masada bağlı tester/yapımcı kalmazsa beklenen süre; sonra 3-2-1 ile başlar. */
export const PAUSE_STAFF_GONE_MS = 2 * 60_000;
/** Tester/yapımcı durdurmasının üst sınırı (ms); null = sınırsız. */
export const PAUSE_STAFF_MAX_MS: number | null = null;
/** Duran odanın kaydı bu aralıkla yenilenir (eski kayıt geçersiz sayılmasın). */
export const PAUSE_REFRESH_MS = 60 * 60_000;

/** Gereken onay: biri hariç bağlı bütün insanlar, en az iki (4'te 3, 3'te 2, 2'de 2); tek insan kendi kararıyla. */
export const pauseNeed = (humans: number): number => (humans <= 1 ? 1 : Math.max(2, humans - 1));

/**
 * ask: durdurma iste (isteyen onay vermiş sayılır) · yes / no: oy · ready / unready: erken başlamaya hazır / vazgeç ·
 * stop / go: yalnız tester ve yapımcı (durdur / 3-2-1 ile başlat; sayım sürerken stop sayımı iptal eder).
 */
export type PauseOp = 'ask' | 'yes' | 'no' | 'ready' | 'unready' | 'stop' | 'go';

/** Duran oyun (koltuklar alıcının görünüm sırasıyla; süreler kalan ms). */
export interface PauseInfo {
  /** Durduran ya da isteyen koltuk. */
  by: number;
  /** Tester/yapımcı durdurdu: onlar başlatana kadar sürer, oyuncuların hazırı beklenmez. */
  staff: boolean;
  /** Kendiliğinden başlamaya kalan süre; yoksa süresiz. */
  left?: number;
  /** 3-2-1 sayılıyor: oyunun süreceği ana kalan süre. */
  go?: number;
  /** Erken başlamaya hazır diyenler. */
  ready: boolean[];
  /** Donan sıra süresi: oyun sürünce sıradaki oyuncunun kalan süresi. */
  turn?: number;
}

/** Süren durdurma oylaması (koltuklar alıcının görünüm sırasıyla). */
export interface PauseVoteInfo {
  by: number;
  left: number;
  yes: boolean[];
  no: boolean[];
  /** Gereken onay sayısı (bağlı insan sayısı değişince değişir). */
  need: number;
}

/**
 * Oyuncu neden durdurma isteyemez. tekli: takımlı oyun değil · durdu: oyun zaten durmuş · oylama: süren oylama var ·
 * hak: takımın bu oyundaki hakkı bitti · el: bu elde bir kez duruldu. Birden çoğu geçerliyse bu sırada ilki.
 */
export type PauseWhy = 'tekli' | 'durdu' | 'oylama' | 'hak' | 'el';

/** Bu oyuncunun hakları. */
export interface PauseCan {
  /** Tester ya da yapımcı: tek başına durdurabilir ve başlatabilir. */
  stop: boolean;
  /** Şu an durdurma isteyebilir. */
  ask: boolean;
  /** `ask` false ise nedeni. */
  why?: PauseWhy;
  /** Takımının bu oyunda kalan istek hakkı (süren kendi isteği düşülmüş); tekli oyunda 0. */
  team: number;
  /** Bu elde oylamayla duruldu: yeni el başlayana kadar kimse isteyemez. */
  round: boolean;
}

/** Duran odanın kayıttaki hali (zamanlar mutlak ms). turnAt / nextAt: durma anında kurulu olan bitiş anları. */
export interface PauseSnapshot {
  by: number;
  staff: boolean;
  at: number;
  from: number;
  goneAt: number;
  ready: number[];
  turnAt: number;
  nextAt: number;
}
