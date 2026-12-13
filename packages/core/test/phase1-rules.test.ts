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
    expect(s.sideTaken).toMatchObject({ seat: next, tileId: thrown.id });
    const r = g.act(next, { type: 'discard', tileId: thrown.id });
    expect(r.ok).toBe(false);
    const other = s.players[next].hand.find((t) => t.id !== thrown.id && !g.isIslek(t) && !g.discardBlock(next, t))!;
    ok(g.act(next, { type: 'discard', tileId: other.id }));
    expect(s.sideTaken).toBeNull();
  });
});

describe('seri en fazla 5 taşla dizilir', () => {
  function opened(hand: string) {
    const g = new Game({ seed: 5, mode: 'solo' });
    const p = g.state.players[0];
    p.hand = tiles(hand);
    p.opened = true;
    p.openedThisTurn = false;
    g.state.melds = [];
    g.state.laidThisTurn = [];
    return g;
  }
  const ids = (g: Game, spec: string[]) =>
    spec.map((v) => g.state.players[0].hand.find((t) => `${t.color?.[0]}${t.value}` === v)!.id);

  it('1-2-3-4-5-6-7 tek seri olarak dizilemez; 5li + 3lü dizilir', () => {
    const g = opened('r1 r2 r3 r4 r5 r6 r7 r8 k12');
    const seven = [ids(g, ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'])];
    expect(g.act(0, { type: 'lay', melds: seven }).ok).toBe(false);
    ok(g.act(0, { type: 'lay', melds: [ids(g, ['r1', 'r2', 'r3', 'r4', 'r5']), ids(g, ['r6', 'r7', 'r8'])] }));
    expect(g.state.melds.map((m) => m.tiles.length)).toEqual([5, 3]);
  });

  it('dizildiği sırada 5li seriye işlenemez (o taş işlek de sayılmaz); sonraki sırada işlenir', () => {
    const g = opened('r1 r2 r3 r4 r5 r6 k12 b9');
    ok(g.act(0, { type: 'lay', melds: [ids(g, ['r1', 'r2', 'r3', 'r4', 'r5'])] }));
    const r6 = g.state.players[0].hand.find((t) => t.value === 6)!;
    const meld = g.state.melds[0];
    expect(g.act(0, { type: 'addToMeld', tileId: r6.id, meldId: meld.id }).ok).toBe(false);
    expect(g.isIslek(r6)).toBe(false);
    // sonraki sıra: işlenir
    g.state.laidThisTurn = [];
    expect(g.isIslek(r6)).toBe(true);
    ok(g.act(0, { type: 'addToMeld', tileId: r6.id, meldId: meld.id }));
    expect(g.state.melds[0].tiles).toHaveLength(6);
  });

  it('öneri ve botlar 5ten uzun seri önermez', async () => {
    const { findGreedyMelds } = await import('../src');
    const melds = findGreedyMelds(tiles('r1 r2 r3 r4 r5 r6 r7'));
    expect(Math.max(...melds.map((m) => m.length))).toBeLessThanOrEqual(5);
  });
});
