import { describe, expect, it } from 'vitest';
import { Game, Meld, asSeri } from '../src';
import { tiles } from './helpers';

function ok(r: ReturnType<Game['act']>) {
  if (!r.ok) throw new Error(r.error);
  return r;
}

function seri(id: number, owner: number, spec: string): Meld {
  const sh = asSeri(tiles(spec));
  if (!sh) throw new Error('geçersiz per: ' + spec);
  return { ...sh, id, owner };
}

describe('başkasının işlediği okey (A1)', () => {
  function setup(hand: string, melds: Meld[]) {
    const g = new Game({ seed: 21, mode: 'solo' });
    const p = g.state.players[0];
    p.hand = tiles(hand);
    p.opened = true;
    p.openedThisTurn = false;
    g.state.melds = melds;
    return g;
  }

  it('rakibin perine benim işlediğim okey işaretlenir; alınınca perin sahibine ceza yazılmaz', () => {
    const m = seri(950, 1, 'r1 r2 r3');
    const g = setup('J r4 b9 k11', [m]);
    const [joker, r4] = g.state.players[0].hand;
    ok(g.act(0, { type: 'addToMeld', tileId: joker.id, meldId: m.id }));
    expect(g.state.melds[0].foreignJokers).toEqual([joker.id]);
    ok(g.act(0, { type: 'swapJoker', tileId: r4.id, meldId: m.id }));
    expect(g.state.extraPenalties).toEqual([0, 0, 0, 0]);
    expect(g.state.melds[0].foreignJokers).toEqual([]);
    expect(g.state.players[0].hand.some((t) => t.joker)).toBe(true);
  });

  it('perin sahibinin kendi koyduğu okey alınırsa ceza yine yazılır', () => {
    const m = seri(951, 1, 'r1 J r3');
    const g = setup('r2 b9 k11', [m]);
    ok(g.act(0, { type: 'swapJoker', tileId: g.state.players[0].hand[0].id, meldId: m.id }));
    expect(g.state.extraPenalties).toEqual([0, 50, 0, 0]);
  });

  it('kendi perime işlediğim okey işaretlenmez', () => {
    const m = seri(952, 0, 'b4 b5 b6');
    const g = setup('J r9 k11', [m]);
    ok(g.act(0, { type: 'addToMeld', tileId: g.state.players[0].hand[0].id, meldId: m.id }));
    expect(g.state.melds[0].foreignJokers ?? []).toEqual([]);
  });
});

describe('yandan alınan taş (A2)', () => {
  it('yandan aldığın taşı aynı tur geri atamazsın; başka taş atılabilir', () => {
    const g = new Game({ seed: 7, mode: 'solo' });
    const s = g.state;
    const starter = s.current;
    expect(s.phase).toBe('action');
    const thrown = s.players[starter].hand[0];
    ok(g.act(starter, { type: 'discard', tileId: thrown.id }));
    const next = (starter + 1) % 4;
    expect(s.current).toBe(next);
    ok(g.act(next, { type: 'takeDiscard' }));
    expect(s.sideTaken).toEqual({ seat: next, tileId: thrown.id });
    const r = g.act(next, { type: 'discard', tileId: thrown.id });
    expect(r.ok).toBe(false);
    const other = s.players[next].hand.find((t) => t.id !== thrown.id && !g.isIslek(t))!;
    ok(g.act(next, { type: 'discard', tileId: other.id }));
    expect(s.sideTaken).toBeNull();
  });
});
