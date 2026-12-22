import { beforeEach, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
const { CONTRACTS } = await import('@kut/core');
const P = await import('../src/profile');
const { adoptProfile, award, badgeCards, badgeCount, badgesDue, claimBadges, profile, resetProfile, xpForLevel } = P;
const { checkBadges } = await import('../src/progress');
const { clearIslek, gameKey, readIslek, writeIslek } = await import('../src/oyunIzi');

const bugun = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
/** Yeni rozet düzeninden önceki (badgeSet yok) bir profil. */
const eski = (o: Record<string, unknown> = {}) => ({ name: 'Eski', kp: 1000, xp: 0, badgeVersion: 2, badges: ['tutorial'], daily: { last: bugun(), streak: 1 }, ...o });
/** Cihaz değiştir: aynı hesap başka cihazda (boş depolama). */
const cihaz = () => {
  store.clear();
  resetProfile();
};
/** Eski istemcinin "Ödülü al"ı: tanıdığı rozetler dışındaki kimlikleri badgesDue'dan atar, öteki alanlara dokunmaz. */
const eskiIstemciAl = (json: Record<string, unknown>, ids: string[], bilinen: string[]) => {
  const due = (json.badgesDue as string[] | undefined) ?? [];
  const known = due.filter((id) => bilinen.includes(id));
  return { ...json, badgesDue: known.filter((id) => !ids.includes(id)) };
};

describe('yeni rozet düzeni (badgeSet 3)', () => {
  beforeEach(() => cihaz());

  it('yeni profil: yeni düzende başlar, hiçbir şey beklemez', () => {
    expect(profile().badgeSet).toBe(3);
    expect(badgesDue()).toEqual([]);
    expect(checkBadges()).toEqual([]);
  });

  it('yeni kimlikler "_rakam" ile bitmez; eski kimlikler silinmez', () => {
    const yeni = P.BADGES.filter((b) => b.set === 3).map((b) => b.id);
    expect(yeni.length).toBeGreaterThan(20);
    expect(yeni.filter((id) => /_\d$/.test(id))).toEqual([]);
    adoptProfile(eski({ badges: ['tutorial', 'level5', 'streak7', 'thief_1'] }));
    expect(profile().badges).toEqual(expect.arrayContaining(['level5', 'streak7', 'thief_1', 'levelT-1', 'loginT-1']));
    expect(profile().badgeVersion).toBe(2);
    expect(profile().badgeSet).toBe(3);
  });

  it('eski profil: eski tek rozetin kademesi ödenmiş sayılır, KP ikinci kez verilmez', () => {
    adoptProfile(eski({ xp: xpForLevel(12), badges: ['tutorial', 'level5', 'level10', 'teamWin', 'cleanGame', 'collector'], stats: { teamWins: 1, themesBought: 1 } }));
    expect(badgesDue()).toEqual([]);
    expect(claimBadges(['levelT-1', 'levelT-2', 'teamT-1', 'cleanT-1', 'collectorT-1'])).toBeNull();
    expect(profile().kp).toBe(1000);
    expect(profile().stats.cleanGames).toBe(1);
  });

  it('eski profilin bekleyen eski ödülü yeni kademenin bekleyen ödülü olur (tutar aynı, bir kez)', () => {
    adoptProfile(eski({ xp: xpForLevel(5), badges: ['tutorial', 'level5'], badgesDue: ['level5'] }));
    expect(badgesDue()).toEqual(['levelT-1']);
    expect(profile().badgesDue).toEqual([]);
    expect(claimBadges(['levelT-1'])?.kp).toBe(300);
    expect(claimBadges(['levelT-1'])).toBeNull();
    expect(profile().kp).toBe(1300);
  });

  it('50+ seviyeli eski profil: geçtiği yeni kademelerin hepsi bekler, bir kez alınır', () => {
    adoptProfile(eski({ xp: xpForLevel(55), badges: ['tutorial', 'level5', 'level10', 'streak7'], daily: { last: bugun(), streak: 31 } }));
    expect(badgesDue().sort()).toEqual(['levelT-3', 'loginT-2'].sort());
    expect(claimBadges(badgesDue())?.kp).toBe(3000 + 1500);
    expect(profile().kp).toBe(5500);
    // aynı profil yeniden açılınca (badgeSet 3) bir şey yeniden beklemez
    adoptProfile(JSON.parse(JSON.stringify(profile())));
    expect(badgesDue()).toEqual([]);
    expect(checkBadges()).toEqual([]);
  });

  it('taşımada verilen yeni kademe eski eş kimliği de yazar (eski istemci Sadık Oyuncu\'yu yeniden vermez)', () => {
    adoptProfile(eski({ badges: ['tutorial'], daily: { last: bugun(), streak: 8 } }));
    expect(badgesDue()).toEqual(['loginT-1']);
    expect(profile().badges).toEqual(expect.arrayContaining(['loginT-1', 'streak7']));
  });

  it('kural hocası: her kuralda n el; ilerleme kaç kuralda tamam olduğunu sayar', () => {
    const per = Object.fromEntries(CONTRACTS.map((c, i) => [c.name, { played: 9, opened: 9, won: i < 3 ? 6 : 5 }]));
    adoptProfile(eski({ badges: ['tutorial', 'allRules'], stats: { perContract: per } }));
    expect(badgesDue()).toEqual(['rulesT-2']);
    const def = P.TIERED_BADGES.find((d) => d.id === 'rulesT')!;
    expect(def.progress!(profile(), 15)).toEqual({ cur: 0, goal: CONTRACTS.length });
  });

  it('iki cihaz: birinde alınan ödül ötekinde yeniden beklemez', () => {
    adoptProfile(eski({ xp: xpForLevel(52), badges: ['tutorial', 'level5', 'level10'] }));
    expect(claimBadges(['levelT-3'])?.kp).toBe(3000);
    const bulut = JSON.parse(JSON.stringify(profile()));
    cihaz();
    adoptProfile(bulut);
    expect(badgesDue()).toEqual([]);
    expect(profile().kp).toBe(4000);
  });

  it('eski istemci + yeni istemci aynı hesapta: eski istemcinin "Ödülü al"ı yeni rozetlerin bekleyen ödülünü silmez', () => {
    const eskiBilinen = ['tutorial', 'online', 'video', 'level5', 'level10', 'teamWin', 'cleanGame', 'collector', 'allRules', 'streak7'];
    adoptProfile(eski({ xp: xpForLevel(52), badges: ['tutorial', 'level5', 'level10', 'online'], badgesDue: ['online'] }));
    expect(badgesDue().sort()).toEqual(['levelT-3', 'online'].sort());
    // eski istemci profili alır, "online"ın ödülünü alır ve geri yazar
    const geri = eskiIstemciAl(JSON.parse(JSON.stringify(profile())), ['online'], eskiBilinen);
    cihaz();
    adoptProfile(geri);
    expect(badgesDue()).toEqual(['levelT-3']);
    expect(claimBadges(['levelT-3'])?.kp).toBe(3000);
  });

  it('yeni istemcinin verdiği kademe eski kimliği de yazar (eski istemci aynı başarıyı yeniden vermez)', () => {
    profile().xp = xpForLevel(5);
    const got = checkBadges().map((b) => b.id);
    expect(got).toContain('levelT-1');
    expect(profile().badges).toContain('level5');
    expect(badgesDue()).toEqual(['levelT-1']);
    expect(profile().badgesDue3).toEqual(['levelT-1']);
  });

  it('seri galip ve temiz masa sayaçlardan; set sahibi mağaza setinden', () => {
    const p = profile();
    p.stats.winStreak = 3;
    p.stats.cleanGames = 5;
    p.ownedThemes.push('tile-gul', 'felt-gul', 'back-gul', 'frame-gul', 'rack-gul');
    const got = checkBadges().map((b) => b.id);
    expect(got).toEqual(expect.arrayContaining(['winStreak-1', 'winStreak-2', 'cleanT-1', 'cleanT-2', 'shopSet']));
    expect(got).not.toContain('winStreak-3');
  });

  it('İlk Arkadaş ve Ay Yolcusu bir kez verilir, ödülü bekler', () => {
    expect(award('firstFriend')?.reward).toBe(100);
    expect(award('firstFriend')).toBeNull();
    expect(award('passMonth')?.reward).toBe(1000);
    expect(badgesDue().sort()).toEqual(['firstFriend', 'passMonth'].sort());
  });

  it('kart sırası: var olan kartlar yerinde, yeni kartlar sonda', () => {
    const ids = badgeCards().map((c) => (c.kind === 'tier' ? c.def.id : c.badge.id));
    expect(ids.slice(0, 10)).toEqual(['tutorial', 'online', 'video', 'teamT', 'shortWin', 'cleanT', 'rulesT', 'loginT', 'levelT', 'collectorT']);
    expect(ids.slice(10, 17)).toEqual(['ciftEliOkey', 'eldenOkey', 'hatTrick', 'specialWin', 'legend', 'setLale', 'setSaray']);
    expect(ids.slice(17, 27)).toEqual(['thief', 'okeyMaster', 'closer', 'champion', 'veteran', 'onlineChamp', 'tasks', 'eldenT', 'ciftEliT', 'ciftOkeyT']);
    expect(ids.slice(27, 31)).toEqual(['winStreak', 'shopSet', 'firstFriend', 'passMonth']);
    expect(ids.slice(31)).toEqual(['friendT', 'inviteT', 'giftT']);
  });

  it('rozet sayısı eski ve yeni eş kimlikleri iki kez saymaz', () => {
    adoptProfile(eski({ xp: xpForLevel(6), badges: ['tutorial', 'level5'] }));
    expect(profile().badges).toEqual(expect.arrayContaining(['level5', 'levelT-1']));
    expect(badgeCount()).toBe(2);
  });
});

describe('oyun izi: sürdürülen oyunda işlek sayısı', () => {
  beforeEach(() => cihaz());
  const s = { seed: 0, mode: 'solo' as const, firstRound: 0, contractOrder: [0, 1, 2], players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }] } as unknown as Parameters<typeof gameKey>[0];

  it('aynı oyunun anahtarı aynı, başka oyunun farklı; sayaç yalnız kendi oyununda okunur', () => {
    const k = gameKey(s);
    expect(gameKey({ ...s })).toBe(k);
    expect(gameKey({ ...s, seed: 42 })).toBe('s:42');
    writeIslek(k, 2);
    expect(readIslek(k)).toBe(2);
    expect(readIslek(gameKey({ ...s, contractOrder: [2, 1, 0] }))).toBe(0);
    clearIslek();
    expect(readIslek(k)).toBe(0);
  });
});
