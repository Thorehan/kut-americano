import { describe, expect, it } from 'vitest';
import { CONTRACTS, Game, decideBotAction } from '../src';
import type { Action, Tile } from '../src';

/**
 * §69 ıstaka taşması: bir elde bir oyuncunun eli en çok kaç taşa çıkar? (benzetim, kural motorunun kendisiyle)
 *
 * Eli büyüten yollar (net, atma sonrası):
 * - yan taş isteği (sıra dışı, "istiyorum"): +2 (atılan taş + ortadan 1), oyuncu atmaz;
 * - Çift Eli "çifti bende": +2;
 * - işlek atma: taş geri gelir + ortadan 1 → +1 (önce yan taşı aldıysa o turda +2);
 * - normal tur (çek/al + at) ve okey alma: 0.
 * İstekler destede 5 taş kalınca kapanır (CLAIM_CLOSED_AT); işlek her zaman.
 *
 * Koltuk 0 için iki politika, diğer üç koltuk bot (istekleri hep geri çevirir, yani her isteği 0 alabilir):
 * - "sadece alır": her yan taşı ister, sırasında yan taşı alır, hiç per açmaz, işlek atmaz;
 * - "en kötü": ayrıca atabileceği işlek taş varsa onu atar (eli bir taş daha büyür, +50 ceza yer).
 */
type Policy = 'normal' | 'sadeceAlir' | 'enKotu';

function playRound(seed: number, startRound: number, policy: Policy): { max: number; final: number; starter: boolean } {
  const g = new Game({ seed, startRound, bots: [policy === 'normal', true, true, true] });
  const s = g.state;
  const starter = s.starter === 0;
  let max = s.players[0].hand.length;
  let steps = 0;
  while (s.phase !== 'roundOver' && s.phase !== 'gameOver') {
    if (++steps > 20000) throw new Error('sonsuz döngü');
    const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
    let action: Action;
    if (seat !== 0 || policy === 'normal') {
      action = decideBotAction(g, seat);
      // politika denemesinde diğerleri istemez: her istek sırası 0'a gelir
      if (policy !== 'normal' && action.type === 'claim') action = { type: 'claim', want: false };
    } else if (s.phase === 'claim') {
      action = { type: 'claim', want: true };
    } else if (s.phase === 'draw') {
      action = s.pendingDiscard ? { type: 'takeDiscard' } : { type: 'drawDeck' };
    } else {
      action = { type: 'discard', tileId: pickDiscard(g, policy) };
    }
    let r = g.act(seat, action);
    if (!r.ok && action.type === 'takeDiscard') r = g.act(seat, { type: 'drawDeck' });
    if (!r.ok) throw new Error(`${seed}/${startRound}/${policy}: ${r.error}`);
    max = Math.max(max, s.players[0].hand.length);
  }
  return { max, final: s.players[0].hand.length, starter };
}

function pickDiscard(g: Game, policy: Policy): number {
  const s = g.state;
  const hand: Tile[] = s.players[0].hand;
  const side = s.sideTaken?.seat === 0 ? s.sideTaken.tileId : -1;
  const ok = hand.filter((t) => t.id !== side && !t.joker);
  if (policy === 'enKotu') {
    const islek = ok.find((t) => g.isIslek(t));
    if (islek) return islek.id;
  }
  const plain = ok.find((t) => !g.isIslek(t));
  return (plain ?? ok[0] ?? hand.find((t) => t.id !== side) ?? hand[0]).id;
}

function run(policy: Policy, seeds: number) {
  const all: number[] = [];
  let worst = { max: 0, seed: 0, round: 0, starter: false };
  for (let seed = 1; seed <= seeds; seed++) {
    for (let round = 0; round < CONTRACTS.length; round++) {
      const r = playRound(seed * 7919, round, policy);
      all.push(r.max);
      if (r.max > worst.max) worst = { max: r.max, seed: seed * 7919, round, starter: r.starter };
    }
  }
  all.sort((a, b) => a - b);
  const share = (n: number) => all.filter((m) => m >= n).length / all.length;
  return { worst, median: all[Math.floor(all.length / 2)], p22: share(22), p31: share(31), p46: share(46), n: all.length };
}

/**
 * Tohum sayısı: hızlı küme 3 tohum (her politikada 45 el, birkaç saniye); tam benzetim 30 tohum
 * (`npm run test:slow -w @kut/core`). Uzun tek test vitest işçisini 40 sn'den uzun kilitleyip "Timeout calling
 * onTaskUpdate" ile çıkış 1 veriyordu (bütün testler geçtiği hâlde; yayın akışı npm test koşuyor). İddialar aynı:
 * 30 tohumun her birinde "sadece alır" en çok 49–57, "en kötü" 56–62 taşa çıktı (2026-12-08 ölçümü).
 */
const SLOW = (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE === 'slow';
const SEEDS = SLOW ? 30 : 3;

describe('§69 ıstaka taşması: elin en çok taş sayısı (benzetim)', { timeout: SLOW ? 180_000 : 30_000 }, () => {
  it('normal oyunda (dört bot) el 45 yuvayı aşmaz; ray (22+) seyrek açılır', () => {
    const r = run('normal', SEEDS);
    console.log('[§69] normal', JSON.stringify(r));
    expect(r.worst.max).toBeLessThanOrEqual(45);
  });

  it('"sadece alır" oyuncu: her yan taşı isteyerek 45 yuvayı aşabilir', () => {
    const r = run('sadeceAlir', SEEDS);
    console.log('[§69] sadeceAlir', JSON.stringify(r));
    expect(r.worst.max).toBeGreaterThan(30);
  });

  it('"en kötü" (istek + işlek): 45 aşılır; en büyük el ölçülür', () => {
    const r = run('enKotu', SEEDS);
    console.log('[§69] enKotu', JSON.stringify(r));
    expect(r.worst.max).toBeGreaterThan(45);
  });
});
