import { describe, expect, it } from 'vitest';
import { CONTRACTS, CUSTOM_BASE, CustomContract, FINISH_MULT, FULL_ORDER, FinishType, Game, GameMode, Meld, asKut, asSeri, viewFor } from '../src';
import { tiles } from './helpers';

const roundOf = (mode: string) => FULL_ORDER.findIndex((i) => CONTRACTS[i].mode === mode);
const NORMAL = 0;
const ELDEN = roundOf('eldenBitme');
const CIFT = roundOf('ciftEli');
/** Karma (çiftli) ve uzun serili özel el. */
const OZEL: CustomContract[] = [
  { reqs: [{ kind: 'cift', size: 2 }, { kind: 'kut', size: 3 }] },
  { reqs: [{ kind: 'seri', size: 6 }] },
];
type Finish = FinishType | null;
const FINISHES: Finish[] = [null, 'normal', 'okey', 'ciftOkey'];

function ok(r: ReturnType<Game['act']>) {
  if (!r.ok) throw new Error(r.error);
  return r;
}

/** Sıra `seat`'te, atma evresi, kuralı önceki sırada açmış. */
function turn(g: Game, seat: number, hand: string) {
  const s = g.state;
  Object.assign(s, { current: seat, phase: 'action', pendingDiscard: null, claim: null, sideTaken: null, turnJokers: 0 });
  Object.assign(s.players[seat], { hand: tiles(hand), opened: true, openedThisTurn: false });
  return s.players[seat].hand.slice();
}

/** Gerçek hamlelerle ceza: `taken` kez koltuk 1'in okeyi alınır, `islek` listesindeki koltuklar işlek atar. */
function penalize(g: Game, taken: number, islek: number[]) {
  g.state.melds = [
    { ...asKut(tiles('r7 y7 J J'))!, id: 901, owner: 1 },
    { ...asSeri(tiles('r1 r2 r3'))!, id: 902, owner: 2 },
  ] as Meld[];
  if (taken) {
    const h = turn(g, 0, 'k7 b7 y9 k2');
    for (let i = 0; i < taken; i++) ok(g.act(0, { type: 'swapJoker', tileId: h[i].id, meldId: 901 }));
  }
  for (const seat of islek) {
    const h = turn(g, seat, 'r4 y9 k5');
    expect(ok(g.act(seat, { type: 'discard', tileId: h[0].id })).events[0].type).toBe('islek');
  }
}

/** El biter. Eller: 0 (bitiren; berabere: 9) · 13 · 10 · 27 (okeyli). */
function finish(g: Game, ft: Finish) {
  const s = g.state;
  s.melds = [];
  const h = turn(g, 0, { none: 'k9 b9', normal: 'k9', okey: 'J', ciftOkey: 'J J' }[ft ?? 'none']);
  s.players[1].hand = tiles('r10 b3');
  s.players[2].hand = tiles('k13');
  s.players[3].hand = tiles('J y2');
  if (ft === 'ciftOkey') s.turnJokers = 2;
  if (!ft) s.deck = [];
  ok(g.act(0, ft === 'ciftOkey' ? { type: 'finishDoubleOkey' } : { type: 'discard', tileId: h[0].id }));
  return s.history[s.history.length - 1];
}

type Hand = { round?: number; ozel?: CustomContract; mode?: GameMode };
const game = ({ round = NORMAL, ozel, mode = 'solo' }: Hand) =>
  ozel ? new Game({ seed: 7, mode, customContracts: [ozel], customOrder: [CUSTOM_BASE] }) : new Game({ seed: 7, mode, startRound: round });

/** Aynı el cezasız ve cezalı oynanır; aradaki fark ham ceza kadar olmalı. */
function compare(hand: Hand, ft: Finish, taken: number, islek: number[]) {
  const a = finish(game(hand), ft);
  const g = game(hand);
  penalize(g, taken, islek);
  const b = finish(g, ft);
  const want = [0, 1, 2, 3].map((i) => (i === 1 ? taken * 50 : 0) + islek.filter((x) => x === i).length * 50);
  const paid = hand.mode === 'team' ? want.map((_, i) => want[i % 2] + want[(i % 2) + 2]) : want;
  expect(b.finishType).toBe(ft);
  expect(b.multiplier).toBe((ft ? FINISH_MULT[ft] : 1) * (hand.round === CIFT ? 2 : 1));
  expect(b.penalties).toEqual(a.penalties);
  expect(b.deltas.map((d, i) => d - a.deltas[i])).toEqual(paid);
  expect(g.state.players.map((p) => p.score)).toEqual(b.deltas);
  // döküm: üç tür ayrı, toplamı extras
  const p = b.extraParts!;
  expect(p.okeyTaken).toEqual([0, taken * 50, 0, 0]);
  expect(p.islek).toEqual([0, 1, 2, 3].map((i) => islek.filter((x) => x === i).length * 50));
  expect(p.okeyHeld).toEqual([0, 0, 0, hand.round === CIFT ? 0 : 50]);
  expect(b.extras).toEqual(p.islek.map((x, i) => x + p.okeyTaken[i] + p.okeyHeld[i]));
  return b;
}

describe('işlek ve okey çaldırma cezası hiçbir çarpana girmez', () => {
  it('okeyle ve çift okeyle bitiş (normal el ve Çift Eli); bitiren de kendi cezasını çarpansız öder', () => {
    expect(compare({}, 'okey', 1, [1, 0]).deltas).toEqual([-100 + 50, 26 + 100, 20, 54 + 50]);
    expect(compare({}, 'ciftOkey', 1, [1, 0]).deltas).toEqual([-200 + 50, 52 + 100, 40, 108 + 50]);
    expect(compare({ round: CIFT }, 'okey', 1, [1, 0]).deltas).toEqual([-200 + 50, 52 + 100, 40, 77 * 4]);
    expect(compare({ round: CIFT }, 'ciftOkey', 1, [1, 0]).deltas).toEqual([-400 + 50, 104 + 100, 80, 77 * 8]);
  });

  it('birikir: iki kez işlek; aynı oyuncuda iki okey çaldırma + iki işlek = 200', () => {
    expect(compare({}, 'normal', 0, [1, 1]).extras[1]).toBe(100);
    for (const round of [NORMAL, CIFT]) for (const ft of FINISHES) expect(compare({ round }, ft, 2, [1, 1]).extras[1]).toBe(200);
  });

  it('özel elde her bitiş', () => {
    for (const ozel of OZEL) for (const mode of ['solo', 'team'] as const) for (const ft of FINISHES) {
      expect(compare({ ozel, mode }, ft, 2, [1, 0, 3]).custom).toBe(true);
    }
  });

  it('Elden Bitme: okey alınmaz; işlek yazılmış olsa da her bitişte çarpılmaz', () => {
    const g = game({ round: ELDEN });
    g.state.melds = [{ ...asKut(tiles('r7 y7 J J'))!, id: 901, owner: 1 }];
    const h = turn(g, 0, 'k7 y9');
    expect(g.act(0, { type: 'swapJoker', tileId: h[0].id, meldId: 901 }).ok).toBe(false);
    // Bu elde yere per inmediği için işlek olağan oyunda oluşmaz; hesap yapay perle denenir.
    for (const mode of ['solo', 'team'] as const) for (const ft of FINISHES) compare({ round: ELDEN, mode }, ft, 0, [1, 0]);
  });

  it('takımlı: takımın iki oyuncusunun cezası çarpansız toplanır; kimse bitiremese de', () => {
    expect(compare({ mode: 'team' }, null, 1, [1, 3, 0]).deltas).toEqual([19 + 50, 40 + 150 + 50, 19 + 50, 40 + 150 + 50]);
    expect(compare({ mode: 'team', round: CIFT }, null, 1, [1, 3, 0]).deltas).toEqual([38 + 50, (13 + 77) * 2 + 150, 38 + 50, (13 + 77) * 2 + 150]);
    expect(compare({ mode: 'team' }, 'okey', 1, [2]).deltas).toEqual([-100 + 50, 80 + 50 + 50, -100 + 50, 80 + 50 + 50]);
  });

  it('15 hazır elin hepsi, tekli ve takımlı, her bitiş', () => {
    for (let round = 0; round < FULL_ORDER.length; round++) for (const mode of ['solo', 'team'] as const) for (const ft of FINISHES) {
      compare({ round, mode }, ft, round === ELDEN ? 0 : 2, [1, 1, 0]);
    }
  });
});

describe('ceza dökümü (extraParts): yalnız gösterim', () => {
  it('ek ceza yoksa alan yok; Çift Eli\'nde elde kalan okey dökümde değil held\'de', () => {
    const h = finish(game({ round: CIFT }), 'normal');
    expect(h).not.toHaveProperty('extraParts');
    expect(h.held).toEqual([0, 0, 0, 50]);
    const n = finish(game({}), 'normal');
    expect(n).not.toHaveProperty('held');
    expect(n.extraParts).toEqual({ islek: [0, 0, 0, 0], okeyTaken: [0, 0, 0, 0], okeyHeld: [0, 0, 0, 50] });
  });

  it('görünümde koltukla birlikte döner (süren el ve biten el)', () => {
    const g = game({});
    penalize(g, 1, [2]);
    expect(viewFor(g.state, 1).penaltyParts).toEqual({ islek: [0, 50, 0, 0], okeyTaken: [50, 0, 0, 0] });
    finish(g, 'normal');
    expect(viewFor(g.state, 1).history[0].extraParts).toEqual({ islek: [0, 50, 0, 0], okeyTaken: [50, 0, 0, 0], okeyHeld: [0, 0, 50, 0] });
  });

  it('sonraki elde sıfırdan başlar; biten elin dökümü değişmez', () => {
    const g = game({});
    penalize(g, 1, [2]);
    const first = finish(g, 'normal');
    const before = JSON.stringify(first);
    ok(g.act(0, { type: 'nextRound' }));
    expect(g.state.penaltyParts).toEqual({ islek: [0, 0, 0, 0], okeyTaken: [0, 0, 0, 0] });
    penalize(g, 0, [3]);
    expect(JSON.stringify(g.state.history[0])).toBe(before);
    expect(finish(g, 'normal').extraParts!.islek).toEqual([0, 0, 0, 50]);
  });

  it('eski kayıtta süren el: puan aynı, döküm yok; sonraki elde gelir', () => {
    const src = game({});
    penalize(src, 1, []);
    const old = JSON.parse(JSON.stringify(src.state));
    delete old.penaltyParts;
    const g = Game.restore(old);
    penalize(g, 0, [1]);
    const h = finish(g, 'okey');
    expect(h.extras).toEqual([0, 100, 0, 50]);
    expect(h.deltas).toEqual([-100, 126, 20, 104]);
    expect(h).not.toHaveProperty('extraParts');
    ok(g.act(0, { type: 'nextRound' }));
    penalize(g, 0, [1]);
    expect(finish(g, 'normal').extraParts!.islek).toEqual([0, 50, 0, 0]);
  });

  it('toplamı tutmayan döküm gösterilmez', () => {
    const g = game({});
    penalize(g, 0, [1]);
    g.state.extraPenalties[1] += 50;
    const h = finish(g, 'normal');
    expect(h.extras[1]).toBe(100);
    expect(h).not.toHaveProperty('extraParts');
  });
});
