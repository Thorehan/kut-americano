import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAP_PAUSE, Client, PAUSE_MAX_MS, PAUSE_STAFF_GONE_MS, PAUSE_VOTE_MS, PauseOp, READY_COUNTDOWN_MS, ROOM_SUMMARY_TTL_MS, Room, RoomSnapshot, ServerMsg, decideBotAction, pauseNeed } from '../src';

/** Online oyunu durdurma: oylama, tester/yapımcı, donan süreler, oda kaydı, kopan ve eski istemci. Sahte saat. */

type State = Extract<ServerMsg, { t: 'state' }>;
class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(JSON.parse(JSON.stringify(m)));
  }
  close() {}
  get st() {
    return this.msgs.filter((m): m is State => m.t === 'state').at(-1)!;
  }
  get errors() {
    return this.msgs.filter((m): m is Extract<ServerMsg, { t: 'error' }> => m.t === 'error').map((m) => m.message);
  }
  get token() {
    return (this.msgs.find((m) => m.t === 'joined') as Extract<ServerMsg, { t: 'joined' }>).token;
  }
}

const T = { scale: 1, turnMs: 45_000, claimMs: 9_000, nextRoundMs: 25_000, roundHoldMs: 3_500, disconnectGraceMs: 15_000, restoreGraceMs: 20_000 };
const CAPS = { caps: [CAP_PAUSE] };
const MIN = 60_000;

function table(n: number, o: { old?: number[]; staff?: number[]; match?: boolean; solo?: boolean } = {}) {
  const room = new Room('DURR', o.solo ? 'solo' : 'team', 'classic', T);
  const cs = Array.from({ length: n }, (_, i) => {
    const c = new FakeClient();
    room.join(c, `Oyuncu ${i}`, o.old?.includes(i) ? {} : CAPS);
    return c;
  });
  for (const i of o.staff ?? []) room.markAccount(cs[i], { tester: true });
  room.isMatch = o.match === true;
  room.start();
  return { room, cs, p: (i: number, op: PauseOp) => room.handle(cs[i], { t: 'pause', op }) };
}
const paused = (c: FakeClient) => c.st.pause !== undefined;
const state = (room: Room) => JSON.stringify(room.game!.state);
const turnSeat = (room: Room) => (room.game!.state.phase === 'claim' ? room.game!.state.claim!.queue[0] : room.game!.state.current);
const holdEnd = (room: Room) => (room as unknown as { holdUntil: number }).holdUntil;

/** İnsanlar hemen oynar, botlar zamanlayıcıyla; koşul sağlanınca durur. */
function play(room: Room, cs: FakeClient[], done: () => boolean) {
  for (let i = 0; i < 40_000 && !done(); i++) {
    const s = room.game!.state;
    const seat = s.phase === 'roundOver' || s.phase === 'gameOver' ? -1 : turnSeat(room);
    const c = cs.find((x) => seat >= 0 && room.seatOf(x) === seat);
    if (c && Date.now() >= holdEnd(room)) room.handle(c, { t: 'act', action: decideBotAction(room.game!, seat) });
    else vi.advanceTimersByTime(100);
  }
  expect(done()).toBe(true);
}
/** Depodan geçmiş gibi geri yükler; eski oda kapanır. */
function reboot(room: Room): Room {
  const snap = JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot;
  room.dispose();
  const back = Room.restore(snap, T)!;
  expect(back).not.toBeNull();
  return back;
}
const back = (room: Room, token: string) => {
  const c = new FakeClient();
  expect(typeof room.rejoin(c, token, CAPS.caps)).toBe('number');
  return c;
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('oylama', () => {
  it('gereken onay: 4 insanda 3, 3 insanda 2, 2 insanda 2, tek insanda 1', () => {
    expect([1, 2, 3, 4].map(pauseNeed)).toEqual([1, 2, 2, 3]);
    for (const n of [1, 2, 3, 4]) {
      const { room, cs, p } = table(n);
      p(0, 'ask');
      for (let yes = 1; yes < pauseNeed(n); yes++) {
        expect(paused(cs[0])).toBe(false);
        expect(cs[0].st.pauseVote).toMatchObject({ by: 0, need: pauseNeed(n) });
        p(yes, 'yes');
      }
      expect(cs.every(paused)).toBe(true);
      expect(cs[0].st.pauseVote).toBeUndefined();
      expect(cs[n - 1].st.pause).toMatchObject({ by: (4 - (n - 1)) % 4, staff: false, left: PAUSE_MAX_MS });
      room.dispose();
    }
  });

  it('oylama sürerken oyun durmaz; aynı kişinin yeniden oyu sayılmaz, oy değiştirilebilir', () => {
    const { room, cs, p } = table(4);
    p(0, 'ask');
    p(0, 'yes');
    p(1, 'yes');
    p(1, 'yes');
    expect(paused(cs[0])).toBe(false);
    p(1, 'no');
    p(1, 'yes');
    p(2, 'yes');
    expect(paused(cs[0])).toBe(true);
    room.dispose();
  });

  it('ret ve süre dolması isteyen takımın hakkını yakar, elin durma hakkını yakmaz', () => {
    const { room, cs, p } = table(4);
    p(0, 'ask');
    p(1, 'no');
    expect(cs[0].st.pauseVote).toBeDefined();
    p(2, 'no');
    expect(cs[0].st.pauseVote).toBeUndefined();
    for (const i of [0, 2]) expect(cs[i].st.pauseCan).toEqual({ stop: false, ask: true, team: 1, round: false });
    for (const i of [1, 3]) expect(cs[i].st.pauseCan).toEqual({ stop: false, ask: true, team: 2, round: false });
    p(2, 'ask'); // aynı takımın ikinci ve son hakkı
    expect(cs[0].st.pauseCan).toEqual({ stop: false, ask: false, why: 'oylama', team: 0, round: false });
    expect(cs[1].st.pauseCan).toMatchObject({ why: 'oylama', team: 2 });
    p(1, 'ask');
    expect(cs[1].errors.at(-1)).toContain('Zaten');
    vi.advanceTimersByTime(PAUSE_VOTE_MS);
    expect(cs[1].st.pauseVote).toBeUndefined();
    for (const i of [0, 2]) {
      expect(cs[i].st.pauseCan).toEqual({ stop: false, ask: false, why: 'hak', team: 0, round: false });
      p(i, 'ask');
      expect(cs[i].errors.at(-1)).toContain('hakkı kalmadı');
    }
    p(1, 'ask');
    p(0, 'yes');
    p(3, 'yes');
    expect(paused(cs[0])).toBe(true);
    room.dispose();
  });

  it('bir elde en çok bir durma (iki takım için de), takım oyunda 2, toplam 4; yeni oyunda haklar yenilenir', () => {
    const { room, cs, p } = table(2);
    const round = () => room.game!.state.roundIndex;
    for (const [i, ask] of [0, 1, 0, 1].entries()) {
      const left = 2 - Math.floor(i / 2);
      expect(cs[ask].st.pauseCan).toEqual({ stop: false, ask: true, team: left, round: false });
      p(ask, 'ask');
      p(1 - ask, 'yes');
      expect(cs[0].st.pauseCan).toMatchObject({ ask: false, why: 'durdu', round: true });
      vi.advanceTimersByTime(PAUSE_MAX_MS);
      expect(paused(cs[0])).toBe(false);
      // aynı elde, el sonu ekranı dahil, kimse yeniden isteyemez
      const r = round();
      for (const end of [false, true]) {
        if (end) play(room, cs, () => room.game!.state.phase === 'roundOver');
        const c = cs[1 - ask];
        p(1 - ask, 'ask');
        if (i < 3) expect(c.errors.at(-1)).toContain('Bu elde');
        expect(c.st.pauseVote).toBeUndefined();
      }
      for (const c of cs) room.handle(c, { t: 'ready', ready: true });
      play(room, cs, () => round() > r);
    }
    for (const i of [0, 1]) expect(cs[i].st.pauseCan).toEqual({ stop: false, ask: false, why: 'hak', team: 0, round: false });
    room.start();
    for (const i of [0, 1]) expect(cs[i].st.pauseCan).toEqual({ stop: false, ask: true, team: 2, round: false });
    room.dispose();
  });

  it('tekli oyunda oyuncu isteyemez (neden gider); tester yine durdurur', () => {
    const { room, cs, p } = table(2, { solo: true, staff: [0] });
    for (const i of [0, 1]) {
      expect(cs[i].st.pauseCan).toEqual({ stop: i === 0, ask: false, why: 'tekli', team: 0, round: false });
      p(i, 'ask');
      expect(cs[i].errors.at(-1)).toContain('eşli oyunda');
      expect(cs[i].st.pauseVote).toBeUndefined();
    }
    p(0, 'stop');
    expect(cs[1].st.pause).toMatchObject({ staff: true });
    p(0, 'go');
    vi.advanceTimersByTime(READY_COUNTDOWN_MS);
    expect(paused(cs[1])).toBe(false);
    room.dispose();
  });

  it('kopan oyuncu oylamayı kilitlemez; isteyen masadan çıkarsa oylama düşer', () => {
    const a = table(4);
    a.p(0, 'ask');
    a.p(1, 'yes');
    expect(paused(a.cs[0])).toBe(false);
    a.room.disconnect(a.cs[3]); // 3 bağlı insan: 2 onay yeter
    expect(paused(a.cs[0])).toBe(true);
    a.room.dispose();
    const b = table(4);
    b.p(0, 'ask');
    b.room.handle(b.cs[0], { t: 'leave' });
    expect(b.cs[1].st.pauseVote).toBeUndefined();
    expect(b.cs[1].st.pause).toBeUndefined();
    expect(b.cs[1].st.pauseCan).toMatchObject({ ask: true, team: 2 });
    expect(b.cs[2].st.pauseCan).toMatchObject({ ask: true, team: 1 });
    b.room.dispose();
  });
});

describe('dururken', () => {
  it('hamle, sonraki ele geçme reddedilir, botlar bekler; ıstaka düzenlenir', () => {
    const { room, cs, p } = table(2);
    vi.advanceTimersByTime(T.roundHoldMs);
    p(0, 'ask');
    p(1, 'yes');
    const before = state(room);
    vi.advanceTimersByTime(4 * MIN);
    const seat = turnSeat(room);
    if (seat < 2) room.handle(cs[seat], { t: 'act', action: decideBotAction(room.game!, seat) });
    room.handle(cs[0], { t: 'act', action: { type: 'drawDeck' } });
    expect(cs[0].errors.at(-1)).toBe('Oyun durduruldu.');
    expect(state(room)).toBe(before);
    const hand = room.game!.state.players[0].hand.map((t) => t.id);
    room.handle(cs[0], { t: 'rack', cols: 15, slots: hand });
    expect(room.snapshot().racks[0]!.slots).toEqual(hand);
    expect(cs[0].st.turnLeft).toBeUndefined();
    room.dispose();
  });

  it('her aşamada süre donar ve aynı yerden sürer (çekme, istek, oynama)', () => {
    for (const phase of ['draw', 'claim', 'action'] as const) {
      const { room, cs, p } = table(2, { staff: [0] });
      play(room, cs, () => room.game!.state.phase === phase && turnSeat(room) < 2 && Date.now() >= holdEnd(room));
      const c = cs[turnSeat(room)];
      vi.advanceTimersByTime(2_000);
      room.handle(cs[1], { t: 'pause', op: 'ask' }); // güncel durumu yaydırır
      const left = c.st.turnLeft!;
      expect(left).toBeGreaterThan(0);
      p(0, 'stop');
      expect(c.st.pause!.turn).toBe(left);
      const before = state(room);
      vi.advanceTimersByTime(47 * MIN);
      expect(state(room)).toBe(before);
      p(0, 'go');
      expect(c.st.pause!.go).toBe(READY_COUNTDOWN_MS);
      vi.advanceTimersByTime(READY_COUNTDOWN_MS);
      expect(c.st.pause).toBeUndefined();
      expect(c.st.turnLeft).toBe(left);
      vi.advanceTimersByTime(left - 1);
      expect(state(room)).toBe(before);
      vi.advanceTimersByTime(1);
      expect(state(room)).not.toBe(before);
      room.dispose();
    }
  });

  it('el başı beklemesi donar; kopup dönmek dururken süreyi uzatmaz', () => {
    const { room, cs, p } = table(1);
    vi.advanceTimersByTime(1_000);
    const hold = holdEnd(room) - Date.now();
    p(0, 'ask');
    const turn = cs[0].st.pause!.turn;
    vi.advanceTimersByTime(MIN);
    const token = cs[0].token;
    room.disconnect(cs[0]);
    vi.advanceTimersByTime(MIN);
    const c = back(room, token);
    expect(c.st.pause!.turn).toBe(turn);
    expect(c.st.pause!.left).toBe(3 * MIN);
    vi.advanceTimersByTime(3 * MIN);
    expect(c.st.pause).toBeUndefined();
    expect(holdEnd(room) - Date.now()).toBe(hold);
    room.dispose();
  });

  it('maçta el sonu süresi donar', () => {
    const { room, cs, p } = table(2, { match: true });
    play(room, cs, () => room.game!.state.phase === 'roundOver');
    vi.advanceTimersByTime(5_000);
    p(0, 'ask');
    const left = cs[0].st.nextLeft!;
    expect(left).toBeGreaterThan(0);
    p(1, 'yes');
    expect(cs[0].st.nextLeft).toBeUndefined();
    room.handle(cs[0], { t: 'act', action: { type: 'nextRound' } });
    room.handle(cs[1], { t: 'ready', ready: true });
    vi.advanceTimersByTime(PAUSE_MAX_MS - 1);
    expect(room.game!.state.phase).toBe('roundOver');
    expect(paused(cs[0])).toBe(true);
    vi.advanceTimersByTime(1);
    expect(cs[0].st.nextLeft).toBe(left);
    vi.advanceTimersByTime(left);
    expect(room.game!.state.phase).not.toBe('roundOver');
    room.dispose();
  });

  it('5 dakika dolmadan 3-2-1 sayılır, tam 5 dakikada sürer', () => {
    const { room, cs, p } = table(1);
    p(0, 'ask');
    vi.advanceTimersByTime(PAUSE_MAX_MS - READY_COUNTDOWN_MS - 1);
    expect(cs[0].st.pause!.go).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(cs[0].st.pause!.go).toBe(READY_COUNTDOWN_MS);
    vi.advanceTimersByTime(READY_COUNTDOWN_MS - 1);
    expect(paused(cs[0])).toBe(true);
    vi.advanceTimersByTime(1);
    expect(paused(cs[0])).toBe(false);
    room.dispose();
  });

  it('bağlı herkes hazır verince 3-2-1; vazgeçince iptal; kopan beklenmez', () => {
    const { room, cs, p } = table(3);
    p(0, 'ask');
    p(1, 'yes');
    p(0, 'ready');
    p(1, 'ready');
    expect(cs[2].st.pause).toMatchObject({ ready: [false, false, true, true] });
    expect(cs[2].st.pause!.go).toBeUndefined();
    p(2, 'ready');
    expect(cs[0].st.pause!.go).toBe(READY_COUNTDOWN_MS);
    vi.advanceTimersByTime(1_000);
    p(1, 'unready');
    expect(cs[0].st.pause!.go).toBeUndefined();
    vi.advanceTimersByTime(MIN);
    expect(paused(cs[0])).toBe(true);
    room.disconnect(cs[1]);
    expect(cs[0].st.pause!.go).toBe(READY_COUNTDOWN_MS);
    vi.advanceTimersByTime(READY_COUNTDOWN_MS);
    expect(paused(cs[0])).toBe(false);
    room.dispose();
  });
});

describe('tester / yapımcı', () => {
  it('yetkisiz oyuncu ve gizli izleyici durduramaz', () => {
    const { room, cs, p } = table(2, { staff: [0] });
    p(1, 'stop');
    expect(cs[1].errors.at(-1)).toContain('yetkin yok');
    const spy = new FakeClient();
    room.spectate(spy, CAPS.caps);
    for (const op of ['stop', 'ask'] as const) room.handle(spy, { t: 'pause', op });
    room.handle(cs[1], { t: 'pause', op: 'stop', tester: true } as never);
    for (const op of ['x', null, undefined, {}]) room.handle(cs[0], { t: 'pause', op } as never);
    expect(cs[0].st.pause).toBeUndefined();
    p(0, 'stop');
    expect(spy.msgs.at(-1)).toMatchObject({ t: 'spectate', pause: { by: 0, staff: true } });
    p(1, 'go');
    vi.advanceTimersByTime(MIN);
    expect(paused(cs[0])).toBe(true);
    room.dispose();
  });

  it('sayı ve süre sınırı yok, takımın ve elin hakkını yemez; herkesin hazırı başlatmaz; sayım stop ile iptal', () => {
    for (const match of [false, true]) {
      const { room, cs, p } = table(2, { staff: [0], match });
      for (let i = 0; i < 4; i++) {
        p(0, 'stop');
        expect(cs[1].st.pause).toMatchObject({ staff: true, by: 3 });
        expect(cs[1].st.pause!.left).toBeUndefined();
        p(0, 'ready');
        p(1, 'ready');
        vi.advanceTimersByTime(60 * MIN);
        expect(paused(cs[1])).toBe(true);
        p(0, 'go');
        vi.advanceTimersByTime(1_000);
        p(0, 'stop');
        vi.advanceTimersByTime(MIN);
        expect(paused(cs[1])).toBe(true);
        p(0, 'go');
        vi.advanceTimersByTime(READY_COUNTDOWN_MS);
        expect(paused(cs[1])).toBe(false);
      }
      expect(cs[1].st.pauseCan).toEqual({ stop: false, ask: true, team: 2, round: false });
      room.dispose();
    }
  });

  it('kopan tester 2 dakika beklenir, sonra 3-2-1; dönerse ya da başka yapımcı varsa beklenmez', () => {
    const a = table(3, { staff: [0] });
    a.p(0, 'stop');
    const token = a.cs[0].token;
    a.room.disconnect(a.cs[0]);
    expect(a.cs[1].st.pause!.left).toBe(PAUSE_STAFF_GONE_MS + READY_COUNTDOWN_MS);
    vi.advanceTimersByTime(PAUSE_STAFF_GONE_MS + 1_000);
    expect(a.cs[1].st.pause!.go).toBeDefined();
    const c = back(a.room, token); // son anda döndü: sayım durur
    expect(c.st.pause!.left).toBeUndefined();
    vi.advanceTimersByTime(30 * MIN);
    expect(paused(a.cs[1])).toBe(true);
    a.room.handle(c, { t: 'leave' });
    vi.advanceTimersByTime(PAUSE_STAFF_GONE_MS + READY_COUNTDOWN_MS - 1);
    expect(paused(a.cs[1])).toBe(true);
    vi.advanceTimersByTime(1);
    expect(paused(a.cs[1])).toBe(false);
    a.room.dispose();

    const b = table(3, { staff: [0] });
    b.room.markAccount(b.cs[2], { owner: true });
    b.p(0, 'stop');
    b.room.handle(b.cs[0], { t: 'leave' });
    vi.advanceTimersByTime(30 * MIN);
    expect(paused(b.cs[1])).toBe(true);
    b.p(2, 'go');
    vi.advanceTimersByTime(READY_COUNTDOWN_MS);
    expect(paused(b.cs[1])).toBe(false);
    b.room.dispose();
  });

  it('süren oylamayı keserse isteyenin hakkı yanmaz; oyuncuların durdurmasını devralabilir ve başlatabilir', () => {
    const { room, cs, p } = table(3, { staff: [2] });
    p(0, 'ask');
    p(2, 'stop');
    p(2, 'go');
    vi.advanceTimersByTime(READY_COUNTDOWN_MS);
    expect(cs[0].st.pauseCan).toMatchObject({ ask: true, team: 2, round: false });
    p(0, 'ask');
    p(1, 'yes');
    expect(cs[0].st.pause!.staff).toBe(false);
    p(2, 'stop');
    vi.advanceTimersByTime(20 * MIN);
    expect(cs[0].st.pause!.staff).toBe(true);
    p(2, 'go');
    vi.advanceTimersByTime(READY_COUNTDOWN_MS);
    expect(paused(cs[0])).toBe(false);
    expect(cs[0].st.pauseCan).toMatchObject({ ask: false, why: 'el', team: 1, round: true });
    room.dispose();
    const b = table(3, { staff: [2] }); // devralmadan başlatır
    b.p(1, 'ask');
    b.p(0, 'yes');
    b.p(2, 'go');
    vi.advanceTimersByTime(READY_COUNTDOWN_MS);
    expect(paused(b.cs[0])).toBe(false);
    b.room.dispose();
  });
});

describe('oda kaydı', () => {
  it('duran oda durmuş döner; kalan 5 dakika, donan sıra süresi ve haklar aynı', () => {
    const { room, cs, p } = table(2);
    play(room, cs, () => room.game!.state.phase === 'action' && turnSeat(room) === 0);
    vi.advanceTimersByTime(4_000);
    p(0, 'ask');
    p(1, 'yes');
    const turn = cs[0].st.pause!.turn!;
    const before = state(room);
    vi.advanceTimersByTime(MIN);
    const r2 = reboot(room);
    vi.advanceTimersByTime(MIN);
    const a = back(r2, cs[0].token);
    const b = back(r2, cs[1].token);
    expect(a.st.pause).toMatchObject({ by: 0, staff: false, left: 3 * MIN, turn });
    expect(a.st.pauseCan).toEqual({ stop: false, ask: false, why: 'durdu', team: 1, round: true });
    expect(b.st.pauseCan).toMatchObject({ why: 'durdu', team: 2, round: true });
    vi.advanceTimersByTime(3 * MIN);
    expect(paused(a)).toBe(false);
    expect(state(r2)).toBe(before);
    expect(a.st.turnLeft).toBe(turn);
    expect(b.st.pauseCan).toMatchObject({ ask: false, why: 'el', team: 2 });
    r2.dispose();
  });

  it('el sonunda duran maç: sonraki el süresi kayıttan sürer', () => {
    const { room, cs, p } = table(1, { match: true });
    play(room, cs, () => room.game!.state.phase === 'roundOver');
    cs[0] = back(room, cs[0].token); // güncel kalan süre
    const left = cs[0].st.nextLeft!;
    expect(left).toBeGreaterThan(20_000);
    p(0, 'ask');
    const r2 = reboot(room);
    const a = back(r2, cs[0].token);
    vi.advanceTimersByTime(PAUSE_MAX_MS);
    expect(a.st.nextLeft).toBe(left);
    r2.dispose();
  });

  it('tester durdurması: tester dönmezse 2 dakika sonra sürer, dönerse durmaya devam eder', () => {
    for (const returns of [false, true]) {
      const { room, cs, p } = table(2, { staff: [0] });
      p(0, 'stop');
      const r2 = reboot(room);
      const b = back(r2, cs[1].token);
      if (returns) back(r2, cs[0].token);
      vi.advanceTimersByTime(10 * MIN);
      expect(paused(b)).toBe(returns);
      r2.dispose();
    }
  });

  it('yarım kalan oylama düşer, hak yanmaz; bozuk durma kaydı oyunu bozmaz; eski kayıt yüklenir', () => {
    const { room, cs, p } = table(2);
    p(0, 'ask');
    const r2 = reboot(room);
    expect(back(r2, cs[0].token).st.pauseCan).toEqual({ stop: false, ask: true, team: 2, round: false });
    const snap = JSON.parse(JSON.stringify(r2.snapshot()));
    expect(Object.keys(snap).filter((k) => k.startsWith('pause'))).toEqual([]);
    for (const bad of [5, {}, { by: 9, at: 1 }, { by: 0, at: 'x' }]) {
      const r = Room.restore({ ...snap, pause: bad, pauseUsed: 'x', pauseRound: { n: 'x' } }, T)!;
      expect(r.snapshot().pause).toBeUndefined();
      r.dispose();
    }
    r2.dispose();
  });

  it('uzun durmada kayıt saatte bir yenilenir: 2 saatlik geçerlilik aşılmaz', async () => {
    const { room, p } = table(1, { staff: [0] });
    let last = null as RoomSnapshot | null;
    let writes = 0;
    room.onPersist = (_r, s) => {
      last = s;
      writes++;
    };
    p(0, 'stop');
    await vi.advanceTimersByTimeAsync(5 * 60 * MIN + 30 * MIN);
    expect(Date.now() - last!.savedAt).toBeLessThan(ROOM_SUMMARY_TTL_MS);
    expect(writes).toBe(6);
    expect(Room.restore(JSON.parse(JSON.stringify(last)), T)).not.toBeNull();
    room.dispose();
  });
});

describe('eski istemci', () => {
  it('yeni alanları almaz, hamlesi reddedilir, erken başlatmada beklenmez', () => {
    const { room, cs, p } = table(3, { old: [2] });
    p(0, 'ask');
    p(1, 'yes');
    expect(paused(cs[0])).toBe(true);
    expect(Object.keys(cs[2].st).filter((k) => k.startsWith('pause'))).toEqual([]);
    expect(cs[2].st.turnLeft).toBeUndefined();
    room.handle(cs[2], { t: 'act', action: { type: 'drawDeck' } });
    expect(cs[2].errors).toEqual(['Oyun durduruldu.']);
    p(0, 'ready');
    p(1, 'ready');
    vi.advanceTimersByTime(READY_COUNTDOWN_MS);
    expect(paused(cs[0])).toBe(false);
    room.dispose();
  });
});

it('durdur–başlat ile oyun sonuna kadar oynanır; lobide ve bitmiş oyunda durdurulamaz', () => {
  const { room, cs, p } = table(2, { staff: [0] });
  room.length = 'short'; // 5 el
  room.start();
  let stops = 0;
  const over = () => room.game!.state.phase === 'gameOver';
  for (let i = 0; i < 400 && !over(); i++) {
    const n = room.game!.state.history.length;
    const until = Date.now() + 20_000;
    play(room, cs, () => Date.now() >= until || room.game!.state.history.length > n || over());
    if (over()) break;
    p(0, 'stop');
    expect(paused(cs[1])).toBe(true);
    vi.advanceTimersByTime(10 * MIN);
    p(0, 'go');
    vi.advanceTimersByTime(READY_COUNTDOWN_MS);
    expect(paused(cs[1])).toBe(false);
    stops++;
    if (room.game!.state.phase === 'roundOver') for (const c of cs) room.handle(c, { t: 'ready', ready: true });
  }
  expect(over()).toBe(true);
  expect(stops).toBeGreaterThan(4);
  p(0, 'stop');
  p(1, 'ask');
  expect(Object.keys(cs[1].st).filter((k) => k.startsWith('pause'))).toEqual([]);
  room.dispose();
});
