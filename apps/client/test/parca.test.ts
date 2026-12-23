import { beforeEach, describe, expect, it } from 'vitest';
import { birlesPlan, dilimOrta, dilimler, kutuPlan } from '../src/parcaPlan';

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const P = await import('../src/profile');
const M = await import('../src/parca');

type Yanit = { status: number; body: Record<string, unknown> } | null;
const ESYA = P.THEMES.filter((t) => t.kind === 'rack' && t.price > 0).slice(0, 3);
const [A, B] = ESYA.map((t) => t.id);
const gorunum = (o: Record<string, unknown> = {}) => ({ sahip: {}, acik: [], kutular: [], biten: [], gunAcik: false, gunAcilir: 0, ...o });

let hesap: string | null = 'h1';
let istekler: [string, unknown][] = [];
let yanit: (yol: string, govde: unknown) => Yanit = () => null;
let odenen: [number, string][] = [];

beforeEach(() => {
  mem.clear();
  P.resetProfile();
  hesap = 'h1';
  istekler = [];
  odenen = [];
  yanit = () => null;
  M.bindParca({
    id: () => hesap,
    api: async (_m, yol, govde) => {
      istekler.push([yol, govde]);
      return yanit(yol, govde);
    },
    flush: async () => undefined,
    ode: (kp, key) => void odenen.push([kp, key]),
    dereceler: { [A]: 'seyrek', [B]: 'efsane' },
  });
  M.forgetParca();
});

describe('parça kutuları: görünüm', () => {
  it('sunucu alanı göndermezse mekanik yok', () => {
    M.applyParca(undefined);
    expect(M.parcaAcik()).toBe(false);
    expect(M.parcaBalon()).toBe(0);
    expect(M.parcalar(A)).toEqual([]);
  });

  it('bozuk ve tanınmayan değerler düşer', () => {
    M.applyParca(gorunum({ sahip: { [A]: [3, 1, 3, 9, 'x'], 'rack-yok': [1] }, kutular: [{ id: 'k1', k: 'yeni' }, { k: 'oyun' }] }));
    expect(M.parcalar(A)).toEqual([1, 3]);
    expect(M.toplananlar().map((x) => x.esya.id)).toEqual([A]);
    expect(M.parcaView()!.kutular).toEqual([{ id: 'k1', k: 'oyun' }]);
  });

  it('başka hesabın görünümü gösterilmez', () => {
    M.applyParca(gorunum({ sahip: { [A]: [1] } }));
    hesap = 'h2';
    expect(M.parcaAcik()).toBe(false);
  });

  it('birleştirilen eşya sahipliğe eklenir, parçası görünmez', () => {
    M.applyParca(gorunum({ sahip: { [A]: [1, 2] }, acik: [A] }));
    expect(P.profile().ownedThemes).toContain(A);
    expect(M.parcalar(A)).toEqual([]);
  });

  it('balon: kutu + birleştirilmeyi bekleyen eşya', () => {
    M.applyParca(gorunum({ sahip: { [A]: [1, 2, 3, 4, 5, 6, 7], [B]: [2] }, kutular: [{ id: 'k1', k: 'oyun' }] }));
    expect(M.parcaBalon()).toBe(2);
    expect(M.toplananlar()[0].esya.id).toBe(A);
  });
});

describe('parça kutuları: işlemler', () => {
  it('yedi parçası tamam eşya KP ile alınmaz', () => {
    P.profile().kp = 1_000_000;
    M.applyParca(gorunum({ sahip: { [A]: [1, 2, 3, 4, 5, 6, 7] } }));
    expect(P.buyTheme(A)).toBe('locked');
    expect(P.profile().kp).toBe(1_000_000);
  });

  it('kopyanın KP\'si yinelenen yanıtta bir kez eklenir', async () => {
    M.applyParca(gorunum({ sahip: { [A]: [2] }, kutular: [{ id: 'k1', k: 'oyun' }] }));
    yanit = () => ({ status: 200, body: { parca: gorunum({ sahip: { [A]: [2] } }), sonuc: { tur: 'kopya', esya: A, no: 2, derece: 'seyrek', kp: 40, fis: 'f1' } } });
    const kp = P.profile().kp;
    const r = await M.kutuAcIstegi('k1');
    expect(r).toMatchObject({ ok: true, kazanc: { kp: 40 } });
    expect(await M.kutuAcIstegi('k1')).toMatchObject({ ok: true, kazanc: null });
    expect(P.profile().kp).toBe(kp + 40);
    expect(M.parcaBalon()).toBe(0);
  });

  it('yanıt gelmezse kutu yerinde kalır', async () => {
    M.applyParca(gorunum({ kutular: [{ id: 'k1', k: 'oyun' }] }));
    expect(await M.kutuAcIstegi('k1')).toEqual({ ok: false, neden: 'baglanti' });
    expect(M.parcaView()!.kutular).toHaveLength(1);
  });

  it('birleştirme sunucu tamam deyince sahipliğe girer', async () => {
    M.applyParca(gorunum({ sahip: { [A]: [1, 2, 3, 4, 5, 6, 7] } }));
    yanit = () => ({ status: 409, body: { reason: 'eksik' } });
    expect(await M.birlestirIstegi(A)).toEqual({ ok: false, neden: 'eksik' });
    expect(P.profile().ownedThemes).not.toContain(A);
    yanit = () => ({ status: 200, body: { parca: gorunum({ acik: [A] }), esya: A } });
    expect(await M.birlestirIstegi(A)).toEqual({ ok: true });
    expect(P.profile().ownedThemes.filter((x) => x === A)).toHaveLength(1);
  });

  it('KP kutusunun borcu hediyedeki yolla ödenir', async () => {
    M.applyParca(gorunum());
    yanit = () => ({ status: 200, body: { parca: gorunum({ kutular: [{ id: 'k9', k: 'kp' }] }), kutu: 'k9', borc: { key: 'b1', kp: 70 } } });
    expect(await M.kutuAl('a1')).toEqual({ ok: true, kutu: 'k9' });
    expect(odenen).toEqual([[70, 'b1']]);
  });

  it('7. gün kutusu: bağlantı yoksa istek saklanır, alınabilir olunca yinelenir', async () => {
    M.applyParca(gorunum());
    expect(await M.gunKutusu()).toEqual({ ok: false, neden: 'baglanti' });
    istekler = [];
    M.applyParca(gorunum({ gunAcik: false }));
    expect(istekler).toEqual([]);
    yanit = () => ({ status: 200, body: { parca: gorunum({ kutular: [{ id: 'g', k: 'gun' }] }), kutu: 'g' } });
    M.applyParca(gorunum({ gunAcik: true }));
    await new Promise((r) => setTimeout(r, 0));
    expect(istekler.map((x) => x[0])).toEqual(['/v1/parca/gun']);
    istekler = [];
    M.applyParca(gorunum({ gunAcik: true }));
    expect(istekler).toEqual([]);
  });

  it('7. gün kutusu yalnız o gün açılabiliyorsa söylenir (İstanbul günü)', () => {
    const gun = 86_400_000;
    const simdi = 20_000 * gun + 20 * 3_600_000; // İstanbul'da 23.00
    const an = 20_003 * gun - 3 * 3_600_000; // üç gün sonra 00.00
    M.applyParca(gorunum({ gunAcilir: an }));
    expect([2, 3, 4].map((k) => M.gunKutusuVar(k, simdi))).toEqual([false, true, true]);
    M.applyParca(gorunum({ gunAcilir: undefined }));
    expect(M.gunKutusuVar(6, simdi)).toBe(false);
  });

  it('yeni kutu verilmiyorken 7. gün isteği gitmez', async () => {
    M.applyParca(gorunum({ gunAcilir: undefined }));
    expect(await M.gunKutusu()).toEqual({ ok: false, neden: 'yok' });
    expect(istekler).toEqual([]);
  });

  it('görünümdeki işlenmemiş KP bir kez eklenir', () => {
    const kp = P.profile().kp;
    M.applyParca(gorunum({ fis: [{ id: 'ps:1', kp: 300 }] }));
    M.applyParca(gorunum({ fis: [{ id: 'ps:1', kp: 300 }] }));
    expect(P.profile().kp).toBe(kp + 300);
  });

  it('açılan kutunun fişi görünümde de gelse KP çağırana döner, bir kez eklenir', async () => {
    M.applyParca(gorunum());
    const fis = { id: 'pk:k1', kp: 40 };
    yanit = () => ({ status: 200, body: { parca: gorunum({ fis: [fis] }), sonuc: { tur: 'biten', derece: 'seyrek', kp: 40, fis: fis.id } } });
    const kp = P.profile().kp;
    expect(await M.kutuAcIstegi('k1')).toMatchObject({ ok: true, kazanc: { kp: 40 } });
    M.applyParca(gorunum({ fis: [fis] }));
    expect(P.profile().kp).toBe(kp + 40);
  });

  it('sync yanıtında profil yazılır, istek bir kez yinelenir', async () => {
    M.applyParca(gorunum());
    yanit = () => ({ status: 409, body: { reason: 'sync' } });
    expect(await M.kutuAcIstegi('k1')).toEqual({ ok: false, neden: 'sync' });
    expect(istekler).toHaveLength(2);
  });

  it('sıfırlama yalnız sunucunun geri listesini sahiplikten çıkarır', async () => {
    M.applyParca(gorunum({ acik: [A] }));
    P.profile().ownedThemes.push(B);
    yanit = () => ({ status: 200, body: { parca: gorunum(), geri: [A] } });
    expect(await M.parcaTest({ op: 'sifirla' })).toBe(true);
    expect(P.profile().ownedThemes).not.toContain(A);
    expect(P.profile().ownedThemes).toContain(B);
  });

  it('oyun sonu iletisi aynı kutuyu iki kez eklemez', () => {
    M.applyParca(gorunum());
    M.kutuGeldi('k1');
    M.kutuGeldi('k1');
    expect(M.parcaBalon()).toBe(1);
  });
});

describe('parça kutuları: plan ve dilimler', () => {
  it('az animasyonda bekleme yok', () => {
    expect(kutuPlan(true).bitis).toBe(0);
    expect(birlesPlan(true).bitis).toBe(0);
    expect(kutuPlan(false).yerles.bas + kutuPlan(false).yerles.sure).toBeLessThanOrEqual(kutuPlan(false).bitis);
  });

  it.each([true, false])('yedi dilim resmin tamamını boşluksuz ve binmesiz kaplar (yatay: %s)', (yatay) => {
    const [w, h] = yatay ? [392, 196] : [148, 205];
    const ds = dilimler(yatay, w, h);
    expect(ds).toHaveLength(7);
    const icinde = (ns: (typeof ds)[number], x: number, y: number) => {
      let ic = false;
      for (let i = 0, j = ns.length - 1; i < ns.length; j = i++) {
        const [xi, yi] = ns[i];
        const [xj, yj] = ns[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ic = !ic;
      }
      return ic;
    };
    for (let x = 1.37; x < w; x += 7.3) for (let y = 1.71; y < h; y += 7.9) expect(ds.filter((d) => icinde(d, x, y)).length).toBe(1);
    for (let no = 1; no <= 7; no++) expect(icinde(ds[no - 1], ...(dilimOrta(yatay, w, h, no) as [number, number]))).toBe(true);
  });
});
