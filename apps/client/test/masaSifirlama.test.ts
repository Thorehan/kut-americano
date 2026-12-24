import { afterEach, beforeEach, expect, it, vi } from 'vitest';

/** Masa sahnesi aynı nesneyle yeniden kurulur: önceki maçtan kalması / kalmaması gerekenler (gerçek `init`). */
vi.mock('phaser', () => {
  // sahne kurulmaz; modüllerin yüklenirken dokunduğu Phaser adları için boş nesne
  const bos: unknown = new Proxy(class {}, { get: (t, k) => (k === 'prototype' ? t.prototype : k === Symbol.toPrimitive ? () => 0 : bos), apply: () => bos });
  return { default: bos };
});

type Masa = { init: (v: object) => void; botEmote: (koltuk: number, id: string) => void; mutedSeats: Set<number>; showEmote: (koltuk: number, id: string) => void };
let t: Masa;
let ifade: number[];
let oda: (kod: string) => void;
beforeEach(async () => {
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('window', { addEventListener: () => {} });
  const { connection } = await import('../src/net/connection');
  oda = (kod) => void vi.spyOn(connection, 'session', 'get').mockReturnValue({ code: kod } as never);
  oda('AAAA');
  const { TableScene } = await import('../src/scenes/TableScene');
  t = new TableScene() as unknown as Masa;
  ifade = [];
  t.showEmote = (koltuk) => void ifade.push(koltuk);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const selam = (n: number) => {
  ifade = [];
  for (let i = 0; i < n; i++) t.botEmote(1, 'hi');
  return ifade.length;
};
const yeniOyun = { mode: 'solo' };
const surenOyun = { mode: 'solo', resume: {} };
const onlineYeni = { mode: 'solo', online: {}, roundStartAt: 1 };
const onlineDonus = { mode: 'solo', online: {} };

it('ifade hakkı: bir oyunda koltuk başına iki; yeni oyunda yenilenir, süren oyuna dönünce yenilenmez', () => {
  t.init(yeniOyun);
  expect(selam(3)).toBe(2);
  t.init(surenOyun);
  expect(selam(1)).toBe(0);
  t.init(yeniOyun);
  expect(selam(3)).toBe(2);
});

it('susturma: aynı odada ikinci maçta sıfırlanır, aynı maça dönünce kalır, başka odada sıfırlanır', () => {
  t.init(onlineYeni);
  t.mutedSeats.add(2);
  t.init(onlineDonus);
  expect([...t.mutedSeats]).toEqual([2]);
  t.init(onlineYeni);
  expect([...t.mutedSeats]).toEqual([]);
  t.mutedSeats.add(3);
  oda('BBBB');
  t.init(onlineDonus);
  expect([...t.mutedSeats]).toEqual([]);
});

it('susturma: bot masasında yeni oyunda sıfırlanır, süren oyuna dönünce kalır', () => {
  t.init(yeniOyun);
  t.mutedSeats.add(1);
  t.init(surenOyun);
  expect([...t.mutedSeats]).toEqual([1]);
  t.init(yeniOyun);
  expect([...t.mutedSeats]).toEqual([]);
});
