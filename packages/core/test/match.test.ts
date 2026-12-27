import { afterEach, describe, expect, it, vi } from 'vitest';
import { Client, MMClient, MMServerMsg, MatchPlayer, Matchmaker, Room, ServerMsg, noRoomText } from '../src';

class FakeMM implements MMClient {
  msgs: MMServerMsg[] = [];
  send(m: MMServerMsg) {
    this.msgs.push(m);
  }
  last<T extends MMServerMsg['t']>(t: T) {
    return [...this.msgs].reverse().find((m) => m.t === t) as Extract<MMServerMsg, { t: T }> | undefined;
  }
}

let now = 0;
let mm: Matchmaker;
const created: MatchPlayer[][] = [];
function setup() {
  now = 1000;
  created.length = 0;
  mm = new Matchmaker(
    async (players) => {
      created.push(players);
      return { code: 'ABCD', tickets: players.map((_, i) => `t${i}`) };
    },
    { acceptMs: 10_000, botFillMs: 30_000, minHumans: 2, tickMs: 60_000 },
    () => now,
  );
}
afterEach(() => mm?.dispose());

const queue = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const c = new FakeMM();
    mm.handle(c, { t: 'queue', name: `P${i}` });
    return c;
  });

describe('maç bulma', () => {
  it('4 kişi gelince maç sorulur; herkes kabul edince oda + biletler', async () => {
    setup();
    const cs = queue(4);
    for (const c of cs) expect(c.last('match')?.seats).toHaveLength(4);
    cs.forEach((c) => mm.handle(c, { t: 'accept' }));
    await new Promise((r) => setTimeout(r, 0));
    expect(created).toHaveLength(1);
    expect(cs.map((c) => c.last('matchReady')?.ticket)).toEqual(['t0', 't1', 't2', 't3']);
    expect(mm.queue).toHaveLength(0);
  });

  it('biri reddederse o çıkar, diğerleri sıranın başına döner', () => {
    setup();
    const cs = queue(4);
    mm.handle(cs[0], { t: 'accept' });
    mm.handle(cs[2], { t: 'decline' });
    expect(cs[2].last('matchFailed')?.requeued).toBe(false);
    expect(cs[0].last('matchFailed')?.requeued).toBe(true);
    expect(mm.queue.map((e) => e.name)).toEqual(['P0', 'P1', 'P3']);
  });

  it('süre dolunca kabul etmeyenler çıkar', () => {
    setup();
    const cs = queue(4);
    mm.handle(cs[1], { t: 'accept' });
    mm.handle(cs[3], { t: 'accept' });
    now += 10_001;
    mm.tick();
    expect(mm.queue.map((e) => e.name)).toEqual(['P1', 'P3']);
    expect(cs[0].last('matchFailed')?.requeued).toBe(false);
  });

  it('az oyuncu: 2 kişi 30 sn beklerse eksik koltuklar bot olur', async () => {
    setup();
    const cs = queue(2);
    mm.tick();
    expect(cs[0].last('match')).toBeUndefined();
    now += 30_000;
    mm.tick();
    const m = cs[0].last('match')!;
    expect(m.seats.filter((s) => s.bot)).toHaveLength(2);
    cs.forEach((c) => mm.handle(c, { t: 'accept' }));
    await new Promise((r) => setTimeout(r, 0));
    expect(created[0]).toHaveLength(2);
  });

  it('tek kişi botla eşleşmez; sıradan çıkabilir', () => {
    setup();
    const [c] = queue(1);
    now += 120_000;
    mm.tick();
    expect(c.last('match')).toBeUndefined();
    mm.handle(c, { t: 'leaveQueue' });
    expect(mm.queue).toHaveLength(0);
  });
});

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
}

describe('maç odası', () => {
  it('biletle oturulur, herkes gelince kısa oyun başlar; ilk elde çıkan maçı bozar', () => {
    let emptied = false;
    const room = new Room('WXYZ', 'solo', 'classic', { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 1000, roundHoldMs: 10, disconnectGraceMs: 1000 }, () => {
      emptied = true;
    });
    const tickets = room.prepareMatch([{ name: 'A' }, { name: 'B' }], 'short', 20_000);
    const a = new FakeClient();
    const b = new FakeClient();
    expect(room.join(a, 'x', {}, 'yanlış')).toBe('Maça yetişemedin, yeniden ara.');
    expect(room.join(a, 'x', {}, tickets[0])).toBe(0);
    expect(room.game).toBeNull();
    expect(room.join(b, 'x', {}, tickets[1])).toBe(1);
    expect(room.game).not.toBeNull();
    expect(room.game!.totalRounds).toBe(5);
    expect(room.game!.state.players.map((p) => p.isBot)).toEqual([false, false, true, true]);
    room.leave(b);
    expect(b.msgs.some((m) => m.t === 'left' && m.firstHand)).toBe(true);
    expect(a.msgs.some((m) => m.t === 'cancelled')).toBe(true);
    expect(emptied).toBe(true);
    room.dispose();
  });
});

describe('maça geç kalan', () => {
  const T = { scale: 1, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 1000, roundHoldMs: 10, disconnectGraceMs: 1000 };
  const GEC = 'Maça yetişemedin, yeniden ara.';
  afterEach(() => void vi.useRealTimers());
  const mac = () => {
    vi.useFakeTimers();
    const room = new Room('GECK', 'solo', 'classic', T);
    return { room, tickets: room.prepareMatch([{ name: 'A' }, { name: 'B' }], 'short', 20_000) };
  };

  it('kimse yetişemedi: bileti doğru da yanlış da olsa aynı yazı; biletsiz gelende eskisi', () => {
    const { room, tickets } = mac();
    vi.advanceTimersByTime(20_001);
    expect(room.game).toBeNull();
    for (const t of [...tickets, 'yanlış']) expect(room.join(new FakeClient(), 'x', {}, t)).toBe(GEC);
    expect(room.join(new FakeClient(), 'x')).toBe('Geçersiz maç bileti.');
    room.dispose();
  });

  it('öbür oyuncu geldi, maç başladı: geç kalan masaya alınmaz, aynı yazıyı görür', () => {
    const { room, tickets } = mac();
    expect(room.join(new FakeClient(), 'A', {}, tickets[0])).toBe(0);
    vi.advanceTimersByTime(20_001);
    expect(room.game).not.toBeNull();
    for (const t of [tickets[1], 'yanlış']) expect(room.join(new FakeClient(), 'B', {}, t)).toBe(GEC);
    expect(room.join(new FakeClient(), 'B')).toBe('Bu maç başladı.');
    expect(room.humans).toBe(1);
    room.dispose();
  });

  it('oda artık yoksa: biletle gelene aynı yazı, kodla gelene eskisi', () => {
    expect(noRoomText('t1')).toBe(GEC);
    for (const t of [undefined, '', null, 5]) expect(noRoomText(t)).toBe('Böyle bir oda yok. Kodu kontrol et.');
  });
});

describe('arkadaş odası: seçili eller + hazırım', () => {
  it('kurucunun seçtiği eller sırayla oynanır; herkes hazır olunca geri sayımla başlar; iptal edilebilir', async () => {
    const room = new Room('QWER', 'solo', 'random', { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 1000, roundHoldMs: 10, disconnectGraceMs: 1000 });
    const a = new FakeClient();
    const b = new FakeClient();
    room.join(a, 'Ali');
    room.join(b, 'Banu');
    room.handle(a, { t: 'settings', mode: 'solo', ruleOrder: 'random', rules: [14, 0, 5, 5, 99] });
    expect(room.rules).toEqual([0, 5, 14]);
    expect(room.ruleOrder).toBe('classic');
    room.handle(a, { t: 'ready', ready: true });
    expect(room.game).toBeNull();
    const lobby = [...b.msgs].reverse().find((m) => m.t === 'lobby');
    expect(lobby && lobby.t === 'lobby' && lobby.lobby.seats[0].ready).toBe(true);
    // kurucu ayarı değiştirirse herkes yeniden onaylar
    room.handle(a, { t: 'settings', mode: 'team', ruleOrder: 'classic', rules: [0, 5, 14] });
    room.handle(b, { t: 'ready', ready: true });
    expect(room.game).toBeNull();
    room.handle(a, { t: 'ready', ready: true });
    // geri sayım (3 sn × ölçek): hemen başlamaz; biri hazırlığı geri alırsa iptal
    expect(room.game).toBeNull();
    const cd = [...a.msgs].reverse().find((m) => m.t === 'lobby');
    expect(cd && cd.t === 'lobby' && cd.lobby.startsIn).toBeGreaterThanOrEqual(0);
    room.handle(b, { t: 'ready', ready: false });
    await new Promise((r) => setTimeout(r, 20));
    expect(room.game).toBeNull();
    room.handle(b, { t: 'ready', ready: true });
    await new Promise((r) => setTimeout(r, 20));
    expect(room.game).not.toBeNull();
    expect(room.game!.state.contractOrder).toEqual([0, 5, 14]);
    expect(room.game!.totalRounds).toBe(3);
    room.dispose();
  });
});

describe('maç türü seçimi', () => {
  it('farklı türler aynı maça düşmez; tür odanın el sırasını belirler', async () => {
    setup();
    const prefs = ['short', 'cift', 'short', 'cift', 'short', 'cift', 'short'] as const;
    const cs = prefs.map((pref, i) => {
      const c = new FakeMM();
      mm.handle(c, { t: 'queue', name: `P${i}`, pref });
      return c;
    });
    // 4 kısa maçlık oyuncu eşleşti, 3 çift elci hâlâ sırada
    expect(cs.filter((c) => c.last('match')).length).toBe(4);
    expect(mm.queue.map((e) => e.pref)).toEqual(['cift', 'cift', 'cift']);
    const { prefGameOptions } = await import('../src');
    expect(prefGameOptions('cift').fixedOrder).toEqual([14, 14, 14, 14]);
    const room = new Room('ZZZZ', 'solo', 'classic', { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 1000, roundHoldMs: 10, disconnectGraceMs: 1000 });
    const o = prefGameOptions('elden');
    const [t0] = room.prepareMatch([{ name: 'A' }], o.length, 20_000, o.fixedOrder);
    room.join(new FakeClient(), 'A', {}, t0);
    expect(room.game!.state.contractOrder).toEqual([13, 13, 13, 13]);
    room.dispose();
  });
});

describe('masa ekonomisi', () => {
  const T = { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 1000, roundHoldMs: 10, disconnectGraceMs: 1000 };
  const econ = (c: FakeClient) => c.msgs.filter((m) => m.t === 'economy') as Extract<ServerMsg, { t: 'economy' }>[];

  it('ücret gelenlerden kesilir; pot en düşük puanlı insana gider, diğerine "kaybettin"', () => {
    const room = new Room('ECO1', 'solo', 'classic', T);
    const [ta, tb] = room.prepareMatch([{ name: 'A' }, { name: 'B' }, { name: 'C' }], 'short', 20_000, undefined, 500, 'esnaf');
    const a = new FakeClient();
    const b = new FakeClient();
    room.join(a, 'A', {}, ta);
    room.join(b, 'B', {}, tb);
    // C gelmedi: süre dolunca başlar, C'nin yerine bot (ücret yok)
    (room as unknown as { startMatch(): void }).startMatch();
    expect(econ(a)).toEqual([{ t: 'economy', kind: 'fee', amount: 500, table: 'esnaf' }]);
    const g = room.game!;
    g.state.players[0].score = 40;
    g.state.players[1].score = 10;
    g.state.players[2].score = -50; // bot daha iyi olsa da pot insana
    g.state.phase = 'gameOver';
    (room as unknown as { payOut(): void }).payOut();
    expect(econ(b).at(-1)).toMatchObject({ kind: 'pot', amount: 1000 });
    expect(econ(a).at(-1)).toMatchObject({ kind: 'lost', amount: 500 });
    room.dispose();
  });

  it('ilk elde maç bozulursa herkese iade', () => {
    const room = new Room('ECO2', 'solo', 'classic', T, () => {});
    const [ta, tb] = room.prepareMatch([{ name: 'A' }, { name: 'B' }], 'short', 20_000, undefined, 100, 'caylak');
    const a = new FakeClient();
    const b = new FakeClient();
    room.join(a, 'A', {}, ta);
    room.join(b, 'B', {}, tb);
    room.leave(b);
    expect(econ(a).map((m) => m.kind)).toEqual(['fee', 'refund']);
    expect(econ(b).map((m) => m.kind)).toEqual(['fee', 'refund']);
    room.dispose();
  });

  it('farklı masalar aynı maça düşmez', () => {
    setup();
    const cs = [0, 1, 2, 3].map((i) => {
      const c = new FakeMM();
      mm.handle(c, { t: 'queue', name: `P${i}`, pref: 'short', table: i < 2 ? 'caylak' : 'usta' });
      return c;
    });
    expect(cs.filter((c) => c.last('match')).length).toBe(0);
    expect(cs[0].last('queued')?.waiting).toBe(2);
  });
});
