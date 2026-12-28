import { afterEach, expect, it } from 'vitest';
import WebSocket from 'ws';
import { type MasaData, type MasaId, type MasaView, lockText, onlineXpForLevel, tableFee, tableLock, ustGalibiyet } from '@kut/core';
import { RunningServer, startServer } from '../src/server';

// Zincir Usta → Ustabaşı → Ağa → Paşa, gerçek akışla: dört hesap sıraya girer, eşleşir, oyun biter (hamleleri süre aşımı
// oynar), KP bildirimleri ve hesap sayaçları okunur. Hesaplar her adımda bir sonraki masaya tek galibiyet uzakta başlar.
let srv: RunningServer | null = null;
const acik: WebSocket[] = [];
afterEach(async () => {
  for (const ws of acik.splice(0)) ws.close();
  await srv?.close();
  srv = null;
});

type Msg = Record<string, unknown> & { t: string };
async function sock(path: string) {
  const ws = new WebSocket(`ws://localhost:${srv!.port}${path}`);
  acik.push(ws);
  const got: Msg[] = [];
  ws.on('message', (d) => got.push(JSON.parse(String(d))));
  await new Promise((ok) => ws.on('open', ok));
  const until = async (pred: (m: Msg) => boolean, ms = 5000) => {
    for (let i = 0; i < ms / 10 && !got.some(pred); i++) await new Promise((r) => setTimeout(r, 10));
    return got.find(pred);
  };
  return { got, until, send: (m: object) => ws.send(JSON.stringify(m)) };
}

const g = (wins: number) => ({ games: wins, wins });
const ADIMLAR: { masa: MasaId; sonraki: MasaId | null; bas: MasaData['tables'] }[] = [
  { masa: 'usta', sonraki: 'ustabasi', bas: { esnaf: g(5), usta: g(3) } },
  { masa: 'ustabasi', sonraki: 'aga', bas: { usta: g(7) } },
  { masa: 'aga', sonraki: 'pasa', bas: { usta: g(8), aga: g(9) } },
  { masa: 'pasa', sonraki: null, bas: { aga: g(10) } },
];

it.each(ADIMLAR)('$masa maçı: ücret, pot, sayaç; kazanana $sonraki açılır', async ({ masa, sonraki, bas }) => {
  srv = await startServer({ port: 0, timing: { scale: 0.1, turnMs: 30, claimMs: 20, nextRoundMs: 20, roundHoldMs: 2 }, denemeMasa: { xp: onlineXpForLevel(20), tables: bas } });
  const base = `http://localhost:${srv.port}`;
  const hesap = async () => ((await (await fetch(`${base}/v1/account`, { method: 'POST' })).json()) as { token: string }).token;
  const masaOf = async (t: string) => ((await (await fetch(`${base}/v1/profile`, { headers: { authorization: `Bearer ${t}` } })).json()) as { masa: MasaView }).masa;
  const tokens = [await hesap(), await hesap(), await hesap(), await hesap()];
  const once = await masaOf(tokens[0]);
  const mm = await Promise.all(tokens.map(() => sock('/mm')));

  if (sonraki) {
    mm[0].send({ t: 'queue', name: 'P0', table: sonraki, acc: tokens[0] });
    expect(await mm[0].until((m) => m.t === 'matchFailed')).toEqual({ t: 'matchFailed', requeued: false, message: lockText(sonraki, once), reason: 'kilit', table: sonraki, masa: once });
  }

  mm.forEach((s, i) => s.send({ t: 'queue', name: `P${i}`, pref: 'short', table: masa, acc: tokens[i] }));
  const soru = await Promise.all(mm.map((s) => s.until((m) => m.t === 'match')));
  expect(soru.every((m) => (m!.seats as { bot?: boolean }[]).every((x) => !x.bot))).toBe(true);
  mm.forEach((s) => s.send({ t: 'accept' }));
  const ready = await Promise.all(mm.map((s) => s.until((m) => m.t === 'matchReady')));
  const play = await Promise.all(tokens.map(() => sock('/')));
  play.forEach((s, i) => {
    s.send({ t: 'join', code: ready[i]!.code, name: `P${i}`, ticket: ready[i]!.ticket });
    s.send({ t: 'tester', token: tokens[i] });
  });
  await Promise.all(play.map((s) => s.until((m) => m.t === 'economy' && m.kind !== 'fee', 60_000)));

  const fee = tableFee(masa);
  const para = play.map((s) => s.got.filter((m) => m.t === 'economy').map(({ kind, amount, table }) => ({ kind, amount, table })));
  const kazanan = para.map((p) => p[1]?.kind === 'pot');
  const pay = Math.floor((4 * fee) / kazanan.filter(Boolean).length);
  expect(kazanan).toContain(true);
  para.forEach((p, i) => expect(p).toEqual([{ kind: 'fee', amount: fee, table: masa }, kazanan[i] ? { kind: 'pot', amount: pay, table: masa } : { kind: 'lost', amount: fee, table: masa }]));

  await new Promise((r) => setTimeout(r, 100));
  const son = await Promise.all(tokens.map(masaOf));
  const eski = bas[masa] ?? g(0);
  for (const [i, v] of son.entries()) {
    expect(v.tables).toEqual({ ...once.tables, [masa]: { games: eski.games + 1, wins: eski.wins + (kazanan[i] ? 1 : 0) } });
    expect(v.xp).toBeGreaterThan(once.xp);
    expect(ustGalibiyet('usta', v) - ustGalibiyet('usta', once)).toBe(kazanan[i] ? 1 : 0); // alttaki masanın koşuluna da sayılır
    if (!sonraki) continue;
    expect(tableLock(sonraki, v).open).toBe(kazanan[i]);
    const kapi = await sock('/mm');
    kapi.send({ t: 'queue', name: `P${i}`, table: sonraki, acc: tokens[i] });
    expect(await kapi.until((m) => m.t === 'queued' || m.t === 'matchFailed')).toMatchObject(kazanan[i] ? { t: 'queued' } : { t: 'matchFailed', reason: 'kilit', table: sonraki, masa: v });
  }
});
