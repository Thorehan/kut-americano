import { expect, it } from 'vitest';
import { BACK_IDS, FELT_IDS, TILE_IDS } from '@kut/core';
import { BACK_STYLES, FELT_STYLES, TILE_STYLES } from '../src/textures';

// Oyuncu kartı yalnız çekirdekteki kimlikleri taşır: istemciye eklenen görünüm oraya da yazılmazsa kimse göremez.
it.each([
  ['taş yüzü', TILE_IDS, TILE_STYLES],
  ['taş arkası', BACK_IDS, BACK_STYLES],
  ['çuha', FELT_IDS, FELT_STYLES],
] as const)('%s: çekirdek listesi istemcideki görünümlerle aynı', (_, ids, styles) => {
  expect([...ids].sort()).toEqual(Object.keys(styles).sort());
});
