import { describe, expect, it } from 'vitest';
import {
  type AccountRecord,
  type AuthEnv,
  type IlkAyar,
  type IlkOp,
  type IlkView,
  PASS,
  PASS_THEMES,
  type PassView,
  TESTER_MARK,
  accountRequest,
  authCleanup,
  authExtAttach,
  authExtLogin,
  createAccount,
  emptyPass,
  extKey,
  ilkAyarOf,
  ilkCaps,
  ilkOpOf,
  ilkRequest,
  izSonu,
  memoryAccounts,
  memoryAuthIndex,
  newAccountCredentials,
  onlineGameDone,
  secretMatches,
  ucretliGeriAl,
} from '../src';

// İlk oyuncu ödülü. Tarihler ve sayılar yalnız bu testindir, gerçek ayar değildir.
const GUN = 86_400_000;
const DK = 60_000;
const an = (y: number, a: number, g: number, s = 12) => Date.UTC(y, a - 1, g, s - 3); // İstanbul saati
const OCAK = an(2027, 1, 10);
const HAM = { bas: '2027-01-05', son: '2027-01-20', gun: 30, seviye: 4, yas: 10 };
const env = (o: object = {}, mod = '1') => ({ ILK_ODUL: mod, ILK_ODUL_AYAR: JSON.stringify({ ...HAM, ...o }) });
const ayar = (o: object = {}, mod = '1', kayit = true) => ilkAyarOf(env(o, mod), 'acik', kayit)!;
const AYAR = ayar();
const XP4 = 600; // 4. seviye

function dunya(a: IlkAyar | null = AYAR) {
  let simdi = OCAK;
  const accounts = memoryAccounts();
  const idx = memoryAuthIndex(() => simdi, () => w.ayar);
  const kimlik: AuthEnv = { pepper: 'test-biberi', users: idx.users, mails: idx.mails, exts: idx.exts, send: idx.send };
  const w = {
    ayar: a,
    kimlik: kimlik as AuthEnv | null,
    git: (t: number) => void (simdi = t),
    idx,
    async hesap(ek: Partial<AccountRecord> = {}) {
      const { id, secret } = newAccountCredentials();
      const store = accounts.store(id);
      await createAccount(store, id, secret, simdi);
      if (Object.keys(ek).length) await store.save({ ...(await store.load())!, ...ek });
      const ist = async (op: 'get' | 'put' | 'delete' | 'pass' | 'passClaim', body: unknown = null) => {
        const r = await accountRequest(store, op, secret, body, simdi, async (rec) => authCleanup(rec, id, kimlik), undefined, undefined, null, 'acik', w.ayar);
        return { status: r.status, body: r.body as { ilk?: IlkView; rev: number; pass: PassView; reward?: unknown } };
      };
      const h = {
        id,
        store,
        rec: async () => (await store.load())!,
        ist,
        xp: async (xp: unknown) => (await ist('put', { profile: { name: 'Ada', xp }, baseRev: 99 })).body.ilk,
        oku: async () => (await ist('get')).body.ilk,
        async bagla(sub: string, p: 'google' | 'apple' = 'google') {
          const key = await extKey(kimlik.pepper, { p, sub });
          expect(await idx.exts.claim(key, id)).toBe(true);
          await authExtAttach(store, { p, sub, key, nonce: 'n', until: simdi + DK }, simdi);
        },
        ilk: async (op: IlkOp, body: unknown = {}, s = secret) => {
          const r = await ilkRequest(store, id, s, op, body, { ayar: w.ayar, ucretli: 'acik', parca: null, env: w.kimlik }, secretMatches, simdi);
          return { status: r.status, body: r.body as { ilk?: IlkView; pass?: PassView; reason?: string; already?: boolean } };
        },
      };
      return h;
    },
    /** Hakkı doğmuş hesap. */
    async hakli(sub = 'g1') {
      const h = await w.hesap({ createdAt: simdi - GUN });
      await h.bagla(sub);
      expect(await h.xp(XP4)).toEqual({ durum: 'al' });
      return h;
    },
  };
  return w;
}

describe('ayar', () => {
  it('eksik ya da bozuk ayar programı kapatır; ücretli yol kapalıysa program da kapalı', () => {
    expect(AYAR).toEqual({ mod: 'acik', bas: an(2027, 1, 5, 0), son: an(2027, 1, 21, 0), gun: 30, seviye: 4, yas: 10, kayit: true, ucretli: 'acik' });
    expect(ayar({ gun: undefined, yas: undefined })).toMatchObject({ yas: 0 });
    for (const o of [{ bas: '2027-02-30' }, { bas: '5.1.2027' }, { son: undefined }, { son: '2027-01-04' }, { seviye: 0 }, { seviye: '4' }, { seviye: undefined }, { gun: 0 }, { gun: 1.5 }, { yas: -1 }]) expect(ayar(o), JSON.stringify(o)).toBeNull();
    for (const e of [{}, { ILK_ODUL: '1' }, { ILK_ODUL: '1', ILK_ODUL_AYAR: 'x' }, { ILK_ODUL: '1', ILK_ODUL_AYAR: 'null' }, { ILK_ODUL_AYAR: env().ILK_ODUL_AYAR }]) expect(ilkAyarOf(e, 'acik', true)).toBeNull();
    expect(ilkAyarOf(env(), null, true)).toBeNull();
    expect([ilkCaps(null), ilkCaps(ayar({}, 'test')), ilkCaps(ilkAyarOf(env(), 'test', true)), ilkCaps(AYAR), ilkCaps(ayar({}, 'dur'))].map((x) => x.length)).toEqual([0, 0, 0, 1, 1]);
    expect([ilkOpOf('POST', '/v1/ilk/al'), ilkOpOf('GET', '/v1/ilk/al'), ilkOpOf('POST', '/v1/ilk/baska')]).toEqual(['al', null, null]);
  });

  it('kapalı: şartları sağlayan hesapta bile alan ve kayıt yok', async () => {
    const w = dunya(null);
    const h = await w.hesap({ createdAt: OCAK - GUN });
    await h.bagla('g1');
    expect([await h.xp(9999), await h.oku()]).toEqual([undefined, undefined]);
    expect((await h.ilk('al')).status).toBe(404);
    expect(await h.rec()).not.toHaveProperty('ilk');
  });

  it('test kipi yalnız test oyuncusuna', async () => {
    const w = dunya(ayar({}, 'test'));
    const h = await w.hesap();
    expect([await h.oku(), (await h.ilk('al')).status]).toEqual([undefined, 404]);
    const t = await w.hesap({ redeemed: [TESTER_MARK] });
    expect((await t.oku())?.durum).toBe('kayit');
  });
});

describe('şart: kayıt ve seviye', () => {
  it('kayıt → yol → al; iki sıra da olur', async () => {
    const w = dunya();
    const a = await w.hesap({ createdAt: OCAK - GUN });
    expect(await a.oku()).toEqual({ durum: 'kayit', son: AYAR.son, seviye: { need: 4, have: 1 } });
    await a.bagla('g1');
    expect(await a.oku()).toEqual({ durum: 'yol', biter: OCAK + 30 * GUN, seviye: { need: 4, have: 1 } });
    expect(await a.xp(XP4 - 1)).toMatchObject({ durum: 'yol', seviye: { have: 3 } });
    expect(await a.xp(XP4)).toEqual({ durum: 'al' });
    const b = await w.hesap({ createdAt: OCAK - GUN });
    expect(await b.xp(XP4)).toMatchObject({ durum: 'kayit', seviye: { have: 4 } });
    await b.bagla('g2');
    expect(await b.oku()).toEqual({ durum: 'al' });
    expect((await b.rec()).ilk?.hak).toBe(OCAK);
  });

  it('parolayla kayıt sayılmaz; bağlama yolu kapalıysa kayıt daveti çıkmaz', async () => {
    const w = dunya();
    const h = await w.hesap({ createdAt: OCAK - GUN, auth: { user: 'ada', at: OCAK } as never });
    expect((await h.xp(XP4))?.durum).toBe('kayit');
    w.ayar = ayar({}, '1', false);
    expect(await h.oku()).toBeUndefined();
  });

  it('yalnız botlarla oynayan da hak alır; kayda yalnız hakkın anı yazılır', async () => {
    const w = dunya();
    expect((await (await w.hakli()).rec()).ilk).toEqual({ hak: OCAK });
  });

  it('XP bozuk ya da yoksa hak doğmaz, hata çıkmaz', async () => {
    const w = dunya();
    const h = await w.hesap({ createdAt: OCAK - GUN });
    await h.bagla('g1');
    for (const xp of ['9999', null, undefined, {}, -5]) expect(await h.xp(xp)).toMatchObject({ durum: 'yol', seviye: { have: 1 } });
    expect((await h.ilk('al')).body.reason).toBe('seviye');
  });

  it('hak doğduktan sonra XP düşse, süre bitse, program dursa da kalır', async () => {
    const w = dunya();
    const h = await w.hakli();
    expect(await h.xp(0)).toEqual({ durum: 'al' });
    w.git(OCAK + 400 * GUN);
    w.ayar = ayar({}, 'dur');
    expect(await h.oku()).toEqual({ durum: 'al' });
    expect((await h.ilk('al')).body.ilk?.durum).toBe('bilet');
    const yeni = await w.hesap();
    expect([await yeni.oku(), (await yeni.ilk('al')).status]).toEqual([undefined, 404]);
  });

  it('yeni hesapta hak, hesap yaşı dolunca kendiliğinden doğar', async () => {
    const w = dunya();
    const h = await w.hesap();
    await h.bagla('g1');
    expect((await h.xp(XP4))?.durum).toBe('yol');
    w.git(OCAK + 10 * DK);
    expect(await h.oku()).toEqual({ durum: 'al' });
  });
});

describe('tarihler (İstanbul günü)', () => {
  it('program başlamadan iz yok; son gün dahil, ertesi 00.00 değil', async () => {
    const w = dunya();
    w.git(AYAR.bas - 1);
    const h = await w.hesap({ createdAt: 0 });
    expect(await h.oku()).toBeUndefined();
    w.git(AYAR.son - 1);
    expect((await h.oku())?.durum).toBe('kayit');
    await h.bagla('g1');
    const gec = await w.hesap({ createdAt: 0 });
    w.git(AYAR.son);
    expect(await gec.oku()).toBeUndefined();
    await gec.bagla('g2');
    expect(await gec.xp(XP4)).toBeUndefined();
    expect((await gec.ilk('al')).body.reason).toBe('sure');
    expect(await h.xp(XP4)).toEqual({ durum: 'al' }); // son dakikada kaydolan, süresi içinde
  });

  it('önceden kaydolanın süresi programla başlar; süre dolunca alan gider; gün yazılmazsa süresiz', async () => {
    const w = dunya();
    w.git(AYAR.bas - 100 * GUN);
    const h = await w.hesap();
    await h.bagla('g1');
    w.git(OCAK);
    expect(await h.oku()).toMatchObject({ durum: 'yol', biter: AYAR.bas + 30 * GUN });
    w.git(AYAR.bas + 30 * GUN);
    expect(await h.xp(XP4)).toBeUndefined();
    w.ayar = ayar({ gun: undefined });
    expect(await h.oku()).toEqual({ durum: 'al' });
  });
});

describe('bileti alma', () => {
  it('şart eksikse nedeni söyler; alınca bilet; yinelenen istek zararsız', async () => {
    const w = dunya();
    const h = await w.hesap({ createdAt: OCAK - GUN });
    expect((await h.ilk('al')).body.reason).toBe('kayit');
    expect((await h.ilk('al', {}, 'yanlis')).status).toBe(401);
    const x = await w.hakli('g2');
    const iki = await Promise.all([x.ilk('al'), x.ilk('al')]);
    expect(iki.map((r) => r.body.ilk?.durum)).toEqual(['bilet', 'bilet']);
    expect(iki.filter((r) => !r.body.already)).toHaveLength(1);
    expect((await x.ilk('al')).body.already).toBe(true);
  });

  it('kimlik dizinine sorulurken biten oyun ezilmez', async () => {
    const w = dunya();
    const h = await w.hakli();
    const odul = w.idx.exts.odul;
    w.kimlik = { ...w.kimlik!, exts: { ...w.idx.exts, odul: async (...a) => (await onlineGameDone(h.store, h.id, { peer: async () => null } as never, OCAK, { hands: 5, place: 1, okeys: 0 }), odul(...a)) } };
    expect((await h.ilk('al')).status).toBe(200);
    const rec = await h.rec();
    expect([rec.referral?.online, !!rec.ilk?.al]).toEqual([1, true]);
  });

  it('giriş sistemi kapalıyken bilet verilmez, hak durur', async () => {
    const w = dunya();
    const h = await w.hakli();
    w.kimlik = null;
    expect((await h.ilk('al')).status).toBe(503);
    expect(await h.oku()).toEqual({ durum: 'al' });
  });

  it('hesap silinip aynı kimlikle açılınca ikinci bilet yok; almadan silen hakkını yeniden kazanır', async () => {
    const w = dunya();
    const a = await w.hakli('g1');
    await a.bagla('a1', 'apple');
    await a.ilk('al');
    expect((await a.ist('delete')).status).toBe(200);
    const b = await w.hakli('g1');
    expect(await b.ilk('al')).toMatchObject({ status: 409, body: { reason: 'kimlik' } });
    expect((await b.rec()).ilk?.al).toBeUndefined();
    const c = await w.hesap({ createdAt: OCAK - GUN }); // hesapta bağlı ikinci kimlik de işaretli
    await c.bagla('a1', 'apple');
    await c.xp(XP4);
    expect((await c.ilk('al')).body.reason).toBe('kimlik');
    const d = await w.hakli('g3');
    await d.ist('delete');
    expect((await (await w.hakli('g3')).ilk('al')).status).toBe(200);
  });

  it('ödül izi başka girişleri etkilemez ve program bitince düşer', async () => {
    const w = dunya();
    const a = await w.hakli('g1');
    await a.ilk('al');
    const key = await extKey('test-biberi', { p: 'google', sub: 'g1' });
    expect(await authExtLogin(a.store, a.id, { p: 'google', sub: 'g1', key } as never, {}, OCAK)).toMatchObject({ status: 200 });
    await a.ist('delete');
    expect(await w.idx.exts.lookup(key)).toBeNull();
    expect(await w.idx.exts.odul(key, 'baska', AYAR.son)).toBe(false);
    w.git(AYAR.son);
    expect(await w.idx.exts.odul(key, 'baska', AYAR.son + GUN)).toBe(true);
  });
});

it('program bitmeden uzatılırsa silinen hesabın izi yeni bitişe kadar kalır', async () => {
  const w = dunya();
  const a = await w.hakli('g1');
  const c = await w.hakli('g2');
  await a.ilk('al');
  await c.ilk('al');
  await a.ist('delete');
  w.ayar = ayar({ son: '2027-02-20' });
  w.git(AYAR.son + GUN);
  await c.ist('delete'); // eski bitişten sonra silinen hesap da aynı
  for (const sub of ['g1', 'g2']) expect((await (await w.hakli(sub)).ilk('al')).body.reason, sub).toBe('kimlik');
  expect([izSonu(5, null), izSonu(5, { son: 9 }), izSonu(5, { son: 3 })]).toEqual([5, 9, 5]); // öne çekmek izi kısaltmaz
});

describe('bileti kullanma', () => {
  const dolu = { ...emptyPass(OCAK), pts: PASS.tiers * PASS.step };

  it('ayın ücretli yolunu açar; ücretli ve ücretsiz ödül ikisi de alınır; bilet biter', async () => {
    const w = dunya();
    const h = await w.hakli();
    expect((await h.ilk('kullan', { ay: '2027-01' })).body.reason).toBe('yok');
    expect((await h.ilk('al')).body.ilk).toEqual({ durum: 'bilet', ay: '2027-01', ends: an(2027, 2, 1, 0) });
    await h.store.save({ ...(await h.rec()), pass: dolu });
    const iki = await Promise.all([h.ilk('kullan', { ay: '2027-01' }), h.ilk('kullan', { ay: '2027-01' })]);
    expect(iki.map((r) => [r.status, r.body.pass?.paid?.sahip, r.body.ilk])).toEqual([[200, true, undefined], [200, true, undefined]]);
    expect(iki.filter((r) => r.body.already)).toHaveLength(1);
    expect((await h.rec()).paidPass).toEqual({ '2027-01': { k: 'bilet', at: OCAK, al: [] } });
    for (const lane of ['paid', 'free']) expect((await h.ist('passClaim', { lane, tier: 3 })).status, lane).toBe(200);
    expect((await h.rec()).passItems).toContain(PASS_THEMES.kis.paid.set.tile);
    expect(await h.oku()).toBeUndefined();
  });

  it('Pass olmayan ayda ve ay dönünce bilet durur; sonraki sezonda kullanılır', async () => {
    const w = dunya();
    const h = await w.hakli();
    await h.ilk('al');
    expect((await h.ilk('kullan', { ay: '2026-12' })).body.reason).toBe('ay');
    // ay dönünce bilet yeni ayın Pass'ine geçer; eski ayla kullanılamaz
    w.git(an(2027, 2, 1, 0));
    expect(await h.oku()).toMatchObject({ durum: 'bilet', ay: '2027-02' });
    expect((await h.ilk('kullan', { ay: '2027-01' })).body.reason).toBe('ay');
    w.git(an(2027, 3, 1, 0));
    expect(await h.oku()).toEqual({ durum: 'bilet' });
    expect((await h.ilk('kullan', { ay: '2027-02' })).body.reason).toBe('sezon');
    w.git(an(2028, 1, 5));
    expect((await h.ilk('kullan', { ay: '2028-01' })).body.pass?.paid?.sahip).toBe(true);
    w.git(an(2029, 1, 5));
    expect((await h.ilk('kullan', { ay: '2029-01' })).body.reason).toBe('yok'); // tek bilet
  });

  it('ayın yolu zaten açıksa bilet harcanmaz', async () => {
    const w = dunya();
    const h = await w.hakli();
    await h.ilk('al');
    await h.store.save({ ...(await h.rec()), paidPass: { '2027-01': { k: 'test', at: OCAK, al: [] } } });
    expect(await h.oku()).toMatchObject({ durum: 'bilet', acik: true });
    expect((await h.ilk('kullan', { ay: '2027-01' })).body.reason).toBe('acik');
    expect((await h.rec()).ilk?.ay).toBeUndefined();
    await h.store.save(ucretliGeriAl(await h.rec(), '2027-01', 'test', OCAK));
    expect((await h.ilk('kullan', { ay: '2027-01' })).status).toBe(200);
  });
});

it('test aracı yalnız test oyuncusunda: hak, bilet, sıfırla', async () => {
  const w = dunya();
  expect((await (await w.hesap()).ilk('test', { op: 'bilet' })).status).toBe(403);
  const t = await w.hesap({ redeemed: [TESTER_MARK] });
  expect((await t.ilk('test', { op: 'hak' })).body.ilk).toEqual({ durum: 'al' });
  expect((await t.ilk('al')).body.reason).toBe('kayit'); // kimliksiz hesaba bilet yok
  expect((await t.ilk('test', { op: 'bilet' })).body.ilk?.durum).toBe('bilet');
  expect((await t.ilk('test', { op: 'sifirla' })).body.ilk?.durum).toBe('kayit');
  for (const op of ['baska', 'toString', 7]) expect((await t.ilk('test', { op })).status).toBe(400);
});
