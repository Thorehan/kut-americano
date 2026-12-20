import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client, Room, ServerMsg, decideBotAction } from '../src';

/** K8 N18: el sonunda sunucu yeni elin kendiliğinden başlamasına kalan süreyi (nextLeft) gönderir. */

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  at = new Map<ServerMsg, number>();
  send(m: ServerMsg) {
    this.msgs.push(m);
    this.at.set(m, Date.now());
  }
  close() {}
  states() {
    return this.msgs.filter((m): m is Extract<ServerMsg, { t: 'state' }> => m.t === 'state');
  }
}

const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 25_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };
const holdEnd = (room: Room) => (room as unknown as { holdUntil: number }).holdUntil;

describe('K8 N18: sonraki el geri sayımı', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('el sonunda nextLeft gelir, zamanla azalır; bağlanıp dönmek süreyi baştan başlatmaz', () => {
    const room = new Room('SAYM', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.isMatch = true; // süre yalnız maçta kendiliğinden işler
    room.start();
    const s = room.game!.state;
    for (let i = 0; i < 40_000 && s.phase !== 'roundOver'; i++) {
      const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
      if (seat === 0 && Date.now() >= holdEnd(room)) room.handle(a, { t: 'act', action: decideBotAction(room.game!, 0) });
      else vi.advanceTimersByTime(100);
    }
    expect(s.phase).toBe('roundOver');
    expect(a.states().filter((m) => m.view.phase !== 'roundOver').every((m) => m.nextLeft === undefined)).toBe(true);
    const first = a.states().find((m) => m.view.phase === 'roundOver')!;
    expect(first.nextLeft).toBe(25_000);
    // yeniden bağlanan (ya da yeni durum alan) kalan süreyi görür
    vi.advanceTimersByTime(10_000);
    const a2 = new FakeClient();
    expect(room.rejoin(a2, (a.msgs.find((m) => m.t === 'joined') as Extract<ServerMsg, { t: 'joined' }>).token)).toBe(0);
    const again = a2.states().at(-1)!;
    expect(again.view.phase).toBe('roundOver');
    // süre baştan başlamaz: ilk bildirimden bu yana geçen kadar azalmış
    expect(again.nextLeft).toBe(25_000 - (Date.now() - a.at.get(first)!));
    expect(again.nextLeft).toBeLessThanOrEqual(15_000);
    // süre dolunca yeni el kendiliğinden başlar
    vi.advanceTimersByTime(15_100);
    expect(room.game!.state.phase).not.toBe('roundOver');
    expect(a2.states().at(-1)!.nextLeft).toBeUndefined();
    room.dispose();
  });
});

describe('sonraki el: herkes hazır verince 3-2-1', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** El bitene kadar oynatır. */
  function finishRound(room: Room, cs: FakeClient[]) {
    const s = room.game!.state;
    const n = s.history.length;
    for (let i = 0; i < 40_000 && s.history.length === n; i++) {
      const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
      const c = cs.find((x) => room.seatOf(x) === seat);
      if (c && Date.now() >= holdEnd(room)) room.handle(c, { t: 'act', action: decideBotAction(room.game!, seat) });
      vi.advanceTimersByTime(100);
    }
    expect(s.history.length).toBe(n + 1);
  }
  function setup(match = false) {
    const room = new Room('HAZR', 'solo', 'classic', T);
    const a = new FakeClient();
    const b = new FakeClient();
    room.join(a, 'Ali');
    room.join(b, 'Banu');
    room.isMatch = match;
    room.start();
    finishRound(room, [a, b]);
    expect(room.game!.state.phase).toBe('roundOver');
    return { room, a, b, s: room.game!.state };
  }
  const next = { t: 'act', action: { type: 'nextRound' } } as const;

  it('kurulan oda: tek kişi basınca başlamaz, süre de başlatmaz; herkes basınca 3 sn sonra başlar', () => {
    const { room, a, b, s } = setup();
    expect(b.states().at(-1)!.nextLeft).toBeUndefined();
    room.handle(a, next);
    expect(b.states().at(-1)!.nextReady).toEqual([false, false, false, true]);
    expect(b.states().at(-1)!.nextGo).toBe(false);
    vi.advanceTimersByTime(600_000);
    expect(s.phase).toBe('roundOver');
    room.handle(b, next);
    expect(a.states().at(-1)!.nextGo).toBe(true);
    expect(a.states().at(-1)!.nextLeft).toBe(3000);
    vi.advanceTimersByTime(2900);
    expect(s.phase).toBe('roundOver');
    vi.advanceTimersByTime(200);
    expect(s.phase).not.toBe('roundOver');
    expect(s.roundIndex).toBe(1);
    // hazırlar sonraki el sonuna taşınmaz
    finishRound(room, [a, b]);
    vi.advanceTimersByTime(60_000);
    expect(s.phase).toBe('roundOver');
    expect(a.states().at(-1)!.nextReady).toEqual([false, false, false, false]);
    room.dispose();
  });

  it('sayım sürerken vazgeçen durdurur', () => {
    const { room, a, b, s } = setup();
    room.handle(a, next);
    room.handle(b, next);
    vi.advanceTimersByTime(1500);
    room.handle(b, { t: 'ready', ready: false });
    expect(a.states().at(-1)!.nextGo).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(s.phase).toBe('roundOver');
    room.dispose();
  });

  it('bekleyen kişinin bağlantısı koparsa ya da çıkarsa kalanlar hazırsa başlar', () => {
    for (const how of ['disconnect', 'leave'] as const) {
      const { room, a, b, s } = setup();
      room.handle(a, next);
      if (how === 'leave') room.handle(b, { t: 'leave' });
      else room.disconnect(b);
      expect(a.states().at(-1)!.nextGo).toBe(true);
      vi.advanceTimersByTime(3100);
      expect(s.phase).not.toBe('roundOver');
      room.dispose();
    }
  });

  it('maç: tek kişi basınca başlamaz, 25 sn dolunca başlar; herkes basınca 3 sn', () => {
    const m = setup(true);
    m.room.handle(m.a, next);
    vi.advanceTimersByTime(20_000);
    expect(m.s.phase).toBe('roundOver');
    vi.advanceTimersByTime(5_100);
    expect(m.s.phase).not.toBe('roundOver');
    m.room.dispose();
    const k = setup(true);
    k.room.handle(k.a, next);
    k.room.handle(k.b, next);
    vi.advanceTimersByTime(3100);
    expect(k.s.phase).not.toBe('roundOver');
    k.room.dispose();
  });

  it('aynı odada ikinci oyun: önceki oyunun süresi taşınmaz (2 elli oyunda el sonu anında geçiyordu)', () => {
    const room = new Room('IKEL', 'solo', 'classic', T);
    const a = new FakeClient();
    const b = new FakeClient();
    room.join(a, 'Ali');
    room.join(b, 'Banu');
    room.rules = [0, 1];
    room.isMatch = true;
    for (let game = 0; game < 2; game++) {
      room.start();
      finishRound(room, [a, b]);
      const left = a.states().at(-1)!.nextLeft!;
      expect(left).toBeGreaterThan(24_000);
      vi.advanceTimersByTime(15_000);
      expect(room.game!.state.phase).toBe('roundOver');
      vi.advanceTimersByTime(11_000);
      finishRound(room, [a, b]);
      expect(room.game!.state.phase).toBe('gameOver');
    }
    room.dispose();
  });

  it('masada tek insan: basınca hemen geçer', () => {
    const room = new Room('TEKK', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    finishRound(room, [a]);
    room.handle(a, next);
    expect(room.game!.state.phase).not.toBe('roundOver');
    room.dispose();
  });
});
