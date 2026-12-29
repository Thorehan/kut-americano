import { Action, CIFT_OPEN_PAIRS, Game, layOffSpot } from './game';
import { AddPosition, MeldShape, addPosition, asAnyMeld, asCift, jokerSlots, jokerSwapIndex, withTile } from './melds';
import { canOpenContract, findContractOptions, findFullPartition, findGreedyMelds, findMeldPlans, findPairs, without } from './solver';
import { Tile, tilePenalty } from './tiles';
import { hasCift } from './contracts';

/**
 * Bot: sadece açık bilgiyle (kendi eli, masa, atılan taşlar, rakiplerin taş sayısı) oynar.
 * - Kuralı fırsat bulur bulmaz açar (zor kuralda kimse açamamışken öne geçmek için).
 * - Okeyi elde saklar; bu sıra bitebilecekse ya da bir rakip bitmeye yaklaştıysa
 *   (elde kalan okey +50 ceza) okeyi pere koyar.
 * - Tehlikede yüksek değerli taşlardan kurtulur.
 * Her botun temkin düzeyi biraz farklıdır (koltuğa göre), böylece hepsi aynı oynamaz.
 */

/**
 * İnsansı hatalar (düşük olasılık): bot bazen
 *  - işlek taşı korumayı unutup atar (ceza yer),
 *  - rakip bitmek üzereyken okeyi pere koyması gerekirken elde tutar (el biterse +50),
 *  - saklaması gereken okeyi gereksiz yere pere koyar (alınabilir yerde kalabilir).
 */
export const BOT_SLIP = { islek: 0.05, holdOkey: 0.08, carelessOkey: 0.06 };

/** Oynama tarzının kararlara etkisi. Tarz verilmezse koltuğa göre değişen eski değerler geçerlidir. */
export interface BotTarzi {
  /** Rakip bu kadar taşa inince okeyini döker. */
  caution: number;
  /** Yalnız okeyle açabilirken açma olasılığı. */
  initiative: number;
  /** Yan taş iştahı (eşik çarpanı: küçük = daha istekli). */
  appetite: number;
  /** El kötüyken ortadaki taş için isteme olasılığı. */
  fish: number;
  slip: typeof BOT_SLIP;
}

/** Tarz sayısı: dört eksen (risk · istek · dikkat · tempo), her biri iki düzey. Tempo kararı değil süreyi etkiler (kadro.ts). */
export const TARZ_SAYISI = 16;

/** Tarz numarasının (0–15) karar ayarları: bit 0 risk, bit 1 istek, bit 2 dikkat, bit 3 tempo. */
export function botTarzi(no: number): BotTarzi {
  const risk = !!(no & 1);
  const istek = !!(no & 2);
  const dikkat = !!(no & 4);
  return {
    caution: risk ? 3 : 5,
    initiative: risk ? 0.3 : 0.08,
    appetite: istek ? 0.85 : 1.2,
    fish: istek ? 0.35 : 0.12,
    slip: dikkat ? { islek: 0.02, holdOkey: 0.04, carelessOkey: 0.03 } : { islek: 0.07, holdOkey: 0.12, carelessOkey: 0.09 },
  };
}

/** Şu anda karar veren tarz (karar eşzamanlıdır: decideBotAction kurar, dönerken kaldırır). */
let tarz: BotTarzi | null = null;

/**
 * Hata zarı: oyun durumundan türetilir (aynı durum → aynı sonuç), böylece testler ve
 * tekrar oynatmalar tutarlı kalır; deste her sırada değiştiği için zar da değişir.
 */
export function slipRoll(game: Game, seat: number, salt: number): number {
  const s = game.state;
  let h = (s.seed ^ Math.imul(s.roundIndex + 1, 73856093) ^ Math.imul(s.deck.length + 1, 19349663) ^ Math.imul(seat + 1, 83492791) ^ Math.imul(salt, 2654435761)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const slips = () => tarz?.slip ?? BOT_SLIP;

/** Bu koltuğun "tehlike" eşiği: rakip bu kadar ya da daha az taşa inince okeyini döker. */
function caution(seat: number): number {
  return tarz ? tarz.caution : [4, 3, 5, 4][seat % 4];
}

/** Bir rakip bitmeye yakın mı? (kuralı açmış ve az taşı kalmış ya da deste bitiyor) */
export function inDanger(game: Game, seat: number): boolean {
  const s = game.state;
  if (s.deck.length <= 8) return true;
  // Kuralı açmış rakip bir sırada birkaç per dizip bitebilir: eşik taş sayısının biraz üstü.
  return s.players.some((q) => game.isOpponent(seat, q.seat) && q.opened && !q.openedThisTurn && q.hand.length <= caution(seat) + 3);
}

/**
 * Bu sıra per dizip işleyerek bitilebiliyor mu?
 * reserve > 0: o kadar okey kenara ayrılır (son taş olarak ortaya vurulacak → okeyle bitiş);
 * bu durumda geri kalan her şeyin yere inmesi gerekir.
 */
export function canFinishThisTurn(game: Game, seat: number, reserve = 0, handIn?: readonly Tile[]): boolean {
  const s = game.state;
  const p = s.players[seat];
  if (game.contract.mode !== 'normal' || !p.opened || p.openedThisTurn) return false;
  const full = handIn ?? p.hand;
  const allJokers = full.filter((t) => t.joker);
  if (allJokers.length < reserve) return false;
  const kept = allJokers.slice(0, reserve);
  const hand = without(full, kept);
  const jokers = allJokers.length - reserve;
  const melds = findGreedyMelds(hand, jokers);
  let pool = without(hand, melds.flat());
  const table: MeldShape[] = [...s.melds, ...melds.map((m) => asAnyMeld(m)).filter((m): m is MeldShape => !!m)];
  // işleme sınırları (§21, §31): bu sırada dizilen seri 5 taştan uzamaz; aynı uca bu sırada en çok 2 taş
  const fresh = table.map((_, i) => i >= s.melds.length || !!s.laidThisTurn?.includes(s.melds[i].id));
  const used = table.map((_, i) =>
    i < s.melds.length ? { start: game.addsAt(s.melds[i].id, 'start'), end: game.addsAt(s.melds[i].id, 'end') } : { start: 0, end: 0 },
  );
  let changed = true;
  while (changed && pool.length > 1) {
    changed = false;
    for (const t of [...pool].sort((a, b) => Number(a.joker) - Number(b.joker))) {
      let i = -1;
      let at: AddPosition | null = null;
      for (let k = 0; k < table.length && !at; k++) {
        at = layOffSpot(table[k], t, (e) => used[k][e], fresh[k]);
        if (at) i = k;
      }
      if (!at) continue;
      const next = withTile(table[i], t, at);
      if (!next) continue;
      table[i] = next;
      if (next.kind === 'seri') used[i][at]++;
      pool = pool.filter((x) => x !== t);
      changed = true;
      break;
    }
  }
  return reserve > 0 ? pool.length === 0 : pool.length <= 1;
}

/** Her çağrıda tek bir hamle döndürür. `tarzNo`: oynama tarzı (botTarzi); verilmezse koltuğun kendi değerleri. */
export function decideBotAction(game: Game, seat: number, tarzNo?: number): Action {
  if (tarzNo === undefined) return decide(game, seat);
  tarz = botTarzi(tarzNo);
  try {
    return decide(game, seat);
  } finally {
    tarz = null;
  }
}

function decide(game: Game, seat: number): Action {
  const a = decideRaw(game, seat);
  if (a.type !== 'lay') return a;
  const melds = keepOneTile(game.state.players[seat].hand, a.melds);
  return melds.length ? { type: 'lay', melds } : { type: 'discard', tileId: chooseDiscard(game, seat).id };
}

/**
 * Bitiş her zaman son taşı ortaya vurarak olur: perler elin tamamını kapsıyorsa bir taş elde kalır.
 * Önce 4+ taşlı bir perden bir taş (okey varsa okey: okeyle bitiş) çıkarılır; olmazsa son per elde kalır.
 */
export function keepOneTile(hand: readonly Tile[], melds: number[][]): number[][] {
  const used = melds.reduce((n, m) => n + m.length, 0);
  if (used < hand.length) return melds;
  const byId = new Map(hand.map((t) => [t.id, t]));
  const valid = (ids: number[]) => {
    const ts = ids.map((id) => byId.get(id)!);
    return !!(asAnyMeld(ts) || (ts.length === 2 && asCift(ts)));
  };
  let best: { mi: number; id: number; joker: boolean } | null = null;
  melds.forEach((m, mi) => {
    if (m.length < 4) return;
    for (const id of m) {
      if (!valid(m.filter((x) => x !== id))) continue;
      const joker = !!byId.get(id)?.joker;
      if (!best || (joker && !best.joker)) best = { mi, id, joker };
    }
  });
  if (best) {
    const b = best as { mi: number; id: number };
    return melds.map((m, i) => (i === b.mi ? m.filter((x) => x !== b.id) : m));
  }
  return melds.slice(0, -1);
}

function decideRaw(game: Game, seat: number): Action {
  const s = game.state;
  const p = s.players[seat];
  const c = game.contract;

  if (s.phase === 'claim') return { type: 'claim', want: wantsClaim(game, seat, s.claim!.tile) };
  if (s.phase === 'draw') {
    const pd = s.pendingDiscard;
    if (pd && wantsDiscard(game, seat, pd.tile)) return { type: 'takeDiscard' };
    return { type: 'drawDeck' };
  }
  if (s.phase !== 'action') return { type: 'nextRound' };
  // Elde sadece iki okey kaldıysa: ikisini birden ortaya vur (çift okey ×4)
  if (p.opened && p.hand.length === 2 && p.hand.every((t) => t.joker)) return { type: 'finishDoubleOkey' };

  const ids = (groups: Tile[][]) => groups.map((g) => g.map((t) => t.id));

  if (c.mode === 'ciftEli' && !p.opened) {
    // Çift Eli: tam 5 çiftle aç (gerçek çiftler önce, okeyle tamamlananlar sonra)
    const pairs = findPairs(p.hand).melds.sort((a, b) => Number(a.some((t) => t.joker)) - Number(b.some((t) => t.joker)));
    if (pairs.length >= CIFT_OPEN_PAIRS) return { type: 'lay', melds: ids(pairs.slice(0, CIFT_OPEN_PAIRS)) };
  } else if (c.mode === 'normal' || c.mode === 'ciftEli') {
    if (!p.opened) {
      // Açılışta yalnızca kural iner; fazlalıklar sonraki sırada. Okeysiz açabiliyorsa okeysiz açar;
      // yalnız okeyle açabiliyorsa okeyin kilitli kaldığı seçeneği yeğler ve uygun anı bekler (§26 B6).
      const opts = c.mode === 'normal' ? findContractOptions(p.hand, c.reqs) : [];
      if (opts.length) {
        const jk = (o: Tile[][]) => o.flat().filter((t) => t.joker).length;
        if (jk(opts[0]) === 0 || !BOT_TUNING.okeyOpen) return { type: 'lay', melds: ids(opts[0]) };
        const locked = opts.find((o) => jk(o) === jk(opts[0]) && jokersLocked(game, seat, o));
        const choice = locked ?? opts[0];
        if (shouldOpenWithOkey(game, seat, choice, !!locked)) return { type: 'lay', melds: ids(choice) };
      }
    } else if (!p.openedThisTurn) {
      // Çift Eli açıldıktan sonra: elde kalan gerçek çiftleri diz
      if (c.mode === 'ciftEli' || hasCift(c)) {
        const pairs = findPairs(p.hand.filter((t) => !t.joker)).melds;
        if (pairs.length) return { type: 'lay', melds: ids(pairs) };
      }
      // Okeyin yerine geçen taş elimdeyse: koy, okeyi al (rakibe +50).
      // (son taş okeyle değiştirilmez: ortaya vurulur)
      for (const t of p.hand.length > 1 ? p.hand : []) {
        const m = s.melds.find((m) => jokerSwapIndex(m, t) !== null);
        if (m) return { type: 'swapJoker', tileId: t.id, meldId: m.id };
      }
      // Okey planı:
      //  - okeyi son taş bırakıp okeyle bitebiliyorsa: bir okeyi sakla, gerisini kullan (rakiplere ×2)
      //  - normal bitebiliyorsa ya da bir rakip bitmeye yakınsa: okeyleri pere koy (elde kalan okey +50)
      //  - aksi halde okeyi elde sakla
      const allJokers = p.hand.filter((t) => t.joker);
      // Önce çift okey (iki okeyi sona sakla), sonra tek okey planı
      const reserve = allJokers.length >= 2 && canFinishThisTurn(game, seat, 2) ? 2 : allJokers.length >= 1 && canFinishThisTurn(game, seat, 1) ? 1 : 0;
      const okeyFinish = reserve > 0;
      const canFinish = !okeyFinish && canFinishThisTurn(game, seat);
      let useAll = !okeyFinish && (canFinish || inDanger(game, seat));
      if (allJokers.length) {
        // hata: tehlikede okeyi dökmesi gerekirken elde tutar (bitebilecekken değil)
        if (useAll && !canFinish && slipRoll(game, seat, 2) < slips().holdOkey) useAll = false;
        // hata: saklaması gerekirken okeyi gereksiz yere pere koyar
        else if (!useAll && !okeyFinish && slipRoll(game, seat, 3) < slips().carelessOkey) useAll = true;
      }
      const reservedSet = new Set(allJokers.slice(0, reserve));
      const usable = p.hand.filter((t) => !reservedSet.has(t) && (useAll || okeyFinish || !t.joker));
      const finishing = okeyFinish || canFinish;
      // bitiyorsa her şey iner; bitmiyorsa önce okeysiz perler ve işleme, okey en son ve en iyi yere (§26 B7)
      // okey bitiş dışında da pere yarıyorsa (daha çok ceza indiriyorsa) eskisi gibi perde kullanılır;
      // yaramıyorsa önce okeysiz perler/işleme, okey en iyi yere
      const nonJ = usable.filter((t) => !t.joker);
      const jUse = usable.length - nonJ.length;
      const helps =
        jUse > 0 && (findMeldPlans(usable, jUse, 1, 5000)?.[0]?.points ?? 0) > (findMeldPlans(nonJ, 0, 1, 5000)?.[0]?.points ?? 0);
      const layPool = finishing || helps || !BOT_TUNING.okeyPlace ? usable : nonJ;
      const extra = findGreedyMelds(layPool, layPool.filter((t) => t.joker).length);
      if (extra.length) return { type: 'lay', melds: ids(extra) };
      if (game.canAddToMelds(seat)) {
        const ordered = [...layPool].sort((a, b) => Number(a.joker) - Number(b.joker));
        // yalnız şimdi işlenebilen yerlere (§21, §31: aynı uca bu sırada en çok 2 taş)
        for (const t of ordered) {
          for (const m of s.melds) {
            const at = game.addSpot(m, t);
            if (at) return { type: 'addToMeld', tileId: t.id, meldId: m.id, at };
          }
        }
        const joker = usable.find((t) => t.joker);
        if (!finishing && joker) {
          const target = bestJokerSpot(game, seat, joker);
          if (target) return { type: 'addToMeld', tileId: joker.id, meldId: target.meldId, at: target.at };
        }
      }
      // işlenecek yer yoksa okeyle yeni per (eski davranış)
      if (!finishing && usable.some((t) => t.joker)) {
        const withJ = findGreedyMelds(usable, usable.filter((t) => t.joker).length);
        if (withJ.length) return { type: 'lay', melds: ids(withJ) };
      }
    }
  } else if (c.mode === 'eldenBitme') {
    // tek seferde: 1 taş dışında hepsi perlere (o taş ortaya vurulur; okey varsa okey: okeyle bitiş)
    const part = findFullPartition(p.hand, 1);
    if (part?.leftovers.length === 1) return { type: 'lay', melds: ids(part.melds) };
    if (part) {
      for (const t of [...p.hand].sort((a, b) => Number(b.joker) - Number(a.joker))) {
        const q = findFullPartition(without(p.hand, [t]), 0);
        if (q) return { type: 'lay', melds: ids(q.melds) };
      }
    }
  }

  return { type: 'discard', tileId: chooseDiscard(game, seat).id };
}

function meldCoverage(hand: Tile[]): number {
  return findGreedyMelds(hand, 0).reduce((n, m) => n + m.length, 0);
}

function hasDuplicate(hand: Tile[], t: Tile): boolean {
  return !t.joker && hand.some((o) => o !== t && !o.joker && o.color === t.color && o.value === t.value);
}

/** Taşın eldeki faydası: yüksek = tut, düşük = at. */
export function usefulness(game: Game, seat: number, hand: Tile[], t: Tile, inMeld: Set<number>, forgetIslek = false): number {
  if (t.joker) return 1000;
  // İşlek taş atmak +50 ceza: elde tut (hata zarında bazen unutur).
  if (!forgetIslek && game.isIslek(t)) return 500;
  const p = game.state.players[seat];
  const c = game.contract;
  if (c.mode === 'ciftEli') return (hasDuplicate(hand, t) ? 50 : 0) - tilePenalty(t) * 0.1;

  let kutW = 1;
  let seriW = 1;
  if (c.mode === 'normal' && !p.opened) {
    const k = c.reqs.some((r) => r.kind === 'kut');
    const sr = c.reqs.some((r) => r.kind === 'seri');
    if (k && !sr) [kutW, seriW] = [1.6, 0.6];
    else if (sr && !k) [kutW, seriW] = [0.6, 1.6];
  }
  let score = inMeld.has(t.id) ? 40 : 0;
  // çift isteyen özel el (§82): eşi elde olan taş değerlidir (açılışta istek, açtıktan sonra çift dizilir)
  if (hasCift(c) && hasDuplicate(hand, t)) score += p.opened ? 20 : 30;
  const kutColors = new Set<string>();
  for (const o of hand) {
    if (o === t || o.joker) continue;
    if (o.value === t.value && o.color !== t.color) {
      if (!kutColors.has(o.color!)) {
        kutColors.add(o.color!);
        score += 6 * kutW;
      }
    } else if (o.color === t.color) {
      const d = Math.abs(o.value - t.value);
      if (d === 1) score += 7 * seriW;
      else if (d === 2) score += 3 * seriW;
    }
  }
  if (p.opened && c.mode === 'normal' && game.state.melds.some((m) => addPosition(m, t))) score += 12;
  // Rakip bitmeye yakınsa yüksek değerli taşlardan önce kurtul.
  const weight = inDanger(game, seat) ? 1.2 : 0.15;
  return score - tilePenalty(t) * weight;
}

export function chooseDiscard(game: Game, seat: number): Tile {
  const hand = game.state.players[seat].hand;
  const inMeld = new Set(findGreedyMelds(hand, 0).flat().map((t) => t.id));
  // hata: bu sırada işlek taşı korumayı unutur (son taşta zaten ceza yok)
  const forget = hand.length > 1 && slipRoll(game, seat, 1) < slips().islek;
  // yandan alınan taş ve eşi bu tur, okey hiçbir zaman yana atılamaz (kural; Game.discardBlock)
  const legal = new Set(game.legalDiscards(seat).map((t) => t.id));
  let worst = hand.find((t) => legal.has(t.id)) ?? hand[0];
  let worstScore = Infinity;
  for (const t of hand) {
    if (!legal.has(t.id)) continue;
    const sc = usefulness(game, seat, hand, t, inMeld, forget);
    if (sc < worstScore) {
      worst = t;
      worstScore = sc;
    }
  }
  return worst;
}

/**
 * Süresi dolan İNSANIN zorunlu hamlesi (kullanıcı: "okeyse elde bulundurmaya devam etsin"): yalnız çek ve at.
 * Per açmaz, işlemez, okey almaz, yan taş almaz; okey yana atılmaz. Atılacak taş okey olmayan, mümkünse işlek
 * olmayan (ceza yemesin), aralarından eli en az bozan (botun atış değerlendirmesi, hata zarı yok).
 * Elde okeyden başka atılabilecek taş kalmadıysa en az zararlı yasal hamle: iki okey kaldıysa çift okeyle,
 * tek okey kaldıysa okeyle biter (bunlar oyuncunun lehine; okeyi yana atmanın tek yolu bu durumda da yok).
 */
export function timeoutAction(game: Game, seat: number): Action {
  const s = game.state;
  if (s.phase === 'draw') return s.deck.length ? { type: 'drawDeck' } : { type: 'takeDiscard' };
  const p = s.players[seat];
  const hand = p.hand;
  if (p.opened && hand.length === 2 && hand.every((t) => t.joker)) return { type: 'finishDoubleOkey' };
  const legal = game.legalDiscards(seat);
  const plain = legal.filter((t) => !t.joker);
  if (!plain.length) return { type: 'discard', tileId: (legal[0] ?? hand[0]).id };
  const inMeld = new Set(findGreedyMelds(hand, 0).flat().map((t) => t.id));
  let best = plain[0];
  let bestScore = Infinity;
  for (const t of plain) {
    const sc = usefulness(game, seat, hand, t, inMeld);
    if (sc < bestScore) [best, bestScore] = [t, sc];
  }
  return { type: 'discard', tileId: best.id };
}

function improvesContract(game: Game, seat: number, tile: Tile): boolean {
  const p = game.state.players[seat];
  const c = game.contract;
  if (c.mode !== 'normal' || p.opened) return false;
  return !canOpenContract(p.hand, c.reqs) && canOpenContract([...p.hand, tile], c.reqs);
}

// ---------------------------------------------------------------- el değeri ve istek (§26 B1–B5)

/** Ayar düğmeleri (simülasyonla ayarlanır; sim/botSim.ts). */
export const BOT_TUNING = { claims: true, takes: false, takeMode: 'both' as 'new' | 'both', okeyOpen: true, okeyPlace: true, takeEarly: 1.0, claimEarly: 1.4, fish: true, highClaim: 1 };

type Stage = 'early' | 'mid' | 'late';

/** Oyunun evresi: erken (destede 30'dan çok), orta (13–30), geç (12 ve altı ya da rakip bitmeye yakın). */
export function stage(game: Game, seat: number): Stage {
  const n = game.state.deck.length;
  if (n <= 12 || inDanger(game, seat)) return 'late';
  return n > 30 ? 'early' : 'mid';
}

/** Koltuğa göre iştah (eşik çarpanı: küçük = daha istekli). */
const APPETITE = [1, 0.85, 1.15, 0.95];
/** El çok kötüyken ortadaki taş için isteme olasılığı (koltuğa göre, §26 B4). */
const FISH_RATE = [0.15, 0.25, 0.35, 0.2];
const appetite = (seat: number) => tarz?.appetite ?? APPETITE[seat % 4];
const fishRate = (seat: number) => tarz?.fish ?? FISH_RATE[seat % 4];
/** 10 ve üstü taşı (yarım per kuruyorsa) isteme ihtimali, evreye göre (koltuk iştahıyla bölünür). */
const HIGH_TILE_CLAIM: Record<Stage, number> = { early: 0.35, mid: 0.12, late: 0.02 };

/** Taş 10 ve üstü mü ve eldeki tek bir taşla yarım per kuruyor mu (aynı sayı farklı renk ya da aynı renk 1–2 aralık)? */
function highHalfMeld(hand: readonly Tile[], tile: Tile): boolean {
  if (tile.joker || tile.value < 10) return false;
  return hand.some((o) => !o.joker && ((o.value === tile.value && o.color !== tile.color) || (o.color === tile.color && o.value !== tile.value && Math.abs(o.value - tile.value) <= 2)));
}

/** Yalnız okeyle açabilen botun "inisiyatif" alma olasılığı (§26 B6). */
const INITIATIVE = [0.1, 0.25, 0.15, 0.2];

/** Açıkta görünen kopyalar (yerdeki perler, atılanlar, kendi eli): renk+sayı → adet. */
function visibleCounts(game: Game, seat: number, extra: readonly Tile[] = []): Map<string, number> {
  const s = game.state;
  const m = new Map<string, number>();
  const add = (t: Tile) => !t.joker && m.set(`${t.color}${t.value}`, (m.get(`${t.color}${t.value}`) ?? 0) + 1);
  s.melds.forEach((x) => x.tiles.forEach(add));
  s.players.forEach((q) => q.discards.forEach(add));
  s.players[seat].hand.forEach(add);
  extra.forEach(add);
  return m;
}

function unseen(vis: Map<string, number>, color: string, value: number): number {
  if (value < 1 || value > 13) return 0;
  return Math.max(0, 2 - (vis.get(`${color}${value}`) ?? 0));
}

const OTHER_COLORS = (c: string) => (['red', 'yellow', 'blue', 'black'] as const).filter((x) => x !== c);

/**
 * El değeri (§26 B2): tam perlerdeki taşlar (açmışsa yerdeki pere işlenebilenler de) + yarım perler
 * (onları tamamlayacak, hâlâ görünmeyen kopya sayısıyla ağırlıklı) − elde kalacak ceza.
 */
export function handValue(game: Game, seat: number, hand: readonly Tile[]): { value: number; full: number } {
  const s = game.state;
  const p = s.players[seat];
  const plan = findMeldPlans(hand, 0, 1, 5000)?.[0];
  const meldTiles = plan ? plan.melds.flat() : findGreedyMelds(hand, 0).flat();
  let full = meldTiles.length;
  let rest = without(hand, meldTiles).filter((t) => !t.joker);
  if (p.opened && game.contract.mode === 'normal') {
    const addable = rest.filter((t) => s.melds.some((m) => addPosition(m, t)));
    full += addable.length;
    rest = without(rest, addable);
  }
  const vis = visibleCounts(game, seat, hand.filter((t) => !p.hand.includes(t)));
  let halves = 0;
  for (let i = 0; i < rest.length; i++)
    for (let j = i + 1; j < rest.length; j++) {
      const a = rest[i];
      const b = rest[j];
      if (a.color === b.color && a.value !== b.value) {
        const lo = Math.min(a.value, b.value);
        const d = Math.abs(a.value - b.value);
        if (d === 1) halves += Math.min(1, (unseen(vis, a.color!, lo - 1) + unseen(vis, a.color!, lo + 2)) / 2);
        else if (d === 2) halves += unseen(vis, a.color!, lo + 1) / 2;
      } else if (a.value === b.value && a.color !== b.color) {
        const others = OTHER_COLORS(a.color!).filter((c) => c !== b.color);
        halves += Math.min(1, others.reduce((n, c) => n + unseen(vis, c, a.value), 0) / 2);
      }
    }
  const pen = rest.reduce((n, t) => n + tilePenalty(t), 0);
  const jokers = hand.filter((t) => t.joker).length;
  return { value: 3 * full + 3 * jokers + 1.5 * halves - 0.08 * pen, full };
}

/** Sıradaki oyuncu olarak yan taşı (cezasız) almalı mı? Almazsa ortadan çeker. */
export function wantsDiscard(game: Game, seat: number, tile: Tile): boolean {
  if (!BOT_TUNING.takes) return wantsDiscardOld(game, seat, tile);
  if (BOT_TUNING.takeMode === 'both' && wantsDiscardOld(game, seat, tile)) return true;
  const p = game.state.players[seat];
  const c = game.contract;
  if (tile.joker) return true;
  if (c.mode === 'ciftEli') return hasDuplicate([...p.hand, tile], tile);
  if (improvesContract(game, seat, tile)) return true;
  if (p.opened && game.isIslek(tile)) return true;
  const after = [...p.hand, tile];
  const st = stage(game, seat);
  if (st === 'late') return canFinishThisTurn(game, seat, 0, after);
  const before = handValue(game, seat, p.hand);
  const next = handValue(game, seat, after);
  // orta evre: yalnız per tamamlayan; erken: yarım per kuran da (sırası gelen için maliyet yok)
  if (st === 'mid') return next.full > before.full;
  return next.value - before.value >= BOT_TUNING.takeEarly * appetite(seat);
}

/** Sırası olmadan yan taşı istemeli mi? (isteyen yan taş + ortadan 1 taş alır: el büyür) */
export function wantsClaim(game: Game, seat: number, tile: Tile): boolean {
  if (!BOT_TUNING.claims) return wantsClaimOld(game, seat, tile);
  const s = game.state;
  const p = s.players[seat];
  const c = game.contract;
  // "çifti bende" hakkı her zaman kullanılır (§26 B5)
  if (s.claim?.pair) return true;
  if (p.hand.length >= 18) return false;
  if (tile.joker) return true;
  const st = stage(game, seat);
  const roll = () => slipRoll(game, seat, 7);
  if (c.mode === 'ciftEli') {
    if (hasDuplicate([...p.hand, tile], tile)) return p.hand.length <= 17;
    // açmadan önce 5 çifte uzak: erken evrede ortadan taş için iste (tek taş çokken çift yapma ihtimali yüksek)
    const pairs = findPairs(p.hand.filter((t) => !t.joker)).melds.length;
    return !p.opened && pairs <= 2 && st === 'early' && roll() < fishRate(seat);
  }
  if (improvesContract(game, seat, tile)) return true;
  // yüksek (10+) taş tek eşiyle yarım per kuruyorsa evreye bağlı küçük bir ihtimalle istenir (§26 B1 eki)
  if (c.mode === 'normal' && highHalfMeld(p.hand, tile) && slipRoll(game, seat, 13) < (HIGH_TILE_CLAIM[st] * BOT_TUNING.highClaim) / appetite(seat)) return true;
  if (st === 'late') return false; // geç evrede yalnız kuralı açtıran (yukarıda)
  if (c.mode === 'eldenBitme') {
    return st === 'early' && handValue(game, seat, [...p.hand, tile]).full > handValue(game, seat, p.hand).full;
  }
  const before = handValue(game, seat, p.hand);
  const next = handValue(game, seat, [...p.hand, tile]);
  if (st === 'mid') return next.full >= before.full + 3 && tilePenalty(tile) < 10;
  if (next.value - before.value >= BOT_TUNING.claimEarly * appetite(seat)) return true;
  // el çok kötüyse ortadaki taş için de iste (yan taş ucuzsa)
  return BOT_TUNING.fish && !p.opened && before.full <= 3 && tilePenalty(tile) < 8 && roll() < fishRate(seat);
}

// ---------------------------------------------------------------- okey (§26 B6–B7)

/** Bu perlerdeki okeylerin hepsi kilitli mi (yerini tuttuğu taş belirsiz ya da iki kopyası da açıkta)? */
function jokersLocked(game: Game, seat: number, melds: Tile[][]): boolean {
  const vis = visibleCounts(game, seat);
  for (const m of melds) {
    if (!m.some((t) => t.joker)) continue;
    const shape = asAnyMeld(m) ?? asCift(m);
    if (!shape) return false;
    for (const sl of jokerSlots(shape)) if (sl.colors.some((c) => unseen(vis, c, sl.value) > 0)) return false;
  }
  return true;
}

/** Yalnız okeyle açabilen bot şimdi açmalı mı? */
function shouldOpenWithOkey(game: Game, seat: number, melds: Tile[][], locked: boolean): boolean {
  const s = game.state;
  const p = s.players[seat];
  if (locked) return true; // okey alınamaz: risk yok
  if (inDanger(game, seat) || s.deck.length <= 20) return true;
  const pen = p.hand.reduce((n, t) => n + tilePenalty(t), 0);
  if (p.discards.length >= 4 && pen >= 60) return true; // 4+ sıradır açamıyor ve eli ağır
  // açınca bu ya da sonraki sıra bitebilecek (inisiyatif)
  const rest = without(p.hand, melds.flat());
  const plan = findMeldPlans(rest, rest.filter((t) => t.joker).length, 1, 4000)?.[0];
  if (plan && plan.leftovers.length <= 2) return true;
  return slipRoll(game, seat, 11) < (tarz?.initiative ?? INITIATIVE[seat % 4]);
}

/**
 * Okeyi işlemek için en iyi yer (§26 B7): 1 kilitli yer · 2 başkasının peri (alınırsa kimseye ceza yok)
 * · 3 kendi peri (alınırsa +50). Yer yoksa null.
 */
function bestJokerSpot(game: Game, seat: number, joker: Tile): { meldId: number; at: AddPosition } | null {
  const vis = visibleCounts(game, seat);
  let best: { id: number; at: AddPosition; score: number } | null = null;
  for (const m of game.state.melds) {
    const at = game.addSpot(m, joker);
    if (!at) continue;
    const next = withTile(m, joker, at);
    if (!next) continue;
    const idx = next.tiles.findIndex((t) => t.id === joker.id);
    const slot = jokerSlots(next).find((sl) => sl.index === idx);
    const locked = !slot || slot.colors.every((c) => unseen(vis, c, slot.value) === 0);
    const score = locked ? 3 : m.owner !== seat ? 2 : 1;
    if (!best || score > best.score) best = { id: m.id, at, score };
  }
  return best ? { meldId: best.id, at: best.at } : null;
}

// eski kararlar (karşılaştırma ve ayar için)
function wantsDiscardOld(game: Game, seat: number, tile: Tile): boolean {
  const p = game.state.players[seat];
  const c = game.contract;
  if (tile.joker) return true;
  if (c.mode === 'ciftEli') return hasDuplicate([...p.hand, tile], tile);
  if (improvesContract(game, seat, tile)) return true;
  if (p.opened && game.isIslek(tile)) return true;
  const after = [...p.hand, tile];
  if (meldCoverage(after) > meldCoverage(p.hand)) return true;
  if (p.opened && c.mode === 'normal' && game.state.melds.some((m) => addPosition(m, tile))) return true;
  const inMeld = new Set(findGreedyMelds(after, 0).flat().map((t) => t.id));
  return usefulness(game, seat, after, tile, inMeld) >= 11;
}

function wantsClaimOld(game: Game, seat: number, tile: Tile): boolean {
  const p = game.state.players[seat];
  const c = game.contract;
  if (p.hand.length >= 18) return false;
  if (tile.joker) return true;
  if (c.mode === 'ciftEli') return hasDuplicate([...p.hand, tile], tile) && p.hand.length <= 15;
  if (improvesContract(game, seat, tile)) return true;
  if (p.opened) return false;
  return meldCoverage([...p.hand, tile]) >= meldCoverage(p.hand) + 3;
}
