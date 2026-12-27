import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** "Maç bulundu" kartı: başkası kabul edince kart yeniden kurulur; parmak basılıyken kurulmaz ki dokunuş kaybolmasın. */
vi.mock('phaser', () => {
  const bos: unknown = new Proxy(class {}, { get: (t, k) => (k === 'prototype' ? t.prototype : k === Symbol.toPrimitive ? () => 0 : bos), apply: () => bos });
  return { default: bos };
});

type Sahne = { showMatchFound: (s: object[], you: number, ms: number) => void; closeMatchBox: (fade?: boolean) => void; matchBox: object | null } & Record<string, unknown>;
let s: Sahne;
let parmak: { isDown: boolean };
let bekleyen: { fn: () => void; iptal: boolean }[];
let kur: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('window', { addEventListener: () => {} });
  s = new ((await import('../src/scenes/MenuScene')).MenuScene as unknown as new () => Sahne)();
  parmak = { isDown: false };
  bekleyen = [];
  // kart çizilmeye başlayınca dur: yalnız ne zaman kurulduğu denenir
  kur = vi.fn(() => {
    throw new Error('kuruluyor');
  });
  Object.assign(s, {
    matchBox: { destroy: vi.fn() },
    input: { manager: { pointers: [parmak] } },
    add: { container: kur },
    time: {
      delayedCall: (_: number, fn: () => void) => {
        const t = { fn, iptal: false, remove: () => (t.iptal = true) };
        bekleyen.push(t);
        return t;
      },
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('maç bulundu kartı', () => {
  it('parmak basılıyken eski kart durur, kalkınca yenisi kurulur', () => {
    parmak.isDown = true;
    s.showMatchFound([], 0, 9000);
    expect(kur).not.toHaveBeenCalled();
    expect(s.matchBox).not.toBeNull();
    parmak.isDown = false;
    expect(() => bekleyen[0].fn()).toThrow('kuruluyor');
  });

  it('beklerken yeni güncelleme gelirse ya da kart kapanırsa eskisi çizilmez', () => {
    parmak.isDown = true;
    s.showMatchFound([], 0, 9000);
    s.showMatchFound([], 0, 8900);
    expect(bekleyen.map((t) => t.iptal)).toEqual([true, false]);
    s.closeMatchBox(false);
    expect(bekleyen[1].iptal).toBe(true);
  });
});
