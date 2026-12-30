import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/tutorial', () => ({ setupTutorialGame: () => {}, tutorialBotAction: () => null }));
vi.mock('../src/savegame', () => ({ writeSave: () => {} }));

const depo = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => depo.get(k) ?? null,
  setItem: (k: string, v: string) => void depo.set(k, v),
  removeItem: (k: string) => void depo.delete(k),
});

import { Game, type ServerMsg } from '@kut/core';
import { OnlineController } from '../src/controller';
import { ODUL_YOK_METNI, kopukOyunuKapat } from '../src/kopukSonu';
import type { Connection } from '../src/net/connection';
import { endReward, profile } from '../src/profile';

const el = { winner: 0, finishType: 'okey' as const };
const o = { online: true, botOkey: false };

beforeEach(() => {
  const p = profile();
  delete p.openGame;
  p.stats.winStreak = 4;
});

describe('oyunun çoğunu kopuk geçiren', () => {
  it('onaylanan metin harfi harfine', () => {
    expect(ODUL_YOK_METNI).toBe('Oyunun çoğunda bağlı değildin, bu oyundan ödül verilmedi.');
  });

  it('derece KP\'si ve XP almaz', () => {
    for (const yer of [0, 1, 2, 3]) expect(endReward([el, { winner: 1, finishType: 'normal' as const }], yer, { ...o, odulYok: true })).toMatchObject({ kp: 0, okeyKp: 0, mailKp: 0, xp: 0, card: null });
  });

  it('bağlıyken okeyle bitirdiği elin ödülünü alır: KP postada, XP\'si eklenir, kartı çıkar', () => {
    const r = endReward([el], 0, { ...o, odulYok: true, okeyMail: 50, okeyXp: 30 });
    expect(r).toMatchObject({ kp: 0, okeyKp: 0, mailKp: 50, okeyXp: 30, xp: 30 });
    expect(r.card).toMatchObject({ kp: 50, xp: 30, posta: true });
  });

  it('alan gelmezse ödül bugünküyle aynı', () => {
    expect(endReward([el], 0, { ...o, okeyMail: 50, okeyXp: 30, odulYok: undefined })).toEqual(endReward([el], 0, { ...o, okeyMail: 50, okeyXp: 30 }));
    expect(endReward([el], 0, o).kp).toBeGreaterThan(0);
  });

  it('denetleyici alanı oyun sonu iletisinden okur, sonraki iletide yoksa düşürür', () => {
    let ver!: (m: ServerMsg) => void;
    const conn = { on: (f: typeof ver) => ((ver = f), () => {}), send: () => {} } as unknown as Connection;
    const durum = { view: new Game({ mode: 'solo', names: ['A', 'B', 'C', 'D'], seed: 7 }).state, online: [true, true, true, true] };
    const c = new OnlineController(conn, durum);
    expect(c.odulYok).toBeUndefined();
    ver({ t: 'state', events: [], ...durum, odulYok: true });
    expect(c.odulYok).toBe(true);
    ver({ t: 'state', events: [], ...durum });
    expect(c.odulYok).toBeUndefined();
  });

  it('bitmiş oyuna dönünce oyun kapanır, seri olduğu gibi kalır; başka oyuna dokunmaz', () => {
    const p = profile();
    p.openGame = 'o:bu';
    kopukOyunuKapat('o:baska');
    expect(p.openGame).toBe('o:bu');
    kopukOyunuKapat('o:bu');
    expect(p.openGame).toBeUndefined();
    expect(p.stats.winStreak).toBe(4);
  });
});
