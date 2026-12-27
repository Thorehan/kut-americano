import { describe, expect, it } from 'vitest';
import { pencereSeridi } from '../src/view/seritYeri';

describe('el sonu penceresinde görev şeridi', () => {
  it('el sonu ve oyun sonunda düğmelerin altında, ekranın içinde', () => {
    // düğmelerin alt kenarı: takım el sonu 690 − 24, tekli 670 − 24, oyun sonu 680 − 24
    for (const p of ['round', 'final']) {
      const s = pencereSeridi(p)!;
      expect(s.y - 20).toBeGreaterThanOrEqual(690 - 24 + 4);
      expect(s.y + 20).toBeLessThanOrEqual(720);
    }
  });
  it('el bitti, pencere birazdan açılacak: şerit baştan aynı yerde (pencere açılınca zıplamaz)', () => {
    expect(pencereSeridi('none', true)).toEqual(pencereSeridi('round'));
    expect(pencereSeridi('claim', true)).toBeNull();
  });
  it('masada ve öbür pencerelerde yeri değişmez', () => {
    for (const p of ['none', 'claim', 'scores', 'menu', 'confirm', 'player']) expect(pencereSeridi(p)).toBeNull();
  });
});
