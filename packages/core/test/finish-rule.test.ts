import { describe, expect, it } from 'vitest';
import { CONTRACTS, FULL_ORDER, Game, decideBotAction, keepOneTile } from '../src';
import { tiles } from './helpers';

/** Sıra koltuk 0'da (atma aşaması), kuralı açık. */
function setup(hand: string, startRound = 0) {
  const g = new Game({ seed: 4, startRound });
  const s = g.state;
  s.current = 0;
  s.phase = 'action';
  s.pendingDiscard = null;
  s.claim = null;
  const p = s.players[0];
  p.hand = tiles(hand);
  p.opened = true;
  p.openedThisTurn = false;
  return g;
}

describe('bitiş: son taş ortaya vurulur, el tamamen yere inmez', () => {
  it('elde yalnız siyah 5-6-7 varken per inemez (atılacak taş yok); oyun bitmez', () => {
    const g = setup('k5 k6 k7');
    const ids = g.state.players[0].hand.map((t) => t.id);
    const r = g.act(0, { type: 'lay', melds: [ids] });
    expect(r.ok).toBe(false);
    expect(g.state.phase).toBe('action');
    expect(g.state.players[0].hand).toHaveLength(3);
    expect(g.state.history).toHaveLength(0);
  });

  it('bir taş elde kalırsa per iner; o taş ortaya vurulunca el biter', () => {
    const g = setup('k5 k6 k7 r9');
    const [a, b, c, last] = g.state.players[0].hand;
    expect(g.act(0, { type: 'lay', melds: [[a.id, b.id, c.id]] }).ok).toBe(true);
    expect(g.state.phase).toBe('action');
    expect(g.act(0, { type: 'discard', tileId: last.id }).ok).toBe(true);
    expect(g.state.phase).toBe('roundOver');
    expect(g.state.history[0].winner).toBe(0);
  });

  it('Elden Bitme: 15 taşın hepsi dizilemez, 14 dizilip 1 taş ortaya vurulur', () => {
    const ELDEN = FULL_ORDER.findIndex((i) => CONTRACTS[i].mode === 'eldenBitme');
    const g = setup('r1 r2 r3 b4 b5 b6 k7 k8 k9 y10 y11 y12 r13 y13 k13', ELDEN);
    g.state.players[0].opened = false;
    const h = g.state.players[0].hand.map((t) => t.id);
    const groups = [h.slice(0, 3), h.slice(3, 6), h.slice(6, 9), h.slice(9, 12), h.slice(12, 15)];
    expect(g.act(0, { type: 'lay', melds: groups }).ok).toBe(false);
    expect(g.state.history).toHaveLength(0);
    // 4'lü seri + 1 taş dışarıda
    const g2 = setup('r1 r2 r3 r4 b4 b5 b6 k7 k8 k9 y10 y11 y12 y13 b2', ELDEN);
    g2.state.players[0].opened = false;
    const h2 = g2.state.players[0].hand.map((t) => t.id);
    expect(g2.act(0, { type: 'lay', melds: [h2.slice(0, 4), h2.slice(4, 7), h2.slice(7, 10), h2.slice(10, 14)] }).ok).toBe(true);
    expect(g2.act(0, { type: 'discard', tileId: h2[14] }).ok).toBe(true);
    expect(g2.state.history[0].winner).toBe(0);
  });

  it('bot elin tamamını dizmez: 3 taşla per yerine taş atar', () => {
    const g = setup('k5 k6 k7');
    expect(decideBotAction(g, 0).type).toBe('discard');
  });

  it('perler eli kapsıyorsa bir taş geri bırakılır (önce okey: okeyle bitiş)', () => {
    const hand = tiles('r1 r2 r3 J b7 b8 b9');
    const ids = hand.map((t) => t.id);
    const kept = keepOneTile(hand, [ids.slice(0, 4), ids.slice(4)]);
    expect(kept.flat()).toHaveLength(6);
    expect(kept.flat()).not.toContain(hand[3].id); // okey elde kaldı
    // 3'lülerden çıkarılamaz: son per elde kalır
    const h3 = tiles('r1 r2 r3 b7 b8 b9');
    expect(keepOneTile(h3, [h3.slice(0, 3).map((t) => t.id), h3.slice(3).map((t) => t.id)])).toHaveLength(1);
  });
});
