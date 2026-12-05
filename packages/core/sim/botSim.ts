/**
 * Bot ölçümü (İstişare §26 B8). Çalıştır: npx tsx packages/core/sim/botSim.ts
 *
 * 1) Dört aynı bot: el başına istek, ortalama açma sırası, okeyle açma oranı, okeyi alınma cezası,
 *    bitiş oranı, ortalama el puanı.
 * 2) Karışık masa (2 yeni + 2 eski, koltuklar yer değiştirerek): botların el başına ortalama puanı.
 */
import { Action, Game } from '../src/game';
import { decideBotAction } from '../src/bot';
import { decideBotAction as decideV1 } from './botV1';

type Decide = (g: Game, seat: number) => Action;

interface Stats {
  hands: number;
  finishes: number;
  claims: number;
  takes: number;
  opens: number;
  openTurnSum: number;
  okeyOpens: number;
  okeyTakenPenalty: number;
  /** koltuk türüne göre el puanı toplamı ve el sayısı */
  score: Record<string, { sum: number; n: number }>;
}

function run(bots: Decide[], labels: string[], seeds: number[], stats: Stats) {
  for (const seed of seeds) {
    const g = new Game({ seed, mode: 'solo', length: 'full', bots: [true, true, true, true] });
    const s = g.state;
    let turns = [0, 0, 0, 0];
    let openedAt: (number | null)[] = [null, null, null, null];
    let steps = 0;
    while (s.phase !== 'gameOver') {
      if (++steps > 40000) throw new Error('sonsuz döngü');
      if (s.phase === 'roundOver') {
        g.act(0, { type: 'nextRound' });
        turns = [0, 0, 0, 0];
        openedAt = [null, null, null, null];
        continue;
      }
      const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
      const penBefore = s.extraPenalties.reduce((a, b) => a + b, 0);
      const meldsBefore = s.melds.length;
      const a = bots[seat](g, seat);
      const r = g.act(seat, a);
      if (!r.ok) throw new Error(`${labels[seat]} geçersiz hamle: ${r.error} (${JSON.stringify(a)})`);
      for (const e of r.events) {
        if (e.type === 'drawDeck' || e.type === 'takeDiscard') turns[e.seat]++;
        if (e.type === 'takeDiscard') stats.takes++;
        if (e.type === 'claim') stats.claims++;
        if (e.type === 'open' && openedAt[e.seat] === null) {
          openedAt[e.seat] = turns[e.seat];
          stats.opens++;
          stats.openTurnSum += turns[e.seat];
          if (s.melds.slice(meldsBefore).some((m) => m.owner === e.seat && m.tiles.some((t) => t.joker))) stats.okeyOpens++;
        }
        if (e.type === 'swapJoker') stats.okeyTakenPenalty += s.extraPenalties.reduce((x, y) => x + y, 0) - penBefore;
        if (e.type === 'roundEnd') {
          const h = s.history[s.history.length - 1];
          stats.hands++;
          if (h.winner !== null) stats.finishes++;
          h.deltas.forEach((d, i) => {
            const k = labels[i];
            (stats.score[k] ??= { sum: 0, n: 0 }).sum += d;
            stats.score[k].n++;
          });
        }
      }
    }
  }
}

function empty(): Stats {
  return { hands: 0, finishes: 0, claims: 0, takes: 0, opens: 0, openTurnSum: 0, okeyOpens: 0, okeyTakenPenalty: 0, score: {} };
}

function report(title: string, st: Stats) {
  const f = (n: number, d = 2) => n.toFixed(d);
  console.log(`\n=== ${title} (${st.hands} el) ===`);
  console.log(`el başına istek: ${f(st.claims / st.hands)} · yan taş alma: ${f(st.takes / st.hands)}`);
  console.log(`ortalama açma sırası: ${f(st.openTurnSum / Math.max(1, st.opens))} · okeyle açma oranı: %${f((100 * st.okeyOpens) / Math.max(1, st.opens), 1)}`);
  console.log(`okeyi alınma cezası (el başına): ${f(st.okeyTakenPenalty / st.hands)} · bitiş oranı: %${f((100 * st.finishes) / st.hands, 1)}`);
  for (const [k, v] of Object.entries(st.score)) console.log(`ortalama el puanı [${k}]: ${f(v.sum / v.n)}`);
}

const SEEDS = Array.from({ length: 14 }, (_, i) => 1000 + i * 37); // 14 oyun × 15 el ≈ 210 el
const MIX_SEEDS = Array.from({ length: 10 }, (_, i) => 5000 + i * 53);

const t0 = Date.now();
const old = empty();
run([decideV1, decideV1, decideV1, decideV1], ['eski', 'eski', 'eski', 'eski'], SEEDS, old);
report('Eski bot (4 eski)', old);
const neu = empty();
run([decideBotAction, decideBotAction, decideBotAction, decideBotAction], ['yeni', 'yeni', 'yeni', 'yeni'], SEEDS, neu);
report('Yeni bot (4 yeni)', neu);
const mix = empty();
run([decideBotAction, decideV1, decideBotAction, decideV1], ['yeni', 'eski', 'yeni', 'eski'], MIX_SEEDS, mix);
run([decideV1, decideBotAction, decideV1, decideBotAction], ['eski', 'yeni', 'eski', 'yeni'], MIX_SEEDS, mix);
report('Karışık masa (2 yeni + 2 eski, koltuklar değişerek)', mix);
console.log(`\nsüre: ${((Date.now() - t0) / 1000).toFixed(1)} sn`);
