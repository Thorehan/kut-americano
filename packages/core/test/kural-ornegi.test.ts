import { expect, it } from 'vitest';
import { CONTRACTS, MsgPart, Tile, customContract, matchContract } from '../src';

const stones = (parts: MsgPart[]): Tile[] => parts.flatMap((p, id) => (typeof p !== 'string' && 'color' in p ? [{ id, color: p.color, value: p.value, joker: false }] : []));

it('örneği olan beş elde taş parçaları var, öbürlerinde alan yok', () => {
  expect(CONTRACTS.flatMap((c, i) => (c.descriptionParts ? [i] : []))).toEqual([0, 1, 3, 4, 10]);
  for (const c of CONTRACTS) expect('descriptionParts' in c).toBe(c.description.includes('(ör. '));
  const blue = (value: number) => ({ color: 'blue', value });
  expect(CONTRACTS[1].descriptionParts).toEqual(['Aynı renkten 3 ardışık taş aç (ör. ', blue(4), blue(5), blue(6), ').']);
});

it('taş dışı parçalar açıklamanın örnek dışı metni; örnek taşlar o elin kuralını karşılar', () => {
  const names = { red: 'kırmızı', yellow: 'sarı', blue: 'mavi', black: 'siyah' };
  for (const c of CONTRACTS) {
    const parts = c.descriptionParts;
    if (!parts) continue;
    const open = c.description.indexOf('(ör. ') + '(ör. '.length;
    expect(parts.filter((p) => typeof p === 'string')).toEqual([c.description.slice(0, open), ').']);
    expect(typeof parts[0] === 'string' && parts.at(-1) === ').').toBe(true);
    const ts = stones(parts);
    expect(ts).toHaveLength(parts.length - 2);
    expect(matchContract([ts], c.reqs)).not.toBeNull();
    // taşlar yazıdaki örnekle aynı: sayılar sırasıyla, yazıda geçen renkler
    const said = c.description.slice(open, -2);
    expect(said.match(/\d+/g)!.map(Number)).toEqual(ts.map((t) => t.value));
    const colors = said.match(/kırmızı|sarı|mavi|siyah/g);
    if (colors) expect([...new Set(ts.map((t) => names[t.color!]))]).toEqual(colors);
  }
});

it('özel elde alan yok', () => {
  expect(customContract({ reqs: [{ kind: 'kut', size: 3 }] })).not.toHaveProperty('descriptionParts');
});
