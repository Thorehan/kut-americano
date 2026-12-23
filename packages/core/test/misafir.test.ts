import { afterEach, describe, expect, it } from 'vitest';
import {
  Client,
  GUEST_NO_ACCOUNT,
  GUEST_OVER,
  LOCK_CHECK_FAILED,
  MMClientMsg,
  MMServerMsg,
  Matchmaker,
  QueueGate,
  Room,
  RoomPlayer,
  RoomSnapshot,
  createAccount,
  guestGameDone,
  guestLimitOf,
  masaView,
  memoryAccounts,
  newAccountCredentials,
  withGuest,
} from '../src';

it('ayar: yalnız 1-99 ve yalnız bir kayıt yolu açıkken', () => {
  expect(['2', ' 3 ', '99'].map((v) => guestLimitOf(v, true))).toEqual([2, 3, 99]);
  expect([undefined, '', '0', '-1', '2.5', '100', 'evet'].map((v) => guestLimitOf(v, true))).toEqual([0, 0, 0, 0, 0, 0, 0]);
  expect(guestLimitOf('2', false)).toBe(0);
});

it('profil yanıtı: ham sayı hiç gitmez; sınır yoksa ya da hesap kayıtlıysa alan yok', () => {
  expect(withGuest({ rev: 1, guestGames: 1 }, 2)).toEqual({ rev: 1, misafir: { limit: 2, left: 1 } });
  expect(withGuest({ rev: 1, guestGames: 7 }, 2)).toEqual({ rev: 1, misafir: { limit: 2, left: 0 } });
  expect(withGuest({ rev: 1, guestGames: 1 }, 0)).toEqual({ rev: 1 });
  expect(withGuest({ rev: 1 }, 2)).toEqual({ rev: 1 });
});

it('hesap sayacı: aynı maç bir kez; kayıtlı hesap sayılmaz', async () => {
  const { id, secret } = newAccountCredentials();
  const store = memoryAccounts().store(id);
  await guestGameDone(store, 'm1'); // hesap yok: bir şey olmaz
  await createAccount(store, id, secret);
  await guestGameDone(store, 'm1');
  await guestGameDone(store, 'm1');
  await guestGameDone(store, 'm2');
  expect((await store.load())!.guest).toEqual({ games: 2, last: 'm2' });
  await store.save({ ...(await store.load())!, auth: { ids: [{ p: 'google' }] } as never });
  await guestGameDone(store, 'm3');
  expect((await store.load())!.guest!.games).toBe(2);
});

// ------------------------------------------------------------------ oda

class FakeClient implements Client {
  msgs: { t: string }[] = [];
  send(m: { t: string }) {
    this.msgs.push(m);
  }
  close() {}
}
const T = { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 1e6, roundHoldMs: 10, disconnectGraceMs: 1e6, restoreGraceMs: 1e6 };
const rooms: Room[] = [];
afterEach(() => rooms.splice(0).forEach((r) => r.dispose()));
const id = () => newAccountCredentials().id;

/** `came`: masaya gelen oyuncu sayısı. */
function match(guests: (string | undefined)[], came = guests.length) {
  const room = new Room('MASA', 'solo', 'classic', T);
  rooms.push(room);
  const got: string[][] = [];
  room.onGuestGame = (a) => got.push(a);
  const tickets = room.prepareMatch(guests.map((guest, i) => ({ name: `P${i}`, guest })), 'short', 20_000, undefined, 500, 'caylak');
  const cs = tickets.slice(0, came).map((t, i) => {
    const c = new FakeClient();
    room.join(c, `P${i}`, {}, t);
    return c;
  });
  (room as unknown as { startMatch(): void }).startMatch();
  return { room, cs, got };
}
function handEnd(room: Room) {
  const s = room.game!.state;
  s.history.push({ roundIndex: s.history.length, contractName: 'x', winner: 0, finishType: 'normal', multiplier: 1, penalties: [0, 0, 0, 0], extras: [0, 0, 0, 0], deltas: [0, 0, 0, 0] } as never);
  s.phase = 'roundOver';
  (room as unknown as { schedule(): void }).schedule();
}

describe('oda: ne zaman sayılır', () => {
  it('ilk el bitince bir kez; yalnız misafirler', () => {
    const [a, b] = [id(), id()];
    const { room, got } = match([a, undefined, b]);
    expect(got).toEqual([]);
    handEnd(room);
    handEnd(room);
    expect(got).toEqual([[a, b]]);
  });

  it('ilk elde çıkılıp bozulan maç sayılmaz', () => {
    const { room, cs, got } = match([id(), id()]);
    room.leave(cs[0]);
    expect(got).toEqual([]);
  });

  it('kopan oyuncunun da maçı sayılır', () => {
    const [a, b] = [id(), id()];
    const { room, cs, got } = match([a, b]);
    room.disconnect(cs[1]);
    handEnd(room);
    expect(got).toEqual([[a, b]]);
  });

  it('masaya gelmeyen sayılmaz; tek gerçek oyuncu kaldıysa onunki de sayılmaz', () => {
    const [a, b, c] = [id(), id(), id()];
    const uc = match([a, b, c], 2);
    handEnd(uc.room);
    expect(uc.got).toEqual([[a, b]]);
    const tek = match([a, b], 1);
    handEnd(tek.room);
    expect(tek.got).toEqual([]);
  });

  it('kayıttan dönen oda kaldığı yerden sayar, sayılmışı yeniden saymaz; kimlik oyunculara gitmez', () => {
    const [a, b] = [id(), id()];
    const { room, cs } = match([a, b]);
    const copy = () => JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot;
    const again = (s: RoomSnapshot) => {
      const back = Room.restore(s, T)!;
      rooms.push(back);
      const got: string[][] = [];
      back.onGuestGame = (x) => got.push(x);
      handEnd(back);
      return got;
    };
    expect(again(copy())).toEqual([[a, b]]);
    handEnd(room);
    expect(again(copy())).toEqual([]);
    expect(JSON.stringify(cs.map((c) => c.msgs))).not.toContain(a);
  });
});

// ------------------------------------------------------------------ Maç Ara

type Facts = { id: string; registered: boolean; guestGames?: number; masa?: ReturnType<typeof masaView> };
function gate(facts: (t: string) => Promise<Facts | null>, o: { login?: boolean; guests?: number } = { guests: 2 }) {
  const ran: (string | undefined)[] = [];
  const sent: MMServerMsg[] = [];
  const g = new QueueGate({ login: false, ...o, facts, alive: () => true, run: (_, guest) => void ran.push(guest), send: (m) => void sent.push(m) });
  const ask = (acc?: string, table = 'caylak') => g.receive({ t: 'queue', name: 'A', table, ...(acc ? { acc } : {}) } as MMClientMsg);
  return { ran, sent, ask };
}

describe('Maç Ara kapısı', () => {
  it.each([false, true])('hakkı kalan misafir girer, biten kayıt ister, kayıtlı hep girer (giriş sistemi: %s)', async (login) => {
    const games: Record<string, number> = { m0: 0, m1: 1, m2: 2 };
    const w = gate(async (t) => (t === 'kayitli' ? { id: t, registered: true } : { id: t, registered: false, guestGames: games[t] }), { login, guests: 2 });
    for (const t of ['m0', 'm1', 'kayitli']) await w.ask(t);
    expect(w.ran).toEqual(['m0', 'm1', undefined]);
    await w.ask('m2');
    expect(w.ran).toHaveLength(3);
    expect(w.sent).toEqual([{ t: 'matchFailed', requeued: false, message: GUEST_OVER, reason: 'kayit', misafir: { limit: 2, left: 0 } }]);
  });

  it('anahtarsız istek ve okunamayan hesap kayıt istemez, nedenini söyler', async () => {
    const w = gate(async (t) => {
      if (t === 'bozuk') throw new Error('x');
      return null;
    });
    await w.ask();
    await w.ask('yok');
    await w.ask('bozuk');
    expect(w.ran).toEqual([]);
    expect(w.sent).toEqual([GUEST_NO_ACCOUNT, GUEST_NO_ACCOUNT, LOCK_CHECK_FAILED].map((message) => ({ t: 'matchFailed', requeued: false, message })));
  });

  it('masa kilidi misafirde de sürer', async () => {
    const w = gate(async (t) => ({ id: t, registered: false, guestGames: 0, masa: masaView(undefined) }));
    await w.ask('m', 'esnaf');
    expect(w.ran).toEqual([]);
    expect(w.sent).toMatchObject([{ reason: 'kilit' }]);
  });
});

it('eşleştirici: misafir hesabı yalnız odaya gider, istemcinin yazdığı alan geçmez', async () => {
  let players: RoomPlayer[] = [];
  const mm = new Matchmaker(async (p) => ((players = p), { code: 'X', tickets: p.map(() => 't') }));
  const cs = [0, 1, 2, 3].map(() => new FakeClient());
  cs.forEach((c, i) => mm.handle(c, { t: 'queue', name: `P${i}`, guest: 'uydurma' } as never, i ? undefined : 'hesap0'));
  cs.forEach((c) => mm.handle(c, { t: 'accept' }));
  await Promise.resolve();
  mm.dispose();
  expect(players.map((p) => p.guest)).toEqual(['hesap0', undefined, undefined, undefined]);
  expect(JSON.stringify(cs.map((c) => c.msgs))).not.toContain('hesap0');
});
