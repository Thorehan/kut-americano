import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Menüye dönünce: önce uyarı okunur, sonra Günlük Ödül penceresi açılır (gerçek `gunlukAc` ve `whenFree`). */
const d = vi.hoisted(() => ({ uyari: false, odul: true, arama: false, ac: 0 }));
vi.mock('phaser', () => {
  const bos: unknown = new Proxy(class {}, { get: (t, k) => (k === 'prototype' ? t.prototype : k === Symbol.toPrimitive ? () => 0 : bos), apply: () => bos });
  return { default: bos };
});
vi.mock('../src/ui/notice', async (asil) => ({ ...(await asil<object>()), menuUyarisiVar: () => d.uyari }));
vi.mock('../src/ui/rewards', async (asil) => ({ ...(await asil<object>()), gunlukAcilacak: () => d.odul, gunlukKendiliginden: () => void d.ac++ }));
vi.mock('../src/net/matchmaking', async (asil) => ({ ...(await asil<object>()), matchQueue: { get active() { return d.arama; } } }));

type Menu = { gunlukAc: () => void; whenFree: (ms: number, f: () => void) => void; modalOpen: () => boolean } & Record<string, unknown>;
let m: Menu;
let pencere: boolean;
let sira: (() => void)[];
/** Bekleyen bütün zamanlayıcıları bir kez çalıştırır. */
const gec = () => sira.splice(0).forEach((f) => f());

beforeEach(async () => {
  Object.assign(d, { uyari: false, odul: true, arama: false, ac: 0 });
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('window', { addEventListener: () => {} });
  m = new ((await import('../src/scenes/MenuScene')).MenuScene as unknown as new () => Menu)();
  sira = [];
  pencere = false;
  Object.assign(m, { time: { delayedCall: (_: number, f: () => void) => sira.push(f) }, modalOpen: () => pencere });
});
afterEach(() => vi.unstubAllGlobals());

describe('menü uyarısı ile Günlük Ödül', () => {
  it('uyarı yoksa pencere hemen açılır', () => {
    m.gunlukAc();
    expect(d.ac).toBe(1);
    expect(sira).toHaveLength(0);
  });

  it('uyarı görünürken beklenir, sönünce bir kez açılır; öbür açılış pencereleri öne geçmez', () => {
    d.uyari = true;
    m.gunlukAc();
    const obur = vi.fn();
    m.whenFree(1500, obur);
    gec();
    gec();
    expect(d.ac).toBe(0);
    expect(obur).not.toHaveBeenCalled();
    d.uyari = false;
    gec();
    expect(d.ac).toBe(1);
    gec();
    expect(obur).toHaveBeenCalledOnce();
    expect(d.ac).toBe(1);
  });

  it('bugünkü ödül alındıysa uyarı öbür pencereleri bekletmez', () => {
    Object.assign(d, { uyari: true, odul: false });
    m.gunlukAc();
    const obur = vi.fn();
    m.whenFree(1500, obur);
    gec();
    expect(obur).toHaveBeenCalledOnce();
  });

  it('beklerken oyuncu pencere açtıysa ya da maç arıyorsa araya girilmez', () => {
    d.uyari = true;
    m.gunlukAc();
    d.uyari = false;
    pencere = true;
    gec();
    pencere = false;
    d.arama = true;
    gec();
    expect(d.ac).toBe(0);
    d.arama = false;
    gec();
    expect(d.ac).toBe(1);
  });
});
