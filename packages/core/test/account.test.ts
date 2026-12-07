import { describe, expect, it } from 'vitest';
import { memoryAccounts, parseToken, REDEEM_CODES, routeAccountApi } from '../src';

type Body = Record<string, unknown>;

describe('hesap ve bulut profil', () => {
  it('hesap aç → profil yaz → oku → çakışma → sil', async () => {
    const acc = memoryAccounts();
    const call = (m: string, p: string, auth: string | null, body: unknown = null) => routeAccountApi(m, p, auth, body, (id) => acc.store(id));
    const c = (await call('POST', '/v1/account', null))!;
    expect(c.status).toBe(201);
    const { id, token } = c.body as { id: string; token: string };
    expect(parseToken(`Bearer ${token}`)?.id).toBe(id);
    // gizli anahtar düz saklanmaz
    expect(JSON.stringify([...acc.map.values()])).not.toContain(token.split('.')[1]);
    const auth = `Bearer ${token}`;

    const g0 = (await call('GET', '/v1/profile', auth))!;
    expect(g0.body).toMatchObject({ profile: null, rev: 0 });
    const p1 = (await call('PUT', '/v1/profile', auth, { profile: { name: 'Ali', kp: 100 }, baseRev: 0 }))!;
    expect(p1).toMatchObject({ status: 200, body: { rev: 1 } });
    const g1 = (await call('GET', '/v1/profile', auth))!;
    expect(g1.body).toMatchObject({ profile: { name: 'Ali', kp: 100 }, rev: 1 });
    // eski sürümden yazan (başka cihaz) çakışma alır, sunucudaki sürümü görür
    const stale = (await call('PUT', '/v1/profile', auth, { profile: { name: 'Eski' }, baseRev: 0 }))!;
    expect(stale.status).toBe(409);
    expect((stale.body as Body).rev).toBe(1);

    expect((await call('GET', '/v1/profile', 'Bearer ' + id + '.yanlisAnahtarYanlisAnahtar123'))!.status).toBe(401);
    expect((await call('GET', '/v1/profile', null))!.status).toBe(401);
    expect((await call('PUT', '/v1/profile', auth, { profile: 'x', baseRev: 1 }))!.status).toBe(400);
    expect((await call('PUT', '/v1/profile', auth, { profile: { big: 'x'.repeat(70_000) }, baseRev: 1 }))!.status).toBe(413);

    expect((await call('DELETE', '/v1/account', auth))!.status).toBe(200);
    expect(acc.map.size).toBe(0);
    expect((await call('GET', '/v1/profile', auth))!.status).toBe(401);
  });
});

describe('test oyuncusu cevabı (§64 R2)', () => {
  it('GET ve PUT hesabın test oyuncusu olup olmadığını söyler (istemcinin yerel işareti buna uyar)', async () => {
    const acc = memoryAccounts();
    const call = (m: string, p: string, auth: string | null, body: unknown = null) => routeAccountApi(m, p, auth, body, (id) => acc.store(id));
    const { id, token } = (await call('POST', '/v1/account', null))!.body as { id: string; token: string };
    const auth = `Bearer ${token}`;
    expect(((await call('GET', '/v1/profile', auth))!.body as Body).tester).toBe(false);
    // yerelde elle açılmış işaret sunucuyu ikna etmez
    const p1 = (await call('PUT', '/v1/profile', auth, { profile: { name: 'Ali', tester: true }, baseRev: 0 }))!;
    expect((p1.body as Body).tester).toBe(false);
    // test kodu kullanılmış hesap (kod düz yazılmaz; kayıt doğrudan işaretlenir)
    const h = REDEEM_CODES.find((c) => c.reward.tester)!.hash;
    acc.map.set(id, { ...acc.map.get(id)!, redeemed: [h] });
    expect(((await call('GET', '/v1/profile', auth))!.body as Body).tester).toBe(true);
    const p2 = (await call('PUT', '/v1/profile', auth, { profile: { name: 'Ali' }, baseRev: 1 }))!;
    expect((p2.body as Body).tester).toBe(true);
  });
});

describe('hediye kodu', () => {
  it('geçerli kod bir kez kullanılır; yanlış denemeler sınırlanır', async () => {
    const { REDEEM_CODES, sha256Hex, REDEEM_MAX_FAILS } = await import('../src');
    const entry = { hash: await sha256Hex('DENEMEKOD123'), reward: { label: 'Deneme', kp: 500 } };
    REDEEM_CODES.push(entry);
    try {
      const acc = memoryAccounts();
      const call = (m: string, p: string, auth: string | null, body: unknown = null) => routeAccountApi(m, p, auth, body, (id) => acc.store(id));
      const { token } = (await call('POST', '/v1/account', null))!.body as { token: string };
      const auth = `Bearer ${token}`;
      const ok = (await call('POST', '/v1/redeem', auth, { code: 'deneme-kod 123' }))!;
      expect(ok).toMatchObject({ status: 200, body: { reward: { kp: 500 } } });
      expect((await call('POST', '/v1/redeem', auth, { code: 'DENEMEKOD123' }))!).toMatchObject({ status: 200, body: { already: true } });
      for (let i = 0; i < REDEEM_MAX_FAILS; i++) expect((await call('POST', '/v1/redeem', auth, { code: 'YANLIS' + i + 'XX' }))!.status).toBe(404);
      expect((await call('POST', '/v1/redeem', auth, { code: 'YANLISYANLIS' }))!.status).toBe(429);
      expect((await call('POST', '/v1/redeem', null, { code: 'DENEMEKOD123' }))!.status).toBe(401);
    } finally {
      REDEEM_CODES.splice(REDEEM_CODES.indexOf(entry), 1);
    }
  });
});
