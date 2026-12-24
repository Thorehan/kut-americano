import { beforeEach, describe, expect, it, vi } from 'vitest';

const d = vi.hoisted(() => ({ hesap: null as string | null, yeni: true }));
vi.mock('../src/account', () => ({ accountId: () => d.hesap }));
vi.mock('../src/ustaIpucu', () => ({ yeniOyuncu: () => d.yeni }));

const kutu = new Map<string, string>();
let bozuk = false;
vi.stubGlobal('localStorage', {
  getItem: (k: string) => kutu.get(k) ?? null,
  setItem: (k: string, v: string) => {
    if (bozuk) throw new Error('dolu');
    kutu.set(k, v);
  },
  removeItem: (k: string) => void kutu.delete(k),
});

const yukle = async () => {
  vi.resetModules();
  return import('../src/gizlilik');
};
beforeEach(() => {
  kutu.clear();
  bozuk = false;
  Object.assign(d, { hesap: null, yeni: true });
});

describe('gizlilik bilgilendirmesi', () => {
  it('metin yayınlanana kadar kapalı: hiçbir oyuncuya çıkmaz', async () => {
    const G = await yukle();
    expect(G.GIZLILIK_YAYINDA).toBe(false);
    expect(G.siradakiGizlilik()).toBeNull();
    d.hesap = 'h';
    d.yeni = false;
    expect(G.siradakiGizlilik()).toBeNull();
  });

  it('yeni oyuncu, eski oyuncu, metin değişikliği; görülünce çıkmaz', async () => {
    const { gizlilikHali } = await yukle();
    const h = (gorulen: number, surum: number, yeniOyuncu: boolean) => gizlilikHali({ yayinda: true, gorulen, surum, yeniOyuncu });
    expect(h(0, 1, true)).toBe('ilk');
    expect(h(0, 1, false)).toBe('eski');
    expect(h(1, 1, true)).toBeNull();
    expect(h(1, 2, false)).toBe('yeni');
    expect(h(1, 2, true)).toBe('yeni');
    expect(h(3, 2, false)).toBeNull();
  });

  it('görülen sürüm saklanır; depolama yazılamazsa aynı açılışta yinelenmez', async () => {
    let G = await yukle();
    expect(G.gorulenSurum()).toBe(0);
    G.gizlilikGoruldu();
    G = await yukle();
    expect(G.gorulenSurum()).toBe(G.GIZLILIK_SURUM);
    kutu.clear();
    bozuk = true;
    G = await yukle();
    G.gizlilikGoruldu();
    expect(G.gorulenSurum()).toBe(G.GIZLILIK_SURUM);
  });

  it('yeni oyuncunun hesabı ekran görülene kadar bekler, görülünce açılır; var olan oyuncu beklemez', async () => {
    const G = await yukle();
    const { hesapKapisi, kapidaBekle } = await import('../src/net/gizlilikKayit');
    const ilk = () => G.gizlilikHali({ yayinda: true, gorulen: G.gorulenSurum(), surum: G.GIZLILIK_SURUM, yeniOyuncu: d.yeni }) === 'ilk';
    hesapKapisi(ilk);
    d.yeni = false;
    expect(kapidaBekle()).toBeNull();
    d.yeni = true;
    let acildi = false;
    const soz = kapidaBekle()!.then(() => (acildi = true));
    await new Promise((r) => setTimeout(r));
    expect(acildi).toBe(false);
    G.gizlilikGoruldu();
    await soz;
    expect(kapidaBekle()).toBeNull();
  });

  it('değişenler: yalnız görülenden sonrakiler, yenisi başta, en çok üç', async () => {
    const { KISA, degisenler } = await yukle();
    const s = (ad: string) => ({ ...KISA[0], ad });
    const liste = { 2: [s('iki')], 3: [s('üç'), s('üç b')], 4: [s('dört')] };
    expect(degisenler(3, liste).map((x) => x.ad)).toEqual(['dört']);
    expect(degisenler(1, liste).map((x) => x.ad)).toEqual(['dört', 'üç', 'üç b']);
  });

  it('veri sorumlusunun adı yazılmadan yayına alınamaz', async () => {
    const { GIZLILIK_YAYINDA, SORUMLU_AD } = await yukle();
    expect(!GIZLILIK_YAYINDA || SORUMLU_AD.length > 0).toBe(true);
  });

  it('her yeni sürümün neyi değiştirdiği yazılı', async () => {
    const { DEGISEN, GIZLILIK_SURUM } = await yukle();
    for (let s = 2; s <= GIZLILIK_SURUM; s++) expect(DEGISEN[s]?.length).toBeGreaterThan(0);
  });

  it('bilgilendirme onay istemez', async () => {
    const { KISA } = await yukle();
    expect(KISA.map((r) => `${r.ad} ${r.alt}`).join(' ').toLocaleLowerCase('tr')).not.toMatch(/kabul|onay|18/);
  });
});
