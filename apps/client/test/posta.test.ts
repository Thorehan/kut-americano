import { beforeEach, expect, it, vi } from 'vitest';
import { REDEEM_CODES, generalFor, memoryAccounts, memoryGeneral, parseToken, postaDrop, postaTake, postaVersion, ownerPosta, ownerPostaOpOf, routeAccountApi, sha256Hex } from '@kut/core';

// Posta kutusu ve balonlar, istemci mantığı: sunucunun kullandığı çekirdeğe karşı (bellekte, ağ yok).

const mem = new Map<string, string>();
const g = globalThis as unknown as Record<string, unknown>;
g.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) };
g.document = { addEventListener: () => {}, visibilityState: 'visible' };
g.location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };
vi.setConfig({ testTimeout: 60_000 });
/** Varsayılan 1 sn, yük altında ilk açılışın isteklerine yetmiyordu. Sınır yalnız başarısızlıkta dolar. */
const WAIT = { timeout: 8000 };

let accounts = memoryAccounts();
let general = memoryGeneral();
let calls: string[] = [];
/** İstekler hesabıyla: önceki testlerin modül kopyaları yaşamayı sürdürür, geç kalan istekleri sayıma girmesin. */
let byAccount: [string | undefined, string][] = [];
let net: { down?: boolean; lose?: string; old?: boolean } = {};
g.fetch = async (url: string, init: RequestInit) => {
  const u = new URL(url);
  if (net.down) throw new Error('ağ yok');
  const m = init.method!;
  calls.push(`${m} ${u.pathname}`);
  const body = init.body ? JSON.parse(init.body as string) : null;
  const auth = (init.headers as Record<string, string>).authorization ?? null;
  const t = parseToken(auth);
  const op = ownerPostaOpOf(m, u.pathname);
  const v = net.old || m !== 'GET' || u.pathname !== '/v1/profile' ? null : postaVersion(u.searchParams.get('posta'));
  let r = net.old
    ? null
    : u.pathname === '/v1/posta/sil'
      ? await postaDrop(accounts.store(t!.id), t!.secret, body, { generals: async () => (await general.list()).list })
    : u.pathname === '/v1/posta/al'
      ? await postaTake(accounts.store(t!.id), t!.secret, body, { general: general.find })
      : op
        ? await ownerPosta(accounts.store(t!.id), t!.id, t!.secret, [t!.id], op, body, general)
        : null;
  if (u.pathname === '/v1/referral/ack') {
    const rec = accounts.map.get(t!.id)!;
    accounts.map.set(t!.id, { ...rec, referral: { ...rec.referral!, grants: rec.referral!.grants!.filter((x) => !body.ids.includes(x.id)) } });
    r = { status: 200, body: { ok: true } };
  }
  r ??= (await routeAccountApi(m, u.pathname, auth, v !== null ? { posta: 1 } : body, (id) => accounts.store(id))) ?? { status: 404, body: { error: 'Bulunamadı.' } };
  if (v !== null && r.status === 200) r.body = { ...(r.body as object), ...generalFor(await general.list(), v, Date.now()) };
  byAccount.push([t?.id ?? (r.body as { id?: string }).id, `${m} ${u.pathname}`]); // yeni hesabın kimliği yanıtta
  if (net.lose === u.pathname) throw new Error('yanıt kayboldu');
  return { status: r.status, json: async () => JSON.parse(JSON.stringify(r!.body)) };
};

async function device(store?: Map<string, string>, screen = true) {
  mem.clear();
  for (const [k, v] of store ?? []) mem.set(k, v);
  vi.resetModules();
  const A = await import('../src/account');
  const M = await import('../src/posta');
  const B = await import('../src/balon');
  const P = await import('../src/profile');
  if (screen) M.enablePosta();
  A.initAccount();
  await vi.waitFor(() => expect(A.syncState()).toMatch(/synced|offline/), WAIT);
  if (A.syncState() === 'synced') await A.refreshAccount();
  return { A, M, B, P };
}
const synced = (A: { syncState(): string }) => vi.waitFor(() => expect(A.syncState()).toBe('synced'), { timeout: 8000 });
const grant = (id: string, gid: string, kp = 200) => {
  const r = accounts.map.get(id)!;
  accounts.map.set(id, { ...r, referral: { online: 0, ...r.referral, grants: [...(r.referral?.grants ?? []), { id: gid, kp, text: 'Davetin tamamlandı', at: Date.now() }] } });
};
beforeEach(() => {
  accounts = memoryAccounts();
  general = memoryGeneral();
  calls = [];
  byAccount = [];
  net = {};
});

it('ekran yokken davet ödülü bugünkü gibi kendiliğinden gelir (yeni ve eski sunucu), başka hiçbir şey olmaz', async () => {
  for (const old of [false, true]) {
    net = { old };
    const { A, P } = await device(undefined, false);
    grant(A.accountId()!, 'g1');
    const kp = P.profile().kp;
    calls = [];
    await A.refreshAccount();
    expect(P.profile().kp).toBe(kp + 200);
    expect(A.takeGrants()).toMatchObject([{ kp: 200, text: 'Davetin tamamlandı', gain: { kp: 200 } }]);
    await vi.waitFor(() => expect(accounts.map.get(A.accountId()!)!.referral!.grants).toEqual([]), WAIT);
    await A.refreshAccount();
    expect(P.profile().kp).toBe(kp + 200);
    expect(A.takeGrants()).toEqual([]);
    // profil yazımı da ödülü kapatır: onay isteği ondan sonra gelebilir
    if (old) await vi.waitFor(() => expect(calls).toContain('POST /v1/referral/ack'), WAIT);
    else expect(calls).not.toContain('POST /v1/referral/ack');
    expect(calls).not.toContain('POST /v1/posta/al');
  }
});

it('AL: çift dokunma, tekrar, çevrimdışı kopya, ağ yok', async () => {
  let { A, M, P } = await device();
  grant(A.accountId()!, 'g1');
  await A.refreshAccount();
  expect(P.profile().kp).toBe(0); // ekran açıkken kendiliğinden eklenmez
  expect(M.postaBalon()).toBe(2); // davet + hoş geldin
  const [a, b] = await Promise.all([M.takeMail('g1'), M.takeMail('g1')]);
  expect(a).toMatchObject({ ok: true, kp: 200 });
  expect(b).toBe(a);
  expect(await M.takeMail('g1')).toEqual({ ok: true, already: true });
  expect(P.profile().kp).toBe(200);
  expect(M.postaList().find((x) => x.id === 'g1')).toMatchObject({ reward: 'alindi', read: true });
  expect(M.postaBalon()).toBe(1);
  expect(await M.hideMail('g1')).toEqual({ ok: true, deleted: ['g1'], late: [] });
  await synced(A);

  net.down = true;
  ({ A, M, P } = await device(new Map(mem)));
  expect(M.postaList().map((x) => [x.id, x.reward])).toEqual([['hosgeldin', 'al']]);
  expect(await M.takeMail('hosgeldin')).toMatchObject({ ok: false });
  expect(P.profile().kp).toBe(200);
});

it('yanıt kaybolur: KP sonraki okumada bir kez gelir', async () => {
  const { A, M, P } = await device();
  net.lose = '/v1/posta/al';
  expect((await M.takeMail('hosgeldin')).ok).toBe(false);
  net = {};
  await A.refreshAccount();
  expect(P.profile().kp).toBe(100);
  expect(A.takeGrants()).toMatchObject([{ kp: 100 }]);
  await A.refreshAccount();
  expect(P.profile().kp).toBe(100);
  expect(M.postaBalon()).toBe('nokta'); // ödül alındı ama mesaj henüz okunmadı
  M.readMail('hosgeldin');
  expect(M.postaBalon()).toBe(0);
});

it('AL sonrası başka cihaz araya yazar (409): KP geri gelir, kart ikinci kez çıkmaz', async () => {
  for (const screen of [true, false]) {
    accounts = memoryAccounts();
    const { A, M, P } = await device(undefined, screen);
    const id = A.accountId()!;
    grant(id, 'g1');
    const rec = accounts.map.get(id)!;
    if (screen) {
      await A.refreshAccount();
      await M.takeMail('g1');
      accounts.map.set(id, { ...accounts.map.get(id)!, rev: rec.rev + 1, profile: { ...(rec.profile as object), xp: 7 } });
    } else {
      // okuma ile yazma arasına başka cihaz girer
      const real = g.fetch as (u: string, i: RequestInit) => Promise<unknown>;
      let once = true;
      g.fetch = async (u: string, i: RequestInit) => {
        if (once && i.method === 'PUT') {
          once = false;
          accounts.map.set(id, { ...accounts.map.get(id)!, rev: rec.rev + 1, profile: { ...(rec.profile as object), xp: 7 } });
        }
        return real(u, i);
      };
      await A.refreshAccount();
      g.fetch = real;
    }
    await vi.waitFor(() => expect(accounts.map.get(id)!.profile).toMatchObject({ kp: 200, xp: 7, grantsDone: ['g1'] }), { timeout: 9000 });
    expect(P.profile().kp).toBe(200);
    expect(A.takeGrants().length).toBe(screen ? 0 : 1);
  }
});

it('genel mesaj: önce açılmış hesap alır, sonra açılan ödülsüz görür; okundu / gizle; yapımcı uçları', async () => {
  const { A, M, P } = await device();
  await new Promise((r) => setTimeout(r, 5));
  const sent = await M.sendOwnerMail({ title: 'Özür', text: 'Beklettik.', kp: 150, link: 'magaza', key: 'anahtar-1' });
  expect(sent).toMatchObject({ ok: true, mail: { kp: 150 } });
  expect(await M.sendOwnerMail({ title: '', text: 'x', key: 'anahtar-2' })).toMatchObject({ ok: false, field: 'title' });
  const id = (sent as { mail: { id: string } }).mail.id;
  await A.refreshAccount();
  const row = () => M.postaList().find((x) => x.id === id);
  expect(row()).toMatchObject({ kind: 'genel', kp: 150, reward: 'al', daysLeft: 30, link: 'magaza' });
  expect(await M.takeMail(id)).toMatchObject({ ok: true, kp: 150 });
  expect(P.profile().kp).toBe(150);
  await synced(A);

  const second = await device(new Map([...mem].filter(([k]) => k === 'kut-posta'))); // başka hesabın kopyası gösterilmez
  await new Promise((r) => setTimeout(r, 5));
  const r2 = second.M.postaList().find((x) => x.id === id)!;
  expect(r2).toMatchObject({ reward: 'yok', read: false });
  expect(r2).not.toHaveProperty('kp');
  await second.M.takeMail('hosgeldin');
  expect(second.M.postaBalon()).toBe('nokta');
  second.M.readMail(id);
  expect(second.M.postaBalon()).toBe(0);
  await second.M.hideMail(id);
  expect(second.M.postaList().map((x) => x.id)).toEqual(['hosgeldin']);
  expect(await second.M.offOwnerMail(id)).toEqual({ ok: true });
  expect(await second.M.ownerMails()).toMatchObject({ ok: true, list: [{ id, off: true }] });
});

it('silme: tek, toplu, onay, çevrimdışı; ödüllü silinen ikinci cihazda da gelmez', async () => {
  const { A, M, P } = await device();
  const id = A.accountId()!;
  await new Promise((r) => setTimeout(r, 5));
  await general.create({ title: 'a', text: 'b', kp: 50 });
  await general.create({ title: 'bilgi', text: 'b' });
  grant(id, 'g1');
  await A.refreshAccount();
  const ids = M.postaList().map((x) => x.id);
  const info = M.postaList().find((x) => x.title === 'bilgi')!.id;
  expect(ids).toHaveLength(4);
  // onaysız: hiçbiri silinmez, ekrana sayı döner
  expect(await M.hideMail(ids)).toEqual({ ok: false, confirm: { count: 3, kp: 350 } });
  expect(M.postaList()).toHaveLength(4);
  // çevrimdışı: ödüllü silinmez, ödülsüz silinir
  net = { down: true };
  expect(await M.hideMail(ids, { rewards: true })).toMatchObject({ ok: false, message: expect.stringContaining('Bağlantı gerekli') });
  expect(M.postaList()).toHaveLength(4);
  expect(await M.hideMail(info)).toMatchObject({ ok: true, deleted: [info] });
  net = {};
  expect(await M.hideMail(ids, { rewards: true })).toMatchObject({ ok: true, late: [], deleted: expect.arrayContaining(['g1', 'hosgeldin']) });
  expect(M.postaList()).toEqual([]);
  expect(M.postaBalon()).toBe(0);
  const acc = JSON.parse(mem.get('kut-account')!) as object;
  const two = await device(new Map([['kut-account', JSON.stringify({ ...acc, rev: 0, dirty: false })]]));
  expect(two.M.postaList().map((x) => x.id).filter((x) => x !== info)).toEqual([]);
  expect([P.profile().kp, two.P.profile().kp]).toEqual([0, 0]);
  expect(await two.M.takeMail('hosgeldin')).toMatchObject({ ok: false });
  await two.A.refreshAccount(); // arkada süren okuma sonraki teste taşmasın
});

it('silerken ödül başka cihazda alınmış: KP kaybolmaz, mesaj kalkar; süren AL beklenir', async () => {
  const { A, M, P } = await device();
  const id = A.accountId()!;
  grant(id, 'g1');
  await A.refreshAccount();
  const tok = (JSON.parse(mem.get('kut-account')!) as { token: string }).token.split('.')[1];
  await postaTake(accounts.store(id), tok, { id: 'g1' }, { general: general.find });
  expect(await M.hideMail('g1', { rewards: true })).toEqual({ ok: true, deleted: ['g1'], late: ['g1'] });
  await vi.waitFor(() => expect(P.profile().kp).toBe(200), WAIT);
  expect(M.postaList().map((x) => x.id)).toEqual(['hosgeldin']);
  const al = M.takeMail('hosgeldin');
  expect(await M.hideMail('hosgeldin')).toMatchObject({ ok: true });
  expect(await al).toMatchObject({ ok: true, kp: 100 });
  expect(P.profile().kp).toBe(300);
  expect(M.postaList()).toEqual([]);
});

it("KP'li hediye kodu: ekran açıkken kutuya, yokken eskisi gibi", async () => {
  REDEEM_CODES.push({ hash: await sha256Hex('DENEMEKODU1'), reward: { label: 'Deneme', kp: 70 } });
  try {
    const { A, M } = await device();
    const r = await A.redeemCode('deneme-kodu-1');
    expect(r).toMatchObject({ ok: true, reward: { label: 'Deneme' } });
    expect((r as { reward: { kp?: number } }).reward.kp).toBeUndefined();
    await A.refreshAccount();
    expect(await M.takeMail((r as { mail: string }).mail)).toMatchObject({ ok: true, kp: 70 });
    const old = await device(undefined, false);
    expect(await old.A.redeemCode('deneme-kodu-1')).toEqual({ ok: true, already: false, reward: { label: 'Deneme', kp: 70 } });
  } finally {
    REDEEM_CODES.pop();
  }
});

it('balonlar: eski oyuncuda hiçbiri yanmaz; yenilik noktası görülünce söner; alınacakta sayı', async () => {
  const eski = { name: 'Eski', badges: ['tutorial', 'champion_1'], badgeVersion: 2, tasks: { day: '2026-1-1', daily: [], week: '2026-1-1', weekly: [] } };
  const { B, P } = await device(new Map([['kut-profile', JSON.stringify(eski)]]));
  for (const y of ['rozetler', 'magaza', 'pass', 'kurallar'] as const) expect(B.balon(y)).toBe(0);
  B.sawBalon('gorevler');
  expect(B.balon('gorevler')).toBe(0);
  B.markSeen({ day: '2026-1-1' });
  expect(B.balon('gorevler')).toBe('nokta');
  const { DAILY_TASKS } = await import('../src/progress');
  const t = P.profile().tasks.daily[0];
  t.progress = DAILY_TASKS.find((d) => d.id === t.id)!.target;
  expect(B.balon('gorevler')).toBe(1);
  P.award('champion_2'); // Altın Varak ıstakayı da açar
  expect(B.newBadgeIds()).toEqual(['champion_2']);
  // ödülü bekleyen rozet sayı gösterir; alınınca yalnız "yeni" noktası kalır
  expect([B.balon('rozetler'), B.balon('rack'), B.balon('tile'), B.balon('magaza')]).toEqual([1, 'nokta', 0, 'nokta']);
  P.claimBadges(['champion_2']);
  expect(B.balon('rozetler')).toBe('nokta');
  B.sawBalon('rozetler');
  B.sawBalon('rack');
  expect([B.balon('rozetler'), B.balon('magaza')]).toEqual([0, 0]);
  B.markSeen({ rules: 0 });
  expect(B.balon('kurallar')).toBe('nokta');
  B.sawBalon('kurallar');
  expect(B.balon('kurallar')).toBe(0);
  expect((JSON.parse(mem.get('kut-profile')!) as { seen: unknown }).seen).toEqual(P.profile().seen);
});

it('yepyeni hesap: kutu ilk açılışta gelir, tek ek okuma; sonraki yedeklerde ve açılışlarda ek istek yok', async () => {
  const count = (A: { accountId(): string | null }, x: string) => byAccount.filter(([id, c]) => id === A.accountId() && c === x).length;
  /** `device` gibi, ama elle ikinci okuma yapmadan (gerçek ilk açılış). */
  const open = async (store?: Map<string, string>) => {
    mem.clear();
    for (const [k, v] of store ?? []) mem.set(k, v);
    vi.resetModules();
    byAccount = [];
    const A = await import('../src/account');
    const M = await import('../src/posta');
    const P = await import('../src/profile');
    M.enablePosta();
    const seen = vi.fn();
    M.onPosta(seen);
    A.initAccount();
    return { A, M, P, seen };
  };
  const d = await open();
  await vi.waitFor(() => expect(d.M.postaActive()).toBe(true), { timeout: 5000 });
  await synced(d.A);
  expect(d.seen).toHaveBeenCalled(); // açık ekran haberdar olur
  expect(d.M.postaList()).toMatchObject([{ id: 'hosgeldin', reward: 'al', kp: 100 }]);
  expect(d.M.postaList()[0].at).toBeGreaterThan(0);
  expect(await d.M.takeMail('hosgeldin')).toMatchObject({ ok: true, kp: 100 });
  await vi.waitFor(() => expect(count(d.A, 'PUT /v1/profile')).toBe(2), { timeout: 8000 });
  await synced(d.A);
  await new Promise((r) => setTimeout(r, 300));
  expect([count(d.A, 'POST /v1/account'), count(d.A, 'GET /v1/profile')]).toEqual([1, 1]);

  const again = await open(new Map(mem));
  await vi.waitFor(() => expect(again.A.syncState()).toBe('synced'), { timeout: 8000 });
  await new Promise((r) => setTimeout(r, 300));
  expect([count(again.A, 'POST /v1/account'), count(again.A, 'GET /v1/profile')]).toEqual([0, 1]); // bugünkü tek okuma
});

it('yepyeni hesap, ilk yedek gitmedi: kutu yedek gidince okunur', async () => {
  mem.clear();
  vi.resetModules();
  const A = await import('../src/account');
  const M = await import('../src/posta');
  M.enablePosta();
  net.lose = '/v1/profile';
  A.initAccount();
  await vi.waitFor(() => expect(calls).toContain('PUT /v1/profile'), { timeout: 5000 });
  await vi.waitFor(() => expect(A.syncState()).toBe('offline'), WAIT);
  expect(M.postaActive()).toBe(false);
  net.lose = undefined;
  await A.refreshAccount();
  await vi.waitFor(() => expect(M.postaActive()).toBe(true), { timeout: 5000 });
});
