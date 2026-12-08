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

const view = (o: Partial<PassView> = {}): PassView => ({ m: '2027-02', active: true, theme: 'kis', name: 'Kış Masalı', pts: 0, tier: 0, claimed: [], items: [], ends: Date.UTC(2027, 1, 28, 21), bot: 0, botCap: 120, ...o });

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
    expect(S.passDaysLeft(v, Date.UTC(2027, 1, 27, 22))).toBe(1);
    expect(S.passDaysLeft(v, Date.UTC(2027, 1, 1, 0))).toBe(28);
  });
});
