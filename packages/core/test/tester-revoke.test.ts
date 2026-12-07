import { describe, expect, it } from 'vitest';
import {
  REDEEM_CODES,
  TESTER_REVOKED_TEXT,
  accountRequest,
  createAccount,
  dropRevoked,
  isTesterRecord,
  memoryAccounts,
  memoryRevoked,
  memoryTesters,
  normalizeRedeemCode,
  ownerOpOf,
  ownerRequest,
  ownerTesterAction,
  revokeTester,
  sha256Hex,
  syncTesterDir,
  testerRef,
  testerShortId,
  type OwnerTestersReply,
  type TesterAction,
} from '../src';

// §65: yapımcı test oyuncusunu elle kaldırır / geri verir.
const ID_A = 'kaaaaaaaaaaaaaaaaaaa';
const ID_A2 = 'kaaaazzzzzzzzzzzzzzz'; // aynı kısa kimlik (K-AAAA): ref ayırt etmeli
const OWNER = 'kowner22222222222222';
const SECRET = 'S'.repeat(40);
// gerçek test kodu depoda yok (yalnız özet): bu dosyaya özel bir test ödüllü kod eklenir
const CODE = 'KUT-DENE-0065';

async function setup() {
  if (!REDEEM_CODES.some((c) => c.reward.label === 'deneme65'))
    REDEEM_CODES.push({ hash: await sha256Hex(normalizeRedeemCode(CODE)), reward: { label: 'deneme65', tester: true } });
  const acc = memoryAccounts();
  const dir = memoryTesters();
  const revoked = memoryRevoked();
  for (const id of [ID_A, ID_A2, OWNER]) await createAccount(acc.store(id), id, SECRET, 1000);
  const put = (id: string, name: string, now = 2000) =>
    accountRequest(acc.store(id), 'put', SECRET, { profile: { name, kp: 100_000 }, baseRev: acc.map.get(id)!.rev, card: { name, level: 3, badges: 1, games: 4, wins: 0 } }, now);
  const redeem = (id: string) => accountRequest(acc.store(id), 'redeem', SECRET, { code: CODE });
  const join = async (id: string, name: string) => {
    await put(id, name);
    expect((await redeem(id)).status).toBe(200);
    await syncTesterDir(acc.store(id), id, dir, 3000, true);
  };
  const act = (action: TesterAction, ref: unknown, who = OWNER, owners = [OWNER], secret = SECRET) =>
    ownerTesterAction(acc.store(who), who, secret, owners, dir, revoked, action, { ref }, (t) => revokeTester(acc.store(t), t, action, dir, revoked, 9000));
  const list = async () => (await ownerRequest(acc.store(OWNER), OWNER, SECRET, [OWNER], dir, false, 9500, undefined, revoked)).body as OwnerTestersReply;
  return { acc, dir, revoked, put, redeem, join, act, list };
}

describe('§65 test oyuncusunu elle kaldırma', () => {
  it('uç yolları', () => {
    expect(ownerOpOf('POST', '/v1/owner/testers/remove')).toBe('remove');
    expect(ownerOpOf('POST', '/v1/owner/testers/restore')).toBe('restore');
    expect(ownerOpOf('GET', '/v1/owner/testers/remove')).toBeNull();
  });

  it('liste satırlarında opak ref var; tam kimlik yok; kısa kimlik çakışsa da ref ayrı', async () => {
    const { join, list } = await setup();
    await join(ID_A, 'Ayşe');
    await join(ID_A2, 'Ali');
    const r = await list();
    expect(r.testers.map((t) => t.short)).toEqual([testerShortId(ID_A), testerShortId(ID_A)]);
    const refs = r.testers.map((t) => t.ref);
    expect(new Set(refs).size).toBe(2);
    for (const ref of refs) expect(ref).toMatch(/^[0-9a-f]{16}$/);
    expect(r.removed).toEqual([]);
    expect(JSON.stringify(r)).not.toContain(ID_A);
    expect(JSON.stringify(r)).not.toContain(ID_A2);
    // eski çağrı (revoked verilmedi): ref ve removed yok → istemci düğmeyi gizler
    const { acc, dir } = await setup();
    const old = (await ownerRequest(acc.store(OWNER), OWNER, SECRET, [OWNER], dir, false)).body as OwnerTestersReply;
    expect(old.removed).toBeUndefined();
  });

  it('kaldır: yetki düşer, listeden "Kaldırılanlar"a geçer; hesap, ad, KP silinmez; doğru hesap seçilir', async () => {
    const { acc, join, act, list } = await setup();
    await join(ID_A, 'Ayşe');
    await join(ID_A2, 'Ali');
    const before = structuredClone(acc.map.get(ID_A2)!);
    const r = await act('remove', await testerRef(ID_A2));
    expect(r).toEqual({ status: 200, body: { ok: true, name: 'Ali' } });
    const rec = acc.map.get(ID_A2)!;
    expect(rec.testerRevoked).toEqual({ at: 9000 });
    expect(isTesterRecord(rec)).toBe(false);
    // hesap duruyor: profil (KP dahil), ad, kart, kullanılmış kod aynı
    expect(rec.profile).toEqual(before.profile);
    expect(rec.card).toEqual(before.card);
    expect(rec.redeemed).toEqual(before.redeemed);
    // öbürü (aynı kısa kimlik) etkilenmedi
    expect(isTesterRecord(acc.map.get(ID_A)!)).toBe(true);
    const l = await list();
    expect(l.testers.map((t) => t.name)).toEqual(['Ayşe']);
    expect(l.removed).toEqual([{ name: 'Ali', at: 9000, short: testerShortId(ID_A2), ref: await testerRef(ID_A2) }]);
    // sunucu yanıtları: GET tester:false (§64 R2 istemcisi rozeti sessizce kaldırır)
    expect((await accountRequest(acc.store(ID_A2), 'get', SECRET, null)).body).toMatchObject({ tester: false });
    expect((await accountRequest(acc.store(ID_A2), 'tester', SECRET, null)).body).toMatchObject({ tester: false });
    // profil yazımı dizine geri yazmaz
    await act('remove', await testerRef(ID_A2)); // tekrar: zararsız
    expect(await syncTesterDir(acc.store(ID_A2), ID_A2, memoryTesters(), 99_999_999)).toBe(false);
  });

  it('kod yeniden girilince açık ret (already:true yanıtından önce); deneme sayılmaz', async () => {
    const { acc, join, act, redeem } = await setup();
    await join(ID_A, 'Ayşe');
    expect((await redeem(ID_A)).body).toMatchObject({ already: true });
    await act('remove', await testerRef(ID_A));
    for (let i = 0; i < 8; i++) expect(await redeem(ID_A)).toEqual({ status: 403, body: { error: TESTER_REVOKED_TEXT } });
    expect(acc.map.get(ID_A)!.redeemFails).toBeUndefined();
    expect(isTesterRecord(acc.map.get(ID_A)!)).toBe(false);
  });

  it('geri ver: yetki ve dizin döner; KP ikinci kez verilmez (kod "zaten kullanılmış")', async () => {
    const { acc, dir, revoked, join, act, redeem, list } = await setup();
    await join(ID_A, 'Ayşe');
    await act('remove', await testerRef(ID_A));
    // geri ver yalnız "Kaldırılanlar"daki ref ile; listedeki (kaldırılmamış) ref ile değil
    expect((await act('restore', await testerRef(ID_A2))).status).toBe(404);
    const r = await act('restore', await testerRef(ID_A));
    expect(r).toEqual({ status: 200, body: { ok: true, name: 'Ayşe' } });
    expect(acc.map.get(ID_A)!.testerRevoked).toBeUndefined();
    expect(isTesterRecord(acc.map.get(ID_A)!)).toBe(true);
    expect(revoked.map.size).toBe(0);
    expect(dir.map.get(ID_A)).toMatchObject({ name: 'Ayşe', joinedAt: 9000 });
    expect((await list()).testers.map((t) => t.name)).toEqual(['Ayşe']);
    expect((await redeem(ID_A)).body).toMatchObject({ already: true });
  });

  it('yetki: sahip değil 403, yanlış gizli 401, bozuk ref 400, bilinmeyen ref 404, yapımcı kendini kaldıramaz', async () => {
    const { acc, join, act, dir } = await setup();
    await join(ID_A, 'Ayşe');
    const ref = await testerRef(ID_A);
    expect((await act('remove', ref, ID_A2)).status).toBe(403);
    expect((await act('remove', ref, OWNER, [OWNER], 'X'.repeat(40))).status).toBe(401);
    expect((await act('remove', 'K-AAAA')).status).toBe(400);
    expect((await act('remove', ID_A)).status).toBe(400);
    expect((await act('remove', '0123456789abcdef')).status).toBe(404);
    // yapımcı da test oyuncusu olsa bile kendini (ve öbür yapımcıyı) kaldıramaz
    await join(OWNER, 'Yapımcı');
    expect(dir.map.has(OWNER)).toBe(true);
    expect((await act('remove', await testerRef(OWNER))).status).toBe(404);
    expect(isTesterRecord(acc.map.get(OWNER)!)).toBe(true);
    // hiçbir şey değişmedi
    expect(isTesterRecord(acc.map.get(ID_A)!)).toBe(true);
  });

  it('cihazı kalmamış eski hesap da kaldırılır (hedefin oturumu gerekmez); silinen hesap listeden düşer', async () => {
    const { acc, dir, revoked, join, act } = await setup();
    await join(ID_A, 'Eski Hesap');
    // hedef hiç istek atmıyor; yalnız yapımcı
    expect((await act('remove', await testerRef(ID_A))).status).toBe(200);
    expect(revoked.map.has(ID_A)).toBe(true);
    // hesap silinirse "Kaldırılanlar"dan da düşer
    await dropRevoked(acc.map.get(ID_A)!, ID_A, revoked);
    expect(revoked.map.has(ID_A)).toBe(false);
    // kayıt hiç yoksa: dizin temizlenir, 404
    dir.map.set(ID_A2, { id: ID_A2, name: 'Hayalet', joinedAt: 1, seenAt: 1, games: 0 });
    acc.map.delete(ID_A2);
    expect((await act('remove', await testerRef(ID_A2))).status).toBe(404);
    expect(dir.map.has(ID_A2)).toBe(false);
  });
});
