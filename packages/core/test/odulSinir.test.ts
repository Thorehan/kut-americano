import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CAP_OKEY_MAIL,
  type Client,
  type GameOverResult,
  type OdulSinir,
  PASS,
  Room,
  type RoomSnapshot,
  type ServerMsg,
  accountRequest,
  createAccount,
  memoryAccounts,
  newAccountCredentials,
  odulKalan,
  odulSinirOku,
  okeyReward,
  onlineGameDone,
  passGamePoints,
} from '../src';

/** Değerler uydurma. */
const AYAR: OdulSinir = { oda: 50, okey: 150 };
const OCAK = Date.UTC(2027, 0, 13, 9);
const GUN = 86_400_000;
const T = { scale: 0.001, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };
type Inner = { broadcast(e: unknown[]): void; payOut(): void };
const env = { peer: async () => null } as never;

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  state() {
    return this.msgs.filter((m) => m.t === 'state').at(-1) as Extract<ServerMsg, { t: 'state' }>;
  }
}

const kapat: Room[] = [];
beforeEach(() => void vi.useFakeTimers({ now: OCAK }));
afterEach(() => {
  for (const r of kapat.splice(0)) r.dispose();
  vi.useRealTimers();
});

async function dunya(ayar: OdulSinir | null = AYAR) {
  const acc = memoryAccounts();
  const yeni = async () => {
    const { id, secret } = newAccountCredentials();
    await createAccount(acc.store(id), id, secret, OCAK);
    return { id, secret };
  };
  const rec = async (id: string) => (await acc.store(id).load())!;
  const bagla = (room: Room, calls: GameOverResult[] = []) => {
    kapat.push(room);
    if (ayar) room.onOdulKalan = async (id) => odulKalan(await rec(id), ayar, Date.now());
    room.onGameOver = (rs) => {
      for (const { id, ...game } of rs) {
        calls.push({ id, ...game });
        void onlineGameDone(acc.store(id), id, env, Date.now(), game, ayar);
      }
    };
    return room;
  };
  const oda = (idler: string[], calls?: GameOverResult[]) => {
    const room = bagla(new Room('ODUL', 'solo', 'classic', T), calls);
    const c = idler.map(() => new FakeClient());
    c.forEach((x, i) => room.join(x, `Oyuncu ${i}`, { caps: [CAP_OKEY_MAIL] }));
    idler.forEach((id, i) => room.markAccount(c[i], { id }));
    return { room, c };
  };
  return { acc, yeni, rec, bagla, oda };
}

const bekle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
/** Son ele gelinir, sonra 0. koltuk 1. sırada ve bir eli okeyle bitirmiş olarak oyun biter. */
async function bitir(room: Room) {
  const s = room.game!.state;
  s.roundIndex = s.lastRound;
  (room as unknown as Inner).broadcast([]);
  await bekle();
  const z = [0, 0, 0, 0];
  s.history = (['okey', 'normal', 'normal'] as const).map((finishType, roundIndex) => ({ roundIndex, contractName: 'x', winner: roundIndex, finishType, multiplier: 1, penalties: z, extras: z, deltas: z }));
  s.players.forEach((p, i) => (p.score = i * 10));
  s.phase = 'gameOver';
  (room as unknown as Inner).broadcast([]);
  (room as unknown as Inner).payOut();
  await bekle();
}
const BIR = passGamePoints({ hands: 3, place: 1, okeys: 1 });
const OKEY = okeyReward(1).kp;

describe('günlük ödül sınırı', () => {
  it('ayar: iki değer de geçerli olmalı, yoksa kapalı', () => {
    expect(odulSinirOku('{"oda":50,"okey":150}')).toEqual(AYAR);
    for (const x of [undefined, '', 'x', '1', '[]', '{}', '{"oda":50}', '{"oda":0,"okey":1}', '{"oda":1.5,"okey":1}', '{"oda":"5","okey":1}', '{"oda":5,"okey":1,"bot":2}']) expect(odulSinirOku(x)).toBeNull();
  });

  it('ayar yokken: bildirim, kayıt ve ekran alanları eskisiyle aynı, puan kesilmez', async () => {
    const d = await dunya(null);
    const a = await d.yeni();
    const calls: GameOverResult[] = [];
    for (let i = 0; i < 12; i++) {
      const { room, c } = d.oda([a.id], calls);
      room.start();
      await bitir(room);
      expect(c[0].state()).toMatchObject({ passPts: BIR, okeyMail: OKEY });
      expect(c[0].state()).not.toHaveProperty('passSinir');
      expect(c[0].state()).not.toHaveProperty('okeySinir');
    }
    expect(calls.every((r) => !('odul' in r))).toBe(true);
    const rec = await d.rec(a.id);
    expect(rec).not.toHaveProperty('odul');
    expect(rec.pass).toMatchObject({ pts: 12 * BIR, sBot: 0 });
  });

  it('masada başka hesap yoksa puan botlarla oyunun günlük sınırına girer; ekrandaki sayı hesaba yazılandır; ertesi gün yenilenir', async () => {
    const d = await dunya();
    const a = await d.yeni();
    const oyna = async () => {
      const once = (await d.rec(a.id)).pass?.pts ?? 0;
      const { room, c } = d.oda([a.id]);
      room.start();
      await bitir(room);
      const st = c[0].state();
      expect(st.passPts ?? 0).toBe((await d.rec(a.id)).pass!.pts - once);
      return st;
    };
    let st = await oyna();
    expect(st).not.toHaveProperty('passSinir');
    for (let i = 0; i < 12; i++) st = await oyna();
    expect(st).toMatchObject({ passSinir: true });
    expect(st).not.toHaveProperty('passPts');
    expect((await d.rec(a.id)).pass).toMatchObject({ pts: PASS.botDayCap, sBot: PASS.botDayCap });
    // cihazdaki bot oyunları da aynı sınırı paylaşır
    const put = await accountRequest(d.acc.store(a.id), 'put', a.secret, { profile: {}, baseRev: 0, passEvents: { day: '2027-1-13', bot: 100 } });
    expect(put.status).toBe(200);
    expect((await d.rec(a.id)).pass!.pts).toBe(PASS.botDayCap);
    vi.setSystemTime(OCAK + GUN);
    expect(await oyna()).toMatchObject({ passPts: BIR });
  });

  it('arkadaşla oyun kendi sınırıyla sayılır, bot sınırını doldurmaz; arkadaş oyundan çıksa da öyle kalır', async () => {
    const d = await dunya();
    const [a, b] = [await d.yeni(), await d.yeni()];
    for (let i = 0; i < 3; i++) {
      const { room, c } = d.oda([a.id, b.id]);
      room.start();
      if (i === 2) room.handle(c[1], { t: 'leave' });
      await bitir(room);
    }
    const rec = await d.rec(a.id);
    expect(rec.pass).toMatchObject({ pts: AYAR.oda, sBot: 0 });
    expect(odulKalan(rec, AYAR, Date.now())).toMatchObject({ oda: 0, bot: PASS.botDayCap });
  });

  it('okeyle bitirme KP’si sınırda kesilir: kutudaki tutar ekrandakiyle aynı, sonra hiç düşmez', async () => {
    const d = await dunya({ oda: 1000, okey: OKEY + 30 });
    const [a, b] = [await d.yeni(), await d.yeni()];
    const st = [];
    for (let i = 0; i < 3; i++) {
      const { room, c } = d.oda([a.id, b.id]);
      room.start();
      await bitir(room);
      st.push(c[0].state());
    }
    expect(st.map((x) => [x.okeyMail, x.okeySinir])).toEqual([[OKEY, undefined], [30, true], [0, true]]);
    expect((await d.rec(a.id)).mail!.items!.map((x) => x.kp).sort()).toEqual([OKEY, 30].sort());
    expect((await d.rec(b.id)).odul!.okey).toBe(0);
  });

  it('Maç Ara oyununda sınır yok; masada yalnız botlar varsa bot sınırı', async () => {
    const d = await dunya({ oda: 1, okey: 1 });
    const [a, b] = [await d.yeni(), await d.yeni()];
    const mac = async (idler: string[]) => {
      const calls: GameOverResult[] = [];
      const room = d.bagla(new Room('MACC', 'solo', 'classic', T), calls);
      const bilet = room.prepareMatch(idler.map((_, i) => ({ name: `Oyuncu ${i}` })), 'short', 20_000, undefined, 10, 'caylak');
      const c = idler.map(() => new FakeClient());
      c.forEach((x, i) => (room.join(x, `Oyuncu ${i}`, {}, bilet[i]), room.markAccount(x, { id: idler[i] })));
      await bitir(room);
      return { c, tur: calls.map((r) => r.odul!.tur) };
    };
    const iki = await mac([a.id, b.id]);
    expect(iki.tur).toEqual(['mac', 'mac']);
    expect(iki.c[0].state().passPts).toBe(BIR);
    expect((await mac([a.id])).tur).toEqual(['bot']);
    expect((await d.rec(a.id)).pass).toMatchObject({ pts: 2 * BIR, sBot: BIR });
  });

  it('tekrar gelen bildirim sayılmaz, ödül hiç yazılmamış olsa da', async () => {
    const d = await dunya();
    const a = await d.yeni();
    const game = { hands: 3, place: 1, okeys: 1, odul: { id: 'x1', tur: 'bot' as const } };
    for (let i = 0; i < 3; i++) await onlineGameDone(d.acc.store(a.id), a.id, env, OCAK, game, AYAR);
    expect((await d.rec(a.id)).pass!.pts).toBe(BIR);
    expect((await d.rec(a.id)).referral!.online).toBe(1);
  });

  it('kalan hak öğrenilemezse oyun aksamaz: sınırı yine hesap uygular; kayıttan dönen odada yeniden sorulur', async () => {
    const d = await dunya();
    const a = await d.yeni();
    const { room, c } = d.oda([a.id]);
    room.onOdulKalan = async () => {
      throw new Error('ulaşılamadı');
    };
    room.start();
    await bitir(room);
    expect(c[0].state().passPts).toBe(BIR);

    const iki = d.oda([a.id]);
    iki.room.start();
    const token = (iki.c[0].msgs.find((m) => m.t === 'joined') as { token: string }).token;
    const s = iki.room.game!.state;
    s.roundIndex = s.lastRound;
    const back = d.bagla(Room.restore(JSON.parse(JSON.stringify(iki.room.snapshot())) as RoomSnapshot, T)!);
    const sor = vi.fn(back.onOdulKalan!);
    back.onOdulKalan = sor;
    back.rejoin(new FakeClient(), token);
    await bekle();
    expect(sor).toHaveBeenCalledWith(a.id);
  });
});
