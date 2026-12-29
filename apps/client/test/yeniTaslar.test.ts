import { describe, expect, it } from 'vitest';
import { BACK_IDS, TILE_IDS } from '@kut/core';
import { THEMES } from '../src/profile';
import { BACK_STYLES, TILE_STYLES } from '../src/textures';

const yeni = (kind: 'tile' | 'back') => THEMES.filter((t) => t.kind === kind && t.added);

// ───── renk ölçüsü: doğrusal RGB, Machado 2009 tam şiddet, CIE Lab uzaklığı
type Uc = [number, number, number];
const GOZ: Record<string, Uc[]> = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  'kırmızı körlüğü': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'yeşil körlüğü': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};
const carp = (m: Uc[], v: Uc) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as Uc;
const dogrusal = (hex: string) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as Uc;
const lab = (hex: string, goz: string): Uc => {
  const l = carp(GOZ[goz], dogrusal(hex)).map((v) => Math.min(1, Math.max(0, v))) as Uc;
  const [x, y, z] = carp([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]], l).map((v, i) => { const q = v / [0.9505, 1, 1.089][i]; return q > 0.008856 ? Math.cbrt(q) : 7.787 * q + 16 / 116; });
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const isik = (hex: string) => { const [r, g, b] = dogrusal(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const karsitlik = (a: string, b: string) => { const [p, q] = [isik(a), isik(b)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };
/** Taşın dört sayı renginden en yakın ikisinin uzaklığı (üç görüşün en kötüsü). */
const enYakin = (id: string) => {
  const r = Object.values(TILE_STYLES[id].colors);
  return Math.min(...Object.keys(GOZ).flatMap((goz) => r.flatMap((a, i) => r.slice(i + 1).map((b) => Math.hypot(...lab(a, goz).map((v, n) => v - lab(b, goz)[n]))))));
};
/** Sayıların zeminle en düşük karşıtlığı. */
const enAz = (st: (typeof TILE_STYLES)[string]) => Math.min(...Object.values(st.colors).flatMap((c) => st.face.map((f) => karsitlik(c, f))));

describe('yeni taşlar ve taş arkaları', () => {
  it('on biri de onaylanan ad ve fiyatla, ucuzdan pahalıya, var olanların arkasında', () => {
    expect(yeni('tile').map((t) => [t.id, t.name, t.price])).toEqual([
      ['tile-kundekari', 'Kündekâri', 12000],
      ['tile-telkari', 'Telkâri', 18000],
      ['tile-firuze', 'Firuze', 22000],
      ['tile-kehribar', 'Kehribar', 22000],
      ['tile-samanyolu', 'Samanyolu', 36000],
    ]);
    expect(yeni('back').map((t) => [t.id, t.name, t.price])).toEqual([
      ['back-kundekari', 'Kündekâri', 7000],
      ['back-kilim', 'Kilim', 7500],
      ['back-telkari', 'Telkâri', 8000],
      ['back-ebru', 'Ebru', 8500],
      ['back-koy', 'Turkuaz Koy', 9500],
      ['back-samanyolu', 'Samanyolu', 18000],
    ]);
    for (const kind of ['tile', 'back'] as const) expect(THEMES.filter((t) => t.kind === kind).slice(-yeni(kind).length)).toEqual(yeni(kind));
  });

  it('hepsi kalıcı KP satışı: rozet, Pass, süre şartı yok', () => {
    for (const t of [...yeni('tile'), ...yeni('back')]) expect([t.requires, t.usta, t.pass, t.ucretli, t.sureli], t.id).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });

  it('hepsinin çizimi ve çekirdekte kimliği var', () => {
    for (const t of yeni('tile')) expect([!!TILE_STYLES[t.id], (TILE_IDS as readonly string[]).includes(t.id)], t.id).toEqual([true, true]);
    for (const t of yeni('back')) expect([!!BACK_STYLES[t.id], (BACK_IDS as readonly string[]).includes(t.id)], t.id).toEqual([true, true]);
  });

  it.each(['tile-altin', 'tile-yakut', 'tile-saray'])('%s (yenilenen sayı renkleri): dört renk renk körlüğünde de ayrılır', (id) => {
    expect(enYakin(id)).toBeGreaterThanOrEqual(22);
    expect(enAz(TILE_STYLES[id])).toBeGreaterThanOrEqual(enAz(TILE_STYLES['tile-klasik']));
  });

  it.each(['tile-kundekari', 'tile-telkari', 'tile-firuze', 'tile-kehribar', 'tile-samanyolu'])('%s: dört renk renk körlüğünde de ayrılır, sayılar zeminde Klasik kadar okunur', (id) => {
    const st = TILE_STYLES[id];
    const klasik = TILE_STYLES['tile-klasik'];
    expect(st).toBeDefined();
    expect(enYakin(id)).toBeGreaterThanOrEqual(26);
    expect(enAz(st)).toBeGreaterThanOrEqual(enAz(klasik));
    expect(Math.min(...st.face.map((f) => karsitlik(st.okey, f)))).toBeGreaterThanOrEqual(Math.min(...klasik.face.map((f) => karsitlik(klasik.okey, f))));
  });
});
