import { describe, expect, it } from 'vitest';
import { CAP_OKEY_MAIL, CIFT_OKEY, type Client, type GameOverResult, OKEY_KP, Room, type RoomSnapshot, type ServerMsg, accountRequest, memoryAccounts, newAccountCredentials, onlineGameDone, okeyReward, postaTake, routeAccountApi } from '../src';

/** Okeyle bitiş ödülü: online oyun bitince, okeyle bitirilen el başına 50 KP, posta kutusuna tek mesaj. */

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
const T = { scale: 0.001, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };
type Win = [number, 'normal' | 'okey' | 'ciftOkey'];
const WINS: Win[] = [[0, 'okey'], [1, 'ciftOkey'], [0, 'ciftOkey'], [0, 'normal'], [2, 'okey'], [3, 'okey']];

function setup() {
  const room = new Room('OKEY', 'solo', 'classic', T);
  const c = [0, 1, 2].map(() => new FakeClient());
  // 0: yeni istemci + hesap · 1: eski istemci + hesap · 2: yeni istemci, hesabı doğrulanmadı · 3: bot
  room.join(c[0], 'Ali', { caps: [CAP_OKEY_MAIL] });
  room.join(c[1], 'Banu');
  room.join(c[2], 'Cem', { caps: [CAP_OKEY_MAIL] });
  const ids = [0, 1].map((i) => {
    const id = newAccountCredentials().id;
    room.markAccount(c[i], { id });
    return id;
  });
  const calls: GameOverResult[][] = [];
  room.onGameOver = (rs) => calls.push(rs);
  room.start();
  return { room, c, ids, calls };
}
type Inner = { broadcast(e: unknown[]): void; payOut(): void };
/** Oyunu verilen el sonuçlarıyla bitmiş say: önce yayın, sonra sayım (hamle yolundaki sıra). */
function endGame(room: Room, wins: Win[] = WINS) {
  const s = room.game!.state;
  const z = [0, 0, 0, 0];
  s.history = wins.map(([winner, finishType], roundIndex) => ({ roundIndex, contractName: 'x', winner, finishType: finishType as (typeof s.history)[0]['finishType'], multiplier: 1, penalties: z, extras: z, deltas: z }));
  s.phase = 'gameOver';
  (room as unknown as Inner).broadcast([]);
  (room as unknown as Inner).payOut();
}

describe('okeyle bitiş ödülü: oda', () => {
  it('yalnız hesabı doğrulanmış ve kutuyu bilen oyuncuya; oyun sonu durumu tutarı taşır', () => {
    const { room, c, ids, calls } = setup();
    expect(c[0].state()).not.toHaveProperty('okeyMail');
    endGame(room);
    expect(c.map((x) => x.state().okeyMail)).toEqual([2 * OKEY_KP + CIFT_OKEY.kp, undefined, undefined]);
    expect(c.map((x) => x.state().okeyXp)).toEqual([110, undefined, undefined]);
    const [a, b] = calls[0];
    expect(a).toMatchObject({ id: ids[0], okeys: 2, hands: 6 });
    expect(a.mail).toEqual({ id: expect.stringMatching(/^o:.{8,}/), okeys: 2, cifts: 1 });
    expect(b).toMatchObject({ id: ids[1], okeys: 1 });
    expect(b).not.toHaveProperty('mail');
    room.dispose();
  });

  it('okeyle bitiş yoksa alan 0, mesaj yok; yeni oyunda sıfırdan sayılır', () => {
    const { room, c, calls } = setup();
    endGame(room, [[0, 'normal'], [1, 'okey']]);
    expect(c[0].state()).toMatchObject({ okeyMail: 0, okeyXp: 0 });
    expect(c[0].state()).not.toHaveProperty('ciftOkey');
    expect(calls[0][0]).not.toHaveProperty('mail');
    room.start();
    endGame(room, [[0, 'okey']]);
    expect(c[0].state()).toMatchObject({ okeyMail: 50, okeyXp: 30 });
    expect(c[0].state()).not.toHaveProperty('ciftOkey');
    expect(calls[1][0].mail).toBeTruthy();
    room.dispose();
  });

  it('kayıttan dönen odada: sonuç sonradan değişmez, ikinci kez bildirilmez; kopan oyuncu geri gelince tutarı görür', () => {
    const { room, c, ids, calls } = setup();
    const token = (c[0].msgs.find((m) => m.t === 'joined') as { token: string }).token;
    room.disconnect(c[0]);
    endGame(room);
    expect(calls[0].find((r) => r.id === ids[0])?.mail).toBeTruthy();
    const back = Room.restore(JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot, T)!;
    const again: GameOverResult[][] = [];
    back.onGameOver = (rs) => again.push(rs);
    const a = new FakeClient();
    back.rejoin(a, token, [CAP_OKEY_MAIL]);
    expect(a.state().okeyMail).toBe(200);
    (back as unknown as Inner).payOut();
    expect(again).toEqual([]);
    room.dispose();
    back.dispose();
  });

  it('yeteneği kayıtta durur: oyun bitmeden yeniden başlayan sunucuda kopuk oyuncu da ödülünü alır', () => {
    const { room, ids } = setup();
    const back = Room.restore(JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot, T)!;
    const got: GameOverResult[][] = [];
    back.onGameOver = (rs) => got.push(rs);
    endGame(back);
    expect(got[0].find((r) => r.id === ids[0])?.mail).toBeTruthy();
    room.dispose();
    back.dispose();
  });

  it('oyundan çıkan almaz; aynı hesap iki koltukta bir kez', () => {
    const { room, c, ids, calls } = setup();
    room.markAccount(c[2], { id: ids[0] });
    endGame(room);
    expect(c.map((x) => x.state().okeyMail)).toEqual([200, undefined, undefined]);
    expect(calls[0].filter((r) => r.mail).length).toBe(1);
    room.start();
    room.leave(c[0]);
    endGame(room);
    expect(calls[1].some((r) => r.id === ids[1])).toBe(true);
    expect(c[2].state().okeyMail).toBe(50); // artık yalnız kendi koltuğu
    room.dispose();
  });
});

describe('okeyle bitiş ödülü: kopan oyuncu', () => {
  /** 0. koltuğun son taşı okey, sırası onda: hamleyi kim yaparsa el okeyle biter. */
  function lastJoker(room: Room) {
    const s = room.game!.state;
    const all = [...s.deck, ...s.players.flatMap((p) => p.hand)];
    const joker = all.find((t) => t.joker)!;
    s.players[0].hand = [joker];
    s.players[0].opened = true;
    s.players[0].openedThisTurn = false;
    s.current = 0;
    s.phase = 'action';
    return joker;
  }
  const finish = (room: Room) => {
    const s = room.game!.state;
    expect(s.history.at(-1)).toMatchObject({ winner: 0, finishType: 'okey' });
    s.phase = 'gameOver';
    (room as unknown as Inner).broadcast([]);
    (room as unknown as Inner).payOut();
  };
  type Auto = { autoPlay(seat: number): void };

  it('yerine botun bitirdiği el ödülsüz (kayıttan geçse de); dönen oyuncu 0 görür, kendi bitirdiği sayılır', () => {
    for (const reboot of [false, true]) {
      const { room, c } = setup();
      const token = (c[0].msgs.find((m) => m.t === 'joined') as { token: string }).token;
      room.disconnect(c[0]);
      lastJoker(room);
      (room as unknown as Auto).autoPlay(0);
      const r = reboot ? Room.restore(JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot, T)! : room;
      const got: GameOverResult[][] = [];
      r.onGameOver = (x) => got.push(x);
      const a = new FakeClient();
      r.rejoin(a, token, [CAP_OKEY_MAIL]);
      finish(r);
      expect(a.state().okeyMail).toBe(0);
      expect(got[0][0]).toMatchObject({ okeys: 1 });
      expect(got[0][0]).not.toHaveProperty('mail');
      room.dispose();
      r.dispose();
    }
  });

  it('kendi bitirdiği elden sonra kopan ödülünü alır; bağlıyken süresi dolanın eli de sayılır', () => {
    for (const auto of [false, true]) {
      const { room, c, calls } = setup();
      const joker = lastJoker(room);
      if (auto) (room as unknown as Auto).autoPlay(0);
      else room.handle(c[0], { t: 'act', action: { type: 'discard', tileId: joker.id } });
      room.disconnect(c[0]);
      finish(room);
      expect(calls[0][0].mail?.okeys).toBe(1);
      room.dispose();
    }
  });
});

describe('okeyle bitiş ödülü: hesap', () => {
  const env = { peer: async () => null } as never;
  async function account() {
    const accounts = memoryAccounts();
    const r = await routeAccountApi('POST', '/v1/account', null, null, (x) => accounts.store(x));
    const [id, secret] = String((r!.body as { token: string }).token).split('.');
    return { store: accounts.store(id), id, secret };
  }

  it('tutar: el başına 50, bozuk sayı 0', () => {
    expect([0, 2, 15, -1, NaN, 99].map((n) => okeyReward(n).kp)).toEqual([0, 100, 750, 0, 0, 1000]);
  });

  it('tek mesaj yazılır; aynı bildirim ikinci kez gelirse ne ödül ne oyun sayılır', async () => {
    const { store, id } = await account();
    const game = { hands: 5, place: 1, okeys: 2, mail: { id: 'o:abc', okeys: 2 } };
    await onlineGameDone(store, id, env, Date.now(), game);
    await onlineGameDone(store, id, env, Date.now(), game);
    const rec = (await store.load())!;
    expect(rec.mail!.items).toMatchObject([{ id: 'o:abc', k: 'bilgi', kp: 100 }]);
    expect(rec.referral!.online).toBe(1);
    await onlineGameDone(store, id, env, Date.now(), { hands: 5, place: 1, okeys: 2 }); // eski istemci: yalnız sayaç
    const after = (await store.load())!;
    expect(after.mail!.items!.length).toBe(1);
    expect(after.referral!.online).toBe(2);
  });

  it('ödül bir kez alınır: fiş, KP buluta yazılınca kapanır', async () => {
    const { store, id, secret } = await account();
    await onlineGameDone(store, id, env, Date.now(), { hands: 5, place: 2, okeys: 1, mail: { id: 'o:x', okeys: 1 } });
    const deps = { general: async () => null };
    expect((await postaTake(store, secret, { id: 'o:x' }, deps)).body).toEqual({ receipt: { id: 'o:x', kp: 50 } });
    const put = await accountRequest(store, 'put', secret, { profile: { kp: 50, grantsDone: ['o:x'] }, baseRev: (await store.load())!.rev });
    expect(put.status).toBe(200);
    expect((await postaTake(store, secret, { id: 'o:x' }, deps)).body).toMatchObject({ already: true });
  });
});
