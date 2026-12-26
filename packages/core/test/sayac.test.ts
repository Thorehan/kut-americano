import { expect, it } from 'vitest';
import {
  Client, Room, SAYAC_ALANLARI, SayacArtis, SayacDeposu, SayacGun, TESTER_MARK, accountRequest, createAccount, memoryAccounts, ownerSayac, sayacAcik, sayacDavet, sayacEkle, sayacGeldi, sayacTablosu, sayacYeni, secretMatches, trDayNum, yazimIzle,
} from '../src';

const KEY = 'k'.repeat(40);
const GUN = 86_400_000;
const T = Date.UTC(2027, 0, 20, 9); // 20 Ocak 12.00 İstanbul
const B = trDayNum(T);

async function hesap({ sayim = true, id = 'a1' } = {}) {
  const st = memoryAccounts().store(id);
  await createAccount(st, id, KEY, T);
  const ilk = sayim ? await sayacYeni(st, T) : [];
  const geldi = (now: number, yazim?: { once: unknown; sonra: unknown }) => sayacGeldi(st, id, ['yapimci'], yazim, now);
  /** Gerçek profil yazımı: sunucudaki sıranın aynısı. */
  const yaz = async (profile: unknown, now: number) => {
    const izle = yazimIzle(st);
    const r = await accountRequest(izle.store, 'put', KEY, { profile, baseRev: (await st.load())!.rev }, now);
    expect(r.status).toBe(200);
    return geldi(now, izle.yazim());
  };
  return { st, ilk, geldi, yaz };
}
const p = (roundsPlayed: number, badges: string[] = []) => ({ stats: { roundsPlayed }, badges });
const depo = () => {
  const m = new Map<number, SayacGun>();
  const d: SayacDeposu = { get: async (g) => m.get(g) ?? null, put: async (g, s) => void m.set(g, s), all: async () => [...m] };
  return d;
};

it('yalnız "1" açar', () => {
  expect([undefined, '', '0', 'test', '1'].map((x) => sayacAcik({ GUNLUK_SAYAC: x }))).toEqual([false, false, false, false, true]);
});

it('yeni hesap: bir yeni, bir gelen; aynı gün yeniden açmak sayılmaz, ertesi gün sayılır', async () => {
  const h = await hesap();
  expect(h.ilk).toEqual([[B, 'yeni'], [B, 'gelen']]);
  expect(await sayacYeni(h.st, T)).toEqual([]);
  expect(await h.geldi(T + 1000)).toEqual([]);
  expect(await h.geldi(T + 2 * GUN)).toEqual([[B + 2, 'gelen']]);
  expect(await h.geldi(T + 2 * GUN + 5)).toEqual([]);
});

it('gün İstanbul gece yarısında değişir', async () => {
  const h = await hesap();
  const gece = Date.UTC(2027, 0, 20, 21);
  expect(await h.geldi(gece - 1)).toEqual([]);
  expect(await h.geldi(gece)).toEqual([[B + 1, 'gelen'], [B, 'don1']]);
});

it('dönüş açılış gününün satırına, yalnız ertesi ve yedinci gün, bir kez yazılır', async () => {
  const h = await hesap();
  const hepsi: SayacArtis[] = [];
  for (let g = 0; g <= 10; g++) for (const s of [0, 3000]) hepsi.push(...(await h.geldi(T + g * GUN + s)));
  expect(hepsi.filter(([, a]) => a !== 'gelen')).toEqual([[B, 'don1'], [B, 'don7']]);
  expect(hepsi.filter(([, a]) => a === 'gelen')).toHaveLength(10);
});

it('sayım açılmadan önceki hesap: gelen ve oynayan sayılır; yeni, dönüş ve ilk el sayılmaz', async () => {
  const h = await hesap({ sayim: false });
  expect(await h.geldi(T + GUN)).toEqual([[B + 1, 'gelen']]);
  expect(await h.yaz(p(1), T + 7 * GUN)).toEqual([[B + 7, 'gelen'], [B + 7, 'oynayan']]);
});

it('el: oynayan günde bir, ilk el ömürde bir; el artmayan yazım sayılmaz', async () => {
  const h = await hesap();
  expect(await h.yaz(p(0), T)).toEqual([]);
  expect(await h.yaz(p(1), T)).toEqual([[B, 'oynayan'], [B, 'ilkEl']]);
  expect(await h.yaz(p(2), T)).toEqual([]);
  expect(await h.yaz(p(2), T + 2 * GUN)).toEqual([[B + 2, 'gelen']]);
  expect(await h.yaz(p(3), T + 2 * GUN)).toEqual([[B + 2, 'oynayan']]);
});

it('öğretici rozeti ilk göründüğünde bir kez sayılır; bozuk profil sorun çıkarmaz', async () => {
  const h = await hesap();
  expect(await h.yaz(p(0, ['tutorial']), T)).toEqual([[B, 'ogretici']]);
  expect(await h.yaz(p(0, ['tutorial', 'x']), T)).toEqual([]);
  expect(await h.yaz({ stats: 'x', badges: 5 }, T)).toEqual([]);
  expect(await h.yaz({ stats: { roundsPlayed: '9' } }, T)).toEqual([]);
});

it('çakışan (409) yazım izlenmez', async () => {
  const h = await hesap();
  await h.yaz(p(0), T);
  const izle = yazimIzle(h.st);
  expect((await accountRequest(izle.store, 'put', KEY, { profile: p(5), baseRev: 0 }, T)).status).toBe(409);
  expect(izle.yazim()).toBeUndefined();
});

it('test oyuncusu ve yapımcı sayılmaz, hesaplarına işaret düşmez', async () => {
  const t = await hesap({ sayim: false });
  await t.st.save({ ...(await t.st.load())!, redeemed: [TESTER_MARK] });
  const y = await hesap({ sayim: false, id: 'yapimci' });
  for (const [h, id] of [[t, 'a1'], [y, 'yapimci']] as const) {
    expect(await h.yaz(p(1, ['tutorial']), T)).toEqual([]);
    expect(await sayacDavet(h.st, id, ['yapimci'], T)).toEqual([]);
    expect((await h.st.load())!.sayac).toBeUndefined();
  }
});

it('hesaba yalnız gün işareti yazılır; profil sürümü ve etkinlik zamanı değişmez', async () => {
  const h = await hesap();
  const { sayac, ...once } = (await h.st.load())!;
  expect(sayac).toEqual({ g: B, y: 1 });
  await h.geldi(T + 3 * GUN);
  expect(await h.st.load()).toEqual({ ...once, sayac: { g: B + 3, y: 1 } });
  const r = await accountRequest(h.st, 'get', KEY, null, T);
  expect(JSON.stringify(r.body)).not.toContain('sayac');
  await h.st.wipe();
  expect(await h.geldi(T + 4 * GUN)).toEqual([]);
  expect(await h.st.load()).toBeNull();
});

it('davet yalnız sayı olarak döner', async () => {
  const h = await hesap();
  expect(await sayacDavet(h.st, 'a1', [], T)).toEqual([[B, 'davet']]);
});

it('toplamlar birikir; tabloda her satırda bütün sayaçlar var, kimlik yok', async () => {
  const d = depo();
  await sayacEkle(d, [[B, 'yeni'], [B, 'gelen']]);
  await sayacEkle(d, [[B + 1, 'gelen'], [B, 'don1']]);
  await sayacEkle(d, [[B, 'gelen']]);
  const t = sayacTablosu(await d.all(), T);
  const bos = Object.fromEntries(SAYAC_ALANLARI.map((a) => [a, 0]));
  expect(t).toEqual({ bugun: '2027-01-20', gunler: [{ gun: '2027-01-20', ...bos, yeni: 1, gelen: 2, don1: 1 }, { gun: '2027-01-21', ...bos, gelen: 1 }] });
});

it('tabloyu yalnız yapımcı okur', async () => {
  const h = await hesap();
  let okundu = 0;
  const oku = async () => (okundu++, []);
  expect((await ownerSayac(h.st, 'a1', KEY, [], secretMatches, oku, T)).status).toBe(403);
  expect((await ownerSayac(h.st, 'a1', 'x'.repeat(40), ['a1'], secretMatches, oku, T)).status).toBe(401);
  expect(okundu).toBe(0);
  expect((await ownerSayac(h.st, 'a1', KEY, ['a1'], secretMatches, oku, T)).body).toEqual({ bugun: '2027-01-20', gunler: [] });
});

it('oda: kuran "oda", kodla gelen "katilan"; hesap doğrulanınca bir kez; test oyuncusu ve yapımcı sayılmaz', () => {
  const room = new Room('SAYI', 'solo', 'classic', { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 25_000, roundHoldMs: 3_500, disconnectGraceMs: 15_000 });
  const g: string[] = [];
  room.onGiris = (t) => void g.push(t);
  const cs = Array.from({ length: 4 }, (_, i) => {
    const c: Client = { send: () => {}, close: () => {} };
    room.join(c, `Oyuncu ${i}`);
    return c;
  });
  expect(g).toEqual([]);
  const id = (n: number) => String(n).repeat(24);
  room.markAccount(cs[1], { id: id(1) });
  room.markAccount(cs[0], { id: id(2) });
  room.markAccount(cs[0], { id: id(2) });
  room.markAccount(cs[2], { id: id(3), tester: true });
  room.markAccount(cs[2], { id: id(3) });
  room.markAccount(cs[3], { id: id(4), owner: true });
  expect(g).toEqual(['katilan', 'oda']);
  expect(JSON.stringify(room.snapshot())).not.toContain('giris');
  room.dispose();
});

it('online maç odası sayılmaz', () => {
  const room = new Room('MACO', 'solo', 'classic');
  const g: string[] = [];
  room.onGiris = (t) => void g.push(t);
  const biletler = room.prepareMatch([{ name: 'A' }, { name: 'B' }], 'short', 60_000);
  const c: Client = { send: () => {}, close: () => {} };
  room.join(c, 'A', {}, biletler[0]);
  room.markAccount(c, { id: '1'.repeat(24) });
  expect(g).toEqual([]);
  room.dispose();
});
