import { describe, expect, it } from 'vitest';
import { EMOTES } from '@kut/core';
import { WINTER_NAME, WINTER_SHORT, isWinter } from '../src/ui/kisCiz';

describe('Pass ay tepkileri (K13)', () => {
  it("bugünkü pass tepkilerinin hepsinin çizimi ve adı var; kimlikler aynı", () => {
    const ids = EMOTES.filter((e) => e.pass && e.kind === 'emoji').map((e) => e.id);
    expect(ids).toEqual(['kardan', 'kartanesi', 'usuyen', 'salep', 'filiz', 'cemre', 'cicekveren', 'hapsiran']);
    for (const id of ids) expect([isWinter(id), !!WINTER_NAME[id], !!WINTER_SHORT[id]]).toEqual([true, true, true]);
    expect(isWinter('toString')).toBe(false);
  });
});
