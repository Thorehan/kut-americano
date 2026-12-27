import { afterEach, expect, it } from 'vitest';
import WebSocket from 'ws';
import { CAP_EK_MASA, EK_MASA_KAPALI } from '@kut/core';
import { RunningServer, startServer } from '../src/server';

let srv: RunningServer | null = null;
afterEach(async () => {
  await srv?.close();
  srv = null;
});

async function sor(ekMasa?: string) {
  srv = await startServer({ port: 0, ekMasa });
  const base = `http://localhost:${srv.port}`;
  const { protokol } = (await (await fetch(`${base}/v1/surum`)).json()) as { protokol: string[] };
  const { token } = (await (await fetch(`${base}/v1/account`, { method: 'POST' })).json()) as { token: string };
  const ws = new WebSocket(`ws://localhost:${srv.port}/mm`);
  const yanit = await new Promise((ok) => {
    ws.on('message', (d) => ok(JSON.parse(String(d))));
    ws.on('open', () => ws.send(JSON.stringify({ t: 'queue', name: 'A', table: 'pasa', acc: token })));
  });
  ws.close();
  return { duyuru: protokol.includes(CAP_EK_MASA), yanit };
}

it('ek masalar duyurulur; yeni hesapta kilitlidir', async () => {
  expect(await sor()).toMatchObject({ duyuru: true, yanit: { t: 'matchFailed', reason: 'kilit', table: 'pasa', masa: { tables: { pasa: { games: 0, wins: 0 }, ustabasi: { games: 0, wins: 0 } } } } });
});

it('kapatılınca duyurulmaz ve sıraya alınmaz', async () => {
  expect(await sor('dur')).toEqual({ duyuru: false, yanit: { t: 'matchFailed', requeued: false, message: EK_MASA_KAPALI } });
});
