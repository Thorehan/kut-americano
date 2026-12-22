import { expect, it } from 'vitest';
import type { RoundResult } from '@kut/core';
import { okeyHeldPenalty, seatPoints } from '../src/view/finishPlan';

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
