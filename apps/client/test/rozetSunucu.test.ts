import { beforeEach, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};
const P = await import('../src/profile');
const { adoptProfile, badgeCards, badgesDue, bindServerCounts, claimBadges, profile, resetProfile, tierState, TIERED_BADGES } = P;
const { checkBadges } = await import('../src/progress');

/** Sunucunun bildirdiği sayılar (account.ts accountCounts yerine). */
let sayi = { friendGames: 0, invites: 0, gifts: 0 };
bindServerCounts((k) => sayi[k]);
const cihaz = () => {
  store.clear();
  resetProfile();
  sayi = { friendGames: 0, invites: 0, gifts: 0 };
};
const def = (id: string) => TIERED_BADGES.find((d) => d.id === id)!;

describe('Can Dost / Davetçi / Cömert (sunucu sayaçları)', () => {
  beforeEach(() => cihaz());

  it('sayı yokken hiçbir kademe verilmez; ilerleme sıfırdan başlar', () => {
    expect(checkBadges()).toEqual([]);
    for (const id of ['friendT', 'inviteT', 'giftT']) expect(tierState(def(id))).toEqual({ tier: 0, value: 0 });
  });

  it('eşikler ve ödüller tablodaki gibi; ödül bir kez', () => {
    sayi = { friendGames: 10, invites: 1, gifts: 50 };
    const got = checkBadges().map((b) => b.id);
    expect(got.sort()).toEqual(['friendT-1', 'friendT-2', 'inviteT-1', 'giftT-1', 'giftT-2'].sort());
    expect(profile().badgesDue3!.sort()).toEqual(got);
    expect(claimBadges(badgesDue())?.kp).toBe(200 + 600 + 200 + 100 + 400);
    expect(checkBadges()).toEqual([]);
    expect(badgesDue()).toEqual([]);
  });

  it('sayı 0 görünse de (internetsiz açılış, eski sunucu) kazanılmış kademe düşmez, ödül yeniden gelmez', () => {
    sayi.friendGames = 1;
    checkBadges();
    claimBadges(['friendT-1']);
    const kp = profile().kp;
    sayi.friendGames = 0;
    expect(checkBadges()).toEqual([]);
    expect(tierState(def('friendT')).tier).toBe(1);
    sayi.friendGames = 1;
    expect(checkBadges()).toEqual([]);
    expect(profile().kp).toBe(kp);
  });

  it('iki cihaz: birinde alınan ödül, sayısı 0 olan ötekinde yeniden beklemez ve kademe kalır', () => {
    sayi.invites = 5;
    checkBadges();
    expect(claimBadges(badgesDue())?.kp).toBe(700);
    const bulut = JSON.parse(JSON.stringify(profile()));
    cihaz(); // öteki cihaz: sayı henüz gelmedi
    adoptProfile(bulut);
    expect(checkBadges()).toEqual([]);
    expect(badgesDue()).toEqual([]);
    expect(tierState(def('inviteT')).tier).toBe(2);
  });

  it('eski istemci (4651377) aynı hesapta: "Ödülü al"ı yeni kademelerin bekleyen ödülünü düşürmez', () => {
    sayi = { friendGames: 1, invites: 0, gifts: 10 };
    checkBadges();
    profile().badges.push('online');
    profile().badgesDue = ['online'];
    // 4651377'nin "Ödülü al"ı: badgesDue'dan alınanı atar; badgesDue3'te tanımadığı kimlikleri korur
    const json = JSON.parse(JSON.stringify(profile()));
    const geri = { ...json, badgesDue: [], kp: json.kp + 200 };
    cihaz();
    adoptProfile(geri);
    expect(badgesDue().sort()).toEqual(['friendT-1', 'giftT-1']);
    expect(claimBadges(badgesDue())?.kp).toBe(300);
  });

  it('kartlar en sonda: Can Dost, Davetçi, Cömert', () => {
    expect(badgeCards().slice(-3).map((c) => (c.kind === 'tier' ? c.def.id : c.badge.id))).toEqual(['friendT', 'inviteT', 'giftT']);
  });
});
