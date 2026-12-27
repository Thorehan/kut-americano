import { CAP_EK_MASA, EK_MASA_KAPALI, TABLES, TUM_MASALAR, masaView } from '@kut/core';
import { beforeEach, expect, it, vi } from 'vitest';

// Ek masalar yalnız sunucu duyurunca görünür; eski cihaz kaydı (dört masa) kilidi hesaplarken hata vermez.

let yanit: readonly string[] | null = null;
vi.mock('../src/net/yetenek', () => ({ sunucuYetenek: async () => yanit }));
const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
  location: { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost', href: 'http://localhost/' },
});

beforeEach(() => {
  mem.clear();
  yanit = null;
  vi.resetModules();
});

it('duyuru yoksa ya da sunucuya ulaşılamazsa dört masa', async () => {
  const m = await import('../src/masalar');
  expect(m.masalar()).toEqual(TABLES);
  expect(await m.masalariOgren()).toBe(false);
  yanit = ['baska'];
  expect(await m.masalariOgren()).toBe(false);
  expect(m.masalar()).toEqual(TABLES);
});

it('duyuru gelince altı masa; değişiklik bir kez bildirilir, kopukluk listeyi geri almaz', async () => {
  const m = await import('../src/masalar');
  yanit = [CAP_EK_MASA];
  expect(await m.masalariOgren()).toBe(true);
  expect(m.masalar()).toEqual(TUM_MASALAR);
  expect(await m.masalariOgren()).toBe(false);
  yanit = null;
  expect(await m.masalariOgren()).toBe(false);
  expect(m.masalar()).toEqual(TUM_MASALAR);
});

it('ek masası olmayan eski cihaz kaydında kilit hesaplanır', async () => {
  const v = masaView({ xp: 0, tables: { aga: { games: 12, wins: 12 } } });
  for (const t of ['ustabasi', 'pasa'] as const) delete v.tables[t];
  mem.set('kut-account', JSON.stringify({ id: 'ka', token: 'ka.x', rev: 1, dirty: false }));
  mem.set('kut-masa', JSON.stringify({ id: 'ka', v: { ...v, level: 25 } }));
  const A = await import('../src/account');
  const m = await import('../src/masalar');
  A.applyMasa({ ...v, level: 25 });
  for (const t of TUM_MASALAR) expect(m.masaKilidi(t.id).open).toBeTypeOf('boolean');
  expect(m.masaKilidi('pasa')).toMatchObject({ wins: { table: 'aga', have: 12 } });
});

it('maç bozulunca son seçilen masaya dönülür; duyuru yoksa, ulaşılamazsa ya da KP yetmezse Çaylak', async () => {
  const m = await import('../src/masalar');
  const don = (son: string | null, kp = 30000) => m.donulecekMasa(son, () => kp);
  expect(await don('pasa')).toBe('caylak'); // ulaşılamadı
  yanit = [];
  expect(await don('pasa')).toBe('caylak'); // duyuru yok
  expect(await don('aga')).toBe('aga');
  yanit = [CAP_EK_MASA];
  expect(await don('pasa')).toBe('pasa'); // liste daha önce sorulmamış olsa da
  expect(await don('pasa', 24999)).toBe('caylak');
  expect(await don(null)).toBe('caylak');
  expect(await don('tanimsiz')).toBe('caylak');
});

it('kapalı masanın yanıtı mesajıyla ekrana geçer, arama durur', async () => {
  const gelen: Record<string, unknown>[] = [];
  const giden: Record<string, unknown>[] = [];
  let ws!: { onopen?: () => void; onmessage?: (e: { data: string }) => void };
  class Soket {
    static OPEN = 1;
    readyState = 1;
    constructor() {
      ws = this;
    }
    send(x: string) {
      giden.push(JSON.parse(x));
    }
    close() {}
  }
  vi.stubGlobal('WebSocket', Soket);
  const { MatchQueue } = await import('../src/net/matchmaking');
  const q = new MatchQueue();
  q.on((e) => void gelen.push(e as unknown as Record<string, unknown>));
  q.join({ name: 'A', avatar: 0, color: 0 } as never, 'short', 'pasa');
  ws.onopen!();
  ws.onmessage!({ data: JSON.stringify({ t: 'matchFailed', requeued: false, message: EK_MASA_KAPALI }) });
  expect(giden[0]).toMatchObject({ t: 'queue', table: 'pasa' });
  expect(gelen).toEqual([{ t: 'matchFailed', requeued: false, message: EK_MASA_KAPALI }]);
  expect(q.active).toBe(false);
  vi.unstubAllGlobals();
});
