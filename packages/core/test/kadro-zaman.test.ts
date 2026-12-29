import { describe, expect, it } from 'vitest';
import { Game, HamleTuru, KadroRitmi, KadroTempo, decideBotAction, hamleParcala, hamleTuru, hamleZorlugu, mulberry32 } from '../src';

/** Eşleşme kadrosunun temposu (kadroZaman.ts). Süreler örnektir. */

const A = [1000, 5000] as const;
const T: KadroTempo = { istek: A, yan: A, cek: A, ac: A, isle: A, ara: [200, 800], at: A, bak: [500, 900], hazir: A, cikis: A, hiz: [1.6, 0.6], kisi: 0.2, el: 0.2, uzun: [0.1, 3], an: [0.1, 0.5], son: 0.02, ust: 12_000 };
const dizi = (tarz: number, ad: string, tohum: number, round = 0, n = 300, tur: HamleTuru = 'at', z = 0.3) => {
  const r = new KadroRitmi(T, tarz, ad, mulberry32(tohum));
  return Array.from({ length: n }, () => r.hamle(tur, z, round, 45_000, 0, true));
};
const ort = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

function oyunlar(her: (g: Game, seat: number, h: ReturnType<typeof hamleParcala>) => void) {
  for (let i = 0; i < 6; i++) {
    const g = new Game({ seed: 40 + i, length: 'short', bots: [true, true, true, true] });
    const s = g.state;
    while (s.phase !== 'gameOver') {
      if (s.phase === 'roundOver') {
        g.act(0, { type: 'nextRound' });
        continue;
      }
      const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
      her(g, seat, hamleParcala(g, seat, decideBotAction(g, seat, seat)));
    }
  }
}

describe('süreler', () => {
  it('aynı tohumla aynı dizi; aynı kişinin iki eli ve aynı tarzın iki kişisi farklı', () => {
    expect(dizi(3, 'Örnek 1', 5)).toEqual(dizi(3, 'Örnek 1', 5));
    const r = new KadroRitmi(T, 3, 'Örnek 1', mulberry32(5));
    const el = (round: number) => Array.from({ length: 30 }, () => r.hamle('at', 0.3, round, 45_000, 0, true));
    expect(el(0)).not.toEqual(el(1));
    expect(dizi(3, 'Örnek 1', 5)).not.toEqual(dizi(3, 'Örnek 2', 5));
  });

  it('ağır ve hızlı tarz ayırt edilir; süreler tek düze değil', () => {
    const top = (tarz: number) => Array.from({ length: 40 }, (_, i) => ort(dizi(tarz, `Örnek ${i}`, i, 0, 20)));
    expect(ort(top(0))).toBeGreaterThan(1.5 * ort(top(8)));
    const d = dizi(0, 'Örnek 1', 9);
    expect(new Set(d.map((x) => Math.round(x / 10))).size).toBeGreaterThan(100);
    expect(Math.max(...d)).toBeGreaterThan(4 * Math.min(...d));
  });

  it('zor karar ortalamada uzun; art arda işleme kısa aralıklı', () => {
    expect(ort(dizi(0, 'Örnek 1', 4, 0, 400, 'at', 0.9))).toBeGreaterThan(1.3 * ort(dizi(0, 'Örnek 1', 4, 0, 400, 'at', 0.1)));
    expect(ort(dizi(0, 'Örnek 1', 4, 0, 400, 'ara'))).toBeLessThan(0.5 * ort(dizi(0, 'Örnek 1', 4, 0, 400, 'isle')));
  });

  it('hak hiçbir zaman aşılmaz; rakipleri bekletme sınırı yalnız seyrek geçilir ve sınıra yığılma olmaz', () => {
    const uzun: KadroTempo = { ...T, at: [30_000, 60_000], ara: [5000, 9000], uzun: [0.5, 10] };
    let gecti = 0;
    const biten: number[] = [];
    for (let i = 0; i < 400; i++) {
      const r = new KadroRitmi(uzun, i % 16, `Örnek ${i}`, mulberry32(i));
      let gecen = 0;
      for (const tur of ['isle', 'ara', 'ara', 'ara', 'at'] as const) gecen += r.hamle(tur, 0.8, 0, 45_000, gecen, !gecen);
      expect(gecen).toBeLessThan(45_000);
      if (gecen > T.ust) gecti++;
      biten.push(Math.round(gecen / 20));
    }
    expect(gecti / 400).toBeLessThan(0.06);
    expect(new Set(biten).size).toBeGreaterThan(150);
  });
});

describe('hamleler', () => {
  it('art arda dizilen perler ayrı ayrı iner; sonuç tek hamleyle aynıdır, açılış bölünmez', () => {
    let bolunen = 0;
    let acilis = 0;
    oyunlar((g, seat, h) => {
      const p = g.state.players[seat];
      const kopya = Game.restore(JSON.parse(JSON.stringify(g.state)));
      const a = decideBotAction(g, seat, seat);
      if (a.type === 'lay' && !p.opened) {
        acilis++;
        expect(h).toEqual([a]);
      }
      for (const x of h) expect(g.act(seat, x).ok).toBe(true);
      if (h.length < 2) return;
      bolunen++;
      expect(kopya.act(seat, a).ok).toBe(true);
      const oz = (x: Game) => JSON.stringify({ ...x.state, log: [] });
      expect(oz(g)).toBe(oz(kopya));
    });
    expect(bolunen).toBeGreaterThan(3);
    expect(acilis).toBeGreaterThan(3);
  });

  it('her hamlenin türü ve 0–1 zorluğu var', () => {
    const turler = new Set<string>();
    oyunlar((g, seat, h) => {
      h.forEach((a, i) => {
        turler.add(hamleTuru(g, seat, a, i > 0));
        const z = hamleZorlugu(g, seat, a);
        expect(z >= 0 && z <= 1).toBe(true);
        g.act(seat, a);
      });
    });
    expect([...turler].sort()).toEqual(['ac', 'ara', 'at', 'cek', 'isle', 'istek', 'yan']);
  });
});
