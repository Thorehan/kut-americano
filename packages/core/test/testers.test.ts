import { describe, expect, it } from 'vitest';
import {
  REDEEM_CODES,
  TESTER_DIR_EVERY_MS,
  accountRequest,
  createAccount,
  dropTesterDir,
  memoryAccounts,
  memoryTesters,
  mergeTester,
  ownerIdsOf,
  ownerOpOf,
  ownerRequest,
  syncTesterDir,
  testerShortId,
  type OwnerTestersReply,
} from '../src';

const ID_A = 'kaaaaaaaaaaaaaaaaaaa';
const ID_B = 'kbbbbbbbbbbbbbbbbbbb';
const OWNER = 'kowner22222222222222';
const SECRET = 'S'.repeat(40);
const TESTER_HASH = REDEEM_CODES.find((c) => c.reward.tester)!.hash;

async function setup() {
  const acc = memoryAccounts();
  const dir = memoryTesters();
  for (const id of [ID_A, ID_B, OWNER]) await createAccount(acc.store(id), id, SECRET, 1000);
  const put = (id: string, name: string, games = 0, now = 2000) =>
    accountRequest(acc.store(id), 'put', SECRET, { profile: { name }, baseRev: acc.map.get(id)!.rev, card: { name, level: 3, badges: 1, games, wins: 0, avatar: 'tilki' } }, now);
  const makeTester = (id: string) => acc.map.set(id, { ...acc.map.get(id)!, redeemed: [TESTER_HASH] });
  return { acc, dir, put, makeTester };
}

describe('K10 test oyuncusu listesi (sahibe özel)', () => {
  it('OWNER_IDS ayrıştırma ve kısa kimlik', () => {
    expect(ownerIdsOf(` ${OWNER} , yanlis,, ${ID_A}`)).toEqual([OWNER, ID_A]);
    expect(ownerIdsOf(undefined)).toEqual([]);
    expect(testerShortId('k7q2mxxxxxxxxxxxxxxx')).toBe('K-7Q2M');
    expect(ownerOpOf('GET', '/v1/owner/testers')).toBe('testers');
    expect(ownerOpOf('POST', '/v1/owner/testers')).toBeNull();
  });

  it('dizin: katıldı, ad değişince eski ad, saatte bir son görülme', async () => {
    const { acc, dir, put, makeTester } = await setup();
    await put(ID_A, 'Ayşe', 2);
    // test oyuncusu değil: dizine yazılmaz
    expect(await syncTesterDir(acc.store(ID_A), ID_A, dir, 2000)).toBe(false);
    expect(dir.map.size).toBe(0);
    // test kodu kabul edildi
    makeTester(ID_A);
    expect(await syncTesterDir(acc.store(ID_A), ID_A, dir, 3000, true)).toBe(true);
    expect(dir.map.get(ID_A)).toMatchObject({ name: 'Ayşe', joinedAt: 3000, seenAt: 3000, games: 2, avatar: 'tilki' });
    expect(dir.map.get(ID_A)!.legacy).toBeUndefined();
    // aynı ad, bir saat dolmadı: yazılmaz
    await put(ID_A, 'Ayşe', 3, 4000);
    expect(await syncTesterDir(acc.store(ID_A), ID_A, dir, 4000)).toBe(false);
    expect(dir.map.get(ID_A)!.seenAt).toBe(3000);
    // saat doldu: son görülme ve oyun güncellenir
    expect(await syncTesterDir(acc.store(ID_A), ID_A, dir, 3000 + TESTER_DIR_EVERY_MS)).toBe(true);
    expect(dir.map.get(ID_A)).toMatchObject({ seenAt: 3000 + TESTER_DIR_EVERY_MS, games: 3, joinedAt: 3000 });
    // ad değişti: hemen yazılır, eski ad görünür
    await put(ID_A, 'Ayşe K.', 3, 5000 + TESTER_DIR_EVERY_MS);
    expect(await syncTesterDir(acc.store(ID_A), ID_A, dir, 5000 + TESTER_DIR_EVERY_MS)).toBe(true);
    expect(dir.map.get(ID_A)).toMatchObject({ name: 'Ayşe K.', prevName: 'Ayşe', joinedAt: 3000 });
    // dizine son yazım hesap kaydında
    expect(acc.map.get(ID_A)!.testerDir).toEqual({ at: 5000 + TESTER_DIR_EVERY_MS, name: 'Ayşe K.' });
  });

  it('dizinden önceki test oyuncusu ilk eşitlemede "ilk görülme" ile eklenir; silinen düşer', async () => {
    const { acc, dir, put, makeTester } = await setup();
    makeTester(ID_B);
    await put(ID_B, 'Mehmet', 41, 7000);
    expect(await syncTesterDir(acc.store(ID_B), ID_B, dir, 7000)).toBe(true);
    expect(dir.map.get(ID_B)).toMatchObject({ name: 'Mehmet', joinedAt: 7000, legacy: true, games: 41 });
    await dropTesterDir(acc.map.get(ID_B)!, ID_B, dir);
    expect(dir.map.has(ID_B)).toBe(false);
  });

  it('liste yalnız sahibe; tam kimlik gitmez; YENİ sayısı bakışla ilerler', async () => {
    const { acc, dir, put, makeTester } = await setup();
    for (const [id, name, t] of [[ID_A, 'Ayşe', 3000], [ID_B, 'Mehmet', 4000]] as const) {
      makeTester(id);
      await put(id, name, 1, t);
      await syncTesterDir(acc.store(id), id, dir, t, true);
    }
    // sahip olmayan (test oyuncusu bile olsa)
    expect((await ownerRequest(acc.store(ID_A), ID_A, SECRET, [OWNER], dir, false)).status).toBe(403);
    // sahip ama yanlış anahtar
    expect((await ownerRequest(acc.store(OWNER), OWNER, 'Y'.repeat(40), [OWNER], dir, false)).status).toBe(401);
    // OWNER_IDS boş: kimse
    expect((await ownerRequest(acc.store(OWNER), OWNER, SECRET, [], dir, false)).status).toBe(403);

    const r1 = await ownerRequest(acc.store(OWNER), OWNER, SECRET, [OWNER], dir, false, 5000);
    expect(r1.status).toBe(200);
    const b1 = r1.body as OwnerTestersReply;
    expect(b1.newSince).toBe(0);
    expect(b1.testers.map((t) => t.name)).toEqual(['Mehmet', 'Ayşe']);
    expect(b1.testers[0].short).toBe('K-BBBB');
    expect(JSON.stringify(b1)).not.toContain(ID_A);
    expect(JSON.stringify(b1)).not.toContain(SECRET);
    // açılış sorgusu bakış saymaz
    expect(acc.map.get(OWNER)!.ownerSeenAt).toBeUndefined();
    // sekme açıldı (seen=1): eski bakış döner, yenisi kaydedilir
    const r2 = (await ownerRequest(acc.store(OWNER), OWNER, SECRET, [OWNER], dir, true, 6000)).body as OwnerTestersReply;
    expect(r2.newSince).toBe(0);
    const r3 = (await ownerRequest(acc.store(OWNER), OWNER, SECRET, [OWNER], dir, false, 7000)).body as OwnerTestersReply;
    expect(r3.newSince).toBe(6000);
    expect(r3.testers.filter((t) => t.joinedAt > r3.newSince)).toHaveLength(0);
  });

  it('mergeTester: boş ad eski adı silmez, oyun sayısı geri gitmez', () => {
    const a = mergeTester(null, { id: ID_A, name: 'Can', games: 5 }, 10);
    const b = mergeTester(a, { id: ID_A, name: '', games: 2 }, 20);
    expect(b).toMatchObject({ name: 'Can', games: 5, seenAt: 20, joinedAt: 10 });
    expect(b.prevName).toBeUndefined();
    // ilk kayıtta ad boştu (profil gelmeden kod girildi): sonraki ad "eski ad" sayılmaz
    const c0 = mergeTester(null, { id: ID_A, name: '', games: 0 }, 10);
    expect(mergeTester(c0, { id: ID_A, name: 'Can', games: 1 }, 20)).toMatchObject({ name: 'Can' });
    expect(mergeTester(c0, { id: ID_A, name: 'Can', games: 1 }, 20).prevName).toBeUndefined();
  });

  it('sahip kendi listesinde görünmez', async () => {
    const { acc, dir, put, makeTester } = await setup();
    for (const id of [OWNER, ID_A]) {
      makeTester(id);
      await put(id, id === OWNER ? 'Sahip' : 'Ayşe');
      await syncTesterDir(acc.store(id), id, dir, 3000, true);
    }
    const b = (await ownerRequest(acc.store(OWNER), OWNER, SECRET, [OWNER], dir, false)).body as OwnerTestersReply;
    expect(b.testers.map((t) => t.name)).toEqual(['Ayşe']);
  });
});
