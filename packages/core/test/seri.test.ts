import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type Client,
  type KopukOdul,
  Matchmaker,
  type MMServerMsg,
  QueueGate,
  ROOM_SUMMARY_TTL_MS,
  Room,
  type ServerMsg,
  accountRequest,
  applySeri,
  createAccount,
  memoryAccounts,
  newAccountCredentials,
  onlineGameDone,
  regCard,
  seriView,
  seriYarim,
  viewFor,
} from '../src';

const OCAK = Date.UTC(2027, 0, 13, 9);
const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 0, disconnectGraceMs: 15_000, restoreGraceMs: 20_000 };
type Ic = { broadcast(e: unknown[]): void; payOut(): void; turlar: unknown };
class C implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  son() {
    return this.msgs.filter((m) => m.t === 'state').at(-1) as Extract<ServerMsg, { t: 'state' }>;
  }
}
const kapat: Room[] = [];
beforeEach(() => void vi.useFakeTimers({ now: OCAK }));
afterEach(() => {
  for (const r of kapat.splice(0)) r.dispose();
  vi.useRealTimers();
});
const bekle = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};

async function dunya(n = 4) {
  const acc = memoryAccounts();
  const h: { id: string; secret: string }[] = [];
  for (let i = 0; i < n; i++) {
    const c = newAccountCredentials();
    await createAccount(acc.store(c.id), c.id, c.secret, OCAK);
    h.push(c);
  }
  const profil = async (i: number) => (await accountRequest(acc.store(h[i].id), 'get', h[i].secret, null)).body as { seri: { simdi: number; en: number } };
  const seri = async (i: number) => (await profil(i)).seri;
  const bagla = (room: Room) => {
    kapat.push(room);
    room.onSeri = (a, x) => void seriYarim(acc.store(a), x);
    room.onGameOver = (rs) => {
      for (const { id, ...g } of rs) void onlineGameDone(acc.store(id), id, { peer: async () => null } as never, Date.now(), g);
    };
    return room;
  };
  /** Maç Ara masası; hesaplar serileriyle oturur. */
  const mac = async (kopuk: KopukOdul | null = null) => {
    const room = bagla(new Room('SERI', 'solo', 'classic', T));
    room.kopukOdul = kopuk;
    const bilet = room.prepareMatch(h.map((_, i) => ({ name: `O${i}` })) as never, 'short', 20_000, undefined, 100, 'caylak');
    const c = bilet.map(() => new C());
    for (const [i, x] of c.entries()) {
      room.join(x, 'x', {}, bilet[i]);
      room.markAccount(x, { id: h[i].id, seri: await seri(i) });
    }
    return { room, c, bilet };
  };
  const bitir = async (room: Room, kazanan: number) => {
    const s = room.game!.state;
    const z = [0, 0, 0, 0];
    s.history = [{ roundIndex: 0, contractName: 'x', winner: kazanan, finishType: 'normal', multiplier: 1, penalties: z, extras: z, deltas: z }];
    s.players.forEach((p, i) => (p.score = i === kazanan ? 0 : 10));
    s.phase = 'gameOver';
    (room as unknown as Ic).broadcast([]);
    (room as unknown as Ic).payOut();
    await bekle();
  };
  /** İlk el bitmiş say: çıkış maçı bozmaz. */
  const ilkEl = (room: Room) => {
    const z = [0, 0, 0, 0];
    room.game!.state.history = [{ roundIndex: 0, contractName: 'x', winner: 0, finishType: 'normal', multiplier: 1, penalties: z, extras: z, deltas: z }];
  };
  const kazan = async (i: number, kez: number) => {
    for (let k = 0; k < kez; k++) await bitir((await mac()).room, i);
  };
  return { acc, h, seri, bagla, mac, bitir, ilkEl, kazan };
}

describe('sayım', () => {
  it('kazanan +1, kazanamayan 0; en yüksek düşmez; aynı oyun iki kez sayılmaz', async () => {
    const d = await dunya();
    expect(await d.seri(0)).toEqual({ simdi: 0, en: 0 });
    await d.kazan(0, 2);
    expect([await d.seri(0), await d.seri(1)]).toEqual([{ simdi: 2, en: 2 }, { simdi: 0, en: 0 }]);
    await d.kazan(1, 1);
    expect([await d.seri(0), await d.seri(1)]).toEqual([{ simdi: 0, en: 2 }, { simdi: 1, en: 1 }]);
    const bir = applySeri(undefined, { id: 'a', win: true });
    expect(applySeri(bir, { id: 'a', win: true })).toBe(bir);
  });

  it('arkadaş odası seriyi değiştirmez', async () => {
    const d = await dunya();
    await d.kazan(0, 1);
    const room = d.bagla(new Room('ODAA', 'solo', 'classic', T));
    const c = d.h.map(() => new C());
    c.forEach((x, i) => {
      room.join(x, `O${i}`, {});
      room.markAccount(x, { id: d.h[i].id });
    });
    room.start();
    d.ilkEl(room);
    room.leave(c[0]);
    await d.bitir(room, 1);
    expect([await d.seri(0), await d.seri(1)]).toEqual([{ simdi: 1, en: 1 }, { simdi: 0, en: 0 }]);
  });

  it('oyunun çoğunu kopuk geçiren kazansa da 0; kural kapalıyken sonuç geçerli', async () => {
    const d = await dunya();
    await d.kazan(0, 2);
    const tur = (kopuk: number) => [{ top: 10, kopuk }, ...[1, 2, 3].map(() => ({ top: 10, kopuk: 0 }))];
    const acik = await d.mac({ yuzde: 70, tur: 4 });
    (acik.room as unknown as Ic).turlar = tur(8);
    await d.bitir(acik.room, 0);
    expect(await d.seri(0)).toEqual({ simdi: 0, en: 2 });
    const kapali = await d.mac();
    (kapali.room as unknown as Ic).turlar = tur(8);
    await d.bitir(kapali.room, 0);
    expect(await d.seri(0)).toEqual({ simdi: 1, en: 2 });
  });
});

describe('yarıda kalan oyun', () => {
  it('çıkanın serisi hemen 0; masada kalanlarınki oyun bitince belli olur', async () => {
    const d = await dunya();
    await d.kazan(0, 2);
    const { room, c } = await d.mac();
    d.ilkEl(room);
    room.leave(c[0]);
    await bekle();
    expect(await d.seri(0)).toEqual({ simdi: 0, en: 2 });
    await d.bitir(room, 1);
    expect([await d.seri(0), await d.seri(1)]).toEqual([{ simdi: 0, en: 2 }, { simdi: 1, en: 1 }]);
  });

  it('ilk el bitmeden çıkan maçı bozar: yalnız onun serisi 0, öbürlerininki değişmez', async () => {
    const d = await dunya();
    await d.kazan(1, 1);
    await d.kazan(0, 2);
    await d.acc.store(d.h[1].id).save({ ...(await d.acc.store(d.h[1].id).load())!, seri: { n: 3, en: 3 } });
    const { room, c } = await d.mac();
    room.leave(c[0]);
    await bekle();
    expect(c[1].msgs.some((m) => m.t === 'cancelled')).toBe(true);
    expect(await d.seri(0)).toEqual({ simdi: 0, en: 2 });
    expect((await d.acc.store(d.h[1].id).load())!.seri).toEqual({ n: 3, en: 3 });
  });

  it('kısa kopma etkilemez; masa boşalıp dönülürse sonuç normal sayılır', async () => {
    const d = await dunya();
    await d.kazan(0, 2);
    const { room, c, bilet } = await d.mac();
    d.ilkEl(room);
    room.disconnect(c[0]);
    await bekle();
    expect((await d.acc.store(d.h[0].id).load())!.seri!.aski).toBeUndefined();
    for (const x of c.slice(1)) room.disconnect(x);
    await bekle();
    expect((await d.acc.store(d.h[0].id).load())!.seri!.aski).toBeTruthy();
    expect(await d.seri(0)).toEqual({ simdi: 2, en: 2 });
    room.join(c[0], 'x', {}, bilet[0]);
    await d.bitir(room, 0);
    expect(await d.seri(0)).toEqual({ simdi: 3, en: 3 });
  });

  it('masa boşalıp dönülmezse süre dolunca ya da başka oyun bitince 0', async () => {
    const d = await dunya();
    await d.kazan(0, 2);
    const { room, c } = await d.mac();
    d.ilkEl(room);
    // kayıttan dönen oda aynı oyunu bildirir
    const geri = d.bagla(Room.restore(JSON.parse(JSON.stringify(room.snapshot())), T)!);
    for (const x of c) room.disconnect(x);
    room.dispose();
    await bekle();
    const rec = (await d.acc.store(d.h[0].id).load())!.seri!;
    expect(seriView(rec, OCAK + ROOM_SUMMARY_TTL_MS - 1)).toEqual({ simdi: 2, en: 2 });
    expect(seriView(rec, Date.now() + ROOM_SUMMARY_TTL_MS)).toEqual({ simdi: 0, en: 2 });
    expect(applySeri(rec, { id: 'baska', win: true })).toEqual({ n: 1, en: 2, last: 'baska' });
    await d.bitir(geri, 0);
    expect(await d.seri(0)).toEqual({ simdi: 3, en: 3 });
  });
});

describe('görünme', () => {
  it('masada ve arkadaş kartında yalnız sunucunun değeri; 0 olan alan yok', async () => {
    const d = await dunya();
    await d.kazan(0, 3);
    await d.kazan(1, 1);
    const { c, room } = await d.mac();
    const p = c[2].son().view.players;
    // 2. koltuğun görünümünde 0. koltuk 2. sırada
    expect([p[2].seri, p[2].enSeri]).toEqual([undefined, 3]);
    expect([p[3].seri, p[3].enSeri]).toEqual([1, 1]);
    expect('seri' in p[0] || 'enSeri' in p[0]).toBe(false);
    expect(viewFor(room.game!.state, 0).players[1].enSeri).toBe(1);
    const st = d.acc.store(d.h[1].id);
    const put = await accountRequest(st, 'put', d.h[1].secret, { profile: { xp: 1 }, baseRev: (await st.load())!.rev, card: { name: 'Ali', level: 1, badges: 0, games: 0, wins: 0, seri: 99, enSeri: 99 } });
    expect(put.status).toBe(200);
    expect((put.body as { seri: unknown }).seri).toEqual({ simdi: 1, en: 1 });
    expect((await st.load())!.card).toMatchObject({ seri: 1, enSeri: 1 });
    // arkadaşlara gidecek kart oyun bitince de güncel
    await d.kazan(0, 1);
    expect((await st.load())!.card).toMatchObject({ enSeri: 1 });
    expect((await st.load())!.card!.seri).toBeUndefined();
    expect(regCard({ ...(await st.load())!, seri: { n: 5, en: 6 } }, { name: 'Ali', level: 1, badges: 0, games: 0, wins: 0 })).toMatchObject({ seri: 5, enSeri: 6 });
  });

  it('eşleşme penceresinde: hesap okunduysa seri gider, istemcinin yazdığı gitmez', async () => {
    const giden: MMServerMsg[] = [];
    const mm = new Matchmaker(async () => ({ code: 'X', tickets: [] }));
    kapat.push(mm as never);
    const gir = async (tekYer: boolean) => {
      const client = { send: (m: MMServerMsg) => void giden.push(m) };
      const gate = new QueueGate({ login: false, tekYer, facts: async () => ({ id: newAccountCredentials().id, registered: true, seri: { simdi: 4, en: 9 } }), alive: () => true, run: (m, g, a, s) => mm.handle(client, m, g, a, s), send: client.send });
      await gate.receive({ t: 'queue', name: 'A', acc: 'x', seri: 99 } as never);
    };
    for (const t of [true, false, true, true]) await gir(t);
    vi.advanceTimersByTime(3_000);
    const seats = (giden.filter((m) => m.t === 'match').at(-1) as Extract<MMServerMsg, { t: 'match' }>).seats;
    expect(seats.map((s) => [s.seri, s.enSeri])).toEqual([[4, 9], [undefined, undefined], [4, 9], [4, 9]]);
  });
});
