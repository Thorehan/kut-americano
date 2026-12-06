import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client, Room, ServerMsg } from '../src';

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
}

// gerçek süreler (ölçek 1): insan 45 sn, bot hamlesi ~1 sn
const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000 };

describe('süre aşımı: turun kalanı hemen oynanır (§29 karar 4)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** İnsan (koltuk 0) sıra kendisindeyken; hiçbir hamle yapmaz. */
  function untilMyTurn(room: Room) {
    const s = room.game!.state;
    for (let i = 0; i < 2000 && !(s.current === 0 && (s.phase === 'draw' || s.phase === 'action')); i++) vi.advanceTimersByTime(100);
    expect(s.current).toBe(0);
  }

  it('süre bir kez dolunca tek tetiklemede tur biter ve sıra sonrakine geçer', () => {
    const room = new Room('ZAMN', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    untilMyTurn(room);
    const s = room.game!.state;
    const discards = s.players[0].discards.length;
    const hand = s.players[0].hand.length;
    // süre dolmadan hiçbir şey olmaz
    vi.advanceTimersByTime(T.turnMs - 200);
    expect(s.current).toBe(0);
    expect(s.players[0].discards.length).toBe(discards);
    // süre dolar (el başı beklemesi dahil en fazla 3,5 sn daha): tur tek seferde biter
    vi.advanceTimersByTime(T.roundHoldMs + 400);
    const passed = s.current !== 0 || s.phase === 'claim' || s.phase === 'roundOver';
    expect(passed).toBe(true);
    // ya bir taş attı ya da el bitti (bitirdiyse elde taş kalmaz)
    expect(s.players[0].discards.length > discards || s.phase === 'roundOver' || s.players[0].hand.length < hand).toBe(true);
    room.dispose();
  });

  it('bağlantısı kopmuş oyuncunun turu da süre dolunca tek seferde biter', () => {
    const room = new Room('ZAMN', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    untilMyTurn(room);
    room.disconnect(a);
    const s = room.game!.state;
    vi.advanceTimersByTime(T.roundHoldMs + T.disconnectGraceMs + 200);
    expect(s.current !== 0 || s.phase === 'claim' || s.phase === 'roundOver').toBe(true);
    room.dispose();
  });

  it('oynayan oyuncunun süresi her hamlede yenilenir (değişmedi)', () => {
    const room = new Room('ZAMN', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    untilMyTurn(room);
    const s = room.game!.state;
    vi.advanceTimersByTime(T.roundHoldMs);
    if (s.phase === 'draw') {
      vi.advanceTimersByTime(T.turnMs - 1000);
      room.handle(a, { t: 'act', action: { type: 'drawDeck' } });
      expect(s.phase).toBe('action');
      // çektikten sonra yeni 45 sn: eski süre dolsa da sıra hâlâ onda
      vi.advanceTimersByTime(T.turnMs - 1000);
      expect(s.current).toBe(0);
      expect(s.phase).toBe('action');
    }
    room.dispose();
  });
});
