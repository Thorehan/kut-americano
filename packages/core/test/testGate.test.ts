import { describe, expect, it } from 'vitest';
import {
  REDEEM_CODES, REDEEM_MAX_FAILS, TESTER_MARK, TEST_LIMITS, TEST_SECRET_MIN,
  accountRequest, bindTesterPass, createAccount, isTesterRecord, limitedTry, memoryAccounts, memoryTries, testCodeMatches, testPassMatches, testerPassOk,
  type ApiResult, type TestSecrets,
} from '../src';

// uydurma değerler: gerçekleri depoda yok
const S: TestSecrets = { code: 'UYDURMA-KOD-DENEME-ABCDEFGH', pass: 'Uydurma-Şifre-Deneme-Abcdefgh' };
const ID = 'kaaaaaaaaaaaaaaaaaaa';
const KEY = 'S'.repeat(40);

async function world() {
  const acc = memoryAccounts();
  const st = acc.store(ID);
  await createAccount(st, ID, KEY, 0);
  const op = (o: 'redeem' | 'testerPass', body: unknown, now = 1000, s: TestSecrets | undefined = S) => accountRequest(st, o, KEY, body, now, undefined, undefined, s);
  return { acc, st, op, rec: () => acc.map.get(ID)! };
}

describe('test girişi: gizli ayarlar', () => {
  it('ayar yoksa ya da kısaysa hiçbir değer geçmez (boş da)', async () => {
    const kisa = 'A'.repeat(TEST_SECRET_MIN - 1);
    for (const s of [undefined, {}, { code: '', pass: '' }, { code: kisa, pass: kisa }]) {
      for (const g of [undefined, '', kisa]) {
        expect(await testCodeMatches(g, s)).toBe(false);
        expect(await testPassMatches(g, s)).toBe(false);
      }
    }
    // kodda yalnız harf ve rakam sayılır
    expect(await testCodeMatches('A-'.repeat(12), { code: 'A-'.repeat(12) })).toBe(false);
  });

  it('doğru değer geçer; harf boyu ve boşluk fark etmez; kod ile şifre birbirinin yerine geçmez', async () => {
    expect(await testCodeMatches(' uydurma kod deneme abcdefgh ', S)).toBe(true);
    expect(await testPassMatches('  uydurma-şifre-deneme-abcdefgh ', S)).toBe(true);
    expect(await testCodeMatches(S.pass, S)).toBe(false);
    expect(await testPassMatches(S.code, S)).toBe(false);
  });

  it('kod tablosunda test oyuncusu ödülü yok', () => {
    expect(REDEEM_CODES.filter((c) => 'tester' in c.reward)).toEqual([]);
  });
});

describe('test girişi: hesap', () => {
  it('kod bir kez işlenir; kayda ne kod ne özeti yazılır; ayar kapanınca yetki durur ama kod kabul edilmez', async () => {
    const w = await world();
    expect((await w.op('redeem', { code: S.code })).status).toBe(200);
    const kapali = await world();
    expect((await accountRequest(kapali.st, 'redeem', KEY, { code: S.code })).status).toBe(404);
    expect(w.rec().redeemed).toEqual([TESTER_MARK]);
    expect((await w.op('redeem', { code: S.code })).body).toMatchObject({ already: true });
    expect(w.rec().redeemed).toEqual([TESTER_MARK]);
    expect((await accountRequest(w.st, 'tester', KEY, null)).body).toMatchObject({ tester: true });
  });

  it('önceki kodla girmiş hesap yetkisini korur; yeni kodu girince "zaten"', async () => {
    const { readFileSync } = await import('node:fs');
    const old = /OLD_TESTER_MARK = '([0-9a-f]{64})'/.exec(readFileSync(new URL('../src/spectate.ts', import.meta.url), 'utf8'))![1];
    const w = await world();
    w.acc.map.set(ID, { ...w.rec(), redeemed: [old] });
    expect(isTesterRecord(w.rec())).toBe(true);
    expect((await w.op('testerPass', { pass: S.pass })).status).toBe(200);
    expect((await w.op('redeem', { code: S.code })).body).toMatchObject({ already: true });
    expect(w.rec().redeemed).toEqual([old]);
  });

  it('kod: hesap başına sınır dolunca doğru kod da bekler; süre dolunca açılır', async () => {
    const w = await world();
    for (let i = 0; i < REDEEM_MAX_FAILS; i++) expect((await w.op('redeem', { code: `YANLIS${i}` })).status).toBe(404);
    expect((await w.op('redeem', { code: S.code })).status).toBe(429);
    expect((await w.op('redeem', { code: S.code }, 1000 + 3_600_001)).status).toBe(200);
  });

  it('şifre: test oyuncusu olmayan hesapta denetlenmez ve sayılmaz; yanlışlar sayılır, doğru sıfırlar, sınır kilitler', async () => {
    const w = await world();
    expect(await w.op('testerPass', { pass: S.pass })).toEqual({ status: 403, body: { error: 'Bunu yapma yetkin yok.' } });
    expect(w.rec().passFails).toBeUndefined();
    await w.op('redeem', { code: S.code });
    expect(await w.op('testerPass', { pass: 'x' })).toEqual({ status: 403, body: { error: 'Şifre yanlış.', reason: 'sifre' } });
    expect(w.rec().passFails).toEqual({ n: 1, since: 1000 });
    expect((await w.op('testerPass', { pass: S.pass })).status).toBe(200);
    expect(w.rec().passFails).toBeUndefined();
    // eşzamanlı yanlışlar da sınırı aşamaz
    const r = await Promise.all(Array.from({ length: TEST_LIMITS.account + 4 }, () => w.op('testerPass', { pass: 'x' })));
    expect(r.filter((x) => x.status === 403)).toHaveLength(TEST_LIMITS.account);
    expect((await w.op('testerPass', { pass: S.pass })).status).toBe(429);
    expect((await w.op('testerPass', { pass: S.pass }, 1000 + TEST_LIMITS.windowMs)).status).toBe(200);
  });

  it('özet hesaplanırken silinen hesap geri yazılmaz', async () => {
    const w = await world();
    const p = w.op('redeem', { code: 'YANLISKOD' });
    await w.st.wipe();
    expect((await p).status).not.toBe(200);
    expect(w.acc.map.has(ID)).toBe(false);
  });
});

describe('test girişi: ağ ve genel sınır', () => {
  const wrong: ApiResult = { status: 404, body: { error: 'Kod geçersiz.' } };
  const run = (r: ApiResult) => async () => r;

  it('yalnız yanlışlar sayılı kalır; ağ sınırı başka ağı etkilemez; genel sınır herkesi durdurur; süre dolunca açılır', async () => {
    let now = 0;
    const c = memoryTries(() => now);
    for (let i = 0; i < 300; i++) expect((await limitedTry(c, 'kod', 'a', run({ status: 200, body: {} }))).status).toBe(200);
    for (let i = 0; i < TEST_LIMITS.ip.kod; i++) expect((await limitedTry(c, 'kod', 'a', run(wrong))).status).toBe(404);
    let calls = 0;
    expect((await limitedTry(c, 'kod', 'a', async () => (calls++, wrong))).status).toBe(429);
    expect(calls).toBe(0);
    for (let i = TEST_LIMITS.ip.kod; i < TEST_LIMITS.all.kod; i++) expect((await limitedTry(c, 'kod', `b${i}`, run(wrong))).status).toBe(404);
    expect((await limitedTry(c, 'kod', 'yeni', run(wrong))).status).toBe(429);
    // şifre sayacı ayrı
    expect((await limitedTry(c, 'sifre', 'a', run({ status: 200, body: {} }))).status).toBe(200);
    now = TEST_LIMITS.windowMs;
    expect((await limitedTry(c, 'kod', 'a', run(wrong))).status).toBe(404);
  });

  it('eşzamanlı istekler ağ sınırını aşamaz', async () => {
    const c = memoryTries();
    const r = await Promise.all(Array.from({ length: 50 }, () => limitedTry(c, 'kod', 'a', async () => (await Promise.resolve(), wrong))));
    expect(r.filter((x) => x.status === 404)).toHaveLength(TEST_LIMITS.ip.kod);
  });
});

it('istemci: şifre bağlanan sunucu sorgusuna gider', async () => {
  const seen: string[] = [];
  bindTesterPass(async (p) => (seen.push(p), p === 'dogru'));
  expect(await testerPassOk('dogru')).toBe(true);
  expect(await testerPassOk('yanlis')).toBe(false);
  expect(seen).toEqual(['dogru', 'yanlis']);
});
