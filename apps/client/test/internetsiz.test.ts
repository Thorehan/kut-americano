import { readFileSync } from 'node:fs';
import { beforeEach, expect, it, vi } from 'vitest';

// K36 internetsiz görünüm: internet isteyen düğme gri ve soluk olur, nedenini söyler, bağlantı gelince eski hâline döner.

let off = false;
const dinleyen = new Set<(v: boolean) => void>();
const uyari = vi.fn();
vi.mock('../src/net/online', () => ({ isOffline: () => off, onOfflineChange: (f: (v: boolean) => void) => (dinleyen.add(f), () => void dinleyen.delete(f)) }));
vi.mock('../src/ui/notice', () => ({ showNotice: (...a: unknown[]) => uyari(...a) }));
vi.mock('../src/sfx', () => ({ sfx: { error: () => {} }, haptic: () => {} }));
vi.mock('../src/ui/tokens', () => ({ HAPTIC: { error: 0 } }));

const N = await import('../src/ui/internetsiz');
const degis = (v: boolean) => {
  off = v;
  [...dinleyen].forEach((f) => f(v));
};

function sahteDugme() {
  const d = { renk: 1, alfa: 1, sus: '' as string | null, yok: () => {} };
  const b = {
    d,
    setColor: (c: number) => ((d.renk = c), b),
    setAlpha: (a: number) => ((d.alfa = a), b),
    setShine: (k: string | null) => ((d.sus = k), b),
    once: (_: string, f: () => void) => ((d.yok = f), b),
  };
  return b;
}

beforeEach(() => {
  off = false;
  dinleyen.clear();
  uyari.mockClear();
});

it('düğme: bağlantı gidince gri, soluk, süssüz; gelince bugünkü görünüm; yok olunca dinleme biter', () => {
  const b = sahteDugme();
  N.netButton(b as never, () => b.setColor(7).setShine('video'));
  expect(b.d).toMatchObject({ renk: 7, alfa: 1, sus: 'video' });
  degis(true);
  expect(b.d).toMatchObject({ renk: N.NET_GRI, alfa: N.NET_SOLUK, sus: null });
  degis(false);
  expect(b.d).toMatchObject({ renk: 7, alfa: 1, sus: 'video' });
  b.d.yok();
  expect(dinleyen.size).toBe(0);
});

it('dokunuş: bağlıyken geçer, kopukken nedenini söyler ve durdurur', () => {
  expect(N.netYok({} as never)).toBe(false);
  expect(uyari).not.toHaveBeenCalled();
  off = true;
  expect(N.netYok({} as never)).toBe(true);
  expect(uyari).toHaveBeenCalledWith({}, 'info', N.NET_NEDEN, {});
});

it('her ödüllü video düğmesi bağlantıya bakar (ad değiştirme kendi denetimini yapar)', () => {
  for (const f of ['scenes/MenuScene', 'scenes/ProfileScene', 'scenes/TableScene', 'ui/rewards']) {
    const src = readFileSync(new URL(`../src/${f}.ts`, import.meta.url), 'utf8');
    const parca = src.split('await playRewardedVideo(');
    expect(parca.length, f).toBeGreaterThan(1);
    for (const p of parca.slice(0, -1)) expect(p.slice(-420), f).toMatch(/netYok\(/);
  }
});
