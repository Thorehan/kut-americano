import { expect, it } from 'vitest';
import { AUTH_LIMITS, accountRequest, adresTasimaAcik, createAccount, memoryAccounts, secretMatches, tasiBas, tasiBilgi, tasiBitir, tasiKodu, tasiOpOf } from '../src';

const ID = 'k' + 'a'.repeat(19);
const ESKI = 'E'.repeat(40);
const YENI = 'Y'.repeat(40);
const T = 1_800_000_000_000;
const GEC = T + AUTH_LIMITS.moveMs + 1;

async function hesap() {
  const st = memoryAccounts().store(ID);
  await createAccount(st, ID, ESKI, T);
  await accountRequest(st, 'put', ESKI, { profile: { xp: 7 }, baseRev: 0 }, T);
  const bas = (key = ESKI, now = T) => tasiBas(st, ID, key, secretMatches, now);
  const kodAl = async (key = ESKI, now = T) => tasiKodu((await bas(key, now)).body)!.secret;
  const oku = (key: string, now = T) => accountRequest(st, 'get', key, null, now);
  const bitir = (kod: string, anahtar: unknown = YENI, now = T) => tasiBitir(st, ID, kod, anahtar, now);
  return { st, bas, kodAl, oku, bitir };
}
const neden = (r: { body: unknown }) => (r.body as { reason?: string }).reason;

it('yalnız "1" açar; yollar yalnız POST', () => {
  expect([undefined, '', '0', 'test', '1'].map((x) => adresTasimaAcik({ ADRES_TASIMA: x }))).toEqual([false, false, false, false, true]);
  expect(['bas', 'bilgi', 'bitir', 'baska'].map((x) => tasiOpOf('POST', `/v1/tasi/${x}`))).toEqual(['bas', 'bilgi', 'bitir', null]);
  expect(tasiOpOf('GET', '/v1/tasi/bas')).toBeNull();
});

it('taşıma: ilerleme aynen, eski anahtar yenisi ilk kullanılınca kapanır', async () => {
  const { st, bas, oku, bitir } = await hesap();
  const r = await bas();
  expect(r.body).toEqual({ code: expect.stringMatching(new RegExp(`^${ID}\\.`)), validMs: AUTH_LIMITS.moveMs });
  const kod = tasiKodu(r.body)!.secret;
  expect(JSON.stringify(await st.load())).not.toContain(kod); // yalnız özeti durur
  expect(await tasiBilgi(st, kod, T)).toEqual({ status: 200, body: { name: 'Misafir', level: 1, kp: 0, badges: 0 } });
  expect(await bitir(kod)).toEqual({ status: 200, body: { id: ID } });
  expect(JSON.stringify(await st.load())).not.toContain(YENI);
  // yeni sayfa henüz okumadı: eski sayfada oyun ve kayıt sürer
  expect((await accountRequest(st, 'put', ESKI, { profile: { xp: 9 }, baseRev: 1 }, T)).status).toBe(200);
  const yeni = await oku(YENI);
  expect([yeni.status, (yeni.body as { profile: unknown }).profile]).toEqual([200, { xp: 9 }]);
  for (const op of ['get', 'put'] as const) {
    const eski = await accountRequest(st, op, ESKI, { profile: {}, baseRev: 2 }, T);
    expect([eski.status, neden(eski)]).toEqual([401, 'tasindi']);
  }
  expect(neden(await bas())).toBe('tasindi');
  expect(neden(await oku('Z'.repeat(40)))).toBeUndefined();
  expect((await oku(YENI, GEC)).status).toBe(200);
});

it('yanıtı kaybolan istek yinelenir: aynı sonuç, ilk kullanımdan ve süreden sonra da', async () => {
  const { oku, bitir, kodAl } = await hesap();
  const kod = await kodAl();
  const ilk = await bitir(kod);
  expect(await bitir(kod)).toEqual(ilk);
  await oku(YENI);
  expect(await bitir(kod, YENI, GEC)).toEqual(ilk);
  expect((await oku(YENI)).status).toBe(200);
  // aynı kod başka anahtarla kullanılamaz
  expect(neden(await bitir(kod, 'B'.repeat(40)))).toBe('bitti');
  expect((await oku('B'.repeat(40))).status).toBe(401);
});

it('yarıda kalan taşıma: hesap iki sayfadan birinde hep açık', async () => {
  const { oku, bitir, kodAl } = await hesap();
  await bitir(await kodAl());
  // yeni sayfa çok sonra dönse de sakladığı anahtar geçer
  expect((await oku(ESKI, GEC)).status).toBe(200);
  expect((await oku(YENI, GEC)).status).toBe(200);
  // başlayıp bitmeyen taşıma eski anahtara dokunmaz
  const b = await hesap();
  await b.kodAl();
  expect((await b.oku(ESKI, GEC)).status).toBe(200);
});

it('geçersiz istekler: süre, yeni kod, bozuk anahtar', async () => {
  const { st, bas, bitir, kodAl } = await hesap();
  const bir = await kodAl();
  const iki = await kodAl();
  expect(neden(await bitir(bir))).toBe('bitti');
  expect(neden(await tasiBilgi(st, bir, T))).toBe('bitti');
  for (const k of [null, '', 'kisa', 'x'.repeat(39) + '!', 5]) expect((await bitir(iki, k)).status).toBe(400);
  expect(neden(await tasiBilgi(st, iki, GEC))).toBe('bitti');
  expect(neden(await bitir(iki, YENI, GEC))).toBe('bitti');
  expect((await bas('Z'.repeat(40))).status).toBe(401);
  expect(tasiKodu({ code: 'x' })).toBeNull();
  expect(tasiKodu(null)).toBeNull();
  expect(neden(await tasiBitir(memoryAccounts().store('yok'), 'yok', iki, YENI, T))).toBe('bitti');
});

it('bağlı hesap taşınmaz; taşıma sürerken bağlanırsa bekleyen anahtar geçmez', async () => {
  const { st, bas, oku, bitir, kodAl } = await hesap();
  const kod = await kodAl();
  await bitir(kod);
  const rec = (await st.load())!;
  await st.save({ ...rec, auth: { ids: [{ p: 'google', sub: 's', at: T }], sessions: [], sends: { hour: 0, hourSince: 0, day: 0, daySince: 0, last: 0, to: '' }, fails: { count: 0, level: 0, until: 0 } } });
  expect(neden(await bas())).toBe('kayitli');
  expect(neden(await oku(YENI))).toBe('signedOut');
  expect(neden(await bitir(kod))).toBe('bitti');
  expect((await oku(ESKI)).status).toBe(200);
});

it('iki yönde: geri taşınınca bu kez öbür anahtar kapanır', async () => {
  const { oku, bitir, kodAl } = await hesap();
  await bitir(await kodAl());
  await oku(YENI);
  const SON = 'S'.repeat(40);
  expect((await bitir(await kodAl(YENI), SON)).status).toBe(200);
  const r = await oku(SON);
  expect([r.status, (r.body as { profile: unknown }).profile]).toEqual([200, { xp: 7 }]);
  expect(neden(await oku(YENI))).toBe('tasindi');
  expect((await oku(ESKI)).status).toBe(401);
});

it('taşıma başlamamış hesapta kayıt ve yazma sayısı değişmez', async () => {
  const { st } = await hesap();
  let yazma = 0;
  const izle = { ...st, save: async (r: Parameters<typeof st.save>[0]) => (yazma++, st.save(r)) };
  const once = await st.load();
  await accountRequest(izle, 'get', ESKI, null, T);
  expect([yazma, await st.load()]).toEqual([0, once]);
  await accountRequest(izle, 'put', ESKI, { profile: { xp: 8 }, baseRev: 1 }, T);
  expect(yazma).toBe(1);
  expect(Object.keys((await st.load())!)).toEqual(Object.keys(once!));
});
