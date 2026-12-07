import { describe, expect, it } from 'vitest';
import { meldProblem } from '../src';
import { tiles } from './helpers';

describe('meldProblem: geçersiz grubun nedeni (§59)', () => {
  it('nedenleri ayırır', () => {
    expect(meldProblem(tiles('r4 r4 J')).short).toBe('Küt olmadı · aynı renk');
    expect(meldProblem(tiles('r4 r4 J'), true).text).toContain('çift olarak');
    expect(meldProblem(tiles('r4 r4 J')).text).not.toContain('çift');
    expect(meldProblem(tiles('r4 J')).short).toBe('Per olmadı · en az 3 taş');
    expect(meldProblem(tiles('r4 b5'), true).short).toBe('Çift olmadı');
    expect(meldProblem(tiles('r4 r6 r9')).short).toBe('Seri olmadı');
    expect(meldProblem(tiles('r1 r2 r3 r4 r5 r6')).short).toBe('Seri en çok 5 taş');
    expect(meldProblem(tiles('r4 b5 k7')).short).toBe('Per olmadı');
  });
});
