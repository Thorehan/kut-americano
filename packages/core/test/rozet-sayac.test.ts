import { describe, expect, it } from 'vitest';
import { accountRequest, createAccount, gameOverResults, giftCharge, memoryAccounts, onlineGameDone, type AccountRecord } from '../src';

// Rozet sayaçları (Can Dost, Davetçi, Cömert): yalnız sunucu sayar, profil yanıtıyla istemciye gider.
const KEY = 'S'.repeat(40);
const IDS = ['kaaaaaaaaaaaaaaaaaaa', 'kbbbbbbbbbbbbbbbbbbb', 'kcccccccccccccccccccc'.slice(0, 20)];
const game = { hands: 4, place: 1, okeys: 0 };

async function world() {
  const acc = memoryAccounts();
  for (const id of IDS) await createAccount(acc.store(id), id, KEY, 0);
  const env = { peer: async () => ({ r: 'ok' as const }) };
  const set = (id: string, f: (r: AccountRecord) => AccountRecord) => acc.map.set(id, f(acc.map.get(id)!));
  const friends = (id: string, ...others: string[]) =>
    set(id, (r) => ({ ...r, social: { code: 'X', incoming: [], outgoing: [], blocked: [], rejected: [], sent: { day: 0, n: 0 }, friends: others.map((o) => ({ id: o, ref: o.slice(0, 8), since: 0, card: null })) } as never }));
  const counts = async (id: string) => ((await accountRequest(acc.store(id), 'get', KEY, null)).body as { counts: unknown }).counts;
  const done = (id: string, extra: object = {}) => onlineGameDone(acc.store(id), id, env, 1000, { ...game, ...extra });
  return { acc, set, friends, counts, done };
}

describe('rozet sayaçları', () => {
  it('oyun özetinde masadaki öbür hesaplar var (kendisi ve hesapsız koltuk yok)', () => {
    const r = gameOverResults([] as never, [1, 2, 3, 4], ['a', null, 'b', 'c']);
    expect(r.map((x) => x.mates)).toEqual([['b', 'c'], ['a', 'c'], ['a', 'b']]);
    expect(gameOverResults([] as never, [1, 2, 3, 4], ['a', null, null, null])[0].mates).toEqual([]);
  });

  it('yeni hesapta hepsi 0', async () => {
    const w = await world();
    expect(await w.counts(IDS[0])).toEqual({ friendGames: 0, invites: 0, gifts: 0 });
  });

  it('Can Dost: masada arkadaş varsa biten oyun bir kez sayılır; arkadaş yoksa ya da bilgi gelmezse sayılmaz', async () => {
    const w = await world();
    w.friends(IDS[0], IDS[1], IDS[2]);
    await w.done(IDS[0], { mates: [IDS[1], IDS[2]] }); // iki arkadaş: yine bir oyun
    await w.done(IDS[0], { mates: ['kzzzzzzzzzzzzzzzzzzz'] });
    await w.done(IDS[0], { mates: [] });
    await w.done(IDS[0]); // eski oda bildirimi (alan yok)
    expect(await w.counts(IDS[0])).toMatchObject({ friendGames: 1 });
    // karşı taraf arkadaş listesinde değilse onun sayacı artmaz (arkadaşlık iki yanlı tutulur; tek yan bozuksa sayılmaz)
    await w.done(IDS[1], { mates: [IDS[0]] });
    expect(await w.counts(IDS[1])).toMatchObject({ friendGames: 0 });
    // aynı bildirim ikinci kez gelirse (okey ödüllü oyun) ikinci kez sayılmaz
    const mail = { id: 'o:tek', okeys: 1, cifts: 0 };
    await w.done(IDS[0], { mates: [IDS[1]], mail });
    await w.done(IDS[0], { mates: [IDS[1]], mail });
    expect(await w.counts(IDS[0])).toMatchObject({ friendGames: 2 });
  });

  it('Cömert: yalnız ödenen hediye sayılır; aynı anahtar ve ödenemeyen sayılmaz', async () => {
    const w = await world();
    w.set(IDS[0], (r) => ({ ...r, profile: { kp: 100 } }));
    const st = w.acc.store(IDS[0]);
    expect(await giftCharge(st, 'HEDY:1', 60, 1000)).toBe('ok');
    expect(await giftCharge(st, 'HEDY:1', 60, 1000)).toBe('ok');
    expect(await giftCharge(st, 'HEDY:2', 60, 1000)).toBe('kp');
    expect(await w.counts(IDS[0])).toMatchObject({ gifts: 1 });
  });

  it('Davetçi: ödüllü davet sayısı; profil yazımı yanıtında da sayılar var', async () => {
    const w = await world();
    w.set(IDS[0], (r) => ({ ...r, referral: { online: 3, paid: [{ id: IDS[1], at: 1 }, { id: IDS[2], at: 2 }], pending: [{ id: 'x', at: 3 }] } as never }));
    expect(await w.counts(IDS[0])).toEqual({ friendGames: 0, invites: 2, gifts: 0 });
    const put = await accountRequest(w.acc.store(IDS[0]), 'put', KEY, { profile: { name: 'A' }, baseRev: 0 });
    expect((put.body as { counts: unknown }).counts).toEqual({ friendGames: 0, invites: 2, gifts: 0 });
  });
});
