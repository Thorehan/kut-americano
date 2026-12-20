import { describe, expect, it } from 'vitest';
import { MAX_SERI_LAY, addPosition, asKut, asSeri, findMeldPlans, type Color, type Meld, type Tile } from '@kut/core';
import { blockedByFresh, meldDropIntent, splitLongRuns } from '../src/view/birakma';
import { redrawCanvas } from '../src/textures';

const COLOR: Record<string, Color> = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
let id = 0;
/** "r5 r6 J" → taşlar */
const t = (s: string): Tile[] => s.split(' ').map((x) => (x === 'J' ? { id: id++, color: null, value: 0, joker: true } : { id: id++, color: COLOR[x[0]], value: Number(x.slice(1)), joker: false }));
const yaz = (melds: Tile[][]) => melds.map((m) => m.map((x) => (x.joker ? 'J' : x.color![0] + x.value)).join(' '));

describe('birlikte bırakılan taşlar', () => {
  const o = { valid: true, mine: true, fits: 1, full: false, canAdd: true };
  it('kendi başına per olan taşlar kendi alanımda yeni per olur, işleme sorulmaz (okey-okey-4)', () => {
    expect(meldDropIntent(o)).toBe('per');
    expect(meldDropIntent({ ...o, canAdd: false })).toBe('per');
  });
  it('başkasının perinde sorulur; uymuyorsa ya da işleme kapalıysa nedeni söylenir', () => {
    expect(meldDropIntent({ ...o, mine: false })).toBe('sor');
    expect(meldDropIntent({ ...o, mine: false, fits: 0 })).toBe('isle');
    expect(meldDropIntent({ ...o, mine: false, canAdd: false })).toBe('isle');
  });
  it('per olmayan taşlar eskisi gibi: uyuyorsa işlenir, uymuyorsa kendi alanımda hazırlanır', () => {
    expect(meldDropIntent({ ...o, valid: false })).toBe('isle');
    expect(meldDropIntent({ ...o, valid: false, fits: 0 })).toBe('per');
    expect(meldDropIntent({ ...o, valid: false, fits: 0, full: true })).toBe('dolu');
  });
});

describe("bu sırada dizilen 5'li seri", () => {
  const seri = (s: string): Meld => ({ ...asSeri(t(s))!, id: 1, owner: 0 });
  it('altıncı taş o sırada engellenir, sonraki sırada engellenmez', () => {
    const m = seri('r4 r5 r6 r7 r8');
    expect(blockedByFresh(m, true, t('r9'))).toBe(true);
    expect(blockedByFresh(m, true, t('r3'))).toBe(true);
    expect(blockedByFresh(m, false, t('r9'))).toBe(false);
    expect(blockedByFresh(m, true, t('b9'))).toBe(false); // uymayan taş: yeni per hazırlığı
    expect(blockedByFresh(seri('r4 r5 r6 r7'), true, t('r8'))).toBe(false);
  });
});

describe("Öner: 5'li + elde kalan taş yerine 3 + 3", () => {
  it('5 + 1 ve 4 + 2 seçenekleri 3 + 3 olur, aynısı bir kez kalır', () => {
    const hand = t('r4 r5 r6 r7 r8 r9 b11 y2');
    const [a, b, c, d, e, f] = hand;
    const out = splitLongRuns([[[a, b, c], [d, e, f]], [[b, c, d, e, f]], [[c, d, e, f]]], hand);
    expect(out.map(yaz)).toEqual([['r4 r5 r6', 'r7 r8 r9']]);
  });
  it('elde yalnız bu altı taş varsa dokunmaz (bitmek için bir taş kalmalı)', () => {
    const hand = t('r4 r5 r6 r7 r8 r9');
    expect(splitLongRuns([[hand.slice(0, 5)]], hand).map(yaz)).toEqual([['r4 r5 r6 r7 r8']]);
  });
  it('rastgele ellerde: geçerli perler, aynı taş iki kez yok, uzatılabilir 5\'li seri kalmaz', () => {
    let seed = 7;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n | 0;
    const deck = [0, 1].flatMap(() => ['r', 'y', 'b', 'k'].flatMap((c) => Array.from({ length: 13 }, (_, i) => `${c}${i + 1}`))).concat(['J', 'J']);
    let split = 0;
    for (let n = 0; n < 1500; n++) {
      const pool = n % 2 ? deck.filter((x) => x === 'J' || 'rb'.includes(x[0])) : deck.slice();
      const hand = t(Array.from({ length: 6 + rnd(9) }, () => pool.splice(rnd(pool.length), 1)[0]).join(' '));
      const plans = (findMeldPlans(hand, hand.filter((x) => x.joker).length, 3) ?? []).map((p) => p.melds).filter((m) => m.length);
      const out = splitLongRuns(plans, hand);
      if (yaz(out.flat()).join('|') !== yaz(plans.flat()).join('|')) split++;
      for (const o of out) {
        const ids = o.flat().map((x) => x.id);
        expect(new Set(ids).size).toBe(ids.length);
        const left = hand.filter((x) => !ids.includes(x.id));
        for (const m of o) {
          expect(!!asKut(m) || (m.length <= MAX_SERI_LAY && !!asSeri(m))).toBe(true);
          const s = !asKut(m) && m.length === MAX_SERI_LAY ? asSeri(m) : null;
          if (s && left.length > 1) expect(left.some((x) => !x.joker && addPosition(s, x) !== null)).toBe(false);
        }
      }
    }
    expect(split).toBeGreaterThan(3);
  });
});

describe('görünüm değişince doku silinmez', () => {
  it('aynı boydaki doku temizlenip üstüne çizilir (açık ekrandaki nesneler bozulmaz)', () => {
    let drawn = 0;
    let refreshed = 0;
    const tex = { canvas: { width: 104, height: 144 }, getContext: () => ({}), refresh: () => void refreshed++ };
    expect(redrawCanvas(tex, 104, 144, () => void drawn++)).toBe(true);
    expect([drawn, refreshed]).toEqual([1, 1]);
  });
  it('doku yoksa ya da boyu farklıysa dokunmaz: yeniden kurulur', () => {
    const tex = { canvas: { width: 10, height: 10 }, getContext: () => ({}), refresh: () => undefined };
    expect(redrawCanvas(null, 104, 144, () => undefined)).toBe(false);
    expect(redrawCanvas(tex, 104, 144, () => undefined)).toBe(false);
  });
});
