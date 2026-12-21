import { describe, expect, it } from 'vitest';
import { CAP_OKEY_MAIL, CIFT_ELI_OKEY_KP, type Client, type GameOverResult, Room, type ServerMsg, accountRequest, addOkeyMail, ciftOkeyCard, createAccount, memoryAccounts, newAccountCredentials, okeyReward, onlineGameDone } from '../src';

// Çift Eli'nde çift okey (kullanıcı seçimi "Görünüm + ek ödül"): çift okey payı 100 → 200 (el toplamı 250), XP aynı, rozet mor.
class FC implements Client {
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
type Win = [number, 'normal' | 'okey' | 'ciftOkey', boolean?];
type Inner = { broadcast(e: unknown[]): void; payOut(): void };

function play(wins: Win[], caps: string[] = [CAP_OKEY_MAIL]) {
  const room = new Room('CELI', 'solo', 'classic', T);
  const c = new FC();
  room.join(c, 'Ali', { caps });
  const id = newAccountCredentials().id;
  room.markAccount(c, { id });
  const calls: GameOverResult[][] = [];
  room.onGameOver = (rs) => calls.push(rs);
  room.start();
  const s = room.game!.state;
  const z = [0, 0, 0, 0];
  s.history = wins.map(([winner, finishType, ciftEli], roundIndex) => ({ roundIndex, contractName: 'x', winner, finishType, multiplier: 1, penalties: z, extras: z, deltas: z, ...(ciftEli ? { ciftEli: true } : {}) }));
  s.phase = 'gameOver';
  (room as unknown as Inner).broadcast([]);
  (room as unknown as Inner).payOut();
  room.dispose();
  return { st: c.state(), r: calls[0]?.[0], player: s.players[0] };
}

describe('Çift Eli çift okey ödülü', () => {
  it('tutar: el başına 250 KP (50 + 200), XP 80; normal çift okey 150 kalır', () => {
    expect(CIFT_ELI_OKEY_KP).toBe(200);
    expect(okeyReward(1, 1, 1)).toEqual({ kp: 250, xp: 80 });
    expect(okeyReward(1, 1)).toEqual({ kp: 150, xp: 80 });
    expect(okeyReward(3, 2, 1)).toEqual({ kp: 3 * 50 + 100 + 200, xp: 30 + 160 });
    expect(okeyReward(1, 1, 5)).toEqual({ kp: 250, xp: 80 }); // eli, cifts'i aşamaz
  });

  it('oyun sonu: okeyMail 250, ciftEliOkey 1, rozet mor; posta mesajı Çift Eli diyor', () => {
    const { st, r, player } = play([[0, 'ciftOkey', true], [1, 'okey']]);
    expect(st).toMatchObject({ okeyMail: 250, okeyXp: 80, ciftOkey: 1, ciftEliOkey: 1 });
    expect(r.mor).toBe(true);
    expect(r.mail).toMatchObject({ okeys: 1, cifts: 1, eli: 1 });
    expect(player.ciftOkeyMor).toBe(player.ciftOkey);
    const m = addOkeyMail({ secretHash: '', profile: null, rev: 0, createdAt: 0, updatedAt: 0 }, r.mail!, 1).mail!.items![0];
    expect(m).toMatchObject({ kp: 250, text: "Online oyunda Çift Eli'nde 1 eli çift okeyle bitirdin: 250 KP kazandın." });
  });

  it('normal çift okey: mor yok, ciftEliOkey yok (bugünkü gibi)', () => {
    const { st, r, player } = play([[0, 'ciftOkey']]);
    expect(st).toMatchObject({ okeyMail: 150, okeyXp: 80, ciftOkey: 1 });
    expect(st).not.toHaveProperty('ciftEliOkey');
    expect(r.mor).toBeUndefined();
    expect(player.ciftOkeyMor).toBeUndefined();
  });

  it('aynı oyunda ikisi: rozet tek, mor kazanır; KP 150 + 250', () => {
    const { st, r } = play([[0, 'ciftOkey'], [0, 'ciftOkey', true]]);
    expect(st).toMatchObject({ okeyMail: 400, okeyXp: 160, ciftOkey: 2, ciftEliOkey: 1 });
    expect(r.mor).toBe(true);
  });

  it('eski istemci (posta kutusunu bilmeyen): alan gelmez; rozet yine hesaba yazılır', () => {
    const { st, r } = play([[0, 'ciftOkey', true]], []);
    expect(st).not.toHaveProperty('okeyMail');
    expect(st).not.toHaveProperty('ciftEliOkey');
    expect(r.mor).toBe(true);
  });

  it('hesap: mor rozet 7 gün; sonraki normal çift okey süreyi uzatır, mor kendi bitişinde kalır; profil ve kart taşır', async () => {
    const accounts = memoryAccounts();
    const { id, secret } = newAccountCredentials();
    const st = accounts.store(id);
    const t0 = 1_800_000_000_000;
    await createAccount(st, id, secret, t0);
    const peer = { peer: async () => ({ ok: false }) } as never;
    await onlineGameDone(st, id, peer, t0, { hands: 1, place: 1, okeys: 1, cifts: 1, mor: true });
    let rec = (await st.load())!;
    expect(rec.ciftOkeyMor).toBe(t0 + 7 * 86_400_000);
    const g = (await accountRequest(st, 'get', secret, null, t0 + 1000)).body as { ciftOkey?: number; ciftOkeyMor?: number };
    expect(g.ciftOkeyMor).toBe(rec.ciftOkeyMor);
    const t1 = t0 + 2 * 86_400_000;
    await onlineGameDone(st, id, peer, t1, { hands: 1, place: 1, okeys: 1, cifts: 1 });
    rec = (await st.load())!;
    expect(rec.ciftOkey).toBe(t1 + 7 * 86_400_000);
    expect(rec.ciftOkeyMor).toBe(t0 + 7 * 86_400_000);
    // kart: mor bitince yalnız rozet
    const card: { level: number; ciftOkey?: number; ciftOkeyMor?: number } = { level: 1 };
    expect(ciftOkeyCard(rec.ciftOkey, card, t1, rec.ciftOkeyMor)).toMatchObject({ ciftOkey: rec.ciftOkey, ciftOkeyMor: rec.ciftOkeyMor });
    expect(ciftOkeyCard(rec.ciftOkey, card, t0 + 8 * 86_400_000, rec.ciftOkeyMor)).not.toHaveProperty('ciftOkeyMor');
    expect(ciftOkeyCard(rec.ciftOkey, card, t0 + 8 * 86_400_000, rec.ciftOkeyMor)).toHaveProperty('ciftOkey');
  });
});
