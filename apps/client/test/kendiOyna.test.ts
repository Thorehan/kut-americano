import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, type Rollup } from 'vite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/tutorial', () => ({ setupTutorialGame: () => {}, tutorialBotAction: () => null }));
vi.mock('../src/savegame', () => ({ writeSave: () => {} }));

import type { Action } from '@kut/core';
import { LocalController } from '../src/controller';
import { basla } from '../src/kendiOyna';

const SRC = resolve(__dirname, '../src');
const SATIR = "if (import.meta.env.VITE_KENDI_OYNA) void import('./kendiOyna').then((m) => m.basla(game));";

type Dugme = { active: boolean; isEnabled: boolean; label: { text: string }; getData: () => undefined; emit: (o: string) => void };
const dugme = (text: string, fn: () => void): Dugme => {
  let basili = false;
  return { active: true, isEnabled: true, label: { text }, getData: () => undefined, emit: (o) => (o === 'pointerdown' ? (basili = true) : basili && fn()) };
};

/** Menü ve masa sahnelerinin küçük eşi: pencereler ve düğmeler sahte, oyun ve botlar gerçek. */
function sahte(o: { pencereYok?: boolean; reddet?: number } = {}) {
  const acik = new Set(['menu']);
  const izler: string[] = [];
  let ret = o.reddet ?? 0;
  const usta = { active: true, getData: (k: string) => (k === 'ustaKapat' ? () => ((usta.active = false), izler.push('usta')) : undefined) };
  const gizlilik = dugme('Okudum, devam', () => ((gizlilik.active = false), izler.push('gizlilik')));
  const masa = {
    ctrl: undefined as LocalController | undefined,
    overlayKind: 'none',
    dealBusy: false,
    children: { list: [] as unknown[] },
    ac(tur: string, ...d: Dugme[]) {
      masa.overlayKind = tur;
      masa.children.list = d.length ? [{ active: true, getData: () => undefined, list: d }] : [];
    },
    humanAct(a: Action) {
      izler.push(a.type);
      const err = masa.ctrl!.act(ret-- > 0 ? { type: 'discard', tileId: -1 } : a);
      masa.esle();
      return !err;
    },
    /** Sahnenin `sync`i: el sonu, istek ve sonuç pencereleri. */
    esle() {
      const s = masa.ctrl!.game.state;
      if (s.phase === 'claim' && s.claim!.queue[0] === 0) return masa.ac('claim');
      if (s.phase === 'roundOver' && !o.pencereYok) return masa.ac('round', dugme('Sonraki El', () => masa.humanAct({ type: 'nextRound' })));
      if (s.phase === 'gameOver') return masa.ac('round', dugme('Sonuçlar', () => masa.ac('final', dugme('Tablo', () => {}))));
      masa.ac('none');
    },
  };
  const menu = {
    children: { list: [gizlilik, usta] },
    scene: {
      start: (ad: string, v: { mode: 'solo'; length: 'short' }) => {
        izler.push(`${ad} ${v.mode} ${v.length}`);
        acik.delete('menu');
        acik.add('table');
        masa.ctrl = new LocalController({ ...v, seed: 5 });
        masa.ctrl.onChange(() => masa.esle());
        masa.ctrl.start();
      },
    },
  };
  const game = { scene: { isActive: (k: string) => acik.has(k), getScene: (k: string) => (k === 'menu' ? menu : masa) } };
  return { game: game as never, masa, izler, acik };
}

interface Durum { surum: number; durum: string; asama: string; el: number; toplamEl: number; hamle: number; hatalar: string[] }

describe('kendi kendine oynama (yalnız deneme derlemesi)', () => {
  const dinle: Record<string, (e: unknown) => void> = {};
  const durum = () => (globalThis as unknown as { window: { __kutOyna: Durum } }).window.__kutOyna;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { addEventListener: (ad: string, fn: (e: unknown) => void) => (dinle[ad] = fn) });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  /** Oynatıcının kendi adımıyla (250 ms) ilerler: koşul sağlandığı anda durur. */
  const ilerle = (sart: () => boolean, enCokSn = 1800) => {
    for (let i = 0; i < enCokSn * 4 && !sart(); i++) vi.advanceTimersByTime(250);
  };

  it('pencereleri geçer, Kısa oyunu sonuna kadar oynar, Sonuçlar göründükten sonra biter', () => {
    const { game, masa, izler } = sahte();
    basla(game);
    expect(durum()).toEqual({ surum: 1, durum: 'basliyor', asama: 'aciliyor', el: 0, toplamEl: 0, hamle: 0, hatalar: [] });
    const evreler = new Set<string>();
    ilerle(() => (evreler.add(durum().asama), masa.overlayKind === 'final'));
    expect(izler.slice(0, 3)).toEqual(['gizlilik', 'usta', 'table solo short']);
    expect(durum().durum).toBe('oynuyor');
    vi.advanceTimersByTime(3000);
    expect(durum().durum).toBe('oynuyor');
    vi.advanceTimersByTime(1500);
    const d = durum();
    expect(d).toMatchObject({ durum: 'bitti', asama: 'sonuc', hatalar: [] });
    expect(d.toplamEl).toBeGreaterThan(1);
    expect(d.el).toBe(d.toplamEl);
    expect(d.hamle).toBeGreaterThan(d.toplamEl * 8);
    expect(izler.filter((x) => x === 'nextRound')).toHaveLength(d.toplamEl - 1);
    for (const e of ['gizlilik', 'karsilama', 'menu', 'masa', 'elSonu']) expect(evreler, e).toContain(e);
    expect(JSON.parse(JSON.stringify(d))).toEqual(d);
    masa.ctrl!.destroy();
  });

  it('reddedilen hamle yazılır, yedek hamleyle oyun sürer', () => {
    const { game, masa } = sahte({ reddet: 1 });
    basla(game);
    ilerle(() => durum().hatalar.length > 0 && durum().hamle > 12);
    expect(durum().hamle).toBeGreaterThan(12);
    expect(durum().hatalar).toHaveLength(1);
    expect(durum().hatalar[0]).toMatch(/^Hamle reddedildi: koltuk 0/);
    masa.ctrl!.destroy();
  });

  it('el sonu penceresi açılmazsa yazılır ve sonraki ele geçilir; masa kapanırsa koşu hatayla biter', () => {
    const { game, masa, acik } = sahte({ pencereYok: true });
    basla(game);
    ilerle(() => durum().hatalar.length > 0);
    expect(durum().hatalar).toEqual(['El sonu penceresi açılmadı: el 1']);
    ilerle(() => durum().asama === 'masa', 5);
    expect(durum().durum).toBe('oynuyor');
    acik.delete('table');
    vi.advanceTimersByTime(500);
    expect(durum()).toMatchObject({ durum: 'hata' });
    masa.ctrl!.destroy();
  });

  it('sayfa hataları en çok 20 ve 300 harf yazılır; sunucuya ulaşılamaması yazılmaz', () => {
    basla(sahte().game);
    dinle.unhandledrejection({ reason: new TypeError('Failed to fetch') });
    expect(durum().hatalar).toEqual([]);
    dinle.error({ error: new Error('x'.repeat(400)), lineno: 3, colno: 7 });
    expect(durum().hatalar[0]).toHaveLength(300);
    for (let i = 0; i < 30; i++) dinle.unhandledrejection({ reason: 'bozuk' });
    expect(durum().hatalar).toHaveLength(20);
  });
});

describe('yayın derlemesinde bulunmaz', () => {
  const dosyalar = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? dosyalar(join(d, f)) : f.endsWith('.ts') ? [join(d, f)] : []));

  it('tek giriş main.ts satırıdır; koşul yalnız derleme bayrağıdır', () => {
    const main = readFileSync(join(SRC, 'main.ts'), 'utf8');
    expect(main.split(SATIR)).toHaveLength(2);
    const gecen = dosyalar(SRC).filter((f) => /kendiOyna|KENDI_OYNA|__kutOyna/.test(readFileSync(f, 'utf8')));
    expect(gecen.map((f) => f.slice(SRC.length + 1)).sort()).toEqual(['kendiOyna.ts', 'main.ts']);
  });

  /** main.ts'teki satırın kendisi, yayındaki küçültmeyle derlenir. */
  const derle = async (bayrak?: string) => {
    if (bayrak) vi.stubEnv('VITE_KENDI_OYNA', bayrak);
    else delete process.env.VITE_KENDI_OYNA;
    try {
      const r = (await build({
        configFile: false,
        root: SRC,
        mode: 'production',
        logLevel: 'silent',
        build: { write: false, rollupOptions: { input: 'sanal-giris' } },
        plugins: [{ name: 'sanal-giris', resolveId: (id) => (id === 'sanal-giris' ? join(SRC, 'sanal-giris.ts') : null), load: (id) => (id.endsWith('sanal-giris.ts') ? `const game = (window as any).oyun;\nconsole.log('giris');\n${SATIR}` : null) }],
      })) as Rollup.RollupOutput;
      return r.output.map((x) => (x.type === 'chunk' ? x.code : String(x.source)));
    } finally {
      vi.unstubAllEnvs();
    }
  };

  it('bayrak yokken satır da dosya da pakette yok; bayrakla var', async () => {
    const yok = await derle();
    expect(yok).toHaveLength(1);
    expect(yok[0]).toContain('giris');
    expect(yok[0]).not.toMatch(/__kutOyna|KENDI_OYNA|kendiOyna|import\(/);
    const varMi = await derle('1');
    expect(varMi.length).toBeGreaterThan(1);
    expect(varMi.join('\n')).toContain('__kutOyna');
  });
});
