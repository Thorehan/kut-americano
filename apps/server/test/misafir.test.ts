import { afterEach, expect, it } from 'vitest';
import WebSocket from 'ws';
import { RunningServer, startServer } from '../src/server';

// Gerçek akış: misafirler eşleşir, ilk el biter, hak düşer; hak bitince Maç Ara kayıt ister, arkadaş odası açık kalır.
let srv: RunningServer;
afterEach(() => srv.close());

type Msg = Record<string, unknown> & { t: string };
function sock(path: string) {
  const ws = new WebSocket(`ws://localhost:${srv.port}${path}`);
  const got: Msg[] = [];
  ws.on('message', (d) => got.push(JSON.parse(String(d))));
  const until = async (pred: (m: Msg) => boolean, ms = 5000) => {
    for (let i = 0; i < ms / 10 && !got.some(pred); i++) await new Promise((r) => setTimeout(r, 10));
    return got.find(pred);
  };
  return new Promise<{ ws: WebSocket; until: typeof until; send(m: object): void }>((ok) => ws.on('open', () => ok({ ws, until, send: (m) => ws.send(JSON.stringify(m)) })));
}
const api = async (path: string, token?: string) => (await (await fetch(`http://localhost:${srv.port}${path}`, token ? { headers: { authorization: `Bearer ${token}` } } : { method: 'POST' })).json()) as Record<string, unknown>;
const google = { google: { clientIds: ['1-a.apps.googleusercontent.com'], keys: async () => ({ keys: [], maxAgeMs: 60_000 }) } };
const ask = async (m: object) => {
  const s = await sock('/mm');
  s.send({ t: 'queue', name: 'P', ...m });
  const r = await s.until((x) => x.t === 'queued' || x.t === 'matchFailed');
  s.ws.close();
  return r;
};
const CREATE = { t: 'create', name: 'A', mode: 'solo', ruleOrder: 'classic' };

it.each([true, false])('misafirin maçı ilk elden sonra sayılır; hak bitince kayıt istenir (yalnız koruma: %s)', async (keepOnly) => {
  srv = await startServer({ port: 0, timing: { scale: 0.1, turnMs: 30, claimMs: 20, nextRoundMs: 20, roundHoldMs: 2 }, login: { pepper: 'test', keepOnly, guestMatches: '1', providers: google } });
  const tokens = await Promise.all([0, 1, 2, 3].map(async () => String((await api('/v1/account')).token)));
  expect((await api('/v1/profile', tokens[0])).misafir).toEqual({ limit: 1, left: 1 });
  const mm = await Promise.all(tokens.map(() => sock('/mm')));
  mm.forEach((s, i) => s.send({ t: 'queue', name: `P${i}`, table: 'caylak', acc: tokens[i] }));
  await Promise.all(mm.map((s) => s.until((m) => m.t === 'match')));
  mm.forEach((s) => s.send({ t: 'accept' }));
  const ready = await Promise.all(mm.map((s) => s.until((m) => m.t === 'matchReady')));
  const play = await Promise.all(tokens.map(() => sock('/')));
  play.forEach((s, i) => s.send({ t: 'join', code: ready[i]!.code, name: `P${i}`, ticket: ready[i]!.ticket }));
  const left = async () => ((await api('/v1/profile', tokens[3])).misafir as { left: number }).left;
  for (let i = 0; i < 300 && (await left()); i++) await new Promise((r) => setTimeout(r, 50));
  expect(await left()).toBe(0);
  expect(await ask({ acc: tokens[0] })).toMatchObject({ t: 'matchFailed', requeued: false, reason: 'kayit', misafir: { limit: 1, left: 0 } });
  const room = await sock('/');
  room.send(CREATE);
  expect(await room.until((m) => m.t === 'joined' || m.t === 'error')).toMatchObject({ t: 'joined' });
  for (const s of [...mm, ...play, room]) s.ws.close();
}, 40_000);

it('kayıt yolu yoksa ayar etkisiz: anahtarsız misafir girer, yanıtta alan yok', async () => {
  srv = await startServer({ port: 0, login: { pepper: 'test', keepOnly: true, guestMatches: '1' } });
  const p = await api('/v1/profile', String((await api('/v1/account')).token));
  expect('misafir' in p || 'guestGames' in p).toBe(false);
  expect(await ask({})).toMatchObject({ t: 'queued' });
});
