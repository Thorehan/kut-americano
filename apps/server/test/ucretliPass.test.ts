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

async function open(ucretliPass?: string) {
  setPassPreview('kis');
  srv = await startServer({ port: 0, ucretliPass, test: { code: KOD, pass: `${KOD}-sifre` } });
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
