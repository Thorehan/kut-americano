import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Client,
  GameOverResult,
  MMClientMsg,
  MMServerMsg,
  MasaView,
  NEED_ACCOUNT,
  QueueGate,
  Room,
  RoomSnapshot,
  SERVER_CAPS,
  TABLES,
  TABLE_LOCKS,
  TableId,
  accountRequest,
  createAccount,
  lockText,
  masaView,
  memoryAccounts,
  newAccountCredentials,
  onlineGameDone,
  onlineLevelOf,
  onlineXpForLevel,
  tableLock,
} from '../src';

const at = (level: number, wins: Partial<Record<TableId, number>> = {}): MasaView =>
  masaView({ xp: onlineXpForLevel(level), tables: Object.fromEntries(Object.entries(wins).map(([k, w]) => [k, { games: w, wins: w }])) });

describe('masa kilidi: eşikler', () => {
  it('onaylanan koşullar; iki koşul birden gerekir', () => {
    expect(TABLE_LOCKS).toEqual({
      esnaf: { level: 5, table: 'caylak', wins: 3 },
      usta: { level: 10, table: 'esnaf', wins: 5 },
      aga: { level: 15, table: 'usta', wins: 8 },
      ustabasi: { level: 13, table: 'usta', wins: 4 },
      pasa: { level: 20, table: 'aga', wins: 10 },
    });
    const none = masaView(undefined);
    expect(none).toMatchObject({ xp: 0, level: 1, tables: { caylak: { games: 0, wins: 0 }, aga: { games: 0, wins: 0 } } });
    expect(TABLES.map((t) => tableLock(t.id, none).open)).toEqual([true, false, false, false]);
    for (const [id, l] of Object.entries(TABLE_LOCKS) as [TableId, { level: number; table: TableId; wins: number }][]) {
      expect(tableLock(id, at(l.level, { [l.table]: l.wins })).open).toBe(true);
      expect(tableLock(id, at(l.level - 1, { [l.table]: l.wins })).open).toBe(false);
      expect(tableLock(id, at(l.level, { [l.table]: l.wins - 1 })).open).toBe(false);
    }
    expect(SERVER_CAPS).toContain('masaKilidi');
  });

  it('yazı yalnız eksik koşulları ve bugünkü sayıları söyler', () => {
    expect(lockText('esnaf', at(2, { caylak: 1 }))).toBe('Esnaf masası kilitli: masa seviyesi 2/5 · Çaylak galibiyeti 1/3 · Çaylak masasını seçebilirsin');
    expect(lockText('usta', at(12, { esnaf: 4 }))).toBe('Usta masası kilitli: Esnaf galibiyeti 4/5 · Çaylak masasını seçebilirsin');
  });

  it('seviye eğrisi', () => {
    expect([0, 99, 100, 299, 300, 1000, 4500, 10500].map(onlineLevelOf)).toEqual([1, 1, 2, 2, 3, 5, 10, 15]);
  });
});

// ------------------------------------------------------------------ oda: ne sayılır

class FakeClient implements Client {
  msgs: { t: string; kind?: string }[] = [];
  send(m: { t: string }) {
    this.msgs.push(m);
  }
  close() {}
}
const T = { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 1000, roundHoldMs: 10, disconnectGraceMs: 1000, restoreGraceMs: 1000 };
const rooms: Room[] = [];
afterEach(() => rooms.splice(0).forEach((r) => r.dispose()));

/** Eşleşmeli masa: `accts` kadar oyuncu oturur (aynı kimlik verilebilir). */
function match(accts: string[], table = 'esnaf') {
  const room = new Room('MASA', 'solo', 'classic', T);
  rooms.push(room);
  const tickets = room.prepareMatch(accts.map((_, i) => ({ name: `P${i}` })), 'short', 20_000, undefined, 500, table);
  const cs = accts.map((id, i) => {
    const c = new FakeClient();
    room.join(c, `P${i}`, {}, tickets[i]);
    room.markAccount(c, { id });
    return c;
  });
  const p = room as unknown as { startMatch(): void };
  p.startMatch();
  return { room, cs };
}
function end(room: Room, scores: number[], winners: (number | null)[] = [0, 0, 1, 2, null]) {
  let out: GameOverResult[] = [];
  room.onGameOver = (r) => (out = r);
  const s = room.game!.state;
  s.players.forEach((p, i) => (p.score = scores[i]));
  s.history = winners.map((winner, roundIndex) => ({ roundIndex, contractName: 'x', winner, finishType: winner === null ? null : 'normal', multiplier: 1, penalties: [0, 0, 0, 0], extras: [0, 0, 0, 0], deltas: [0, 0, 0, 0] }) as (typeof s.history)[0]);
  s.phase = 'gameOver';
  (room as unknown as { payOut(): void }).payOut();
  return out;
}
const id = () => newAccountCredentials().id;

describe('masa kilidi: odada sayım', () => {
  it('eşleşmeli masa: galibiyet potu alanın (bot önde olsa da); XP bugünkü formülle', () => {
    const { room, cs } = match([id(), id()]);
    const r = end(room, [40, 10, -50, 90]);
    expect(r.map((x) => x.masa)).toMatchObject([
      { table: 'esnaf', win: false, xp: 25 + 2 * 40 + 3 * 10 }, // üçüncü, 2 el
      { table: 'esnaf', win: true, xp: 50 + 40 + 4 * 10 }, // ikinci (bot birinci) ama pot onun
    ]);
    expect(cs[1].msgs.at(-1)).toMatchObject({ t: 'economy', kind: 'pot' });
    expect(cs[0].msgs.at(-1)).toMatchObject({ t: 'economy', kind: 'lost' });
  });

  it('pot paylaşılırsa ikisi de kazanmış sayılır', () => {
    expect(end(match([id(), id()]).room, [10, 10, 50, 50]).map((x) => x.masa!.win)).toEqual([true, true]);
  });

  it('masada başka gerçek oyuncu yoksa sayılmaz (öbür sayaçlar sürer)', () => {
    const r = end(match([id()]).room, [0, 10, 10, 10]);
    expect(r).toHaveLength(1);
    expect(r[0].masa).toBeUndefined();
    const same = id();
    expect(end(match([same, same]).room, [0, 10, 10, 10]).map((x) => x.masa)).toEqual([undefined]);
  });

  it('arkadaş odası sayılmaz', () => {
    const room = new Room('ARKA', 'solo', 'classic', T);
    rooms.push(room);
    for (const n of ['A', 'B']) {
      const c = new FakeClient();
      room.join(c, n);
      room.markAccount(c, { id: id() });
    }
    room.start();
    const r = end(room, [0, 10, 20, 30]);
    expect(r).toHaveLength(2);
    expect(r.every((x) => !x.masa)).toBe(true);
  });

  it('bir maç bir kez sayılır: yeniden yüklenen oda ve aynı odada yeni oyun saymaz', () => {
    const { room } = match([id(), id()]);
    const snap = JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot;
    const back = Room.restore(snap, T)!;
    rooms.push(back);
    expect(end(back, [0, 10, 20, 30]).map((x) => x.masa?.win)).toEqual([true, false]);
    back.start();
    expect(end(back, [0, 10, 20, 30]).some((x) => x.masa)).toBe(false);
  });
});

// ------------------------------------------------------------------ hesap

describe('masa kilidi: hesapta sayaç', () => {
  const peer = { peer: async () => ({ r: 'ok' as const }) };
  const game = (g: object) => ({ hands: 5, place: 1, okeys: 0, masa: { id: 'm1', table: 'caylak' as const, win: true, xp: 200, ...g } });
  async function user() {
    const accounts = memoryAccounts();
    const { id, secret } = newAccountCredentials();
    const st = accounts.store(id);
    await createAccount(st, id, secret);
    const get = async () => (await accountRequest(st, 'get', secret, null)).body as { masa: MasaView };
    return { st, id, secret, get };
  }

  it('sıfırdan başlar, birikir, aynı bildirim iki kez sayılmaz; masasız oyun ilerletmez', async () => {
    const u = await user();
    expect((await u.get()).masa).toEqual(masaView(undefined));
    await onlineGameDone(u.st, u.id, peer, 1, game({}));
    await onlineGameDone(u.st, u.id, peer, 2, game({}));
    await onlineGameDone(u.st, u.id, peer, 3, { hands: 5, place: 1, okeys: 0 });
    await onlineGameDone(u.st, u.id, peer, 4, game({ id: 'm2', win: false, xp: 100 }));
    const { masa } = await u.get();
    expect(masa).toMatchObject({ xp: 300, level: 3, tables: { caylak: { games: 2, wins: 1 }, esnaf: { games: 0, wins: 0 } } });
    expect((await u.st.load())!.referral!.online).toBe(3); // tekrar gelen bildirim öbür sayaçları da artırmaz
  });

  it('profil yazımı sayacı değiştiremez; yanıt güncel sayıyı taşır', async () => {
    const u = await user();
    await onlineGameDone(u.st, u.id, peer, 1, game({}));
    const r = await accountRequest(u.st, 'put', u.secret, { profile: { xp: 999_999, masa: { xp: 9e6 } }, masa: { xp: 9e6 }, baseRev: 0 });
    expect((r.body as { masa: MasaView }).masa.xp).toBe(200);
    expect((await u.get()).masa.xp).toBe(200);
  });
});

// ------------------------------------------------------------------ Maç Ara kapısı

describe('masa kilidi: Maç Ara', () => {
  const q = (table?: string, acc?: string) => ({ t: 'queue', name: 'A', table, acc }) as MMClientMsg;
  function gate(o: { login?: boolean; facts?: (t: string) => Promise<{ registered: boolean; masa?: MasaView } | null> } = {}) {
    const ran: string[] = [];
    const sent: MMServerMsg[] = [];
    const facts = vi.fn(o.facts ?? (async () => ({ registered: true, masa: at(5, { caylak: 3 }) })));
    const st = { alive: true };
    const g = new QueueGate({ login: !!o.login, facts, alive: () => st.alive, run: (m) => void ran.push(m.t), send: (m) => void sent.push(m) });
    return { g, ran, sent, facts, st };
  }

  it("Çaylak'ta (ve masasız eski istekte) hesap okunmaz, sıra hemen işler", () => {
    const w = gate();
    void w.g.receive(q('caylak'));
    void w.g.receive(q());
    void w.g.receive(q('uydurma'));
    expect(w.ran).toHaveLength(3);
    expect(w.facts).not.toHaveBeenCalled();
  });

  it('koşulu tutan girer; tutmayan nedeni ve sayılarıyla geri çevrilir', async () => {
    const w = gate();
    await w.g.receive(q('esnaf', 'k.x'));
    expect(w.ran).toEqual(['queue']);
    await w.g.receive(q('usta', 'k.x'));
    expect(w.ran).toEqual(['queue']);
    const masa = at(5, { caylak: 3 });
    expect(w.sent).toEqual([{ t: 'matchFailed', requeued: false, message: lockText('usta', masa), reason: 'kilit', table: 'usta', masa }]);
  });

  it('hesap anahtarı yoksa ya da tutmuyorsa kilitli; ardından Çaylak açılır', async () => {
    const w = gate({ facts: async () => null });
    await w.g.receive(q('esnaf'));
    await w.g.receive(q('esnaf', 'yanlis'));
    expect(w.sent.map((m) => (m as { reason?: string }).reason)).toEqual(['kilit', 'kilit']);
    await w.g.receive(q('caylak'));
    expect(w.ran).toEqual(['queue']);
  });

  it('hesap okunamazsa kilit denmez: "sonra yeniden dene"; istemci takılmaz', async () => {
    const w = gate({ facts: () => Promise.reject(new Error('x')) });
    await w.g.receive(q('esnaf', 'k.x'));
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0]).toMatchObject({ t: 'matchFailed', requeued: false });
    expect(w.sent[0]).not.toHaveProperty('reason');
    expect(w.ran).toEqual([]);
  });

  it('denetim sürerken gelen "çık" sırasını bekler; bağlantı kapandıysa hiçbiri işlenmez', async () => {
    let done = () => {};
    const slow = () => new Promise<{ registered: boolean; masa: MasaView }>((r) => (done = () => r({ registered: true, masa: at(20, { caylak: 9 }) })));
    const w = gate({ facts: slow });
    const a = w.g.receive(q('esnaf', 'k.x'));
    const b = w.g.receive({ t: 'leaveQueue' });
    await Promise.resolve();
    expect(w.ran).toEqual([]);
    done();
    await Promise.all([a, b]);
    expect(w.ran).toEqual(['queue', 'leaveQueue']);
    const c = w.g.receive(q('esnaf', 'k.x'));
    await Promise.resolve();
    w.st.alive = false;
    done();
    await c;
    expect(w.ran).toHaveLength(2);
    expect(w.sent).toHaveLength(0);
  });

  it('giriş sistemi açıkken her masada kayıt istenir, sonra kilit', async () => {
    const w = gate({ login: true, facts: async (t) => ({ registered: t === 'kayitli', masa: masaView(undefined) }) });
    await w.g.receive(q('caylak', 'misafir'));
    await w.g.receive(q('caylak', 'kayitli'));
    await w.g.receive(q('esnaf', 'kayitli'));
    expect(w.ran).toEqual(['queue']);
    expect(w.sent).toMatchObject([{ reason: 'kayit', message: NEED_ACCOUNT }, { reason: 'kilit', table: 'esnaf' }]);
  });
});
