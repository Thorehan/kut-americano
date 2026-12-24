import { beforeEach, describe, expect, it } from 'vitest';
import { DAILY_TASK_IDS, PASS_THEMES, RACK_IDS, FRAME_IDS, WEEKLY_TASK_IDS, applyPassEvents, emptyPass, setPassPreview, type PassView } from '@kut/core';

// §72 B Küt Pass (istemci): görev havuzu core ile aynı, olaylar, eşya birleştirme, satılmayan parçalar.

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
const G = await import('../src/progress');
const S = await import('../src/pass');
const K = await import('../src/parca');

const view = (o: Partial<PassView> = {}): PassView => ({ m: '2027-01', active: true, theme: 'kis', name: 'Kış Masalı', pts: 0, tier: 0, claimed: [], items: [], ends: Date.UTC(2027, 0, 31, 21), bot: 0, botCap: 120, ...o });

beforeEach(() => {
  P.resetProfile();
  mem.clear();
  S.applyPassView(view());
});

describe('§72 B görev havuzu', () => {
  it('istemcinin görev listeleri core havuzuyla aynı sırada (sunucu aynı seçimi yapar)', () => {
    expect(S.__taskIds.daily).toEqual([...DAILY_TASK_IDS]);
    expect(S.__taskIds.weekly).toEqual([...WEEKLY_TASK_IDS]);
  });

  it('istemcinin o gün seçtiği görevleri sunucu kabul eder', () => {
    G.refreshTasks();
    const p = P.profile();
    for (const t of [...p.tasks.daily, ...p.tasks.weekly]) t.progress = G.taskDef(t.id)!.target;
    const ev = S.passEvents()!;
    expect(ev.tasks).toHaveLength(3);
    expect(ev.weeks).toHaveLength(3);
    // sunucu tarafı: aynı gün, aynı kimlikler → 3 × 20 + 3 × 60 (testte her ay pass açık)
    setPassPreview('kis');
    const now = Date.now();
    expect(applyPassEvents(emptyPass(now), ev, now).pts).toBe(3 * 20 + 3 * 60);
    setPassPreview(null);
  });
});

describe('§72 B olaylar', () => {
  it('bot puanı günün toplamı; 120de durur; pass yoksa birikmez', () => {
    S.passBotPoints(30);
    S.passBotPoints(20);
    expect(S.passEvents()!.bot).toBe(50);
    S.passBotPoints(500);
    expect(S.passEvents()!.bot).toBe(120);
    S.applyPassView(view({ active: false }));
    expect(S.passEvents()).toBeUndefined();
  });
});

describe('§72 B eşyalar', () => {
  it('sunucudaki pass eşyaları sahipliğe eklenir (eski istemci silmiş olsa da)', () => {
    S.applyPassView(view({ items: ['tile-kis', 'emote-kardan'] }));
    expect(P.profile().ownedThemes).toEqual(expect.arrayContaining(['tile-kis', 'emote-kardan']));
    // eski istemcinin bulut profili eşyasız
    P.adoptProfile({ ...P.profile(), ownedThemes: ['tile-klasik'] });
    expect(P.profile().ownedThemes).not.toContain('tile-kis');
    S.mergePassItems();
    expect(P.profile().ownedThemes).toContain('tile-kis');
  });

  it('Kış Masalı parçaları KP ile alınamaz; set beş parçayı tutar; ıstaka ve çerçeve core kataloğunda', () => {
    const kis = PASS_THEMES.kis;
    for (const id of Object.values(kis.set)) {
      const t = P.THEMES.find((x) => x.id === id);
      expect(t?.pass, id).toBe('kis');
      expect(P.buyTheme(id)).toBe('locked');
    }
    expect(P.SETS.find((s) => s.id === 'set-kis')?.items.sort()).toEqual(Object.values(kis.set).sort());
    expect(RACK_IDS).toContain(kis.set.rack);
    expect(FRAME_IDS).toContain(kis.set.frame);
  });

  it('alınacak kademeler ve kalan gün', () => {
    const v = view({ tier: 7, claimed: [1, 2, 6] });
    expect(S.passClaimable(v)).toEqual([3, 4, 5, 7]);
    expect(S.passDaysLeft(v, Date.UTC(2027, 0, 30, 22))).toBe(1);
    expect(S.passDaysLeft(v, Date.UTC(2027, 0, 1, 0))).toBe(31);
  });
});

describe('§72 B kapalı ay tanıtımı (İstanbul saati, UTC+3)', () => {
  const tr = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h - 3, mi);
  const kapali = view({ m: '2026-12', active: false, next: '2027-01', ends: tr(2027, 1, 1) });

  it('Aralık boyunca: sıradaki pass Ocak, gün sayısı 1 Ocak 00:00\'a göre', () => {
    expect(S.passTeaser(tr(2026, 12, 8, 10))).toMatchObject({ month: '2027-01', days: 24 });
    expect(S.passTeaser(tr(2026, 12, 8, 10))?.theme).toBe(PASS_THEMES.kis);
    expect(S.passTeaser(tr(2026, 12, 1, 0))?.days).toBe(31);
    expect(S.passTeaser(tr(2026, 12, 30, 12))?.days).toBe(2);
    expect(S.passTeaser(tr(2026, 12, 31, 0))?.days).toBe(1);
    expect(S.passTeaser(tr(2026, 12, 31, 23, 59))?.days).toBe(1);
  });

  it('ay sınırı İstanbul saatiyle: 30 Kasım 23:59 yok, 1 Ocak 00:00 gerçek Pass kartı', () => {
    expect(S.passTeaser(tr(2026, 11, 30, 23, 59))).toBeNull();
    expect(S.passTeaser(tr(2027, 1, 1, 0))).toBeNull();
    expect(S.passCardKind(kapali, true, tr(2026, 12, 31, 23, 59))).toBe('teaser');
    expect(S.passCardKind(view(), true, tr(2027, 1, 1, 0))).toBe('pass');
    expect(S.passCardKind(null, false, tr(2027, 1, 1, 0))).toBe('connect');
  });

  it('pass uzaktaysa kart yok (Şubat–Kasım); bir sonraki Aralık yine tanıtım', () => {
    for (const mo of [2, 3, 6, 9, 11]) expect(S.passTeaser(tr(2027, mo, 15)), String(mo)).toBeNull();
    expect(S.passCardKind(view({ m: '2027-06', active: false, next: '2028-01' }), true, tr(2027, 6, 15))).toBeNull();
    expect(S.passTeaser(tr(2027, 12, 20))).toMatchObject({ month: '2028-01', days: 12 });
  });

  it('hesaplı ve hesapsız tanıtım; önizleme sunucusunda (her ay açık) tanıtım yok', () => {
    expect(S.passCardKind(kapali, true, tr(2026, 12, 8))).toBe('teaser');
    expect(S.passCardKind(null, false, tr(2026, 12, 8))).toBe('teaser');
    expect(S.passCardKind(kapali, false, tr(2026, 12, 8))).toBe('teaser');
    setPassPreview('kis');
    expect(S.passTeaser(tr(2026, 12, 8))).toBeNull();
    setPassPreview(null);
  });
});

describe('Küt Pass yolu', () => {
  it('ekran hep oyuncunun yerinde açılır: kademesi ve sıradaki görünür', () => {
    for (let t = 0; t <= 30; t++) {
      const k = S.yolAcilis(t);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThanOrEqual(S.YOL_SON);
      for (const n of [t, t + 1]) if (n >= 1 && n < 30) expect(n > k && n <= k + S.YOL_GORUNEN, `${t}: ${n}`).toBe(true);
    }
    expect(S.yolAcilis(8)).toBe(6); // 7–12
    expect(S.yolAcilis(29)).toBe(23); // 24–29
  });

  it('sıradaki kademe ve kalan puan', () => {
    expect(S.passSirada(view())).toEqual({ tier: 1, kalan: 100 });
    expect(S.passSirada(view({ pts: 860, tier: 8 }))).toEqual({ tier: 9, kalan: 40 });
    expect(S.passSirada(view({ pts: 2999, tier: 29 }))).toEqual({ tier: 30, kalan: 1 });
    expect(S.passSirada(view({ pts: 3400, tier: 30 }))).toBeNull();
  });

  it('görünmeyen hazır ödüller; son kademe hep görünür', () => {
    expect(S.yolDisinda([3, 5, 7, 12], 6)).toEqual([3, 5]);
    expect(S.yolDisinda([7, 13], 6)).toEqual([13]);
    expect(S.yolDisinda([30], 0)).toEqual([]);
  });

  it('ay sonu uyarısı yalnız son 3 günde ve hazır ödül varken', () => {
    const v = view({ pts: 250, tier: 2, claimed: [1] });
    const gun = (d: number, h = 12) => Date.UTC(2027, 0, d, h);
    expect(S.passUyari(v, gun(28))).toBe(false);
    expect(S.passUyari(v, gun(29))).toBe(true);
    expect(S.passUyari(v, gun(31))).toBe(true);
    expect(S.passUyari(v, gun(31, 22))).toBe(false); // ay bitti (İstanbul)
    expect(S.passUyari(view({ pts: 250, tier: 2, claimed: [1, 2] }), gun(31))).toBe(false);
    expect(S.passUyari(view({ ...v, active: false }), gun(31))).toBe(false);
  });

  it('son gün İstanbul takvimiyle', () => {
    expect(S.passSonGun(view())).toBe(31);
    expect(S.passSonGun(view({ m: '2027-02', ends: Date.UTC(2027, 1, 28, 21) }))).toBe(28);
  });

  it('en son görülen puan aya bağlı; bugünküyü geçmez', () => {
    expect(S.passGorulen(view({ pts: 300 }))).toBe(0);
    S.passGor(view({ pts: 300 }));
    expect(S.passGorulen(view({ pts: 450 }))).toBe(300);
    expect(S.passGorulen(view({ pts: 200 }))).toBe(200);
    expect(S.passGorulen(view({ m: '2028-01', pts: 450 }))).toBe(0);
  });
});

describe('oyun sonundaki "Küt Pass +30"', () => {
  it('bir oyunun puanları toplanır; başka oyunda baştan başlar', () => {
    expect(S.passBotPoints(2, 'a')).toBe(2);
    expect(S.passBotPoints(7, 'a')).toBe(9);
    expect(S.passBotPoints(20, 'a')).toBe(29);
    expect(S.passBotPoints(2, 'b')).toBe(2);
    expect(S.passEvents()!.bot).toBe(31);
  });

  it('günlük sınırı aşan kısım yazılmaz; pass yoksa 0', () => {
    S.passBotPoints(110, 'a');
    expect(S.passBotPoints(20, 'b')).toBe(10);
    expect(S.passBotPoints(20, 'c')).toBe(0);
    S.applyPassView(view({ active: false }));
    expect(S.passBotPoints(20, 'd')).toBe(0);
  });
});

describe('Küt Pass parça kutusu', () => {
  const parca = (kutular: { id: string; k: string }[]) => ({ sahip: {}, acik: [], kutular, biten: [], gunAcik: false });
  const yanit = (body: Record<string, unknown>) => S.bindPassApi(async () => ({ status: 200, body: { reward: { kind: 'kp', kp: 60 }, pass: view({ claimed: [3] }), ...body } }));

  beforeEach(() => {
    K.bindParca({ id: () => 'h1', api: async () => null, flush: async () => undefined, ode: () => undefined, dereceler: {} });
    K.forgetParca();
  });

  it('kutulu kademeler yalnız sunucunun listesinden okunur', () => {
    expect([3, 9, 21, 27].some((t) => S.passKutulu(t, view()))).toBe(false);
    const v = view({ kutu: [4, 8] });
    expect(Array.from({ length: 30 }, (_, i) => i + 1).filter((t) => S.passKutulu(t, v))).toEqual([4, 8]);
    expect(S.passKutulu(4, null)).toBe(false);
  });

  it('kutunun Pass\'te de çıktığı yalnız bu ay liste geldiyse söylenir', () => {
    const ocak = Date.UTC(2027, 0, 10);
    expect(S.passKutusuVar(view({ kutu: [3] }), ocak)).toBe(true);
    expect(S.passKutusuVar(view(), ocak)).toBe(false);
    expect(S.passKutusuVar(view({ kutu: [3] }), Date.UTC(2027, 1, 10))).toBe(false);
    expect(S.passKutusuVar(null, ocak)).toBe(false);
  });

  it('ödül alınınca KP bir kez eklenir, kutu bekleyenlere girer ve kimliği döner', async () => {
    const id = 'pass:2027-01:3';
    const once = P.profile().kp;
    yanit({ kutu: id, parca: parca([{ id, k: 'pass' }]) });
    expect(await S.claimPassTier(3)).toMatchObject({ ok: true, already: false, kutu: id });
    expect(P.profile().kp).toBe(once + 60);
    expect(K.parcaView()!.kutular).toEqual([{ id, k: 'pass' }]);

    yanit({ already: true, kutu: id, parca: parca([{ id, k: 'pass' }]) });
    expect(await S.claimPassTier(3)).toMatchObject({ ok: true, already: true, gain: null, kutu: id });
    expect(P.profile().kp).toBe(once + 60);
  });

  it('kutusuz yanıtta sonuç bugünkü gibidir; bekleyen kutular silinmez', async () => {
    K.applyParca(parca([{ id: 'k1', k: 'oyun' }]));
    yanit({});
    const r = await S.claimPassTier(3);
    expect(r).toMatchObject({ ok: true, already: false });
    expect(r).not.toHaveProperty('kutu');
    expect(K.parcaView()!.kutular).toEqual([{ id: 'k1', k: 'oyun' }]);
  });
});
