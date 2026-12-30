import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CAP_KP_FIS, type ServerMsg } from '@kut/core';

// Fişli KP (core/kpDefter.ts) cihazda bir kez eklenir: bildirimle, profil yanıtıyla ya da Pass yanıtıyla, hangisi önce gelirse.
let gelen: (m: ServerMsg) => void;
let P: typeof import('../src/profile');
let E: typeof import('../src/net/economy');
let caps: string[];
beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  const C = await import('../src/net/connection');
  vi.spyOn(C.connection, 'on').mockImplementation((f) => ((gelen = f), () => true));
  P = await import('../src/profile');
  E = await import('../src/net/economy');
  E.initEconomy();
  caps = C.clientCaps();
  P.profile().kp = 1000;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const pot = (fis?: string): ServerMsg => ({ t: 'economy', kind: 'pot', amount: 400, table: 'caylak', ...(fis ? { fis } : {}) });

it('istemci fişi bildiğini söyler; bildirim ve profil yanıtı aynı potu iki kez eklemez', () => {
  expect(caps).toContain(CAP_KP_FIS);
  gelen(pot('kp:pot:a:0'));
  expect(E.kpFisleri([{ id: 'kp:pot:a:0', kp: 400, text: 'x' }])).toEqual([]);
  expect([P.profile().kp, P.profile().grantsDone]).toEqual([1400, ['kp:pot:a:0']]);
  // önce profil yanıtı
  expect(E.kpFisleri([{ id: 'kp:pot:b:0', kp: 400, text: 'Pot senin' }])).toMatchObject([{ kp: 400, text: 'Pot senin' }]);
  gelen(pot('kp:pot:b:0'));
  expect(P.profile().kp).toBe(1800);
  // eski sunucu: fişsiz bildirim her seferinde eklenir
  gelen(pot());
  gelen(pot());
  expect(P.profile().kp).toBe(2600);
});

it('bozuk fişler yok sayılır', () => {
  for (const x of [undefined, null, {}, [null, {}, { id: 'a' }, { id: 'a', kp: 'x' }, { id: 'a', kp: -5 }, { id: 'a', kp: NaN }]]) expect(E.kpFisleri(x)).toEqual([]);
  expect([P.profile().kp, P.profile().grantsDone ?? []]).toEqual([1000, []]);
});

it('Pass: kaybolan yanıttan sonra yinelenen istek KP\'yi bir kez verir', async () => {
  const Q = await import('../src/pass');
  let body: Record<string, unknown> = { reward: { kind: 'kp', kp: 250 }, already: true, fis: 'kp:pass:2027-01:1' };
  Q.bindPassApi(async () => ({ status: 200, body: E.passYaniti(body) }));
  expect(await Q.claimPassTier(1)).toMatchObject({ ok: true, already: false, gain: { kp: 250 } });
  expect(await Q.claimPassTier(1)).toMatchObject({ ok: true, already: true, gain: null });
  expect(E.kpFisleri([{ id: 'kp:pass:2027-01:1', kp: 250, text: 'x' }])).toEqual([]);
  expect(P.profile().kp).toBe(1250);
  // fişsiz yanıt (eski sunucu, ayar kapalı): bugünkü gibi
  body = { reward: { kind: 'kp', kp: 250 }, already: true };
  await Q.claimPassTier(2);
  body = { reward: { kind: 'kp', kp: 250 } };
  await Q.claimPassTier(2);
  expect(P.profile().kp).toBe(1500);
});
