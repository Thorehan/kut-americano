import { describe, expect, it } from 'vitest';
import { Client, Room, ServerMsg, cleanRack, testerPassOk, isTesterRecord, normalizeTesterPass, REDEEM_CODES } from '../src';

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  last<T extends ServerMsg['t']>(t: T) {
    return [...this.msgs].reverse().find((m) => m.t === t) as Extract<ServerMsg, { t: T }> | undefined;
  }
}

const T = { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 60_000, roundHoldMs: 10, disconnectGraceMs: 1000 };

function started() {
  const room = new Room('SPEC', 'solo', 'classic', T);
  const [ta, tb] = room.prepareMatch([{ name: 'A' }, { name: 'B' }], 'short', 20_000);
  const a = new FakeClient();
  const b = new FakeClient();
  room.join(a, 'A', {}, ta);
  room.join(b, 'B', {}, tb);
  return { room, a, b };
}

describe('test oyuncusu: gizli izleme', () => {
  it('şifre: yanlışlar reddedilir; büyük/küçük harf ve boşluk normalize edilir (şifre depoda yok, yalnız özeti)', async () => {
    expect(await testerPassOk('')).toBe(false);
    expect(await testerPassOk('yanlis')).toBe(false);
    expect(normalizeTesterPass('  ABÇ1 ')).toBe('abç1');
  });

  it('test kodu kullanmış hesap test oyuncusudur', () => {
    const h = REDEEM_CODES.find((c) => c.reward.tester)!.hash;
    expect(isTesterRecord({ redeemed: [h] })).toBe(true);
    expect(isTesterRecord({ redeemed: [] })).toBe(false);
    expect(isTesterRecord(null)).toBe(false);
  });

  it('izleyici herkesin elini ve dizilimini görür; oyunculara görünmez', () => {
    const { room, a, b } = started();
    const g = room.game!;
    const hand = g.state.players[0].hand;
    room.handle(a, { t: 'rack', cols: 15, slots: [hand[1].id, null, hand[0].id, 99999] });
    const spy = new FakeClient();
    expect(room.spectate(spy)).toBeNull();
    const v = spy.last('spectate')!;
    expect(v.view.players.every((p) => p.hand.every((t) => t.id >= 0))).toBe(true);
    expect(v.racks[0]).toEqual({ cols: 15, slots: [hand[1].id, null, hand[0].id, null] });
    // oyuncuların görünümünde başkasının eli gizli, dizilim el bitmeden gönderilmez
    const st = b.last('state')!;
    expect(st.view.players[1].hand.every((t) => t.id < 0)).toBe(true);
    expect(st.racks).toBeUndefined();
    // koltuklarda izleyici yok
    expect(room.connected).toBe(2);
    room.disconnect(spy);
    expect(room.connected).toBe(2);
    expect(room.summary()?.players.map((p) => p.human)).toEqual([true, true, false, false]);
    room.dispose();
  });

  it('dizilim yalnız eldeki taşları kabul eder', () => {
    const hand = [{ id: 5, color: 'red' as const, value: 1, joker: false }];
    expect(cleanRack({ cols: 15, slots: [5, 5, 7] }, hand)).toEqual({ cols: 15, slots: [5, null, null] });
    expect(cleanRack({ cols: 3, slots: [] }, hand)).toBeNull();
    expect(cleanRack({ cols: 15, slots: new Array(31).fill(null) }, hand)).toBeNull();
  });
});
