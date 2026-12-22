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
    expect(P.gameReward([el(0), el(0), el(2), el(null, null)], 0)).toEqual({ kp: 300, okeys: 0, cifts: 0, okeyKp: 0, xp: 100 + 2 * 40 + 2 * 10 });
  });

  it('okeyle ve çift okeyle bitirdiğim her el 50 KP; rakibin okeyi sayılmaz', () => {
    const r = P.gameReward([el(0, 'okey'), el(1, 'okey'), el(0, 'ciftOkey'), el(0)], 3);
    expect(r).toMatchObject({ kp: 25, okeys: 2, cifts: 1, okeyKp: 100 });
  });

  it('özel el 0: KP de XP de yok', () => {
    expect(P.gameReward([el(0, 'okey', true), el(1, 'normal', true)], 1)).toEqual({ kp: 150, okeys: 0, cifts: 0, okeyKp: 0, xp: 50 });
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

describe('okeyle bitiş ödülünün yolu (endReward)', () => {
  // 2 okeyli bitiş (biri çift okey) + 1 düz kayıp; birinci
  const h = [el(0, 'okey'), el(0, 'ciftOkey'), el(1)];
  const xp = 100 + 2 * 40 + 10;
  const son = (o: Partial<Parameters<typeof P.endReward>[2]>) => P.endReward(h, 0, { online: true, botOkey: false, ...o });

  it('online, okeyMail geldi: KP hemen verilmez, tutar kutuda yazar; çift okeyin ek XP\'si eklenir', () => {
    const r = son({ okeyMail: 200, okeyXp: 110, ciftOkey: 1 });
    expect(r).toMatchObject({ kp: 300, okeyKp: 0, mailKp: 200, okeyXp: 110, xp: xp + 110 });
    expect(r.card).toEqual({ tek: 1, cift: 1, kp: 200, xp: 110, rozet: true, posta: true });
    expect(P.okeyRewardLine(r, 'KP')).toBe('Okeyle bitiş: 200 KP posta kutunda');
    expect(P.okeyRewardLine(r, 'KP', true)).toBe('Okeyle bitiş: 200 KP postada');
  });

  it('internetsiz bot oyunu: KP postaya, XP aynı; günlük sınır önce dereceyi, sonra okeyi karşılar', () => {
    const t = son({ online: false, botOkey: true }); // 300 + 200
    expect(P.mailedReward(t, 500)).toEqual({ ...t, card: { ...t.card!, posta: true } });
    expect(P.mailedReward(t, 340)).toMatchObject({ kp: 300, okeyKp: 40, xp: t.xp, card: { kp: 40, posta: true } });
    expect(P.mailedReward(t, 0)).toMatchObject({ kp: 0, okeyKp: 0, xp: t.xp, card: { kp: 0 } });
    const o = son({ online: false });
    expect(P.mailedReward(o, 120)).toMatchObject({ kp: 120, okeyKp: 0, xp, card: null });
  });

  it('online, okeyMail 0: ödül yok, satır yok (geçmişte okey olsa da)', () => {
    const r = son({ okeyMail: 0, okeyXp: 0 });
    expect(r).toMatchObject({ okeyKp: 0, mailKp: 0, xp, card: null });
    expect(P.okeyRewardLine(r, 'KP')).toBe('');
  });

  it('online, alan hiç yok (eski sunucu, tanınmamış hesap): okey KP\'si bugünkü gibi hemen', () => {
    const r = son({});
    expect(r).toMatchObject({ okeyKp: 100, mailKp: 0, xp, card: null });
    expect(P.okeyRewardLine(r, 'KP')).toBe('Okeyle bitiş 2 × 50 KP');
  });

  it('botlarla: yalnız test oyuncusuna, çift okeyin eki dahil hemen; ötekine ödül ve satır yok', () => {
    const t = son({ online: false, botOkey: true });
    expect(t).toMatchObject({ okeyKp: 200, mailKp: 0, xp: xp + 110 });
    expect(t.card).toEqual({ tek: 1, cift: 1, kp: 200, xp: 110, rozet: false, posta: false }); // botlarla rozet yok
    expect(P.okeyRewardLine(t, 'KP')).toBe('Okeyle bitiş: 200 KP');
    const o = son({ online: false });
    expect(o).toMatchObject({ kp: 300, okeyKp: 0, mailKp: 0, xp, card: null });
    expect(P.okeyRewardLine(o, 'KP')).toBe('');
  });

  it("Çift Eli'nde çift okey: online sayı ve tutar sunucudan; alan yoksa kart bugünkü gibi", () => {
    expect(son({ okeyMail: 250, okeyXp: 80, ciftOkey: 1, ciftEliOkey: 1 }).card).toEqual({ tek: 0, cift: 1, kp: 250, xp: 80, rozet: true, posta: true, ciftEli: 1 });
    // sunucu saymadıysa (kopukken botun bitirdiği el) geçmişte Çift Eli bitişi olsa da kart mor olmaz
    const g = P.endReward([{ ...el(0, 'ciftOkey'), ciftEli: true }], 0, { online: true, botOkey: false, okeyMail: 150, okeyXp: 80, ciftOkey: 1 });
    expect(g.card).toEqual({ tek: 0, cift: 1, kp: 150, xp: 80, rozet: true, posta: true });
  });

  it("Çift Eli'nde çift okey: botlarla 250 KP, yalnız ödül hesabına; özel el ve rakibin bitişi sayılmaz", () => {
    const ce = { ...el(0, 'ciftOkey'), ciftEli: true };
    const bot = (hh: Parameters<typeof P.endReward>[0], botOkey = true) => P.endReward(hh, 0, { online: false, botOkey }).card;
    expect(bot([ce])).toEqual({ tek: 0, cift: 1, kp: 250, xp: 80, rozet: false, posta: false, ciftEli: 1 });
    expect(bot([ce, el(0, 'ciftOkey'), el(0, 'okey')])).toEqual({ tek: 1, cift: 2, kp: 450, xp: 190, rozet: false, posta: false, ciftEli: 1 });
    expect(bot([{ ...ce, custom: true }])).toBeNull();
    expect(bot([{ ...ce, winner: 1 }])).toBeNull();
    expect(bot([ce], false)).toBeNull();
  });

  it('kart adetle katlanır, rozet tek: tek okey ×2, çift okey ×2, ikisi birden; ödülsüze kart yok', () => {
    expect(son({ okeyMail: 100, okeyXp: 60 }).card).toEqual({ tek: 2, cift: 0, kp: 100, xp: 60, rozet: false, posta: true });
    expect(son({ okeyMail: 300, okeyXp: 160, ciftOkey: 2 }).card).toEqual({ tek: 0, cift: 2, kp: 300, xp: 160, rozet: true, posta: true });
    expect(son({ okeyMail: 50, okeyXp: 30 }).card).toEqual({ tek: 1, cift: 0, kp: 50, xp: 30, rozet: false, posta: true });
    // sunucu saymadıysa (kopukken botun bitirdiği el) geçmişte okey olsa da kart yok
    expect(son({ okeyMail: 0, okeyXp: 0 }).card).toBeNull();
  });
});
