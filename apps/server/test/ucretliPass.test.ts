import { afterEach, expect, it } from 'vitest';
import WebSocket from 'ws';
import { PASS_THEMES, type PassView, type PlayerCard, setPassPreview } from '@kut/core';
import { RunningServer, startServer } from '../src/server';

// Uçtan uca: ayar yokken uç, alan ve denetim yok; test kipinde ödül alma, profil ve masadaki kart.
let srv: RunningServer | null = null;
afterEach(async () => {
  setPassPreview(null);
  await srv?.close();
  srv = null;
});
const KOD = 'deneme-kodu-yalniz-bu-test-icin-1234';
const SET = PASS_THEMES.kis.paid.set;
const profile = { name: 'Deneme', ownedThemes: ['felt-gece', SET.rack], rackTheme: SET.rack };

async function open(ucretliPass?: string, ilk?: { ILK_ODUL?: string; ILK_ODUL_AYAR?: string }) {
  setPassPreview('kis');
  srv = await startServer({ port: 0, ucretliPass, ilk, test: { code: KOD, pass: `${KOD}-sifre` } });
  const base = `http://localhost:${srv.port}`;
  const call = async (method: string, path: string, token?: string, body?: unknown) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: r.status, body: (await r.json()) as Record<string, unknown> & { pass: PassView; profile: typeof profile; protokol: string[] } };
  };
  return { call, yeni: async () => (await call('POST', '/v1/account')).body.token as string };
}

/** Oda kurar, hesabı doğrulatır, oyunu başlatır; kendi kartındaki ıstaka. */
async function masadakiIstaka(token: string): Promise<string | undefined> {
  const ws = new WebSocket(`ws://localhost:${srv!.port}/`);
  const kart: (PlayerCard | undefined)[] = [];
  let lobi = 0;
  ws.on('message', (d) => {
    const m = JSON.parse(String(d));
    if (m.t === 'state') kart.push(m.view.players[0].card);
    if (m.t === 'lobby') lobi++;
  });
  const bekle = async (c: () => boolean) => {
    for (let i = 0; i < 200 && !c(); i++) await new Promise((r) => setTimeout(r, 10));
  };
  await new Promise((r) => ws.on('open', r));
  ws.send(JSON.stringify({ t: 'create', name: 'Ada', mode: 'solo', ruleOrder: 'classic', card: { level: 1, badges: 0, games: 0, wins: 0, rack: SET.rack } }));
  await bekle(() => lobi > 0);
  ws.send(JSON.stringify({ t: 'tester', token }));
  await new Promise((r) => setTimeout(r, 100));
  ws.send(JSON.stringify({ t: 'start' }));
  await bekle(() => kart.length > 0);
  ws.close();
  expect(kart.length).toBeGreaterThan(0);
  return kart.at(-1)?.rack;
}

it('ayar yok: uç 404, alan ve duyuru yok, profil ve kart olduğu gibi', async () => {
  const { call, yeni } = await open();
  const t = await yeni();
  expect((await call('POST', '/v1/pass/test', t, { op: 'ver' })).status).toBe(404);
  expect((await call('POST', '/v1/pass/test', undefined, { op: 'ver' })).status).toBe(404);
  expect((await call('PUT', '/v1/profile', t, { profile, baseRev: 0 })).body.pass).not.toHaveProperty('paid');
  expect((await call('GET', '/v1/profile', t)).body.profile).toEqual(profile);
  expect((await call('POST', '/v1/pass/claim', t, { lane: 'paid', tier: 3 })).body).toEqual({ error: 'Pass yolu yakında.' });
  expect((await call('GET', '/v1/surum')).body.protokol).not.toContain('ucretliPass');
  expect(await masadakiIstaka(t)).toBe(SET.rack);
});

it('test kipi: sıradan hesapta eşya düşer ve uç yok; test oyuncusu yolu alır', async () => {
  const { call, yeni } = await open('test');
  expect((await call('GET', '/v1/surum')).body.protokol).not.toContain('ucretliPass');
  const a = await yeni();
  expect((await call('PUT', '/v1/profile', a, { profile, baseRev: 0 })).body.pass).not.toHaveProperty('paid');
  expect((await call('GET', '/v1/profile', a)).body.profile).toEqual({ name: 'Deneme', ownedThemes: ['felt-gece'], rackTheme: 'rack-ceviz' });
  expect((await call('POST', '/v1/pass/test', a, { op: 'ver' })).status).toBe(404);
  expect((await call('POST', '/v1/pass/claim', a, { lane: 'paid', tier: 3 })).status).toBe(403);
  expect(await masadakiIstaka(a)).toBeUndefined();
  const t = await yeni();
  await call('POST', '/v1/redeem', t, { code: KOD });
  expect((await call('GET', '/v1/pass', t)).body.pass.paid?.sahip).toBe(false);
  expect((await call('POST', '/v1/pass/test', t, { op: 'ver' })).body.pass.paid?.sahip).toBe(true);
  expect((await call('POST', '/v1/pass/claim', t, { lane: 'paid', tier: 3 })).body).toEqual({ error: 'Bu kademeye daha ulaşmadın.' });
  expect(await masadakiIstaka(t)).toBe(SET.rack);
});

it('açık: duyurulur, test ucu jeton ister', async () => {
  const { call, yeni } = await open('1');
  expect((await call('GET', '/v1/surum')).body.protokol).toContain('ucretliPass');
  expect((await call('POST', '/v1/pass/test', undefined, { op: 'ver' })).status).toBe(401);
  const t = await yeni();
  expect((await call('GET', '/v1/pass', t)).body.pass.paid).toMatchObject({ sahip: false, claimed: [] });
  expect((await call('POST', '/v1/pass/test', t, { op: 'ver' })).status).toBe(403);
});

it('ilk oyuncu ödülü: ayar yokken uç ve alan yok; test kipinde test oyuncusu bileti kullanır', async () => {
  const ILK_ODUL_AYAR = JSON.stringify({ bas: '2020-01-01', son: '2099-01-01', seviye: 2 });
  for (const [u, ilk] of [['1', undefined], [undefined, { ILK_ODUL: '1', ILK_ODUL_AYAR }], ['1', { ILK_ODUL: '1' }]] as const) {
    const { call, yeni } = await open(u, ilk);
    const t = await yeni();
    expect((await call('POST', '/v1/ilk/al', t, {})).status).toBe(404);
    for (const yol of ['/v1/profile', '/v1/pass']) expect((await call('GET', yol, t)).body).not.toHaveProperty('ilk');
    expect((await call('GET', '/v1/surum')).body.protokol).not.toContain('ilkOdul');
    await srv!.close();
  }
  const { call, yeni } = await open('test', { ILK_ODUL: 'test', ILK_ODUL_AYAR });
  const a = await yeni();
  expect((await call('POST', '/v1/ilk/test', a, { op: 'bilet' })).status).toBe(404);
  expect((await call('POST', '/v1/ilk/al', undefined, {})).status).toBe(401);
  await call('POST', '/v1/redeem', a, { code: KOD });
  const b = (await call('POST', '/v1/ilk/test', a, { op: 'bilet' })).body.ilk as { durum: string; ay: string };
  expect(b.durum).toBe('bilet');
  for (const yol of ['/v1/profile', '/v1/pass']) expect((await call('GET', yol, a)).body.ilk).toEqual(b);
  const k = (await call('POST', '/v1/ilk/kullan', a, { ay: b.ay })).body;
  expect([k.pass.paid?.sahip, k.ilk]).toEqual([true, undefined]);
});

it('yerel deneme: yeni hesap verilen kademede başlar; ön izleme kapanınca sıfırdan', async () => {
  const { call, yeni } = await open('test');
  setPassPreview('kis', 28);
  expect((await call('GET', '/v1/pass', await yeni())).body.pass.tier).toBe(28);
  setPassPreview('kis');
  expect((await call('GET', '/v1/pass', await yeni())).body.pass.tier).toBe(0);
});
