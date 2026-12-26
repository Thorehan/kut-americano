import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/tutorial', () => ({ setupTutorialGame: () => {}, tutorialBotAction: () => null }));
vi.mock('../src/savegame', () => ({ writeSave: () => {} }));

import { type ClientMsg, Game, type LobbyInfo, type ServerMsg } from '@kut/core';
import { OnlineController } from '../src/controller';
import { HAZIR_BEKLE_MS, HazirBasis, hazirOda } from '../src/hazirBasis';
import type { Connection } from '../src/net/connection';
import { nextRoundView } from '../src/view/nextRound';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('yanıtı beklenen basış', () => {
  it('hızlı ikinci basış son gönderilenin tersini yollar', () => {
    const h = new HazirBasis();
    expect([h.cevir(false), h.cevir(false), h.cevir(false)]).toEqual([true, false, true]);
    expect(h.deger(false)).toBe(true);
  });

  it('başkasının basışıyla gelen eski durum basışı silmez; kendi yanıtları sırayla düşer', () => {
    const h = new HazirBasis();
    h.cevir(false);
    h.bildirildi(false);
    expect(h.deger(false)).toBe(true);
    h.cevir(false);
    h.bildirildi(true); // ilk basışın yanıtı: vazgeçme hâlâ yolda
    expect([h.bekliyor, h.deger(true)]).toEqual([true, false]);
    h.bildirildi(false);
    expect([h.bekliyor, h.deger(false)]).toEqual([false, false]);
  });

  it('yanıtsız kalan basış süresi dolunca unutulur', () => {
    const h = new HazirBasis();
    h.cevir(false);
    vi.advanceTimersByTime(HAZIR_BEKLE_MS + 1);
    expect([h.doldu(), h.doldu(), h.deger(false)]).toEqual([true, false, false]);
  });
});

it('bekleme odası: yalnız benim hazırım değişir, sayım yanıta kadar yok', () => {
  const oda = { yourSeat: 1, startsIn: 2000, seats: [{ ready: true }, { ready: true }, {}, {}] } as unknown as LobbyInfo;
  const h = new HazirBasis();
  expect(hazirOda(oda, h)).toBe(oda);
  h.cevir(true);
  const l = hazirOda(oda, h);
  expect(l.seats.map((s) => !!s.ready)).toEqual([true, false, false, false]);
  expect(l.startsIn).toBeUndefined();
  expect(oda.seats[1].ready).toBe(true);
});

describe('el sonu', () => {
  const kur = () => {
    let gonder: (m: ServerMsg) => void = () => {};
    const giden: ClientMsg[] = [];
    const conn = { on: (fn: (m: ServerMsg) => void) => ((gonder = fn), () => {}), send: (m: ClientMsg) => giden.push(m) } as unknown as Connection;
    const view = new Game({ mode: 'solo', names: ['A', 'B', 'C', 'D'], seed: 7 }).state;
    view.phase = 'roundOver';
    const online = [true, true, true, true];
    const c = new OnlineController(conn, { view, online, nextReady: [false, true, false, false] });
    const durum = (nextReady?: boolean[], nextGo = false, nextLeft?: number) => gonder({ t: 'state', view, online, events: [], nextReady, nextGo, nextLeft } as unknown as ServerMsg);
    return { c, giden, durum, gonder: (m: ServerMsg) => gonder(m) };
  };
  const HAZIR = { t: 'act', action: { type: 'nextRound' } };
  const VAZGEC = { t: 'ready', ready: false };

  it('yanıt gelmeden iki basış: hazır, sonra vazgeç; sayım iletisi vazgeçmeyi geri çevirmez', () => {
    const { c, giden, durum } = kur();
    c.hazirCevir();
    c.hazirCevir();
    expect(giden).toEqual([HAZIR, VAZGEC]);
    durum([true, true, false, false], true, 3000);
    expect(c.hazirDurumu()).toEqual({ ready: [false, true, false, false], go: false, leftMs: null });
    durum([false, true, false, false]);
    expect(c.hazirDurumu()).toEqual({ ready: [false, true, false, false], go: false, leftMs: null });
    c.hazirCevir();
    expect(giden[2]).toEqual(HAZIR);
    c.destroy();
  });

  it('ret, kopma ve yeni el basışı siler', () => {
    const { c, durum, gonder } = kur();
    c.hazirCevir();
    gonder({ t: 'error', message: 'Oyun durdu.' });
    expect(c.hazirDurumu().ready?.[0]).toBe(false);
    c.hazirCevir();
    c.hazirSil();
    expect(c.hazirDurumu().ready?.[0]).toBe(false);
    c.hazirCevir();
    durum();
    expect(c.hazirDurumu().ready).toBeNull();
    c.destroy();
  });

  it('son hazır benim: sayım gelene dek sayısız "Başlıyor"', () => {
    const v = nextRoundView([true, true], false, [true, true], [{ name: 'Ali', isBot: false }, { name: 'Banu', isBot: false }], 20_000);
    expect(v.label).toBe('Başlıyor');
    expect(v.info).toContain('Herkes hazır');
  });
});
