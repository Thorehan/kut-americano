import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Zincirlenen sahte nesne: istenen her işlev kendini döndürür. */
const h = vi.hoisted(() => {
  const nesne = (ek: Record<string, unknown> = {}): any => {
    const o: any = { active: true, visible: true, alpha: 1, width: 100, height: 20, text: '', list: [], ...ek };
    const p: any = new Proxy(o, {
      get: (_, k) => (k in o ? o[k] : typeof k === 'symbol' || k === 'then' ? undefined : (...a: unknown[]) => (k === 'destroy' ? void (o.active = false) : (void a, p))),
      set: (_, k, v) => ((o[k] = v), true),
    });
    return p;
  };
  return { nesne, profil: {} as { tutorialLong?: number; tutorialParts?: string[] }, pencere: [] as { id: string; hepsi: boolean; rozet: unknown }[] };
});
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/profile', () => ({ profile: () => h.profil, saveProfile: () => {}, award: (id: string) => ({ id }) }));
vi.mock('../src/sfx', () => ({ haptic: () => {}, sfx: new Proxy({}, { get: () => () => {} }) }));
vi.mock('../src/ui/ogreticiWin', () => ({ ogreticiBitis: (_s: unknown, o: { id: string; hepsi: boolean; rozet: unknown }) => void h.pencere.push(o) }));
vi.mock('../src/ui/Button', () => ({ Button: class { constructor() { return h.nesne(); } } }));
vi.mock('../src/ui/tasliYazi', () => ({ TasliYazi: class { constructor() { return h.nesne(); } } }));
vi.mock('../src/ui/ustaCiz', () => ({ ustaBust: () => h.nesne() }));
vi.mock('../src/ui/text', () => ({ panel: () => {}, txt: () => h.nesne() }));
vi.mock('../src/ui/icons', () => ({ icon: (n: string) => n }));
vi.stubGlobal('Path2D', class {}); // öğreticinin eli tuvalde çizilir
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });

import { Game } from '@kut/core';
import { BOLUMLER, EK_KONULAR } from '../src/ogretici';
import { TutorialRunner, setupTutorialGame, type SpotCtx, type TutorialStage } from '../src/tutorial';

/** Dokusu silinince (Phaser'daki gibi) getContext() null dönen sahne; `kare` oyunun bir karesidir. */
function sahne() {
  const dinle: { ad: string; fn: (...a: unknown[]) => void; ctx: unknown; once: boolean }[] = [];
  const doku = new Map<string, { silindi: boolean }>();
  const say = { cizim: 0 };
  const events = {
    on: (ad: string, fn: () => void, ctx?: unknown) => void dinle.push({ ad, fn, ctx, once: false }),
    once: (ad: string, fn: () => void, ctx?: unknown) => void dinle.push({ ad, fn, ctx, once: true }),
    off: (ad: string, fn: () => void, ctx?: unknown) => {
      const i = dinle.findIndex((d) => d.ad === ad && d.fn === fn && (ctx === undefined || d.ctx === ctx));
      if (i >= 0) dinle.splice(i, 1);
    },
    emit: (ad: string) => {
      for (const d of dinle.filter((x) => x.ad === ad)) {
        if (d.once) dinle.splice(dinle.indexOf(d), 1);
        d.fn.call(d.ctx);
      }
    },
  };
  // Phaser'daki gibi: sahnenin saati de 'update' dinler ve sıradaki işi, çizimden önce, aynı karenin içinde yapar
  let saatIsi: (() => void) | null = null;
  events.on('update', () => {
    const is = saatIsi;
    saatIsi = null;
    is?.();
  });
  const time = { now: 0, delayedCall: () => {} };
  const scene = {
    events,
    time,
    add: new Proxy({}, { get: () => () => h.nesne() }),
    tweens: { add: () => {} },
    textures: {
      exists: (k: string) => doku.has(k),
      remove: (k: string) => {
        const d = doku.get(k);
        if (d) d.silindi = true;
        doku.delete(k);
      },
      createCanvas: (k: string) => {
        const d = { silindi: false };
        doku.set(k, d);
        const cizim = h.nesne({ createRadialGradient: () => h.nesne() });
        return { getContext: () => (d.silindi ? null : (say.cizim++, cizim)), refresh: () => {} };
      },
    },
  };
  return { scene, say, saatten: (is: () => void) => void (saatIsi = is), dinleyen: () => dinle.filter((d) => d.ad === 'update').length - 1, kare: () => ((time.now += 16), events.emit('update')) };
}

const kutu = { x: 100, y: 500, w: 80, h: 40 };
const ctx = (): SpotCtx => ({
  tilePos: () => ({ x: 200, y: 560 }), button: () => kutu, meld: () => kutu, myZone: () => kutu, deck: () => ({ x: 640, y: 260 }), discardSpot: () => ({ x: 1000, y: 460 }),
  sideSpot: () => ({ x: 280, y: 460 }), rulePanel: () => kutu, partner: () => kutu, rack: () => kutu, selected: () => new Set(), stagedCount: () => 0, stagedIds: () => [], stagedGroups: () => [],
  rotated: () => new Set(), rackMoves: () => 0, sorts: () => ({ seri: 0, kut: 0 }), istakaRow: () => null, claimButton: () => null, idleMs: () => 0, tutuyor: () => false, bosYuva: (x, y) => ({ x, y }),
});

function ac(stage: TutorialStage, section = 0) {
  const game = new Game({ mode: 'solo', names: ['A', 'B', 'C', 'D'], seed: 7 });
  setupTutorialGame(game, stage, section);
  const s = sahne();
  const t = new TutorialRunner(s.scene as never, () => game.state, ctx(), stage, () => {}, section);
  s.scene.time.now = 3000; // kutu geldi, ışık yanabilir
  return { t, game, ...s };
}

/** Bir taşın üstünde ışık yakar ve tam yanana kadar kare çizer (hangi adımda olduğu fark etmez). */
function isikYak(a: ReturnType<typeof ac>) {
  const ic = a.t as unknown as { finished: boolean; spots(): unknown[] };
  ic.spots = () => (ic.finished ? [] : [{ x: 200, y: 560, rx: 40, ry: 50 }]);
  for (let i = 0; i < 60; i++) a.kare();
  expect(a.say.cizim).toBeGreaterThan(10);
}

beforeEach(() => {
  h.profil = {};
  h.pencere = [];
});

describe('öğretici bitince karartma çizimi durur (yavaş telefonda donma)', () => {
  const HALLER: [string, TutorialStage, number][] = [
    ['kısa', 'basic', 0],
    ['okeyle bitiş', 'okey', 0],
    ...BOLUMLER.map((b, i): [string, TutorialStage, number] => [`${i + 1}. bölüm: ${b.ad}`, 'long', i]),
    ...EK_KONULAR.slice(0, 3).map((e, i): [string, TutorialStage, number] => [`ek konu: ${e.ad}`, 'ek', i]),
  ];
  const KIMLIK = ['kisa', 'okey', ...BOLUMLER.map((b) => b.id), ...EK_KONULAR.slice(0, 3).map((e) => e.id)];
  it.each(HALLER)('%s: ışık yanarken biterse sonraki kareler silinen dokuya yazmaz', (ad, stage, section) => {
    const a = ac(stage, section);
    isikYak(a);
    a.saatten(() => a.t.complete());
    expect(() => {
      for (let i = 0; i < 40; i++) a.kare();
    }).not.toThrow();
    expect(a.dinleyen()).toBe(0);
    const id = KIMLIK[HALLER.findIndex((x) => x[0] === ad)];
    expect(h.profil.tutorialParts).toEqual([id]);
    expect(h.pencere.map((p) => p.id)).toEqual([id]); // pencere bir kez açılır
  });

  it('kare dışında (dokunuşla) biterse de durur', () => {
    const a = ac('long', 1);
    isikYak(a);
    a.t.complete();
    expect(() => a.kare()).not.toThrow();
  });

  it('rozet: beşinci bölümle, kısa öğreticiyle ve okeyle bitişle gelir; tek bölüm ya da ek konu getirmez', () => {
    for (const i of [4, 0, 2, 1]) ac('long', i).t.complete();
    ac('ek', 1).t.complete();
    expect(h.pencere.every((p) => !p.hepsi && !p.rozet)).toBe(true);
    ac('long', 3).t.complete();
    expect(h.pencere.at(-1)).toMatchObject({ hepsi: true, rozet: { id: 'tutorial' } });
    ac('long', 3).t.complete();
    expect(h.pencere.at(-1)).toMatchObject({ hepsi: false, rozet: null });
    ac('basic').t.complete();
    expect(h.pencere.at(-1)?.rozet).toBeTruthy();
  });

  it('yarıda çıkınca (sahne kapanır) çizim durur; bittikten sonra kapanmak da sorun değil', () => {
    const a = ac('basic');
    a.scene.events.emit('shutdown');
    expect(a.dinleyen()).toBe(0);
    const b = ac('basic');
    b.t.complete();
    expect(() => b.scene.events.emit('shutdown')).not.toThrow();
  });
});

describe('masadaki yönlendirme şeridi', () => {
  it('sıra oyuncudayken ve pencere açıkken susar, rakipler oynarken görünür', () => {
    const { t, game } = ac('long', 1);
    const s = game.state;
    expect(t.seritsiz()).toBe(true); // anlatım
    (t as unknown as { step: number }).step = 1;
    for (const [phase, current, sus] of [['draw', 0, true], ['action', 0, true], ['draw', 1, false], ['action', 3, false]] as const) {
      Object.assign(s, { phase, current });
      expect(t.seritsiz(), `${phase} ${current}`).toBe(sus);
    }
    Object.assign(s, { phase: 'claim', current: 2, claim: { queue: [0] } });
    expect(t.seritsiz()).toBe(true);
    Object.assign(s, { claim: { queue: [1, 0] } });
    expect(t.seritsiz()).toBe(false);
    t.complete();
    expect(t.seritsiz()).toBe(true);
  });
});
