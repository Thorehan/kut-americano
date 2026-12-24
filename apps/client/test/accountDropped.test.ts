import { beforeEach, describe, expect, it, vi } from 'vitest';

// N40: sunucu 401 derse jeton silinmez, sessizce yeni hesap açılmaz; "oturum düştü" durumu döner.

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;
(globalThis as unknown as { document: unknown }).document = { addEventListener: () => {}, visibilityState: 'visible' };
(globalThis as unknown as { location: unknown }).location = { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' };

// modül her testte yeniden yüklenir; yüklü makinede ilk yükleme saniyeler sürebilir
vi.setConfig({ testTimeout: 30_000 });

type Call = { method: string; path: string; auth: string | null };
let calls: Call[] = [];
let handler: (c: Call) => { status: number; body: unknown } | null = () => null;
(globalThis as unknown as { fetch: unknown }).fetch = async (url: string, init: { method: string; headers: Record<string, string> }) => {
  const c = { method: init.method, path: new URL(url).pathname, auth: init.headers.authorization ?? null };
  calls.push(c);
  const r = handler(c);
  if (!r) throw new Error('ağ yok');
  return { status: r.status, json: async () => r.body };
};

const OLD = { id: 'kaaaaaaaaaaaaaaaaaaa', token: 'kaaaaaaaaaaaaaaaaaaa.GIZLI1', rev: 3, dirty: false };

async function fresh(persist?: unknown) {
  vi.resetModules();
  calls = [];
  if (persist === undefined) delete (globalThis as { navigator?: unknown }).navigator;
  else Object.defineProperty(globalThis, 'navigator', { value: persist, configurable: true, writable: true });
  return import('../src/account');
}

/** İlk eşitleme bitene kadar bekler (yüklü makinede sabit süreye güvenmez). */
const wait = async () => {
  for (let i = 0; i < 300; i++) {
    await new Promise((r) => setTimeout(r, 10));
    const st = JSON.stringify(calls.length);
    await new Promise((r) => setTimeout(r, 30));
    if (calls.length > 0 && st === JSON.stringify(calls.length)) return;
  }
};

beforeEach(() => {
  mem.clear();
});

describe('N40 oturum düştü (401)', () => {
  it('GET 401: jeton yerinde kalır, yedeklenir, yeni hesap AÇILMAZ, durum dropped, dinleyici bir kez çağrılır', async () => {
    mem.set('kut-account', JSON.stringify(OLD));
    handler = (c) => (c.method === 'GET' ? { status: 401, body: { error: 'Hesap bulunamadı.' } } : { status: 201, body: { id: 'kbbbbbbbbbbbbbbbbbbb', token: 'kbbbbbbbbbbbbbbbbbbb.YENI' } });
    const A = await fresh();
    let fired = 0;
    A.onSessionDropped(() => fired++);
    A.initAccount();
    await wait();
    expect(A.sessionDropped()).toBe(true);
    expect(A.syncState()).toBe('dropped');
    expect(fired).toBe(1);
    expect(calls.some((c) => c.method === 'POST' && c.path === '/v1/account')).toBe(false);
    expect(JSON.parse(mem.get('kut-account')!).token).toBe(OLD.token);
    const eski = JSON.parse(mem.get('kut-account-eski')!) as { id: string; token: string }[];
    expect(eski).toHaveLength(1);
    expect(eski[0]).toMatchObject({ id: OLD.id, token: OLD.token, rev: 3 });
    expect(A.accountId()).toBe(OLD.id);
  });

  it('yeniden dene: sunucu hâlâ tanımıyorsa dropped, ulaşılamıyorsa offline, tanırsa ok', async () => {
    mem.set('kut-account', JSON.stringify(OLD));
    handler = () => ({ status: 401, body: {} });
    const A = await fresh();
    A.initAccount();
    await wait();
    expect(await A.retryDroppedSession()).toBe('dropped');
    handler = () => null;
    expect(await A.retryDroppedSession()).toBe('offline');
    expect(A.sessionDropped()).toBe(true);
    handler = () => ({ status: 200, body: { rev: 3, profile: null } });
    expect(await A.retryDroppedSession()).toBe('ok');
    expect(A.sessionDropped()).toBe(false);
    expect(A.accountId()).toBe(OLD.id);
  });

  it('oyuncu "yeni hesap" derse: eski jeton yedekte kalır, yeni hesap eski jetonla istenmez', async () => {
    mem.set('kut-account', JSON.stringify(OLD));
    handler = (c) =>
      c.method === 'POST' && c.path === '/v1/account'
        ? { status: 201, body: { id: 'kbbbbbbbbbbbbbbbbbbb', token: 'kbbbbbbbbbbbbbbbbbbb.YENI' } }
        : c.auth?.includes('YENI')
          ? { status: 200, body: { rev: 1 } }
          : { status: 401, body: {} };
    const A = await fresh();
    A.initAccount();
    await wait();
    expect(A.sessionDropped()).toBe(true);
    expect(await A.startFreshAccount()).toBe(true);
    expect(A.sessionDropped()).toBe(false);
    expect(A.accountId()).toBe('kbbbbbbbbbbbbbbbbbbb');
    expect(calls.find((c) => c.method === 'POST' && c.path === '/v1/account')!.auth).toBeNull();
    expect(JSON.parse(mem.get('kut-account-eski')!)[0].token).toBe(OLD.token);
    expect(JSON.parse(mem.get('kut-account')!).token).toBe('kbbbbbbbbbbbbbbbbbbb.YENI');
  });

  it('ikinci düşüş ilk yedeğin üstüne yazmaz', async () => {
    mem.set('kut-account-eski', JSON.stringify([{ id: 'kccccccccccccccccccc', token: 'kccccccccccccccccccc.ILK', rev: 1, at: 1 }]));
    mem.set('kut-account', JSON.stringify(OLD));
    handler = () => ({ status: 401, body: {} });
    const A = await fresh();
    A.initAccount();
    await wait();
    const eski = JSON.parse(mem.get('kut-account-eski')!) as { token: string }[];
    expect(eski.map((e) => e.token)).toEqual(['kccccccccccccccccccc.ILK', OLD.token]);
  });

  it('sunucu hesabı tanımıyorken silme başarılı sayılmaz: cihazdaki kayıt durur; istenirse yalnız cihaz temizlenir', async () => {
    const baska = { id: 'kccccccccccccccccccc', token: 'kccccccccccccccccccc.ILK', rev: 1, at: 1 };
    mem.set('kut-account-eski', JSON.stringify([baska]));
    mem.set('kut-account', JSON.stringify(OLD));
    handler = () => ({ status: 401, body: { error: 'Hesap bulunamadı.' } });
    const A = await fresh();
    A.initAccount();
    await wait();
    expect(await A.deleteAccountWith()).toMatchObject({ ok: false, status: 401, reason: 'taninmadi' });
    expect(await A.deleteAccount()).toBe(false);
    expect(A.accountId()).toBe(OLD.id);
    expect(A.sessionDropped()).toBe(true);
    let fired = 0;
    A.onSessionDropped(() => fired++);
    A.forgetDevice();
    expect(A.accountId()).toBeNull();
    expect([A.sessionDropped(), fired]).toEqual([false, 1]);
    // bu hesabın jeton yedeği de gider, başka hesabınki kalır
    expect(JSON.parse(mem.get('kut-account-eski')!)).toEqual([baska]);
  });

  it('oyun açıkken hesap sunucudan gittiyse "yeniden dene" sunucuya gerçekten sorar', async () => {
    const { hesabiYenidenSor } = await import('../src/silSonuc');
    mem.set('kut-account', JSON.stringify(OLD));
    handler = () => ({ status: 200, body: { rev: 3, profile: null } });
    const A = await fresh();
    A.initAccount();
    await wait();
    expect(A.sessionDropped()).toBe(false);
    handler = () => ({ status: 401, body: { error: 'Hesap bulunamadı.' } });
    expect(await A.deleteAccountWith()).toMatchObject({ ok: false, reason: 'taninmadi' });
    const once = calls.length;
    expect(await hesabiYenidenSor(A)).toBe('dropped');
    expect(calls.length).toBeGreaterThan(once);
    expect(calls.some((c) => c.method === 'POST' && c.path === '/v1/account')).toBe(false);
    handler = () => null;
    expect(await hesabiYenidenSor(A)).toBe('offline');
    handler = () => ({ status: 200, body: { rev: 3, profile: null } });
    expect(await hesabiYenidenSor(A)).toBe('ok');
    expect(A.accountId()).toBe(OLD.id);
  });

  it('oturum düşmemişken sunucuya ulaşılamazsa "yeniden dene" offline der, sunucu tanıyorsa ok', async () => {
    const { hesabiYenidenSor } = await import('../src/silSonuc');
    mem.set('kut-account', JSON.stringify(OLD));
    handler = () => ({ status: 200, body: { rev: 3, profile: null } });
    const A = await fresh();
    A.initAccount();
    await wait();
    handler = () => null;
    expect(await hesabiYenidenSor(A)).toBe('offline');
    handler = () => ({ status: 200, body: { rev: 3, profile: null } });
    expect(await hesabiYenidenSor(A)).toBe('ok');
  });

  it('sunucu sildiyse cihazda da jeton kalmaz; sunucuya ulaşılamazsa hiçbir şey silinmez', async () => {
    mem.set('kut-account', JSON.stringify(OLD));
    mem.set('kut-account-eski', JSON.stringify([{ ...OLD, at: 1 }]));
    handler = () => null;
    const A = await fresh();
    A.initAccount();
    await wait();
    expect(await A.deleteAccountWith()).toMatchObject({ ok: false, status: 0 });
    expect(A.accountId()).toBe(OLD.id);
    handler = () => ({ status: 200, body: { ok: true } });
    expect(await A.deleteAccountWith()).toEqual({ ok: true });
    expect(A.accountId()).toBeNull();
    expect(mem.has('kut-account-eski')).toBe(false);
  });

  it('hesap hiç yokken eskisi gibi sessizce açılır (ilk açılış davranışı değişmedi)', async () => {
    handler = (c) => (c.method === 'POST' && c.path === '/v1/account' ? { status: 201, body: { id: 'kddddddddddddddddddd', token: 'kddddddddddddddddddd.T' } } : { status: 200, body: { rev: 1 } });
    const A = await fresh();
    A.initAccount();
    await wait();
    expect(A.sessionDropped()).toBe(false);
    expect(A.accountId()).toBe('kddddddddddddddddddd');
    expect(mem.has('kut-account-eski')).toBe(false);
  });
});

describe('N40 navigator.storage.persist()', () => {
  it('desteklenmiyorsa null; hata yutulur; destekleniyorsa sonucu döner; zaten kalıcıysa yeniden istemez', async () => {
    handler = () => null;
    let A = await fresh();
    expect(await A.requestPersistentStorage()).toBeNull();
    A = await fresh({ storage: {} });
    expect(await A.requestPersistentStorage()).toBeNull();
    A = await fresh({ storage: { persist: async () => { throw new Error('x'); } } });
    expect(await A.requestPersistentStorage()).toBeNull();
    const persist = vi.fn(async () => true);
    A = await fresh({ storage: { persisted: async () => false, persist } });
    expect(await A.requestPersistentStorage()).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);
    const again = vi.fn(async () => true);
    A = await fresh({ storage: { persisted: async () => true, persist: again } });
    expect(await A.requestPersistentStorage()).toBe(true);
    expect(again).not.toHaveBeenCalled();
  });
});
