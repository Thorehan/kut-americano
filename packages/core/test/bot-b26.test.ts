import { describe, expect, it } from 'vitest';
import { CONTRACTS, Game, Meld, asKut, asSeri, decideBotAction, wantsClaim } from '../src';
import { tiles } from './helpers';

/** Koltuk 1'in kararları; ortada `deck` taş. */
function setup(opts: { hand: string; deck?: number; opened?: boolean; startRound?: number; melds?: Meld[] }) {
  const g = new Game({ seed: 31, startRound: opts.startRound ?? 0 });
  const s = g.state;
  s.deck = s.deck.slice(0, opts.deck ?? 40);
  const p = s.players[1];
  p.hand = tiles(opts.hand);
  p.opened = opts.opened ?? false;
  p.openedThisTurn = false;
  s.melds = opts.melds ?? [];
  // rakipler bitmeye uzak (tehlike yok)
  for (const q of [0, 2, 3]) s.players[q].opened = false;
  return g;
}

let mid = 700;
const meld = (owner: number, spec: string, kind: 'seri' | 'kut'): Meld => ({ ...(kind === 'seri' ? asSeri(tiles(spec)) : asKut(tiles(spec)))!, id: mid++, owner });

describe('botlar (§26 B)', () => {
  it('B1: kuralı açmış bot da per tamamlayan taşı erken evrede ister', () => {
    const g = setup({ hand: 'r5 r6 b1 y9 k13 b11', opened: true, melds: [meld(1, 'k1 k2 k3', 'seri')] });
    expect(wantsClaim(g, 1, tiles('r7')[0])).toBe(true);
    // geç evrede (destede 12 ve altı) yalnız kuralı açtıran taş istenir
    const late = setup({ hand: 'r5 r6 b1 y9 k13 b11', opened: true, deck: 10, melds: [meld(1, 'k1 k2 k3', 'seri')] });
    expect(wantsClaim(late, 1, tiles('r7')[0])).toBe(false);
  });

  it('B1 eki: tek eşli 10+ taş erken evrede bazen istenir, geç evrede neredeyse hiç', () => {
    const count = (from: number, to: number) => {
      let n = 0;
      for (let d = from; d <= to; d++) if (wantsClaim(setup({ hand: 'b12 r1 y4 k7 b9 r3', deck: d }), 1, tiles('r12')[0])) n++;
      return n;
    };
    const early = count(31, 49); // 19 farklı durum (ortada en çok 49 taş var)
    expect(early).toBeGreaterThan(2);
    expect(early).toBeLessThan(16);
    expect(count(6, 12)).toBeLessThanOrEqual(1);
  });

  it('B5: "çifti bende" hakkı her zaman kullanılır (el 18 taş olsa da)', () => {
    const CIFT = CONTRACTS.findIndex((c) => c.mode === 'ciftEli');
    const g = setup({ hand: 'r5 r1 r2 r3 r4 r6 r7 r8 r9 r10 r11 r12 r13 b1 b2 b3 b4 b5', startRound: CIFT });
    g.state.claim = { tile: tiles('r5')[0], from: 0, queue: [1], pair: true };
    expect(wantsClaim(g, 1, tiles('r5')[0])).toBe(true);
  });

  it('B6: yalnız okeyle açılıyorsa okeyin kilitli kaldığı açılış (3\'lü küt) beklemeden yapılır', () => {
    const g = setup({ hand: 'r7 y7 J b1 k4 y11 r13 b9 k2 y5 r3 b12 k10 y1 r10' });
    g.state.current = 1;
    g.state.phase = 'action';
    const a = decideBotAction(g, 1);
    expect(a.type).toBe('lay');
  });

  it('B7: tehlikede okey, pere yaramıyorsa önce kilitli ya da başkasının perine işlenir', () => {
    // rakip 2 taşa indi (tehlike); bot açmış; okey kendi yeni perine değil, rakibin 3'lü kütüne (kilitli) gider
    const g = setup({ hand: 'J b1 y5 y11 r13', opened: true, melds: [meld(0, 'r9 y9 b9', 'kut'), meld(1, 'k5 k6 k7', 'seri')] });
    const s = g.state;
    s.players[0].opened = true;
    s.players[0].hand = s.players[0].hand.slice(0, 2);
    s.current = 1;
    s.phase = 'action';
    const a = decideBotAction(g, 1);
    expect(a).toMatchObject({ type: 'addToMeld', meldId: s.melds[0].id });
  });
});
