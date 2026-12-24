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

describe('yol çizgisinin dolusu (passFill)', () => {
  it('ulaşılan kademe sayfadaysa kendi dairesinden puanı kadar ilerler', () => {
    expect(S.passFill(1, 0, 1)).toBe(0.5);
    expect(S.passFill(8, 60, 7)).toBeCloseTo(2.1);
    expect(S.passFill(9, 0, 7)).toBe(2.5);
  });

  it('6, 12, 18 ve 24. kademede sonraki sayfa boş görünmez', () => {
    for (const t of [6, 12, 18, 24]) {
      expect(S.passFill(t, 0, t + 1)).toBeGreaterThan(0);
      expect(S.passFill(t, 40, t + 1)).toBeCloseTo(0.2);
      expect(S.passFill(t, 90, t + 1)).toBeCloseTo(0.45);
      // yeni kademe: çizgi tam dairenin ortasına varır, geri sıçramaz
      expect(S.passFill(t, 99, t + 1)).toBeLessThan(S.passFill(t + 1, 0, t + 1));
    }
  });

  it('ilk 100 puan ilk sayfada görünür; hiç puan yoksa boş', () => {
    expect(S.passFill(0, 0, 1)).toBe(0);
    expect(S.passFill(0, 80, 1)).toBeCloseTo(0.4);
  });

  it('daha ilerideki sayfalar boş kalır', () => {
    expect(S.passFill(5, 90, 7)).toBe(0);
    expect(S.passFill(6, 90, 13)).toBe(0);
  });
});
