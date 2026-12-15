/** Tohumlanabilir (seed) rastgele sayı üreteci — aynı seed aynı dağıtımı verir (test ve tekrar için). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rastgele kaynak: [0, 1) sayı; `int` varsa tam sayı seçimi onunla yapılır. */
export interface Rand {
  (): number;
  int?: (n: number) => number;
}

/** 0 … n-1 arası yansız tam sayı (kriptografik kaynak; aralık dışı kalan çekiliş yeniden yapılır). */
export function secureInt(n: number): number {
  const limit = 2 ** 32 - (2 ** 32 % n);
  const b = new Uint32Array(1);
  do crypto.getRandomValues(b);
  while (b[0] >= limit);
  return b[0] % n;
}

/** Online oyunların kaynağı: kriptografik rastgelelik, tohumu yoktur. */
export const secureRand: Rand = Object.assign(() => secureInt(2 ** 32) / 2 ** 32, { int: secureInt });

export function shuffle<T>(arr: readonly T[], rand: Rand): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand.int ? rand.int(i + 1) : Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
