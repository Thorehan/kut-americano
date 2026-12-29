import { describe, expect, it } from 'vitest';
import { Game, GameState, TARZ_SAYISI, Tile, botTarzi, decideBotAction } from '../src';

/** Oynama tarzları (bot.ts botTarzi). */

function oyna(seed: number, tarzlar: (number | undefined)[], her?: (g: Game, seat: number) => void): Game {
  const g = new Game({ seed, length: 'short', bots: [true, true, true, true] });
  for (let i = 0; g.state.phase !== 'gameOver'; i++) {
    if (i > 40_000) throw new Error('sonsuz döngü');
    if (g.state.phase === 'roundOver') {
      g.act(0, { type: 'nextRound' });
      continue;
    }
    const seat = g.state.phase === 'claim' ? g.state.claim!.queue[0] : g.state.current;
    her?.(g, seat);
    const r = g.act(seat, decideBotAction(g, seat, tarzlar[seat]));
    if (!r.ok) throw new Error(r.error);
  }
  return g;
}

describe('oynama tarzları', () => {
  it('16 tarz oyunu kural hatası olmadan bitirir', () => {
    expect(TARZ_SAYISI).toBe(16);
    for (let t = 0; t < TARZ_SAYISI; t += 4) expect(oyna(500 + t, [t, t + 1, t + 2, t + 3]).state.history.length).toBe(5);
  });

  it('karar ayarları sekiz çeşit; dördüncü eksen yalnız tempodur', () => {
    const hepsi = Array.from({ length: TARZ_SAYISI }, (_, t) => JSON.stringify(botTarzi(t)));
    expect(new Set(hepsi).size).toBe(8);
    for (let t = 0; t < 8; t++) expect(hepsi[t]).toBe(hepsi[t + 8]);
  });

  it('tarzlı karar, sonraki tarzsız kararı etkilemez', () => {
    const duz = JSON.stringify(oyna(77, []).state);
    const arada = oyna(77, [], (g, seat) => void decideBotAction(g, seat, g.state.deck.length % TARZ_SAYISI));
    expect(JSON.stringify(arada.state)).toBe(duz);
  });

  it('karar yalnız açık bilgiye dayanır: rakiplerin eli ve destenin sırası değişse de aynıdır', () => {
    const bos = (n: number): Tile[] => Array.from({ length: n }, (_, i) => ({ id: -1 - i, color: 'red', value: 1, joker: false }));
    let bakilan = 0;
    oyna(91, [0, 5, 10, 15], (g, seat) => {
      const s = JSON.parse(JSON.stringify(g.state)) as GameState;
      s.players.forEach((p, i) => i !== seat && (p.hand = bos(p.hand.length)));
      s.deck = bos(s.deck.length);
      expect(decideBotAction(Game.fromState(s), seat, seat * 5)).toEqual(decideBotAction(g, seat, seat * 5));
      bakilan++;
    });
    expect(bakilan).toBeGreaterThan(100);
  });
});
