import { describe, expect, it } from 'vitest';
import { CONTRACTS, CUSTOM_BASE, contractAt, type Color, type Contract, type CustomContract, type Tile } from '@kut/core';
import { ciftHand, groupOk, splitStage } from '../src/view/layRules';

const COLOR: Record<string, Color> = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
let id = 0;
/** "r5 r5 J" → taşlar */
const t = (s: string): Tile[] => s.split(' ').map((x) => (x === 'J' ? { id: id++, color: null, value: 0, joker: true } : { id: id++, color: COLOR[x[0]], value: Number(x.slice(1)), joker: false }));
const ozel = (reqs: CustomContract['reqs']): Contract => contractAt(CUSTOM_BASE, [{ reqs }])!;

const karma = ozel([{ kind: 'cift', size: 2 }, { kind: 'cift', size: 2 }, { kind: 'kut', size: 3 }]);
const uzun = ozel([{ kind: 'seri', size: 7 }, { kind: 'kut', size: 3 }]);
const ciftEli = CONTRACTS.find((c) => c.mode === 'ciftEli')!;

describe('§82 Faz 3: masada hazırlama kuralları', () => {
  it('çift dizilen eller: Çift Eli ve çift isteyen özel el', () => {
    expect([ciftEli, karma, uzun, CONTRACTS[0]].map(ciftHand)).toEqual([true, true, false, false]);
  });

  it('çift: karma elde açmadan önce de sonra da geçerli; hazır ellerde geçersiz', () => {
    for (const opened of [false, true]) {
      expect(groupOk(t('r5 r5'), karma, opened)).toBe(true);
      expect(groupOk(t('r5 J'), karma, opened)).toBe(true);
      expect(groupOk(t('r5 b5'), karma, opened)).toBe(false);
      expect(groupOk(t('r5 r5'), CONTRACTS[0], opened)).toBe(false);
      expect(groupOk(t('r5 r5'), uzun, opened)).toBe(false);
    }
  });

  it('Çift Eli aynen: açılışta yalnız çift, sonra per de', () => {
    expect(groupOk(t('r5 b5 k5'), ciftEli, false)).toBe(false);
    expect(groupOk(t('r5 b5 k5'), ciftEli, true)).toBe(true);
    expect(groupOk(t('r5 r5'), ciftEli, false)).toBe(true);
  });

  it("7'li seri yalnız kuralın istediği açılışta geçerli; sonrasında en çok 5", () => {
    const yedi = t('b1 b2 b3 b4 b5 b6 b7');
    expect(groupOk(yedi, uzun, false)).toBe(true);
    expect(groupOk(yedi, uzun, true)).toBe(false);
    expect(groupOk(yedi.slice(0, 6), uzun, false)).toBe(false);
    expect(groupOk(yedi, CONTRACTS[10], false)).toBe(false);
  });

  it('topluca bırakılan açılış kurala göre bölünür', () => {
    expect(splitStage(t('r5 r5 b9 b9 r7 y7 k7'), karma, false)?.map((g) => g.length)).toEqual([2, 2, 3]);
    expect(splitStage(t('b1 b2 b3 b4 b5 b6 b7 r9 y9 k9'), uzun, false)?.map((g) => g.length)).toEqual([7, 3]);
  });

  it('açtıktan sonra iki çift ayrı ayrı iner; hazır elde iki çift bölünmez', () => {
    expect(splitStage(t('r5 r5 b9 b9'), karma, true)?.map((g) => g.length)).toEqual([2, 2]);
    expect(splitStage(t('r5 r5 b9 b9'), CONTRACTS[0], true)).toBeNull();
    expect(splitStage(t('r5 r5 b9 b9'), ciftEli, false)?.map((g) => g.length)).toEqual([2, 2]);
  });
});
