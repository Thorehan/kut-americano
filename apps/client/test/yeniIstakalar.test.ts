import { describe, expect, it } from 'vitest';
import { RACK_IDS } from '@kut/core';
import { YENI_ISTAKA_IDS, isikliIstaka } from '../src/istakaCizim';
import { THEMES } from '../src/profile';
import { RACK_STYLES, rackVar } from '../src/textures';

describe('yeni ıstakalar', () => {
  const satilan = THEMES.filter((t) => t.kind === 'rack' && t.added && !t.sureli);

  it('on dördü de onaylanan ad ve fiyatla, ucuzdan pahalıya, var olan ıstakaların arkasında', () => {
    expect(satilan.map((t) => [t.id, t.name, t.price])).toEqual([
      ['rack-zeytin', 'Zeytin Kökü', 3500],
      ['rack-hasir', 'Hasır Örgü', 3500],
      ['rack-mermer', 'Kara Mermer', 4500],
      ['rack-kundekari', 'Kündekâri', 4500],
      ['rack-celik', 'Su Deseni Çelik', 5500],
      ['rack-kilim', 'Kilim', 5500],
      ['rack-telkari', 'Gümüş Telkâri', 7000],
      ['rack-ebru', 'Ebru', 7000],
      ['rack-kehribar', 'Kehribar', 9000],
      ['rack-turkuaz', 'Turkuaz Koy', 9000],
      ['rack-zumrut', 'Zümrüt Mine', 12000],
      ['rack-tombak', 'Tombak', 12000],
      ['rack-yakut', 'Yakut Hazine', 16000],
      ['rack-samanyolu', 'Samanyolu', 20000],
    ]);
    expect(satilan.every((t) => !t.requires && !t.usta && !t.pass)).toBe(true);
    expect(THEMES.filter((t) => t.kind === 'rack').slice(-14)).toEqual(satilan);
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
