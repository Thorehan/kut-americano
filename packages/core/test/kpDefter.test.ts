import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type AccountRecord,
  CAP_KP_FIS,
  type Client,
  POSTA,
  Room,
  type RoomSnapshot,
  type ServerMsg,
  accountRequest,
  createAccount,
  giftCharge,
  kpDefterAcik,
  kpFisEkle,
  kpOyunYaz,
  kpYaz,
  memoryAccounts,
  newAccountCredentials,
  passMonthKey,
  setPassPreview,
} from '../src';

const OCAK = Date.UTC(2027, 0, 13, 9);
const T = { scale: 0.001, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };
type Eco = Extract<ServerMsg, { t: 'economy' }>;

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  eco() {
    return this.msgs.filter((m): m is Eco => m.t === 'economy');
  }
}

const kapat: Room[] = [];
beforeEach(() => void vi.useFakeTimers({ now: OCAK }));
afterEach(() => {
  for (const r of kapat.splice(0)) r.dispose();
  setPassPreview(null);
  vi.useRealTimers();
});
const bekle = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};

async function dunya(acik = true) {
  const acc = memoryAccounts();
  const h: { id: string; secret: string }[] = [];
  for (let i = 0; i < 4; i++) {
    const { id, secret } = newAccountCredentials();
    await createAccount(acc.store(id), id, secret, OCAK);
    h.push({ id, secret });
  }
  const rec = async (i: number) => (await acc.store(h[i].id).load())!;
  const iste = (i: number, op: 'get' | 'put' | 'passClaim', body: unknown = null, defter = acik) => accountRequest(acc.store(h[i].id), op, h[i].secret, body, Date.now(), undefined, undefined, undefined, null, null, null, defter);
  const yaz = async (i: number, profile: Record<string, unknown>) => iste(i, 'put', { baseRev: (await rec(i)).rev, profile });
  const bagla = (room: Room) => {
    kapat.push(room);
    if (acik) room.onKp = (acct, x) => void kpOyunYaz(acc.store(acct), x, Date.now());
    return room;
  };
  const mac = (caps: string[] = [CAP_KP_FIS]) => {
    const room = bagla(new Room('DEFT', 'solo', 'classic', T));
    const bilet = room.prepareMatch(h.map((_, i) => ({ name: `Oyuncu ${i}` })), 'short', 20_000, undefined, 100, 'caylak');
    const c = h.map(() => new FakeClient());
    c.forEach((x, i) => room.join(x, `Oyuncu ${i}`, { caps }, bilet[i]));
    h.forEach(({ id }, i) => room.markAccount(c[i], { id }));
    return { room, c, bilet };
  };
  return { acc, h, rec, iste, yaz, bagla, mac };
}
/** Oyun 0. koltuğun birinciliğiyle biter. */
async function bitir(room: Room) {
  const s = room.game!.state;
  s.players.forEach((p, i) => (p.score = i * 10));
  s.phase = 'gameOver';
  (room as unknown as { payOut(): void }).payOut();
  await bekle();
}
const turler = (r: AccountRecord) => r.kpDefter?.son.map((x) => [x.k, x.kp]);

describe('KP defteri', () => {
  it('ayar yalnız "1" iken açık; kapalıyken kayıt ve bildirimler eskisi gibi', async () => {
    expect([undefined, '', '0', 'true', '1'].map((x) => kpDefterAcik({ KP_DEFTER: x }))).toEqual([false, false, false, false, true]);
    const d = await dunya(false);
    const { room, c } = d.mac();
    await bekle();
    await bitir(room);
    expect(c[0].eco()).toEqual([
      { t: 'economy', kind: 'fee', amount: 100, table: 'caylak' },
      { t: 'economy', kind: 'pot', amount: 400, table: 'caylak' },
    ]);
    expect(room.snapshot()).not.toHaveProperty('kpNo');
    await d.yaz(0, { kp: 5 });
    const r = await d.rec(0);
    expect([r.kpDefter, r.kpFis]).toEqual([undefined, undefined]);
  });

  it('ücret ve pot yazılır; fişi bilen istemciye pot fişle gider, kimlik profile girince kapanır', async () => {
    const d = await dunya();
    await d.yaz(0, { kp: 1000 });
    const { room, c } = d.mac();
    await bekle();
    await bitir(room);
    const r = await d.rec(0);
    expect(r.kpDefter).toMatchObject({ bas: { kp: 1000 }, top: { ucret: { n: 1, kp: -100 }, pot: { n: 1, kp: 400 } } });
    expect(turler(await d.rec(1))).toEqual([['ucret', -100]]);
    const fis = c[0].eco().at(-1)!.fis!;
    expect(r.kpFis).toMatchObject([{ id: fis, kp: 400 }]);
    expect(((await d.iste(0, 'get')).body as { kpFis: unknown[] }).kpFis).toHaveLength(1);
    await d.yaz(0, { kp: 1300 });
    expect((await d.rec(0)).kpFis).toHaveLength(1);
    await d.yaz(0, { kp: 1300, grantsDone: [fis] });
    expect((await d.rec(0)).kpFis).toBeUndefined();
    expect((await d.rec(0)).kpDefter!.top.pot).toEqual({ n: 1, kp: 400 });
  });

  it('kopuk kazananın potu fişte bekler; fişi bilmeyen bağlı istemciye fiş açılmaz', async () => {
    const d = await dunya();
    const { room, c } = d.mac([]);
    await bekle();
    room.disconnect(c[0]);
    await bitir(room);
    expect((await d.rec(0)).kpFis).toMatchObject([{ kp: 400 }]);
    expect(c[0].eco().map((m) => m.kind)).toEqual(['fee']);

    const e = await dunya();
    const iki = e.mac([]);
    await bekle();
    await bitir(iki.room);
    expect(iki.c[0].eco().at(-1)).toEqual({ t: 'economy', kind: 'pot', amount: 400, table: 'caylak' });
    const r = await e.rec(0);
    expect([r.kpFis, turler(r)]).toEqual([undefined, [['ucret', -100], ['pot', 400]]]);
  });

  it('ilk elde bozulan maç: iade kopuk oyuncuya da ulaşır; oyundan çıkanın potu yazılmaz', async () => {
    const d = await dunya();
    const { room, c } = d.mac();
    await bekle();
    room.disconnect(c[1]);
    room.leave(c[2]);
    await bekle();
    expect((await d.rec(1)).kpFis).toMatchObject([{ kp: 100 }]);
    expect(turler(await d.rec(2))).toEqual([['ucret', -100], ['iade', 100]]);

    const e = await dunya();
    const iki = e.mac();
    await bekle();
    const z = [0, 0, 0, 0];
    iki.room.game!.state.history = [{ roundIndex: 0, contractName: 'x', winner: 0, finishType: 'normal', multiplier: 1, penalties: z, extras: z, deltas: z }];
    iki.room.leave(iki.c[0]);
    await bitir(iki.room);
    expect(turler(await e.rec(0))).toEqual([['ucret', -100]]);
    expect((await e.rec(0)).kpFis).toBeUndefined();
  });

  it('kayıttan dönen oda ve yinelenen bildirim ikinci kez yazmaz', async () => {
    const d = await dunya();
    const { room } = d.mac();
    await bekle();
    const kayit = JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot;
    await bitir(room);
    const back = d.bagla(Room.restore(kayit, T)!);
    await bitir(back);
    const r = await d.rec(0);
    expect(r.kpDefter!.top).toEqual({ ucret: { n: 1, kp: -100 }, pot: { n: 1, kp: 400 } });
    expect(r.kpFis).toHaveLength(1);
  });

  it('Pass KP\'si: yanıt kaybolursa yinelenen istek aynı fişi verir; fişi bilmeyen istemcide eskisi gibi', async () => {
    setPassPreview('kis');
    for (const fisli of [true, false]) {
      const d = await dunya();
      const st = d.acc.store(d.h[0].id);
      await st.save({ ...(await d.rec(0)), pass: { m: passMonthKey(Date.now()), pts: 100_000 } as AccountRecord['pass'] });
      let tier = 0;
      let r = null as { body: Record<string, unknown> } | null;
      while (!r || (r.body.reward as { kind: string }).kind !== 'kp') r = (await d.iste(0, 'passClaim', { lane: 'free', tier: ++tier, ...(fisli ? { fis: 1 } : {}) })) as never;
      const iki = (await d.iste(0, 'passClaim', { lane: 'free', tier, ...(fisli ? { fis: 1 } : {}) })).body as Record<string, unknown>;
      const kp = (r.body.reward as { kp: number }).kp;
      expect(iki.already).toBe(true);
      expect((await d.rec(0)).kpDefter!.top).toEqual({ pass: { n: 1, kp } });
      expect([!!r.body.fis, iki.fis === r.body.fis, (await d.rec(0)).kpFis?.length]).toEqual([fisli, true, fisli ? 1 : undefined]);
      if (!fisli) continue;
      await d.yaz(0, { kp, grantsDone: [r.body.fis] });
      expect(((await d.iste(0, 'passClaim', { lane: 'free', tier, fis: 1 })).body as Record<string, unknown>).fis).toBeUndefined();
    }
  });

  it('cihazın işlediği Posta ödülü ve hediye, profil yazılınca bir kez deftere girer', async () => {
    const d = await dunya();
    await d.yaz(0, { kp: 500 });
    const st = d.acc.store(d.h[0].id);
    await st.save({ ...(await d.rec(0)), mail: { items: [{ id: 'k:1', k: 'kod', title: '', text: '', at: OCAK, kp: 70, taken: OCAK }] } });
    expect(await giftCharge(st, 'h:1', 30, OCAK)).toBe('ok');
    await d.yaz(0, { kp: 500 });
    expect((await d.rec(0)).kpDefter).toBeUndefined();
    const son = { kp: 540, grantsDone: ['k:1'], giftsDone: ['h:1'] };
    await d.yaz(0, son);
    await d.yaz(0, son);
    expect((await d.rec(0)).kpDefter!.top).toEqual({ posta: { n: 1, kp: 70 }, hediye: { n: 1, kp: -30 } });
  });

  it('defter büyümez, açık fişler profilin tuttuğu kimlik sayısını aşmaz; ayar kapansa da açık fiş ödenir', async () => {
    const d = await dunya();
    let r = await d.rec(0);
    for (let i = 0; i < 300; i++) r = kpYaz(r, [{ id: `x${i}`, k: 'pot', kp: 1 }], OCAK + i);
    expect(r.kpDefter!.top.pot).toEqual({ n: 300, kp: 300 });
    expect(JSON.stringify(r.kpDefter).length).toBeLessThan(4000);
    const dolu = { ...r, mail: { items: Array.from({ length: POSTA.openMax - 1 }, (_, i) => ({ id: `m${i}`, k: 'kod' as const, title: '', text: '', at: OCAK, kp: 1, taken: OCAK })) } };
    let f: AccountRecord = dolu;
    for (let i = 0; i < 20; i++) f = kpFisEkle(f, { id: `f${i}`, kp: 1, text: '' });
    expect(f.kpFis).toHaveLength(1);
    for (let i = 0; i < 50; i++) r = kpFisEkle(r, { id: `f${i}`, kp: 1, text: '' });
    expect(r.kpFis!.length).toBeLessThanOrEqual(10);
    await d.acc.store(d.h[0].id).save(r);
    expect(((await d.iste(0, 'get', null, false)).body as { kpFis: unknown[] }).kpFis).toHaveLength(r.kpFis!.length);
    await accountRequest(d.acc.store(d.h[0].id), 'put', d.h[0].secret, { baseRev: r.rev, profile: { kp: 1, grantsDone: r.kpFis!.map((x) => x.id) } }, OCAK);
    expect((await d.rec(0)).kpFis).toBeUndefined();
  });
});
