import { afterEach, describe, expect, it } from 'vitest';
import {
  PASS,
  PASS_THEMES,
  type PassView,
  freeReward,
  type AccountRecord,
  type Client,
  type KutuOyun,
  type ParcaAyar,
  type ParcaData,
  type ParcaDerece,
  type ParcaKutu,
  type ParcaOp,
  type ParcaView,
  PARCA_DERECE,
  PARCA_ESYA,
  PARCA_GEREK,
  PARCA_TABAN,
  Room,
  accountRequest,
  createAccount,
  emptyPass,
  kutuAc,
  memoryAccounts,
  mulberry32,
  newAccountCredentials,
  oyunKutusu,
  parcaAyarOf,
  parcaCaps,
  parcaDeger,
  parcaNumaralari,
  parcaOpOf,
  parcaRequest,
  passOf,
  postaDrop,
  postaTake,
  secretMatches,
} from '../src';

// Deneme değerleri: gerçek sunucu ayarı değildir (o depoda durmaz).
const DEGER = {
  dagilim: { seyrek: 60, nadir: 30, efsane: 10 },
  tekrar: 10,
  kp: { seyrek: 50, nadir: 200, efsane: 500 },
  acik: { seyrek: 2, nadir: 1, efsane: 1 },
  sira: [100, 100, 100, 100],
  gunluk: 2,
  bekleyen: 4,
  gunAra: 6,
  fiyat: 800,
  hafta: 1,
};
const env = (over: object = {}, PARCA = '1', PARCA_KUTU = '1') => ({ PARCA, PARCA_KUTU, PARCA_AYAR: JSON.stringify({ ...DEGER, ...over }) });
const ayar = (over: object = {}, PARCA = '1', PARCA_KUTU = '1', kayit = false): ParcaAyar => parcaAyarOf(env(over, PARCA, PARCA_KUTU), kayit)!;
const A = ayar();
const TAM = (1 << PARCA_GEREK) - 1;
const HAVUZ = (d: ParcaDerece) => Object.keys(PARCA_ESYA).filter((id) => PARCA_ESYA[id] === d);
const HOUR = 3_600_000;
const NOW = Date.UTC(2027, 0, 13, 9);

async function hesap(over: Partial<AccountRecord> = {}, now = NOW - 1000 * HOUR) {
  const acc = memoryAccounts();
  const { id, secret } = newAccountCredentials();
  const store = acc.store(id);
  await createAccount(store, id, secret, now);
  await store.save({ ...(await store.load())!, ...over });
  const rec = async () => (await store.load())!;
  const iste = (op: ParcaOp, body: unknown = {}, a: ParcaAyar | null = A, at = NOW, rand = mulberry32(5)) => parcaRequest(store, secret, op, body, a, secretMatches, at, rand);
  const al = (a: ParcaAyar | null = A, body: unknown = { posta: 1, parca: 1 }, at = NOW) => accountRequest(store, 'get', secret, body, at, undefined, undefined, undefined, a);
  const yaz = async (profile: object, a: ParcaAyar | null = A, at = NOW) => accountRequest(store, 'put', secret, { profile, baseRev: (await rec()).rev }, at, undefined, undefined, undefined, a);
  return { store, secret, id, rec, iste, al, yaz };
}
const TESTER = { redeemed: ['test'] };
const view = (r: { body: unknown }) => (r.body as { parca: ParcaView }).parca;

describe('ayar', () => {
  it('yalnız tam ve doğru ayarla açılır', () => {
    expect(parcaAyarOf({}, false)).toBeNull();
    expect(parcaAyarOf({ PARCA: '1' }, false)).toBeNull();
    expect(parcaAyarOf({ ...env(), PARCA: '0' }, false)).toBeNull();
    expect(parcaAyarOf({ ...env(), PARCA_AYAR: '{bozuk' }, false)).toBeNull();
    expect(A).toMatchObject({ mod: 'acik', satis: true, kayit: false });
    expect(ayar({}, 'dur').satis).toBe(false);
    for (const bad of [{ dagilim: { seyrek: 60, nadir: 30, efsane: 5 } }, { tekrar: 101 }, { kp: { seyrek: 50, nadir: 200 } }, { sira: [1, 2, 3] }, { acik: { seyrek: 0, nadir: 1, efsane: 1 } }, { fiyat: 0 }, { gunluk: 1.5 }, { gunAra: null }])
      expect(parcaDeger(JSON.stringify({ ...DEGER, ...bad }))).toBeNull();
  });

  it('KP kazandıran döngü kuran ayar reddedilir', () => {
    expect(parcaDeger(JSON.stringify({ ...DEGER, fiyat: DEGER.kp.efsane }))).toBeNull();
    for (const d of PARCA_DERECE) {
      const kp = Math.ceil(PARCA_TABAN[d] / (PARCA_GEREK - 1));
      expect(parcaDeger(JSON.stringify({ ...DEGER, fiyat: 1e6, kp: { ...DEGER.kp, [d]: kp } }))).toBeNull();
      expect(parcaDeger(JSON.stringify({ ...DEGER, fiyat: 1e6, kp: { ...DEGER.kp, [d]: kp - 1 } }))).not.toBeNull();
    }
  });

  it('taban yükselince önceki tabana uyan her ayar geçerli ve aynı kalır', () => {
    const onceki = { seyrek: 750, nadir: 3375, efsane: 9000 };
    const ust = (d: ParcaDerece) => Math.ceil(onceki[d] / (PARCA_GEREK - 1)) - 1; // önceki tabanın kabul ettiği en büyük karşılık
    for (const d of PARCA_DERECE) expect(PARCA_TABAN[d]).toBeGreaterThanOrEqual(onceki[d]);
    for (const pay of [0, 0.25, 0.5, 0.75, 1]) {
      const kp = Object.fromEntries(PARCA_DERECE.map((d) => [d, Math.max(1, Math.floor(ust(d) * pay))])) as Record<ParcaDerece, number>;
      for (const fiyat of [kp.efsane + 1, 1e6]) {
        const v = { ...DEGER, kp, fiyat, video: { sayi: 5, ara: 20 } };
        expect(parcaDeger(JSON.stringify(v))).toEqual(v);
      }
    }
  });

  it('duyuru: test kipinde yazılmaz', () => {
    expect(parcaCaps(null)).toEqual([]);
    expect(parcaCaps(A)).toEqual(['parca', 'parcaKutu']);
    expect(parcaCaps(ayar({}, '1', '0'))).toEqual(['parca']);
    expect(parcaCaps(ayar({}, 'test'))).toEqual([]);
    expect(parcaOpOf('POST', '/v1/parca/ac')).toBe('ac');
    expect(parcaOpOf('GET', '/v1/parca/ac')).toBeNull();
    expect(parcaOpOf('POST', '/v1/parca/baska')).toBeNull();
  });
});

describe('kutu açma', () => {
  const kutu = (id = 'x', k: ParcaKutu['k'] = 'oyun'): ParcaKutu => ({ id, k, at: 0 });
  const yok = new Set<string>();

  it('derece dağılımı ve tekrar oranı ayara uyar', () => {
    const rand = mulberry32(11);
    const say = { seyrek: 0, nadir: 0, efsane: 0 };
    let kopya = 0;
    const N = 20_000;
    const p: ParcaData = { n: { 'rack-abanoz': 1, 'rack-mermer': 1, 'rack-zumrut': 1 } };
    for (let i = 0; i < N; i++) {
      const { sonuc } = kutuAc(p, kutu(), yok, A, rand);
      say[sonuc.derece]++;
      if (sonuc.tur === 'kopya') kopya++;
    }
    for (const d of PARCA_DERECE) expect(Math.abs((say[d] / N) * 100 - DEGER.dagilim[d])).toBeLessThan(1.5);
    expect(Math.abs((kopya / N) * 100 - DEGER.tekrar)).toBeLessThan(1.5);
  });

  it('numara tekrar etmez, başlanmış eşya sınırı aşılmaz, sahip olunan eşya hiç çıkmaz; bitince KP', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rand = mulberry32(seed);
      const sahip = new Set(['rack-abanoz', 'tile-cini', 'rack-ebru', 'rack-yakut']);
      let p: ParcaData = {};
      let biten = 0;
      for (let i = 0; i < 1500; i++) {
        const once = p;
        const r = kutuAc(p, kutu(`k${i}`), sahip, A, rand);
        p = r.p;
        const s = r.sonuc;
        if (s.tur === 'parca') {
          expect(sahip.has(s.esya)).toBe(false);
          expect(PARCA_ESYA[s.esya]).toBe(s.derece);
          expect((once.n?.[s.esya] ?? 0) & (1 << (s.no - 1))).toBe(0);
          expect(s.sayi).toBe(parcaNumaralari(p.n![s.esya]).length);
        } else {
          expect(s.kp).toBe(DEGER.kp[s.derece]);
          expect(p.n).toEqual(once.n);
          if (s.tur === 'kopya') expect(once.n![s.esya] & (1 << (s.no - 1))).not.toBe(0);
          else biten++;
        }
        for (const d of PARCA_DERECE) expect(Object.entries(p.n ?? {}).filter(([id, b]) => PARCA_ESYA[id] === d && b && b !== TAM).length).toBeLessThanOrEqual(DEGER.acik[d]);
      }
      // havuz tükendi: sahip olunmayan her eşya tam
      expect(Object.values(p.n!).every((b) => b === TAM)).toBe(true);
      expect(Object.keys(p.n!)).toHaveLength(Object.keys(PARCA_ESYA).length - sahip.size);
      expect(biten).toBeGreaterThan(0);
      expect(p.son).toHaveLength(10);
    }
  }, 30_000); // yavaş makinede 5 sn sınırına dayanıyor

  it('biten derecede yukarı çıkılmaz: o derecenin KP karşılığı gelir', () => {
    const p: ParcaData = { n: Object.fromEntries(HAVUZ('seyrek').map((id) => [id, TAM])) };
    const { sonuc } = kutuAc(p, kutu(), yok, ayar({ dagilim: { seyrek: 100, nadir: 0, efsane: 0 }, tekrar: 0 }), mulberry32(1));
    expect(sonuc).toEqual({ tur: 'biten', derece: 'seyrek', kp: 50, fis: 'pk:x' });
  });

  it('karşılama kutusu: kesin Seyrek parça, ıstaka; eşya sınırı doluysa başlanmış eşyadan', () => {
    const esya = (n: ParcaData['n'], seed: number) => {
      const { sonuc } = kutuAc({ n }, kutu('h', 'hos'), yok, A, mulberry32(seed));
      expect(sonuc).toMatchObject({ tur: 'parca', derece: 'seyrek' });
      return (sonuc as { esya: string }).esya;
    };
    for (let seed = 1; seed <= 200; seed++) {
      expect(esya({}, seed)).toMatch(/^rack-/);
      expect(esya({ 'tile-buz': 3 }, seed)).toMatch(/^rack-/);
      expect(esya({ 'tile-buz': 3, 'rack-cini': 1 }, seed)).toBe('rack-cini');
      expect(['tile-buz', 'tile-cini']).toContain(esya({ 'tile-buz': 3, 'tile-cini': 1 }, seed));
    }
  });
});

describe('KP döngüsü kâr ettirmez', () => {
  it('her eşya için: parçaları toplayıp eşyayı satın almak fiyatın altında KP verir', async () => {
    for (const [esya, d] of Object.entries(PARCA_ESYA)) {
      const h = await hesap({ parca: { n: { [esya]: TAM >> 1 } } });
      const r = await h.yaz({ kp: 0, ownedThemes: [esya] });
      const { fis, donusen, sahip } = view(r);
      expect(donusen).toMatchObject([{ esya, adet: 6, kp: 6 * DEGER.kp[d] }]);
      expect(fis).toMatchObject([{ kp: 6 * DEGER.kp[d] }]);
      expect(fis[0].kp).toBeLessThan(PARCA_TABAN[d]);
      expect(sahip).toEqual({});
    }
  });

  it('yedisi de toplanmış eşya alınmışsa parçalar kalkar, KP vermez, parçayla açılmış sayılmaz', async () => {
    const h = await hesap({ parca: { n: { 'rack-ebru': TAM } } });
    expect(view(await h.yaz({ ownedThemes: ['rack-ebru'] }))).toMatchObject({ acik: [], sahip: {}, fis: [], donusen: [] });
  });

  it('fiş, kimliği taşıyan profil yazılınca kapanır; ikinci kez KP oluşmaz', async () => {
    const h = await hesap({ parca: { n: { 'tile-buz': 7 } } });
    const v = view(await h.yaz({ ownedThemes: ['tile-buz'] }));
    expect(view(await h.yaz({ ownedThemes: ['tile-buz'] })).fis).toEqual(v.fis);
    const son = view(await h.yaz({ ownedThemes: ['tile-buz'], grantsDone: [v.fis[0].id] }));
    expect(son.fis).toEqual([]);
    expect(son.donusen).toHaveLength(1);
    expect(view(await h.iste('goruldu', { ids: [son.donusen[0].id] })).donusen).toEqual([]);
  });
});

describe('istekler', () => {
  it('aç: yinelenen istek aynı sonucu verir, kapalı kutunun içeriği görünmez', async () => {
    const h = await hesap({ parca: { kutu: [{ id: 'o:1', k: 'oyun', at: 1 }] } });
    expect(view(await h.al()).kutular).toEqual([{ id: 'o:1', k: 'oyun', at: 1 }]);
    const r = await h.iste('ac', { id: 'o:1' }, A, NOW, mulberry32(1));
    const r2 = await h.iste('ac', { id: 'o:1' }, A, NOW, mulberry32(2));
    expect(r2.body).toEqual(r.body);
    expect(view(r).kutular).toEqual([]);
    expect(await h.iste('ac', { id: 'o:yok' })).toMatchObject({ status: 404, body: { reason: 'yok' } });
    expect((await h.iste('ac', {})).status).toBe(400);
    expect((await parcaRequest(h.store, 'yanlis', 'ac', { id: 'o:1' }, A, secretMatches)).status).toBe(401);
  });

  it('birleştir: yalnız yedi parçayla, yinelenirse aynı', async () => {
    const h = await hesap({ parca: { n: { 'felt-gece': TAM, 'felt-gul': 63 } } });
    expect(await h.iste('birlestir', { esya: 'felt-gul' })).toMatchObject({ status: 409, body: { reason: 'eksik' } });
    for (let i = 0; i < 2; i++) expect(await h.iste('birlestir', { esya: 'felt-gece' })).toMatchObject({ status: 200, body: { esya: 'felt-gece', parca: { acik: ['felt-gece'], sahip: { 'felt-gul': [1, 2, 3, 4, 5, 6] } } } });
    for (const esya of ['frame-nar', 'constructor', 5]) expect((await h.iste('birlestir', { esya })).status).toBe(400);
  });

  it('7. gün: 1. gün gece açılan hesap 7. günün başında alır; sonraki için yine beklenir', async () => {
    const ilk = Date.UTC(2027, 0, 13, 20, 59); // İstanbul 23.59
    const yedinci = Date.UTC(2027, 0, 18, 21); // İstanbul, 19 Ocak 00.00
    const h = await hesap({}, ilk);
    expect(view(await h.al(A, undefined, ilk))).toMatchObject({ gunAcik: false, gunAcilir: yedinci });
    expect(await h.iste('gun', {}, A, yedinci - 1)).toMatchObject({ status: 409, body: { reason: 'erken' } });
    const r = await h.iste('gun', {}, A, yedinci);
    expect(r.status).toBe(200);
    const sonra = yedinci + 6 * 24 * HOUR;
    expect(view(r)).toMatchObject({ gunAcik: false, gunAcilir: sonra });
    expect((await h.iste('gun', {}, A, sonra - 1)).status).toBe(409);
    expect((await h.iste('gun', {}, A, sonra)).status).toBe(200);
    expect((await h.rec()).parca!.kutu).toHaveLength(2);
  });

  it('KP ile al: borç bir kez, haftalık sınır pazartesi yenilenir', async () => {
    const h = await hesap({ profile: { kp: 1000 } });
    const r = await h.iste('al', { key: 'anahtar-1' });
    expect(r).toMatchObject({ status: 200, body: { kutu: 'p:anahtar-1', borc: { key: 'p:anahtar-1', kp: 800 } } });
    expect(view(r).al).toMatchObject({ fiyat: 800, kalan: 0, neden: 'hafta' });
    expect((await h.iste('al', { key: 'anahtar-1' })).status).toBe(200);
    expect((await h.rec()).giftDebits).toHaveLength(1);
    expect((await h.rec()).counts?.gifts).toBeUndefined();
    expect(await h.iste('al', { key: 'anahtar-2' })).toMatchObject({ status: 409, body: { reason: 'hafta' } });
    const pzt = view(r).al!.yenilenme;
    expect(new Date(pzt + 3 * HOUR).getUTCDay()).toBe(1);
    // borç kapanmadıkça bakiye yetmez
    expect(await h.iste('al', { key: 'anahtar-2' }, A, pzt)).toMatchObject({ status: 402, body: { reason: 'kp' } });
    await h.yaz({ kp: 1200, giftsDone: ['p:anahtar-1'] });
    expect((await h.iste('al', { key: 'anahtar-2' }, A, pzt - 1)).status).toBe(409);
    expect((await h.iste('al', { key: 'anahtar-2' }, A, pzt)).status).toBe(200);
  });

  it('KP ile al: dolu, biten derece, kapalı satış', async () => {
    const dolu = await hesap({ profile: { kp: 5000 }, parca: { kutu: [1, 2, 3, 4].map((i) => ({ id: `o:${i}`, k: 'oyun' as const, at: 1 })) } });
    expect(await dolu.iste('al', { key: 'anahtar-1' })).toMatchObject({ status: 409, body: { reason: 'dolu' } });
    const biten = await hesap({ profile: { kp: 5000, ownedThemes: HAVUZ('seyrek') } });
    expect(await biten.iste('al', { key: 'anahtar-1' })).toMatchObject({ status: 409, body: { reason: 'bitti' } });
    expect(view(await biten.al()).biten).toEqual(['seyrek']);
    const h = await hesap({ profile: { kp: 5000 } });
    const kapali = ayar({}, '1', '0');
    expect((await h.iste('al', { key: 'anahtar-1' }, kapali)).status).toBe(404);
    expect(view(await h.al(kapali)).al).toBeUndefined();
    expect((await h.rec()).giftDebits).toBeUndefined();
  });

  it('açık fiş çoksa kutu açılmaz, yerinde kalır', async () => {
    const h = await hesap({ parca: { kutu: [{ id: 'o:1', k: 'oyun', at: 1 }], fis: Array.from({ length: 8 }, (_, i) => ({ id: `pk:${i}`, kp: 1 })) } });
    expect(await h.iste('ac', { id: 'o:1' })).toMatchObject({ status: 409, body: { reason: 'sync' } });
    expect((await h.rec()).parca!.kutu).toHaveLength(1);
  });

  it('gösterilen olasılıklar ve eşya sınırları sunucu ayarından gelir', async () => {
    expect(view(await (await hesap()).al()).oran).toEqual({ ...DEGER.dagilim, tekrar: DEGER.tekrar, kp: DEGER.kp, acik: DEGER.acik });
  });
});

describe('oyun sonu kutusu', () => {
  const oyun = (over: Partial<KutuOyun> = {}): KutuOyun => ({ id: Math.random().toString(36).slice(2), place: 1, hands: 5, ...over });

  it('günlük sınır, bekleyen sınırı ve aynı oyun', async () => {
    const h = await hesap();
    const bir = oyun();
    expect(await oyunKutusu(h.store, bir, A, NOW)).toBe(`o:${bir.id}`);
    expect(await oyunKutusu(h.store, bir, A, NOW)).toBeNull();
    expect(await oyunKutusu(h.store, oyun(), A, NOW)).toMatch(/^o:/);
    expect(await oyunKutusu(h.store, oyun(), A, NOW)).toEqual({ yok: 'gun' });
    expect(await oyunKutusu(h.store, bir, A, NOW)).toBeNull(); // aynı oyun yinelenirse neden de gitmez
    expect(await oyunKutusu(h.store, oyun(), A, NOW + 24 * HOUR)).toMatch(/^o:/);
    expect(await oyunKutusu(h.store, oyun(), A, NOW + 24 * HOUR)).toMatch(/^o:/);
    expect(await oyunKutusu(h.store, oyun(), A, NOW + 24 * HOUR)).toEqual({ yok: 'gun' }); // ikisi birden: bugünkü hak
    const once = await h.rec();
    expect(await oyunKutusu(h.store, oyun(), A, NOW + 48 * HOUR)).toEqual({ yok: 'dolu' });
    expect(await h.rec()).toEqual(once);
  });

  it('neden, kutu verilmeyen hesaba gitmez (özellik kapalı, durdurulmuş ya da yalnız test)', async () => {
    const h = await hesap();
    for (let i = 0; i < 2; i++) await oyunKutusu(h.store, oyun(), A, NOW);
    for (const a of [null, { ...A, mod: 'dur' as const }, { ...A, mod: 'test' as const }]) expect(await oyunKutusu(h.store, oyun(), a, NOW)).toBeNull();
  });

  it('şans sıraya bağlı; çıkmadıysa kayıtta iz kalmaz', async () => {
    const a = ayar({ sira: [100, 0, 0, 0] });
    const h = await hesap();
    for (const place of [2, 3, 4]) expect(await oyunKutusu(h.store, oyun({ place, hands: 15 }), a, NOW)).toBeNull();
    expect((await h.rec()).parca).toBeUndefined();
    expect(await oyunKutusu(h.store, oyun(), a, NOW)).not.toBeNull();
  });

  it('uzun oyunda üç çekiliş, kısa oyunlarda bir', async () => {
    const h = await hesap();
    const a = ayar({ sira: [50, 0, 0, 0] });
    let cekilen = 0;
    const rand = () => (cekilen++, 0.99);
    for (const [hands, kez] of [[4, 1], [5, 1], [15, 3]]) {
      cekilen = 0;
      expect(await oyunKutusu(h.store, oyun({ hands }), a, NOW, rand)).toBeNull();
      expect(cekilen).toBe(kez);
    }
  });

  it('özel oda: yalnız test oyuncusunun hesabı, yetki kaldırılmışsa o da değil', async () => {
    const ozel = () => oyun({ ozel: true });
    expect(await oyunKutusu((await hesap()).store, ozel(), A, NOW)).toBeNull();
    expect(await oyunKutusu((await hesap({ ...TESTER, testerRevoked: { at: 1 } })).store, ozel(), A, NOW)).toBeNull();
    const t = await hesap(TESTER);
    for (let i = 0; i < 3; i++) expect(await oyunKutusu(t.store, ozel(), A, NOW)).toMatch(/^o:/); // günlük sınır yok
    await oyunKutusu(t.store, ozel(), A, NOW);
    expect(await oyunKutusu(t.store, ozel(), A, NOW)).toBeNull(); // dolu: neden yalnız Maç Ara'da
  });
});

describe('karşılama kutusu', () => {
  const masa = { xp: 0, tables: { caylak: { games: 1, wins: 0 } } };
  const posta = (r: { body: unknown }) => (r.body as { mail: { items: { id: string; kutu?: true }[] } }).mail.items;

  it('ilk Maç Ara oyunundan sonra bir kez; al kutuyu ekler, yinelenmez', async () => {
    const h = await hesap();
    expect(posta(await h.al())).toEqual([]);
    await h.store.save({ ...(await h.rec()), masa });
    const [m] = posta(await h.al());
    expect(m.kutu).toBe(true);
    expect(posta(await h.al())).toHaveLength(1);
    const take = () => postaTake(h.store, h.secret, { id: m.id }, { general: async () => null, parca: A }, NOW);
    const kutu = `h:${m.id}`;
    // yanıt görünümü de taşır: alan gelmezse istemci özelliği kapalı sayar
    expect((await take()).body).toMatchObject({ kutu, parca: { kutular: [{ id: kutu, k: 'hos' }] } });
    expect((await take()).body).toMatchObject({ already: true, kutu, parca: { kutular: [{ id: kutu }] } });
    expect((await h.rec()).parca!.kutu).toMatchObject([{ k: 'hos' }]);
  });

  it('kutuyu bilmeyen istemciye gösterilmez ve silinmez', async () => {
    const h = await hesap({ masa });
    expect(posta(await h.al(A, { posta: 1 }))).toEqual([]);
    expect((await h.rec()).parca).toBeUndefined();
    await h.al();
    expect(posta(await h.al(A, { posta: 1 }))).toEqual([]);
    expect(posta(await h.al(null))).toEqual([]);
    // aylar sonra da durur (bilgi mesajı gibi kendiliğinden düşmez)
    expect(posta(await h.al(A, undefined, NOW + 200 * 24 * HOUR))).toHaveLength(1);
  });

  it('bağlama yolu açıksa kayıt da gerekir; silinen mesaj geri gelmez', async () => {
    const a = ayar({}, '1', '1', true);
    const h = await hesap({ masa });
    expect(posta(await h.al(a))).toEqual([]);
    await h.store.save({ ...(await h.rec()), auth: { ids: [{ p: 'google' }] } as unknown as AccountRecord['auth'] });
    const [m] = posta(await h.al(a));
    await postaDrop(h.store, h.secret, { ids: [m.id] }, { generals: async () => [] }, NOW);
    expect(posta(await h.al(a))).toEqual([]);
  });
});

describe('test araçları', () => {
  it('yetkisiz hesaba kapalı; kutudaki istek yetki kalkınca okunmaz', async () => {
    expect((await (await hesap()).iste('test', { op: 'ver' })).status).toBe(403);
    expect((await (await hesap({ ...TESTER, testerRevoked: { at: 1 } })).iste('test', { op: 'ver' })).status).toBe(403);
    const a = ayar({ dagilim: { seyrek: 100, nadir: 0, efsane: 0 }, tekrar: 0 });
    const h = await hesap(TESTER);
    const { kutu } = (await h.iste('test', { op: 'ver', derece: 'efsane' }, a)).body as { kutu: string };
    await h.store.save({ ...(await h.rec()), testerRevoked: { at: 1 } });
    expect((await h.iste('ac', { id: kutu }, a)).body).toMatchObject({ sonuc: { derece: 'seyrek' } });
  });

  it('istenen sonuç, 6/7, süre ve sıfırlama', async () => {
    const h = await hesap(TESTER);
    const ac = async (body: object) => ((await h.iste('ac', { id: ((await h.iste('test', body)).body as { kutu: string }).kutu })).body as { sonuc: unknown }).sonuc;
    expect(await ac({ op: 'ver', k: 'kp', derece: 'efsane', sonuc: 'parca' })).toMatchObject({ tur: 'parca', derece: 'efsane' });
    expect(await ac({ op: 'ver', derece: 'efsane', sonuc: 'kopya' })).toMatchObject({ tur: 'kopya', derece: 'efsane' });
    expect(await ac({ op: 'ver', derece: 'nadir', sonuc: 'biten' })).toMatchObject({ tur: 'biten', derece: 'nadir' });
    expect(await ac({ op: 'eksik', esya: 'felt-gece' })).toMatchObject({ tur: 'parca', esya: 'felt-gece', no: 7, sayi: 7 });
    expect((await h.iste('birlestir', { esya: 'felt-gece' })).status).toBe(200);
    expect((await h.iste('test', { op: 'eksik', esya: 'felt-gece' })).status).toBe(409);
    expect((await h.iste('gun')).status).toBe(200);
    expect((await h.iste('gun')).status).toBe(409);
    expect(view(await h.iste('test', { op: 'sure' })).gunAcik).toBe(true);
    // satın alınan eşya geri istenmez, yalnız parçayla açılan döner
    await h.yaz({ ownedThemes: ['felt-gece', 'rack-ebru'] });
    const sifir = await h.iste('test', { op: 'sifirla' });
    expect(sifir.body).toMatchObject({ geri: ['felt-gece'] });
    const son = view(sifir);
    expect(son).toMatchObject({ sahip: {}, acik: [], kutular: [] });
    expect(son.fis).toHaveLength(2);
    for (const bad of [{ op: 'ver', k: 'x' }, { op: 'ver', derece: 'x' }, { op: 'ver', sonuc: 'x' }, { op: 'eksik', esya: 'rack-ceviz' }, { op: 'x' }]) expect((await h.iste('test', bad)).status).toBe(400);
  });
});

describe('kapalıyken iz yok', () => {
  it('ayar yokken: alan oluşmaz, yanıtta görünmez, istek 404', async () => {
    const h = await hesap({ masa: { xp: 0, tables: { caylak: { games: 3, wins: 1 } } } });
    expect((await h.al(null)).body).not.toHaveProperty('parca');
    expect((await h.yaz({ ownedThemes: ['rack-ebru'] }, null)).body).not.toHaveProperty('parca');
    expect(await oyunKutusu(h.store, { id: 'a', place: 1, hands: 5 }, null, NOW)).toBeNull();
    for (const op of ['ac', 'gun', 'al', 'test'] as const) expect((await h.iste(op, {}, null)).status).toBe(404);
    expect(await h.rec()).not.toHaveProperty('parca');
    expect((await h.rec()).mail).toBeUndefined();
  });

  it('kaydında parça olan hesap da kapalıyken alan almaz; satış kapalıyken yalnız `al` yoktur', async () => {
    const parca: ParcaData = { n: { 'rack-ebru': TAM }, kutu: [{ id: 'o:1', k: 'oyun', at: 1 }] };
    const h = await hesap({ parca, profile: { kp: 5000 } });
    for (const kapali of [parcaAyarOf({}, false), parcaAyarOf(env({}, '0'), false), parcaAyarOf({ ...env(), PARCA_AYAR: undefined }, false)]) {
      expect((await h.al(kapali)).body).not.toHaveProperty('parca');
      expect((await h.yaz({ kp: 5000 }, kapali)).body).not.toHaveProperty('parca');
    }
    expect((await h.rec()).parca).toEqual(parca);
    for (const a of [ayar({}, '1', '0'), ayar({}, '1', ''), ayar({}, 'dur')])
      for (const r of [await h.al(a), await h.yaz({ kp: 5000 }, a), await h.iste('goruldu', { ids: [] }, a)]) {
        expect(r.body).toHaveProperty('parca');
        expect(view(r)).not.toHaveProperty('al');
      }
  });

  it('test kipi: test oyuncusu olmayan için de kapalı', async () => {
    const a = ayar({}, 'test');
    const h = await hesap();
    expect((await h.al(a)).body).not.toHaveProperty('parca');
    expect((await h.iste('gun', {}, a)).status).toBe(404);
    expect(await oyunKutusu(h.store, { id: 'a', place: 1, hands: 5 }, a, NOW)).toBeNull();
    expect((await h.rec()).parca).toBeUndefined();
    expect((await (await hesap(TESTER)).al(a)).body).toHaveProperty('parca');
  });

  it('durdurulmuş: yeni kutu gelmez, eldeki açılır ve birleşir', async () => {
    const a = ayar({}, 'dur');
    const h = await hesap({ parca: { n: { 'rack-ebru': TAM }, kutu: [{ id: 'o:1', k: 'oyun', at: 1 }] } });
    expect(view(await h.al(a)).gunAcik).toBe(false);
    expect(view(await h.al(a)).gunAcilir).toBeUndefined();
    expect((await h.iste('gun', {}, a)).status).toBe(404);
    expect(await oyunKutusu(h.store, { id: 'a', place: 1, hands: 5 }, a, NOW)).toBeNull();
    expect((await h.iste('ac', { id: 'o:1' }, a)).status).toBe(200);
    expect((await h.iste('birlestir', { esya: 'rack-ebru' }, a)).status).toBe(200);
    expect((await (await hesap()).al(a)).body).not.toHaveProperty('parca');
  });

  it('eski istemcinin yazımı parçaları silmez; hesap silinince hepsi gider', async () => {
    const parca: ParcaData = { n: { 'rack-ebru': 5 }, acik: ['felt-gul'], kutu: [{ id: 'o:1', k: 'oyun', at: 1 }] };
    const h = await hesap({ parca });
    await h.yaz({ name: 'Eski' }, null);
    await h.yaz({ name: 'Eski' });
    expect((await h.rec()).parca).toEqual(parca);
    await accountRequest(h.store, 'delete', h.secret, null);
    expect(await h.store.load()).toBeNull();
  });
});

// ------------------------------------------------------------------ oda

class FakeClient implements Client {
  msgs: { t: string; id?: string }[] = [];
  send(m: { t: string }) {
    this.msgs.push(m);
  }
  close() {}
}
const T = { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 1000, roundHoldMs: 10, disconnectGraceMs: 1000, restoreGraceMs: 1000 };
const rooms: Room[] = [];
afterEach(() => rooms.splice(0).forEach((r) => r.dispose()));
const kimlik = () => newAccountCredentials().id;

describe('oda', () => {
  function bitir(room: Room, scores: number[]) {
    const s = room.game!.state;
    s.players.forEach((p, i) => (p.score = scores[i]));
    s.history = [0, 0, 1, 2, null].map((winner, roundIndex) => ({ roundIndex, contractName: 'x', winner, finishType: winner === null ? null : 'normal', multiplier: 1, penalties: [0, 0, 0, 0], extras: [0, 0, 0, 0], deltas: [0, 0, 0, 0] }) as (typeof s.history)[0]);
    s.phase = 'gameOver';
    const p = room as unknown as { payOut(): void };
    p.payOut();
    p.payOut();
  }
  function dinle(room: Room) {
    const got: ({ acct: string } & KutuOyun)[] = [];
    room.onKutu = async (acct, oyun) => (got.push({ acct, ...oyun }), oyun.place === 1 ? `o:${oyun.id}` : null);
    return got;
  }
  function mac(accts: string[]) {
    const room = new Room('PARCA', 'solo', 'classic', T);
    rooms.push(room);
    const got = dinle(room);
    const tickets = room.prepareMatch(accts.map((_, i) => ({ name: `P${i}` })), 'short', 20_000, undefined, 500, 'esnaf');
    const cs = accts.map((id, i) => {
      const c = new FakeClient();
      room.join(c, `P${i}`, {}, tickets[i]);
      room.markAccount(c, { id });
      return c;
    });
    (room as unknown as { startMatch(): void }).startMatch();
    return { room, cs, got };
  }
  /** Arkadaş odası: koltuk başına hesap ve sunucunun verdiği test işareti. */
  function ozel(koltuk: { id: string; tester?: boolean }[]) {
    const room = new Room('PARCB', 'solo', 'classic', T);
    rooms.push(room);
    const got = dinle(room);
    const cs = koltuk.map((k, i) => {
      const c = new FakeClient();
      // istemcinin kendini test oyuncusu göstermesi sayılmaz: işaret yalnız markAccount'tan gelir
      room.join(c, `P${i}`, { tester: true } as never);
      room.markAccount(c, k);
      return c;
    });
    (room as unknown as { start(): void }).start();
    return { room, cs, got };
  }

  it('Maç Ara: her hesap bir kez, sırasıyla; kutu yalnız kazanana gider', async () => {
    const [a, b] = [kimlik(), kimlik()];
    const { room, cs, got } = mac([a, b]);
    bitir(room, [40, 10, 60, 90]);
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    expect(got).toMatchObject([{ acct: a, place: 2, hands: 5 }, { acct: b, place: 1, hands: 5 }]);
    expect(got.some((x) => x.ozel)).toBe(false);
    expect(cs[0].msgs.filter((m) => m.t === 'kutu')).toEqual([]);
    expect(cs[1].msgs.filter((m) => m.t === 'kutu')).toEqual([{ t: 'kutu', id: `o:${got[1].id}` }]);
  });

  it('eşit puanda ikisi de birinci; tek gerçek oyunculu ya da aynı hesaplı masa sayılmaz', () => {
    const { room, got } = mac([kimlik(), kimlik()]);
    bitir(room, [10, 10, 60, 90]);
    expect(got.map((x) => x.place)).toEqual([1, 1]);
    const tek = mac([kimlik()]);
    bitir(tek.room, [0, 1, 2, 3]);
    const id = kimlik();
    const ayni = mac([id, id]);
    bitir(ayni.room, [0, 1, 2, 3]);
    expect([...tek.got, ...ayni.got]).toEqual([]);
  });

  it('arkadaş odası: yalnız doğrulanmış test oyuncusu bildirilir', () => {
    const t = kimlik();
    const { room, got } = ozel([{ id: kimlik() }, { id: t, tester: true }]);
    bitir(room, [0, 1, 2, 3]);
    expect(got).toMatchObject([{ acct: t, place: 2, ozel: true }]);
    const yok = ozel([{ id: kimlik() }, { id: kimlik() }]);
    bitir(yok.room, [0, 1, 2, 3]);
    expect(yok.got).toEqual([]);
    const tek = ozel([{ id: t, tester: true }]);
    bitir(tek.room, [0, 1, 2, 3]);
    expect(tek.got).toHaveLength(1);
  });

  it('kutu verilemeyince nedeni yalnız o oyuncuya gider; şans tutmadıysa hiçbir ileti gitmez', async () => {
    const [a, b, c] = [kimlik(), kimlik(), kimlik()];
    const { room, cs } = mac([a, b, c]);
    room.onKutu = async (acct) => (acct === a ? { yok: 'dolu' } : acct === b ? { yok: 'gun' } : null);
    bitir(room, [0, 1, 2, 3]);
    await new Promise((r) => setTimeout(r, 0));
    expect(cs.map((x) => x.msgs.filter((m) => m.t.startsWith('kutu')))).toEqual([[{ t: 'kutuYok', neden: 'dolu' }], [{ t: 'kutuYok', neden: 'gun' }], []]);
  });

  it('kapalıyken oyun sonu olduğu gibi: kutu iletisi yok', async () => {
    const { room, cs } = mac([kimlik(), kimlik()]);
    room.onKutu = null;
    bitir(room, [0, 1, 2, 3]);
    await new Promise((r) => setTimeout(r, 0));
    expect(cs.flatMap((c) => c.msgs).some((m) => m.t.startsWith('kutu'))).toBe(false);
  });
});

describe('Küt Pass kutuları', () => {
  const KADEME = PASS_THEMES.kis.kutu!;
  const GUN = 24 * HOUR;
  const pass = (r: { body: unknown }) => (r.body as { pass: PassView }).pass;
  async function dolu(over: Partial<AccountRecord> = {}) {
    const h = await hesap({ pass: { ...emptyPass(NOW), pts: PASS.tiers * PASS.step }, ...over });
    const kademe = (tier: number, a: ParcaAyar | null = A, at = NOW, lane = 'free') => accountRequest(h.store, 'passClaim', h.secret, { lane, tier }, at, undefined, undefined, undefined, a);
    const kutular = async () => ((await h.rec()).parca?.kutu ?? []).map((x) => [x.id, x.k]);
    return { ...h, kademe, kutular };
  }

  it('dört kademede KP yerinde durur, yanında bir kutu gelir; bekleyen sınırı dolu olsa da eklenir', async () => {
    expect(KADEME).toEqual([3, 9, 21, 27]);
    expect(KADEME.every((t) => freeReward(PASS_THEMES.kis, t).kind === 'kp')).toBe(true);
    const bekleyen = Array.from({ length: DEGER.bekleyen }, (_, i): ParcaKutu => ({ id: `o:${i}`, k: 'oyun', at: 1 }));
    const h = await dolu({ parca: { kutu: bekleyen } });
    for (let t = 1; t <= PASS.tiers; t++) {
      const r = await h.kademe(t);
      expect(r).toMatchObject({ status: 200, body: { reward: freeReward(PASS_THEMES.kis, t) } });
      const id = (r.body as { kutu?: string }).kutu;
      if (KADEME.includes(t)) expect(view(r).kutular.at(-1)).toMatchObject({ id, k: 'pass' });
      else expect(id).toBeUndefined();
    }
    expect((await h.kutular()).filter(([, k]) => k === 'pass')).toHaveLength(4);
  });

  it('yinelenen istek, yeniden okuma ve açılmış kutu ikinci kutu vermez', async () => {
    const h = await dolu();
    const [a, b] = [await h.kademe(3), await h.kademe(3)];
    const id = (a.body as { kutu: string }).kutu;
    expect(b.body).toMatchObject({ already: true, kutu: id });
    expect((await h.iste('ac', { id })).status).toBe(200);
    await h.al();
    expect((await h.kademe(3)).body).not.toHaveProperty('kutu');
    expect(await h.kutular()).toEqual([]);
  });

  it('ulaşılmamış kademe ve ücretli yol kutu vermez', async () => {
    const h = await dolu({ pass: { ...emptyPass(NOW), pts: 200 } });
    expect((await h.kademe(3)).status).toBe(403);
    expect((await h.kademe(1, A, NOW, 'paid')).status).toBe(403);
    expect((await h.rec()).parca).toBeUndefined();
  });

  it('kapalıyken ve durdurulmuşken bugünkü gibi: yalnız KP, alan yok', async () => {
    for (const a of [null, ayar({}, 'dur')]) {
      const h = await dolu();
      const r = await h.kademe(3, a);
      expect(r).toMatchObject({ status: 200, body: { reward: { kind: 'kp', kp: 60 } } });
      expect(r.body).not.toHaveProperty('kutu');
      expect(pass(r)).not.toHaveProperty('kutu');
      expect(pass(await h.al(a))).not.toHaveProperty('kutu');
      expect((await h.rec()).parca).toBeUndefined();
    }
  });

  it('ay içinde açılırsa önceden alınan kademelerin kutusu bir kez gelir; geçen ayınki gelmez', async () => {
    const h = await dolu();
    for (const t of [3, 4, 9]) await h.kademe(t, null);
    await h.al(A, { posta: 1 }); // parça kutusunu bilmeyen istemci okurken kayıt değişmez
    expect(await h.kutular()).toEqual([]);
    const r = await h.al();
    expect(pass(r).kutu).toEqual(KADEME);
    expect(view(r).kutular.map((x) => x.id)).toEqual(['pass:2027-01:3', 'pass:2027-01:9']);
    await h.al();
    expect(await h.kutular()).toHaveLength(2);

    const gec = await dolu();
    await gec.kademe(3, null);
    const subat = await gec.al(A, { posta: 1, parca: 1 }, NOW + 30 * GUN);
    expect(pass(subat)).toMatchObject({ m: '2027-02', kutu: PASS_THEMES.cemre.kutu, claimed: [] });
    expect(await gec.kutular()).toEqual([]);
    expect(pass(await gec.al(A, { posta: 1, parca: 1 }, NOW + 60 * GUN))).not.toHaveProperty('kutu'); // Mart: Pass yok
  });

  it('ertesi yıl aynı ayda kutular yeniden kazanılır', async () => {
    const h = await dolu();
    await h.kademe(3);
    const sonra = NOW + 365 * GUN;
    const yeni = passOf((await h.rec()).pass, sonra);
    expect(yeni).toMatchObject({ m: '2028-01', pts: 0, claimed: [] });
    expect(yeni).not.toHaveProperty('kutu');
    await h.store.save({ ...(await h.rec()), pass: { ...yeni, pts: 300 } });
    expect((await h.kademe(3, A, sonra)).body).toMatchObject({ kutu: 'pass:2028-01:3' });
    expect(await h.kutular()).toHaveLength(2);
  });

  it('test kipinde yalnız test oyuncusu alır; sıfırlayınca kutular yeniden gelir', async () => {
    const T = ayar({}, 'test');
    const obur = await dolu();
    expect((await obur.kademe(3, T)).body).not.toHaveProperty('kutu');
    const h = await dolu(TESTER);
    expect((await h.kademe(3, T)).body).toHaveProperty('kutu');
    await h.iste('test', { op: 'sifirla' }, T);
    expect(await h.kutular()).toEqual([]);
    await h.al(T);
    expect(await h.kutular()).toEqual([['pass:2027-01:3', 'pass']]);
  });

  it('eski istemcinin profil yazması kutuyu ve kaydını silmez', async () => {
    const h = await dolu();
    await h.kademe(3);
    expect((await h.yaz({ kp: 60 })).status).toBe(200);
    await h.al();
    expect(await h.kutular()).toHaveLength(1);
  });
});

describe('video kutusu', () => {
  // Deneme değerleri: gerçek sunucu ayarı değildir.
  const V = ayar({ video: { sayi: 3, ara: 20 } });
  const SN = 1000;
  const GUN = 24 * HOUR;
  type H = Awaited<ReturnType<typeof hesap>>;
  const izle = (h: H, key: string, at: number, a: ParcaAyar | null = V) => h.iste('video', { key }, a, at);
  const videolar = async (h: H) => ((await h.rec()).parca?.kutu ?? []).filter((x) => x.k === 'video').map((x) => x.id);
  /** O gün üç video; son yanıt döner. */
  async function gunluk(h: H, at: number) {
    await izle(h, `a-${at}`, at);
    await izle(h, `b-${at}`, at + 60 * SN);
    return izle(h, `c-${at}`, at + 120 * SN);
  }

  it('ayar: video yoksa kaynak kapalı, bozuksa özellik kapalı', async () => {
    const h = await hesap();
    expect((await izle(h, 'video-1', NOW, A)).status).toBe(404);
    expect(view(await h.al())).not.toHaveProperty('video');
    expect(view(await h.al()).oran).not.toHaveProperty('video');
    for (const video of [null, 5, {}, { sayi: 0, ara: 20 }, { sayi: 5, ara: -1 }, { sayi: 2.5, ara: 20 }]) expect(parcaDeger(JSON.stringify({ ...DEGER, video }))).toBeNull();
  });

  it('günün son videosu bir kutu verir; fazlası sayılmaz; bekleyen sınırı dolu olsa da eklenir', async () => {
    const h = await hesap({ parca: { kutu: Array.from({ length: DEGER.bekleyen }, (_, i): ParcaKutu => ({ id: `o:${i}`, k: 'oyun', at: 1 })) } });
    const ilk = await izle(h, 'video-1', NOW);
    expect(ilk.body).not.toHaveProperty('kutu');
    expect(view(ilk)).toMatchObject({ video: { say: 1, gerek: 3, kutu: false }, oran: { video: 3 } });
    await izle(h, 'video-2', NOW + 60 * SN);
    const son = await izle(h, 'video-3', NOW + 120 * SN);
    expect(son.status).toBe(200);
    const id = (son.body as { kutu: string }).kutu;
    expect(view(son).kutular.at(-1)).toMatchObject({ id, k: 'video' });
    expect(view(son).video).toMatchObject({ say: 3, kutu: true });
    const fazla = await izle(h, 'video-4', NOW + 180 * SN);
    expect(fazla.status).toBe(200);
    expect(fazla.body).not.toHaveProperty('kutu');
    expect(await videolar(h)).toEqual([id]);
  });

  it('aynı anahtar bir kez sayılır; son video yinelenirse aynı kutu; açılan kutu geri gelmez', async () => {
    const h = await hesap();
    await izle(h, 'video-1', NOW);
    expect(view(await izle(h, 'video-1', NOW + 60 * SN)).video!.say).toBe(1);
    await izle(h, 'video-2', NOW + 60 * SN);
    const [a, b] = [await izle(h, 'video-3', NOW + 120 * SN), await izle(h, 'video-3', NOW + 121 * SN)];
    const id = (a.body as { kutu: string }).kutu;
    expect((b.body as { kutu: string }).kutu).toBe(id);
    expect((await h.iste('ac', { id }, V, NOW + 130 * SN)).status).toBe(200);
    expect((await izle(h, 'video-3', NOW + 180 * SN)).body).not.toHaveProperty('kutu');
    expect(await videolar(h)).toEqual([]);
  });

  it('arka arkaya gelen istek sayılmaz, aynı anahtarla sonra sayılır; bozuk anahtar 400', async () => {
    const h = await hesap();
    await izle(h, 'video-1', NOW);
    expect(await izle(h, 'video-2', NOW + 5 * SN)).toMatchObject({ status: 409, body: { reason: 'erken', bekle: 15 * SN } });
    expect(view(await izle(h, 'video-2', NOW + 20 * SN)).video!.say).toBe(2);
    for (const key of [undefined, 7, 'kısa', 'a'.repeat(41)]) expect((await h.iste('video', { key }, V)).status).toBe(400);
  });

  it('gün İstanbul gece yarısı döner: her gün yeni kutu, yarım kalan sayı taşınmaz', async () => {
    const h = await hesap();
    const geceYarisi = Date.UTC(2027, 0, 13, 21); // 14 Ocak 00:00 İstanbul
    await izle(h, 'video-1', geceYarisi - 120 * SN);
    const v = view(await izle(h, 'video-2', geceYarisi - 60 * SN)).video!;
    expect(v).toMatchObject({ say: 2, yenilenme: geceYarisi });
    expect(view(await izle(h, 'video-3', geceYarisi)).video).toMatchObject({ say: 1, kutu: false });
    for (let g = 1; g <= 3; g++) expect((await gunluk(h, geceYarisi + g * GUN)).body).toHaveProperty('kutu');
    expect(new Set(await videolar(h)).size).toBe(3);
  });

  it('kapalı ve dur kipinde yok; test kipinde yalnız test oyuncusu', async () => {
    const h = await hesap();
    const dur = ayar({ video: { sayi: 3, ara: 20 } }, 'dur');
    const test = ayar({ video: { sayi: 3, ara: 20 } }, 'test');
    for (const a of [null, dur, test]) expect((await izle(h, 'video-1', NOW, a)).status).toBe(404);
    expect((await h.rec()).parca).toBeUndefined();
    const t = await hesap({ ...TESTER, parca: { hos: true } });
    expect(view(await t.al(dur))).not.toHaveProperty('video');
    expect((await izle(t, 'video-1', NOW, test)).status).toBe(200);
    await izle(t, 'video-2', NOW + 60 * SN, test);
    const ilk = ((await izle(t, 'video-3', NOW + 120 * SN, test)).body as { kutu: string }).kutu;
    // test aracı süreleri açınca aynı gün yeni kutu, ayrı kimlikle
    expect(view(await t.iste('test', { op: 'sure' }, test, NOW + 180 * SN)).video!.say).toBe(0);
    await izle(t, 'video-4', NOW + 240 * SN, test);
    await izle(t, 'video-5', NOW + 300 * SN, test);
    const yeni = ((await izle(t, 'video-6', NOW + 360 * SN, test)).body as { kutu: string }).kutu;
    expect(await videolar(t)).toEqual([ilk, yeni]);
    expect(yeni).not.toBe(ilk);
  });

  it('aynı anda toplanan eşya sınırı video kutusunda da geçerli', async () => {
    const h = await hesap();
    for (let g = 0; g < 40; g++) {
      const r = await gunluk(h, NOW + g * GUN);
      await h.iste('ac', { id: (r.body as { kutu: string }).kutu }, V, NOW + g * GUN + HOUR, mulberry32(g + 1));
      const n = (await h.rec()).parca?.n ?? {};
      for (const d of PARCA_DERECE) expect(Object.keys(n).filter((id) => PARCA_ESYA[id] === d && n[id] > 0 && n[id] !== TAM).length).toBeLessThanOrEqual(DEGER.acik[d]);
    }
  });
});
