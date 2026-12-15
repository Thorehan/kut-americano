import { expect, it } from 'vitest';
import { OFFLINE_KP, accountRequest, createAccount, memoryAccounts, newAccountCredentials, postaDrop, postaTake, trDayNum, type MailView, type OfflineReply } from '../src';

// K36: internetsiz bot oyununun KP'si (POSTA-PLAN §13): gün toplamı gelir, sunucu yalnız yeni kısmı kutuya yazar.

const DAY = 86_400_000;

async function world(ageDays = 30) {
  const w = { now: 1_800_000_000_000 };
  const accounts = memoryAccounts();
  const { id, secret } = newAccountCredentials();
  const st = accounts.store(id);
  await createAccount(st, id, secret, w.now - ageDays * DAY);
  let profile: Record<string, unknown> = { kp: 0 };
  const put = async (offlineKp?: unknown, baseRev?: number) => {
    const rev = (await st.load())!.rev;
    const r = await accountRequest(st, 'put', secret, { profile, baseRev: baseRev ?? rev, ...(offlineKp !== undefined ? { offlineKp } : {}) }, w.now);
    return { status: r.status, body: r.body as Record<string, unknown>, off: (r.body as { offlineKp?: OfflineReply }).offlineKp };
  };
  const mail = async () => ((await accountRequest(st, 'get', secret, { posta: 1 }, w.now)).body as { mail: MailView }).mail;
  const kps = async () => (await mail()).items.filter((x) => x.id.startsWith('i:')).map((x) => x.kp);
  const take = (mid: string) => postaTake(st, secret, { id: mid }, { general: async () => null }, w.now);
  const drop = (mid: string) => postaDrop(st, secret, { ids: [mid] }, { generals: async () => [] }, w.now);
  return Object.assign(w, { st, put, mail, kps, take, drop, today: () => trDayNum(w.now), setProfile: (p: Record<string, unknown>) => void (profile = p) });
}

it('aynı paket iki kez: bir kez yazılır; toplam büyüyünce yalnız fark eklenir', async () => {
  const w = await world();
  const d = w.today();
  expect((await w.put([{ d, kp: 100 }])).off).toEqual({ days: [{ d, kp: 100 }], done: [], added: 100 });
  expect((await w.put([{ d, kp: 100 }])).off).toEqual({ days: [{ d, kp: 100 }], done: [], added: 0 });
  expect((await w.put([{ d, kp: 100 }, { d, kp: 100 }])).off!.added).toBe(0);
  expect((await w.put([{ d, kp: 175 }])).off!.added).toBe(75);
  expect(await w.kps()).toEqual([175]); // tek mesaj
  const m = (await w.mail()).items[0];
  expect(m.text).toContain('175 KP');
  expect(m.k).toBe('bilgi'); // yayındaki kutu ekranının bildiği tür
  expect(m.taken).toBeUndefined();
});

it('iki cihaz: günün büyük toplamı geçerli, toplanmaz', async () => {
  const w = await world();
  const d = w.today();
  await w.put([{ d, kp: 120 }]);
  const b = await w.put([{ d, kp: 200 }]);
  expect(b.off).toMatchObject({ days: [{ d, kp: 200 }], added: 80 });
  expect((await w.put([{ d, kp: 150 }])).off).toMatchObject({ days: [{ d, kp: 200 }], added: 0 });
  expect(await w.kps()).toEqual([200]);
});

it('günlük sınır 300; 7 gün en çok 2.100', async () => {
  const w = await world();
  const d = w.today();
  expect((await w.put([{ d, kp: 999_999 }])).off!.added).toBe(OFFLINE_KP.day);
  const days = Array.from({ length: 12 }, (_, i) => ({ d: d - i, kp: 5000 }));
  const r = await w.put(days);
  expect(r.off!.added).toBe(6 * 300);
  expect(r.off!.done.sort()).toEqual(days.slice(1).map((x) => x.d).sort());
  expect(await w.kps()).toEqual([2100]);
  expect((await w.put(days)).off!.added).toBe(0);
});

it('7 günden eski, hesap açılışından önceki ve ileri gün sayılmaz; yarın bekler ve günü gelince sayılır', async () => {
  const w = await world(3);
  const d = w.today();
  const r = await w.put([{ d: d - 3, kp: 10 }, { d: d - 4, kp: 100 }, { d: d - 7, kp: 100 }, { d: d + 1, kp: 50 }, { d: d + 2, kp: 100 }]);
  expect(r.off!.added).toBe(10);
  expect(r.off!.done.sort()).toEqual([d - 3, d - 4, d - 7, d + 2].sort()); // yarın silinmez
  w.now += DAY;
  expect((await w.put([{ d: d + 1, kp: 50 }])).off!.added).toBe(50);

  const old = await world();
  const t = old.today();
  expect((await old.put([{ d: t - 6, kp: 30 }, { d: t - 7, kp: 30 }])).off!.added).toBe(30);
});

it('AL ve fiş: bir kez; alındıktan ya da silindikten sonra gelen kısım yeni mesaj olur', async () => {
  const w = await world();
  const d = w.today();
  await w.put([{ d, kp: 100 }]);
  const a = (await w.mail()).items[0];
  expect((await w.take(a.id)).body).toEqual({ receipt: { id: a.id, kp: 100 } });
  await w.put([{ d, kp: 160 }]); // fiş açıkken gelen tutar ona karışmaz
  expect((await w.mail()).receipts).toEqual([{ id: a.id, kp: 100 }]);
  expect((await w.kps()).sort()).toEqual([100, 60].sort());
  w.setProfile({ kp: 100, grantsDone: [a.id] });
  await w.put([{ d, kp: 160 }]);
  expect((await w.mail()).receipts).toEqual([]);
  expect((await w.take(a.id)).body).toEqual({ already: true });
  const b = (await w.mail()).items.find((x) => x.id.startsWith('i:') && !x.taken)!;
  await w.drop(b.id);
  expect((await w.put([{ d, kp: 160 }])).off!.added).toBe(0); // silinen geri gelmez
  expect((await w.put([{ d, kp: 200 }])).off!.added).toBe(40);
});

it('alan yoksa hiçbir şey değişmez; bozuk veri ve eski sürümle yazma (409) bir şey eklemez', async () => {
  const w = await world();
  const d = w.today();
  const r = await w.put();
  expect('offlineKp' in r.body).toBe(false);
  expect((await w.st.load())!.offline).toBeUndefined();
  expect((await w.st.load())!.mail).toBeUndefined();
  for (const bad of ['x', 5, {}, null]) expect((await w.put(bad)).off).toBeUndefined();
  const junk = [null, {}, { d, kp: -5 }, { d, kp: NaN }, { d, kp: '300' }, { d: 1.5, kp: 10 }, { d: '1', kp: 10 }];
  expect((await w.put(junk)).off!.added).toBe(0);
  expect((await w.put([{ d, kp: 100 }], 0)).status).toBe(409);
  expect(await w.kps()).toEqual([]);
});
