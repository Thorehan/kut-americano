import type { Color, Tile } from '@kut/core';

/**
 * Nasıl Oynanır → Eller → Örnekler: her kuralı açan örnek taşlar (kural adıyla eşlenir).
 * Kuralın birkaç örneği vardır; ilki açılışta görünür, öbürleri satırdaki yenile tuşuyla gelir.
 * Kısa yazım: renk harfi + sayı (k kırmızı, s sarı, m mavi, y siyah); her iç dizi bir per.
 * Hepsi çekirdeğin per ve kural denetiminden geçer (test/howToExamples.test.ts).
 */
const ORNEK: Record<string, string[][][]> = {
  "3'lü Küt": [
    [['k7', 's7', 'm7']],
    [['y4', 'k4', 'm4']],
    [['s12', 'm12', 'y12']],
  ],
  "3'lü Seri": [
    [['m4', 'm5', 'm6']],
    [['k11', 'k12', 'k13']],
    [['y1', 'y2', 'y3']],
  ],
  "3'lü Küt + 3'lü Seri": [
    [['k9', 's9', 'y9'], ['s2', 's3', 's4']],
    [['k3', 'm3', 'y3'], ['k7', 'k8', 'k9']],
    [['s13', 'm13', 'y13'], ['m2', 'm3', 'm4']],
  ],
  "4'lü Küt": [
    [['k9', 's9', 'm9', 'y9']],
    [['k2', 's2', 'm2', 'y2']],
    [['k12', 's12', 'm12', 'y12']],
  ],
  "4'lü Seri": [
    [['s8', 's9', 's10', 's11']],
    [['m1', 'm2', 'm3', 'm4']],
    [['k10', 'k11', 'k12', 'k13']],
  ],
  "4'lü Küt + 3'lü Seri": [
    [['k5', 's5', 'm5', 'y5'], ['k10', 'k11', 'k12']],
    [['k8', 's8', 'm8', 'y8'], ['y1', 'y2', 'y3']],
    [['k1', 's1', 'm1', 'y1'], ['m6', 'm7', 'm8']],
  ],
  "4'lü Seri + 3'lü Küt": [
    [['y1', 'y2', 'y3', 'y4'], ['k12', 's12', 'm12']],
    [['m5', 'm6', 'm7', 'm8'], ['k2', 'm2', 'y2']],
    [['s10', 's11', 's12', 's13'], ['s6', 'm6', 'y6']],
  ],
  "4'lü Küt + 4'lü Seri": [
    [['k3', 's3', 'm3', 'y3'], ['m9', 'm10', 'm11', 'm12']],
    [['k10', 's10', 'm10', 'y10'], ['k1', 'k2', 'k3', 'k4']],
    [['k7', 's7', 'm7', 'y7'], ['s4', 's5', 's6', 's7']],
  ],
  "İki 4'lü Küt": [
    [['k6', 's6', 'm6', 'y6'], ['k11', 's11', 'm11', 'y11']],
    [['k1', 's1', 'm1', 'y1'], ['k9', 's9', 'm9', 'y9']],
    [['k4', 's4', 'm4', 'y4'], ['k13', 's13', 'm13', 'y13']],
  ],
  "İki 4'lü Seri": [
    [['k2', 'k3', 'k4', 'k5'], ['y9', 'y10', 'y11', 'y12']],
    [['m6', 'm7', 'm8', 'm9'], ['s1', 's2', 's3', 's4']],
    [['s7', 's8', 's9', 's10'], ['k10', 'k11', 'k12', 'k13']],
  ],
  "5'li Seri": [
    [['k3', 'k4', 'k5', 'k6', 'k7']],
    [['m8', 'm9', 'm10', 'm11', 'm12']],
    [['y1', 'y2', 'y3', 'y4', 'y5']],
  ],
  "5'li Seri + 3'lü Küt": [
    [['m1', 'm2', 'm3', 'm4', 'm5'], ['s8', 'k8', 'y8']],
    [['k6', 'k7', 'k8', 'k9', 'k10'], ['s2', 'm2', 'y2']],
    [['y9', 'y10', 'y11', 'y12', 'y13'], ['k4', 's4', 'm4']],
  ],
  "5'li Seri + 4'lü Küt": [
    [['s6', 's7', 's8', 's9', 's10'], ['k13', 's13', 'm13', 'y13']],
    [['m2', 'm3', 'm4', 'm5', 'm6'], ['k9', 's9', 'm9', 'y9']],
    [['k8', 'k9', 'k10', 'k11', 'k12'], ['k3', 's3', 'm3', 'y3']],
  ],
  'Çift Eli': [
    [['k3', 'k3'], ['s8', 's8'], ['m11', 'm11'], ['y1', 'y1'], ['k13', 'k13']],
    [['m2', 'm2'], ['k6', 'k6'], ['y9', 'y9'], ['s12', 's12'], ['m13', 'm13']],
    [['y4', 'y4'], ['s5', 's5'], ['k7', 'k7'], ['m10', 'm10'], ['s1', 's1']],
  ],
  'Elden Bitme': [
    [['k1', 'k2', 'k3', 'k4'], ['m7', 's7', 'y7'], ['y10', 'y11', 'y12', 'y13'], ['k5', 's5', 'm5']],
    [['m2', 'm3', 'm4', 'm5'], ['k9', 's9', 'y9'], ['s10', 's11', 's12', 's13'], ['k1', 'm1', 'y1']],
    [['y6', 'y7', 'y8', 'y9'], ['k12', 'm12', 'y12'], ['k3', 'k4', 'k5', 'k6'], ['s8', 'm8', 'k8']],
  ],
};

const RENK: Record<string, Color> = { k: 'red', s: 'yellow', m: 'blue', y: 'black' };

/** Kuralın kaç örneği var. */
export const ornekSayisi = (name: string): number => ORNEK[name]?.length ?? 0;

/** Kuralın `no`. örneğinin perleri, sondan sonra başa döner (taş kimlikleri yalnız görsel içindir); tanımsız kural için boş. */
export function howToExample(name: string, no = 0): Tile[][] {
  let id = 0;
  const all = ORNEK[name] ?? [];
  return (all[no % all.length] ?? []).map((p) => p.map((x) => ({ id: ++id, color: RENK[x[0]], value: Number(x.slice(1)), joker: false })));
}
