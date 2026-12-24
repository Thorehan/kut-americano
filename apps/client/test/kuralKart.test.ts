import { CONTRACTS, FULL_ORDER } from '@kut/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { kuralSayilari, kuralSayfalari } from '../src/view/kurallar';

/** Profil > Kurallar kartları. Ekran yok: yazılar, maske ve kaydırma sahte sahnede izlenir. */
vi.mock('phaser', () => ({ default: {} }));
type Yazi = { x: number; y: number; t: string; boy: number; kap: string };
const h = vi.hoisted(() => ({ yazilar: [] as { x: number; y: number; t: string; boy: number; kap: string }[] }));
vi.mock('../src/ui/text', () => ({
  txt: (_s: unknown, x: number, y: number, t: string, boy: number) => {
    const o = { x, y, t, boy, kap: '', width: t.length * boy * 0.6, setOrigin: () => o };
    h.yazilar.push(o);
    return o;
  },
  fitText: (o: Yazi, t: string) => ((o.t = t), o),
}));
const { kuralKartlari } = await import('../src/ui/kuralKart');

type P = { worldX: number; worldY: number; isDown: boolean };
const kur = (per: Parameters<typeof kuralSayilari>[0], ilk = 0) => {
  h.yazilar = [];
  const dinle: Record<string, (...a: unknown[]) => void> = {};
  const bitir: (() => void)[] = [];
  const cizer = (kutular: number[][] = []): object => new Proxy({}, { get: (_t, k) => (...a: number[]) => (k === 'fillRect' && kutular.push(a), cizer(kutular)) });
  const maske: number[][] = [];
  const list = { y: 0, setName: () => list, setMask: () => list, add: (o: Yazi) => void (o.kap = 'liste'), once: (_: string, f: () => void) => bitir.push(f) };
  const alan = { setOrigin: () => alan, setInteractive: () => alan, on: (k: string, f: () => void) => (dinle[k] = f) };
  const s = {
    add: { container: () => list, graphics: () => cizer(), zone: () => alan },
    make: { graphics: () => cizer(maske) },
    input: { on: (k: string, f: () => void) => (dinle[k] = f), off: (k: string) => delete dinle[k] },
  };
  const kaydi = vi.fn();
  kuralKartlari(s as never, { add: () => {} } as never, kuralSayilari(per), ilk, kaydi);
  const [, ust, , boy] = maske[0];
  return { list, dinle, kaydi, ust, alt: ust + boy, bitir: () => bitir.forEach((f) => f()) };
};
const per = () => Object.fromEntries(CONTRACTS.map((c, i) => [c.name, { played: 100 + i, opened: 50 + i, won: i }]));
const p = (worldY: number, worldX = 700): P => ({ worldX, worldY, isDown: true });

describe('kural sayıları', () => {
  it('oyundaki sırayla: 14 Çift Eli, 15 Elden Bitme; "Nasıl Oynanır" ile aynı', () => {
    const adlar = kuralSayilari({}).map((k) => k.ad);
    expect(adlar).toEqual(FULL_ORDER.map((i) => CONTRACTS[i].name));
    expect(adlar.slice(13)).toEqual(['Çift Eli', 'Elden Bitme']);
    expect(kuralSayfalari()[1].map((s) => s.bas)).toEqual(adlar.map((a, i) => `${i + 1}.  ${a}`));
  });

  it('sıra değişse de her sayı kendi kuralında kalır ve kayıt değişmez', () => {
    const kayit = per();
    const once = structuredClone(kayit);
    const l = kuralSayilari(kayit);
    expect(l).toHaveLength(CONTRACTS.length);
    for (const k of l) expect([k.oynadi, k.acti, k.bitirdi], k.ad).toEqual([once[k.ad].played, once[k.ad].opened, once[k.ad].won]);
    expect(kayit).toEqual(once);
  });

  it('oran bitirilen / oynanan; oynanmamışta "—"', () => {
    const l = kuralSayilari({ 'Çift Eli': { played: 3, opened: 2, won: 1 } });
    expect(l[13]).toEqual({ ad: 'Çift Eli', oynadi: 3, acti: 2, bitirdi: 1, oran: '%33' });
    expect(l[14].oran).toBe('—');
  });
});

describe('kural kartları', () => {
  let k: ReturnType<typeof kur>;
  beforeEach(() => (k = kur(per())));

  it('on beş kural, her kartta üç sayı ve oran; en küçük yazı 19 birimden küçük değil', () => {
    const t = h.yazilar.map((o) => o.t);
    for (const s of kuralSayilari(per())) expect(t.some((x) => x.endsWith(`. ${s.ad}`)), s.ad).toBe(true);
    for (const ad of ['Oynadın', 'Açtın', 'Bitirdin']) expect(t.filter((x) => x === ad)).toHaveLength(15);
    expect(Math.min(...h.yazilar.map((o) => o.boy))).toBeGreaterThanOrEqual(19);
    expect(t.some((x) => x.startsWith('Henüz'))).toBe(false);
  });

  it('parmakla kayar, uçlarda durur; sonda son kart bütünüyle görünür', () => {
    k.dinle.pointerdown(p(600));
    k.dinle.pointermove(p(500));
    expect(k.list.y).toBe(-100);
    expect(k.kaydi).toHaveBeenLastCalledWith(100);
    k.dinle.pointermove(p(-5000));
    const son = Math.max(...h.yazilar.map((o) => o.y)) + k.list.y;
    expect(son + 10).toBeLessThan(k.alt);
    expect(son).toBeGreaterThan(k.alt - 60);
    k.dinle.pointermove(p(9000));
    expect(k.list.y + 0).toBe(0);
    k.dinle.pointerup();
    k.dinle.pointermove(p(300));
    expect(k.list.y + 0).toBe(0);
  });

  it('yeniden çizilince kaldığı yerden sürer; kapanınca dinleme biter', () => {
    k = kur(per(), 250);
    expect(k.list.y).toBe(-250);
    k.bitir();
    expect([k.dinle.pointermove, k.dinle.pointerup, k.dinle.pointerupoutside]).toEqual([undefined, undefined, undefined]);
  });

  it('hiç oynanmamışken yazı listenin altında, kartlara binmez', () => {
    k = kur({});
    const y = h.yazilar.find((o) => o.t === 'Henüz el oynamadın, oynadıkça burası dolar.')!;
    expect(y.kap).toBe('');
    expect(y.y - y.boy / 2).toBeGreaterThan(k.alt);
    k.dinle.pointerdown(p(600));
    k.dinle.pointermove(p(-5000));
    expect(Math.max(...h.yazilar.filter((o) => o.kap).map((o) => o.y)) + k.list.y + 10).toBeLessThan(k.alt);
  });
});
