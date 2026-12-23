import { afterAll, beforeAll, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { MasaView } from '@kut/core';
import { RunningServer, startServer } from '../src/server';

// Gerçek akış: eşleşme → masa → oyun sonu → hesaptaki sayaç → kilit denetimi. Hamleleri süre aşımı oynar.
let srv: RunningServer;
beforeAll(async () => {
  // masaya bağlanma payı 2 sn; sıra süreleri birkaç ms
  srv = await startServer({ port: 0, timing: { scale: 0.1, turnMs: 30, claimMs: 20, nextRoundMs: 20, roundHoldMs: 2 } });
});
afterAll(() => srv.close());

type Msg = Record<string, unknown> & { t: string };
function sock(path: string) {
  const ws = new WebSocket(`ws://localhost:${srv.port}${path}`);
  const got: Msg[] = [];
  ws.on('message', (d) => got.push(JSON.parse(String(d))));
  const until = async (pred: (m: Msg) => boolean, ms = 5000) => {
    for (let i = 0; i < ms / 10 && !got.some(pred); i++) await new Promise((r) => setTimeout(r, 10));
    return got.find(pred);
  };
  return new Promise<{ ws: WebSocket; got: Msg[]; until: typeof until; send(m: object): void }>((ok) => ws.on('open', () => ok({ ws, got, until, send: (m) => ws.send(JSON.stringify(m)) })));
}

it('biten masa oturan hesaplara yazılır; üst masa sayılara göre geri çevrilir, Çaylak açık kalır', async () => {
  const base = `http://localhost:${srv.port}`;
  const token = async () => ((await (await fetch(`${base}/v1/account`, { method: 'POST' })).json()) as { token: string }).token;
  const masaOf = async (t: string) => ((await (await fetch(`${base}/v1/profile`, { headers: { authorization: `Bearer ${t}` } })).json()) as { masa: MasaView }).masa;
  const tokens = [await token(), await token(), await token(), await token()];
  const mm = await Promise.all(tokens.map(() => sock('/mm')));
  mm.forEach((s, i) => s.send({ t: 'queue', name: `P${i}`, pref: 'short', table: 'caylak' }));
  await Promise.all(mm.map((s) => s.until((m) => m.t === 'match')));
  mm.forEach((s) => s.send({ t: 'accept' }));
  const ready = await Promise.all(mm.map((s) => s.until((m) => m.t === 'matchReady')));
  const play = await Promise.all(tokens.map(() => sock('/')));
  play.forEach((s, i) => {
    s.send({ t: 'join', code: ready[i]!.code, name: `P${i}`, ticket: ready[i]!.ticket });
    s.send({ t: 'tester', token: tokens[i] });
  });
  const ends = await Promise.all(play.map((s) => s.until((m) => m.t === 'economy' && (m.kind === 'pot' || m.kind === 'lost'), 50_000)));
  expect(ends.every(Boolean)).toBe(true);
  await new Promise((r) => setTimeout(r, 50));
  const masa = await Promise.all(tokens.map(masaOf));
  masa.forEach((v, i) => {
    expect(v.tables.caylak).toEqual({ games: 1, wins: ends[i]!.kind === 'pot' ? 1 : 0 });
    expect(v.xp).toBeGreaterThanOrEqual(10 + 5 * 10);
  });
  const up = await sock('/mm');
  up.send({ t: 'queue', name: 'P0', table: 'esnaf', acc: tokens[0] });
  expect(await up.until((m) => m.t === 'matchFailed')).toMatchObject({ requeued: false, reason: 'kilit', table: 'esnaf', masa: masa[0] });
  up.send({ t: 'queue', name: 'P0', table: 'caylak' });
  expect(await up.until((m) => m.t === 'queued')).toBeTruthy();
  for (const s of [...mm, ...play, up]) s.ws.close();
}, 60_000);
