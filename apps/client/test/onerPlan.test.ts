import { describe, expect, it } from 'vitest';
import { CONTRACTS, FULL_ORDER, Game, createTileSet, keepOneTile, type Color, type Tile } from '@kut/core';
import { onerPlans } from '../src/view/onerPlan';
import { railLocked } from '../src/view/railKeep';

const SET = createTileSet(2);
/** 'r4 k9 J': kırmızı 4, siyah 9, okey (r y b k). */
const tiles = (txt: string): Tile[] => {
  const left = [...SET];
  const color: Record<string, Color> = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
  return txt.split(' ').map((w) => left.splice(left.findIndex((t) => (w === 'J' ? t.joker : t.color === color[w[0]] && t.value === Number(w.slice(1)))), 1)[0]);
};
const isRail = (i: number) => i >= 30 && i < 45;
const ARTIK = 'k9 y11 r13 b2';

/** Elde `ray` ek bölmede, `alt` ıstakada: Öner + indirme, gerçek kural motoruyla. */
function oner(kural: string, ray: string, alt: string, opened = false) {
  const round = FULL_ORDER.findIndex((i) => CONTRACTS[i].name === kural);
  const g = new Game({ seed: 3, mode: 'solo', startRound: round });
  const hand = tiles(`${ray} ${alt}`);
  const n = ray.split(' ').length;
  const me = g.state.players[0];
  Object.assign(me, { hand, opened, openedThisTurn: false });
  Object.assign(g.state, { phase: 'action', current: 0, turnJokers: 0 });
  const slots: (number | null)[] = Array(45).fill(null);
  hand.forEach((t, i) => (slots[i < n ? 30 + i : i - n] = t.id));
  const mine = new Set(hand.slice(0, n).map((t) => t.id));
  const plan = onerPlans(hand, g.contract, opened, false)[0] ?? [];
  const melds = keepOneTile(hand, plan.map((m) => m.map((t) => t.id)));
  const r = g.act(0, { type: 'lay', melds, placed: true });
  const after = slots.map((id) => (id !== null && g.state.players[0].hand.some((t) => t.id === id) ? id : null));
  return { ok: r.ok, error: r.ok ? '' : r.error, laid: melds.flat(), slots, after, mine, opened: g.state.players[0].opened };
}

describe('Öner ek bölmedeki taşları da kullanır', () => {
  it.each([
    ["3'lü Küt", 'r5 b5 k5', ARTIK],
    ["4'lü Seri", 'r5 r6 r7 r8 k1', ARTIK],
    ["4'lü Küt + 4'lü Seri", 'r5 b5 k5 y5', `r9 r10 r11 r12 ${ARTIK}`],
    ['Çift Eli', 'r4 r4 b7 b7 k1 k1', `y3 y3 r10 r10 ${ARTIK}`],
  ])('%s: açılacak per bölmedeyken kural açılır', (kural, ray, alt) => {
    const x = oner(kural, ray, alt);
    expect(x.error).toBe('');
    expect(x.ok && x.opened).toBe(true);
    expect(x.laid.some((id) => x.mine.has(id))).toBe(true);
  });

  it.each([["3'lü Küt", 'r5 r6 r7'], ['Çift Eli', 'r5 r5']])('%s: el açıkken bölmedeki per yere iner', (kural, ray) => {
    const x = oner(kural, ray, ARTIK, true);
    expect(x.error).toBe('');
    expect(new Set(x.laid)).toEqual(x.mine);
  });

  it('yere inmeyen bölme taşları yuvasında ve kilitli kalır', () => {
    const x = oner("3'lü Küt", 'r5 b5 k5 k1 y9', ARTIK);
    expect(x.ok).toBe(true);
    const kalan = [...x.mine].filter((id) => !x.laid.includes(id));
    expect(kalan).toHaveLength(2);
    for (const id of kalan) expect(x.after.indexOf(id)).toBe(x.slots.indexOf(id));
    expect(railLocked(x.after, x.mine, isRail)).toEqual(new Set(kalan));
  });

  it('kural bu sırada açıldıysa ve Elden Bitme elinde öneri yok', () => {
    const hand = tiles(`r5 r6 r7 ${ARTIK}`);
    expect(onerPlans(hand, CONTRACTS[0], true, true)).toEqual([]);
    expect(onerPlans(hand, CONTRACTS.find((c) => c.mode === 'eldenBitme')!, false, false)).toEqual([]);
  });
});
