import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAP_PAUSE, Client, ClientMsg, MMClient, MMServerMsg, Matchmaker, Room, ServerMsg } from '../src';

/** Durumu değiştirmeyen yinelenen ileti öbür oyunculara yayın yapmaz; durumu değiştiren eskisi gibi yayınlanır. */

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(JSON.parse(JSON.stringify(m)));
  }
  close() {}
}
const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 25_000, roundHoldMs: 3_500, disconnectGraceMs: 15_000 };

function oda(n = 3, mode: 'solo' | 'team' = 'solo') {
  const room = new Room('YINE', mode, 'classic', T);
  const cs = Array.from({ length: n }, (_, i) => {
    const c = new FakeClient();
    room.join(c, `Oyuncu ${i}`, { caps: [CAP_PAUSE] });
    return c;
  });
  /** İletinin her oyuncuya kaç yanıt/yayın getirdiği. */
  const gelen = (i: number, m: ClientMsg) => {
    const once = cs.map((c) => c.msgs.length);
    room.handle(cs[i], m);
    return cs.map((c, k) => c.msgs.length - once[k]);
  };
  return { room, cs, gelen };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('yinelenen ileti', () => {
  it('maç kabulü: ikinci kabul yayınlanmaz, maç yine kurulur', async () => {
    let kurulan = 0;
    const mm = new Matchmaker(async (p) => (kurulan++, { code: 'ABCD', tickets: p.map((_, i) => `t${i}`) }), { acceptMs: 10_000, botFillMs: 30_000, minHumans: 2, tickMs: 60_000 });
    const cs = Array.from({ length: 4 }, () => {
      const msgs: MMServerMsg[] = [];
      return { msgs, send: (m: MMServerMsg) => void msgs.push(m) } satisfies MMClient & { msgs: MMServerMsg[] };
    });
    cs.forEach((c, i) => mm.handle(c, { t: 'queue', name: `P${i}` }));
    mm.handle(cs[0], { t: 'accept' });
    const once = cs.map((c) => c.msgs.length);
    mm.handle(cs[0], { t: 'accept' });
    expect(cs.map((c) => c.msgs.length)).toEqual(once);
    // başkasının kabulü yine herkese gider ve ilk kabul geçerli kalır
    mm.handle(cs[1], { t: 'accept' });
    expect(cs.map((c) => c.msgs.length)).toEqual(once.map((n) => n + 1));
    const son = cs[3].msgs.at(-1)!;
    expect(son.t === 'match' && son.seats.map((s) => s.accepted)).toEqual([true, true, null, null]);
    mm.handle(cs[2], { t: 'accept' });
    mm.handle(cs[3], { t: 'accept' });
    await vi.advanceTimersByTimeAsync(0);
    expect(kurulan).toBe(1);
    expect(cs.every((c) => c.msgs.some((m) => m.t === 'matchReady'))).toBe(true);
    mm.dispose();
  });

  it('bekleme odasında hazır: aynı durum yayınlanmaz, geri sayım bozulmaz', () => {
    const { room, cs, gelen } = oda();
    expect(gelen(0, { t: 'ready', ready: false })).toEqual([0, 0, 0]);
    expect(gelen(0, { t: 'ready', ready: true })).toEqual([1, 1, 1]);
    expect(gelen(0, { t: 'ready', ready: true })).toEqual([0, 0, 0]);
    gelen(1, { t: 'ready', ready: true });
    gelen(2, { t: 'ready', ready: true });
    expect(room.lobbyFor(0).startsIn).toBe(3000);
    vi.advanceTimersByTime(1000);
    expect(gelen(2, { t: 'ready', ready: true })).toEqual([0, 0, 0]);
    expect(room.lobbyFor(0).startsIn).toBe(2000);
    expect(gelen(1, { t: 'ready', ready: false })).toEqual([1, 1, 1]);
    expect(room.lobbyFor(0).startsIn).toBeUndefined();
    gelen(1, { t: 'ready', ready: true });
    vi.advanceTimersByTime(3000);
    expect(room.game).toBeTruthy();
    expect(cs[0].msgs.at(-1)!.t).toBe('state');
    room.dispose();
  });

  it('oda ayarı: aynı ayar yalnız gönderene yanıtlanır; değişen ayar herkese gider, hazırlar düşer', () => {
    const { room, gelen } = oda();
    const ayar = { t: 'settings', mode: 'team', ruleOrder: 'classic', rules: [0, 5], length: 'full' } as ClientMsg;
    expect(gelen(0, ayar)).toEqual([1, 1, 1]);
    expect(gelen(0, ayar)).toEqual([1, 0, 0]);
    expect(gelen(0, { ...ayar, mode: 'solo' } as ClientMsg)).toEqual([1, 1, 1]);
    gelen(1, { t: 'ready', ready: true });
    // düşecek hazır varsa eskisi gibi: hazır düşer, herkes görür
    expect(gelen(0, { ...ayar, mode: 'solo' } as ClientMsg)).toEqual([1, 1, 1]);
    expect(room.lobbyFor(0).seats.some((s) => s.ready)).toBe(false);
    room.dispose();
  });

  it('el sonunda hazır: aynı durum yayınlanmaz, sayım sürer', () => {
    const { room, gelen } = oda();
    room.start();
    const s = room.game!.state;
    s.phase = 'roundOver';
    expect(gelen(0, { t: 'act', action: { type: 'nextRound' } })).toEqual([1, 1, 1]);
    expect(gelen(0, { t: 'act', action: { type: 'nextRound' } })).toEqual([0, 0, 0]);
    expect(gelen(1, { t: 'ready', ready: false })).toEqual([0, 0, 0]);
    gelen(1, { t: 'ready', ready: true });
    gelen(2, { t: 'ready', ready: true });
    vi.advanceTimersByTime(2000);
    expect(gelen(2, { t: 'ready', ready: true })).toEqual([0, 0, 0]);
    vi.advanceTimersByTime(1100);
    expect(s.phase).not.toBe('roundOver');
    room.dispose();
  });

  it('durdurma oyu ve durmuş oyunda hazır: aynı durum yayınlanmaz, değişen oy yayınlanır', () => {
    const { room, cs, gelen } = oda(4, 'team');
    const p = (i: number, op: 'ask' | 'yes' | 'no' | 'ready' | 'unready') => gelen(i, { t: 'pause', op });
    room.start();
    p(0, 'ask');
    expect(p(1, 'no')).toEqual([1, 1, 1, 1]);
    expect(p(1, 'no')).toEqual([0, 0, 0, 0]);
    expect(p(1, 'yes')).toEqual([1, 1, 1, 1]);
    expect(p(1, 'yes')).toEqual([0, 0, 0, 0]);
    p(2, 'yes');
    const durdu = () => {
      const m = cs[0].msgs.at(-1)!;
      return m.t === 'state' && !!m.pause;
    };
    expect(durdu()).toBe(true);
    expect(p(3, 'unready')).toEqual([0, 0, 0, 0]);
    expect(p(3, 'ready')).toEqual([1, 1, 1, 1]);
    expect(p(3, 'ready')).toEqual([0, 0, 0, 0]);
    room.dispose();
  });
});
