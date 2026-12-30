import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type EslesmeEk, KadroAdlari, type MMClient, type MMServerMsg, Matchmaker, type RoomPlayer, checkNameText, eslesmeEkOku, kadroSec, nameKey } from '../src';

/** Kadrodaki adı bir hesap alırsa ad onundur, üye başka adla görünür. Adlar ve süreler örnektir. */
const TEMPO = { istek: [1, 2], yan: [1, 2], cek: [1, 2], ac: [1, 2], isle: [1, 2], ara: [1, 2], at: [1, 2], bak: [1, 2], hazir: [1, 2], cikis: [1, 2], hiz: [1, 1], kisi: 0, el: 0, uzun: [0, 1], an: [0, 1], son: 0, ust: 100 };
const ADLAR = ['Örnek A', 'Örnek B', 'Örnek C', 'Örnek D'];
const oku = (adlar = ADLAR) => eslesmeEkOku(JSON.stringify({ bekle: [5000, 5000], oran: 1, masalar: ['caylak'], hazir: [100, 3000], tempo: TEMPO }), JSON.stringify(adlar.map((ad, n) => [ad, '🦊', 0x336699, 'rack-ceviz', 'frame-yok', 3, 40, 10, 1, n])))!;
function kur(ek: EslesmeEk | null = oku(), alinmis: string[] = []) {
  const dizin = new Set(alinmis.map(nameKey));
  const bos = vi.fn(async (key: string) => !dizin.has(key));
  let now = 0;
  const adlar = new KadroAdlari(() => ek, bos, () => now);
  return { ek: ek!, adlar, bos, dizin, ileri: (ms: number) => (now += ms), al: (ad: string) => (dizin.add(nameKey(ad)), adlar.alindi(nameKey(ad))) };
}

describe('görünen ad', () => {
  it('ad alınınca üye benzer, kurallara uyan, boş bir ada geçer ve hep onda kalır', async () => {
    for (let i = 0; i < 40; i++) {
      const d = kur();
      await d.al('ÖRNEK a');
      const u = d.ek.kadro[0];
      const ad = d.adlar.ad(u)!;
      expect(ad).toMatch(/^Örnek/);
      expect(nameKey(ad)).not.toBe(nameKey('Örnek A'));
      expect(checkNameText(ad)).toMatchObject({ ok: true, name: ad });
      expect(ad).not.toMatch(/oyuncu/i);
      expect([d.adlar.bul(nameKey('Örnek A')), d.adlar.bul(nameKey(ad))?.ad]).toEqual([null, ad]);
      d.ileri(30 * 86_400_000);
      await d.adlar.denetle();
      expect(d.adlar.ad(u)).toBe(ad);
      expect(d.ek.kadro.slice(1).map((x) => d.adlar.ad(x))).toEqual(ADLAR.slice(1));
    }
  });

  it('sondaki sayı yığılmaz; yeni adı da alınırsa bir daha geçer; adlar kadroda tekil kalır', async () => {
    const d = kur(oku(['Deneme42', 'Örnek B', 'Örnek C']));
    const u = d.ek.kadro[0];
    const gorulen = new Set(['Deneme42']);
    for (let i = 0; i < 8; i++) {
      await d.al(d.adlar.ad(u)!);
      const ad = d.adlar.ad(u)!;
      expect(gorulen.has(ad)).toBe(false);
      expect(ad).toMatch(/^Deneme/);
      expect(ad).not.toMatch(/^Deneme42./);
      gorulen.add(ad);
    }
    const hepsi = kur(oku(['Örnek 1', 'Örnek 2', 'Örnek 3', 'Örnek 4']));
    await Promise.all(['Örnek 1', 'Örnek 2', 'Örnek 3', 'Örnek 4'].map(hepsi.al));
    const adlar = hepsi.ek.kadro.map((x) => hepsi.adlar.ad(x));
    expect(new Set(adlar.map((x) => nameKey(x!))).size).toBe(4);
  });

  it('önceden alınmış ad aramada bulunur; dizine günde bir bakılır, kayıt saklanıp geri yüklenir', async () => {
    const d = kur(oku(), ['Örnek B']);
    const kayit = vi.fn();
    d.adlar.onKayit = kayit;
    await d.adlar.denetle();
    const yeni = d.adlar.ad(d.ek.kadro[1])!;
    expect(yeni).not.toBe('Örnek B');
    const n = d.bos.mock.calls.length;
    await d.adlar.denetle();
    expect(d.bos).toHaveBeenCalledTimes(n);
    const e = kur(oku(), ['Örnek B']);
    e.adlar.kayit = JSON.parse(JSON.stringify(kayit.mock.lastCall![0]));
    expect(e.adlar.ad(e.ek.kadro[1])).toBe(yeni);
    d.ileri(25 * 3_600_000);
    await d.adlar.denetle();
    expect(d.bos.mock.calls.length).toBeGreaterThan(n);
  });

  it('dizine ulaşılamazsa ya da boş ad yoksa: üye alınmış adla oturmaz, sonra yeniden denenir', async () => {
    const d = kur();
    d.bos.mockRejectedValue(new Error('ulaşılamadı'));
    await d.al('Örnek A');
    await d.adlar.denetle();
    expect(d.adlar.ad(d.ek.kadro[0])).toBeNull();
    expect(d.adlar.ad(d.ek.kadro[1])).toBe('Örnek B'); // alındığı bilinmeyen ad kalır
    for (let i = 0; i < 20; i++) expect(kadroSec(d.ek, {}, 3, [], 0, Math.random, d.adlar)!.map((u) => u.ad)).not.toContain('Örnek A');
    d.bos.mockImplementation(async (k) => !d.dizin.has(k));
    await d.adlar.denetle();
    expect(d.adlar.ad(d.ek.kadro[0])).toMatch(/^Örnek/);
  });

  it('kadroda olmayan ad ve kapalı ayar: hiçbir şey olmaz', async () => {
    const d = kur();
    await d.al('Deneme');
    expect([d.adlar.kayit, d.bos.mock.calls]).toEqual([{}, []]);
    const k = kur(null);
    await k.al('Örnek A');
    await k.adlar.denetle();
    expect([k.adlar.kayit, k.adlar.bul(nameKey('Örnek A')), k.bos.mock.calls]).toEqual([{}, null, []]);
  });
});

describe('masada', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  function mm(ad: string[] = ADLAR, alinmis: string[] = []) {
    const d = kur(oku(ad), alinmis);
    const odalar: RoomPlayer[][] = [];
    const m = new Matchmaker(async (p) => (odalar.push(p), { code: `ODA${odalar.length}`, tickets: p.map((_, i) => `b${i}`) }), { acceptMs: 10_000, botFillMs: 30_000, minHumans: 2, tickMs: 500 }, () => Date.now(), () => d.ek);
    m.adlar = d.adlar;
    const ara = (name: string) => {
      const msgs: MMServerMsg[] = [];
      const c: MMClient = { send: (x) => void msgs.push(x) };
      m.handle(c, { t: 'queue', name, table: 'caylak' });
      const soru = () => msgs.filter((x): x is Extract<MMServerMsg, { t: 'match' }> => x.t === 'match').at(-1)?.seats.map((s) => s.name);
      return { c, msgs, soru };
    };
    return { ...d, m, ara, odalar };
  }

  it('açık soru ve kurulan masa değişmez, sonraki masada yeni ad görünür; adlar oda kapanınca boşa çıkar', async () => {
    const d = mm(ADLAR.slice(0, 3));
    const a = d.ara('Deneme 1');
    await vi.advanceTimersByTimeAsync(6000);
    const once = a.soru()!;
    expect([...once].sort()).toEqual(['Deneme 1', ...ADLAR.slice(0, 3)]);
    await d.al('Örnek A');
    d.m.handle(a.c, { t: 'accept' });
    await vi.advanceTimersByTimeAsync(4000);
    expect(a.soru()).toEqual(once);
    expect(d.odalar[0].map((p) => p.name)).toEqual(once);
    expect(JSON.stringify(d.odalar)).not.toContain('uyeler');

    const b = d.ara('Deneme 2');
    await vi.advanceTimersByTimeAsync(8000);
    expect(b.soru()).toBeUndefined(); // üyeler hâlâ masada
    d.m.birak('ODA1');
    await vi.advanceTimersByTimeAsync(1000);
    const yeni = d.adlar.ad(d.ek.kadro[0])!;
    expect([...b.soru()!].sort()).toEqual(['Deneme 2', 'Örnek B', 'Örnek C', yeni].sort());
    d.m.dispose();
  });

  it('adı alan oyuncunun masasına o üye yeni adıyla da oturmaz; önceden alınmış ad ilk masada bile görünmez', async () => {
    for (let i = 0; i < 15; i++) {
      const d = mm(ADLAR, ['Örnek A']);
      const a = d.ara('örnek a');
      await vi.advanceTimersByTimeAsync(6000);
      expect([...a.soru()!].sort()).toEqual(['Örnek B', 'Örnek C', 'Örnek D', 'örnek a']);
      d.m.dispose();
      const e = mm(ADLAR, ['Örnek A', 'Örnek B']);
      const b = e.ara('Deneme');
      await vi.advanceTimersByTimeAsync(6000);
      const s = b.soru()!;
      expect(new Set(s.map(nameKey)).size).toBe(4);
      expect(s).not.toContain('Örnek A');
      expect(s).not.toContain('Örnek B');
      e.m.dispose();
    }
  });
});
