import { beforeEach, expect, it, vi } from 'vitest';

// Çevrimiçi bağlantının kurulması ve taşıdığı arkadaş bilgisi (sahte sunucu; ekran yok).
const h = vi.hoisted(() => ({ list: null as null | { ref: string }[], inc: [] as { ref: string; at: number; card: null }[] }));
vi.mock('../src/account', () => ({
  accountToken: () => 'jeton',
  publicCard: () => null,
  accountApi: async () => (h.list ? { status: 200, body: { code: 'K', friends: h.list.map((f) => ({ ...f, card: null, since: 0 })), incoming: h.inc, outgoing: [] } } : null),
}));

class Sock {
  static OPEN = 1;
  static all: Sock[] = [];
  readyState = 0;
  sent: { t: string }[] = [];
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (e: { data: string }) => void;
  constructor() {
    Sock.all.push(this);
  }
  send(m: string) {
    this.sent.push(JSON.parse(m));
  }
  close() {
    this.readyState = 3; // kapanış bilgisi sonra gelir
  }
  up(online: { ref: string; where: string }[]) {
    this.readyState = 1;
    this.onopen!();
    this.onmessage!({ data: JSON.stringify({ t: 'ready', online: online.map((o) => ({ ...o, card: null })) }) });
  }
}

let vis: () => void;
const doc = { visibilityState: 'visible', addEventListener: (_: string, f: () => void) => void (vis = f) };
async function start() {
  const F = await import('../src/net/friends');
  F.initFriends();
  await vi.advanceTimersByTimeAsync(1600);
  return F;
}

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.clearAllTimers(); // önceki testin yoklaması bu teste karışmasın
  Sock.all = [];
  h.list = [];
  h.inc = [];
  doc.visibilityState = 'visible';
  Object.assign(globalThis, { WebSocket: Sock, document: doc, location: { hostname: 'localhost', protocol: 'http:', search: '', host: 'localhost' } });
});

it('açılışta liste alınamazsa yeniden denenir ve bağlantı kurulur', async () => {
  h.list = null;
  await start();
  expect(Sock.all).toHaveLength(0);
  h.list = [];
  await vi.advanceTimersByTimeAsync(2100);
  expect(Sock.all).toHaveLength(1);
});

it('açılışta alınamayan liste pencere açılınca gelirse bağlantı da kurulur', async () => {
  h.list = null;
  const F = await start();
  h.list = [];
  await F.refreshFriends();
  expect(Sock.all).toHaveLength(1);
});

it('listede yeni arkadaş görülünce bağlantının bilgisi yenilenir; değişmeyen listede yenilenmez', async () => {
  const F = await start();
  Sock.all[0].up([]);
  await F.refreshFriends();
  expect(Sock.all[0].sent.filter((m) => m.t === 'refresh')).toHaveLength(0);
  h.list = [{ ref: 'r1' }];
  await F.refreshFriends();
  await F.refreshFriends();
  expect(Sock.all[0].sent.filter((m) => m.t === 'refresh')).toHaveLength(1);
});

it('arka plandan dönünce eski bağlantının geç kapanışı yeni bağlantının listesini silmez', async () => {
  h.list = [{ ref: 'r1' }];
  const F = await start();
  Sock.all[0].up([{ ref: 'r1', where: 'menu' }]);
  doc.visibilityState = 'hidden';
  vis();
  expect(F.friendRows()[0].state).toBe('off');
  doc.visibilityState = 'visible';
  vis();
  await vi.advanceTimersByTimeAsync(1);
  Sock.all[1].up([{ ref: 'r1', where: 'menu' }]);
  Sock.all[0].onclose!();
  expect(F.friendRows()[0].state).toBe('on');
  await vi.advanceTimersByTimeAsync(5000);
  expect(Sock.all).toHaveLength(2);
});

const PING = 50_000;
const inv = (exp: number) => ({ data: JSON.stringify({ t: 'invite', ref: 'r1', card: null, room: { code: 'ABCD', mode: 'solo', length: 'short', n: 1 }, exp }) });

it('ölü bağlantı (yoklamaya yanıt yok) bırakılıp yenisi kurulur; yanıt geliyorsa aynı bağlantı sürer', async () => {
  await start();
  const s = Sock.all[0];
  s.up([]);
  for (let i = 0; i < 3; i++) {
    await vi.advanceTimersByTimeAsync(PING);
    s.onmessage!({ data: '{"t":"pong"}' });
  }
  expect(Sock.all).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(PING + 13_000);
  expect(Sock.all).toHaveLength(2);
});

it('kapatılan çağrı yeniden bağlanınca gelirse gösterilmez; yeni çağrı gösterilir', async () => {
  h.list = [{ ref: 'r1' }];
  const F = await start();
  const s = Sock.all[0];
  s.up([]);
  const exp = Date.now() + 600_000;
  s.onmessage!(inv(exp));
  expect(F.liveInvites()).toHaveLength(1);
  F.dismissInvite('r1');
  s.onmessage!(inv(exp));
  expect(F.liveInvites()).toHaveLength(0);
  s.onmessage!(inv(exp + 1));
  expect(F.liveInvites()).toHaveLength(1);
});

const row = (ref: string) => ({ ref, at: 1, card: null });
const ask = (ref: string, quiet?: 1) => ({ data: JSON.stringify({ t: 'friendRequest', ...row(ref), ...(quiet ? { quiet } : {}) }) });

it('gelen istek anında listede ve kart kuyruğunda; kart kapanınca listede kalır', async () => {
  const F = await start();
  const s = Sock.all[0];
  s.up([]);
  let n = 0;
  F.onFriends(() => n++);
  h.inc = [row('q1')];
  s.onmessage!(ask('q1'));
  expect(n).toBe(1);
  expect(F.liveRequests()).toEqual([row('q1')]); // liste yanıtı beklenmeden
  expect(F.socialView()!.incoming).toEqual([row('q1')]);
  expect(F.friendsBadge()).toBe(1);
  await vi.advanceTimersByTimeAsync(1);
  F.dismissRequest('q1');
  s.onmessage!(ask('q1'));
  await vi.advanceTimersByTimeAsync(1);
  expect(F.liveRequests()).toEqual([]);
  expect(F.socialView()!.incoming).toHaveLength(1);
});

it('yanıtlanan ya da geri çekilen isteğin kartı kuyruktan çıkar', async () => {
  const F = await start();
  Sock.all[0].up([]);
  h.inc = [row('q1')];
  Sock.all[0].onmessage!(ask('q1'));
  h.inc = [];
  await F.respond('q1', true);
  expect(F.liveRequests()).toEqual([]);
});

it('sessiz istek yalnız listeye düşer', async () => {
  const F = await start();
  Sock.all[0].up([]);
  h.inc = [row('q1')];
  Sock.all[0].onmessage!(ask('q1', 1));
  await vi.advanceTimersByTimeAsync(1);
  expect(F.liveRequests()).toEqual([]);
  expect(F.socialView()!.incoming).toHaveLength(1);
});

it('bağlantı kopukken gelen istek dönünce kart olur; açılışta bekleyenler ve listeye bakarken görülenler olmaz', async () => {
  h.inc = [row('eski')];
  const F = await start();
  const s = Sock.all[0];
  s.up([]);
  h.inc = [row('eski'), row('bakarken')];
  await F.refreshFriends();
  expect(F.liveRequests()).toEqual([]);
  s.onclose!();
  h.inc = [...h.inc, row('koptu')];
  await vi.advanceTimersByTimeAsync(2100);
  Sock.all[1].up([]);
  await vi.advanceTimersByTimeAsync(1);
  expect(F.liveRequests().map((r) => r.ref)).toEqual(['koptu']);
});
