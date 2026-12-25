import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CUSTOM_BASE, type Client, type GameOverResult, Room, type RoomSnapshot, type ServerMsg, memoryAccounts, newAccountCredentials, onlineGameDone, passGamePoints, routeAccountApi } from '../src';

/** Oyun sonunda "Küt Pass +n": odanın bildirdiği sayı hesaba yazılanla aynı olmalı. */

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  state() {
    return this.msgs.filter((m) => m.t === 'state').at(-1) as Extract<ServerMsg, { t: 'state' }>;
  }
}
const T = { scale: 0.001, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };
const OCAK = Date.UTC(2027, 0, 13, 9);
const MART = Date.UTC(2027, 2, 13, 9); // Pass olmayan ay
type Inner = { broadcast(e: unknown[]): void; payOut(): void };
const kapat: Room[] = [];

beforeEach(() => void vi.useFakeTimers({ now: OCAK }));
afterEach(() => {
  for (const r of kapat.splice(0)) r.dispose();
  vi.useRealTimers();
});

/** 0 ve 1: doğrulanmış hesap · 2: hesapsız oyuncu · 3: bot. */
function setup(ids = [newAccountCredentials().id, newAccountCredentials().id]) {
  const room = new Room('PUAN', 'solo', 'classic', T);
  kapat.push(room);
  const c = [0, 1, 2].map(() => new FakeClient());
  c.forEach((x, i) => room.join(x, `Oyuncu ${i}`));
  ids.forEach((id, i) => room.markAccount(c[i], { id }));
  const calls: GameOverResult[][] = [];
  room.onGameOver = (rs) => calls.push(rs);
  room.start();
  return { room, c, ids, calls };
}
/** 0. koltuk 1. sırada ve bir eli okeyle bitirmiş; oda önce yayınlar, sonra sayar (hamle yolundaki sıra). */
function endGame(room: Room) {
  const s = room.game!.state;
  const z = [0, 0, 0, 0];
  s.history = (['okey', 'normal', 'normal'] as const).map((finishType, roundIndex) => ({ roundIndex, contractName: 'x', winner: roundIndex, finishType, multiplier: 1, penalties: z, extras: z, deltas: z }));
  s.players.forEach((p, i) => (p.score = i * 10));
  s.phase = 'gameOver';
  (room as unknown as Inner).broadcast([]);
  (room as unknown as Inner).payOut();
}

describe('oyun sonunda Küt Pass puanı', () => {
  it('sayı hesaba yazılanla aynıdır ve yalnız o koltuğa gider', async () => {
    const acc = memoryAccounts();
    const ac = async () => (await routeAccountApi('POST', '/v1/account', null, null, (x) => acc.store(x)))!.body as { id: string };
    const ids = [(await ac()).id, (await ac()).id];
    const { room, c, calls } = setup(ids);
    expect(c[0].state()).not.toHaveProperty('passPts');
    endGame(room);
    for (const [i, id] of ids.entries()) {
      const { id: _, ...game } = calls[0].find((r) => r.id === id)!;
      await onlineGameDone(acc.store(id), id, { peer: async () => null } as never, Date.now(), game);
      const yazilan = (await acc.store(id).load())!.pass!.pts;
      expect(yazilan).toBeGreaterThan(0);
      expect(c[i].state().passPts).toBe(yazilan);
    }
    expect(c[0].state().passPts).toBe(passGamePoints({ hands: 3, place: 1, okeys: 1 }));
    expect(c[0].state().passPts).not.toBe(c[1].state().passPts);
    expect(c[2].state()).not.toHaveProperty('passPts');
  });

  it('Pass olmayan ayda ve özel elli oyunda alan yok', () => {
    vi.setSystemTime(MART);
    const a = setup();
    endGame(a.room);
    expect(a.c[0].state()).not.toHaveProperty('passPts');
    vi.setSystemTime(OCAK);
    const b = setup();
    b.room.game!.state.contractOrder = [CUSTOM_BASE, ...b.room.game!.state.contractOrder.slice(1)];
    endGame(b.room);
    expect(b.c[0].state()).not.toHaveProperty('passPts');
    expect(b.calls).toEqual([]);
  });

  it('aynı hesap iki koltuktaysa bir kez', () => {
    const id = newAccountCredentials().id;
    const { room, c, calls } = setup([id, id]);
    endGame(room);
    expect(c.map((x) => x.state().passPts)).toEqual([passGamePoints(calls[0][0]), undefined, undefined]);
    expect(calls[0]).toHaveLength(1);
  });

  it('yeniden bağlanan aynı sayıyı görür: ay değişse de, oda kayıttan dönse de; yeni oyunda sıfırlanır', () => {
    const { room, c } = setup();
    const token = (c[0].msgs.find((m) => m.t === 'joined') as { token: string }).token;
    endGame(room);
    const n = c[0].state().passPts;
    expect(n).toBeGreaterThan(0);
    room.disconnect(c[0]);
    vi.setSystemTime(MART);
    const a = new FakeClient();
    room.rejoin(a, token);
    expect(a.state().passPts).toBe(n);
    const back = Room.restore(JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot, T)!;
    kapat.push(back);
    const b = new FakeClient();
    back.rejoin(b, token);
    expect(b.state().passPts).toBe(n);
    room.start();
    expect(a.state()).not.toHaveProperty('passPts');
    endGame(room);
    expect(a.state()).not.toHaveProperty('passPts');
  });

  it('bu alanı bilmeyen eski oda kaydı açılır, alan gelmez', () => {
    const { room, c } = setup();
    const token = (c[0].msgs.find((m) => m.t === 'joined') as { token: string }).token;
    endGame(room);
    const snap = JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot;
    delete snap.passPts;
    const back = Room.restore(snap, T)!;
    kapat.push(back);
    const a = new FakeClient();
    back.rejoin(a, token);
    expect(a.state().view.phase).toBe('gameOver');
    expect(a.state()).not.toHaveProperty('passPts');
  });
});
