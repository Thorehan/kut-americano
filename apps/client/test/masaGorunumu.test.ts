import { afterEach, describe, expect, it } from 'vitest';
import { TUM_MASALAR } from '@kut/core';
import { masaDokusu, masaUygula, setMasaDokusu } from '../src/masaGorunumu';
import { KENAR_KALIN, MASA_KENAR, susYerleri } from '../src/masaKenar';
import { type ThemeFields, textureParts } from '../src/themePreview';

const benim: ThemeFields = { tileTheme: 'tile-klasik', feltTheme: 'felt-yesil', backTheme: 'back-cini', rackTheme: 'rack-ceviz', frame: 'frame-yok' };
const cizilir = (id: string) => id !== 'felt-yeni';

afterEach(() => setMasaDokusu(null));

describe('online masanın görünümü', () => {
  it('arkadaş odasında kurucunun masası; "Hep kendi masamı göster" açıksa kendi masam', () => {
    expect(masaDokusu({ cuha: 'felt-bordo' }, false, cizilir)).toEqual({ cuha: 'felt-bordo' });
    expect(masaDokusu({ cuha: 'felt-bordo' }, true, cizilir)).toBeNull();
  });

  it('kurucunun seçimi başlangıç masasıysa o da gösterilir', () => {
    setMasaDokusu(masaDokusu({ cuha: 'felt-yesil' }, false, cizilir));
    expect(masaUygula({ ...benim, feltTheme: 'felt-gece' }).feltTheme).toBe('felt-yesil');
  });

  it('Maç Ara: çuha benim, kenar masanın seviyesi; ayar kenarı değiştirmez', () => {
    for (const hepKendi of [false, true]) {
      setMasaDokusu(masaDokusu({ seviye: 'aga' }, hepKendi, cizilir));
      expect(masaUygula(benim)).toEqual({ ...benim, kenar: 'aga' });
    }
  });

  it('alan yoksa (botlar, eski sunucu) ya da çuha bu sürümde yoksa hiçbir şey değişmez', () => {
    for (const m of [undefined, {}, { cuha: 'felt-yeni' as never }]) {
      setMasaDokusu(masaDokusu(m, false, cizilir));
      expect(masaUygula(benim)).toEqual(benim);
    }
  });

  it('masadan çıkınca kendi seçimim geri gelir; verilen nesne değişmez', () => {
    setMasaDokusu({ cuha: 'felt-bordo' });
    masaUygula(benim);
    setMasaDokusu(null);
    expect(masaUygula(benim)).toEqual(benim);
    expect(benim.feltTheme).toBe('felt-yesil');
  });
});

describe('ahşap kenar', () => {
  it('her masa seviyesinin ayrı kenarı var; Çaylak sade ceviz', () => {
    expect(Object.keys(MASA_KENAR)).toEqual(TUM_MASALAR.map((t) => t.id));
    expect(new Set(TUM_MASALAR.map((t) => JSON.stringify(MASA_KENAR[t.id]))).size).toBe(TUM_MASALAR.length);
    for (const t of TUM_MASALAR) expect(MASA_KENAR[t.id]?.en ?? 6).toBeLessThan(KENAR_KALIN); // ceviz iki yanda görünür kalır
    expect(MASA_KENAR.caylak).toBeNull();
  });

  it('yalnız kenar değişince yalnız masa zemini çizilir; Çaylak kenarı yeniden çizdirmez', () => {
    const p = (kenar?: 'caylak' | 'aga') => textureParts(benim, { ...benim, kenar });
    expect(p('aga')).toEqual({ tile: false, back: false, felt: true, rack: false });
    expect(p('caylak').felt).toBe(false);
  });

  it('süsler kenarın ortasında, simetrik ve birbirine değmeden durur', () => {
    const yer = { x: 150, y: 76, w: 980, h: 396, r: 46 };
    for (const ara of [70, 140]) {
      const l = susYerleri(yer, ara);
      const var_ = (x: number, y: number) => l.some(([a, b]) => Math.abs(a - x) < 0.01 && Math.abs(b - y) < 0.01);
      l.forEach(([x, y], i) => {
        expect(var_(2 * yer.x + yer.w - x, y) && var_(x, 2 * yer.y + yer.h - y)).toBe(true);
        expect(x >= yer.x - KENAR_KALIN && x <= yer.x + yer.w + KENAR_KALIN && y >= yer.y - KENAR_KALIN && y <= yer.y + yer.h + KENAR_KALIN).toBe(true);
        for (const [a, b] of l.slice(i + 1)) expect(Math.hypot(a - x, b - y)).toBeGreaterThan(KENAR_KALIN);
      });
    }
  });
});
