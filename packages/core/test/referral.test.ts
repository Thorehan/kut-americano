import { describe, expect, it } from 'vitest';
import {
  REFERRAL,
  SocialEnv,
  accountRequest,
  applyPeerOp,
  createAccount,
  friendsRequest,
  ipDigest,
  memoryAccounts,
  memoryCodes,
  newAccountCredentials,
  onlineGameDone,
  forgetReferral, pruneReferral,
  referralRequest,
  secretMatches,
  socialCleanup,
  type ReferralView,
} from '../src';

const DAY = 86_400_000;
/** 2026-12-08 12:00 UTC */
const T0 = Date.UTC(2026, 11, 8, 12);

function world() {
  const accounts = memoryAccounts();
  const codes = memoryCodes();
  let down = new Set<string>();
  /** Karşı hesabın işlemi de aynı test saatini görür. */
  let clock = T0;
  const env: SocialEnv = {
    peer: async (id, op) => {
      if (down.has(id)) throw new Error('ulaşılamadı');
      return applyPeerOp(accounts.store(id), op, clock);
    },
    codes,
  };
  const users = new Map<string, { id: string; secret: string }>();
  /** created: hesabın açıldığı an. */
  async function user(name: string, created = T0, games = 1) {
    const { id, secret } = newAccountCredentials();
    await createAccount(accounts.store(id), id, secret, created);
    await accountRequest(accounts.store(id), 'put', secret, { profile: { name }, baseRev: 0, card: { name, level: 3, badges: 1, games, wins: 0 } }, created);
    users.set(name, { id, secret });
    return name;
  }
  const u = (name: string) => users.get(name)!;
  async function friends(name: string, now = T0) {
    return (await friendsRequest(accounts.store(u(name).id), u(name).id, u(name).secret, 'list', null, env, secretMatches, now)).body as {
      code: string;
      friends: { ref: string; card: { name: string } }[];
      referral: ReferralView;
    };
  }
  async function claim(name: string, code: string, now = T0, ip?: string) {
    clock = now;
    return referralRequest(accounts.store(u(name).id), u(name).id, u(name).secret, 'claim', { code }, env, secretMatches, ip, now);
  }
  async function games(name: string, n: number, now = T0) {
    clock = now;
    for (let i = 0; i < n; i++) await onlineGameDone(accounts.store(u(name).id), u(name).id, env, now);
  }
  async function profile(name: string) {
    return (await accountRequest(accounts.store(u(name).id), 'get', u(name).secret, null)).body as { grants?: { id: string; kp: number; text: string }[] };
  }
  async function ack(name: string, ids: string[]) {
    return referralRequest(accounts.store(u(name).id), u(name).id, u(name).secret, 'ack', { ids }, env, secretMatches);
  }
  /** Davet edebilecek (7 günlük, 3 online oyun bitirmiş) hesap. */
  async function inviter(name: string) {
    await user(name, T0 - 30 * DAY);
    await games(name, 3, T0 - 20 * DAY);
    return name;
  }
  return { accounts, env, users, u, user, friends, claim, games, profile, ack, inviter, setDown: (ids: string[]) => (down = new Set(ids)) };
}

describe('davet ödülü (§61 Faz B)', () => {
  it('yeni hesap bağlantıyı açar → iki taraf arkadaş, davet bekler; 3 online oyunda iki tarafa ödül', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    await w.user('Ayşe');
    const code = (await w.friends('Kerem 07')).code;
    const r = await w.claim('Ayşe', code, T0 + 60_000);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ state: 'joined', name: 'Kerem 07', friends: true, need: 3, kp: { you: 100, them: 200 } });
    // iki tarafta arkadaş (istek ya da "önce bir oyun bitir" gerekmez)
    expect((await w.friends('Ayşe')).friends.map((f) => f.card.name)).toEqual(['Kerem 07']);
    expect((await w.friends('Kerem 07')).friends.map((f) => f.card.name)).toEqual(['Ayşe']);
    expect((await w.friends('Kerem 07')).referral).toMatchObject({ waiting: 1, month: 0, left: 10, eligible: true });
    expect((await w.friends('Ayşe')).referral.by).toEqual({ name: 'Kerem 07', games: 0 });

    await w.games('Ayşe', 2, T0 + DAY);
    expect((await w.profile('Ayşe')).grants).toBeUndefined();
    expect((await w.profile('Kerem 07')).grants).toBeUndefined();
    expect((await w.friends('Ayşe')).referral.by).toEqual({ name: 'Kerem 07', games: 2 });

    await w.games('Ayşe', 1, T0 + 2 * DAY);
    const inv = (await w.profile('Kerem 07')).grants!;
    const got = (await w.profile('Ayşe')).grants!;
    expect(inv.map((g) => g.kp)).toEqual([REFERRAL.inviterKp]);
    expect(inv[0].text).toContain('Ayşe');
    expect(got.map((g) => g.kp)).toEqual([REFERRAL.inviteeKp]);
    expect(got[0].text).toContain('Kerem 07');
    expect((await w.friends('Kerem 07', T0 + 2 * DAY)).referral).toMatchObject({ waiting: 0, month: 1, left: 9, total: 1 });
    expect((await w.friends('Ayşe')).referral.by).toEqual({ name: 'Kerem 07', games: 3, done: 'paid' });

    // onay: ödül bir daha gelmez; sonraki oyunlar yeniden ödemez
    await w.ack('Kerem 07', [inv[0].id]);
    await w.ack('Ayşe', [got[0].id]);
    await w.games('Ayşe', 3, T0 + 3 * DAY);
    expect((await w.profile('Kerem 07')).grants).toBeUndefined();
    expect((await w.profile('Ayşe')).grants).toBeUndefined();
  });

  it('eski hesap, kendi bağlantın, ikinci davet ve geçersiz kod reddedilir', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    await w.user('Eski', T0 - 8 * DAY);
    await w.user('Ayşe');
    await w.user('Can');
    const code = (await w.friends('Kerem 07')).code;
    const old = await w.claim('Eski', code);
    expect(old.status).toBe(403);
    expect((old.body as { reason: string }).reason).toBe('old');
    expect((await w.claim('Kerem 07', code)).status).toBe(403); // davet eden de eski hesap
    const self = await w.claim('Ayşe', (await w.friends('Ayşe')).code);
    expect((self.body as { reason: string }).reason).toBe('self');
    expect((await w.claim('Ayşe', 'ZZZZZZZZ')).status).toBe(404);
    expect((await w.claim('Ayşe', code)).status).toBe(200);
    const again = await w.claim('Ayşe', (await w.friends('Can')).code);
    expect(again.status).toBe(409);
    expect((again.body as { reason: string }).reason).toBe('already');
    expect((await w.friends('Can')).friends).toEqual([]);
  });

  it('davet eden henüz uygun değilse ödül bekler, uygun olunca gelenin sonraki oyununda ödenir', async () => {
    const w = world();
    await w.user('Yeni Davetçi', T0); // 0 günlük, 0 online oyun
    await w.user('Ayşe', T0);
    const code = (await w.friends('Yeni Davetçi')).code;
    await w.claim('Ayşe', code, T0);
    expect((await w.friends('Yeni Davetçi')).referral.eligible).toBe(false);
    await w.games('Ayşe', 3, T0 + DAY);
    expect((await w.profile('Ayşe')).grants).toBeUndefined();
    expect((await w.friends('Ayşe')).referral.by?.done).toBeUndefined();
    // davet eden 3 online oyun bitirdi ama hesap 7 günlük değil
    await w.games('Yeni Davetçi', 3, T0 + 2 * DAY);
    await w.games('Ayşe', 1, T0 + 3 * DAY);
    expect((await w.profile('Ayşe')).grants).toBeUndefined();
    // 7 gün doldu: gelenin sonraki online oyununda ödenir
    await w.games('Ayşe', 1, T0 + 8 * DAY);
    expect((await w.profile('Ayşe')).grants?.map((g) => g.kp)).toEqual([100]);
    expect((await w.profile('Yeni Davetçi')).grants?.map((g) => g.kp)).toEqual([200]);
  });

  it('ayda 10 ödüllü davet: 11. bekler, gelecek ay ödenir', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    const code = (await w.friends('Kerem 07')).code;
    for (let i = 1; i <= 11; i++) {
      await w.user(`Gelen ${i}`, T0);
      await w.claim(`Gelen ${i}`, code, T0);
      await w.games(`Gelen ${i}`, 3, T0 + DAY);
    }
    expect((await w.profile('Kerem 07')).grants?.length).toBe(10);
    expect((await w.profile('Gelen 11')).grants).toBeUndefined();
    expect((await w.friends('Kerem 07', T0 + DAY)).referral).toMatchObject({ month: 10, left: 0, waiting: 1 });
    // ocak: aylık hak yenilendi
    await w.games('Gelen 11', 1, Date.UTC(2027, 0, 2));
    expect((await w.profile('Gelen 11')).grants?.map((g) => g.kp)).toEqual([100]);
    expect((await w.profile('Kerem 07')).grants?.length).toBe(11);
  });

  it('aynı ağdan ayda en çok 2 ödüllü davet; ağ adresi saklanmaz (yalnız özet)', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    const code = (await w.friends('Kerem 07')).code;
    const ip = await ipDigest('203.0.113.7');
    expect(ip).toMatch(/^[0-9a-f]{16}$/);
    for (let i = 1; i <= 3; i++) {
      await w.user(`Ev ${i}`, T0);
      await w.claim(`Ev ${i}`, code, T0, ip);
      await w.games(`Ev ${i}`, 3, T0 + DAY);
    }
    await w.user('Başka ağ', T0);
    await w.claim('Başka ağ', code, T0, await ipDigest('198.51.100.9'));
    await w.games('Başka ağ', 3, T0 + DAY);
    expect((await w.profile('Ev 3')).grants).toBeUndefined();
    expect((await w.profile('Başka ağ')).grants?.length).toBe(1);
    expect((await w.profile('Kerem 07')).grants?.length).toBe(3);
    const raw = JSON.stringify([...w.accounts.map.values()]);
    expect(raw).not.toContain('203.0.113.7');
  });

  it('toplam 50 tavanı ve 60 günlük süre: ödül yok, kayıt kapanır', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    const code = (await w.friends('Kerem 07')).code;
    const k = w.accounts.map.get(w.u('Kerem 07').id)!;
    k.referral = { ...k.referral!, paid: Array.from({ length: 50 }, (_, i) => ({ id: `x${i}`, at: T0 - 400 * DAY })) };
    await w.user('Ayşe', T0);
    await w.claim('Ayşe', code, T0);
    await w.games('Ayşe', 3, T0 + DAY);
    expect((await w.friends('Ayşe')).referral.by?.done).toBe('cap');
    expect((await w.profile('Ayşe')).grants).toBeUndefined();

    const w2 = world();
    await w2.inviter('Kerem 07');
    await w2.user('Geç', T0);
    await w2.claim('Geç', (await w2.friends('Kerem 07')).code, T0);
    await w2.games('Geç', 3, T0 + 61 * DAY);
    expect((await w2.friends('Geç')).referral.by?.done).toBe('expired');
    expect((await w2.profile('Kerem 07')).grants).toBeUndefined();
  });

  it('davet edene ulaşılamazsa sonraki oyunda yeniden denenir; aynı davet iki kez ödenmez', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    await w.user('Ayşe', T0);
    await w.claim('Ayşe', (await w.friends('Kerem 07')).code, T0);
    w.setDown([w.u('Kerem 07').id]);
    await w.games('Ayşe', 3, T0 + DAY);
    expect((await w.profile('Ayşe')).grants).toBeUndefined();
    w.setDown([]);
    await w.games('Ayşe', 1, T0 + DAY);
    expect((await w.profile('Ayşe')).grants?.length).toBe(1);
    // ağ yinelemesi: davet edenin kaydı aynı daveti bir daha ödemez
    const again = await applyPeerOp(w.accounts.store(w.u('Kerem 07').id), { k: 'refDone', from: w.u('Ayşe').id, card: null }, T0 + DAY);
    expect(again.r).toBe('ok');
    expect((await w.profile('Kerem 07')).grants?.length).toBe(1);
  });

  const sil = (w: ReturnType<typeof world>, name: string) => {
    const { id, secret } = w.u(name);
    return accountRequest(w.accounts.store(id), 'delete', secret, null, T0 + DAY, async (rec) => void (await socialCleanup(rec, id, w.env)));
  };

  it('davetle gelen hesap silinince davet edende adı, kimliği ve ağ özeti kalmaz; ödül ve sayı durur', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    await w.user('Ayşe', T0);
    const ip = (await ipDigest('203.0.113.7'))!;
    await w.claim('Ayşe', (await w.friends('Kerem 07')).code, T0, ip);
    await w.games('Ayşe', 3, T0 + DAY);
    const kerem = w.u('Kerem 07').id;
    expect(JSON.stringify(w.accounts.map.get(kerem))).toContain('Ayşe');
    await sil(w, 'Ayşe');
    const raw = JSON.stringify(w.accounts.map.get(kerem));
    for (const iz of ['Ayşe', w.u('Ayşe').id, ip]) expect(raw).not.toContain(iz);
    expect((await w.profile('Kerem 07')).grants).toMatchObject([{ kp: REFERRAL.inviterKp }]);
    expect((await w.friends('Kerem 07', T0 + DAY)).referral.total).toBe(1);
  });

  it('davet eden silinince gelende adı ve kimliği kalmaz; davet kapanır, gelen yeni davet alamaz', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    await w.inviter('Can');
    await w.user('Ayşe', T0);
    await w.claim('Ayşe', (await w.friends('Kerem 07')).code, T0);
    const id = w.u('Kerem 07').id;
    await sil(w, 'Kerem 07');
    const raw = JSON.stringify(w.accounts.map.get(w.u('Ayşe').id));
    for (const iz of ['Kerem 07', id]) expect(raw).not.toContain(iz);
    await w.games('Ayşe', 3, T0 + DAY);
    expect((await w.profile('Ayşe')).grants).toBeUndefined();
    expect((await w.claim('Ayşe', (await w.friends('Can')).code, T0 + DAY)).status).toBe(409);
  });

  it('hoş geldin ödülünün yazısı; hesap silinince ad eski ve yeni yazıdan çıkar', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    await w.user('Ayşe', T0);
    await w.claim('Ayşe', (await w.friends('Kerem 07')).code, T0);
    await w.games('Ayşe', 3, T0 + DAY);
    const r = w.accounts.map.get(w.u('Ayşe').id)!.referral!;
    const yeni = "Hoş geldin ödülün: Kerem 07'nin davetiyle geldin ve 3 online oyun bitirdin";
    expect(r.grants!.map((g) => g.text)).toEqual([yeni]);
    const kerem = w.u('Kerem 07').id;
    const eski = { ...r, grants: ['Davet tamamlandı: Kerem 07 ile 3 online oyun · hoş geldin ödülü', yeni].map((text, i) => ({ id: `e${i}`, kp: 100, text, at: T0 })) };
    const adsiz = 'Hoş geldin ödülün: davetle geldin ve 3 online oyun bitirdin';
    expect(forgetReferral(eski, kerem, 'Kerem 07', T0 + DAY)!.grants!.map((g) => g.text)).toEqual([adsiz, adsiz]);
  });

  it('ağ özeti ay bitince, karşı kimlik 90 gün sonra düşer; ödüllü davet sayısı değişmez', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    await w.user('Ayşe', T0);
    await w.claim('Ayşe', (await w.friends('Kerem 07')).code, T0, await ipDigest('203.0.113.7'));
    await w.games('Ayşe', 3, T0 + DAY);
    const rec = w.accounts.map.get(w.u('Kerem 07').id)!;
    expect(pruneReferral(rec, T0 + DAY)).toBe(rec);
    const ay = pruneReferral(rec, T0 + 30 * DAY).referral!.paid!;
    expect(ay).toEqual([{ id: w.u('Ayşe').id, at: T0 + DAY }]);
    const gec = pruneReferral(rec, T0 + 92 * DAY);
    expect(gec.referral!.paid).toEqual([{ id: '', at: T0 + DAY }]);
    expect(pruneReferral(gec, T0 + 92 * DAY)).toBe(gec);
    const by = w.accounts.map.get(w.u('Ayşe').id)!;
    expect(by.referral!.by!.ip).toBeUndefined();
    expect(pruneReferral(by, T0 + 92 * DAY).referral!.by!.id).toBe('');
  });

  it('istemciye giden yanıtlarda hesap kimliği yok', async () => {
    const w = world();
    await w.inviter('Kerem 07');
    await w.user('Ayşe', T0);
    const r = await w.claim('Ayşe', (await w.friends('Kerem 07')).code, T0);
    await w.games('Ayşe', 3, T0 + DAY);
    const out = JSON.stringify([r.body, await w.friends('Ayşe'), await w.friends('Kerem 07'), await w.profile('Ayşe'), await w.profile('Kerem 07')]);
    for (const { id, secret } of w.users.values()) {
      expect(out).not.toContain(id);
      expect(out).not.toContain(secret);
    }
  });
});
