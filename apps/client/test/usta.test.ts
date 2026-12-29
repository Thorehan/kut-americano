import { beforeEach, describe, expect, it } from 'vitest';
import { TIERED_BADGES } from '../src/profile';

// §72 A usta setleri ve KP setleri: eşleme, profil göçü, set satın alma, set takma.

// düğüm ortamında localStorage yok: küçük bellek deposu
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

/** §72 A öncesi katalog (main 35474fd): [kimlik, fiyat, rozet]; fiyatlar onaylı "Orta" merdiven. */
const OLD: [string, number, string][] = [['tile-klasik', 0, ''], ['tile-gece', 3000, ''], ['tile-mermer', 4500, ''], ['tile-altin', 10000, ''], ['tile-gul', 3500, ''], ['tile-cini', 6500, ''], ['tile-lale', 4000, ''], ['tile-saray', 9500, ''], ['tile-buz', 7000, ''], ['tile-kahve', 8000, ''], ['tile-zumrut', 8500, ''], ['tile-yakut', 0, 'champion_1'], ['felt-yesil', 0, ''], ['felt-lacivert', 2500, ''], ['felt-bordo', 2500, ''], ['felt-mor', 2500, ''], ['felt-turkuaz', 2750, ''], ['felt-kahve', 5500, ''], ['felt-gul', 5500, ''], ['felt-gece', 6000, ''], ['felt-altin', 0, 'okeyMaster_1'], ['back-cini', 0, ''], ['back-lacivert', 2000, ''], ['back-nar', 2000, ''], ['back-altin', 6000, ''], ['back-turkuaz', 2500, ''], ['back-mor', 2750, ''], ['back-gul', 5000, ''], ['back-gece', 5500, ''], ['back-sultan', 0, 'closer_2'], ['frame-yok', 0, ''], ['frame-cini', 2000, ''], ['frame-lale', 2750, ''], ['frame-altin', 5500, ''], ['frame-gumus', 2250, ''], ['frame-zumrut', 2750, ''], ['frame-nar', 3500, ''], ['frame-gul', 4500, ''], ['frame-tac', 0, 'champion_3'], ['rack-ceviz', 0, ''], ['rack-mese', 2500, ''], ['rack-kiraz', 3000, ''], ['rack-kahvehane', 3500, ''], ['rack-abanoz', 6500, ''], ['rack-cini', 7500, ''], ['rack-sedef', 8500, ''], ['rack-bakir', 9500, ''], ['rack-altin', 0, 'champion_2'], ];

/** Kayıtlı (eski sürüm) profil ile başla. */
function start(p: Record<string, unknown>) {
  P.resetProfile();
  mem.clear();
  mem.set('kut-profile', JSON.stringify({ badgeVersion: 2, ...p }));
  return P.profile();
}

beforeEach(() => {
  P.resetProfile();
  mem.clear();
});

describe('§72 A katalog', () => {
  it('var olan parçalar onaylı fiyatta, rozet ödülleri değişmedi (5 rozet ödülü aynı)', () => {
    for (const [id, price, req] of OLD) {
      const t = P.THEMES.find((x) => x.id === id);
      expect(t, id).toBeDefined();
      expect(t!.price, id).toBe(price);
      expect(t!.requires ?? '', id).toBe(req);
      expect(t!.usta, id).toBeUndefined();
    }
    expect(OLD.filter((o) => o[2]).length).toBe(5);
  });

  it('usta parçası: gerçek bir kademeye bağlı, kademesi eşleşiyor, satılmaz', () => {
    const usta = P.THEMES.filter((t) => t.usta);
    expect(usta).toHaveLength(10);
    for (const t of usta) {
      const [bid, lv] = t.requires!.split('_');
      const def = TIERED_BADGES.find((d) => d.id === bid);
      expect(def, t.id).toBeDefined();
      expect(Number(lv)).toBe(t.usta);
      expect(def!.counts.length).toBeGreaterThanOrEqual(Number(lv));
      expect(t.price).toBe(0);
      expect(P.buyTheme(t.id)).toBe('locked'); // rozet yokken satın alınamaz
    }
  });

  it('setler: beş farklı tür; usta setinde hepsi usta, KP setinde hiçbiri usta değil', () => {
    expect(P.SETS).toHaveLength(8); // + §72 B Kış Masalı ve Cemre (pass setleri)
    for (const st of P.SETS) {
      const items = st.items.map((id) => P.THEMES.find((t) => t.id === id)!);
      expect(items.every(Boolean), st.id).toBe(true);
      expect(new Set(items.map((t) => t.kind)).size, st.id).toBe(5);
      if (st.type === 'usta') expect(items.every((t) => t.usta), st.id).toBe(true);
      else if (st.type === 'pass') expect(items.every((t) => t.pass && !t.usta), st.id).toBe(true);
      else expect(items.some((t) => t.usta || t.requires), st.id).toBe(false);
    }
  });
});

describe('§72 A profil göçü', () => {
  it('güncellemeden önce kazanılmış kademeler ilk açılışta parçalarını alır; KP ve eski sahiplik aynı', () => {
    const owned = ['tile-klasik', 'felt-yesil', 'back-cini', 'frame-yok', 'rack-ceviz', 'tile-gul', 'rack-altin'];
    const p = start({ kp: 5000, badges: ['champion_1', 'champion_2', 'champion_3', 'champion_4', 'okeyMaster_3'], ownedThemes: owned, tileTheme: 'tile-gul' });
    for (const id of owned) expect(p.ownedThemes).toContain(id);
    expect(p.ownedThemes).toContain('tile-usta-lale');
    expect(p.ownedThemes).toContain('felt-usta-lale');
    expect(p.ownedThemes).not.toContain('back-usta-lale');
    expect(p.kp).toBe(5000);
    expect(p.tileTheme).toBe('tile-gul'); // takılı parça değişmez
    // toplu kutlama bir kez
    const q = P.ustaPending();
    expect(q.items.map((t) => t.id).sort()).toEqual(['felt-usta-lale', 'tile-usta-lale']);
    P.markUstaShown(q.items.map((t) => t.id));
    expect(P.ustaPending().items).toHaveLength(0);
    // yeniden açılışta tekrar gelmez
    P.resetProfile();
    expect(P.ustaPending().items).toHaveLength(0);
  });

  it('rozet kazanılınca parça hemen gelir; beşi açılınca set rozeti (KP vermez)', () => {
    const p = start({ kp: 0, badges: ['okeyMaster_3', 'ciftEliT_3', 'eldenT_3', 'champion_4'] });
    expect(P.ownsTheme('rack-usta-lale')).toBe(false);
    expect(p.badges).not.toContain('setLale');
    P.award('tasks_4');
    expect(P.ownsTheme('rack-usta-lale')).toBe(true);
    expect(p.badges).toContain('setLale');
    expect(p.kp).toBe(0); // ödül Rozetler sekmesinden alınır
    P.claimBadges(['tasks_4', 'setLale']);
    expect(p.kp).toBe(TIERED_BADGES.find((d) => d.id === 'tasks')!.rewards[3]); // yalnız kademe ödülü
    expect(P.ustaPending().sets.map((s) => s.id)).toEqual(['set-lale']);
  });
});

describe('§72 A KP seti', () => {
  it('fiyat: kalanların toplamı × 0,75, 50ye yuvarlı; sahip olunan düşülür', () => {
    start({ kp: 0, ownedThemes: ['tile-gul', 'felt-gul'] });
    const gul = P.SETS.find((s) => s.id === 'set-gul')!;
    expect(P.setPrice(gul)).toMatchObject({ full: 13500, set: 10150 });
    // Çini: başlangıç taş arkası sahip sayılır
    expect(P.setPrice(P.SETS.find((s) => s.id === 'set-cini')!)).toMatchObject({ full: 18750, set: 14050 });
  });

  it('KP yetmezse hiçbir şey değişmez', () => {
    const p = start({ kp: 10100, ownedThemes: ['tile-gul', 'felt-gul'] });
    const before = JSON.stringify(p);
    expect(P.buySet('set-gul')).toBe('poor');
    expect(JSON.stringify(p)).toBe(before);
  });

  it('çift dokunuş iki kez ödetmez', () => {
    const p = start({ kp: 20000, ownedThemes: ['tile-gul', 'felt-gul'] });
    expect(P.buySet('set-gul')).toBe('ok');
    expect(P.buySet('set-gul')).toBe('owned');
    expect(p.kp).toBe(20000 - 10150);
    for (const id of P.SETS.find((s) => s.id === 'set-gul')!.items) expect(P.ownsTheme(id)).toBe(true);
  });

  it('usta seti satılmaz', () => {
    start({ kp: 99999 });
    expect(P.buySet('set-lale')).toBe('locked');
    expect(P.buySet('set-saray')).toBe('locked');
  });
});

describe('§72 A Seti tak ve set ışıltısı', () => {
  it('kısmi: yalnız sahip olunanlar takılır, eksik türde bugünkü parça kalır', () => {
    const p = start({ ownedThemes: ['tile-gul', 'rack-mese'], rackTheme: 'rack-mese' });
    expect(P.wearSet('set-gul')).toBe(1);
    expect(p.tileTheme).toBe('tile-gul');
    expect(p.rackTheme).toBe('rack-mese');
  });

  it('ışıltı yalnız beşi takılı ve set rozeti varken', () => {
    const p = start({ badges: ['okeyMaster_3', 'ciftEliT_3', 'eldenT_3', 'champion_4', 'tasks_4'] });
    expect(p.badges).toContain('setLale');
    expect(P.wornUstaSet()).toBeUndefined();
    P.wearSet('set-lale');
    expect(P.wornUstaSet()?.id).toBe('set-lale');
    p.frame = 'frame-yok';
    expect(P.wornUstaSet()).toBeUndefined();
  });
});
