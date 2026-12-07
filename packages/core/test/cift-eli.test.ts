import { describe, expect, it } from 'vitest';
import { CONTRACTS, FULL_ORDER, Game, Tile, decideBotAction, findCiftEliMelds } from '../src';
import { tiles } from './helpers';

const CIFT = FULL_ORDER.findIndex((i) => CONTRACTS[i].mode === 'ciftEli');

function ok(r: ReturnType<Game['act']>) {
  if (!r.ok) throw new Error(r.error);
  return r;
}

/** Çift Eli, sıra koltuk 0'da (atma aşaması). */
function setup() {
  const g = new Game({ seed: 11, startRound: CIFT });
  const s = g.state;
  s.current = 0;
  s.phase = 'action';
  s.pendingDiscard = null;
  s.claim = null;
  return g;
}

describe('Çift Eli: açılış', () => {
  it('tam 5 çiftle açılır (4 ya da 6 olmaz); sonraki sırada çift, seri, küt dizilir', () => {
    const g = setup();
    const p = g.state.players[0];
    p.hand = tiles('r1 r1 y2 y2 b3 b3 k4 k4 r5 r5 y9 y9 k12 b13');
    const pairs = (n: number) => Array.from({ length: n }, (_, i) => [p.hand[i * 2].id, p.hand[i * 2 + 1].id]);
    expect(g.act(0, { type: 'lay', melds: pairs(4) }).ok).toBe(false);
    expect(g.act(0, { type: 'lay', melds: pairs(6) }).ok).toBe(false);
    ok(g.act(0, { type: 'lay', melds: pairs(5) }));
    expect(p.opened).toBe(true);
    expect(p.hand).toHaveLength(4);
    // açtığı sırada başka çift dizilmez
    p.hand.push(...tiles('r7 y7 b7'));
    const kut = [p.hand.slice(-3).map((t) => t.id)];
    expect(g.act(0, { type: 'lay', melds: kut }).ok).toBe(false);
    p.openedThisTurn = false;
    ok(g.act(0, { type: 'lay', melds: kut }));
    expect(g.state.melds.filter((m) => m.owner === 0)).toHaveLength(6);
    // kalan çift de dizilir; yerdeki küte işlenir
    const y9s = p.hand.filter((t) => t.color === 'yellow' && t.value === 9).map((t) => t.id);
    ok(g.act(0, { type: 'lay', melds: [y9s] }));
    p.hand.push(...tiles('k7'));
    const k7 = p.hand[p.hand.length - 1];
    const kutMeld = g.state.melds.find((m) => m.kind === 'kut')!;
    ok(g.act(0, { type: 'addToMeld', tileId: k7.id, meldId: kutMeld.id }));
  });
});

describe('Çift Eli: "çifti bende"', () => {
  it('atılan taşın eşi sıradakinden başkasındaysa ona önce sorulur; alırsa +1 taş, sıradaki ortadan çeker', () => {
    const g = setup();
    const s = g.state;
    s.players[0].hand = tiles('r5 k9 b2');
    s.players[2].hand.push(...tiles('r5'));
    s.players[1].hand = s.players[1].hand.filter((t) => !(t.color === 'red' && t.value === 5));
    s.players[3].hand = s.players[3].hand.filter((t) => !(t.color === 'red' && t.value === 5));
    const r5 = s.players[0].hand[0];
    ok(g.act(0, { type: 'discard', tileId: r5.id }));
    expect(s.phase).toBe('claim');
    expect(s.claim).toMatchObject({ queue: [2], pair: true });
    // sıradaki (1) bu sırada yan taşı alamaz
    expect(g.act(1, { type: 'takeDiscard' }).ok).toBe(false);
    const before = s.players[2].hand.length;
    const deck = s.deck.length;
    ok(g.act(2, { type: 'claim', want: true }));
    expect(s.players[2].hand).toHaveLength(before + 2);
    expect(s.players[2].hand).toContain(r5);
    expect(s.deck).toHaveLength(deck - 1);
    expect(s.phase).toBe('draw');
    expect(s.current).toBe(1);
    expect(s.pendingDiscard).toBeNull();
  });

  it('çifti olan almazsa sıradaki yan taşı normal alabilir', () => {
    const g = setup();
    const s = g.state;
    s.players[0].hand = tiles('r5 k9 b2');
    for (const q of [1, 3]) s.players[q].hand = s.players[q].hand.filter((t) => !(t.color === 'red' && t.value === 5));
    s.players[2].hand.push(...tiles('r5'));
    const r5 = s.players[0].hand[0];
    ok(g.act(0, { type: 'discard', tileId: r5.id }));
    ok(g.act(2, { type: 'claim', want: false }));
    expect(s.phase).toBe('draw');
    expect(s.pendingDiscard?.tile).toBe(r5);
    ok(g.act(1, { type: 'takeDiscard' }));
    expect(s.players[1].hand).toContain(r5);
  });

  it('çifti olan almadıysa, sıradaki ortadan çekince yan taş isteğinde ona tekrar sorulmaz', () => {
    const g = setup();
    const s = g.state;
    s.players[0].hand = tiles('r5 k9 b2');
    for (const q of [1, 3]) s.players[q].hand = s.players[q].hand.filter((t) => !(t.color === 'red' && t.value === 5));
    s.players[2].hand.push(...tiles('r5'));
    ok(g.act(0, { type: 'discard', tileId: s.players[0].hand[0].id }));
    ok(g.act(2, { type: 'claim', want: false }));
    ok(g.act(1, { type: 'drawDeck' }));
    // yalnız 3 sorulur (0 taşı atan, 2 zaten "hayır" dedi)
    expect(s.phase).toBe('claim');
    expect(s.claim?.queue).toEqual([3]);
    ok(g.act(3, { type: 'claim', want: false }));
    expect(s.phase).toBe('action');
    expect(s.current).toBe(1);
  });

  it('eşi sıradakindeyse ayrıca sorulmaz (yan taşı zaten alabilir)', () => {
    const g = setup();
    const s = g.state;
    s.players[0].hand = tiles('r5 k9 b2');
    for (const q of [2, 3]) s.players[q].hand = s.players[q].hand.filter((t) => !(t.color === 'red' && t.value === 5));
    s.players[1].hand.push(...tiles('r5'));
    ok(g.act(0, { type: 'discard', tileId: s.players[0].hand[0].id }));
    expect(s.phase).toBe('draw');
    expect(s.claim).toBeNull();
  });

  it('4 bot Çift Eli elini hatasız bitirir', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const g = new Game({ seed, startRound: CIFT, endRound: CIFT, bots: [true, true, true, true] });
      for (let i = 0; i < 5000 && g.state.phase !== 'roundOver' && g.state.phase !== 'gameOver'; i++) {
        const s = g.state;
        const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
        ok(g.act(seat, decideBotAction(g, seat)));
      }
      expect(['roundOver', 'gameOver']).toContain(g.state.phase);
    }
  });
});

describe('Çift Eli: açtıktan sonra okeyli per (§59)', () => {
  function opened(hand: string) {
    const g = setup();
    const p = g.state.players[0];
    p.hand = tiles(hand);
    p.opened = true;
    p.openedThisTurn = false;
    return { g, p };
  }

  it('farklı renk 4 · 4 · okey küt olarak iner', () => {
    const { g, p } = opened('r4 b4 J k9');
    ok(g.act(0, { type: 'lay', melds: [p.hand.slice(0, 3).map((t) => t.id)] }));
    expect(g.state.melds.at(-1)).toMatchObject({ kind: 'kut', value: 4 });
  });

  it('aynı renk 4 · 4 · okey küt olmaz; sebep açıkça söylenir, çift olarak iner', () => {
    const { g, p } = opened('r4 r4 J k9');
    const r = g.act(0, { type: 'lay', melds: [p.hand.slice(0, 3).map((t) => t.id)] });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toBe('Kütte her taş farklı renk olmalı: iki Kırmızı 4 aynı küte girmez. İkisini çift olarak koyabilirsin.');
    ok(g.act(0, { type: 'lay', melds: [p.hand.slice(0, 2).map((t) => t.id)] }));
    expect(g.state.melds.at(-1)).toMatchObject({ kind: 'cift', value: 4 });
  });

  it('okey tek taşla çift olur', () => {
    const { g, p } = opened('k9 J r1 b2');
    ok(g.act(0, { type: 'lay', melds: [p.hand.slice(0, 2).map((t) => t.id)] }));
    expect(g.state.melds.at(-1)).toMatchObject({ kind: 'cift', value: 9 });
  });
});

describe('Çift Eli: Öner okeyli seçenek (§59 Ç1)', () => {
  const sig = (ms: Tile[][]) => ms.map((m) => m.map((t) => (t.joker ? 'J' : `${{ red: 'r', yellow: 'y', blue: 'b', black: 'k' }[t.color!]}${t.value}`)).join(' '));

  it('ilk seçenek okeyi elde tutar; ikincisi okeyi tek taşla çift yapar ve çekirdek kabul eder', () => {
    const g = setup();
    const p = g.state.players[0];
    p.opened = true;
    p.openedThisTurn = false;
    p.hand = tiles('r4 r4 J k9 b2');
    expect(sig(findCiftEliMelds(p.hand))).toEqual(['r4 r4']);
    const use = findCiftEliMelds(p.hand, true);
    expect(sig(use)).toEqual(['r4 r4', 'k9 J']);
    ok(g.act(0, { type: 'lay', melds: use.map((m) => m.map((t) => t.id)) }));
    expect(p.hand.map((t) => `${t.color}${t.value}`)).toEqual(['blue2']);
  });

  it('okey önce küt/seriye girer (farklı renk 4 · 4 · okey)', () => {
    const hand = tiles('r4 y4 J b11');
    expect(findCiftEliMelds(hand)).toEqual([]);
    const use = findCiftEliMelds(hand, true);
    expect(use).toHaveLength(1);
    expect(use[0]).toHaveLength(3);
    expect(use[0].some((t) => t.joker)).toBe(true);
  });

  it('okey yoksa iki seçenek aynıdır', () => {
    const hand = tiles('r4 r4 y7 y8 y9 b1');
    expect(sig(findCiftEliMelds(hand, true))).toEqual(sig(findCiftEliMelds(hand)));
  });
});
