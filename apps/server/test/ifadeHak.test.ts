import { afterEach, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { ServerMsg } from '@kut/core';
import { RunningServer, startServer } from '../src/server';

// Pass ifadesinin ve profil resminin hakkı hesaptan okunur: istemcinin söylediği değil, sunucunun doğruladığı geçer.
let srv: RunningServer | null = null;
const acik: WebSocket[] = [];
afterEach(async () => {
  for (const w of acik.splice(0)) w.close();
  await srv?.close();
  srv = null;
});
const KOD = 'deneme-kodu-yalniz-bu-test-icin-1234';

it('hakkı olmayan hesabın Pass ifadesi ve profil resmi masaya gitmez; hakkı olanınki ve herkese açık ifade gider', async () => {
  srv = await startServer({ port: 0, test: { code: KOD, pass: `${KOD}-sifre` } });
  const call = async (path: string, token?: string, body: unknown = {}) =>
    (await fetch(`http://localhost:${srv!.port}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) })).json() as Promise<{ token: string }>;
  const dene = async (token: string, avatar: string) => {
    const ws = new WebSocket(`ws://localhost:${srv!.port}/`);
    acik.push(ws);
    const gelen: ServerMsg[] = [];
    ws.on('message', (d) => gelen.push(JSON.parse(String(d))));
    const bekle = async (f: () => boolean) => {
      for (let i = 0; i < 300 && !f(); i++) await new Promise((r) => setTimeout(r, 10));
      expect(f()).toBe(true);
    };
    await new Promise((r) => ws.on('open', r));
    const yolla = (m: object) => ws.send(JSON.stringify(m));
    yolla({ t: 'create', name: 'Ada', mode: 'solo', ruleOrder: 'classic', avatar });
    await bekle(() => gelen.some((m) => m.t === 'lobby'));
    expect(JSON.stringify(gelen)).not.toContain(avatar);
    yolla({ t: 'tester', token });
    await new Promise((r) => setTimeout(r, 200));
    yolla({ t: 'emote', id: 'kardan' });
    yolla({ t: 'emote', id: 'hi' });
    const ifadeler = () => gelen.flatMap((m) => (m.t === 'emote' ? [m.id] : []));
    await bekle(() => ifadeler().includes('hi'));
    return { ifade: ifadeler(), yuz: JSON.stringify(gelen).includes(avatar) };
  };
  const oyuncu = await call('/v1/account');
  const test = await call('/v1/account');
  await call('/v1/redeem', test.token, { code: KOD });
  expect(await dene(oyuncu.token, '👧')).toEqual({ ifade: ['hi'], yuz: false });
  expect(await dene(test.token, 'yazı')).toMatchObject({ yuz: false });
  expect(await dene(test.token, '👧')).toEqual({ ifade: ['kardan', 'hi'], yuz: true });
});
