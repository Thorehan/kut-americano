import { type ClaimState, type GameEvent, type GameState, type PendingDiscard, type PlayerState, type RoundResult, SEATS } from './game';
import type { Meld } from './melds';
import type { Tile } from './tiles';

/**
 * Online oyunda bir oyuncuya gönderilecek görünüm:
 * - Koltuklar döndürülür: alıcı her zaman koltuk 0'dır (istemci kodu aynı kalır).
 * - Başkalarının eli ve destedeki taşlar gizlenir (sadece sayıları gider).
 *   Taş kimlikleri (id) renk/sayıya bağlı olduğu için gerçek id'ler de gönderilmez.
 * - El bitince (roundOver/gameOver) herkesin eli açılır (sonuç ekranı için).
 * - Yalnız aşağıdaki listelerde 1 olan alanlar olduğu gibi gider. 0: değerini görünüm kendisi kurar.
 *   Duruma yeni alan eklenince listeye yazılmadan derlenmez (test/gorunum.test.ts de düşer).
 */

type Alanlar<T> = { readonly [K in keyof Required<T>]: 0 | 1 };

const DURUM: Alanlar<GameState> = {
  mode: 1,
  jokerCount: 1,
  ruleOrder: 1,
  length: 1,
  customContracts: 1,
  firstRound: 1,
  lastRound: 1,
  roundIndex: 1,
  phase: 1,
  extraTile: 1,
  sideTaken: 1,
  laidThisTurn: 1,
  addsThisTurn: 1,
  finishTiles: 1,
  masa: 1,
  seed: 0,
  contractOrder: 0,
  players: 0,
  deck: 0,
  melds: 0,
  starter: 0,
  current: 0,
  pendingDiscard: 0,
  claim: 0,
  turnJokers: 0,
  extraPenalties: 0,
  penaltyParts: 0,
  history: 0,
  log: 0,
};
const OYUNCU: Alanlar<PlayerState> = {
  name: 1,
  isBot: 1,
  avatar: 1,
  color: 1,
  card: 1,
  owner: 1,
  ciftOkey: 1,
  ciftOkeyMor: 1,
  seri: 1,
  enSeri: 1,
  opened: 1,
  openedThisTurn: 1,
  score: 1,
  seat: 0,
  hand: 0,
  discards: 0,
};
const PER: Alanlar<Meld> = { id: 1, kind: 1, color: 1, value: 1, foreignJokers: 1, tiles: 0, owner: 0 };
const YAN_TAS: Alanlar<PendingDiscard> = { tile: 1, from: 0, declined: 0 };
const ISTEK: Alanlar<ClaimState> = { tile: 1, pair: 1, from: 0, queue: 0 };
const SONUC: Alanlar<RoundResult> = {
  roundIndex: 1,
  contractName: 1,
  finishType: 1,
  multiplier: 1,
  ciftEli: 1,
  custom: 1,
  winner: 0,
  penalties: 0,
  held: 0,
  extras: 0,
  extraParts: 0,
  deltas: 0,
};
const OLAY: Alanlar<GameEvent> = { type: 1, text: 1, tile: 1, pair: 1, seat: 0, target: 0 };

/** Listede 1 olan alanlar; kaynakta olmayan alan eklenmez. 0 olanları çağıran yazar. */
function sec<T extends object>(o: T, alanlar: Alanlar<T>): T {
  const out: Partial<T> = {};
  for (const k of Object.keys(alanlar) as (keyof T)[]) if (alanlar[k] && k in o) out[k] = o[k];
  return out as T;
}

const hidden = (n: number, salt: number): Tile[] =>
  Array.from({ length: n }, (_, i) => ({ id: -(salt * 1000 + i + 1), color: null, value: 0, joker: false }));

/** Gerçek koltuktan görünüm koltuğuna. */
export function toView(actual: number, me: number): number {
  return actual < 0 ? actual : (actual - me + SEATS) % SEATS;
}

function rotate<T>(arr: readonly T[], me: number): T[] {
  return arr.map((_, v) => arr[(v + me) % SEATS]);
}

function rotateResult(r: RoundResult, me: number): RoundResult {
  return {
    ...sec(r, SONUC),
    winner: r.winner === null ? null : toView(r.winner, me),
    penalties: rotate(r.penalties, me),
    ...(r.held ? { held: rotate(r.held, me) } : {}),
    extras: rotate(r.extras ?? [0, 0, 0, 0], me),
    ...(r.extraParts
      ? { extraParts: { islek: rotate(r.extraParts.islek, me), okeyTaken: rotate(r.extraParts.okeyTaken, me), okeyHeld: rotate(r.extraParts.okeyHeld, me) } }
      : {}),
    deltas: rotate(r.deltas, me),
  };
}

export function rotateEvents(events: readonly GameEvent[], me: number): GameEvent[] {
  return events.map((e) => ({ ...sec(e, OLAY), seat: toView(e.seat, me), target: e.target === undefined ? undefined : toView(e.target, me) }));
}

/** @param revealAll Yapımcının izlemesi: herkesin eli açık. */
export function viewFor(state: GameState, me: number, revealAll = false): GameState {
  const reveal = revealAll || state.phase === 'roundOver' || state.phase === 'gameOver';
  const players: PlayerState[] = rotate(state.players, me).map((p, v) => ({
    ...sec(p, OYUNCU),
    seat: v,
    hand: v === 0 || reveal ? p.hand.slice() : hidden(p.hand.length, v),
    discards: p.discards.slice(),
  }));
  return {
    ...sec(state, DURUM),
    seed: 0,
    players,
    deck: hidden(state.deck.length, 9),
    melds: state.melds.map((m) => ({ ...sec(m, PER), owner: toView(m.owner, me), tiles: m.tiles.slice() })),
    starter: toView(state.starter, me),
    current: toView(state.current, me),
    pendingDiscard: state.pendingDiscard ? { ...sec(state.pendingDiscard, YAN_TAS), from: toView(state.pendingDiscard.from, me), declined: state.pendingDiscard.declined === undefined ? undefined : toView(state.pendingDiscard.declined, me) } : null,
    claim: state.claim
      ? { ...sec(state.claim, ISTEK), from: toView(state.claim.from, me), queue: state.claim.queue.map((q) => toView(q, me)) }
      : null,
    turnJokers: reveal || (state.phase === 'action' && state.current === me) ? state.turnJokers : 0,
    extraPenalties: rotate(state.extraPenalties, me),
    ...(state.penaltyParts ? { penaltyParts: { islek: rotate(state.penaltyParts.islek, me), okeyTaken: rotate(state.penaltyParts.okeyTaken, me) } } : {}),
    history: state.history.map((r) => rotateResult(r, me)),
    contractOrder: state.contractOrder.slice(),
    log: [],
  };
}

/**
 * Çiftli elde (Çift Eli ve çift isteyen özel el) yan taş sorusunun kime gittiğini gizler. `view`, `viewFor`un sonucudur.
 * Kural ve süreler değişmez; yalnız görünüm.
 *
 * - Sorulan: soruyu olduğu gibi görür, kendinden sonra kime sorulacağını görmez.
 * - "Çifti bende" sorusunda sıradaki: adsız bir bekleme (sorulan yok, çift sorusu olduğu yazmaz).
 * - Öbürleri: soru yokmuş gibi, sıradaki oyuncu yan taşa karar veriyor.
 * - Sıradaki almayınca sorulan isteklerde herkes adsız beklemeyi görür. Önce sorulup almayan kimseye bildirilmez.
 */
export function adsizSoru(view: GameState): GameState {
  const { claim: c, pendingDiscard: pd } = view;
  if (pd) return { ...view, pendingDiscard: { tile: pd.tile, from: pd.from } };
  if (!c) return view;
  if (c.queue[0] === 0) return { ...view, claim: { ...c, queue: [0] } };
  if (c.pair && view.current !== 0) return { ...view, phase: 'draw', claim: null, pendingDiscard: { tile: c.tile, from: c.from } };
  return { ...view, claim: { tile: c.tile, from: c.from, queue: [] } };
}
