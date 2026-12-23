import { expect, it } from 'vitest';
import { CONTRACTS, Game, MsgPart, Tile, customContract, matchContract } from '../src';
import { tiles } from './helpers';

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

it('"Bu taşlar kuralı açmıyor" uyarısı örneği taş parçalarıyla taşır; örneksiz elde yalnız yazı', () => {
  CONTRACTS.forEach((c, i) => {
    if (c.mode !== 'normal') return;
    const g = new Game({ seed: 5, fixedOrder: [i], bots: [false, false, false, false] });
    const s = g.state;
    s.phase = 'action';
    s.current = 0;
    s.players[0].hand = tiles('r1 r2 r3 r4 r5 r6 b1 b2 b3 b4 b5 b6 k9');
    // elin istediği sayıda altı taşlık seri: geçerli perler, ama hiçbir elin açılışı değil
    const ids = s.players[0].hand.map((t) => t.id);
    const r = g.act(0, { type: 'lay', melds: [ids.slice(0, 6), ids.slice(6, 12)].slice(0, c.reqs.length) });
    const error = `Bu taşlar kuralı açmıyor: ${c.name}. ${c.description} (fazlalık taş o sırada inemez)`;
    if (!c.descriptionParts) return expect(r).toEqual({ ok: false, error });
    expect(r).toEqual({
      ok: false,
      error,
      parts: [`Bu taşlar kuralı açmıyor: ${c.name}. ${c.descriptionParts[0]}`, ...c.descriptionParts.slice(1, -1), '). (fazlalık taş o sırada inemez)'],
    });
    expect(JSON.stringify((r as { parts: MsgPart[] }).parts.filter((p) => typeof p === 'string'))).not.toMatch(/kırmızı|sarı|mavi|siyah/i);
  });
});
