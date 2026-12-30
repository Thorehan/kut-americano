import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EslesmeEk, KadroDefteri, MMClient, MMServerMsg, MasaId, Matchmaker, RoomPlayer, cleanCard, eslesmeEkOku, kadroKarti, kadroOyuncusu, kadroSec, kadroSerisi } from '../src';

/** Eşleşme kadrosu ayarı ve eşleştirmesi. Buradaki adlar ve süreler örnektir. */

const TEMPO = { istek: [1, 2], yan: [1, 2], cek: [1, 2], ac: [1, 2], isle: [1, 2], ara: [1, 2], at: [1, 2], bak: [1, 2], hazir: [1, 2], cikis: [1, 2], hiz: [1, 1], kisi: 0, el: 0, uzun: [0, 1], an: [0, 1], son: 0, ust: 100 };
const EK = { bekle: [5000, 5000], oran: 1, masalar: ['caylak'], hazir: [100, 3000], tempo: TEMPO };
const satir = (n: number) => [`Örnek ${n}`, '🦊', 0x336699, 'rack-ceviz', 'frame-yok', 3, 40, 10, 1, n % 16];
const KADRO = Array.from({ length: 7 }, (_, i) => satir(i + 1));
const oku = (ek: object = {}, kadro: unknown = KADRO) => eslesmeEkOku(JSON.stringify({ ...EK, ...ek }), JSON.stringify(kadro));

describe('ayarın okunması', () => {
  it('ikisi de geçerliyse açılır', () => {
    expect(oku()?.kadro).toHaveLength(7);
    expect(oku()?.artis).toBeNull();
  });

  it('biri yoksa ya da bozuksa tamamı kapalı', () => {
    expect(eslesmeEkOku(undefined, JSON.stringify(KADRO))).toBeNull();
    expect(eslesmeEkOku(JSON.stringify(EK), '')).toBeNull();
    expect(eslesmeEkOku('{', JSON.stringify(KADRO))).toBeNull();
    for (const x of [{ bekle: [2, 1] }, { oran: 2 }, { masalar: ['yok'] }, { masalar: ['caylak', 'usta'] }, { masalar: undefined }, { tempo: {} }, { hazir: 5 }, { artis: [1, 0.2, 10] }, { artis: [1, 2, 10], basla: '2026-01-01' }]) expect(oku(x), JSON.stringify(x)).toBeNull();
    const bozuk = (i: number, v: unknown) => [...KADRO.slice(1), satir(1).map((x, k) => (k === i ? v : x))];
    for (const [i, v] of [[0, ''], [0, 'Örnek 2'], [0, 'örnek 2'], [0, 'x'.repeat(17)], [0, 'admin'], [1, '🤖'], [1, '👳'], [2, -1], [3, 'yok'], [4, 'yok'], [5, 0], [7, 41], [9, 16]] as const) expect(oku({}, bozuk(i, v)), `${i} ${v}`).toBeNull();
    expect(oku({}, KADRO.slice(0, 2))).toBeNull();
  });

  it('kartta oyuncu kartının bütün alanları var; taş, arka ve örtü isteğe bağlı', () => {
    const kart = (...ek: unknown[]) => {
      const e = oku({}, [[...satir(1), ...ek], ...KADRO.slice(1)]);
      return e && kadroOyuncusu(e.kadro[0], null, 0).card!;
    };
    expect(Object.keys(kart()!).sort()).toEqual(['back', 'badges', 'felt', 'frame', 'games', 'level', 'rack', 'tile', 'wins']);
    expect(kart()).toMatchObject({ tile: 'tile-klasik', back: 'back-cini', felt: 'felt-yesil' });
    expect(kart('tile-cini', 'back-cini', 'felt-turkuaz')).toMatchObject({ tile: 'tile-cini', felt: 'felt-turkuaz' });
    for (const ek of [['yok'], ['tile-cini', 'yok'], ['tile-cini', 'back-cini', 'yok'], ['tile-cini', 'back-cini', 'felt-yesil', 1]]) expect(kart(...ek), ek.join()).toBeNull();
  });

  it('kart geçerli; istatistik aynı gün aynı, hiç azalmaz', () => {
    const ek = oku({ artis: [1.5, 0.25, 10], basla: '2026-01-01' })!;
    const gun = (n: number, saat = 0) => kadroOyuncusu(ek.kadro[0], ek.artis, Date.parse('2026-01-01') + n * 86_400_000 + saat * 3_600_000).card!;
    expect(gun(-5)).toMatchObject({ level: 3, games: 40, wins: 10 });
    expect(gun(10, 1)).toEqual(gun(10, 23));
    let once = gun(0);
    for (let n = 1; n < 200; n++) {
      const c = gun(n);
      expect(cleanCard(c)).toEqual(c);
      expect(c.games >= once.games && c.wins >= once.wins && c.level >= once.level && c.wins <= c.games).toBe(true);
      once = c;
    }
    expect(once.games).toBeGreaterThan(40);
  });
});

describe('galibiyet serisi', () => {
  const GUN = 86_400_000;
  const bas = Date.parse('2026-02-01');
  const ayar = (seri?: string, artis: number[] = [3, 0.4, 10]) => eslesmeEkOku(JSON.stringify({ ...EK, artis, basla: '2026-01-01' }), JSON.stringify(KADRO), seri)!;

  it('gün yoksa ya da bozuksa yalnız seri yok; artış yoksa da yok', () => {
    for (const x of [undefined, '', 'yarın', '2026-2-1', '2026-13-01']) {
      const ek = ayar(x);
      expect(ek.kadro).toHaveLength(7);
      expect('seri' in kadroOyuncusu(ek.kadro[0], ek.artis, bas + 90 * GUN)).toBe(false);
    }
    const ek = eslesmeEkOku(JSON.stringify(EK), JSON.stringify(KADRO), '2026-02-01')!;
    expect('seri' in kadroOyuncusu(ek.kadro[0], ek.artis, bas)).toBe(false);
  });

  it('sıfırdan başlar, aynı gün aynıdır, en yüksek azalmaz ve galibiyet artışını geçmez; ad değişse de sürer', () => {
    const ek = ayar('2026-02-01');
    const kazandi = new Set<number>();
    for (const u of ek.kadro) {
      const ilk = kadroOyuncusu(u, ek.artis, bas).card!.wins;
      expect(kadroSerisi(u, ek.artis, bas - 5 * GUN)).toEqual({ simdi: 0, en: 0 });
      expect(kadroSerisi(u, ek.artis, bas + GUN - 1)).toEqual({ simdi: 0, en: 0 });
      let en = 0;
      for (let g = 1; g < 120; g++) {
        const s = kadroSerisi(u, ek.artis, bas + g * GUN)!;
        expect(kadroSerisi(u, ek.artis, bas + (g + 1) * GUN - 1)).toEqual(s);
        expect(s.en >= en && s.simdi <= s.en && s.en <= kadroOyuncusu(u, ek.artis, bas + g * GUN).card!.wins - ilk).toBe(true);
        en = s.en;
      }
      expect(en).toBeGreaterThan(1);
      kazandi.add(kadroSerisi(u, ek.artis, bas + 50 * GUN)!.simdi);
      expect(kadroSerisi({ ...u, ad: 'Başka Ad', asil: u.ad }, ek.artis, bas + 60 * GUN)).toEqual(kadroSerisi(u, ek.artis, bas + 60 * GUN));
    }
    expect(kazandi.size).toBeGreaterThan(1);
  });

  it('arkadaş kartında da aynı', () => {
    const ek = ayar('2026-02-01');
    const an = bas + 80 * GUN;
    const s = kadroSerisi(ek.kadro[0], ek.artis, an)!;
    const k = kadroKarti(ek, ek.kadro[0], an);
    expect([k.seri ?? 0, k.enSeri ?? 0]).toEqual([s.simdi, s.en]);
  });
});

describe('ad seçimi', () => {
  it('masadaki oyuncunun adı ve meşgul ad seçilmez; yetmezse null', () => {
    const ek = oku()!;
    const defter: KadroDefteri = { 'Örnek 1': { son: 5, bitis: 100 }, 'Örnek 2': { son: 5, bitis: 9 } };
    for (let i = 0; i < 50; i++) {
      const adlar = kadroSec(ek, defter, 3, ['ÖRNEK 3'], 10, Math.random)!.map((u) => u.ad);
      expect(new Set(adlar).size).toBe(3);
      expect(adlar).not.toContain('Örnek 1');
      expect(adlar).not.toContain('Örnek 3');
    }
    expect(kadroSec(ek, Object.fromEntries(KADRO.slice(0, 5).map((s) => [s[0], { son: 1, bitis: 100 }])), 3, [], 10, Math.random)).toBeNull();
  });
});

class FakeMM implements MMClient {
  msgs: MMServerMsg[] = [];
  send(m: MMServerMsg) {
    this.msgs.push(JSON.parse(JSON.stringify(m)));
  }
  last<T extends MMServerMsg['t']>(t: T) {
    return this.msgs.filter((m): m is Extract<MMServerMsg, { t: T }> => m.t === t).at(-1);
  }
}

describe('eşleştirme', () => {
  let mm: Matchmaker;
  let odalar: { players: RoomPlayer[]; args: number }[];
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    mm.dispose();
    vi.useRealTimers();
  });
  const kur = (ek: EslesmeEk | null) => {
    odalar = [];
    mm = new Matchmaker(
      async (...a) => {
        odalar.push({ players: a[0], args: a.length });
        return { code: `OD${odalar.length}`, tickets: a[0].map((_, i) => `t${i}`) };
      },
      { acceptMs: 10_000, botFillMs: 30_000, minHumans: 2, tickMs: 1000 },
      undefined,
      () => ek,
    );
  };
  const ara = (name: string, table: MasaId = 'caylak') => {
    const c = new FakeMM();
    mm.handle(c, { t: 'queue', name, table });
    return c;
  };

  it('tek oyuncu: süre dolunca boş koltuklar kadrodan dolar, sırayla hazır olurlar, masa kurulur', async () => {
    kur(oku());
    const c = ara('Ayşe');
    await vi.advanceTimersByTimeAsync(4000);
    expect(c.last('match')).toBeUndefined();
    expect(c.last('queued')!.waiting).toBe(1);
    await vi.advanceTimersByTimeAsync(1001);
    const ilk = c.last('match')!;
    expect(ilk.seats).toHaveLength(4);
    expect(ilk.seats.map((s) => s.accepted)).toEqual([null, null, null, null]);
    expect(JSON.stringify(c.msgs)).not.toMatch(/bot|🤖|kadro/i);
    mm.handle(c, { t: 'accept' });
    expect(odalar).toHaveLength(0); // öbürleri henüz hazır değil
    await vi.advanceTimersByTimeAsync(3001);
    const sayilar = new Set(c.msgs.flatMap((m) => (m.t === 'match' ? [m.seats.filter((s) => s.accepted).length] : [])));
    expect([...sayilar]).toEqual([0, 1, 2, 3, 4]);
    expect(odalar).toHaveLength(1);
    expect(odalar[0].args).toBe(4);
    expect(odalar[0].players.map((p) => p.kadro !== undefined)).toEqual([false, true, true, true]);
    expect(c.last('matchReady')).toEqual({ t: 'matchReady', code: 'OD1', ticket: 't0' });
  });

  it('gerçek oyuncular önceliklidir: dört kişi olunca hemen, kadrosuz kurulur', async () => {
    kur(oku());
    const cs = ['A', 'B', 'C', 'D'].map((n) => ara(n));
    cs.forEach((c) => mm.handle(c, { t: 'accept' }));
    await vi.advanceTimersByTimeAsync(0);
    expect(odalar[0]).toMatchObject({ args: 3 });
    expect(odalar[0].players.every((p) => p.kadro === undefined)).toBe(true);
  });

  it('ad oda kapanana kadar başka masada görünmez; oda kapanınca boşa çıkar', async () => {
    kur(oku());
    const mac = async (n: string) => {
      const c = ara(n);
      await vi.advanceTimersByTimeAsync(5001);
      if (!c.last('match')) return null;
      mm.handle(c, { t: 'accept' });
      await vi.advanceTimersByTimeAsync(3001);
      return odalar.at(-1)!.players.slice(1).map((p) => p.name);
    };
    const bir = (await mac('A'))!;
    const iki = (await mac('B'))!;
    expect(new Set([...bir, ...iki]).size).toBe(6);
    expect(await mac('C')).toBeNull(); // boşta bir ad kaldı: eski kural (tek kişi eşleşmez)
    mm.birak('OD1');
    await vi.advanceTimersByTimeAsync(1001);
    expect(mm.pending).toHaveLength(1);
  });

  it('oyuncu reddederse adlar boşa çıkar; kabul etmezse sıradan çıkar', async () => {
    kur(oku());
    const c = ara('A');
    await vi.advanceTimersByTimeAsync(5001);
    expect(Object.values(mm.defter).filter((x) => x.bitis)).toHaveLength(3);
    mm.handle(c, { t: 'decline' });
    expect(Object.values(mm.defter).filter((x) => x.bitis)).toHaveLength(0);
    const d = ara('B');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(d.last('matchFailed')).toMatchObject({ requeued: false });
    expect(odalar).toHaveLength(0);
  });

  it('listede olmayan masada, oran seçmediğinde ya da ayar kapalıyken eski kural sürer', async () => {
    for (const [ek, masa] of [[oku(), 'esnaf'], [oku({ oran: 0, masalar: ['caylak'] }), 'caylak'], [null, 'caylak']] as const) {
      kur(ek);
      const tek = ara('A', masa);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(tek.last('match')).toBeUndefined();
      mm.dispose();
    }
    kur(null);
    const [a, b] = [ara('A'), ara('B')];
    await vi.advanceTimersByTimeAsync(31_000);
    expect(a.last('match')!.seats.slice(2)).toEqual(Array(2).fill({ name: 'Bot', avatar: '🤖', accepted: true, bot: true }));
    for (const c of [a, b]) mm.handle(c, { t: 'accept' });
    await vi.advanceTimersByTimeAsync(0);
    expect(odalar[0]).toMatchObject({ args: 3 });
    expect(odalar[0].players).toHaveLength(2);
    expect(mm.defter).toEqual({});
  });
});
