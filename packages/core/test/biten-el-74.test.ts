import { describe, expect, it } from 'vitest';
import { Game, asKut, asSeri, viewFor } from '../src';
import { tiles } from './helpers';

/** El bitince online görünüm (§74 "Biten el" penceresi): sunucu değişikliği gerekmeden her şey gelir. */
function finished(mode: 'solo' | 'team' = 'solo') {
  const g = new Game({ mode, seed: 74 });
  const s = g.state;
  s.melds = [
    { ...asKut(tiles('r9 y9 b9 k9'))!, id: 1, owner: 2 },
    { ...asSeri(tiles('r3 r4 r5'))!, id: 2, owner: 2 },
    { ...asSeri(tiles('b7 b8 b9'))!, id: 3, owner: 1 },
  ];
  s.players.forEach((p, i) => {
    p.hand = i === 2 ? [] : tiles(['r1 y3 k5', 'k2 r13', '', 'r8 y11 b1 k3'][i]);
    p.discards = tiles(['k1 y13', 'b3', 'y1 b13 k8', 'r7'][i]);
  });
  s.finishTiles = tiles('J');
  (g as unknown as { finishRound(w: number | null, ft: string | null): unknown }).finishRound(2, 'okey');
  return g;
}

describe('§74 biten el: online el sonu görünümü', () => {
  it('el bitince her koltuğun eli, atılanları, sahipli perler ve bitiren taş görünür', () => {
    const g = finished();
    expect(g.state.phase).toBe('roundOver');
    for (const me of [0, 1, 3]) {
      const v = viewFor(g.state, me);
      v.players.forEach((p) => {
        const real = g.state.players[(p.seat + me) % 4];
        expect(p.hand.map((t) => t.id)).toEqual(real.hand.map((t) => t.id));
        expect(p.discards.map((t) => t.id)).toEqual(real.discards.map((t) => t.id));
      });
      // perler sahibine göre (görünüm koltuğuna döndürülmüş)
      v.melds.forEach((m, k) => expect((m.owner + me) % 4).toBe(g.state.melds[k].owner));
      expect(v.finishTiles.map((t) => t.joker)).toEqual([true]);
      expect(v.deck.length).toBe(g.state.deck.length);
      const r = v.history[v.history.length - 1];
      expect((r.winner! + me) % 4).toBe(2);
      expect(r.multiplier).toBe(2);
    }
  });
  it('el sürerken rakip eli gizli kalır (yalnız el sonunda açılır)', () => {
    const g = new Game({ mode: 'solo', seed: 74 });
    const v = viewFor(g.state, 0);
    const real = new Set(g.state.players[1].hand.map((t) => t.id));
    expect(v.players[1].hand).toHaveLength(real.size);
    expect(v.players[1].hand.some((t) => real.has(t.id))).toBe(false);
  });
});
