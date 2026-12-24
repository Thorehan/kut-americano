import { afterEach, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { ServerMsg } from '@kut/core';
import { RunningServer, startServer } from '../src/server';

// Süren oyunu izleme ve oda listesi yalnız yapımcı hesabında; test oyuncusunun öbür araçları etkilenmez.
let srv: RunningServer | null = null;
const acik: WebSocket[] = [];
afterEach(async () => {
  for (const w of acik.splice(0)) w.close();
  await srv?.close();
  srv = null;
});
const KOD = 'deneme-kodu-yalniz-bu-test-icin-1234';
const SIFRE = `${KOD}-sifre`;

it('yapımcı izler; test oyuncusu ve sıradan hesap izleyemez, test oyuncusunun şifresi yine geçer', async () => {
  const ownerIds: string[] = [];
  srv = await startServer({ port: 0, ownerIds, test: { code: KOD, pass: SIFRE } });
  const call = async (path: string, token?: string, body: unknown = {}) => {
    const r = await fetch(`http://localhost:${srv!.port}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
    return { status: r.status, body: (await r.json()) as { id: string; token: string; rooms?: { code: string }[] } };
  };
  const yeni = async (test: boolean) => {
    const a = (await call('/v1/account')).body;
    if (test) expect((await call('/v1/redeem', a.token, { code: KOD })).status).toBe(200);
    return a;
  };
  const baglan = async (ilk: object) => {
    const ws = new WebSocket(`ws://localhost:${srv!.port}/`);
    acik.push(ws);
    const gelen: ServerMsg[] = [];
    ws.on('message', (d) => gelen.push(JSON.parse(String(d))));
    await new Promise((r) => ws.on('open', r));
    ws.send(JSON.stringify(ilk));
    for (let i = 0; i < 200 && !gelen.length; i++) await new Promise((r) => setTimeout(r, 10));
    return { ws, gelen };
  };
  const [yapimci, tester, oyuncu, yetkisiz] = [await yeni(true), await yeni(true), await yeni(false), await yeni(false)];
  ownerIds.push(yapimci.id, yetkisiz.id);

  const kurucu = await baglan({ t: 'create', name: 'Ada', mode: 'solo', ruleOrder: 'classic', card: { level: 1, badges: 0, games: 0, wins: 0 } });
  const code = (kurucu.gelen[0] as { code: string }).code;
  kurucu.ws.send(JSON.stringify({ t: 'start' }));
  for (let i = 0; i < 200 && !kurucu.gelen.some((m) => m.t === 'state'); i++) await new Promise((r) => setTimeout(r, 10));
  const izle = async (token: string, pass = SIFRE) => (await baglan({ t: 'spectate', code, token, pass })).gelen;

  expect((await izle(yapimci.token)).map((m) => m.t)).toContain('spectate');
  const ret = [{ t: 'error', message: 'Bunu yapma yetkin yok.', fatal: true }];
  expect(await izle(tester.token)).toEqual(ret);
  expect(await izle(oyuncu.token)).toEqual(ret);
  expect(await izle(yetkisiz.token)).toEqual(ret); // yapımcı listesinde ama test şifresi hakkı yok
  expect(await izle(yapimci.token, 'yanlis')).toEqual(ret);
  expect(await izle(`${yapimci.id}.${'x'.repeat(40)}`)).toEqual(ret);

  expect((await call('/v1/rooms', yapimci.token, { pass: SIFRE })).body.rooms?.map((r) => r.code)).toEqual([code]);
  expect(await call('/v1/rooms', tester.token, { pass: SIFRE })).toEqual({ status: 200, body: { rooms: [] } });
  expect((await call('/v1/rooms', tester.token, { pass: 'yanlis' })).status).toBe(403);
  expect((await call('/v1/rooms', oyuncu.token, { pass: SIFRE })).status).toBe(403);
});
