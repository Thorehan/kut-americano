import { describe, expect, it } from 'vitest';
import { CLAIM_DONE_MS, CLAIM_EXTRA_DELAY, CLAIM_FLY_MS, DRAW_AFTER_CLAIM_MS } from '../src/view/claimTiming';

// K28: önce isteyen alır (≤ ~450 ms), sonra sıradaki çeker; ikisi üst üste binmez.
describe('K28 taş isteme sırası', () => {
  it('isteyenin iki taşı ~450 ms içinde yerinde', () => {
    expect(CLAIM_DONE_MS).toBe(CLAIM_EXTRA_DELAY + CLAIM_FLY_MS);
    expect(CLAIM_DONE_MS).toBeLessThanOrEqual(450);
  });
  it('sıradakinin çekişi isteyenin taşları inince başlar (binme yok)', () => {
    expect(DRAW_AFTER_CLAIM_MS).toBeGreaterThanOrEqual(CLAIM_DONE_MS);
  });
  it('ceza taşı yan taşla aynı anda kalkmaz (önce yan taş görünür)', () => {
    expect(CLAIM_EXTRA_DELAY).toBeGreaterThan(0);
  });
});
