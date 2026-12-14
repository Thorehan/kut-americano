import { describe, expect, it } from 'vitest';
import type { GameEvent, GameState } from '@kut/core';
import { missedEvents, roundProgressed } from '../src/view/reconcile';

// N38: arka plandan dönüşte sunucu yalnız durumu yollar (olay yok). Masa durumdan uzlaşmalı.
const st = (o: Partial<GameState>): GameState =>
  ({ phase: 'action', roundIndex: 1, starter: 2, current: 2, extraTile: null, players: [0, 1, 2, 3].map(() => ({ discards: [] })), ...o }) as unknown as GameState;
const ev = (type: GameEvent['type']): GameEvent => ({ type, seat: 0, text: '' });

describe('N38 durumdan uzlaştırma', () => {
  it('el sonu penceresi açıkken yeni el olaysız başladı → yapay roundStart (pencere kapanır, masa yeni eli kurar)', () => {
    const m = missedEvents(st({ phase: 'action', roundIndex: 1 }), { round: 0, ended: 0 }, []);
    expect(m.start).toMatchObject({ type: 'roundStart', seat: 2 });
    expect(m.end).toBe(false);
  });

  it('roundStart zaten geldiyse ikinci kez üretilmez', () => {
    expect(missedEvents(st({ roundIndex: 1 }), { round: 0, ended: 0 }, [ev('roundStart')]).start).toBeNull();
  });

  it('aynı elde (istek kapandı, sıra ilerledi) yapay olay yok', () => {
    expect(missedEvents(st({ phase: 'claim', roundIndex: 0 }), { round: 0, ended: -1 }, [])).toEqual({ start: null, end: false });
  });

  it('yokken el bitti (roundEnd gelmedi) → ıstakalar dökülür', () => {
    expect(missedEvents(st({ phase: 'roundOver', roundIndex: 0 }), { round: 0, ended: -1 }, []).end).toBe(true);
  });

  it('yokken oyun bitti → aynı', () => {
    expect(missedEvents(st({ phase: 'gameOver', roundIndex: 3 }), { round: 3, ended: -1 }, []).end).toBe(true);
  });

  it('yokken bir el başlayıp bitti (roundOver, başka el) → el sonu uzlaşır, yapay roundStart üretilmez', () => {
    const m = missedEvents(st({ phase: 'roundOver', roundIndex: 2 }), { round: 1, ended: 1 }, []);
    expect(m.start).toBeNull();
    expect(m.end).toBe(true);
  });

  it('roundEnd olayıyla gelen el sonu ikinci kez dökülmez; gösterilen el sonu tekrar dökülmez', () => {
    expect(missedEvents(st({ phase: 'roundOver', roundIndex: 0 }), { round: 0, ended: -1 }, [ev('roundEnd')]).end).toBe(false);
    expect(missedEvents(st({ phase: 'roundOver', roundIndex: 0 }), { round: 0, ended: 0 }, []).end).toBe(false);
  });

  it('el başı gösterisi: biri taş attıysa / sıra döndüyse / el bittiyse geçersiz', () => {
    expect(roundProgressed(st({}))).toBe(false);
    expect(roundProgressed(st({ current: 3 }))).toBe(true);
    expect(roundProgressed(st({ phase: 'draw', current: 2 }))).toBe(true);
    const p = st({});
    (p.players[1] as { discards: unknown[] }).discards.push({});
    expect(roundProgressed(p)).toBe(true);
  });
});
