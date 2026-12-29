/**
 * Oynama tarzlarının denge ölçümü. Çalıştır: npx tsx packages/core/sim/tarzOlcum.ts <tarz|-1|karma> <oyun sayısı>
 * Ölçülen koltuk oyundan oyuna döner, öbür üç koltukta tarzsız bot oynar; -1: ölçülen koltuk da tarzsız (karşılaştırma
 * tabanı). Aynı tohumlar kullanılır. karma: dört koltukta dört rastgele tarz. Kısa Maç Ara oyunu (5 el) ölçülür.
 */
import { Game } from '../src/game';
import { TARZ_SAYISI, decideBotAction } from '../src/bot';

const [arg = '-1', adet = '40'] = process.argv.slice(2);
const karma = arg === 'karma';
const no = Number(arg);
const n = Number(adet);
const puan: number[] = [];
let kazanma = 0;
let bitirme = 0;
let el = 0;
let istek = 0;
let ceza = 0;
const kazananTarz = Array(TARZ_SAYISI).fill(0);
const oynayan = Array(TARZ_SAYISI).fill(0);
const t0 = Date.now();
for (let i = 0; i < n; i++) {
  const g = new Game({ seed: 7000 + i * 131, mode: 'solo', length: 'short', bots: [true, true, true, true] });
  const s = g.state;
  const olculen = i % 4;
  const tarzlar = [0, 1, 2, 3].map((k) => (karma ? (i * 5 + k * 7 + ((i >> 2) % 3) * k) % TARZ_SAYISI : k === olculen && no >= 0 ? no : undefined));
  for (let adim = 0; s.phase !== 'gameOver'; adim++) {
    if (adim > 40_000) throw new Error('sonsuz döngü');
    if (s.phase === 'roundOver') {
      g.act(0, { type: 'nextRound' });
      continue;
    }
    const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
    const a = decideBotAction(g, seat, tarzlar[seat]);
    const r = g.act(seat, a);
    if (!r.ok) throw new Error(`geçersiz hamle: ${r.error} (${JSON.stringify(a)})`);
    for (const e of r.events) if (e.seat === olculen) {
      if (e.type === 'claim') istek++;
      if (e.type === 'islek') ceza++;
    }
  }
  const puanlar = s.players.map((p) => p.score);
  const enIyi = Math.min(...puanlar);
  const ilk = puanlar.filter((p) => p === enIyi).length;
  puan.push(puanlar[olculen]);
  if (puanlar[olculen] === enIyi) kazanma += 1 / ilk;
  bitirme += s.history.filter((h) => h.winner === olculen).length;
  el += s.history.length;
  tarzlar.forEach((t, k) => {
    if (t === undefined) return;
    oynayan[t]++;
    if (puanlar[k] === enIyi) kazananTarz[t] += 1 / ilk;
  });
}
const ort = puan.reduce((a, b) => a + b, 0) / n;
const sapma = Math.sqrt(puan.reduce((a, b) => a + (b - ort) ** 2, 0) / Math.max(1, n - 1) / n);
const yuzde = (x: number, y: number) => ((100 * x) / Math.max(1, y)).toFixed(1);
const ozet = karma
  ? `karma ${n} oyun; tarz başına kazanma (yüzde): ${kazananTarz.map((k, t) => `${t}:${yuzde(k, oynayan[t])}`).join(' ')}`
  : `tarz ${no} ${n} oyun; kazanma yüzde ${yuzde(kazanma, n)}; puan ${ort.toFixed(1)}±${sapma.toFixed(1)}; el bitirme yüzde ${yuzde(bitirme, el)}; istek/el ${(istek / el).toFixed(2)}; işlek/el ${(ceza / el).toFixed(3)}`;
console.log(`${process.env.GITHUB_ACTIONS ? '::notice title=denge::' : ''}${ozet}; ${((Date.now() - t0) / 1000).toFixed(0)} sn`);
