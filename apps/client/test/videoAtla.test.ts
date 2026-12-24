import { beforeEach, expect, it, vi } from 'vitest';

/** Ödüllü video beklemesi: yalnız sunucunun doğruladığı test oyuncusunda atlanır (ekran yok, çizim sayılır). */
const h = vi.hoisted(() => ({ tester: false, reklam: null as null | Promise<unknown>, dugme: [] as { yazi: string; gorunur: boolean; bas: () => void }[], cizim: 0, sureler: [] as number[], bitir: [] as (() => void)[], say: 0, gorev: [] as string[] }));
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/account', () => ({ testerConfirmed: () => h.tester }));
vi.mock('../src/ads', () => ({ nativeAds: () => h.reklam }));
vi.mock('../src/profile', () => ({ award: () => null, countVideo: () => void h.say++ }));
vi.mock('../src/progress', () => ({ record: (k: string) => void h.gorev.push(k) }));
vi.mock('../src/sfx', () => ({ haptic: () => {}, sfx: { chime: () => {} } }));
vi.mock('../src/ui/rewards', () => ({ showBadge: () => {} }));
vi.mock('../src/ui/icons', () => ({ icon: (n: string) => n }));
vi.mock('../src/ui/videoYolu', () => ({ videoKutusu: () => {} }));
vi.mock('../src/ui/tokens', () => ({ HAPTIC: {}, decorative: () => false }));

const oge = (): unknown => new Proxy({}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : () => oge()) });
vi.mock('../src/ui/text', () => ({ txt: () => (h.cizim++, oge()) }));
vi.mock('../src/ui/Button', () => ({
  Button: function (_s: unknown, _x: number, _y: number, _w: number, _h: number, yazi: string, bas: () => void) {
    const d = { yazi, bas, gorunur: true };
    h.dugme.push(d);
    const b: unknown = new Proxy({}, { get: (_t, k) => (...a: unknown[]) => (k === 'setVisible' && (d.gorunur = !!a[0]), k === 'getData' ? undefined : b) });
    return b;
  },
}));
const sahne = {
  add: new Proxy({}, { get: () => () => (h.cizim++, oge()) }),
  time: { delayedCall: () => {} },
  tweens: {
    add: (t: { duration: number; onComplete?: () => void; onUpdate?: () => void; targets: { v?: number } }) => {
      if (t.onUpdate) {
        h.sureler.push(t.duration);
        h.bitir.push(() => ((t.targets.v = 1), t.onComplete!()));
      }
      return { remove: () => {} };
    },
  },
};
const oynat = async (gunluk = true) => {
  const { playRewardedVideo } = await import('../src/ui/videoAd');
  let sonuc: boolean | null = null;
  void playRewardedVideo(sahne as never, '+100 KP', gunluk).then((v) => (sonuc = v));
  await new Promise((r) => setTimeout(r));
  return () => sonuc;
};

beforeEach(() => void Object.assign(h, { tester: false, reklam: null, dugme: [], cizim: 0, sureler: [], bitir: [], say: 0, gorev: [] }));

it('normal oyuncu: video 15 saniye sürer, atlama düğmesi yok, bitmeden ödül yok', async () => {
  const sonuc = await oynat();
  expect(h.sureler).toEqual([15_000]);
  expect(h.cizim).toBeGreaterThan(0);
  expect(h.dugme.filter((d) => d.gorunur).map((d) => d.yazi)).toEqual(['']); // yalnız kapatma çarpısı
  expect([sonuc(), h.say, h.gorev.length]).toEqual([null, 0, 0]);
  h.bitir[0]();
  const al = h.dugme.find((d) => d.yazi === 'Ödülü Al · +100 KP')!;
  expect(al.gorunur).toBe(true);
  al.bas();
  await Promise.resolve();
  expect([sonuc(), h.say, h.gorev]).toEqual([true, 1, ['video']]);
});

it('test oyuncusu: pencere açılmadan izlenmiş sayılır; günlük hak ve görev bir kez işler', async () => {
  h.tester = true;
  const sonuc = await oynat();
  expect([sonuc(), h.cizim, h.dugme.length, h.say, h.gorev]).toEqual([true, 0, 0, 1, ['video']]);
});

it('test oyuncusu: ad değiştirme videosu günlük haktan düşmez', async () => {
  h.tester = true;
  const sonuc = await oynat(false);
  expect([sonuc(), h.say, h.gorev]).toEqual([true, 0, ['video']]);
});

it('gerçek reklam açıksa test oyuncusunda da reklam gösterilir, izlenmezse ödül yok', async () => {
  h.tester = true;
  const showRewarded = vi.fn(async () => false);
  h.reklam = Promise.resolve({ showRewarded });
  const sonuc = await oynat();
  expect(showRewarded).toHaveBeenCalledTimes(1);
  expect([sonuc(), h.say]).toEqual([false, 0]);
});
