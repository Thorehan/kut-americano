import { describe, expect, it } from 'vitest';
import { CONTRACTS, FULL_ORDER, Game, GameState, SHORT_ORDER, SHORT_ROUNDS, cleanContractList, decideBotAction } from '../src';

/** Botları belirli sayıda hamle oynatır (ya da oyun bitene kadar). */
function play(g: Game, maxSteps = 40000, stopAfterSteps = Infinity) {
  const s = g.state;
  let steps = 0;
  while (s.phase !== 'gameOver' && steps < stopAfterSteps) {
    if (++steps > maxSteps) throw new Error('sonsuz döngü');
    if (s.phase === 'roundOver') {
      g.act(0, { type: 'nextRound' });
      continue;
    }
    const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
    const r = g.act(seat, decideBotAction(g, seat));
    if (!r.ok) throw new Error(r.error);
  }
}

describe('kısa oyun (5 el)', () => {
  it('sıralı kısa oyun belirlenen 5 kuralla oynanır ve 5 elde biter', () => {
    const g = new Game({ seed: 5, length: 'short', bots: [true, true, true, true] });
    expect(g.totalRounds).toBe(SHORT_ROUNDS);
    expect(g.state.contractOrder).toEqual([...SHORT_ORDER]);
    play(g);
    expect(g.state.history.map((h) => h.contractName)).toEqual(SHORT_ORDER.map((i) => CONTRACTS[i].name));
  });

  it('rastgele kısa oyun 5 el sürer', () => {
    const g = new Game({ seed: 9, length: 'short', ruleOrder: 'random', bots: [true, true, true, true] });
    expect(g.state.contractOrder).toHaveLength(SHORT_ROUNDS);
    play(g);
    expect(g.state.history).toHaveLength(SHORT_ROUNDS);
  });

  it('tam oyun hâlâ 15 el', () => {
    expect(new Game({ seed: 1 }).totalRounds).toBe(CONTRACTS.length);
  });
});

describe('el sırası (§28 C)', () => {
  const name = (i: number) => CONTRACTS[i].name;
  const idx = (n: string) => CONTRACTS.findIndex((c) => c.name === n);

  it('tam oyun: 13 normal el, sonra Çift Eli (14.), en son Elden Bitme (15.)', () => {
    const g = new Game({ seed: 3 });
    const order = g.state.contractOrder;
    expect(order).toHaveLength(15);
    expect([...new Set(order)]).toHaveLength(15); // her kural bir kez
    expect(order.slice(0, 13).every((i) => CONTRACTS[i].mode === 'normal')).toBe(true);
    expect(order.slice(0, 13)).toEqual([...order.slice(0, 13)].sort((a, b) => a - b)); // kolaydan zora aynı
    expect(name(order[13])).toBe('Çift Eli');
    expect(name(order[14])).toBe('Elden Bitme');
    expect(order).toEqual([...FULL_ORDER]);
  });

  it('CONTRACTS dizisinin sırası değişmedi (kayıt, istatistik, oranlar dizine bağlı)', () => {
    expect(idx('Elden Bitme')).toBe(13);
    expect(idx('Çift Eli')).toBe(14);
  });

  it('el seçerek başlatma (startRound) oynanış sırasını izler: 14. el Çift Eli', () => {
    expect(new Game({ seed: 1, startRound: 13, endRound: 13 }).contract.name).toBe('Çift Eli');
    expect(new Game({ seed: 1, startRound: 14, endRound: 14 }).contract.name).toBe('Elden Bitme');
  });

  it('seçili eller tam oyun sırasıyla oynanır: Çift Eli, Elden Bitme’den önce', () => {
    expect(cleanContractList([idx('Elden Bitme'), 0, idx('Çift Eli'), 3])).toEqual([0, 3, idx('Çift Eli'), idx('Elden Bitme')]);
    const g = new Game({ seed: 2, customOrder: [idx('Elden Bitme'), idx('Çift Eli')] });
    expect(g.state.contractOrder.map(name)).toEqual(['Çift Eli', 'Elden Bitme']);
  });

  it('eski sırayla kaydedilmiş yarım oyun kendi sırasıyla biter', () => {
    const g = new Game({ seed: 8, bots: [true, true, true, true], startRound: 13 });
    const saved = JSON.parse(JSON.stringify(g.state)) as GameState;
    saved.contractOrder = CONTRACTS.map((_, i) => i); // eski sıra: 14. Elden Bitme, 15. Çift Eli
    const r = Game.restore(saved);
    expect(r.contract.name).toBe('Elden Bitme');
    play(r);
    expect(r.state.history.map((h) => h.contractName)).toEqual(['Elden Bitme', 'Çift Eli']);
  });
});

describe('kaydedilen oyunu sürdürme', () => {
  it('JSON kaydından geri yüklenen oyun aynı durumdan hatasız devam eder', () => {
    const g = new Game({ seed: 21, length: 'short', bots: [true, true, true, true] });
    play(g, 40000, 300); // ikinci-üçüncü ele kadar oyna
    const saved = JSON.parse(JSON.stringify(g.state)) as GameState;
    const r = Game.restore(saved);
    expect(r.state.roundIndex).toBe(g.state.roundIndex);
    expect(r.state.players.map((p) => p.hand.length)).toEqual(g.state.players.map((p) => p.hand.length));
    expect(r.contract.name).toBe(g.contract.name);
    play(r);
    expect(r.state.phase).toBe('gameOver');
    expect(r.state.history).toHaveLength(SHORT_ROUNDS);
  });
});

describe('özel eller modu (C5)', () => {
  it('yalnız Çift Eli ve Elden Bitme sırayla (Çift, Elden, Çift, Elden), 4 el; rastgele seçilse de sıralı', () => {
    const g = new Game({ seed: 4, length: 'special', ruleOrder: 'random' });
    expect(g.totalRounds).toBe(4);
    expect(g.state.ruleOrder).toBe('classic');
    expect(g.state.contractOrder.map((i) => CONTRACTS[i].mode)).toEqual(['ciftEli', 'eldenBitme', 'ciftEli', 'eldenBitme']);
  });
  it('4 bot özel eller oyununu hatasız bitirir', () => {
    const g = new Game({ seed: 9, length: 'special', bots: [true, true, true, true] });
    play(g);
    expect(g.state.phase).toBe('gameOver');
    expect(g.state.history).toHaveLength(4);
  });
});
