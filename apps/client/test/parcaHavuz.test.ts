import { expect, it } from 'vitest';
import { PARCA_DERECE, PARCA_ESYA, PARCA_TABAN } from '@kut/core';
import { SET_DISCOUNT, THEMES } from '../src/profile';

// Parça havuzu mağazayla uyumlu: eşya KP ile satılır (rozet, usta, pass değil) ve hiçbiri derecenin tabanından ucuz değildir.
it.each(PARCA_DERECE)('%s: havuzdaki eşyalar mağazada, en ucuzu taban fiyattan ucuz değil', (d) => {
  const ids = Object.keys(PARCA_ESYA).filter((id) => PARCA_ESYA[id] === d);
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) {
    const t = THEMES.find((x) => x.id === id);
    expect(t, id).toBeDefined();
    expect(t!.requires ?? t!.pass ?? t!.usta, id).toBeUndefined();
    expect(t!.price * (1 - SET_DISCOUNT), id).toBeGreaterThanOrEqual(PARCA_TABAN[d]);
  }
});
