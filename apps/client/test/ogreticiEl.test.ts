import { readFileSync } from 'node:fs';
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

import { Game, type Color, type GameState } from '@kut/core';
import { TutorialRunner, setupTutorialGame, type TutorialStage } from '../src/tutorial';
import { RESIM_YERI } from '../src/ui/ogreticiCiz';
import { EL_SURE, bosAralik, elGorunur, elKare, yolNoktalari, yolda, type Dokun, type ElPlan, type Surukle } from '../src/view/ogreticiEl';

describe('el ne zaman görünür', () => {
  const g = (o: Partial<Parameters<typeof elGorunur>[0]>) => elGorunur({ basladi: 10_000, simdi: 10_000, bos: 50, tutuyor: false, ...o });

  it('yeni adımda kısa süre sonra kendiliğinden çıkar', () => {
    expect([g({}), g({ simdi: 10_000 + EL_SURE.ilk - 1, bos: 749 }), g({ simdi: 10_000 + EL_SURE.ilk, bos: 750 })]).toEqual([false, false, true]);
    expect([g({ simdi: 14_000, bos: 4050, bekle: 5000 }), g({ simdi: 15_000, bos: 5050, bekle: 5000 })]).toEqual([false, true]);
  });

  it('oyuncu dokununca kaybolur, bir şey yapılmazsa geri gelir', () => {
    expect([g({ simdi: 20_000, bos: 0 }), g({ simdi: 20_000, bos: EL_SURE.geri - 1 }), g({ simdi: 20_000, bos: EL_SURE.geri })]).toEqual([false, false, true]);
  });

  it('parmak ekrandayken hiç görünmez', () => {
    expect(g({ simdi: 60_000, bos: 40_000, tutuyor: true })).toBe(false);
  });
});

describe('elin hareketi', () => {
  const sur: Surukle = { tur: 'surukle', ad: 'a', tas: ['t'], den: { x: 100, y: 600 }, ye: { x: 700, y: 400 }, kavis: 70 };
  const kareler = (p: ElPlan, ms = 12_000) => Array.from({ length: ms / 16 }, (_, i) => elKare(p, i * 16));

  it('taştan başlar, hedefte bırakır, baştan alır; görünürken hiç sıçramaz', () => {
    const k = kareler(sur);
    expect(elKare(sur, 0)).toMatchObject({ x: 100, y: 600, a: 0 });
    expect(k.some((q) => q.a === 1 && !q.basik && Math.hypot(q.x - 700, q.y - 400) < 1)).toBe(true);
    for (let i = 1; i < k.length; i++) if (k[i].a > 0 && k[i - 1].a > 0) expect(Math.hypot(k[i].x - k[i - 1].x, k[i].y - k[i - 1].y)).toBeLessThan(18);
    expect(k.filter((q, i) => i && q.a > 0 && k[i - 1].a === 0).length).toBeGreaterThan(2);
  });

  it('seçilecek taşlara sırayla, iki kez denince iki kez dokunur', () => {
    const p: Dokun = { tur: 'dokun', ad: 'b', yer: [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 120, y: 0 }], kez: 1 };
    const vur = (q: ElPlan, ms: number) => {
      const k = kareler(q, ms);
      return k.filter((o, i) => o.basik && !k[i - 1]?.basik).map((o) => o.x);
    };
    const tur = (EL_SURE.gec + 2 * EL_SURE.vur + EL_SURE.dur) * 3 + EL_SURE.son;
    expect(vur(p, Math.floor(tur / 16) * 16)).toEqual([0, 60, 120]);
    expect(vur({ ...p, yer: [{ x: 5, y: 5 }], kez: 2 }, 1500)).toEqual([5, 5]);
  });

  it('okeyi almada taş bırakılınca okey ıstakaya gelir', () => {
    const p: Surukle = { ...sur, don: { k: 'j', den: { x: 700, y: 400 }, ye: { x: 500, y: 632 }, kavis: -90 } };
    const k = kareler(p, 6000);
    const i = k.findIndex((q) => q.don);
    expect(k[i].don!.x).toBeGreaterThan(690);
    expect(k.slice(0, i).some((q) => Math.hypot(q.x - 700, q.y - 400) < 1)).toBe(true);
    expect(k.some((q) => q.don && q.don.a === 1 && Math.hypot(q.don.x - 500, q.don.y - 632) < 1)).toBe(true);
  });

  it('hareketi azalt: el yerinde durur', () => {
    for (const p of [sur, { tur: 'dokun', ad: 'b', yer: [{ x: 9, y: 9 }], kez: 2 } as Dokun]) expect(elKare(p, 5000, true)).toEqual(elKare(p, 0, true));
  });

  it('yol taşın ve hedefin üstüne çizilmez, ok hedefin kenarında biter', () => {
    const hedef = { x: 700, y: 400, w: 130, h: 70 };
    const y = yolNoktalari(sur.den, sur.ye, 70, [{ x: 100, y: 600, w: 74, h: 96 }], [hedef])!;
    expect(y.nok.length).toBeGreaterThan(8);
    for (const p of y.nok) expect((Math.abs(p.x - 100) <= 37 && Math.abs(p.y - 600) <= 48) || (Math.abs(p.x - 700) <= 65 && Math.abs(p.y - 400) <= 35)).toBe(false);
    expect(Math.max(Math.abs(y.uc.x - 700) / 65, Math.abs(y.uc.y - 400) / 35)).toBeCloseTo(1, 1);
    expect(yolNoktalari(sur.den, { x: 105, y: 600 }, 0, [], [{ x: 100, y: 600, w: 60, h: 70 }])).toBeNull();
    expect(yolda(sur.den, sur.ye, 70, 1)).toEqual(sur.ye);
  });

  it('yeni perin yeri yerdeki perlere değmez, sığarsa ortaya en yakın yerdir', () => {
    expect(bosAralik(268, 1012, [], 200)).toBe(640);
    expect(bosAralik(268, 1012, [[600, 720]], 200)).toBe(500);
    expect(bosAralik(268, 1012, [[300, 520], [540, 700]], 200)).toBe(800);
    expect(bosAralik(268, 1012, [[300, 980]], 200)).toBeNull();
  });
});

/** Adım yürütücüsünün kararı: gerçek hazır el, düz bir ıstaka; çizim yok. */
const RENK: Record<string, Color> = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
const masa = (stage: TutorialStage, section: number, step: number, o: { secili?: string; alanda?: string; hazirla?: (s: GameState) => void } = {}) => {
  const game = new Game({ mode: 'solo', names: ['Sen', 'A', 'B', 'C'], seed: 7, startRound: 0, endRound: 0 });
  setupTutorialGame(game, stage, section);
  const s = game.state;
  o.hazirla?.(s);
  const el = s.players[0].hand;
  const bul = (q?: string) => (q ? q.split(' ') : []).map((x) => el.find((t) => (x === 'J' ? t.joker : !t.joker && t.color === RENK[x[0]] && t.value === Number(x.slice(1))))!.id);
  const yer = new Map(el.map((t, i) => [t.id, { x: 54 + (i % 15) * 60, y: 544 }]));
  bul(o.alanda).forEach((id, i) => yer.set(id, { x: 700 + i * 40, y: 430 }));
  s.melds.forEach((m, k) => m.tiles.forEach((t, i) => yer.set(t.id, { x: (m.owner ? 850 : 500) + k * 5 + i * 40, y: m.owner ? 270 : 416 })));
  const alanda = bul(o.alanda);
  const d = (x: number, y: number) => ({ x, y, w: 150, h: 54 });
  const t = Object.create(TutorialRunner.prototype) as TutorialRunner;
  const kur = (hedef: object, o: object) => void Object.assign(hedef, o);
  kur(t, {
    scene: { time: { now: 9000 } }, visibleAt: 0, noteUntil: 0, finished: false, whyOn: false, stage, section, step, box: { x: 648, y: 84 }, next: { x: 310, y: 100, width: 124, height: 56 }, base: { moves: 0, sorts: 0, kutSorts: 0 }, rendered: '',
    getState: () => s,
    ctx: {
      tilePos: (id: number) => yer.get(id) ?? null, button: (n: string) => ({ group: d(957, 496), lay: d(1115, 496), cancel: d(957, 558), sort: d(1115, 620), discard: d(1115, 558), hint: d(957, 620) })[n],
      meld: (id: number) => { const m = s.melds.find((q) => q.id === id)!; const p = m.tiles.map((q) => yer.get(q.id)!); return { x: p[0].x - 20, y: p[0].y - 30, w: p.length * 40, h: 60 }; },
      myZone: () => ({ x: 268, y: 372, w: 744, h: 90 }), deck: () => ({ x: 640, y: 272 }), discardSpot: () => ({ x: 1074, y: 416 }), sideSpot: () => ({ x: 206, y: 416 }), selected: () => new Set(bul(o.secili)),
      stagedCount: () => (alanda.length ? 1 : 0), stagedIds: () => alanda, stagedGroups: () => (alanda.length ? [alanda] : []), rotated: () => new Set(), rackMoves: () => 0, sorts: () => ({ seri: 0, kut: 0 }), istakaRow: () => null,
      claimButton: () => ({ x: 585, y: 367, w: 130, h: 50 }), bosYuva: (x: number, y: number) => ({ x, y }), idleMs: () => 0, tutuyor: () => false,
    },
  });
  return { t: t as unknown as { elPlani(): ElPlan | null }, s, bul, kur };
};

describe('adımın gösterdiği hareket', () => {
  const src = readFileSync(new URL('../src/tutorial.ts', import.meta.url), 'utf8');
  /** Yürütücüyü gerçek kurucusuyla açmadan adımlarına bağlar. */
  const plan = (st: object, stage: TutorialStage, section: number, o: Parameters<typeof masa>[3] & { tas?: string; sec?: object } = {}) => {
    const m = masa(stage, section, 0, o);
    m.kur(m.t, { steps: [st], sec: o.sec ?? {}, highlights: new Set(m.bul(o.tas)) });
    return m.t.elPlani();
  };
  const ozet = (p: ElPlan | null) => p && (p.tur === 'dokun' ? ['dokun', p.ad.slice(2).replace(/\d.*/, ''), p.yer.length, p.kez] : ['surukle', p.ad.slice(2).replace(/\d.*/, ''), p.tas, [Math.round(p.ye.x), Math.round(p.ye.y)]]);

  it('anlatımda Devam, atmada atma yeri, destede deste, istekte İSTE', () => {
    expect(ozet(plan({ info: true }, 'long', 0))).toEqual(['dokun', 'devam', 1, 1]);
    expect(ozet(plan({ target: 'discard' }, 'long', 3, { tas: 'k11' }))).toEqual(['surukle', 'at', ['tile-black-11'], [1074, 416]]);
    expect(ozet(plan({ target: 'claim' }, 'long', 4))).toEqual(['dokun', 'iste', 1, 1]);
    expect(plan({ target: 'deck' }, 'long', 0)).toBeNull(); // çekme sırası değil
    expect(ozet(plan({ target: 'deck' }, 'long', 1))).toEqual(['dokun', 'deste', 1, 1]);
    expect(ozet(plan({ target: 'side', yanina: ['y4', 'y5'] }, 'long', 1))).toEqual(['surukle', 'yan', ['tile-yellow-6'], [174, 544]]);
  });

  it('dizmede önce taşlara dokunur, hepsi seçilince birlikte taşır; hedef baştan bellidir', () => {
    const o = { tas: 'r3 y3 b3 k3' };
    const a = plan({ target: 'stage' }, 'long', 0, o)!;
    expect(ozet(a)).toEqual(['dokun', 'sec', 4, 1]);
    expect(a.yuva).toHaveLength(4);
    expect(ozet(plan({ target: 'stage' }, 'long', 0, { ...o, secili: 'r3 y3' }))).toEqual(['dokun', 'sec', 2, 1]);
    const b = plan({ target: 'stage' }, 'long', 0, { ...o, secili: 'r3 y3 b3 k3' }) as Surukle;
    expect([b.tur, b.tas.length, b.yuva]).toEqual(['surukle', 4, a.yuva]);
    expect((plan({ target: 'lay', basili: true }, 'long', 0, o) as Surukle).basili).toBe(true);
  });

  it('iki kez dokunulacak taşta el, taş seçilip yükselince de taşın üstünde kalır', () => {
    const p = plan({ target: 'rotate' }, 'long', 2, { tas: 'r4' }) as Dokun;
    expect(p.kez).toBe(2);
    const kalkis = 18; // ıstakadaki seçili taş bu kadar yükselir (üst sınır)
    expect(p.yer[0].y + kalkis - 544).toBeLessThan(40);
  });

  it('düğmeyle dizmede sıra: taşlar, Per Ekle, Yere Koy; numaralar 1-2-3', () => {
    const st = { target: 'lay', dugmeyle: true };
    const tas = 'r7 b7 k7';
    const l = [{}, { secili: tas }, { alanda: tas }].map((o) => plan(st, 'long', 2, { tas, ...o })!);
    expect(l.map((p) => p.ad.slice(2).replace(/\d.*/, ''))).toEqual(['sec', 'perEkle', 'yereKoy']);
    for (const p of l) expect(p.no?.map((q) => q.n)).toEqual([1, 2, 3]);
  });

  it('işlemede pere, okeyi almada okeyin yerine gider ve okey geri gelir; karşıdaki pere dokunulur', () => {
    const isle = plan({ target: 'meld', melds: [901] }, 'long', 3, { tas: 'r4' }) as Surukle;
    expect([isle.tur, isle.kavis, isle.don]).toEqual(['surukle', 70, undefined]);
    const al = plan({ target: 'meld', melds: [902], okeyAl: true }, 'long', 3, { tas: 'b9' }) as Surukle;
    expect([al.don?.k, al.don?.den]).toEqual(['tile-joker', al.ye]);
    const ortak = { sec: { kutuY: 186 }, tas: 'r4' };
    expect(ozet(plan({ target: 'meld', melds: [901] }, 'long', 3, ortak))).toEqual(['dokun', 'sec', 1, 1]);
    expect(ozet(plan({ target: 'meld', melds: [901] }, 'long', 3, { ...ortak, secili: 'r4' }))).toEqual(['dokun', 'pere', 1, 1]);
  });

  it('yanlışta düzeltmeyi gösterir: yanlış taş bırakılır, eksik taş eklenir, fazlası Geri Al', () => {
    const st = { target: 'lay' };
    const tas = 'r7 b7 k7';
    expect(ozet(plan(st, 'long', 2, { tas, secili: 'r13' }))).toEqual(['dokun', 'birak', 1, 1]);
    expect(ozet(plan(st, 'long', 2, { tas, alanda: 'r7 b7' }))).toEqual(['surukle', 'ekle', ['tile-black-7'], [796, 430]]);
    expect(ozet(plan(st, 'long', 2, { tas, alanda: 'r7 b7 k7 r13' }))).toEqual(['dokun', 'geriAl', 1, 1]);
  });

  it('resimler ekranın ve masanın içinde; her resim en az bir adımda', () => {
    for (const [ad, k] of Object.entries(RESIM_YERI)) {
      expect([k.x - k.w / 2 >= 268, k.x + k.w / 2 <= 1012, k.y + k.h / 2 <= 462, k.y - k.h / 2 >= 254], ad).toEqual([true, true, true, true]);
      expect(src).toContain(`resim: '${ad}'`);
    }
  });
});
