import { beforeEach, describe, expect, it } from 'vitest';
import type { RoundResult } from '@kut/core';

// Küt Puanı el arasında değil, oyun bitince bir kez verilir: derece + okeyle biten eller × 50.

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const P = await import('../src/profile');
const S = await import('../src/savegame');
const { readFileSync } = await import('node:fs');

type H = Pick<RoundResult, 'winner' | 'finishType' | 'custom'>;
const el = (winner: number | null, finishType: H['finishType'] = 'normal', custom?: boolean): H => ({ winner, finishType, custom });

beforeEach(() => {
  mem.clear();
  P.resetProfile();
});

describe('oyun sonu ödülü', () => {
  it('düz bitirilen el KP getirmez; yalnız derece ödülü kalır', () => {
    expect(P.gameReward([el(0), el(0), el(2), el(null, null)], 0)).toEqual({ kp: 300, okeys: 0, okeyKp: 0, xp: 100 + 2 * 40 + 2 * 10 });
  });

  it('okeyle ve çift okeyle bitirdiğim her el 50 KP; rakibin okeyi sayılmaz', () => {
    const r = P.gameReward([el(0, 'okey'), el(1, 'okey'), el(0, 'ciftOkey'), el(0)], 3);
    expect(r).toMatchObject({ kp: 25, okeys: 2, okeyKp: 100 });
  });

  it('özel el 0: KP de XP de yok', () => {
    expect(P.gameReward([el(0, 'okey', true), el(1, 'normal', true)], 1)).toEqual({ kp: 150, okeys: 0, okeyKp: 0, xp: 50 });
  });

  it('kayıttan dönülen oyunda geçmiş korunur, ödül bir kez çıkar; biten oyun kaydı açılmaz', () => {
    const once = [el(0, 'okey'), el(2)];
    const state = { players: [{}, {}, {}, {}], contractOrder: [0, 1, 2], phase: 'roundOver', history: once } as unknown as Parameters<typeof S.writeSave>[0];
    S.writeSave(state);
    const geri = S.loadSave()!.state;
    const r = P.gameReward([...geri.history, el(0)], 0);
    expect(r).toMatchObject({ okeys: 1, okeyKp: 50, xp: 100 + 40 + 10 + 40 });
    const kp = P.profile().kp;
    P.grant(r.kp + r.okeyKp, 0);
    expect(P.profile().kp).toBe(kp + 350);
    S.writeSave({ ...geri, phase: 'gameOver' } as typeof geri);
    expect(S.loadSave()).toBeNull(); // biten oyuna dönülmez: ikinci ödeme yolu yok
  });

  it('masada el bitince ödül verilmez: KP/XP yalnız oyun sonu dalında', () => {
    const src = readFileSync(new URL('../src/scenes/TableScene.ts', import.meta.url), 'utf8');
    const track = src.slice(src.indexOf('private track(e: GameEvent)'), src.indexOf('private islekThisGame'));
    const [elSonu, oyunSonu] = [track.slice(0, track.indexOf("e.type === 'gameEnd'")), track.slice(track.indexOf("e.type === 'gameEnd'"))];
    expect(elSonu).not.toMatch(/\bgrant\(|showGain\(/);
    expect(oyunSonu.match(/\bgrant\(/g)).toHaveLength(1);
  });
});
