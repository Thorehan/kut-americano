/**
 * Mağazada alım anının ("Senin oldu") zaman planı (ms). Çizim ui/alimAni.ts'te; burada yalnız sıra ve süre var.
 * Süre fiyata bağlı değildir. Sıra: jetonlar → parçalar gelir → bir kez ışık çizgisi → damga → okuma payı → kapanış.
 */
export interface AlimPlan {
  /** KP jetonları balondan ayrılır; parayla alımda ve az animasyonda null. */
  jeton: number | null;
  /** Yeni parçaların sırayla geliş anı; her geliş `gelisMs` sürer. */
  gelis: number[];
  gelisMs: number;
  isik: number;
  isikMs: number;
  damga: number;
  damgaMs: number;
  /** An kendiliğinden kapanır. */
  bitis: number;
}

const GELIS_MS = 450;
const GELIS_ARA = 130;
const ISIK_MS = 350;
const DAMGA_MS = 150;
const OKUMA_MS = 850;
/** Az animasyonda hareket yok: her şey yerinde durur, bu kadar görünür. */
const DURGUN_MS = 1600;
/** An açılırken gelen dokunuş (çift dokunuşun ikincisi) anı geçmez. */
export const DOKUNUS_PAYI = 200;

export function alimPlan(o: { yeni: number; jetonlu: boolean; az: boolean }): AlimPlan {
  const n = Math.max(1, o.yeni);
  if (o.az) return { jeton: null, gelis: Array(n).fill(0), gelisMs: 0, isik: 0, isikMs: 0, damga: 0, damgaMs: 0, bitis: DURGUN_MS };
  const ilk = o.jetonlu ? 300 : 100;
  const gelis = Array.from({ length: n }, (_, i) => ilk + i * GELIS_ARA);
  const isik = gelis[n - 1] + GELIS_MS;
  const damga = isik + ISIK_MS;
  return { jeton: o.jetonlu ? 0 : null, gelis, gelisMs: GELIS_MS, isik, isikMs: ISIK_MS, damga, damgaMs: DAMGA_MS, bitis: damga + DAMGA_MS + OKUMA_MS };
}

/** `t` anında, `bas`ta başlayıp `sure` süren adımın ilerlemesi (0-1). Süresiz adım hemen tamamdır. */
export function ilerleme(t: number, bas: number, sure: number): number {
  if (sure <= 0) return t >= bas ? 1 : 0;
  return Math.min(1, Math.max(0, (t - bas) / sure));
}

/** 0-1 ilerlemenin a-b dilimi, yine 0-1. */
export const dilim = (v: number, a: number, b: number): number => ilerleme(v, a, b - a);
