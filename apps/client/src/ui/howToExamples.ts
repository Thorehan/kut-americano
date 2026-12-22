import type { Color, Tile } from '@kut/core';

/**
 * Nasıl Oynanır → Eller → Örnekler: her kuralı açan örnek taşlar (kural adıyla eşlenir).
 * Kısa yazım: renk harfi + sayı (k kırmızı, s sarı, m mavi, y siyah); her iç dizi bir per.
 * Hepsi çekirdeğin per ve kural denetiminden geçer (test/howToExamples.test.ts).
 */
const ORNEK: Record<string, string[][]> = {
  "3'lü Küt": [['k7', 's7', 'm7']],
  "3'lü Seri": [['m4', 'm5', 'm6']],
  "3'lü Küt + 3'lü Seri": [['k9', 's9', 'y9'], ['s2', 's3', 's4']],
  "4'lü Küt": [['k9', 's9', 'm9', 'y9']],
  "4'lü Seri": [['s8', 's9', 's10', 's11']],
  "4'lü Küt + 3'lü Seri": [['k5', 's5', 'm5', 'y5'], ['k10', 'k11', 'k12']],
  "4'lü Seri + 3'lü Küt": [['y1', 'y2', 'y3', 'y4'], ['k12', 's12', 'm12']],
  "4'lü Küt + 4'lü Seri": [['k3', 's3', 'm3', 'y3'], ['m9', 'm10', 'm11', 'm12']],
  "İki 4'lü Küt": [['k6', 's6', 'm6', 'y6'], ['k11', 's11', 'm11', 'y11']],
  "İki 4'lü Seri": [['k2', 'k3', 'k4', 'k5'], ['y9', 'y10', 'y11', 'y12']],
  "5'li Seri": [['k3', 'k4', 'k5', 'k6', 'k7']],
  "5'li Seri + 3'lü Küt": [['m1', 'm2', 'm3', 'm4', 'm5'], ['s8', 'k8', 'y8']],
  "5'li Seri + 4'lü Küt": [['s6', 's7', 's8', 's9', 's10'], ['k13', 's13', 'm13', 'y13']],
  'Çift Eli': [['k3', 'k3'], ['s8', 's8'], ['m11', 'm11'], ['y1', 'y1'], ['k13', 'k13']],
  'Elden Bitme': [['k1', 'k2', 'k3', 'k4'], ['m7', 's7', 'y7'], ['y10', 'y11', 'y12', 'y13'], ['k5', 's5', 'm5']],
};

const RENK: Record<string, Color> = { k: 'red', s: 'yellow', m: 'blue', y: 'black' };
const AD: Record<Color, string> = { red: 'kırmızı', yellow: 'sarı', blue: 'mavi', black: 'siyah' };

/** Kuralın örnek perleri (taş kimlikleri yalnız görsel içindir); tanımsız kural için boş. */
export function howToExample(name: string): Tile[][] {
  let id = 0;
  return (ORNEK[name] ?? []).map((p) => p.map((x) => ({ id: ++id, color: RENK[x[0]], value: Number(x.slice(1)), joker: false })));
}

/** Renk körü için kısa yazı: "kırmızı, sarı, mavi 7 · sarı 2–4 · 2× kırmızı 3". */
export function howToExampleText(pers: readonly (readonly Tile[])[]): string {
  return pers
    .map((p) => {
      const [a] = p;
      if (p.length === 2 && p[1].color === a.color && p[1].value === a.value) return `2× ${AD[a.color!]} ${a.value}`;
      if (p.every((t) => t.value === a.value)) return `${p.map((t) => AD[t.color!]).join(', ')} ${a.value}`;
      return `${AD[a.color!]} ${a.value}–${p[p.length - 1].value}`;
    })
    .join(' · ');
}
