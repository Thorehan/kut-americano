import { describe, expect, it } from 'vitest';
import { CLAIM_CLOSED_AT, CONTRACTS, FULL_ORDER, Game } from '../src';
import { tiles } from './helpers';

function ok(r: ReturnType<Game['act']>) {
  if (!r.ok) throw new Error(r.error);
  return r;
}

/** Sıra koltuk 0'da (atma aşaması); ortada `deck` taş kalsın. */
function setup(deck: number, startRound = 0) {
  const g = new Game({ seed: 9, startRound });
  const s = g.state;
  s.current = 0;
  s.phase = 'action';
  s.pendingDiscard = null;
  s.claim = null;
  s.deck = s.deck.slice(0, deck);
  return g;
}

describe('son 5 taşta istek kapanır (§26 C1–C3)', () => {
  it('eşik 5', () => expect(CLAIM_CLOSED_AT).toBe(5));

  it('ortada 6 taş varken yan taş istenebilir', () => {
    const g = setup(7);
    const s = g.state;
    ok(g.act(0, { type: 'discard', tileId: s.players[0].hand[0].id }));
    ok(g.act(1, { type: 'drawDeck' })); // destede 6 taş varken çekiyor
    expect(s.phase).toBe('claim');
  });

  it('ortada 5 taş kalınca kimseye sorulmaz, sıradaki doğrudan çeker', () => {
    const g = setup(5);
    const s = g.state;
    ok(g.act(0, { type: 'discard', tileId: s.players[0].hand[0].id }));
    ok(g.act(1, { type: 'drawDeck' }));
    expect(s.phase).toBe('action');
    expect(s.claim).toBeNull();
    expect(s.deck).toHaveLength(4);
  });

  it('Çift Eli: 5 taşta "çifti bende" sorulmaz; 6 taşta sorulur', () => {
    const CIFT = FULL_ORDER.findIndex((i) => CONTRACTS[i].mode === 'ciftEli');
    for (const [deck, asked] of [
      [5, false],
      [6, true],
    ] as const) {
      const g = setup(deck, CIFT);
      const s = g.state;
      s.players[0].hand = tiles('r5 k9 b2');
      for (const q of [1, 3]) s.players[q].hand = s.players[q].hand.filter((t) => !(t.color === 'red' && t.value === 5));
      s.players[2].hand.push(...tiles('r5'));
      ok(g.act(0, { type: 'discard', tileId: s.players[0].hand[0].id }));
      expect(s.phase === 'claim').toBe(asked);
    }
  });
});
