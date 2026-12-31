import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/profile', () => ({ profile: () => ({}), saveProfile: () => {}, award: () => null }));
vi.mock('../src/sfx', () => ({ haptic: () => {}, sfx: {} }));
vi.mock('../src/ui/ogreticiWin', () => ({ ogreticiBitis: () => {} }));
vi.mock('../src/ui/Button', () => ({ Button: class {} }));
vi.mock('../src/ui/tasliYazi', () => ({ TasliYazi: class {} }));
vi.mock('../src/ui/ustaCiz', () => ({ ustaBust: () => {} }));
vi.mock('../src/ui/text', () => ({ panel: () => {}, txt: () => {} }));
vi.mock('../src/ui/icons', () => ({ icon: (n: string) => n }));

import { TutorialRunner } from '../src/tutorial';

/** Adımın yalnız kararları denenir: çizim ve sahne yok. */
const adim = (st: object, isikli: number[]) => {
  const saha = { scene: { time: { now: 1000 } }, noteText: '', noteUntil: 0 };
  const o = {
    ...saha,
    finished: false,
    step: 0,
    steps: [st],
    highlights: new Set(isikli),
    getState: () => ({ melds: [{ id: 901, owner: 1 }, { id: 922, owner: 0 }] }),
    ctx: { discardSpot: () => ({ x: 1074, y: 416 }), meld: (id: number) => (id === 901 ? { x: 833, y: 242, w: 123, h: 62 } : { x: 641, y: 385, w: 123, h: 62 }) },
  };
  return Object.assign(Object.create(TutorialRunner.prototype) as TutorialRunner, o) as TutorialRunner & typeof saha;
};

describe('öğreticide sürükleme sessiz kalmaz', () => {
  it('ışıklı taşlar tek tek bırakılınca aynı perde toplanır', () => {
    const t = adim({ target: 'stage' }, [1, 2, 3, 4]);
    expect(t.hazirGrup(1, [])).toBe(-1);
    expect(t.hazirGrup(4, [[1, 2, 3]])).toBe(0);
    // önceki adımın peri yerinde durur: yeni taş onun üstüne bırakılsa da ona katılmaz
    expect(t.hazirGrup(1, [[7, 8, 9]])).toBe(-1);
    expect(t.hazirGrup(2, [[7, 8, 9], [1]])).toBe(1);
    expect(t.hazirGrup(9, [[1]])).toBe(null);
    expect(adim({ target: 'meld' }, [1]).hazirGrup(1, [])).toBe(null);
  });

  it('ışığın içine bırakılan taş hedefe gider, dışındaki ve ışıksız taş gitmez', () => {
    const at = adim({ target: 'discard' }, [1]);
    expect([at.isikta(1, 1120, 416), at.isikta(1, 1074, 367), at.isikta(1, 1140, 416), at.isikta(2, 1074, 416)]).toEqual(['at', 'at', null, null]);
    const isle = adim({ target: 'meld', melds: [901] }, [1]);
    expect([isle.isikta(1, 965, 273), isle.isikta(1, 1010, 273), isle.isikta(1, 700, 420, true)]).toEqual([901, null, null]);
    expect(adim({ target: 'meld', melds: [922] }, [1]).isikta(1, 300, 440, true)).toBe(922); // kendi alanında: perin yanı da sayılır
  });

  it('taşı taşıma, işleme ve atma adımında per hazırlanmaz; yalnız taşıma adımında basılı tutma per kaldırmaz', () => {
    const v = (['rack', 'meld', 'discard', 'stage', 'lay', undefined] as const).map((target) => [adim({ target }, []).hazirlikYok(), adim({ target }, []).tekTas()]);
    expect(v).toEqual([[true, true], [true, false], [true, false], [false, false], [false, false], [false, false]]);
  });

  it('boşa giden sürüklemede ne yapılacağı yazar', () => {
    const not = (st: object, k: Parameters<TutorialRunner['note']>[0]) => {
      const t = adim(st, []);
      t.note(k);
      return t.noteUntil > 1000 ? t.noteText : '';
    };
    expect(not({ info: true }, 'anlatim')).toBe('Önce kutudaki "Devam"a bas.');
    expect(not({ target: 'rack' }, 'anlatim')).toBe('');
    expect(not({ target: 'side' }, 'yanGeri')).toBe('Taş geri döndü: ıstakana bırak.');
    expect(not({ target: 'stage' }, 'wrongDrop')).toBe('Taş geri döndü: ışıklı yere bırak.');
  });
});
