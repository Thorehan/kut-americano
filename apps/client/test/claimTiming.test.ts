import { describe, expect, it } from 'vitest';
import { CLAIM_DONE_MS, CLAIM_EXTRA_DELAY, CLAIM_FLY_MS, DRAW_AFTER_CLAIM_MS, claimPromptWaits } from '../src/view/claimTiming';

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

// Sürdürme: kural kartı ortadayken taş isteme kartı üstüne binmez (yerel oyun); çevrimiçide süre sunucuda.
describe('sürdürmede taş isteme kartı kural kartını bekler', () => {
  it('kural kartı dönerken ya da ortadayken yerel oyunda bekler', () => {
    expect(claimPromptWaits('spin', false)).toBe(true);
    expect(claimPromptWaits('center', false)).toBe(true);
  });
  it('kart yerine inince hemen açılır', () => {
    expect(claimPromptWaits(null, false)).toBe(false);
  });
  it('çevrimiçide beklemez (isteme süresi sunucuda işler)', () => {
    expect(claimPromptWaits('center', true)).toBe(false);
  });
});
