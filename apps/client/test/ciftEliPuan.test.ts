import { expect, it } from 'vitest';
import type { RoundResult } from '@kut/core';
import { noWinnerLine, okeyHeldPenalty, roundMult, roundNote, seatPoints } from '../src/view/finishPlan';

// Çift Eli'nin yeni hesabı, el sonu tablosunun bugünkü kodunda (eski istemci de bu) doğru görünür.
it('Çift Eli: elde kalan okey dahil ceza × çarpan; satırdaki sayı sunucunun yazdığıyla aynı', () => {
  const r = { roundIndex: 0, contractName: 'Çift Eli', winner: null, finishType: null, multiplier: 2, ciftEli: true, penalties: [9, 13, 10, 77], held: [0, 0, 0, 50], extras: [0, 50, 0, 0], deltas: [18, 76, 20, 154] } as RoundResult;
  expect([0, 1, 2, 3].map((i) => seatPoints(r, i, false))).toMatchObject([
    { own: 18, calc: '9 ×2' },
    { own: 76, calc: '13 ×2 +50' },
    { own: 20, calc: '10 ×2' },
    { own: 154, calc: '77 ×2' },
  ]);
  const team = { ...r, deltas: [38, 230, 38, 230] };
  expect(seatPoints(team, 1, true).own + seatPoints(team, 3, true).own).toBe(230);
  expect(okeyHeldPenalty('Lale elinde 2 okey kaldı: +100 ceza (×4)!', 2)).toEqual({ count: 2, amount: 100, label: 'Elinde 2 okey kaldı' });
});

it('el sonu yazıları: Çift Eli\'nde okey çarpana dahil, kimse bitiremeyince 2 katı ve ×2; öbür ellerde bugünkü yazı', () => {
  const el = (x: Partial<RoundResult>) => ({ roundIndex: 0, contractName: '', winner: null, finishType: null, multiplier: 1, penalties: [0, 0, 0, 0], extras: [0, 0, 0, 0], deltas: [0, 0, 0, 0], ...x }) as RoundResult;
  const cift = el({ ciftEli: true, multiplier: 2 });
  const kut = el({ ciftEli: false });
  expect(noWinnerLine(cift, 'Çift Eli')).toBe('Çift Eli · kimse bitiremedi, herkes elindekinin 2 katını yazar');
  expect(noWinnerLine(kut, "3'lü Küt")).toBe("3'lü Küt · kimse bitiremedi, herkes elindekini yazar");
  const eski = 'En düşük toplam kazanır · işlek +50 · elde kalan her okey +50 (çarpılmaz)';
  const takim = 'Takım puanı: karşı takım iki elin toplamını yazar.\n';
  for (const n of [roundNote(cift, false), roundNote(cift, true)]) {
    expect(n).toMatch(/elde kalan her okey \+50, çarpana dahil/i);
    expect(n).toMatch(/[İi]şlek atma ve okey çaldırma \+50, çarpılmaz$/i);
    expect(n.split('\n')).toHaveLength(2);
  }
  expect([roundNote(kut, false), roundNote(kut, true)]).toEqual([`Puanlar ceza puanıdır. ${eski}`, takim + eski]);
  expect([cift, kut, el({ winner: 0, finishType: 'okey', multiplier: 2 }), el({ winner: 0, finishType: 'normal' })].map(roundMult)).toEqual(['×2', '', '×2', '']);
});
