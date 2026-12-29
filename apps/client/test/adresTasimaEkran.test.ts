import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Oyunun adresi değişince hesabı taşıma: bağlantı, küçük paket ve "duyuru yoksa hiçbir şey olmaz". */
const hesap = vi.hoisted(() => ({
  yetenek: null as string[] | null,
  id: null as string | null,
  bekliyor: false,
  bagli: false,
  tasindi: false,
  yarim: false,
  ilerleme: null as string[] | null,
  bilgi: null as unknown,
  soruldu: 0,
  bitir: null as unknown,
  vazgec: 0,
  yenile: 0,
  kodlar: [] as string[],
  bekleyen: [] as Promise<void>[],
  surum: 0,
}));
vi.mock('../src/account', () => ({
  accountId: () => hesap.id,
  authStatus: () => 'off',
  movePending: () => false,
  movedAway: () => false,
  sessionDropped: () => false,
  providerLinked: () => hesap.bagli,
  signInWith: vi.fn(),
  surumYetenek: async () => (hesap.surum++, hesap.yetenek),
  hesapBeklesin: (s: Promise<void>) => void hesap.bekleyen.push(s),
  tasiKodu: (c: string) => void (hesap.kodlar.push(c), (hesap.bekliyor = true)),
  tasiBekliyor: () => hesap.bekliyor,
  tasiBasla: vi.fn(async () => ({ ok: true, code: KOD, validMs: 1000 })),
  tasiBilgi: async () => {
    hesap.soruldu++;
    const r = (await hesap.bilgi) as { reason?: string };
    if (r.reason === 'bitti' && !hesap.yarim) hesap.bekliyor = false; // account.ts gibi: geçersiz kod unutulur
    return r;
  },
  tasiBitir: async () => hesap.bitir,
  tasiVazgec: () => void hesap.vazgec++,
  tasiYarim: () => hesap.yarim,
  tasindiMi: () => hesap.tasindi,
}));
const pencere = vi.hoisted(() => vi.fn());
vi.mock('../src/ui/formWindow', () => ({ formWindow: pencere }));
vi.mock('../src/ui/koru', () => ({ providerButtons: vi.fn() }));
vi.mock('../src/ui/login', () => ({ alone: (f: () => Promise<void>) => f(), deviceLabel: () => '', guestProgress: () => hesap.ilerleme, reloadGame: () => void hesap.yenile++ }));
vi.mock('../src/ui/rewards', () => ({ fmt: String }));
vi.mock('../src/ui/saglayici', () => ({ drawable: () => ['google'], linkedProviders: () => [], providerName: () => 'Google', shownProviders: () => ['google'] }));
vi.mock('../src/net/connection', () => ({ connection: { session: null }, clientCaps: () => [] }));
vi.mock('../src/net/matchmaking', () => ({ matchQueue: { active: false } }));
vi.mock('../src/net/online', () => ({ isOffline: () => false }));

const KOD = `k${'a'.repeat(19)}.${'B'.repeat(40)}`;
const ESKI = 'https://thorehan.github.io/kut-americano/';
const YENI = 'https://oyna.kuralokey.com/';

const depo = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k) };
};
let gidilen: string[] = [];
let istenen: string[] = [];

/** Oyunun o adreste açılması. `yeni`: yeni adres yanıt veriyor mu. */
async function ac(href: string, yeni = true) {
  vi.resetModules();
  gidilen = [];
  istenen = [];
  pencere.mockReset();
  const u = new URL(href);
  const yer = { href, origin: u.origin, hostname: u.hostname, pathname: u.pathname, search: u.search, hash: u.hash, assign: (x: string) => void gidilen.push(x), replace: (x: string) => void gidilen.push(x), reload: () => {} };
  vi.stubGlobal('location', yer);
  vi.stubGlobal('history', { state: null, replaceState: (_: unknown, __: string, p: string) => void (yer.hash = new URL(p, href).hash) });
  vi.stubGlobal('navigator', { userAgent: '' });
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('fetch', async (x: string) => {
    istenen.push(x);
    if (!yeni) throw new Error('yok');
    return { ok: true, json: async () => ({ id: 'x' }) };
  });
  const m = await import('../src/adresTasima');
  m.adresAcilisi(() => false);
  await vi.advanceTimersByTimeAsync(10);
  return m;
}
const menu = () => ({ acik: () => true, bosalinca: async () => {}, oda: false, oyunaDon: () => {} });

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(hesap, { yetenek: null, id: null, bekliyor: false, bagli: false, tasindi: false, yarim: false, ilerleme: null, bilgi: { ok: false, status: 0, message: '' }, soruldu: 0, bitir: null, vazgec: 0, yenile: 0, kodlar: [], bekleyen: [], surum: 0 });
  vi.stubGlobal('localStorage', depo());
  vi.stubGlobal('sessionStorage', depo());
});

describe('bağlantı', () => {
  it('taraf yalnız iki canlı adreste, uygulamada hiç', async () => {
    const { tarafOf } = await ac('http://localhost:5173/');
    const t = (x: string, u = false) => tarafOf(new URL(x) as unknown as Location, u);
    expect(t(ESKI)).toBe('eski');
    expect(t(YENI)).toBe('yeni');
    expect(t('https://thorehan.github.io/baska/')).toBe(null);
    expect(t('https://oyna.kuralokey.com.ornek.net/')).toBe(null);
    expect(t(YENI, true)).toBe(null);
  });
  it('oda, davet ve hesap aynen geçer, sürüm işareti düşer', async () => {
    const { gecisAdresi, YENI: y } = await ac(YENI);
    expect(gecisAdresi(y, '?oda=ABCD&v=123&davet=XY12', { aktar: KOD, yerel: '' })).toBe(`${YENI}?oda=ABCD&davet=XY12#aktar=${KOD}`);
    expect(gecisAdresi(y, '?hesap=sil')).toBe(`${YENI}?hesap=sil`);
  });
  it('bozuk kod ve #devam okunmaz', async () => {
    const { gelenOku } = await ac(YENI);
    expect(gelenOku(`#aktar=${KOD}&yerel=ab`)).toEqual({ aktar: KOD, yerel: 'ab' });
    expect(gelenOku('#giris=1')).toEqual({ giris: true });
    for (const x of ['', '#', `#devam=${KOD}`, '#aktar=kisa', '#aktar=<b>', '#yerel=ab']) expect(gelenOku(x)).toBe(null);
  });
});

describe('sunucu duyurmadıysa', () => {
  it.each([['duyuru yok', ['misafir']], ['sunucuya ulaşılamadı', null]])('%s: eski adreste ne pencere ne yönlendirme', async (_, y) => {
    hesap.yetenek = y;
    const m = await ac(`${ESKI}?oda=ABCD`);
    await Promise.all(hesap.bekleyen); // hesap açma serbest
    expect(gidilen).toEqual([]);
    expect(istenen).toEqual([]);
    hesap.id = 'k1';
    const { adresIsi, getirSatiri } = await import('../src/ui/adresTasima');
    await adresIsi()?.(menu());
    expect(pencere).not.toHaveBeenCalled();
    expect(getirSatiri()).toBe(false);
    expect(m.aktarmaDuyuldu()).not.toBe(true);
    if (y) expect(adresIsi()).toBe(null); // öğrenildikten sonra menü bugünkü yoldan açılır
  });
  it('başka adreste (yerel, uygulama) sunucuya bile sorulmaz', async () => {
    await ac('http://localhost:5173/');
    const { adresIsi } = await import('../src/ui/adresTasima');
    expect(adresIsi()).toBe(null);
    expect([hesap.surum, hesap.bekleyen.length]).toEqual([0, 0]);
  });
  it('yeni adreste bağlantısız gelen: iş yok, karşılamada satır yok', async () => {
    hesap.yetenek = ['misafir'];
    await ac(YENI);
    const { adresIsi, getirSatiri } = await import('../src/ui/adresTasima');
    expect(adresIsi()).toBe(null);
    expect(getirSatiri()).toBe(false);
    expect(hesap.bekleyen).toEqual([]);
  });
});

describe('sunucu duyurduysa', () => {
  beforeEach(() => void (hesap.yetenek = ['adresTasima']));
  it('hesabı olmayan, parametreleriyle doğrudan geçer', async () => {
    await ac(`${ESKI}?oda=ABCD&v=9`);
    expect(gidilen).toEqual([`${YENI}?oda=ABCD`]);
  });
  it('yeni adres açılmıyorsa kimse gönderilmez, hesap burada açılır', async () => {
    await ac(`${ESKI}?oda=ABCD`, false);
    await Promise.all(hesap.bekleyen);
    expect(gidilen).toEqual([]);
  });
  it('iPhone ana ekran simgesinde yönlendirme yok', async () => {
    const { iphoneSimgesi } = await ac(YENI);
    expect(iphoneSimgesi({ standalone: true })).toBe(true);
    expect(iphoneSimgesi({})).toBe(false);
  });
  it('hesabı olana sorulur, kendiliğinden gönderilmez; "şimdi değil" o gün yeter', async () => {
    hesap.id = 'k1';
    await ac(ESKI);
    expect(gidilen).toEqual([]);
    pencere.mockResolvedValue('kal');
    const { adresIsi } = await import('../src/ui/adresTasima');
    await adresIsi()!(menu());
    await adresIsi()!(menu());
    expect(pencere.mock.calls.map((c) => c[0])).toEqual(['Oyunumuz taşındı']);
    // yeni adresten "Eski adresi aç" ile gelen aynı gün yeniden görür
    await ac(`${ESKI}#getir=1`);
    pencere.mockResolvedValue('kal');
    await (await import('../src/ui/adresTasima')).adresIsi()!(menu());
    expect(pencere).toHaveBeenCalledTimes(1);
  });
  it('silme bağlantısıyla gelene taşıma sorulmaz', async () => {
    hesap.id = 'k1';
    await ac(`${ESKI}?hesap=sil`);
    await (await import('../src/ui/adresTasima')).adresIsi()!(menu());
    expect(pencere).not.toHaveBeenCalled();
  });
  it('taşınmış hesap: kısa pencere, bir kez', async () => {
    Object.assign(hesap, { id: 'k1', tasindi: true });
    await ac(ESKI);
    const { adresIsi } = await import('../src/ui/adresTasima');
    await adresIsi()!(menu());
    await adresIsi()!(menu());
    expect(pencere.mock.calls.map((c) => c[0])).toEqual(['Hesabın yeni adreste']);
  });
  it('yeni adreste kod adresten silinir, karar verilene dek hesap açılmaz', async () => {
    const m = await ac(`${YENI}?oda=ABCD#aktar=${KOD}&yerel=e30`);
    expect(hesap.kodlar).toEqual([KOD]);
    expect(location.hash).toBe('');
    let acildi = false;
    void hesap.bekleyen[0].then(() => (acildi = true));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(acildi).toBe(false);
    m.kararVerildi();
    await vi.advanceTimersByTimeAsync(0);
    expect(acildi).toBe(true);
  });
  it('Google sayfayı yenilese de giriş beklenir; girince tercihler yerleşir', async () => {
    const { paketKodla } = await import('../src/adresPaketi');
    let m = await ac(`${YENI}#giris=1&yerel=${paketKodla({ s: 1, ses: '1' })}`);
    expect(m.girisBekliyor()).toBe(true);
    m = await ac(YENI);
    expect(m.girisBekliyor()).toBe(true);
    hesap.bagli = true;
    m = await ac(YENI);
    expect(m.girisBekliyor()).toBe(false);
    expect(localStorage.getItem('kut-muted')).toBe('1');
  });
});

describe('yarıda kalan aktarma', () => {
  const YOK = { ok: false, status: 0, message: 'yok' };
  const BITTI = { ok: false, status: 410, reason: 'bitti', message: '' };
  const ackAc = async (d: object, cevap: unknown) => {
    Object.assign(hesap, { yetenek: ['adresTasima'], bekliyor: true }, d);
    await ac(YENI);
    pencere.mockResolvedValue(cevap);
    await (await import('../src/ui/adresTasima')).adresIsi()!(menu());
    return pencere.mock.calls.map((c) => c[0] as string);
  };
  it('onaylanmış: sormadan sürer', async () => {
    expect(await ackAc({ yarim: true, bitir: { ok: true } }, null)).toEqual([]);
    expect([hesap.yenile, hesap.vazgec]).toEqual([1, 0]);
  });
  it('yanıt yine gelmez, oyuncu "şimdi değil" derse anahtar unutulmaz', async () => {
    expect(await ackAc({ yarim: true, bitir: YOK }, false)).toEqual(['Hesabını getir']);
    expect([hesap.yenile, hesap.vazgec]).toEqual([0, 0]);
  });
  it('bilgi okunamasa da kapanmış sayılmaz; burada ilerleme varsa sorulur', async () => {
    expect(await ackAc({ yarim: true, bilgi: BITTI, ilerleme: ['Seviye 3'] }, 'kal')).toEqual(['Hangi hesap kalsın?']);
    expect(hesap.vazgec).toBe(0);
  });
  it('sunucu kesin "bitti" derse kod ve anahtar unutulur', async () => {
    expect(await ackAc({ yarim: true, bitir: BITTI }, undefined)).toEqual(['Bağlantı geçersiz']);
    expect(hesap.vazgec).toBe(1);
  });
  it('onaydan önce vazgeçen: kod unutulur', async () => {
    expect(await ackAc({ bilgi: { ok: true, name: 'A', level: 1, kp: 1, badges: 0 } }, 'kal')).toEqual(['Hesabını getir']);
    expect(hesap.vazgec).toBe(1);
  });
});

describe('yeni adreste onayın zamanı', () => {
  const HESAP = { ok: true, name: 'A', level: 1, kp: 1, badges: 0 };
  const BITTI = { ok: false, status: 410, reason: 'bitti', message: '' };
  const YOK = { ok: false, status: 0, message: 'yok' };
  /** Bağlantıyla açılış; dönen `cevapla` sunucunun yanıtını verir. */
  const gel = async (d: object = {}) => {
    let cevapla!: (r: unknown) => void;
    Object.assign(hesap, { yetenek: ['adresTasima'], bilgi: new Promise((r) => (cevapla = r)) }, d);
    await ac(`${YENI}#aktar=${KOD}`);
    pencere.mockResolvedValue('kal');
    const { adresIsi } = await import('../src/ui/adresTasima');
    let hesapAcilir = false;
    void hesap.bekleyen[0].then(() => (hesapAcilir = true));
    return { adresIsi, cevapla, hesapAcilir: () => hesapAcilir };
  };
  const menude = (m = { acik: true }) => ({ m, is: { ...menu(), acik: () => m.acik } });
  const acilan = () => pencere.mock.calls.map((c) => c[0] as string);
  const dur = () => vi.advanceTimersByTimeAsync(1);

  it('özet menü çizilmeden istenir, pencere menüyle açılır ve ikinci kez istenmez', async () => {
    const { adresIsi, cevapla } = await gel();
    expect(hesap.soruldu).toBe(1);
    cevapla(HESAP);
    await dur();
    await adresIsi()!(menu());
    expect(acilan()).toEqual(['Hesabını getir']);
    expect(hesap.soruldu).toBe(1);
  });
  it('kod menüden önce geçersiz çıksa da oyuncuya söylenir ve hesap açılabilir', async () => {
    const { adresIsi, cevapla, hesapAcilir } = await gel();
    cevapla(BITTI);
    await dur();
    expect(hesap.bekliyor).toBe(false);
    await adresIsi()!(menu());
    expect(acilan()).toEqual(['Bağlantı geçersiz']);
    expect(hesapAcilir()).toBe(true);
    expect(adresIsi()).toBe(null);
  });
  it('yüklenirken ulaşılamadıysa menüde yeniden istenir', async () => {
    const { adresIsi, cevapla } = await gel();
    cevapla(YOK);
    await dur();
    hesap.bilgi = HESAP;
    await adresIsi()!(menu());
    expect(acilan()).toEqual(['Hesabını getir']);
    expect(hesap.soruldu).toBe(2);
  });
  it.each([['özet', HESAP, 'Hesabını getir'], ['geçersiz kod', BITTI, 'Bağlantı geçersiz']])('oyuna giren oyuncuda açılmaz, menüye dönünce açılır (%s)', async (_, r, ad) => {
    const { adresIsi, cevapla, hesapAcilir } = await gel();
    const ilk = menude();
    const is = adresIsi()!(ilk.is);
    await dur();
    ilk.m.acik = false; // masaya girdi
    cevapla(r);
    await is;
    expect(acilan()).toEqual([]);
    expect(hesapAcilir()).toBe(false); // karar bekliyor: boşuna hesap açılmaz
    await adresIsi()!(menu());
    expect(acilan()).toEqual([ad]);
    expect(hesapAcilir()).toBe(true);
    expect(hesap.soruldu).toBe(1);
  });
  it('oyundayken ilerleyen oyuncuya dönünce hangi hesabın kalacağı sorulur', async () => {
    const { adresIsi, cevapla } = await gel();
    const ilk = menude();
    const is = adresIsi()!(ilk.is);
    await dur();
    ilk.m.acik = false;
    cevapla(HESAP);
    await is;
    hesap.ilerleme = ['Seviye 2'];
    await adresIsi()!(menu());
    expect(acilan()).toEqual(['Hangi hesap kalsın?']);
  });
  it.each([['açıldı', { ok: true }, 1, []], ['geçersiz çıktı', BITTI, 0, ['Bağlantı geçersiz']]])('yarıda kalan aktarmanın sonucu oyunda değil menüde işlenir (%s)', async (_, r, yenile, ad) => {
    let bitir!: (r: unknown) => void;
    Object.assign(hesap, { yetenek: ['adresTasima'], bekliyor: true, yarim: true, bitir: new Promise((r) => (bitir = r)) });
    await ac(YENI);
    expect(hesap.soruldu).toBe(0);
    const { adresIsi } = await import('../src/ui/adresTasima');
    const ilk = menude();
    const is = adresIsi()!(ilk.is);
    await dur();
    ilk.m.acik = false;
    Object.assign(hesap, { bekliyor: false, yarim: false });
    bitir(r);
    await is;
    expect([hesap.yenile, acilan()]).toEqual([0, []]);
    let hesapAcilir = false;
    void hesap.bekleyen[0].then(() => (hesapAcilir = true));
    await adresIsi()!(menu());
    expect([hesap.yenile, acilan(), hesapAcilir]).toEqual([yenile, ad, true]);
    expect(adresIsi()).toBe(null);
  });
  /** Açılan pencereler: başlığı, yazdıkları ve düğmeleri (gerçek kurucular sahte pencereye karşı). */
  const pencereler = () => {
    const p: { ad: string; boy: unknown; yazi: string; bas: Record<string, () => void>; soluk: string[]; acik: boolean }[] = [];
    pencere.mockImplementation((ad: string, boy: unknown, kur: (w: object) => void) => new Promise((bitir) => {
      const x = { ad, boy, yazi: '', bas: {} as Record<string, () => void>, soluk: [] as string[], acik: true };
      p.push(x);
      const yaz = (ps: (string | { t: string })[]) => void (x.yazi += ps.map((y) => (typeof y === 'string' ? y : y.t)).join(''));
      kur({
        text: yaz,
        chips: yaz,
        cards: (l: { t: string }[][]) => l.forEach(yaz),
        bekleme: (ps: (string | { t: string })[], yer: () => void) => (yer(), (x.yazi = ''), yaz(ps)),
        messageRow: () => {},
        button: (t: string, _: string, f: () => void) => ((x.bas[t] = f), { classList: { add: () => void x.soluk.push(t), remove: () => {} } }),
        buttons: () => {},
        done: (v: unknown) => x.acik && ((x.acik = false), bitir(v)),
      });
    }));
    return p;
  };
  it('yanıt gecikirse bekleme penceresi çıkar, yanıt gelince yerini onaya bırakır', async () => {
    const { adresIsi, cevapla } = await gel();
    const p = pencereler();
    void adresIsi()!(menu());
    await vi.advanceTimersByTimeAsync(190);
    expect(p).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(20);
    expect(p.map((x) => [x.ad, x.yazi, x.soluk, Object.keys(x.bas)])).toEqual([['Hesabını getir', 'Hesabın getiriliyor…\nBirkaç saniye sürebilir.', ['Bekle…'], ['Bekle…', 'Şimdi değil']]]);
    p[0].bas['Bekle…'](); // bir şey yapmaz
    expect(p[0].acik).toBe(true);
    cevapla(HESAP);
    await dur();
    expect(p.map((x) => [x.ad, x.acik])).toEqual([['Hesabını getir', false], ['Hesabını getir', true]]);
    expect(p[1].yazi).toContain('A hesabı bu adreste açılsın mı?');
    expect(p[1].boy).toEqual(p[0].boy);
  });
  it('yanıt hazırsa ya da hemen gelirse bekleme penceresi hiç çıkmaz', async () => {
    const { adresIsi, cevapla } = await gel();
    const p = pencereler();
    void adresIsi()!(menu());
    await vi.advanceTimersByTimeAsync(150);
    cevapla(HESAP);
    await vi.advanceTimersByTimeAsync(1000);
    expect(p).toHaveLength(1);
    expect(p[0].yazi).toContain('açılsın mı?');
  });
  it('beklerken "Şimdi değil": kod unutulur, hesap açılır, geç gelen yanıt pencere açmaz', async () => {
    const { adresIsi, cevapla, hesapAcilir } = await gel();
    const p = pencereler();
    const is = adresIsi()!(menu());
    await vi.advanceTimersByTimeAsync(300);
    p[0].bas['Şimdi değil']();
    await is;
    expect([hesap.vazgec, hesapAcilir()]).toEqual([1, true]);
    cevapla(HESAP);
    await vi.advanceTimersByTimeAsync(1000);
    expect(p).toHaveLength(1);
  });
  it('bekleme penceresi iki hesap sorulacaksa onun genişliğindedir; ulaşılamazsa yeniden denenirken yine çıkar', async () => {
    const { adresIsi, cevapla } = await gel({ ilerleme: ['Seviye 3'] });
    const p = pencereler();
    void adresIsi()!(menu());
    await vi.advanceTimersByTimeAsync(300);
    cevapla(YOK);
    await dur();
    expect(p[1].yazi).toContain('Hesabın şu an açılamadı.');
    let ikinci!: (r: unknown) => void;
    hesap.bilgi = new Promise((r) => (ikinci = r));
    p[1].bas['Yeniden dene']();
    await vi.advanceTimersByTimeAsync(300);
    expect(p[2].yazi).toContain('Hesabın getiriliyor…');
    ikinci(HESAP);
    await dur();
    expect(p[3].ad).toBe('Hangi hesap kalsın?');
    expect(p[2].boy).toEqual(p[3].boy);
  });
  it('gövdesi yolda kesilen yanıt ekrana yazılmaz, yeniden denenebilir', async () => {
    const { adresIsi } = await gel({ bilgi: { ok: true, name: 'undefined', level: NaN, kp: NaN, badges: NaN } });
    const p = pencereler();
    void adresIsi()!(menu());
    await dur();
    expect(p.map((x) => x.yazi)).toEqual(['Hesabın şu an açılamadı.\nSunucuya ulaşılamadı, internetini kontrol et.']);
  });
  it('bekleme süresi dolmadan oyuna girende bekleme penceresi de açılmaz', async () => {
    const { adresIsi, cevapla } = await gel();
    const p = pencereler();
    const ilk = menude();
    const is = adresIsi()!(ilk.is);
    await dur();
    ilk.m.acik = false;
    await vi.advanceTimersByTimeAsync(1000);
    cevapla(HESAP);
    await is;
    expect(p).toHaveLength(0);
  });
  it('Google girişi de oyunda açılmaz, menüde açılır', async () => {
    let duyur!: (y: string[]) => void;
    hesap.yetenek = new Promise((r) => (duyur = r)) as never;
    await ac(`${YENI}#giris=1`);
    pencere.mockResolvedValue(false);
    const { adresIsi } = await import('../src/ui/adresTasima');
    const ilk = menude();
    const is = adresIsi()!(ilk.is);
    await dur();
    ilk.m.acik = false;
    duyur(['adresTasima']);
    await is;
    expect(acilan()).toEqual([]);
    await adresIsi()!(menu());
    expect(acilan()).toEqual(['Hesabını getir']);
  });
});

describe('küçük paket', () => {
  it('gidip gelir, Türkçe ad bozulmaz, tanınmayan atılır', async () => {
    const { paketTopla, paketKodla, paketCoz, paketYaz } = await import('../src/adresPaketi');
    localStorage.setItem('kut-muted', '1');
    localStorage.setItem('kut-last-mode', 'team');
    localStorage.setItem('kut-online-table', 'yok-boyle-masa');
    localStorage.setItem('kut-usta', JSON.stringify({ gor: ['menu', 'ğüşıöç'], hos: 'tamam', baska: 1 }));
    localStorage.setItem('kut-account', 'gizli');
    localStorage.setItem('kut-parca-gun', '1');
    const kod = paketKodla(paketTopla());
    expect(kod).toMatch(/^[A-Za-z0-9_-]+$/);
    const p = paketCoz(kod)!;
    expect(p).toEqual({ s: 1, ses: '1', mod: 'team', gun: '1', usta: { kapali: false, gor: ['menu', 'ğüşıöç'], hos: 'tamam' } });
    vi.stubGlobal('localStorage', depo());
    paketYaz(p);
    expect([localStorage.getItem('kut-muted'), localStorage.getItem('kut-last-mode'), localStorage.getItem('kut-account')]).toEqual(['1', 'team', null]);
  });
  it('bozuk, büyük ya da başka sürüm paket atılır', async () => {
    const { paketCoz } = await import('../src/adresPaketi');
    const k = (x: unknown) => btoa(JSON.stringify(x)).replace(/=+$/, '');
    for (const x of [null, '', '!!', 'a'.repeat(8001), k({ s: 2, ses: '1' }), k([1]), k(null), k('x')]) expect(paketCoz(x)).toBe(null);
    expect(paketCoz(k({ s: 1, ses: '5', kp: 99999, boy: {} }))).toEqual({ s: 1 });
  });
});
