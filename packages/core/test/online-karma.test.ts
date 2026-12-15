import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Client, Game, type GameState, Room, type RuleOrder, type ServerMsg, createTileSet, secureInt, secureRand, shuffle, viewFor } from '../src';

/** Online karma kriptografik rastgelelik kullanır; yerel oyunun tohumlu dağıtımı aynı kalır. */

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
}

const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };

function online(order: RuleOrder = 'classic') {
  const room = new Room('KALI', 'solo', order, T);
  const c = new FakeClient();
  room.join(c, 'Ali');
  room.start();
  return { room, c };
}
const ids = (ts: { id: number }[]) => ts.map((t) => t.id);
const hands = (s: GameState) => s.players.map((p) => ids(p.hand));
const sorted = (n: number[]) => n.slice().sort((a, b) => a - b);
/** Eldeki ve destedeki bütün taşlar tam bir takım mı (okeyler dahil). */
function full(s: GameState) {
  const all = [...s.players.flatMap((p) => p.hand), ...s.deck];
  const set = createTileSet(s.jokerCount);
  expect(all).toHaveLength(set.length);
  expect(sorted(ids(all))).toEqual(sorted(ids(set)));
  expect(all.filter((t) => t.joker)).toHaveLength(s.jokerCount);
}

describe('online karma', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('kaydın `seed` değeri dağıtımı vermez; Math.random hiç kullanılmaz', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const rooms = Array.from({ length: 5 }, () => online('random').room.game!.state);
    expect(spy).not.toHaveBeenCalled();
    expect(new Set(rooms.map((s) => JSON.stringify(hands(s)))).size).toBe(5);
    expect(new Set(rooms.map((s) => s.contractOrder.join())).size).toBeGreaterThan(1);
    for (const s of rooms) {
      full(s);
      expect(hands(new Game({ seed: s.seed, ruleOrder: 'random' }).state)).not.toEqual(hands(s));
      expect(new Game({ seed: s.seed, ruleOrder: 'random' }).state.contractOrder).not.toEqual(s.contractOrder);
    }
    // verilen tohum online'da yok sayılır
    const a = new Game({ secure: true, seed: 5 }).state;
    const b = new Game({ secure: true, seed: 5 }).state;
    expect(hands(a)).not.toEqual(hands(b));
    expect(hands(a)).not.toEqual(hands(new Game({ seed: 5 }).state));
  });

  it('eski ve yeni kayıttan geri yükleme: el sürer, sonraki eller ve yeniden oyun güvenli kaynaktan dağıtılır', () => {
    const { room } = online();
    const snap = JSON.parse(JSON.stringify(room.snapshot()));
    room.dispose();
    snap.game = JSON.parse(JSON.stringify(new Game({ seed: 12, bots: [false, true, true, true] }).state)); // eski sürümün kaydı
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const next = () => {
      const back = Room.restore(JSON.parse(JSON.stringify(snap)), T)!;
      const g = back.game!;
      expect(hands(g.state)).toEqual(hands(snap.game));
      const round = g.state.roundIndex;
      g.state.phase = 'roundOver';
      expect(g.act(0, { type: 'nextRound' }).ok).toBe(true);
      expect(g.state.roundIndex).toBe(round + 1);
      full(g.state);
      const second = JSON.stringify(hands(g.state));
      // yeniden oyun (aynı oda)
      g.state.phase = 'gameOver';
      back.start();
      expect(back.game).not.toBe(g);
      full(back.game!.state);
      const again = JSON.stringify(hands(back.game!.state));
      back.dispose();
      return [second, again];
    };
    expect(new Set([...next(), ...next()]).size).toBe(4);
    expect(spy).not.toHaveBeenCalled();
  });

  it('gerçek `seed` hiçbir iletide, izleyicide ve özette yok', () => {
    const { room, c } = online();
    const seed = (room.game!.state.seed = 1_987_654_321);
    const w = new FakeClient();
    room.spectate(w);
    vi.advanceTimersByTime(5000);
    for (const m of [...c.msgs, ...w.msgs]) expect(JSON.stringify(m)).not.toContain(String(seed));
    expect(w.msgs.some((m) => m.t === 'spectate')).toBe(true);
    expect(JSON.stringify(room.summary())).not.toContain(String(seed));
    expect([viewFor(room.game!.state, 0).seed, viewFor(room.game!.state, 0, true).seed]).toEqual([0, 0]);
    room.dispose();
  });
});

describe('rastgele kaynak', () => {
  it('secureInt: aralık dışı çekiliş yenilenir (yansız), dağılım dengeli', () => {
    const draws = [2 ** 32 - 1, 7];
    const spy = vi.spyOn(crypto, 'getRandomValues').mockImplementation((a) => {
      (a as unknown as Uint32Array)[0] = draws.shift()!;
      return a;
    });
    expect(secureInt(5)).toBe(2); // 2^32-1 atılır, 7 % 5
    expect(draws).toEqual([]);
    spy.mockRestore();
    const n = 13;
    const count = Array(n).fill(0) as number[];
    for (let i = 0; i < 26_000; i++) count[secureInt(n)]++;
    for (const c of count) expect(Math.abs(c - 2000)).toBeLessThan(350); // ~8 sapma
    for (let i = 0; i < 1000; i++) {
      const x = secureRand();
      expect(x >= 0 && x < 1).toBe(true);
    }
  });

  it('karma taş kaybetmez, her taş her yere gidebilir', () => {
    const set = createTileSet();
    const first = new Set<number>();
    for (let i = 0; i < 3000; i++) {
      const d = shuffle(set, secureRand);
      first.add(d[0].id);
      if (i < 50) expect(sorted(ids(d))).toEqual(sorted(ids(set)));
    }
    expect(first.size).toBe(set.length);
  });

  it('yerel tohumlu dağıtım değişmedi', () => {
    const g = new Game({ seed: 9, ruleOrder: 'random' }).state;
    expect(ids(g.players[0].hand).join()).toBe('77,91,18,82,6,5,23,12,59,99,79,60,85,96,68');
    expect(ids(g.deck.slice(-5))).toEqual([100, 31, 71, 57, 46]);
    expect(g.contractOrder).toEqual([2, 12, 1, 11, 9, 8, 2, 13, 1, 9, 10, 7, 4, 14, 4]);
    expect(g.seed).toBe(9);
  });
});
