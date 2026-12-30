import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CAP_GIFT,
  CAP_GIFT_PREF,
  CAP_OKEY_MAIL,
  type Client,
  GIFT_RATE,
  type GameOverResult,
  type KadroTempo,
  Room,
  type RoomPlayer,
  type ServerMsg,
  accountRequest,
  createAccount,
  giftCharge,
  memoryAccounts,
  newAccountCredentials,
  okeyReward,
  onlineGameDone,
} from '../src';

// Maç Ara'dan biletle oturan, bağlantısı hiç kopmamış oyuncu: okey ödülü posta kutusundan, hediye çalışır.
class C implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  of<T extends ServerMsg['t']>(t: T) {
    return this.msgs.filter((m): m is Extract<ServerMsg, { t: T }> => m.t === t);
  }
}
const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000 };
const H = [10, 60] as const;
/** Süreler uydurma. */
const ORNEK: KadroTempo = { istek: H, yan: H, cek: H, ac: H, isle: H, ara: [5, 20], at: H, bak: H, hazir: [100, 900], cikis: [2000, 6000], hiz: [1.1, 0.8], kisi: 0.1, el: 0.1, uzun: [0.1, 1.5], an: [0.1, 1], son: 0, ust: 3000 };
const YENI = [CAP_OKEY_MAIL, CAP_GIFT, CAP_GIFT_PREF.acik];
const KAPALI = [CAP_OKEY_MAIL, CAP_GIFT, CAP_GIFT_PREF.kapali];
const rooms: Room[] = [];
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  for (const r of rooms.splice(0)) r.dispose();
  vi.useRealTimers();
});
const bekle = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};

/** `caps`: oturan oyuncuların yetenekleri; kalan koltuklar eşleşme kadrosu. */
async function mac(caps: string[][], kp = 1000) {
  const acc = memoryAccounts();
  const room = new Room('MACY', 'solo', 'classic', T);
  rooms.push(room);
  const biten: GameOverResult[] = [];
  room.onGameOver = (rs) => void biten.push(...rs);
  room.onGiftCharge = (acct, key, n) => giftCharge(acc.store(acct), key, n, Date.now());
  const oyuncular: RoomPlayer[] = Array.from({ length: 4 }, (_, i) => ({ name: `Örnek ${i + 1}`, ...(i < caps.length ? {} : { kadro: i }) }));
  const bilet = room.prepareMatch(oyuncular, 'short', 20_000, undefined, 100, 'caylak', caps.length < 4 ? ORNEK : null);
  const ids: { id: string; secret: string }[] = [];
  const c = caps.map(() => new C());
  for (let i = 0; i < caps.length; i++) {
    const h = newAccountCredentials();
    await createAccount(acc.store(h.id), h.id, h.secret);
    await accountRequest(acc.store(h.id), 'put', h.secret, { profile: { kp }, baseRev: 0 });
    ids.push(h);
  }
  c.forEach((x, i) => room.join(x, `Örnek ${i + 1}`, { caps: caps[i] }, bilet[i]));
  c.forEach((x, i) => room.markAccount(x, { id: ids[i].id }));
  expect(room.game).toBeTruthy();
  const rec = async (i: number) => (await acc.store(ids[i].id).load())!;
  return { room, c, ids, acc, biten, rec };
}
/** 0. koltuk bir eli okeyle, birini çift okeyle, birini Çift Eli'nde çift okeyle bitirmiş olarak oyun biter. */
function bitir(room: Room) {
  const s = room.game!.state;
  const z = [0, 0, 0, 0];
  const el = { contractName: 'x', winner: 0, multiplier: 1, penalties: z, extras: z, deltas: z };
  s.history = [
    { ...el, roundIndex: 0, finishType: 'okey' },
    { ...el, roundIndex: 1, finishType: 'ciftOkey' },
    { ...el, roundIndex: 2, finishType: 'ciftOkey', ciftEli: true },
  ];
  s.phase = 'gameOver';
  const r = room as unknown as { broadcast(e: unknown[]): void; payOut(): void };
  r.broadcast([]);
  r.payOut();
}

describe('Maç Ara: okeyle bitiş ödülü', () => {
  it.each([4, 1])('%i gerçek oyuncu: tutar doğru, posta kutusuna bir kez yazılır', async (n) => {
    const d = await mac(Array.from({ length: n }, () => YENI));
    bitir(d.room);
    const odul = okeyReward(3, 2, 1);
    expect(odul.kp).toBe(50 + 150 + 250);
    expect(d.c[0].of('state').at(-1)).toMatchObject({ okeyMail: odul.kp, okeyXp: odul.xp, ciftOkey: 2, ciftEliOkey: 1 });
    if (n > 1) expect(d.c[1].of('state').at(-1)!.okeyMail).toBe(0);
    expect(d.biten).toHaveLength(n); // kadro koltuğuna ödül yazılmaz
    const { id, ...game } = d.biten.find((x) => x.id === d.ids[0].id)!;
    const st = d.acc.store(id);
    for (let i = 0; i < 2; i++) await onlineGameDone(st, id, { peer: async () => null } as never, Date.now(), game);
    expect((await d.rec(0)).mail!.items!.map((x) => x.kp)).toEqual([odul.kp]);
  });

  it('eski istemci: alan gelmez, posta da yazılmaz (KP\'yi kendisi ekler, iki kez ödenmez)', async () => {
    const d = await mac([[], YENI, YENI, YENI]);
    bitir(d.room);
    expect(d.c[0].of('state').at(-1)).not.toHaveProperty('okeyMail');
    expect(d.biten.find((x) => x.id === d.ids[0].id)!.mail).toBeUndefined();
  });
});

describe('Maç Ara: hediye', () => {
  it('gider, KP bedeli hesapta düşer; KP yetmezse yanıt nedenle gelir', async () => {
    const d = await mac([YENI, YENI, YENI, YENI], 200);
    d.room.handle(d.c[0], { t: 'gift', to: 1, id: 'gul' });
    await bekle();
    expect(d.c[0].of('giftPaid')).toMatchObject([{ id: 'gul', kp: 150 }]);
    expect(d.c.map((x) => x.of('gift').length)).toEqual([1, 1, 1, 1]);
    expect((await d.rec(0)).giftDebits).toMatchObject([{ kp: 150 }]);
    expect((await d.rec(1)).giftDebits).toBeUndefined();
    d.room.handle(d.c[0], { t: 'gift', to: 1, id: 'gul' });
    await bekle();
    expect(d.c[0].of('giftNo')).toMatchObject([{ reason: 'kp' }]);
  });

  it('"Hediyeleri kapat" diyene ve eski istemciye gitmez, KP düşmez', async () => {
    const d = await mac([YENI, YENI, [], YENI]);
    d.room.handle(d.c[1], { t: 'giftPref', off: true });
    for (const to of [1, 2]) d.room.handle(d.c[0], { t: 'gift', to, id: 'cay' });
    await bekle();
    expect(d.c[0].of('giftNo').map((m) => [m.to, m.reason])).toEqual([[1, 'kapali'], [2, 'kapali']]);
    expect(d.c.flatMap((x) => x.of('gift'))).toEqual([]);
    expect((await d.rec(0)).giftDebits).toBeUndefined();
    // aynı oyuncu yeniden bağlanınca tercihini yeniden bildirir; kapalıysa yine gitmez
    d.room.rejoin(d.c[1], d.c[1].of('joined')[0].token, YENI);
    d.room.handle(d.c[1], { t: 'giftPref', off: true });
    d.room.handle(d.c[0], { t: 'gift', to: 1, id: 'cay' });
    await bekle();
    expect(d.c[0].of('giftNo')).toHaveLength(3);
  });

  it('tercih girişle gelir: ayrıca bildirim hiç ulaşmasa da "Hediyeleri kapat" geçerli; yeniden bağlanınca da', async () => {
    const d = await mac([YENI, KAPALI, YENI, YENI]);
    const gonder = async () => {
      d.room.handle(d.c[0], { t: 'gift', to: 1, id: 'cay' });
      await bekle();
      return d.c[0].of('giftNo').at(-1)?.reason;
    };
    expect(await gonder()).toBe('kapali');
    const token = d.c[1].of('joined')[0].token;
    d.room.disconnect(d.c[1]);
    d.room.rejoin(d.c[1], token, KAPALI);
    expect(await gonder()).toBe('kapali');
    expect(d.c.flatMap((x) => x.of('gift'))).toEqual([]);
    expect((await d.rec(0)).giftDebits).toBeUndefined();
    // kapalıyken bağlanan, masada açınca alır; yeniden kapatınca almaz
    d.room.handle(d.c[1], { t: 'giftPref', off: false });
    await gonder();
    expect(d.c[1].of('gift')).toHaveLength(1);
    d.room.handle(d.c[1], { t: 'giftPref', off: true });
    await gonder();
    expect(d.c[1].of('gift')).toHaveLength(1);
  });

  it('girişte tercihini bildirmeyen eski istemci: bildirene dek hediye gitmez ve KP düşmez, bildirince gider', async () => {
    const d = await mac([YENI, [CAP_OKEY_MAIL, CAP_GIFT], YENI, YENI]);
    d.room.handle(d.c[0], { t: 'gift', to: 1, id: 'cay' });
    await bekle();
    expect(d.c[0].of('giftNo')).toMatchObject([{ reason: 'bekle' }]);
    expect(d.c[1].of('gift')).toEqual([]);
    expect((await d.rec(0)).giftDebits).toBeUndefined();
    d.room.handle(d.c[1], { t: 'giftPref', off: false });
    d.room.handle(d.c[0], { t: 'gift', to: 1, id: 'cay' });
    await bekle();
    expect(d.c[1].of('gift')).toHaveLength(1);
  });

  it('sıklık sınırı işler: fazlası yanıtlanır, KP düşmez', async () => {
    const d = await mac([YENI, YENI, YENI, YENI]);
    for (let i = 0; i <= GIFT_RATE.max; i++) {
      d.room.handle(d.c[0], { t: 'gift', to: 1, id: 'cay' });
      await bekle();
    }
    expect(d.c[0].of('giftPaid')).toHaveLength(GIFT_RATE.max);
    expect(d.c[0].of('giftNo')).toMatchObject([{ reason: 'bekle' }]);
  });

  it('eşleşme kadrosu koltuğuna gider, yanıt gerçek oyuncuyla aynı biçimdedir', async () => {
    const alanlar = async (d: Awaited<ReturnType<typeof mac>>) => {
      d.room.handle(d.c[0], { t: 'gift', to: 1, id: 'cay' });
      await bekle();
      return d.c[0].msgs.filter((m) => m.t.startsWith('gift')).map((m) => ({ ...m, ...('key' in m ? { key: 'x' } : {}) }));
    };
    const kadro = await alanlar(await mac([YENI]));
    expect(kadro.map((m) => m.t)).toEqual(['giftPaid', 'gift']);
    expect(kadro).toEqual(await alanlar(await mac([YENI, YENI, YENI, YENI])));
  });
});
