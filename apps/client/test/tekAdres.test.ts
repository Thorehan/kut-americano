import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Yayında tek sunucu adresi var: adres açılmayınca her bağlantı aynı adresle sürer (sahte ağ; ekran yok).
const ADRES = 'wss://api.kuralokey.com';
vi.mock('../src/account', () => ({ accountToken: () => 'jeton', publicCard: () => null, applyGuest: () => {}, applyMasa: () => {}, accountApi: async () => ({ status: 200, body: { code: 'K', friends: [], incoming: [], outgoing: [] } }) }));

class Sock {
  static OPEN = 1;
  static all: Sock[] = [];
  readyState = 0;
  sent: Record<string, unknown>[] = [];
  onopen?: () => void;
  onclose?: (() => void) | null;
  onerror?: (() => void) | null;
  onmessage?: (e: { data: string }) => void;
  constructor(readonly url: string) {
    Sock.all.push(this);
  }
  send(m: string) {
    this.sent.push(JSON.parse(m));
  }
  close() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose?.();
  }
  ac() {
    this.readyState = 1;
    this.onopen!();
  }
  al(m: object) {
    this.onmessage!({ data: JSON.stringify(m) });
  }
}
const son = () => Sock.all[Sock.all.length - 1];
const bekle = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const depo = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.clearAllTimers();
  Sock.all = [];
  Object.assign(globalThis, {
    WebSocket: Sock,
    document: { visibilityState: 'visible', addEventListener: () => {} },
    location: { hostname: 'oyna.kuralokey.com', protocol: 'https:', search: '', host: 'oyna.kuralokey.com', href: 'https://oyna.kuralokey.com/' },
    localStorage: depo(),
    sessionStorage: depo(),
  });
});

it('yayında, eski ve yeni adreste, tek sunucu adresi var', async () => {
  for (const hostname of ['oyna.kuralokey.com', 'thorehan.github.io']) {
    vi.resetModules();
    Object.assign(globalThis, { location: { hostname } });
    expect((await import('../src/net/connection')).SERVER_URLS).toEqual([ADRES]);
  }
});

it('istemci kodunda sağlayıcının verdiği sunucu adresi yok', () => {
  const kok = join(__dirname, '../src');
  const bulunan = readdirSync(kok, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && readFileSync(join(kok, f), 'utf8').includes('workers.dev'));
  expect(bulunan).toEqual([]);
});

describe('oda bağlantısı', () => {
  it('açılmayan bağlantı artan beklemeyle aynı adreste yinelenir, açılınca bekleyen ileti gider', async () => {
    const { connection } = await import('../src/net/connection');
    connection.openRoom('ABCD');
    connection.send({ t: 'ping' });
    for (const ara of [800, 1600, 3200]) {
      const n = Sock.all.length;
      son().close();
      expect(connection.status).toBe('closed');
      await bekle(ara - 1);
      expect(Sock.all).toHaveLength(n);
      await bekle(1);
      expect(Sock.all).toHaveLength(n + 1);
    }
    son().ac();
    expect(connection.status).toBe('open');
    expect(son().sent).toContainEqual({ t: 'ping' });
    expect(new Set(Sock.all.map((s) => s.url))).toEqual(new Set([`${ADRES}/ws?code=ABCD`]));
  });

  it('askıda kalan bağlantı süre dolunca bırakılır ve aynı adresle yeniden kurulur', async () => {
    const { connection } = await import('../src/net/connection');
    connection.openNew();
    await bekle(6000);
    expect(Sock.all[0].readyState).toBe(3);
    await bekle(200);
    expect(Sock.all.map((s) => s.url)).toEqual([`${ADRES}/ws?new=1`, `${ADRES}/ws?new=1`]);
    son().ac();
    await bekle(20_000);
    expect(Sock.all).toHaveLength(2);
    expect(connection.status).toBe('open');
  });

  it('oyun ortasında kopan bağlantı aynı koltuğa döner', async () => {
    const { connection } = await import('../src/net/connection');
    connection.openRoom('ABCD');
    son().ac();
    son().al({ t: 'joined', code: 'ABCD', token: 'koltuk' });
    son().close();
    await bekle(800);
    son().close(); // ilk deneme de düşer
    await bekle(1600);
    son().ac();
    expect(Sock.all).toHaveLength(3);
    expect(son().url).toBe(`${ADRES}/ws?code=ABCD`);
    expect(son().sent[0]).toMatchObject({ t: 'rejoin', code: 'ABCD', token: 'koltuk' });
  });
});

describe('maç arama', () => {
  const kur = async () => {
    const { matchQueue } = await import('../src/net/matchmaking');
    const olay: string[] = [];
    matchQueue.on((e) => void olay.push('kind' in e ? e.kind : e.t));
    return { q: matchQueue, olay, ara: () => matchQueue.join({ name: 'Ali' } as never) };
  };

  it('ilk bağlantı açılmazsa aynı adreste bir kez daha denenir, oyuncu uyarı görmez', async () => {
    const { q, olay, ara } = await kur();
    ara();
    son().close();
    expect(Sock.all.map((s) => s.url)).toEqual([`${ADRES}/mm`, `${ADRES}/mm`]);
    son().ac();
    expect(son().sent[0]).toMatchObject({ t: 'queue' });
    expect(olay).toEqual([]);
    expect(q.active).toBe(true);
  });

  it('ikincisi de açılmazsa arama biter; yeniden arayınca hak yenilenir', async () => {
    const { q, olay, ara } = await kur();
    ara();
    son().close();
    son().close();
    expect(olay).toEqual(['closed']);
    expect(q.active).toBe(false);
    await bekle(60_000);
    expect(Sock.all).toHaveLength(2);
    ara();
    son().close();
    expect(Sock.all).toHaveLength(4);
    ara();
    son().ac();
    expect(son().url).toBe(`${ADRES}/mm`);
    expect(son().sent[0]).toMatchObject({ t: 'queue', acc: 'jeton' });
  });

  it('askıda kalan arama iki denemede biter; arada vazgeçilirse yenisi açılmaz', async () => {
    const { q, olay, ara } = await kur();
    ara();
    await bekle(6000);
    expect(olay).toEqual([]);
    await bekle(6000);
    expect(olay).toEqual(['closed']);
    ara();
    q.stop();
    await bekle(20_000);
    expect(Sock.all).toHaveLength(3);
    expect(olay).toEqual(['closed']);
  });

  it('kopan sıraya aynı adresten yeniden girilir', async () => {
    const { q, olay, ara } = await kur();
    ara();
    son().ac();
    son().close();
    expect(olay).toEqual(['reconnecting']);
    await bekle(500);
    son().close();
    await bekle(1000);
    son().ac();
    expect(Sock.all.map((s) => s.url)).toEqual(Array(3).fill(`${ADRES}/mm`));
    expect(son().sent[0]).toMatchObject({ t: 'queue' });
    expect(q.active).toBe(true);
  });
});

it('çevrimiçi bağlantısı açılmayınca artan beklemeyle aynı adreste yinelenir', async () => {
  (await import('../src/net/friends')).initFriends();
  await bekle(1600);
  expect(Sock.all).toHaveLength(1);
  son().close();
  await bekle(1999);
  expect(Sock.all).toHaveLength(1);
  await bekle(1);
  son().close();
  await bekle(4000);
  son().ac();
  expect(Sock.all.map((s) => s.url)).toEqual(Array(3).fill(`${ADRES}/presence`));
  expect(son().sent[0]).toMatchObject({ t: 'hello', token: 'jeton' });
});

it('hesap isteği ulaşmazsa bir kez denenir ve biter; ağ gelince aynı adresten yanıt alır', async () => {
  localStorage.setItem('kut-account', JSON.stringify({ id: 'x', token: 'x.y', rev: 0, dirty: false }));
  const istek: string[] = [];
  let ag = false;
  Object.assign(globalThis, {
    fetch: async (u: string) => {
      istek.push(u);
      if (!ag) throw new Error('ağ yok');
      return { status: 200, json: async () => ({ protokol: ['x'] }) };
    },
  });
  const { surumYetenek, accountApi } = await vi.importActual<typeof import('../src/account')>('../src/account');
  expect(await surumYetenek()).toBe(null);
  expect(await accountApi('GET', '/v1/deneme')).toBe(null);
  expect(istek).toHaveLength(2);
  ag = true;
  expect(await surumYetenek()).toEqual(['x']);
  expect((await accountApi('GET', '/v1/deneme'))?.status).toBe(200);
  expect(istek.every((u) => u.startsWith('https://api.kuralokey.com/v1/'))).toBe(true);
});
