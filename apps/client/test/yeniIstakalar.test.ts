import { describe, expect, it } from 'vitest';
import { RACK_IDS } from '@kut/core';
import { YENI_ISTAKA_IDS, isikliIstaka } from '../src/istakaCizim';
import { THEMES } from '../src/profile';
import { RACK_STYLES, rackVar } from '../src/textures';

describe('yeni ıstakalar', () => {
  const satilan = THEMES.filter((t) => YENI_ISTAKA_IDS.includes(t.id));

  it('sekizi de onaylanan ad ve fiyatla, var olan ıstakaların arkasında', () => {
    expect(satilan.map((t) => [t.name, t.price])).toEqual([
      ['Zeytin Kökü', 3500],
      ['Kara Mermer', 4500],
      ['Su Deseni Çelik', 5500],
      ['Gümüş Telkâri', 7000],
      ['Kehribar', 9000],
      ['Zümrüt Mine', 12000],
      ['Yakut Hazine', 16000],
      ['Samanyolu', 20000],
    ]);
    expect(satilan.every((t) => t.kind === 'rack' && !t.requires && !t.usta && !t.pass)).toBe(true);
    expect(THEMES.filter((t) => t.kind === 'rack').slice(-8)).toEqual(satilan);
  });

  it('ışık şeridi yalnız en pahalı dördünde', () => {
    expect(THEMES.filter((t) => t.kind === 'rack' && isikliIstaka(t.id)).map((t) => t.name)).toEqual(['Kehribar', 'Zümrüt Mine', 'Yakut Hazine', 'Samanyolu']);
  });

  it('mağazadaki her ıstakanın çizimi var; yeni çizimler eskilerin yerine geçmez', () => {
    for (const t of THEMES.filter((q) => q.kind === 'rack')) expect(rackVar(t.id), t.id).toBe(true);
    for (const id of YENI_ISTAKA_IDS) expect(RACK_STYLES[id], id).toBeUndefined();
  });

  it('mağazadaki her ıstaka çekirdek listesinde (yoksa rakipler Ceviz görür)', () => {
    for (const t of THEMES.filter((q) => q.kind === 'rack')) expect(RACK_IDS as readonly string[], t.id).toContain(t.id);
  });
});
