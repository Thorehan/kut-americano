import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DAVET_H, DAVET_Y } from '../src/view/davetKarti';
import { SERIT, SERIT_ORTA, seritYerlesim } from '../src/view/altSerit';

const YAZI = [58, 110, 80, 80, 72, 83]; // Profil … Kurallar (20 boy)
const oku = (f: string) => readFileSync(join(__dirname, '../src', f), 'utf8');

describe('ana menü alt şeridi', () => {
  it('ekranın ortasında; üst ve alt boşluk dengeli', () => {
    expect(SERIT.x + SERIT.w / 2).toBe(640);
    const ust = SERIT.y - 520; // yan kartların altı
    const alt = 720 - SERIT.y - SERIT.h;
    expect(Math.abs(ust - alt)).toBeLessThanOrEqual(6);
    expect(SERIT_ORTA).toBe(622);
  });

  it('öğelerin arası eşit, iki uçtaki pay eşit, şeridin dışına çıkmaz', () => {
    const y = seritYerlesim(YAZI);
    expect(y).toHaveLength(6);
    const bas = (i: number) => y[i].dugme - SERIT.dugmeW / 2;
    const son = (i: number) => y[i].yazi + YAZI[i];
    const ara = y.slice(1).map((_, i) => bas(i + 1) - son(i));
    for (const a of ara) expect(a).toBeCloseTo(ara[0], 5);
    expect(ara[0]).toBeGreaterThan(24);
    expect(bas(0) - SERIT.x).toBeCloseTo(SERIT.x + SERIT.w - son(5), 5);
  });

  it('dokunma alanı simge ve yazıyı kaplar, eskisinden küçük değil, komşuya binmez', () => {
    const y = seritYerlesim(YAZI);
    y.forEach((o, i) => {
      expect(o.sol).toBeLessThan(o.dugme - SERIT.dugmeW / 2);
      expect(o.sag).toBeGreaterThan(o.yazi + YAZI[i]);
      expect(o.sag - o.sol).toBeGreaterThanOrEqual(88);
      if (i) expect(o.sol).toBeGreaterThanOrEqual(y[i - 1].sag - 0.001);
    });
    expect(SERIT.dokunH).toBeGreaterThanOrEqual(88);
  });

  it('çağrı kartı ve bildirim yığını şeride binmez', () => {
    const alan = SERIT_ORTA - SERIT.dokunH / 2; // dokunma alanının üstü
    expect(DAVET_Y + DAVET_H).toBeLessThanOrEqual(alan);
    const n = oku('ui/notice.ts');
    const say = (ad: string) => Number(new RegExp(`const ${ad} = (\\d+);`).exec(n)![1]);
    expect(say('PILE_TOP') + say('PILE_MAX_H')).toBeLessThanOrEqual(SERIT.y - 4);
  });

  it('davetle gelenin şeridi panelin tam ortasında; öğeleri yarıdan kesmez', () => {
    const r = oku('ui/referral.ts');
    expect(r).toContain('const cy = SERIT_ORTA;');
    expect(Number(/const H = (\d+);/.exec(r)![1])).toBeLessThanOrEqual(SERIT.h);
    // ortadaki dört öğeyi tam örter, iki uçtakine değmez
    const w = Number(/const W = (\d+);/.exec(r)![1]);
    const y = seritYerlesim(YAZI);
    const yarim = SERIT.dugmeW / 2;
    expect(640 - w / 2).toBeLessThan(y[1].dugme - yarim);
    expect(640 - w / 2).toBeGreaterThan(y[0].yazi + YAZI[0]);
    expect(640 + w / 2).toBeGreaterThan(y[4].yazi + YAZI[4]);
    expect(640 + w / 2).toBeLessThan(y[5].dugme - yarim);
  });

  it('altı öğe aynı sırada', () => {
    const m = oku('scenes/MenuScene.ts');
    const b = m.slice(m.indexOf('private buildDock()'), m.indexOf('private startTutorial('));
    expect([...b.matchAll(/label: '([^']+)'/g)].map((x) => x[1])).toEqual(['Profil', 'Arkadaşlar', 'Görevler', 'Rozetler', 'Mağaza', 'Kurallar']);
  });
});

describe('"Nasıl Oynanır" öğreticiyi bitirene kendiliğinden açılmaz', () => {
  const kutu = new Map<string, string>();
  beforeEach(() => {
    kutu.clear();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kutu.get(k) ?? null, setItem: (k: string, v: string) => void kutu.set(k, v), removeItem: (k: string) => void kutu.delete(k) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('bitirme bu cihazdan ya da hesaptaki rozetten anlaşılır', async () => {
    const { ogreticiBitti } = await import('../src/ustaIpucu');
    const { profile } = await import('../src/profile');
    const eski = [...profile().badges];
    profile().badges = eski.filter((x) => x !== 'tutorial');
    expect(ogreticiBitti()).toBe(false);
    kutu.set('kut-tutorial-done', '1');
    expect(ogreticiBitti()).toBe(true);
    kutu.clear();
    profile().badges = [...eski, 'tutorial'];
    expect(ogreticiBitti()).toBe(true);
    profile().badges = eski;
  });

  it('menü açılışı bu koşula bakar', () => {
    expect(oku('scenes/MenuScene.ts')).toContain("load('kut-seen-howto') !== '1' && !ogreticiBitti()");
  });
});
