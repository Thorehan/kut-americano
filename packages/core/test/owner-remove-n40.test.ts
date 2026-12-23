import { describe, expect, it } from 'vitest';
import { OWNER_LOG_MAX, cleanOwnerLog, memoryTesters, ownerRequest, createAccount, isOwnerRemove, memoryAccounts, memoryNames, nameDroppable, nameKey, ownerAccountRemove, ownerPeekOf, ownerWipe, type OwnerRemoveEnv } from '../src';

// N40: yapımcı, cihazından düşmüş bir hesabı adıyla siler.
const OWNER = 'kowner22222222222222';
const OWNER2 = 'kowner33333333333333';
const OLD = 'kaaaaaaaaaaaaaaaaaaa';
const SECRET = 'S'.repeat(40);

async function setup() {
  const acc = memoryAccounts();
  const names = memoryNames(() => 5000);
  const wiped: string[] = [];
  const reg = async (id: string, display: string) => {
    await createAccount(acc.store(id), id, SECRET, 1000);
    const key = nameKey(display);
    await names.claim(key, { id, created: 1000, display, legacy: false });
    acc.map.set(id, { ...acc.map.get(id)!, nameReg: { key, display, at: 0 } });
  };
  await reg(OWNER, 'Sahip');
  await reg(OWNER2, 'İkinci Sahip');
  await reg(OLD, 'Eski Hesap');
  const env: OwnerRemoveEnv = {
    ownerIds: [OWNER, OWNER2],
    lookup: (key) => names.lookup(key),
    peek: async (t) => ownerPeekOf(await acc.store(t).load(), t),
    wipe: async (t) => {
      wiped.push(t);
      await ownerWipe(acc.store(t), async (rec) => {
        if (rec.nameReg) await names.release(rec.nameReg.key, t);
      });
    },
    dropName: (key, t) => names.drop(key, t),
  };
  const run = (id: string, body: unknown, secret = SECRET, now = 9000) => ownerAccountRemove(acc.store(id), id, secret, body, env, now);
  return { acc, names, wiped, run };
}

describe('N40 ownerAccountRemove', () => {
  it('yol eşleşmesi', () => {
    expect(isOwnerRemove('POST', '/v1/owner/account/remove')).toBe(true);
    expect(isOwnerRemove('GET', '/v1/owner/account/remove')).toBe(false);
    expect(isOwnerRemove('POST', '/v1/owner/testers/remove')).toBe(false);
  });

  it('yetki: yapımcı değilse 403, anahtar yanlışsa 401; hiçbir şey silinmez', async () => {
    const { run, wiped, acc } = await setup();
    expect((await run(OLD, { name: 'Sahip', confirm: 'Sahip' })).status).toBe(403);
    expect((await run(OWNER, { name: 'Eski Hesap', confirm: 'Eski Hesap' }, 'X'.repeat(40))).status).toBe(401);
    expect(wiped).toEqual([]);
    expect(acc.map.has(OLD)).toBe(true);
  });

  it('yapımcı kendi hesabını ve başka yapımcıyı silemez', async () => {
    const { run, wiped } = await setup();
    expect((await run(OWNER, { name: 'Sahip', confirm: 'Sahip' })).status).toBe(403);
    expect((await run(OWNER, { name: 'İkinci Sahip', confirm: 'İkinci Sahip' })).status).toBe(403);
    expect(wiped).toEqual([]);
  });

  it('ad tam eşleşmeli; önizleme silmez; onay adı aynen ister', async () => {
    const { run, wiped } = await setup();
    const yakin = await run(OWNER, { name: 'ESKİ HESAP', confirm: 'ESKİ HESAP' });
    expect(yakin.status).toBe(404);
    expect((yakin.body as { display?: string }).display).toBe('Eski Hesap');
    const pre = await run(OWNER, { name: 'Eski Hesap' });
    expect(pre.status).toBe(200);
    expect((pre.body as { preview: { name: string; short: string } }).preview).toMatchObject({ name: 'Eski Hesap', short: 'K-AAAA' });
    expect(JSON.stringify(pre.body)).not.toContain(OLD);
    expect((await run(OWNER, { name: 'Eski Hesap', confirm: 'Eski hesap' })).status).toBe(400);
    expect((await run(OWNER, { name: 'Eski Hesap', confirm: '' })).status).toBe(400);
    expect(wiped).toEqual([]);
  });

  it('siler: hesap gider, ad hemen boşalır, işlem kaydına yalnız tür ve zaman yazılır', async () => {
    const { run, wiped, acc, names } = await setup();
    const r = await run(OWNER, { name: 'Eski Hesap', confirm: 'Eski Hesap' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, removed: { name: 'Eski Hesap', short: 'K-AAAA' } });
    expect(JSON.stringify(r.body)).not.toContain(OLD);
    expect(wiped).toEqual([OLD]);
    expect(acc.map.has(OLD)).toBe(false);
    expect(names.map.has(nameKey('Eski Hesap'))).toBe(false);
    const log = acc.map.get(OWNER)!.ownerLog!;
    expect(log).toEqual([{ at: 9000, op: 'accountRemove' }]);
    // ikinci kez: yok
    expect((await run(OWNER, { name: 'Eski Hesap', confirm: 'Eski Hesap' })).status).toBe(404);
    expect(acc.map.get(OWNER)!.ownerLog).toHaveLength(1);
  });

  it('işlem kaydı sınırlı tutulur; eski satırlardaki ad ve kısa kimlik çıkar, mesaj başlığı kalır', async () => {
    const { run, acc } = await setup();
    const full = Array.from({ length: OWNER_LOG_MAX }, (_, i) => ({ at: i, op: 'accountRemove' as const, name: 'x', short: 'K-0000' }));
    const mesaj = { at: 500, op: 'posta' as const, name: 'Duyuru', short: '0 KP' };
    acc.map.set(OWNER, { ...acc.map.get(OWNER)!, ownerLog: [...full.slice(1), mesaj] });
    await run(OWNER, { name: 'Eski Hesap', confirm: 'Eski Hesap' });
    const log = acc.map.get(OWNER)!.ownerLog!;
    expect(log).toHaveLength(OWNER_LOG_MAX);
    expect(log.filter((x) => x.name !== undefined || x.short !== undefined)).toEqual([mesaj]);
  });

  it('Yönetim açılınca eski satırlardaki hesap adı kendiliğinden çıkar; temiz kayıt yeniden yazılmaz', async () => {
    const { acc } = await setup();
    acc.map.set(OWNER, { ...acc.map.get(OWNER)!, ownerLog: [{ at: 1, op: 'accountRemove', name: 'Silinen', short: 'K-0000' }] });
    expect((await ownerRequest(acc.store(OWNER), OWNER, SECRET, [OWNER], memoryTesters(), false)).status).toBe(200);
    const rec = acc.map.get(OWNER)!;
    expect(rec.ownerLog).toEqual([{ at: 1, op: 'accountRemove' }]);
    expect(rec.ownerSeenAt).toBeUndefined();
    expect(cleanOwnerLog(rec)).toBe(rec);
  });

  it('nameDroppable: yalnız o hesabın (ya da ondan yeni bırakılmış) kaydı', () => {
    expect(nameDroppable(null, OLD)).toBe(false);
    expect(nameDroppable({ owner: OLD, created: 1, display: 'a' }, OLD)).toBe(true);
    expect(nameDroppable({ owner: null, created: 0, display: 'a', prev: OLD, until: 9 }, OLD)).toBe(true);
    expect(nameDroppable({ owner: OWNER, created: 1, display: 'a' }, OLD)).toBe(false);
    expect(nameDroppable({ owner: null, created: 0, display: 'a', prev: OWNER, until: 9 }, OLD)).toBe(false);
  });
});
