import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const depo = new Map<string, string>();
const titre = vi.fn();
const kur = async (nav: object = { vibrate: titre, maxTouchPoints: 5 }) => {
  vi.resetModules();
  vi.stubGlobal('localStorage', { getItem: (k: string) => depo.get(k) ?? null, setItem: (k: string, v: string) => void depo.set(k, v), removeItem: (k: string) => void depo.delete(k) });
  vi.stubGlobal('navigator', nav);
  return import('../src/sfx');
};

beforeEach(() => {
  depo.clear();
  titre.mockClear();
});

describe('Titreşim ayarı', () => {
  it('hiç dokunulmadıysa açık: bugünkü davranış sürer', async () => {
    const s = await kur();
    expect(s.titresimAcik()).toBe(true);
    s.haptic(15);
    expect(titre).toHaveBeenCalledWith(15);
  });

  it('kapanınca titremez, yeniden açılışta kapalı kalır; sese dokunmaz', async () => {
    let s = await kur();
    s.setTitresim(false);
    s.haptic(40);
    expect(s.sfx.muted).toBe(false);
    s = await kur();
    expect(s.titresimAcik()).toBe(false);
    s.haptic(40);
    expect(titre).not.toHaveBeenCalled();
    s.setTitresim(true);
    s.haptic(8);
    expect(titre).toHaveBeenCalledOnce();
  });

  it('sesi kapatmak titreşimi kapatmaz (bugünkü gibi)', async () => {
    const s = await kur();
    s.sfx.setMuted(true);
    s.haptic(8);
    expect(titre).toHaveBeenCalledOnce();
  });

  it('uygulamanın kendi titreşimi de ayara uyar', async () => {
    const s = await kur({ maxTouchPoints: 5 });
    expect(s.titresimVar()).toBe(false);
    const yerel = vi.fn();
    s.setNativeHaptic(yerel);
    expect(s.titresimVar()).toBe(true);
    s.setTitresim(false);
    s.haptic(30);
    expect(yerel).not.toHaveBeenCalled();
  });

  it('titreşemeyen cihazda (bilgisayar, iPhone tarayıcısı) ayar gösterilmez', async () => {
    expect((await kur({ vibrate: titre, maxTouchPoints: 0 })).titresimVar()).toBe(false);
    expect((await kur({ maxTouchPoints: 5 })).titresimVar()).toBe(false);
    expect((await kur()).titresimVar()).toBe(true);
  });

  it('titreşim yalnız haptic() üzerinden: ayarı atlayan çağrı yok', () => {
    const oku = (y: string) => readFileSync(new URL(`../src/${y}`, import.meta.url), 'utf8');
    expect(oku('sfx.ts').match(/navigator\.vibrate\?\.\(/g)).toHaveLength(1);
    expect(oku('ui/settings.ts')).toContain('titresimVar()');
    expect(oku('ui/oyunMenu.ts')).toContain('titresimVar()');
  });
});
