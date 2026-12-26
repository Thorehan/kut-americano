import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/tutorial', () => ({ setupTutorialGame: () => {}, tutorialBotAction: () => null, ogreticiTuru: () => 'temel', ogreticiEsli: () => false }));
vi.mock('../src/savegame', () => ({ writeSave: () => {} }));

import { CONTRACTS, findFullPartition, type FinishType, Game, type GameEvent, type GameMode } from '@kut/core';
import { LocalController, OnlineController, testOyunu } from '../src/controller';
import type { Connection } from '../src/net/connection';
import { kuralTaslari } from '../src/testArac';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const SEKMELER = [1, 2, 3, 4, 5, 6, 7, 8];
/** Dağıtması bitmiş botlu masa (ilk elde ben başlarım); `ileri`: bir taş atarım, botlar bu kadar ms oynar. */
const masa = (seed: number, o: { mode?: GameMode; startRound?: number; ileri?: number } = {}) => {
  const c = new LocalController({ mode: o.mode ?? 'solo', seed, startRound: o.startRound });
  const olay: GameEvent[] = [];
  c.onChange((e) => void olay.push(...e));
  c.start();
  vi.advanceTimersByTime(12_000);
  if (o.ileri) {
    expect(c.act({ type: 'discard', tileId: c.game.legalDiscards(0)[0].id })).toBeNull();
    vi.advanceTimersByTime(o.ileri);
  }
  return { c, s: c.game.state, olay };
};
/** Bütün taşlar yerinde mi: çoğalan ya da kaybolan yok. */
const sayim = (g: Game) => {
  const s = g.state;
  const ids = [...s.deck, ...s.players.flatMap((p) => [...p.hand, ...p.discards]), ...s.melds.flatMap((m) => m.tiles), ...s.finishTiles].map((t) => t.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.length).toBe(104 + s.jokerCount);
};

describe('eli hemen bitir', () => {
  it('her kuralda, ben ve bot, üç bitiş türü: el oyunun kendi hamleleriyle biter, taş kaybolmaz', () => {
    CONTRACTS.forEach((_, i) => {
      for (const seat of [0, 1])
        for (const tur of ['normal', 'okey', 'ciftOkey'] as FinishType[]) {
          const { c, s, olay } = masa(i * 7 + seat, { startRound: i, ileri: 4000 });
          sayim(c.game);
          expect(c.testFinishRound(seat, tur), `${c.game.contract.name} ${seat} ${tur}`).toBeNull();
          vi.advanceTimersByTime(3000);
          expect(s.history.at(-1), `${c.game.contract.name} ${seat} ${tur}`).toMatchObject({ winner: seat, finishType: tur });
          expect(olay.filter((e) => e.type === 'roundEnd')).toHaveLength(1);
          sayim(c.game);
          c.destroy();
        }
    });
  });

  it('ortada taş kalmadı: el berabere biter; yan taş sorusunun ortasında da olur', () => {
    let soru = 0;
    for (const seed of SEKMELER)
      for (const ileri of [0, 1500, 2500, 3500, 5000]) {
        const { c, s } = masa(seed, { ileri });
        if (s.phase === 'roundOver') continue;
        if (s.phase === 'claim') soru++;
        expect(c.testFinishRound(null)).toBeNull();
        vi.advanceTimersByTime(1500);
        expect(s.history[0]).toMatchObject({ winner: null });
        sayim(c.game);
        c.destroy();
      }
    expect(soru).toBeGreaterThan(0);
  });

  it('dağıtma ve kural gösterimi sürerken çalışmaz', () => {
    const c = new LocalController({ mode: 'solo', seed: 1 });
    c.start();
    expect([c.testFinishRound(0), c.testFinishGame('birinci'), c.testGiveHand('okey')]).toEqual(Array(3).fill('El başlıyor: birazdan dene'));
    c.destroy();
  });

  it('araç çalışırken botlar oynamaz, ikinci araç bekler; el bitince neden söyler; sonraki el normal başlar', () => {
    const { c, s } = masa(3, { ileri: 2000 });
    expect(c.testFinishRound(1)).toBeNull();
    expect(c.testFinishRound(0)).toBe('Önceki test hamlesi sürüyor');
    vi.advanceTimersByTime(3000);
    expect(s.phase).toBe('roundOver');
    expect(c.testFinishGame('birinci')).toBe('El bitti: sonraki elde dene');
    expect(c.act({ type: 'nextRound' })).toBeNull();
    expect(s.roundIndex).toBe(1);
    sayim(c.game);
    c.destroy();
  });
});

describe('oyunu hemen bitir', () => {
  it('seçilen sıra tutar: ilk elde, geride ve önde; puan tablosu toplamla aynı', () => {
    for (const mode of ['solo', 'team'] as GameMode[])
      for (const yer of ['birinci', 'sonuncu'] as const)
        for (const puanlar of [null, [900, 10, 20, 900], [-300, 800, 700, -300]])
          for (const seed of [1, 2, 3]) {
            const { c, s, olay } = masa(seed, { mode, ileri: 3000 });
            const once = puanlar ?? [0, 0, 0, 0];
            if (mode === 'team') once[3] = once[1];
            s.players.forEach((p, i) => (p.score = once[i]));
            expect(c.testFinishGame(yer)).toBeNull();
            vi.advanceTimersByTime(3000);
            expect(s.phase).toBe('gameOver');
            expect(olay.filter((e) => e.type === 'gameEnd')).toHaveLength(1);
            const rakip = (mode === 'team' ? [1] : [1, 2, 3]).map((i) => s.players[i].score);
            if (yer === 'birinci') expect(s.players[0].score).toBeLessThan(Math.min(...rakip));
            else expect(s.players[0].score).toBeGreaterThan(Math.max(...rakip));
            s.players.forEach((p, i) => expect(p.score).toBe(once[i] + s.history[0].deltas[i]));
            sayim(c.game);
            c.destroy();
          }
  });
});

describe('elime taş ver', () => {
  it('okey, çift okey: elin boyu değişmez; ikinci kez neden söyler', () => {
    const { c, s } = masa(5);
    const n = s.players[0].hand.length;
    expect(c.testGiveHand('ciftOkey')).toBeNull();
    expect(s.players[0].hand.filter((t) => t.joker)).toHaveLength(2);
    expect(s.players[0].hand).toHaveLength(n);
    expect(c.testGiveHand('ciftOkey')).toBe('Elinde zaten iki okey var');
    expect(c.testGiveHand('okey')).toBe('Elinde zaten okey var');
    sayim(c.game);
    c.destroy();
  });

  it('kural hazır: her kuralda el açılır', () => {
    CONTRACTS.forEach((_, i) => {
      const { c, s } = masa(i, { startRound: i });
      const ad = c.game.contract.name;
      expect(c.testGiveHand('kural'), ad).toBeNull();
      sayim(c.game);
      // Elden Bitme'de elin tamamı bölünür; öbürlerinde kuralın perleri eldeki taşlardan çıkar
      const perler = c.game.contract.mode === 'eldenBitme' ? findFullPartition(s.players[0].hand)!.melds : kuralTaslari(c.game, 0)!;
      expect(perler.flat().every((t) => s.players[0].hand.includes(t)), ad).toBe(true);
      expect(c.act({ type: 'lay', melds: perler.map((p) => p.map((t) => t.id)) }), ad).toBeNull();
      expect(c.testGiveHand('kural')).toBe('Kuralı zaten açtın');
      c.destroy();
    });
  });

  it('son taş: sıra bende, elde tek taş; bitişi oyuncu yapar', () => {
    const { c, s } = masa(4, { ileri: 3000 });
    expect(c.testGiveHand('sonTas')).toBeNull();
    expect([s.phase, s.current, s.players[0].opened, s.players[0].hand.length]).toEqual(['action', 0, true, 1]);
    vi.advanceTimersByTime(10_000);
    expect(s.phase).toBe('action');
    expect(c.act({ type: 'discard', tileId: s.players[0].hand[0].id })).toBeNull();
    expect(s.history[0].winner).toBe(0);
    c.destroy();
  });
});

it('hızlı botlar: aynı sürede daha çok hamle; yalnız bu masada', () => {
  const say = (hizli: boolean) => {
    const { c, olay } = masa(9);
    c.testFast = hizli;
    c.act({ type: 'discard', tileId: c.game.legalDiscards(0)[0].id });
    olay.length = 0;
    vi.advanceTimersByTime(3000);
    c.destroy();
    return olay.length;
  };
  expect(say(true)).toBeGreaterThan(say(false));
  const { c } = masa(9);
  expect(c.testFast).toBe(false);
  c.destroy();
});

describe('çalışmaması gereken yerler', () => {
  it('çevrim içi masa: araç yok, sunucuya hiçbir şey gitmez, durum değişmez', () => {
    const giden: unknown[] = [];
    const conn = { on: () => () => {}, send: (m: unknown) => giden.push(m) } as unknown as Connection;
    const view = new Game({ seed: 7 }).state;
    const once = JSON.stringify(view);
    const c = new OnlineController(conn, { view, online: [true, true, true, true] });
    expect(testOyunu(c)).toBeNull();
    for (const ad of ['testFinishRound', 'testFinishGame', 'testGiveHand', 'testFast', 'testFillHand', 'testNextContract']) expect(ad in c, ad).toBe(false);
    expect(JSON.stringify(view)).toBe(once);
    expect(giden).toEqual([]);
    c.destroy();
  });

  it('öğretici ve vitrin: araç yok, çağrılsa da el değişmez', () => {
    for (const o of [{ tutorial: true }, { vitrin: true }]) {
      const c = new LocalController({ mode: 'solo', ...o });
      const once = JSON.stringify(c.game.state);
      expect(testOyunu(c)).toBeNull();
      const neden = 'Yalnız botlu oyunda çalışır';
      expect([c.testFinishRound(0), c.testFinishRound(null), c.testFinishGame('birinci'), c.testGiveHand('okey')]).toEqual([neden, neden, neden, neden]);
      c.testFast = true;
      expect(c.testFast).toBe(false);
      expect(JSON.stringify(c.game.state)).toBe(once);
      c.destroy();
    }
  });
});
