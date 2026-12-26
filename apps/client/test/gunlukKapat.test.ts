import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const g = vi.hoisted(() => ({ gun: '2026-12-27' }));
vi.mock('../src/profile', () => ({ today: () => g.gun }));

const yukle = async () => {
  vi.resetModules();
  return import('../src/gunlukKapat');
};
let depo: Record<string, string>;
beforeEach(() => {
  depo = {};
  g.gun = '2026-12-27';
  vi.stubGlobal('localStorage', { getItem: (k: string) => depo[k] ?? null, setItem: (k: string, v: string) => void (depo[k] = v) });
});
afterEach(() => vi.unstubAllGlobals());

describe('günlük ödül çarpıyla kapatılınca', () => {
  it('aynı gün kendiliğinden açılmaz (uygulama yeniden açılsa da), ertesi gün açılır', async () => {
    const a = await yukle();
    expect(a.gunlukBugunKapali()).toBe(false);
    a.gunlukKapatildi();
    expect(a.gunlukBugunKapali()).toBe(true);
    const b = await yukle();
    expect(b.gunlukBugunKapali()).toBe(true);
    g.gun = '2026-12-28';
    expect(b.gunlukBugunKapali()).toBe(false);
  });
  it('depolama kapalıysa uygulama açıkken yine hatırlar', async () => {
    const yok = () => {
      throw new Error('kapalı');
    };
    vi.stubGlobal('localStorage', { getItem: yok, setItem: yok });
    const a = await yukle();
    expect(a.gunlukBugunKapali()).toBe(false);
    a.gunlukKapatildi();
    expect(a.gunlukBugunKapali()).toBe(true);
  });
  it('menü kendiliğinden açan yolu, Görevler doğrudan pencereyi kullanır', () => {
    const oku = (f: string) => readFileSync(new URL(`../src/scenes/${f}.ts`, import.meta.url), 'utf8');
    expect(oku('MenuScene')).not.toContain('showDailyPopup');
    expect(oku('ProfileScene')).toContain('showDailyPopup(this');
    expect(oku('ProfileScene')).not.toContain('gunlukKendiliginden');
  });
});
