import { expect, it } from 'vitest';
import { BACK_IDS, FELT_IDS, TILE_IDS } from '@kut/core';
import { THEMES } from '../src/profile';
import { BACK_STYLES, FELT_STYLES, TILE_STYLES } from '../src/textures';

// Oyuncu kartı yalnız çekirdekteki kimlikleri taşır: istemciye eklenen görünüm oraya da yazılmazsa kimse göremez.
/** Kimliği çekirdekte hazır, çizimi henüz gelmemiş eşyalar: mağazada yok, kimse alamaz. Çizimi gelince buradan çıkar. */
const CIZIMI_BEKLEYEN: string[] = ['tile-firuze', 'tile-kehribar'];

it('çizimi bekleyen eşya mağazada görünmez', () => {
  expect(THEMES.filter((t) => CIZIMI_BEKLEYEN.includes(t.id))).toEqual([]);
});

it.each([
  ['taş yüzü', TILE_IDS, TILE_STYLES],
  ['taş arkası', BACK_IDS, BACK_STYLES],
  ['çuha', FELT_IDS, FELT_STYLES],
] as const)('%s: çekirdek listesi istemcideki görünümlerle aynı', (_, ids, styles) => {
  expect(ids.filter((id) => !CIZIMI_BEKLEYEN.includes(id)).sort()).toEqual(Object.keys(styles).sort());
});
