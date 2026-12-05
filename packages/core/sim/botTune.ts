/**
 * Bot ayarı: BOT_TUNING düğmelerini tek tek açıp karışık masada (2 yeni + 2 eski, koltuklar
 * değişerek) yeni botun eskiden farkını ölçer. Negatif fark = yeni bot daha iyi (daha az ceza).
 * Çalıştır: npx tsx packages/core/sim/botTune.ts
 */
import { Action, Game } from '../src/game';
import { BOT_TUNING, decideBotAction } from '../src/bot';
import { decideBotAction as decideV1 } from './botV1';

type Decide = (g: Game, seat: number) => Action;

function mixed(seeds: number[]): { neu: number; old: number; hands: number } {
  const acc = { yeni: { sum: 0, n: 0 }, eski: { sum: 0, n: 0 } };
  const configs: [Decide[], string[]][] = [
    [[decideBotAction, decideV1, decideBotAction, decideV1], ['yeni', 'eski', 'yeni', 'eski']],
    [[decideV1, decideBotAction, decideV1, decideBotAction], ['eski', 'yeni', 'eski', 'yeni']],
  ];
  let hands = 0;
  for (const [bots, labels] of configs)
    for (const seed of seeds) {
      const g = new Game({ seed, mode: 'solo', length: 'full', bots: [true, true, true, true] });
      const s = g.state;
      let steps = 0;
      while (s.phase !== 'gameOver') {
        if (++steps > 40000) throw new Error('sonsuz döngü');
        if (s.phase === 'roundOver') {
          const h = s.history[s.history.length - 1];
          hands++;
          h.deltas.forEach((d, i) => {
            const k = labels[i] as 'yeni' | 'eski';
            acc[k].sum += d;
            acc[k].n++;
          });
          g.act(0, { type: 'nextRound' });
          continue;
        }
        const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
        const r = g.act(seat, bots[seat](g, seat));
        if (!r.ok) throw new Error(r.error);
      }
      const h = s.history[s.history.length - 1];
      hands++;
      h.deltas.forEach((d, i) => {
        const k = labels[i] as 'yeni' | 'eski';
        acc[k].sum += d;
        acc[k].n++;
      });
    }
  return { neu: acc.yeni.sum / acc.yeni.n, old: acc.eski.sum / acc.eski.n, hands };
}

const SEEDS = Array.from({ length: Number(process.env.GAMES ?? 16) }, (_, i) => Number(process.env.SEED_BASE ?? 7000) + i * 61);
const base = { ...BOT_TUNING };
const variants: [string, Partial<typeof BOT_TUNING>][] = JSON.parse(
  process.env.VARIANTS ??
    JSON.stringify([
      ['hepsi kapalı (eski ile aynı olmalı)', { claims: false, okeyOpen: false, okeyPlace: false }],
      ['yalnız istek', { claims: true, okeyOpen: false, okeyPlace: false }],
      ['yalnız okeyle açma temkini', { claims: false, okeyOpen: true, okeyPlace: false }],
      ['yalnız okey yerleşimi', { claims: false, okeyOpen: false, okeyPlace: true }],
      ['hepsi açık', {}],
    ]),
);
for (const [name, v] of variants) {
  Object.assign(BOT_TUNING, base, v);
  const r = mixed(SEEDS);
  console.log(`${name.padEnd(36)} yeni ${r.neu.toFixed(2)} · eski ${r.old.toFixed(2)} · fark ${(r.neu - r.old).toFixed(2)} (${r.hands} el)`);
}
