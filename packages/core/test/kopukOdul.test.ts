import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CAP_OKEY_MAIL,
  type Client,
  type GameEvent,
  type GameOverResult,
  type KopukOdul,
  Room,
  type ServerMsg,
  createAccount,
  kopukOdulOku,
  memoryAccounts,
  newAccountCredentials,
  onlineGameDone,
} from '../src';

/** Değerler uydurma. */
const AYAR: KopukOdul = { yuzde: 70, tur: 4 };
const OCAK = Date.UTC(2027, 0, 13, 9);
const UCRET = 100;
const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 0, disconnectGraceMs: 15_000, restoreGraceMs: 20_000 };
type Tur = { top: number; kopuk: number };
type Inner = { broadcast(e: GameEvent[]): void; payOut(): void; turlar: Tur[] | null; awayWins: number[] };
const ic = (r: Room) => r as unknown as Inner;

class C implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  of<K extends ServerMsg['t']>(t: K) {
    return this.msgs.filter((m) => m.t === t) as Extract<ServerMsg, { t: K }>[];
  }
  son() {
    return this.of('state').at(-1)!;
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

/** Dört hesaplı, ücretli Maç Ara masası. */
async function mac(ayar: KopukOdul | null = AYAR) {
  const acc = memoryAccounts();
  const room = new Room('KOPK', 'solo', 'classic', T);
  kapat.push(room);
  room.kopukOdul = ayar;
  const sonuc: GameOverResult[] = [];
  const kutu: string[] = [];
  room.onKutu = async (a: string) => (kutu.push(a), null);
  room.onGameOver = (rs) => {
    for (const { id, ...g } of rs) {
      sonuc.push({ id, ...g });
      void onlineGameDone(acc.store(id), id, { peer: async () => null } as never, Date.now(), g);
    }
  };
  const bilet = room.prepareMatch(['A', 'B', 'C', 'D'].map((name) => ({ name })) as never, 'short', 20_000, undefined, UCRET, 'caylak');
  const ids: string[] = [];
  const c = bilet.map(() => new C());
  for (const [i, x] of c.entries()) {
    const { id, secret } = newAccountCredentials();
    await createAccount(acc.store(id), id, secret, OCAK);
    ids.push(id);
    room.join(x, 'Oyuncu', { caps: [CAP_OKEY_MAIL] }, bilet[i]);
    room.markAccount(x, { id });
  }
  expect(room.game).toBeTruthy();
  return { room, c, ids, bilet, sonuc, kutu, rec: async (i: number) => (await acc.store(ids[i]).load())! };
}

/** Koltukların tur sayaçlarını verip oyunu bitirir; 0. koltuk 1. sırada ve ilk eli okeyle bitirmiş. */
async function bitir(room: Room, turlar: Tur[] | null, puan = [0, 10, 20, 30]) {
  const r = ic(room);
  if (r.turlar && turlar) r.turlar = turlar;
  const s = room.game!.state;
  const z = [0, 0, 0, 0];
  s.history = (['okey', 'normal', 'normal'] as const).map((finishType, roundIndex) => ({ roundIndex, contractName: 'x', winner: roundIndex, finishType, multiplier: 1, penalties: z, extras: z, deltas: z }));
  s.players.forEach((p, i) => (p.score = puan[i]));
  s.phase = 'gameOver';
  r.broadcast([]);
  r.payOut();
  r.broadcast([]);
  await bekle();
}
const TAM = { top: 10, kopuk: 0 };
const KOPUK = { top: 10, kopuk: 8 };
const pot = (x: C) => x.of('economy').filter((m) => m.kind === 'pot').map((m) => m.amount);
const kayip = (x: C) => x.of('economy').filter((m) => m.kind === 'lost').length;

describe('tur sayacı', () => {
  /** Sıradaki koltuğun turu bitene dek zamanı ilerletir. */
  const turBitsin = (room: Room, seat: number) => {
    const t = () => ic(room).turlar![seat].top;
    const once = t();
    for (let i = 0; i < 400 && t() === once; i++) vi.advanceTimersByTime(500);
    expect(t()).toBe(once + 1);
  };

  it('kopukken sunucunun bitirdiği tur kopuk; bağlıyken süresi dolan ve payda geri dönen değil', async () => {
    const { room, c, bilet } = await mac();
    const ilk = room.game!.state.current;
    turBitsin(room, ilk); // bağlı, süresi doldu
    expect(ic(room).turlar![ilk]).toEqual({ top: 1, kopuk: 0 });
    // dönüş payı içinde yeniden bağlanan
    const iki = (ilk + 1) % 4;
    for (let i = 0; i < 100 && (room.game!.state.current !== iki || room.game!.state.phase === 'claim'); i++) vi.advanceTimersByTime(500);
    room.disconnect(c[iki]);
    vi.advanceTimersByTime(3_000);
    room.join(c[iki], 'Oyuncu', {}, bilet[iki]);
    turBitsin(room, iki);
    expect(ic(room).turlar![iki]).toEqual({ top: 1, kopuk: 0 });
    // kopuk kalan
    const uc = (ilk + 2) % 4;
    room.disconnect(c[uc]);
    turBitsin(room, uc);
    expect(ic(room).turlar![uc]).toEqual({ top: 1, kopuk: 1 });
  });

  it('oda kaydıyla döner; ayar kapalıyken sayaç da alan da yok; bozuk kayıtta kural çalışmaz', async () => {
    const { room } = await mac();
    ic(room).turlar![2] = { ...KOPUK };
    const snap = JSON.parse(JSON.stringify(room.snapshot()));
    const geri = Room.restore(snap, T, () => {})!;
    kapat.push(geri);
    expect(ic(geri).turlar![2]).toEqual(KOPUK);
    const bozuk = Room.restore({ ...snap, turlar: [{ top: 1, kopuk: 5 }] }, T, () => {})!;
    kapat.push(bozuk);
    expect(ic(bozuk).turlar).toBeNull();
    const kapali = (await mac(null)).room;
    expect(ic(kapali).turlar).toBeNull();
    expect('turlar' in kapali.snapshot()!).toBe(false);
  });
});

describe('oyun sonu', () => {
  it('kopuk geçiren 1. olsa da pot, Pass puanı, kutu ve sayaç almaz; pot sıradakine gider', async () => {
    const d = await mac();
    await bitir(d.room, [KOPUK, TAM, TAM, TAM]);
    expect(d.c.map(pot)).toEqual([[], [4 * UCRET], [], []]);
    expect(d.c.map(kayip)).toEqual([0, 0, 1, 1]);
    expect(d.c.map((x) => x.son().odulYok)).toEqual([true, undefined, undefined, undefined]);
    expect(d.c[0].son().passPts).toBeUndefined();
    expect(d.c[1].son().passPts).toBeGreaterThan(0);
    expect(d.kutu).toEqual(d.ids.slice(1));
    expect(d.sonuc.map((r) => !!r.masa)).toEqual([false, true, true, true]);
    expect(d.sonuc[1].masa!.win).toBe(true);
    const [a, b] = [await d.rec(0), await d.rec(1)];
    expect([a.referral?.online ?? 0, a.pass?.pts ?? 0]).toEqual([0, 0]);
    expect(b.referral!.online).toBe(1);
    expect(b.pass!.pts).toBe(d.c[1].son().passPts);
    // bağlıyken okeyle bitirdiği elin ödülü kalır
    expect(d.c[0].son().okeyMail).toBeGreaterThan(0);
    expect(a.mail?.items).toHaveLength(1);
  });

  it('pot eşitlikte ödül alabilenler arasında bölünür; herkes kopuksa kimseye gitmez', async () => {
    const d = await mac();
    await bitir(d.room, [KOPUK, TAM, TAM, TAM], [0, 10, 10, 30]);
    expect(d.c.map(pot)).toEqual([[], [2 * UCRET], [2 * UCRET], []]);
    const e = await mac();
    await bitir(e.room, [KOPUK, KOPUK, KOPUK, KOPUK]);
    expect(e.c.flatMap((x) => x.of('economy').filter((m) => m.kind !== 'fee'))).toEqual([]);
  });

  it('sınırda, az turda, sayacı olmayan oyunda ve ayar kapalıyken her şey eskisi gibi', async () => {
    for (const [ayar, tur] of [
      [AYAR, { top: 10, kopuk: 7 }],
      [AYAR, { top: 3, kopuk: 3 }],
      [null, null],
    ] as const) {
      const d = await mac(ayar);
      await bitir(d.room, tur && [tur, TAM, TAM, TAM]);
      expect(d.c.map(pot)).toEqual([[4 * UCRET], [], [], []]);
      expect(d.c.map(kayip)).toEqual([0, 1, 1, 1]);
      expect(d.c.some((x) => 'odulYok' in x.son())).toBe(false);
      expect(d.sonuc.some((r) => 'kopuk' in r)).toBe(false);
      expect(d.kutu).toEqual(d.ids);
    }
    // ayar oyun sürerken açıldı: baştan sayılmadığı için kural bu oyunda çalışmaz
    const d = await mac(null);
    d.room.kopukOdul = AYAR;
    await bitir(d.room, [KOPUK, TAM, TAM, TAM]);
    expect(pot(d.c[0])).toEqual([4 * UCRET]);
  });

  it('eşli odada kopan ödül almaz, eşi tam alır', async () => {
    const room = new Room('ESLI', 'team', 'classic', T);
    kapat.push(room);
    room.kopukOdul = AYAR;
    const c = [0, 1, 2, 3].map(() => new C());
    c.forEach((x, i) => {
      room.join(x, `Oyuncu ${i}`, { caps: [CAP_OKEY_MAIL] });
      room.markAccount(x, { id: newAccountCredentials().id });
    });
    room.start();
    await bitir(room, [KOPUK, TAM, TAM, TAM], [0, 10, 0, 10]);
    expect(c.map((x) => x.son().odulYok)).toEqual([true, undefined, undefined, undefined]);
    expect(c[0].son().passPts).toBeUndefined();
    expect(c[2].son().passPts).toBeGreaterThan(0);
  });
});

it('ayar: iki değer de zorunlu, bozuksa kural yok', () => {
  expect(kopukOdulOku('{"yuzde":70,"tur":4}')).toEqual(AYAR);
  for (const x of [undefined, '', '1', '{', '[]', '{"yuzde":70}', '{"yuzde":100,"tur":4}', '{"yuzde":0,"tur":4}', '{"yuzde":70,"tur":0}', '{"yuzde":70,"tur":4,"x":1}']) expect(kopukOdulOku(x)).toBeNull();
});
