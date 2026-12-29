/**
 * Eşleşme kadrosunun el süresi ölçümü (sanal saat, beklemez). Çalıştır: npx tsx packages/core/sim/kadroSure.ts <oyun sayısı>
 * Tempo KADRO_TEMPO ortam değişkeninden (JSON) okunur; yoksa uydurma örnek kullanılır. Dört koltukta dört farklı tarz.
 */
import { decideBotAction } from '../src/bot';
import { Game } from '../src/game';
import { kadroTempo } from '../src/kadro';
import { KadroRitmi, hamleParcala, hamleTuru, hamleZorlugu } from '../src/kadroZaman';
import { DEFAULT_TIMING } from '../src/room';
import { mulberry32 } from '../src/rng';

const ORNEK = { istek: [1000, 2000], yan: [1000, 2000], cek: [1000, 2000], ac: [1000, 2000], isle: [1000, 2000], ara: [1000, 2000], at: [1000, 2000], bak: [1000, 2000], hazir: [1000, 2000], cikis: [1000, 2000], hiz: [1, 1], kisi: 0.1, el: 0.1, uzun: [0.1, 2], an: [0.1, 1], son: 0.01, ust: 20_000 };
const ham = process.env.KADRO_TEMPO;
const tempo = kadroTempo(ham ? JSON.parse(ham) : ORNEK);
if (!tempo) throw new Error('KADRO_TEMPO okunamadı');
const n = Number(process.argv[2] ?? 40);
const { turnMs, claimMs } = DEFAULT_TIMING;
const eller: number[] = [];
const turlar: number[] = [];
let asti = 0;
for (let i = 0; i < n; i++) {
  const rand = mulberry32(900 + i);
  const g = new Game({ seed: 7000 + i * 131, length: 'short', bots: [true, true, true, true] });
  const s = g.state;
  const tarz = [0, 1, 2, 3].map((k) => (i * 5 + k * 7) % 16);
  const ritim = tarz.map((t, k) => new KadroRitmi(tempo, t, `Örnek ${i * 4 + k}`, rand));
  let el = 0;
  let tur = 0;
  while (s.phase !== 'gameOver') {
    if (s.phase === 'roundOver') {
      eller.push(el);
      el = 0;
      g.act(0, { type: 'nextRound' });
      continue;
    }
    // bir faz: çekme, istek cevabı ya da turun oynanması
    const faz = s.phase;
    const round = s.roundIndex;
    const seat = faz === 'claim' ? s.claim!.queue[0] : s.current;
    const hak = faz === 'action' ? turnMs : claimMs;
    let gecen = 0;
    let surer = false;
    let hamleler = hamleParcala(g, seat, decideBotAction(g, seat, tarz[seat]));
    for (;;) {
      const a = hamleler.shift()!;
      gecen += ritim[seat].hamle(hamleTuru(g, seat, a, surer), hamleZorlugu(g, seat, a), round, hak, gecen, !surer, a.type === 'lay' ? a.melds.length : 1);
      surer = true;
      const r = g.act(seat, a);
      if (!r.ok) throw new Error(r.error);
      if (s.phase !== faz || s.roundIndex !== round || (faz === 'claim' ? s.claim!.queue[0] : s.current) !== seat) break;
      if (!hamleler.length) hamleler = hamleParcala(g, seat, decideBotAction(g, seat, tarz[seat]));
    }
    if (gecen >= hak) asti++;
    el += gecen;
    tur += gecen;
    if (faz === 'action') {
      turlar.push(tur);
      tur = 0;
    }
  }
  eller.push(el);
}
const sn = (x: number) => (x / 1000).toFixed(1);
const yuzdelik = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
const ort = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
console.log(`${process.env.GITHUB_ACTIONS ? '::notice title=sure::' : ''}${ham ? '' : 'uydurma örnek; '}${eller.length} el; el süresi ortalama ${sn(ort(eller))} sn, orta ${sn(yuzdelik(eller, 0.5))}, uçlar ${sn(yuzdelik(eller, 0.05))}-${sn(yuzdelik(eller, 0.95))}; elde ${(turlar.length / eller.length).toFixed(1)} tur; tur ortalama ${sn(ort(turlar))} sn, orta ${sn(yuzdelik(turlar, 0.5))}, uçlar ${sn(yuzdelik(turlar, 0.05))}-${sn(yuzdelik(turlar, 0.95))}, en uzun ${sn(yuzdelik(turlar, 1))}; süre aşımı ${asti}`);
