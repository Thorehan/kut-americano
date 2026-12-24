import { expect, it } from 'vitest';
import { accountRequest, createAccount, gizlilikAcik, gizlilikRequest, gizlilikView, memoryAccounts, secretMatches } from '../src';

const KEY = 'k'.repeat(40);
const T = 1_800_000_000_000;
async function hesap() {
  const st = memoryAccounts().store('a1');
  await createAccount(st, 'a1', KEY, T);
  return { st, yaz: (body: unknown, now = T, key = KEY) => gizlilikRequest(st, key, body, secretMatches, now) };
}

it('yalnız "1" açar', () => {
  expect([undefined, '', '0', 'test', '1'].map((x) => gizlilikAcik({ GIZLILIK_KAYIT: x }))).toEqual([false, false, false, false, true]);
});

it('yalnız sürüm ve zaman yazılır; yinelenen ve eski sürüm ilk kaydı değiştirmez', async () => {
  const { st, yaz } = await hesap();
  const once = await st.load();
  expect(gizlilikView(once)).toEqual({ gizlilik: { v: 0 } });
  expect(await yaz({ v: 1, once: 60_000, baska: 'x' })).toEqual({ status: 200, body: { gizlilik: { v: 1 } } });
  expect(await st.load()).toEqual({ ...once, gizlilik: { v: 1, at: T - 60_000 } });
  await yaz({ v: 1 }, T + 5);
  expect((await st.load())!.gizlilik).toEqual({ v: 1, at: T - 60_000 });
  expect((await yaz({ v: 3 }, T + 9)).body).toEqual({ gizlilik: { v: 3 } });
  expect((await yaz({ v: 2 }, T + 10)).body).toEqual({ gizlilik: { v: 3 } });
  expect((await st.load())!.gizlilik).toEqual({ v: 3, at: T + 9 });
});

it('bozuk istek ve yanlış anahtar yazmaz; ileri saat geleceğe yazmaz', async () => {
  const { st, yaz } = await hesap();
  for (const b of [null, {}, { v: 0 }, { v: 1.5 }, { v: '1' }, { v: 1e9 }]) expect((await yaz(b)).status).toBe(400);
  expect((await yaz({ v: 1 }, T, 'x'.repeat(40))).status).toBe(401);
  expect((await st.load())!.gizlilik).toBeUndefined();
  await yaz({ v: 1, once: -5000 });
  expect((await st.load())!.gizlilik).toEqual({ v: 1, at: T });
});

it('profil yazımı kaydı korur, hesap silinince gider', async () => {
  const { st, yaz } = await hesap();
  await yaz({ v: 1 });
  expect((await accountRequest(st, 'put', KEY, { profile: { xp: 1 }, baseRev: 0 }, T)).status).toBe(200);
  expect((await st.load())!.gizlilik).toEqual({ v: 1, at: T });
  await accountRequest(st, 'delete', KEY, null, T);
  expect(await st.load()).toBeNull();
});
