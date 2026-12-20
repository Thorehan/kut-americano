import { describe, expect, it } from 'vitest';
import { CAP_OKEY_MAIL, CIFT_OKEY, CUSTOM_BASE, type Client, type GameOverResult, OKEY_KP, OKEY_XP, Room, type RoomSnapshot, type ServerMsg, accountRequest, ciftOkeyCard, ciftOkeyEnd, ciftOkeyOn, memoryAccounts, newAccountCredentials, okeyReward, onlineGameDone, presenceInfo, regCard, routeAccountApi } from '../src';

/** Çift okeyle bitiş: ek KP/XP ve sunucunun verdiği haftalık rozet. */

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  last<K extends ServerMsg['t']>(t: K) {
    return this.msgs.filter((m) => m.t === t).at(-1) as Extract<ServerMsg, { t: K }>;
  }
}
const T = { scale: 0.001, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };
const WEEK = 7 * 86_400_000;
const card = { level: 3, badges: 1, games: 5, wins: 2 };
type Win = [number, 'normal' | 'okey' | 'ciftOkey'];
type Inner = { broadcast(e: unknown[]): void; payOut(): void; awayWins: number[] };

function setup(look: { card?: unknown; ciftOkey?: number } = {}) {
  const room = new Room('CIFT', 'solo', 'classic', T);
  const c = [0, 1, 2].map(() => new FakeClient());
  // 0: yeni istemci + hesap · 1: eski istemci + hesap · 2: hesabı doğrulanmadı · 3: bot
  room.join(c[0], 'Ali', { ...look, caps: [CAP_OKEY_MAIL] });
  room.join(c[1], 'Banu');
  room.join(c[2], 'Cem', { caps: [CAP_OKEY_MAIL] });
  const ids = [0, 1].map((i) => {
    const id = newAccountCredentials().id;
    room.markAccount(c[i], { id });
    return id;
  });
  const calls: GameOverResult[][] = [];
  room.onGameOver = (rs) => calls.push(rs);
  return { room, c, ids, calls };
}
function endGame(room: Room, wins: Win[], custom = false) {
  const s = room.game!.state;
  const z = [0, 0, 0, 0];
  s.history = wins.map(([winner, finishType], roundIndex) => ({ roundIndex, contractName: 'x', winner, finishType, multiplier: 1, penalties: z, extras: z, deltas: z }) as (typeof s.history)[0]);
  if (custom) s.contractOrder = [CUSTOM_BASE];
  s.phase = 'gameOver';
  (room as unknown as Inner).broadcast([]);
  (room as unknown as Inner).payOut();
}
const marks = (c: FakeClient) => c.last('state').view.players.map((p) => !!p.ciftOkey);

describe('çift okey: tutar ve süre', () => {
  it('tek okey 50 KP + 30 XP; çift okey toplam 150 KP + 80 XP (30 üstüne binmez); tek ödül tavanı 1000', () => {
    expect(okeyReward(0, 0)).toEqual({ kp: 0, xp: 0 });
    expect(okeyReward(1, 0)).toEqual({ kp: 50, xp: 30 });
    expect(okeyReward(2, 1)).toEqual({ kp: 200, xp: 110 });
    expect(okeyReward(1, 1)).toEqual({ kp: 150, xp: 80 });
    expect(okeyReward(3, 2)).toEqual({ kp: 3 * OKEY_KP + 2 * CIFT_OKEY.kp, xp: OKEY_XP + 2 * CIFT_OKEY.xp });
    expect(okeyReward(1, 5)).toEqual(okeyReward(1, 1)); // çift okey, okeyden çok olamaz
    expect(okeyReward(20, 20).kp).toBe(1000);
  });

  it('süre 7 gün; bitince rozet yok, kartta kalan değer silinir', () => {
    const until = ciftOkeyEnd(1000);
    expect(until).toBe(1000 + WEEK);
    expect(ciftOkeyOn(until, until - 1)).toBe(until);
    expect(ciftOkeyOn(until, until)).toBeUndefined();
    expect(ciftOkeyOn('9', 0)).toBeUndefined();
    const c = { ciftOkey: 5 };
    expect(ciftOkeyCard(until, c, 2000)).toEqual({ ciftOkey: until });
    expect(ciftOkeyCard(undefined, c, 1)).toEqual({});
  });
});

describe('çift okey: oda', () => {
  it('oyun bitince hesaba bildirilir, rozet aynı yayında masada; tek okeyle biten almaz', () => {
    const { room, c, ids, calls } = setup();
    room.start();
    expect(marks(c[0])).toEqual([false, false, false, false]);
    endGame(room, [[0, 'ciftOkey'], [0, 'ciftOkey'], [0, 'okey'], [1, 'okey'], [2, 'ciftOkey'], [3, 'ciftOkey']]);
    expect(c[0].last('state')).toMatchObject({ okeyMail: 350, okeyXp: 190, ciftOkey: 2 });
    expect(marks(c[0])).toEqual([true, false, false, false]);
    expect(calls).toHaveLength(1);
    expect(calls[0].map((r) => [r.id, r.cifts])).toEqual([[ids[0], 2], [ids[1], undefined]]);
    expect(calls[0][0].mail).toMatchObject({ okeys: 3, cifts: 2 });
    room.dispose();
  });

  it('eski istemci: rozet kazanılır, posta kutusuna yazılmaz', () => {
    const { room, c, calls } = setup();
    room.start();
    endGame(room, [[1, 'ciftOkey']]);
    expect(calls[0][1]).toMatchObject({ cifts: 1 });
    expect(calls[0][1]).not.toHaveProperty('mail');
    expect(c[1].last('state')).not.toHaveProperty('ciftOkey');
    expect(c[1].last('state')).not.toHaveProperty('okeyXp');
    expect(c[0].last('state').okeyMail).toBe(0);
    expect(c[0].last('state')).not.toHaveProperty('ciftOkey');
    room.dispose();
  });

  it('almayanlar: özel elli oyun, masadan çıkan, kopukken yerine botun bitirdiği', () => {
    for (const how of ['ozel', 'cikti', 'kopuk'] as const) {
      const { room, c, ids, calls } = setup();
      room.start();
      if (how === 'cikti') room.leave(c[0]);
      if (how === 'kopuk') {
        room.disconnect(c[0]);
        (room as unknown as Inner).awayWins.push(0);
      }
      endGame(room, [[0, 'ciftOkey']], how === 'ozel');
      expect(calls.flat().find((r) => r.id === ids[0])?.cifts, how).toBeUndefined();
      expect(marks(c[1]).some(Boolean), how).toBe(false);
      room.dispose();
    }
  });

  it('hesaptaki rozet lobide ve masada; süresi geçen ve istemcinin gönderdiği görünmez', () => {
    const fake = Date.now() + WEEK;
    const { room, c } = setup({ card: { ...card, ciftOkey: fake }, ciftOkey: fake });
    expect(JSON.stringify(c.map((x) => x.msgs))).not.toContain('ciftOkey');
    const until = Date.now() + 1000;
    room.markAccount(c[1], { ciftOkey: until });
    room.markAccount(c[2], { ciftOkey: Date.now() - 1 });
    expect(c[0].last('lobby').lobby.seats.map((s) => s?.ciftOkey)).toEqual([undefined, until, undefined, undefined]);
    room.start();
    expect(marks(c[1])).toEqual([true, false, false, false]); // kendi koltuğu ilk sırada
    expect(marks(c[0])).toEqual([false, true, false, false]);
    room.dispose();
  });

  it('kayıttan dönen odada rozet durur, oyun ikinci kez bildirilmez', () => {
    const { room, c } = setup();
    room.start();
    endGame(room, [[0, 'ciftOkey']]);
    const token = c[0].last('joined').token;
    const back = Room.restore(JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot, T)!;
    const again: GameOverResult[][] = [];
    back.onGameOver = (rs) => again.push(rs);
    const a = new FakeClient();
    back.rejoin(a, token, [CAP_OKEY_MAIL]);
    expect(a.last('state')).toMatchObject({ okeyMail: 150, okeyXp: 80, ciftOkey: 1 });
    expect(marks(a)[0]).toBe(true);
    (back as unknown as Inner).payOut();
    expect(again).toEqual([]);
    room.dispose();
    back.dispose();
  });
});

describe('çift okey: hesap', () => {
  const env = { peer: async () => null } as never;
  const win = (mail: string) => ({ hands: 5, place: 1, okeys: 2, cifts: 1, mail: { id: mail, okeys: 2, cifts: 1 } });
  async function account() {
    const accounts = memoryAccounts();
    const r = await routeAccountApi('POST', '/v1/account', null, null, (x) => accounts.store(x));
    const [id, secret] = String((r!.body as { token: string }).token).split('.');
    return { store: accounts.store(id), id, secret };
  }
  const body = async (a: Awaited<ReturnType<typeof account>>, op: 'get' | 'tester', now: number) => (await accountRequest(a.store, op, a.secret, null, now)).body as { ciftOkey?: number };

  it('tek mesaj ve 7 günlük rozet aynı bildirimle; tekrar gelen bildirim süreyi uzatmaz, yeni oyun o günden 7 gün', async () => {
    const a = await account();
    const t = Date.now();
    await onlineGameDone(a.store, a.id, env, t, win('o:1'));
    expect((await a.store.load())!.mail!.items).toMatchObject([{ kp: 200, text: 'Online oyunda 1 eli okeyle, 1 eli çift okeyle bitirdin: 200 KP kazandın.' }]);
    await onlineGameDone(a.store, a.id, env, t + 5000, win('o:1'));
    for (const op of ['get', 'tester'] as const) expect((await body(a, op, t + 10)).ciftOkey).toBe(t + WEEK);
    await onlineGameDone(a.store, a.id, env, t + 86_400_000, win('o:2'));
    expect((await body(a, 'get', t + 86_400_001)).ciftOkey).toBe(t + 86_400_000 + WEEK);
    expect(await body(a, 'get', t + 86_400_000 + WEEK)).not.toHaveProperty('ciftOkey');
  });

  it('istemci yazamaz: karttaki ve profildeki değer yok sayılır; arkadaşa giden kart hesaptaki süreyi taşır', async () => {
    const a = await account();
    const t = Date.now();
    const put = async (now: number) => accountRequest(a.store, 'put', a.secret, { profile: { ciftOkey: t * 2 }, card: { name: 'Ali', ...card, ciftOkey: t * 2 }, baseRev: (await a.store.load())!.rev }, now);
    expect((await put(t)).body).not.toHaveProperty('ciftOkey');
    expect((await a.store.load())!.card).not.toHaveProperty('ciftOkey');
    await onlineGameDone(a.store, a.id, env, t, win('o:1'));
    expect((await a.store.load())!.card!.ciftOkey).toBe(t + WEEK);
    expect((await put(t + 1)).body).toMatchObject({ ciftOkey: t + WEEK });
    const rec = (await a.store.load())!;
    expect(presenceInfo(rec, a.id).card!.ciftOkey).toBe(t + WEEK);
    expect(regCard(rec, { name: 'Ali', ...card, ciftOkey: t * 2 })!.ciftOkey).toBe(t + WEEK);
  });
});
