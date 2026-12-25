import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PASS_THEMES, SURELI_ESYA, emoteText, ucretliKademeler, ucretliOdul, type PassView } from '@kut/core';

// Ücretli Pass yolu, bilet ve süreli satış (istemci kuralları).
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
const S = await import('../src/pass');
const U = await import('../src/ucretliYol');
const I = await import('../src/ilkOdul');
const N = await import('../src/net/sureli');
const B = await import('../src/balon');
const { passEki } = await import('../src/passEk');
const { WINTER_NAME, isWinter } = await import('../src/ui/kisCiz');
const { sonGun } = await import('../src/gun');
const { GOL_ISTAKA_IDS, golIstaka } = await import('../src/golIstaka');

const kis = PASS_THEMES.kis;
const TIERS = [2, 3, 4, 8, 9, 28];
const view = (o: Partial<PassView> = {}): PassView => ({ m: '2027-01', active: true, theme: 'kis', name: 'Kış Masalı', pts: 950, tier: 9, claimed: [1, 2, 3, 4, 5, 6, 7, 8], items: [], ends: Date.UTC(2027, 0, 31, 21), bot: 0, botCap: 120, ...o });
const paid = (o: Partial<NonNullable<PassView['paid']>> = {}) => ({ sahip: true, claimed: [2], tiers: TIERS, ana: { urun: 'rack-kis-gol', parca: [] }, ...o });

beforeEach(() => {
  P.resetProfile();
  mem.clear();
  N.applySureli(undefined);
  I.applyIlk(undefined);
  S.applyPassView(view());
});

describe('ücretli yol', () => {
  it('sunucu alanı göndermezse yol yok: ekran, sayı ve uyarı eskisi gibi', () => {
    expect(U.ucretliGorunur(view())).toBe(false);
    expect(S.ucretliBekleyen(view())).toEqual([]);
    expect(S.passBekleyen(view())).toEqual(S.passClaimable(view()));
    expect(B.balon('pass')).toBe(1);
  });

  it('kilitli yolda bekleyen ödül yok, ama açılınca kaç ödül geleceği bilinir', () => {
    const v = view({ paid: paid({ sahip: false, claimed: [] }) });
    expect(U.ucretliGorunur(v)).toBe(true);
    expect(S.ucretliBekleyen(v)).toEqual([]);
    expect(S.ucretliBekleyen(v, true)).toEqual([2, 3, 4, 8, 9]);
  });

  it('açık yolda ulaşılmış, hazır ve alınmamış kademeler bekler; iki yolda birden hazır kademe iki ödül sayılır', () => {
    const v = view({ paid: paid() });
    expect(S.ucretliBekleyen(v)).toEqual([3, 4, 8, 9]);
    expect(S.passBekleyen(v)).toEqual([3, 4, 8, 9, 9]);
    S.applyPassView(v);
    expect(B.balon('pass')).toBe(5);
  });

  it('ayın son günlerinde yalnız ücretli ödül kalsa da uyarılır', () => {
    const hepsi = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const son = Date.UTC(2027, 0, 30, 12);
    expect(S.passUyari(view({ claimed: hepsi }), son)).toBe(false);
    expect(S.passUyari(view({ claimed: hepsi, paid: paid() }), son)).toBe(true);
  });

  it('kademenin ödülü yalnız sunucu hazır dediyse görünür', () => {
    const v = view({ paid: paid() });
    expect(U.kademeOdulu(v, kis, 4)).toMatchObject({ tur: 'ana', no: 1 });
    expect(U.kademeOdulu(v, kis, 2)).toMatchObject({ tur: 'soz' });
    expect(U.kademeOdulu(v, kis, 12)).toBeNull(); // sunucunun listesinde yok
    expect(U.kademeOdulu(view(), kis, 4)).toBeNull();
  });

  const CERCEVE: Record<number, string> = { 5: 'Çam Dalı', 10: 'Kar Parsı', 13: 'Kuzey Işığı', 19: 'Kış Feneri', 22: 'Ateş ve Buz', 25: 'Buz Kanadı' };
  const ESYA: Record<number, { ad: string; tur: string }> = { 14: { ad: 'Ayaz', tur: 'back' }, 26: { ad: 'Donmuş Göl', tur: 'felt' }, 27: { ad: 'Kutup Yıldızı', tur: 'back' } };
  it('her hazır ödülün istemcide adı ve çizimi var', () => {
    for (const tier of ucretliKademeler(kis)) {
      const r = ucretliOdul(kis, tier)!;
      if (r.tur === 'yuz') expect(passEki(r)).toEqual({ item: 'yuz-kis-sultani', ad: 'Kış Sultanı', yuz: '👳' });
      else if (r.tur === 'cerceve') expect(passEki(r)).toEqual({ item: r.item, ad: CERCEVE[tier] });
      else if (r.tur === 'arka' || r.tur === 'masa') expect(passEki(r)).toEqual({ item: r.item, ...ESYA[tier] });
      else if (r.tur === 'ifade') expect([isWinter(r.emote!), WINTER_NAME[r.emote!]]).toEqual([true, tier === 6 ? 'Üşüyen' : 'Salep keyfi']);
      else if (r.tur === 'set') expect(P.THEMES.some((t) => t.id === r.item), r.item).toBe(true);
      else if (r.tur === 'ana') expect(P.THEMES.some((t) => t.id === r.urun), r.urun).toBe(true);
      else expect(emoteText(r.emote!)).not.toBe('');
    }
    expect(ucretliOdul(kis, 1)).toMatchObject({ tur: 'soz', emote: 'saraybizim' });
    expect(ucretliKademeler(kis)).toHaveLength(30); // boş kademe kalmadı
  });

  it('birleştirme gösterisi bir kez izlenir', () => {
    expect(U.anaBirlesti('rack-kis-gol')).toBe(false);
    U.anaBirlesir('rack-kis-gol');
    U.anaBirlesir('rack-kis-gol');
    expect(U.anaBirlesti('rack-kis-gol')).toBe(true);
    expect(JSON.parse(mem.get('kut-pass-ana')!)).toEqual(['rack-kis-gol']);
  });

  it('ücretli kademe "paid" yoluyla istenir ve KP vermez', async () => {
    const istek = vi.fn(async () => ({ status: 200, body: { reward: { kind: 'paid', tur: 'ana', label: 'Ana parça', no: 1 }, pass: view({ paid: paid({ claimed: [2, 4] }) }) } }));
    S.bindPassApi(istek);
    const kp = P.profile().kp;
    expect(await S.claimPassTier(4, 'paid')).toMatchObject({ ok: true, gain: null });
    expect(istek).toHaveBeenCalledWith('POST', '/v1/pass/claim', { lane: 'paid', tier: 4 });
    expect(P.profile().kp).toBe(kp);
    expect(S.passState()?.paid?.claimed).toEqual([2, 4]);
  });
});

describe('bilet', () => {
  it('yalnız bilinen durumlar gösterilir; alan gelmezse bilet yok', () => {
    for (const x of [undefined, null, 5, {}, { durum: 'baska' }]) {
      I.applyIlk({ durum: 'al' });
      I.applyIlk(x);
      expect(I.ilkDurum()).toBeNull();
    }
  });

  it('kullanılınca yol açılır ve bilet kalkar; onaylanan ay gönderilir', async () => {
    I.applyIlk({ durum: 'bilet', ay: '2027-01' });
    const istek = vi.fn(async () => ({ status: 200, body: { pass: view({ paid: paid() }) } }));
    S.bindPassApi(istek);
    expect(await S.biletKullan('2027-01')).toEqual({ ok: true });
    expect(istek).toHaveBeenCalledWith('POST', '/v1/ilk/kullan', { ay: '2027-01' });
    expect(I.ilkDurum()).toBeNull();
    expect(S.passState()?.paid?.sahip).toBe(true);
  });

  it('olmazsa sunucunun sebebi söylenir ve durum tazelenir; bağlantı yoksa hiçbir şey değişmez', async () => {
    I.applyIlk({ durum: 'al' });
    S.bindPassApi(async (m) => (m === 'POST' ? { status: 409, body: { error: 'Süre doldu.' } } : { status: 200, body: { pass: view(), ilk: undefined } }));
    expect(await S.biletAl()).toEqual({ ok: false, message: 'Süre doldu.' });
    expect(I.ilkDurum()).toBeNull();
    I.applyIlk({ durum: 'al' });
    S.bindPassApi(async () => null);
    expect(await S.biletAl()).toMatchObject({ ok: false });
    expect(I.ilkDurum()).toEqual({ durum: 'al' });
  });
});

describe('süreli satış', () => {
  const son = Date.UTC(2027, 1, 14, 21); // 14 Şubat gece yarısı, İstanbul
  const ist = () => P.magazaTemalari('rack').map((t) => t.id);

  it('satışta değilken mağazada görünmez ve alınamaz', () => {
    P.profile().kp = 50_000;
    for (const id of SURELI_ESYA) {
      expect(ist()).not.toContain(id);
      expect(P.buyTheme(id)).toBe('locked');
    }
    expect(P.profile().kp).toBe(50_000);
  });

  it('satıştayken başta durur, KP ile alınır; süre bitince alan oyuncuda kalır', () => {
    P.profile().kp = 10_000;
    N.applySureli([{ id: 'rack-gol-kiyisi', son, kalan: 60_000 }]);
    expect(ist()[0]).toBe('rack-gol-kiyisi');
    expect(ist()).not.toContain('rack-sabah-buzu');
    expect(P.buyTheme('rack-gol-kiyisi')).toBe('ok');
    expect(P.profile().kp).toBe(3000);
    N.applySureli([]);
    expect(ist()).toContain('rack-gol-kiyisi');
    expect(P.profile().rackTheme).toBe('rack-gol-kiyisi');
  });

  it('satış başlayınca Istaka sekmesinde yeni noktası yanar, bitince yanmaz', () => {
    B.seen();
    expect(B.balon('rack')).toBe(0);
    N.applySureli([{ id: 'rack-gol-kiyisi', son, kalan: 60_000 }]);
    expect(B.balon('rack')).toBe('nokta');
    B.sawBalon('rack');
    expect(B.balon('rack')).toBe(0);
    N.applySureli([]);
    expect(B.balon('rack')).toBe(0);
  });

  it('ücretli Pass eşyası mağazada yalnız sahibine görünür', () => {
    expect(ist()).not.toContain('rack-kis-gol');
    P.profile().ownedThemes.push('rack-kis-gol');
    expect(ist()).toContain('rack-kis-gol');
  });

  it('son gün İstanbul takvimiyle yazılır', () => {
    expect(sonGun(son)).toBe('14 Şubat');
    expect(sonGun(son + 1)).toBe('15 Şubat');
  });

  it('üç göl ıstakasının çizimi var', () => {
    expect([...GOL_ISTAKA_IDS].sort()).toEqual([...SURELI_ESYA, kis.paid.ana!.item].sort());
    expect(golIstaka('rack-ceviz')).toBe(false);
    expect(golIstaka(undefined)).toBe(false);
  });
});
