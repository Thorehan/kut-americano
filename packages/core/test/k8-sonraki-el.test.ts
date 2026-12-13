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
