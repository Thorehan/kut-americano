import { describe, expect, it } from 'vitest';
import { CONTRACTS, FULL_ORDER, Game, viewFor } from '../src';
import { tiles } from './helpers';

const CIFT = FULL_ORDER.findIndex((i) => CONTRACTS[i].mode === 'ciftEli');
type O = { mode?: 'solo' | 'team'; round?: number; hand?: string; islek?: number; draw?: boolean };

/** Koltuk 0 son taşını atar: `draw` ise deste boştur ve kimse bitiremez. Eller: 13 · 10 · 27 (okeyli). */
function play({ mode = 'solo', round = CIFT, hand = 'r4', islek = -1, draw = false }: O = {}) {
  const g = new Game({ seed: 7, mode, startRound: round });
  const s = g.state;
  const p = s.players[0];
  p.opened = true;
  p.hand = tiles(draw ? 'r4 k9' : hand); // berabere: r4 atılır, elde 9 kalır
  s.turnJokers = p.hand.filter((x) => x.joker).length;
  s.players[1].hand = tiles('r10 b3');
  s.players[2].hand = tiles('k13');
  s.players[3].hand = tiles('J y2');
  if (islek >= 0) s.extraPenalties[islek] = 50;
  if (draw) s.deck = [];
  const r = g.act(0, hand === 'J J' && !draw ? { type: 'finishDoubleOkey' } : { type: 'discard', tileId: p.hand[0].id });
  if (!r.ok) throw new Error(r.error);
  return { g, h: s.history[0], text: (t: string) => r.events.find((e) => e.type === t)?.text ?? '' };
}

describe('Çift Eli puanı: (taş + elde kalan okey cezası) × çarpan + el içi cezalar', () => {
  it('kimse bitiremezse herkes ×2 yazar', () => {
    const { h, text } = play({ draw: true });
    expect(h).toMatchObject({ winner: null, finishType: null, multiplier: 2, deltas: [18, 26, 20, (27 + 50) * 2], held: [0, 0, 0, 50], extras: [0, 0, 0, 0] });
    expect(text('roundEnd')).toBe('Ortada taş kalmadı, el berabere bitti (Çift Eli, ×2).');
  });

  it('normal bitiş ×2, okeyle ×4, çift okeyle ×8; okey cezası aynı çarpana girer, bitirenin primi değişmez', () => {
    for (const [hand, m] of [['r4', 2], ['J', 4], ['J J', 8]] as const) {
      const { h } = play({ hand });
      expect(h.multiplier).toBe(m);
      expect(h.deltas).toEqual([-50 * m, 13 * m, 10 * m, (27 + 50) * m]);
    }
  });

  it('işlek / okeyi alınma cezası çarpılmaz', () => {
    expect(play({ islek: 1 }).h.deltas).toEqual([-100, 26 + 50, 20, 154]);
    expect(play({ islek: 3 }).h.deltas[3]).toBe(154 + 50);
    expect(play({ islek: 1, draw: true }).h.deltas).toEqual([18, 26 + 50, 20, 154]);
  });

  it('takımlı: karşı takım iki elin toplamını yazar; berabere iki takım da ×2', () => {
    expect(play({ mode: 'team', islek: 1 }).h.deltas).toEqual([-100, (13 + 77) * 2 + 50, -100, (13 + 77) * 2 + 50]);
    expect(play({ mode: 'team', draw: true }).h.deltas).toEqual([38, 180, 38, 180]);
  });

  it('duyuru: tutar okey başına +50 (eski istemci sayıyı buradan okur), çarpan yanında', () => {
    expect(play().text('okeyHeld')).toMatch(/elinde okey kaldı: \+50 ceza \(×2\)!$/);
    expect(play({ round: 0 }).text('okeyHeld')).toMatch(/elinde okey kaldı: \+50 ceza!$/);
  });

  it('görünüm: okey cezası payı koltukla birlikte döner; puan = ceza × çarpan + ek', () => {
    const { g } = play({ islek: 1 });
    for (let me = 0; me < 4; me++) {
      const r = viewFor(g.state, me).history[0];
      expect(r.held![(3 - me + 4) % 4]).toBe(50);
      r.deltas.forEach((d, i) => i !== r.winner && expect(d).toBe(r.penalties[i] * r.multiplier + r.extras[i]));
    }
  });
});

describe('Çift Eli dışında hiçbir şey değişmez', () => {
  it('okey cezası çarpılmaz; kimse bitiremezse ×1; yeni alan yok', () => {
    const eldenBitme = FULL_ORDER.findIndex((i) => CONTRACTS[i].mode === 'eldenBitme');
    for (const round of [0, eldenBitme]) {
      const d = play({ round, draw: true });
      expect(d.h).toMatchObject({ multiplier: 1, penalties: [9, 13, 10, 27], extras: [0, 0, 0, 50], deltas: [9, 13, 10, 77] });
      expect(d.h).not.toHaveProperty('held');
      expect(d.text('roundEnd')).toBe('Ortada taş kalmadı, el berabere bitti.');
    }
    expect(play({ round: 0, hand: 'J' }).h).toMatchObject({ multiplier: 2, penalties: [0, 13, 10, 27], extras: [0, 0, 0, 50], deltas: [-100, 26, 20, 104] });
  });
});
