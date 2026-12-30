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

import { Game, SIRA_BASKA_YER, type ServerMsg } from '@kut/core';
import { OnlineController } from '../src/controller';
import type { Connection } from '../src/net/connection';
import { endReward } from '../src/profile';
import { BILGI_EN_AZ_MS, BILGI_MS, bilgiSirasi } from '../src/view/gorevSirasi';

const yukle = async () => {
  vi.resetModules();
  return import('../src/sinirNotu');
};
/** İstanbul'da 30 Aralık 2026, 12.00 */
const OGLEN = Date.UTC(2026, 11, 30, 9);
const SAAT = 3_600_000;

beforeEach(() => depo.clear());

describe('günlük sınır metinleri', () => {
  it('onaylanan metinler harfi harfine', async () => {
    const { SINIR_METNI } = await yukle();
    expect(SINIR_METNI.pass).toBe('Bugün bu oyunlardan alabileceğin Pass puanı doldu. Yarın yeniden kazanırsın.');
    expect(SINIR_METNI.okey).toBe('Bugünkü okeyle bitirme ödülün doldu. Yarın yeniden kazanırsın.');
    expect(SIRA_BASKA_YER).toBe('Bu hesapla başka bir yerde maç aranıyor. Buradaki arama durdu.');
  });

  it('sunucu alanı göndermediyse (ayar kapalı, eski sunucu) metin yok, depoya bir şey yazılmaz', async () => {
    const m = await yukle();
    expect(m.sinirMetni('pass', undefined, OGLEN)).toBeNull();
    expect(m.sinirMetni('okey', undefined, OGLEN)).toBeNull();
    expect(depo.size).toBe(0);
  });

  it('gösterilince o gün yinelenmez, sayfa yenilense de; ertesi gün yeniden çıkar', async () => {
    let m = await yukle();
    expect(m.sinirMetni('pass', true, OGLEN)).toBe(m.SINIR_METNI.pass);
    expect(m.sinirMetni('pass', true, OGLEN)).toBe(m.SINIR_METNI.pass); // gösterilmedikçe hakkı durur
    m.sinirGoruldu('pass', OGLEN);
    expect(m.sinirMetni('pass', true, OGLEN + SAAT)).toBeNull();
    m = await yukle();
    expect(m.sinirMetni('pass', true, OGLEN + 11 * SAAT)).toBeNull();
    expect(m.sinirMetni('pass', true, OGLEN + 12 * SAAT)).toBe(m.SINIR_METNI.pass); // İstanbul'da gece yarısı
  });

  it('iki metin birbirinden bağımsız sayılır; bozuk kayıt metni engellemez', async () => {
    depo.set('kut-sinir', 'bozuk');
    const m = await yukle();
    m.sinirGoruldu('pass', OGLEN);
    expect(m.sinirMetni('okey', true, OGLEN)).toBe(m.SINIR_METNI.okey);
  });
});

describe('Pass bilgisi görev kartlarının sırasında', () => {
  it('görevler bitince çıkar, uzun durur; erken kapanırsa gösterilmiş sayılmaz', () => {
    const s = bilgiSirasi();
    s.ekle(['x']);
    expect(s.bak(0, false)).toBeNull(); // görev kartı duruyor
    expect(s.bak(4000, true)).toBe('x');
    expect(s.kalan(4000 + BILGI_EN_AZ_MS - 1)).toEqual(['x']);
    expect(s.kalan(4000 + BILGI_EN_AZ_MS)).toEqual([]);
    expect(s.bak(4000 + BILGI_MS - 1, true)).toBe('x');
    expect(s.bak(4000 + BILGI_MS, true)).toBeNull();
  });
});

describe('sunucudan gelen alanlar', () => {
  const kur = () => {
    let yolla!: (m: ServerMsg) => void;
    const conn = { on: (f: typeof yolla) => ((yolla = f), () => {}), send: () => {} } as unknown as Connection;
    const view = new Game({ mode: 'solo', names: ['A', 'B', 'C', 'D'], seed: 7 }).state;
    const c = new OnlineController(conn, { view, online: [true, true, true, true] });
    return { c, state: (x: object) => yolla({ t: 'state', view, events: [], online: [true, true, true, true], ...x } as ServerMsg) };
  };

  it('oyun sonu alanları okunur, sonraki durumda kalkar', () => {
    const { c, state } = kur();
    state({ okeyMail: 0, okeyXp: 50, passSinir: true, okeySinir: true });
    expect([c.passSinir, c.okeySinir]).toEqual([true, true]);
    state({});
    expect([c.passSinir, c.okeySinir]).toEqual([undefined, undefined]);
  });
});

describe('okey ödül kartı', () => {
  const el = { winner: 0, finishType: 'okey', scores: [0, 0, 0, 0] } as never;
  it('ayar kapalıyken kart bugünküyle aynı; açıkken yalnız sinir işareti eklenir', () => {
    const o = { online: true, okeyMail: 100, okeyXp: 50, botOkey: false };
    const kapali = endReward([el], 0, o);
    expect(kapali.card && 'sinir' in kapali.card).toBe(false);
    expect(endReward([el], 0, { ...o, okeySinir: undefined })).toEqual(kapali);
    expect(endReward([el], 0, { ...o, okeySinir: true })).toEqual({ ...kapali, card: { ...kapali.card, sinir: true } });
  });

  it('sınır KP bırakmadıysa kart yine açılır (XP kazanıldı)', () => {
    expect(endReward([el], 0, { online: true, okeyMail: 0, okeyXp: 50, okeySinir: true, botOkey: false }).card).toMatchObject({ kp: 0, xp: 50, sinir: true });
  });
});
