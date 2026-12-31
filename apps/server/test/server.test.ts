import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { KAPANIS_TASINDI, SERVER_CAPS, buildCode } from '@kut/core';
import { Action, CONTRACTS, ClientMsg, Game, GameState, ServerMsg, decideBotAction } from '@kut/core';
import { RunningServer, startServer } from '../src/server';

let srv: RunningServer;

beforeEach(async () => {
  srv = await startServer({
    port: 0,
    timing: { scale: 0.02, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 2_000, roundHoldMs: 500 },
    roomTtlMs: 50,
  });
});
afterEach(async () => {
  await srv.close();
});

class TestClient {
  ws: WebSocket;
  msgs: ServerMsg[] = [];
  private waiters: { pred: (m: ServerMsg) => boolean; resolve: (m: ServerMsg) => void }[] = [];
  onMsg?: (m: ServerMsg) => void;

  constructor(port: number) {
    this.ws = new WebSocket(`ws://localhost:${port}`);
    this.ws.on('message', (d) => {
      const m = JSON.parse(String(d)) as ServerMsg;
      this.msgs.push(m);
      this.onMsg?.(m);
      this.waiters = this.waiters.filter((w) => {
        if (w.pred(m)) {
          w.resolve(m);
          return false;
        }
        return true;
      });
    });
  }
  open() {
    return new Promise<void>((r) => this.ws.once('open', () => r()));
  }
  send(m: ClientMsg) {
    this.ws.send(JSON.stringify(m));
  }
  // Bekleme sınırı yalnız BAŞARISIZLIKTA dolar; makine yüklüyken (başka test koşuları) 10 sn yetmiyordu.
  wait<T extends ServerMsg['t']>(t: T, pred: (m: Extract<ServerMsg, { t: T }>) => boolean = () => true, ms = 30_000) {
    const found = this.msgs.find((m) => m.t === t && pred(m as Extract<ServerMsg, { t: T }>));
    if (found) return Promise.resolve(found as Extract<ServerMsg, { t: T }>);
    return new Promise<Extract<ServerMsg, { t: T }>>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`beklenen mesaj gelmedi: ${t}`)), ms);
      this.waiters.push({
        pred: (m) => m.t === t && pred(m as Extract<ServerMsg, { t: T }>),
        resolve: (m) => {
          clearTimeout(timer);
          resolve(m as Extract<ServerMsg, { t: T }>);
        },
      });
    });
  }
  lastState(): GameState | null {
    for (let i = this.msgs.length - 1; i >= 0; i--) {
      const m = this.msgs[i];
      if (m.t === 'state') return m.view;
    }
    return null;
  }
  close() {
    this.ws.close();
  }
}

async function client() {
  const c = new TestClient(srv.port);
  await c.open();
  return c;
}

/** İki insan oyunculu oda kurar ve başlatır. rules: kurucunun seçtiği eller (yoksa tam oyun). */
async function twoPlayerRoom(rules?: number[]) {
  const a = await client();
  a.send({ t: 'create', name: 'Ali', mode: 'solo', ruleOrder: 'classic', ...(rules ? { rules } : {}) });
  const joined = await a.wait('joined');
  const b = await client();
  b.send({ t: 'join', code: joined.code.toLowerCase(), name: 'Banu' });
  await b.wait('joined');
  await a.wait('lobby', (m) => m.lobby.seats.filter((s) => s.human).length === 2);
  return { a, b, code: joined.code, tokenA: joined.token };
}

function hiddenOk(view: GameState) {
  const reveal = view.phase === 'roundOver' || view.phase === 'gameOver';
  if (!reveal) for (let s = 1; s < 4; s++) for (const t of view.players[s].hand) expect(t.id).toBeLessThan(0);
  for (const t of view.deck) expect(t.id).toBeLessThan(0);
  for (const t of view.players[0].hand) expect(t.id).toBeGreaterThanOrEqual(0);
  expect(view.seed).toBe(0);
}

describe('oda ve lobi', () => {
  it('oda kurulur, kodla katılınır, sadece kurucu başlatır', async () => {
    const { a, b } = await twoPlayerRoom();
    const lobbyB = await b.wait('lobby', (m) => m.lobby.seats.filter((s) => s.human).length === 2);
    expect(lobbyB.lobby.yourSeat).toBe(1);
    expect(lobbyB.lobby.hostSeat).toBe(0);
    b.send({ t: 'start' });
    await b.wait('error');
    a.send({ t: 'start' });
    const sa = await a.wait('state');
    const sb = await b.wait('state');
    // herkes kendini koltuk 0 görür
    expect(sa.view.players[0].name).toBe('Ali');
    expect(sb.view.players[0].name).toBe('Banu');
    expect(sb.view.players[3].name).toBe('Ali');
    expect(sa.view.players[2].isBot).toBe(true);
    hiddenOk(sa.view);
    hiddenOk(sb.view);
    a.close();
    b.close();
  });

  it('olmayan oda ve dolu oda reddedilir', async () => {
    const x = await client();
    x.send({ t: 'join', code: 'ZZZZ', name: 'X' });
    expect((await x.wait('error')).fatal).toBe(true);
    const host = await client();
    host.send({ t: 'create', name: 'H', mode: 'team', ruleOrder: 'random' });
    const { code } = await host.wait('joined');
    const others = await Promise.all([client(), client(), client()]);
    for (const o of others) {
      o.send({ t: 'join', code, name: 'O' });
      await o.wait('joined');
    }
    const fifth = await client();
    fifth.send({ t: 'join', code, name: 'F' });
    expect((await fifth.wait('error')).message).toMatch(/dolu/);
    [x, host, fifth, ...others].forEach((c) => c.close());
  });
});

describe('oyun', () => {
  // Kırılganlık: 15 elli tam oyun boş makinede bile ~2 dk işlemci istiyordu (sınır 3 dk); yük altında düşüyordu.
  // Ağ yolu için her kipten birer el yeter (normal · birleşik · Elden Bitme · Çift Eli); tam oyun çekirdek testlerinde.
  const HANDS = [0, 5, CONTRACTS.findIndex((c) => c.mode === 'eldenBitme'), CONTRACTS.findIndex((c) => c.mode === 'ciftEli')].sort((x, y) => x - y);
  it('iki insan + iki bot oyunu sonuna kadar oynar; hiçbir mesajda gizli el sızmaz', { timeout: 240_000 }, async () => {
    const { a, b } = await twoPlayerRoom(HANDS);
    // Her istemci sırası gelince kendi görünümünden bot mantığıyla oynar.
    for (const c of [a, b]) {
      c.onMsg = (m) => {
        if (m.t !== 'state') return;
        hiddenOk(m.view);
        const s = m.view;
        if (s.phase === 'roundOver' && !m.nextReady?.[0]) c.send({ t: 'act', action: { type: 'nextRound' } });
        const mine =
          (s.phase === 'claim' && s.claim!.queue[0] === 0) || ((s.phase === 'draw' || s.phase === 'action') && s.current === 0);
        if (mine) {
          const action: Action = decideBotAction(Game.fromState(s), 0);
          setTimeout(() => c.send({ t: 'act', action }), 1);
        }
      };
    }
    a.send({ t: 'start' });
    const end = await a.wait('state', (m) => m.view.phase === 'gameOver', 230_000);
    expect(end.view.history).toHaveLength(HANDS.length);
    expect(end.view.history.map((h) => h.contractName).sort()).toEqual(HANDS.map((i) => CONTRACTS[i].name).sort());
    // iki tarafın gördüğü toplam puanlar aynı (koltuk döndürülmüş olarak)
    const endB = await b.wait('state', (m) => m.view.phase === 'gameOver');
    expect(endB.view.players[3].score).toBe(end.view.players[0].score);
    a.close();
    b.close();
  });

  it('kopan oyuncu jetonla geri döner ve kaldığı yerden görür', async () => {
    // Hız katsayısı kopma payını da 300 ms'ye indiriyordu: dönüş gecikirse bot onun yerine oynuyordu (el açıp 11 taş).
    // Burada pay 60 sn: oyuncu geç dönse de eli ve sırası aynen durmalı.
    await srv.close();
    srv = await startServer({
      port: 0,
      timing: { scale: 0.02, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 2_000, roundHoldMs: 500, disconnectGraceMs: 3_000_000 },
      roomTtlMs: 50,
    });
    const { a, b, code, tokenA } = await twoPlayerRoom();
    a.send({ t: 'start' });
    const before = (await a.wait('state')).view;
    a.close();
    await b.wait('state', (m) => m.online[3] === false);
    const a2 = await client();
    a2.send({ t: 'rejoin', code, token: tokenA });
    const st = await a2.wait('state');
    expect(st.view.players[0].name).toBe('Ali');
    expect(st.view.players[0].hand).toHaveLength(15);
    expect(st.view.players[0].hand).toEqual(before.players[0].hand);
    expect(st.view.current).toBe(0);
    a2.close();
    b.close();
  });

  it('koltuk başka bağlantıya geçince eski bağlantı bunu kapanış nedeninden anlar', async () => {
    const { a, b, code, tokenA } = await twoPlayerRoom();
    const kapanis = new Promise<string>((r) => a.ws.once('close', (_k, neden) => r(String(neden))));
    const a2 = await client();
    a2.send({ t: 'rejoin', code, token: tokenA });
    expect(await kapanis).toBe(KAPANIS_TASINDI);
    // yeni bağlantı koltukta: eskinin kapanması onu düşürmez
    a2.send({ t: 'start' });
    expect((await b.wait('state')).online[3]).toBe(true);
    expect((await a2.wait('state')).view.players[0].name).toBe('Ali');
    expect(a2.ws.readyState).toBe(WebSocket.OPEN);
    a2.close();
    b.close();
  });

  it('süren oyun koltuk alınmadan sorulur', async () => {
    const { a, b, code, tokenA } = await twoPlayerRoom();
    const soran = await client();
    const sor = async (c: string, token: string) => {
      soran.msgs = [];
      soran.send({ t: 'oyunSor', code: c, token });
      return soran.wait('oyunDurumu');
    };
    expect(await sor(code, tokenA)).toEqual({ t: 'oyunDurumu', durum: 'lobi', bagli: true });
    a.send({ t: 'start' });
    await b.wait('state');
    expect(await sor(code, tokenA)).toEqual({ t: 'oyunDurumu', durum: 'suruyor', bagli: true, el: 1, toplam: 15, uzunluk: 'full', esli: false });
    expect(await sor(code, 'yanlis')).toEqual({ t: 'oyunDurumu', durum: 'yok' });
    expect(await sor('ZZZZ', tokenA)).toEqual({ t: 'oyunDurumu', durum: 'yok' });
    soran.close();
    expect(a.ws.readyState).toBe(WebSocket.OPEN);
    a.close();
    b.close();
  });

  it('geçersiz hamle hata döner, oyunu bozmaz', async () => {
    const { a, b } = await twoPlayerRoom();
    a.send({ t: 'start' });
    const st = await a.wait('state');
    // Ali başlar (koltuk 0, 15 taş, action). Sırası olmayan Banu atmaya çalışır:
    expect(st.view.current).toBe(0);
    b.send({ t: 'act', action: { type: 'discard', tileId: 1 } });
    expect((await b.wait('error')).message).toBeTruthy();
    a.close();
    b.close();
  });
});

describe('kopma süresi', () => {
  it('sırası gelen oyuncu koparsa bot hemen oynamaz; süre içinde dönerse sıra onda kalır', async () => {
    await srv.close();
    srv = await startServer({
      port: 0,
      // Kopma payı 1,5 sn idi: yük altında yeniden bağlanma bu süreyi aşınca bot oynuyor, test düşüyordu.
      // Sınanan şey "pay içinde dönen sırasını korur"; pay geniş tutulur, "bot hemen oynamaz" 500 ms beklemeyle ölçülür.
      timing: { scale: 1, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 60_000, roundHoldMs: 0, disconnectGraceMs: 30_000 },
      roomTtlMs: 50,
    });
    const { a, b, code, tokenA } = await twoPlayerRoom();
    a.send({ t: 'start' });
    const st = await a.wait('state');
    expect(st.view.current).toBe(0); // Ali başlar
    a.close();
    await new Promise((r) => setTimeout(r, 500));
    const a2 = await client();
    a2.send({ t: 'rejoin', code, token: tokenA });
    const back = await a2.wait('state');
    expect(back.view.current).toBe(0);
    expect(back.view.players[0].hand).toHaveLength(15); // bot oynamadı
    a2.close();
    b.close();
  });
});

describe('hesap API (HTTP)', () => {
  it('hesap açar, profili yazar ve okur, siler', async () => {
    const base = `http://localhost:${srv.port}`;
    const c = await fetch(`${base}/v1/account`, { method: 'POST' });
    expect(c.status).toBe(201);
    const { token } = (await c.json()) as { token: string };
    const auth = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
    const put = await fetch(`${base}/v1/profile`, { method: 'PUT', headers: auth, body: JSON.stringify({ profile: { name: 'Ayşe' }, baseRev: 0 }) });
    expect(put.status).toBe(200);
    const get = await fetch(`${base}/v1/profile`, { headers: auth });
    expect(await get.json()).toMatchObject({ profile: { name: 'Ayşe' }, rev: 1 });
    const pre = await fetch(`${base}/v1/profile`, { method: 'OPTIONS', headers: { origin: 'http://localhost:5173' } });
    expect(pre.status).toBe(204);
    expect((await fetch(`${base}/v1/account`, { method: 'DELETE', headers: auth })).status).toBe(200);
    expect((await fetch(`${base}/v1/profile`, { headers: auth })).status).toBe(401);
  });
});

describe('maç bulma (WebSocket /mm)', () => {
  it('iki oyuncu sıraya girer, bot doldurmayla eşleşir, biletle odaya girip kısa oyuna başlar', async () => {
    await srv.close();
    srv = await startServer({
      port: 0,
      // scale 1: maça giriş payı (20 sn) kısalmasın; 0.02 ile 400 ms'de gelmeyen oyuncunun yerine bot oturuyordu
      timing: { scale: 1, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 2_000, roundHoldMs: 500 },
      roomTtlMs: 50,
      // kabul süresi 5 sn idi: yük altında iki istemcinin kabulü yetişmeyebiliyordu
      matchTiming: { acceptMs: 30_000, botFillMs: 50, minHumans: 2, tickMs: 20 },
    });
    const mm = async (name: string) => {
      const ws = new WebSocket(`ws://localhost:${srv.port}/mm`);
      const msgs: { t: string; [k: string]: unknown }[] = [];
      ws.on('message', (d) => msgs.push(JSON.parse(String(d))));
      await new Promise<void>((r) => ws.once('open', () => r()));
      ws.send(JSON.stringify({ t: 'queue', name }));
      const until = async (t: string) => {
        for (let i = 0; i < 1500; i++) {
          const m = msgs.find((x) => x.t === t);
          if (m) return m;
          await new Promise((r) => setTimeout(r, 20));
        }
        throw new Error('gelmedi: ' + t);
      };
      return { ws, msgs, until };
    };
    const a = await mm('Ali');
    const b = await mm('Banu');
    const ma = await a.until('match');
    expect((ma.seats as unknown[]).length).toBe(4);
    a.ws.send(JSON.stringify({ t: 'accept' }));
    b.ws.send(JSON.stringify({ t: 'accept' }));
    const ra = (await a.until('matchReady')) as unknown as { code: string; ticket: string };
    const rb = (await b.until('matchReady')) as unknown as { code: string; ticket: string };
    expect(ra.code).toBe(rb.code);
    const ca = await client();
    const cb = await client();
    ca.send({ t: 'join', code: ra.code, name: 'Ali', ticket: ra.ticket });
    cb.send({ t: 'join', code: rb.code, name: 'Banu', ticket: rb.ticket });
    await ca.wait('state');
    const st = ca.lastState()!;
    expect(st.lastRound - st.firstRound + 1).toBe(5);
    expect(st.players.filter((p) => p.isBot)).toHaveLength(2);
    a.ws.close();
    b.ws.close();
    ca.close();
    cb.close();
    // maç odası silinmişse biletle gelen kodu yanlış yazmış gibi uyarılmaz
    for (const [ticket, yazi] of [['eski-bilet', 'Maça yetişemedin, yeniden ara.'], [undefined, 'Böyle bir oda yok. Kodu kontrol et.']]) {
      const c = await client();
      c.send({ t: 'join', code: 'ZZZZ', name: 'Geç', ticket });
      expect(await c.wait('error')).toMatchObject({ message: yazi, fatal: true });
      c.close();
    }
  });
});

describe('arkadaşlar ve çevrimiçi durum (§54 K8)', () => {
  it('HTTP ile istek/kabul, /presence ile durum ve çağrı', async () => {
    const base = `http://localhost:${srv.port}`;
    const make = async (name: string) => {
      const c = (await (await fetch(`${base}/v1/account`, { method: 'POST' })).json()) as { token: string };
      const auth = { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' };
      await fetch(`${base}/v1/profile`, { method: 'PUT', headers: auth, body: JSON.stringify({ profile: { name }, baseRev: 0, card: { name, level: 2, badges: 0, games: 3, wins: 1 } }) });
      return { token: c.token, auth };
    };
    const a = await make('Ayşe');
    const b = await make('Can');
    const list = async (u: { auth: Record<string, string> }) => (await (await fetch(`${base}/v1/friends`, { headers: u.auth })).json()) as { code: string; friends: { ref: string }[]; incoming: { ref: string }[] };
    const bCode = (await list(b)).code;
    const req = await fetch(`${base}/v1/friends/request`, { method: 'POST', headers: a.auth, body: JSON.stringify({ code: bCode }) });
    expect(req.status).toBe(200);
    const inc = (await list(b)).incoming[0];
    expect((await fetch(`${base}/v1/friends/respond`, { method: 'POST', headers: b.auth, body: JSON.stringify({ ref: inc.ref, accept: true }) })).status).toBe(200);
    const ref = (await list(a)).friends[0].ref;
    expect(ref).toBe(inc.ref);
    expect((await fetch(`${base}/v1/friends`)).status).toBe(401);

    const sock = (token: string, where: string) =>
      new Promise<{ ws: WebSocket; got: Record<string, unknown>[] }>((resolve) => {
        const ws = new WebSocket(`ws://localhost:${srv.port}/presence`);
        const got: Record<string, unknown>[] = [];
        ws.on('message', (d) => {
          const m = JSON.parse(String(d));
          got.push(m);
          if (m.t === 'ready') resolve({ ws, got });
        });
        ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', token, where })));
      });
    const until = async (got: Record<string, unknown>[], pred: (m: Record<string, unknown>) => boolean) => {
      for (let i = 0; i < 100 && !got.some(pred); i++) await new Promise((r) => setTimeout(r, 20));
      return got.find(pred);
    };
    const pa = await sock(a.token, 'room');
    const pb = await sock(b.token, 'menu');
    expect(pb.got[0]).toMatchObject({ t: 'ready', online: [{ ref, where: 'room' }] });
    expect(await until(pa.got, (m) => m.t === 'status' && m.where === 'menu')).toBeTruthy();
    pa.ws.send(JSON.stringify({ t: 'invite', ref, room: { code: 'ABCD', mode: 'solo', length: 'short', n: 1 } }));
    const inv = await until(pb.got, (m) => m.t === 'invite');
    expect(inv).toMatchObject({ ref, room: { code: 'ABCD' }, card: { name: 'Ayşe' } });
    pa.ws.send('{"t":"ping"}');
    expect(await until(pa.got, (m) => m.t === 'pong')).toBeTruthy();
    // arkadaşlık isteği bağlı alıcıya anında düşer; bildirilen istek kabul edilebilir
    const c = await make('Ece');
    expect((await fetch(`${base}/v1/friends/request`, { method: 'POST', headers: c.auth, body: JSON.stringify({ code: bCode }) })).status).toBe(200);
    const asked = await until(pb.got, (m) => m.t === 'friendRequest');
    expect(asked).toMatchObject({ card: { name: 'Ece' }, ref: (await list(b)).incoming[0].ref });
    expect(pa.got.some((m) => m.t === 'friendRequest')).toBe(false);
    expect((await fetch(`${base}/v1/friends/respond`, { method: 'POST', headers: b.auth, body: JSON.stringify({ ref: asked!.ref, accept: true }) })).status).toBe(200);
    pb.ws.close();
    expect(await until(pa.got, (m) => m.t === 'status' && m.where === null)).toBeTruthy();
    pa.ws.close();
    // hesap silinince arkadaşın listesinden düşer
    expect((await fetch(`${base}/v1/account`, { method: 'DELETE', headers: b.auth })).status).toBe(200);
    expect((await list(a)).friends).toEqual([]);
  });
});

describe('sahibe özel test oyuncusu listesi (K10)', () => {
  it('test kodu → dizin; liste yalnız sahibe; ad değişimi; hesap silinince düşer', async () => {
    // uydurma değer: gerçek kod depoda yok
    const owners: string[] = [];
    const s2 = await startServer({ port: 0, ownerIds: owners, test: { code: 'K10-UYDURMA-DENEME-KODU' } });
    try {
      const base = `http://localhost:${s2.port}`;
      const make = async (name: string) => {
        const c = (await (await fetch(`${base}/v1/account`, { method: 'POST' })).json()) as { id: string; token: string };
        const auth = { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' };
        let rev = 0;
        const put = async (n: string) => {
          const r = (await (await fetch(`${base}/v1/profile`, { method: 'PUT', headers: auth, body: JSON.stringify({ profile: { name: n }, baseRev: rev, card: { name: n, level: 2, badges: 0, games: 4, wins: 1 } }) })).json()) as { rev: number };
          rev = r.rev;
        };
        await put(name);
        return { ...c, auth };
      };
      const owner = await make('Sahip');
      const ayse = await make('Ayşe');
      const can = await make('Can');
      owners.push(owner.id);
      const list = async (u: { auth: Record<string, string> }, seen = false) => fetch(`${base}/v1/owner/testers${seen ? '?seen=1' : ''}`, { headers: u.auth });

      expect((await list(ayse)).status).toBe(403);
      expect((await fetch(`${base}/v1/owner/testers`)).status).toBe(401);
      const empty = (await (await list(owner)).json()) as { testers: unknown[]; newSince: number };
      expect(empty).toMatchObject({ testers: [], newSince: 0 });

      // Ayşe test kodunu girer: hemen dizinde
      const red = await fetch(`${base}/v1/redeem`, { method: 'POST', headers: ayse.auth, body: JSON.stringify({ code: 'K10-UYDURMA-DENEME-KODU' }) });
      expect(red.status).toBe(200);
      type Rows = { testers: { name: string; prevName?: string; short: string; games: number; legacy?: boolean }[]; newSince: number };
      let rows = (await (await list(owner, true)).json()) as Rows;
      expect(rows.testers).toHaveLength(1);
      expect(rows.testers[0]).toMatchObject({ name: 'Ayşe', games: 4, short: `K-${ayse.id.slice(1, 5).toUpperCase()}` });
      expect(rows.testers[0].legacy).toBeUndefined();
      expect(JSON.stringify(rows)).not.toContain(ayse.id);
      // test oyuncusu olmayan Can listede yok; Ayşe adını değiştirir → eski adı görünür
      // §61: ad, ad uç noktasıyla değişir (profil yazımı kayıtlı adı değiştirmez)
      expect((await fetch(`${base}/v1/name`, { method: 'POST', headers: ayse.auth, body: JSON.stringify({ name: 'Ayşe Kaya' }) })).status).toBe(200);
      rows = (await (await list(owner)).json()) as Rows;
      expect(rows.testers.map((t) => t.name)).toEqual(['Ayşe Kaya']);
      expect(rows.testers[0].prevName).toBe('Ayşe');
      expect(rows.newSince).toBeGreaterThan(0);
      // test oyuncusu hesabını silerse listeden düşer
      expect((await fetch(`${base}/v1/account`, { method: 'DELETE', headers: ayse.auth })).status).toBe(200);
      rows = (await (await list(owner)).json()) as Rows;
      expect(rows.testers).toEqual([]);
      void can;
    } finally {
      await s2.close();
    }
  });
});

describe('§65 test oyuncusunu elle kaldırma', () => {
  it('yapımcı kaldırır: yetki düşer, kod reddedilir, Kaldırılanlar → Geri ver; tam kimlik ve anahtar sızmaz', async () => {
    const { TESTER_REVOKED_TEXT } = await import('@kut/core');
    const owners: string[] = [];
    const s2 = await startServer({ port: 0, ownerIds: owners, test: { code: 'K65-UYDURMA-DENEME-KODU' } });
    const seen: string[] = [];
    try {
      const base = `http://localhost:${s2.port}`;
      const call = async (method: string, path: string, u?: { auth: Record<string, string> }, body?: unknown) => {
        const r = await fetch(`${base}${path}`, { method, headers: u?.auth, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
        const text = await r.text();
        seen.push(text);
        return { status: r.status, body: JSON.parse(text) as Record<string, unknown> };
      };
      const make = async (name: string) => {
        const c = (await (await fetch(`${base}/v1/account`, { method: 'POST' })).json()) as { id: string; token: string };
        const auth = { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' };
        await fetch(`${base}/v1/profile`, { method: 'PUT', headers: auth, body: JSON.stringify({ profile: { name, kp: 100_000 }, baseRev: 0, card: { name, level: 2, badges: 0, games: 4, wins: 1 } }) });
        return { ...c, auth };
      };
      const owner = await make('Sahip');
      const ayse = await make('Ayşe');
      const can = await make('Can');
      owners.push(owner.id);
      for (const u of [ayse, can]) expect((await call('POST', '/v1/redeem', u, { code: 'K65-UYDURMA-DENEME-KODU' })).status).toBe(200);
      type Row = { name: string; short: string; ref?: string; at?: number };
      const list = async () => (await call('GET', '/v1/owner/testers', owner)).body as { testers: Row[]; removed?: Row[] };
      let l = await list();
      expect(l.testers.map((t) => t.name).sort()).toEqual(['Ayşe', 'Can']);
      expect(l.removed).toEqual([]);
      const ref = l.testers.find((t) => t.name === 'Ayşe')!.ref!;
      expect(ref).toMatch(/^[0-9a-f]{16}$/);

      // yetki yalnız sunucuda: giriş yok 401, test oyuncusu / sıradan hesap 403
      expect((await call('POST', '/v1/owner/testers/remove', undefined, { ref })).status).toBe(401);
      expect((await call('POST', '/v1/owner/testers/remove', can, { ref })).status).toBe(403);
      expect((await call('POST', '/v1/owner/testers/remove', owner, { ref: 'K-XXXX' })).status).toBe(400);
      expect((await call('GET', '/v1/profile', ayse)).body.tester).toBe(true);

      // kaldır
      expect(await call('POST', '/v1/owner/testers/remove', owner, { ref })).toEqual({ status: 200, body: { ok: true, name: 'Ayşe' } });
      l = await list();
      expect(l.testers.map((t) => t.name)).toEqual(['Can']);
      expect(l.removed).toMatchObject([{ name: 'Ayşe', short: `K-${ayse.id.slice(1, 5).toUpperCase()}`, ref }]);
      // kaldırılanın cihazı: GET tester:false (R2 istemcisi rozeti sessizce kaldırır); profil (KP) duruyor
      const prof = (await call('GET', '/v1/profile', ayse)).body;
      expect(prof.tester).toBe(false);
      expect(prof.profile).toMatchObject({ name: 'Ayşe', kp: 100_000 });
      // kod yeniden: açık ret
      expect(await call('POST', '/v1/redeem', ayse, { code: 'K65-UYDURMA-DENEME-KODU' })).toEqual({ status: 403, body: { error: TESTER_REVOKED_TEXT } });
      // profil yazımı dizine geri sokmaz
      await call('PUT', '/v1/profile', ayse, { profile: { name: 'Ayşe', kp: 100_000 }, baseRev: 1, card: { name: 'Ayşe', level: 2, badges: 0, games: 5, wins: 1 } });
      expect((await list()).testers.map((t) => t.name)).toEqual(['Can']);

      // geri ver
      expect((await call('POST', '/v1/owner/testers/restore', can, { ref })).status).toBe(403);
      expect(await call('POST', '/v1/owner/testers/restore', owner, { ref })).toEqual({ status: 200, body: { ok: true, name: 'Ayşe' } });
      l = await list();
      expect(l.testers.map((t) => t.name).sort()).toEqual(['Ayşe', 'Can']);
      expect(l.removed).toEqual([]);
      expect((await call('GET', '/v1/profile', ayse)).body.tester).toBe(true);
      expect((await call('POST', '/v1/redeem', ayse, { code: 'K65-UYDURMA-DENEME-KODU' })).body).toMatchObject({ already: true });

      // sızma denetimi: hiçbir yanıtta başka hesabın tam kimliği ya da gizli anahtarı yok
      const own = seen.filter((t) => t.includes('testers') || t.includes('"ok":true') || t.includes('removed'));
      expect(own.length).toBeGreaterThan(0);
      for (const t of own) for (const u of [ayse, can]) {
        expect(t).not.toContain(u.id);
        expect(t).not.toContain(u.token.split('.')[1]);
      }
    } finally {
      await s2.close();
    }
  });
});

describe('§64 kuru sayım', () => {
  it('süzgece takılan eski kayıtlı ad yalnız yapımcının listesine düşer; ad değişmez, oyuncuya bir şey gitmez', async () => {
    const owners: string[] = [];
    const s2 = await startServer({ port: 0, ownerIds: owners });
    try {
      const base = `http://localhost:${s2.port}`;
      const make = async () => {
        const c = (await (await fetch(`${base}/v1/account`, { method: 'POST' })).json()) as { id: string; token: string };
        const auth = { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' };
        await fetch(`${base}/v1/profile`, { method: 'PUT', headers: auth, body: JSON.stringify({ profile: { name: 'x' }, baseRev: 0, card: { name: 'x', level: 2, badges: 0, games: 3, wins: 1 } }) });
        return { ...c, auth };
      };
      const old = await make();
      const owner = await make();
      // "eski" ad: o gün yapımcı olan hesap "Thorehan"ı aldı; sonra yapımcı listesinden çıktı
      owners.push(old.id);
      expect((await fetch(`${base}/v1/name`, { method: 'POST', headers: old.auth, body: JSON.stringify({ name: 'Thorehan' }) })).status).toBe(200);
      owners.splice(0, owners.length, owner.id);
      const prof = (await (await fetch(`${base}/v1/profile`, { headers: old.auth })).json()) as Record<string, unknown>;
      expect(prof.name).toBe('Thorehan');
      expect(prof.nameLost).toBeUndefined();
      expect(JSON.stringify(prof)).not.toMatch(/audit/i);
      const list = async (u: { auth: Record<string, string> }) => fetch(`${base}/v1/owner/testers`, { headers: u.auth });
      expect((await list(old)).status).toBe(403);
      const body = (await (await list(owner)).json()) as { nameAudit?: { short: string; name: string; reason: string }[] };
      expect(body.nameAudit).toEqual([expect.objectContaining({ name: 'Thorehan', reason: 'reserved', short: `K-${old.id.slice(1, 5).toUpperCase()}` })]);
      expect(JSON.stringify(body)).not.toContain(old.id);
      // yapımcının kendi temiz adı listede yok; hesap silinince liste boşalır
      expect((await fetch(`${base}/v1/account`, { method: 'DELETE', headers: old.auth })).status).toBe(200);
      expect(((await (await list(owner)).json()) as { nameAudit?: unknown[] }).nameAudit).toEqual([]);
    } finally {
      await s2.close();
    }
  });
});

describe('§64 yapımcı işareti (R1)', () => {
  it('odada ad ve yapımcı işaretini sunucu yazar; istemci taklit edemez; profil ve arkadaş listesinde işaret', async () => {
    const owners: string[] = [];
    const s2 = await startServer({ port: 0, ownerIds: owners });
    try {
      const base = `http://localhost:${s2.port}`;
      const make = async () => {
        const c = (await (await fetch(`${base}/v1/account`, { method: 'POST' })).json()) as { id: string; token: string };
        const auth = { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' };
        await fetch(`${base}/v1/profile`, { method: 'PUT', headers: auth, body: JSON.stringify({ profile: { name: 'x' }, baseRev: 0, card: { name: 'x', level: 2, badges: 0, games: 3, wins: 1 } }) });
        return { ...c, auth };
      };
      const owner = await make();
      const other = await make();
      owners.push(owner.id);
      expect((await fetch(`${base}/v1/name`, { method: 'POST', headers: owner.auth, body: JSON.stringify({ name: 'Yapımcı Deneme' }) })).status).toBe(200);
      expect((await fetch(`${base}/v1/name`, { method: 'POST', headers: other.auth, body: JSON.stringify({ name: 'Kerem Usta' }) })).status).toBe(200);

      // kendi profil yanıtı: yalnız sahipte owner
      const prof = async (u: { auth: Record<string, string> }) => (await (await fetch(`${base}/v1/profile`, { headers: u.auth })).json()) as { owner?: boolean };
      expect((await prof(owner)).owner).toBe(true);
      expect((await prof(other)).owner).toBeUndefined();
      // §64 R2: test oyuncusu cevabı her zaman (kodu kullanmamış hesapta false)
      expect((await prof(other) as { tester?: boolean }).tester).toBe(false);

      const conn = async () => {
        const c = new TestClient(s2.port);
        await c.open();
        return c;
      };
      // değiştirilmiş istemci: ayrılmış ad + karta sahte alanlar
      const a = await conn();
      a.send({ t: 'create', name: 'admin', mode: 'solo', ruleOrder: 'classic', card: { level: 5, badges: 0, games: 1, wins: 0, owner: true } as never });
      const joined = await a.wait('joined');
      const b = await conn();
      b.send({ t: 'join', code: joined.code, name: 'Taklitçi' });
      let lob = await b.wait('lobby', (m) => m.lobby.seats.filter((x) => x.human).length === 2);
      expect(lob.lobby.seats[0].name).toBe('Oyuncu 1');
      expect(lob.lobby.seats.some((x) => x.owner)).toBe(false);

      // uydurma anahtar: yapımcının kimliğiyle bile işaret yok
      a.send({ t: 'tester', token: `${owner.id}.${'x'.repeat(30)}` });
      // başkasının gerçek anahtarı: kayıtlı adı gelir, işaret yok
      b.send({ t: 'tester', token: other.token });
      lob = await a.wait('lobby', (m) => m.lobby.seats[1]?.name === 'Kerem Usta');
      expect(lob.lobby.seats.some((x) => x.owner)).toBe(false);
      // yapımcının gerçek anahtarı: kayıtlı ad + işaret
      a.send({ t: 'tester', token: owner.token });
      lob = await b.wait('lobby', (m) => m.lobby.seats[0]?.owner === true);
      expect(lob.lobby.seats[0].name).toBe('Yapımcı Deneme');
      expect(lob.lobby.seats[1].owner).toBeUndefined();

      // oyun başlayınca masadaki oyuncuda da işaret
      a.send({ t: 'start' });
      const st = await b.wait('state');
      const players = st.view.players;
      expect(players.filter((p) => p.owner).map((p) => p.name)).toEqual(['Yapımcı Deneme']);
      // hesap anahtarları hiçbir yayında ya da hata mesajında geri gelmez (gönderene de, diğerine de)
      const seen = JSON.stringify([...a.msgs, ...b.msgs]);
      for (const t of [owner.token, other.token]) expect(seen).not.toContain(t.split('.')[1]);
      a.close();
      b.close();

      // arkadaş listesi: işareti sunucu kimlikten koyar
      const list = async (u: { auth: Record<string, string> }) => (await (await fetch(`${base}/v1/friends`, { headers: u.auth })).json()) as { code: string; friends: { ref: string; owner?: boolean }[]; incoming: { ref: string; owner?: boolean }[] };
      const oCode = (await list(owner)).code;
      expect((await fetch(`${base}/v1/friends/request`, { method: 'POST', headers: other.auth, body: JSON.stringify({ code: oCode }) })).status).toBe(200);
      const inc = (await list(owner)).incoming[0];
      expect(inc.owner).toBeUndefined();
      expect((await fetch(`${base}/v1/friends/respond`, { method: 'POST', headers: owner.auth, body: JSON.stringify({ ref: inc.ref, accept: true }) })).status).toBe(200);
      expect((await list(other)).friends[0].owner).toBe(true);
      expect((await list(owner)).friends[0].owner).toBeUndefined();
    } finally {
      await s2.close();
    }
  });
});

describe('§61 Faz B davet ödülü', () => {
  it('bağlantıyla gelen yeni hesap arkadaş olur; oda oyun sonunda sunucu sayacı artar (bir kez)', { timeout: 180_000 }, async () => {
    const base = `http://localhost:${srv.port}`;
    const make = async (name: string) => {
      const c = (await (await fetch(`${base}/v1/account`, { method: 'POST' })).json()) as { token: string };
      const auth = { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' };
      await fetch(`${base}/v1/profile`, { method: 'PUT', headers: auth, body: JSON.stringify({ profile: { name }, baseRev: 0, card: { name, level: 2, badges: 0, games: 0, wins: 0 } }) });
      return { token: c.token, auth };
    };
    type Ref = { by?: { name: string; games: number; done?: string }; waiting: number; month: number; left: number; eligible: boolean };
    const list = async (u: { auth: Record<string, string> }) => (await (await fetch(`${base}/v1/friends`, { headers: u.auth })).json()) as { code: string; friends: { card: { name: string } }[]; referral: Ref };
    const ali = await make('Ali');
    const banu = await make('Banu');
    const code = (await list(ali)).code;
    const post = (u: { auth: Record<string, string> }, path: string, body: unknown) => fetch(`${base}${path}`, { method: 'POST', headers: u.auth, body: JSON.stringify(body) });
    expect((await post(banu, '/v1/referral/claim', { code: 'ZZZZZZZZ' })).status).toBe(404);
    const r = await post(banu, '/v1/referral/claim', { code });
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ state: 'joined', name: 'Ali', friends: true, need: 3 });
    expect((await post(banu, '/v1/referral/claim', { code })).status).toBe(409);
    expect((await fetch(`${base}/v1/referral/claim`, { method: 'POST', body: '{}' })).status).toBe(401);
    expect((await list(banu)).friends.map((f) => f.card.name)).toEqual(['Ali']);
    expect((await list(ali)).referral).toMatchObject({ waiting: 1, month: 0, eligible: false });
    expect((await list(banu)).referral.by).toEqual({ name: 'Ali', games: 0 });

    // iki insan + iki bot: hesap anahtarlarını odaya bildirir (lobideki gibi), oyunu sonuna kadar oynar.
    // Kırılganlık (makine yüklüyken ilk koşuda düşüyordu): 15 elli tam oyun süre sınırına yaklaşıyordu ve oyun sonu
    // sayacına yalnız ~1 sn tanınıyordu. Oda 2 elli (kural listesiyle) kurulur, sayaç 10 sn'ye kadar beklenir.
    const a = await client();
    a.send({ t: 'create', name: 'Ali', mode: 'solo', ruleOrder: 'classic', rules: [0, 1] });
    const joined = await a.wait('joined');
    const b = await client();
    b.send({ t: 'join', code: joined.code.toLowerCase(), name: 'Banu' });
    await b.wait('joined');
    await a.wait('lobby', (m) => m.lobby.seats.filter((s) => s.human).length === 2);
    a.send({ t: 'tester', token: ali.token });
    b.send({ t: 'tester', token: banu.token });
    for (const c of [a, b]) {
      c.onMsg = (m) => {
        if (m.t !== 'state') return;
        const s = m.view;
        if (s.phase === 'roundOver' && !m.nextReady?.[0]) c.send({ t: 'act', action: { type: 'nextRound' } });
        const mine = (s.phase === 'claim' && s.claim!.queue[0] === 0) || ((s.phase === 'draw' || s.phase === 'action') && s.current === 0);
        if (mine) setTimeout(() => c.send({ t: 'act', action: decideBotAction(Game.fromState(s), 0) }), 1);
      };
    }
    await new Promise((res) => setTimeout(res, 300)); // hesap doğrulaması (accountFacts) oyun sonundan önce yeter; oyun sürerken de işler
    a.send({ t: 'start' });
    const end = await a.wait('state', (m) => m.view.phase === 'gameOver', 170_000);
    expect(end.view.history).toHaveLength(2);
    for (const t0 = Date.now(); Date.now() - t0 < 10_000 && (await list(banu)).referral.by?.games !== 1; ) await new Promise((res) => setTimeout(res, 50));
    expect((await list(banu)).referral.by).toEqual({ name: 'Ali', games: 1 });
    // hesap kimlikleri hiçbir oda mesajında yok
    const ids = [ali.token, banu.token].map((t) => t.split('.')[0]);
    const out = JSON.stringify([a.msgs, b.msgs]);
    for (const id of ids) expect(out).not.toContain(id);
    // bekleyen ödül yok (3 oyun olmadı); onay ucu boş listeyle de çalışır
    const prof = (await (await fetch(`${base}/v1/profile`, { headers: banu.auth })).json()) as { grants?: unknown };
    expect(prof.grants).toBeUndefined();
    expect((await post(banu, '/v1/referral/ack', { ids: [] })).status).toBe(200);
    a.close();
    b.close();
  });
});

describe('N40 yapımcı hesap silme (/v1/owner/account/remove)', () => {
  it('yalnız yapımcı; ad tam eşleşir; önizleme siler değil; onay adı ister; yapımcı silinemez; ad boşa çıkar; kayıt tutulur', async () => {
    const owners: string[] = [];
    const s2 = await startServer({ port: 0, ownerIds: owners });
    const seen: string[] = [];
    try {
      const base = `http://localhost:${s2.port}`;
      const call = async (method: string, path: string, u?: { auth: Record<string, string> }, body?: unknown) => {
        const r = await fetch(`${base}${path}`, { method, headers: u?.auth, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
        const text = await r.text();
        seen.push(text);
        return { status: r.status, body: JSON.parse(text) as Record<string, unknown> };
      };
      const make = async (name: string) => {
        const c = (await (await fetch(`${base}/v1/account`, { method: 'POST' })).json()) as { id: string; token: string };
        const auth = { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' };
        const put = await fetch(`${base}/v1/profile`, { method: 'PUT', headers: auth, body: JSON.stringify({ profile: { name, kp: 500 }, baseRev: 0, card: { name, level: 2, badges: 0, games: 7, wins: 1 } }) });
        expect(put.status).toBe(200);
        return { ...c, auth };
      };
      const P = '/v1/owner/account/remove';
      const owner = await make('Sahip Hesap');
      const eski = await make('Eski Hesap');
      const can = await make('Can Deneme');
      owners.push(owner.id);
      expect((await call('GET', '/v1/profile', eski)).body.name).toBe('Eski Hesap');
      // arkadaşlık: silinince karşı listeden düşmeli
      const code = ((await call('POST', '/v1/friends/code', can, {})).body as { code?: string }).code;
      if (code) await call('POST', '/v1/friends/request', eski, { code });

      // yetki: oturumsuz 401, sıradan hesap 403 (kendi adını bile silemez)
      expect((await call('POST', P, undefined, { name: 'Eski Hesap', confirm: 'Eski Hesap' })).status).toBe(401);
      expect((await call('POST', P, can, { name: 'Eski Hesap', confirm: 'Eski Hesap' })).status).toBe(403);
      expect((await call('POST', P, can, { name: 'Can Deneme', confirm: 'Can Deneme' })).status).toBe(403);
      expect((await call('GET', P, owner)).status).toBe(404);

      // geçersiz istekler
      expect((await call('POST', P, owner, {})).status).toBe(400);
      expect((await call('POST', P, owner, { name: 'Eski Hesap', confirm: 5 })).status).toBe(400);
      expect((await call('POST', P, owner, { name: 'Olmayan Biri', confirm: 'Olmayan Biri' })).status).toBe(404);
      // ad tam eşleşmeli: büyük/küçük harf farkı silmez, kayıtlı yazılışı söyler
      const yakin = await call('POST', P, owner, { name: 'eski hesap', confirm: 'eski hesap' });
      expect(yakin.status).toBe(404);
      expect(yakin.body.display).toBe('Eski Hesap');
      // yapımcı kendi hesabını silemez
      expect((await call('POST', P, owner, { name: 'Sahip Hesap', confirm: 'Sahip Hesap' })).status).toBe(403);

      // silmeden önce ad dolu
      expect((await call('GET', `/v1/name/check?name=${encodeURIComponent('Eski Hesap')}`, can)).body).toMatchObject({ ok: false, reason: 'taken' });
      // önizleme: hiçbir şey silinmez
      const pre = await call('POST', P, owner, { name: 'Eski Hesap' });
      expect(pre.status).toBe(200);
      expect(pre.body.preview).toMatchObject({ name: 'Eski Hesap', short: `K-${eski.id.slice(1, 5).toUpperCase()}`, games: 7, tester: false });
      expect((await call('GET', '/v1/profile', eski)).status).toBe(200);
      // onay adı aynen tekrar etmeli
      expect((await call('POST', P, owner, { name: 'Eski Hesap', confirm: 'Eski' })).status).toBe(400);
      expect((await call('POST', P, owner, { name: 'Eski Hesap', confirm: 'eski hesap' })).status).toBe(400);
      expect((await call('GET', '/v1/profile', eski)).status).toBe(200);

      // sil
      const del = await call('POST', P, owner, { name: 'Eski Hesap', confirm: 'Eski Hesap' });
      expect(del.status).toBe(200);
      expect(del.body).toMatchObject({ ok: true, removed: { name: 'Eski Hesap' } });
      expect((await call('GET', '/v1/profile', eski)).status).toBe(401);
      // diğer hesaplar duruyor
      expect((await call('GET', '/v1/profile', can)).status).toBe(200);
      expect((await call('GET', '/v1/profile', owner)).status).toBe(200);
      // ikinci kez: artık yok
      expect((await call('POST', P, owner, { name: 'Eski Hesap', confirm: 'Eski Hesap' })).status).toBe(404);
      // ad hemen boşta: yapımcı kendi adını ona çevirebilir
      const check = await call('GET', `/v1/name/check?name=${encodeURIComponent('Eski Hesap')}`, can);
      expect(check.status).toBe(200);
      expect(check.body).toMatchObject({ ok: true });

      // sızma denetimi: yanıtlarda başka hesabın tam kimliği ya da gizli anahtarı yok
      for (const t of seen) for (const u of [eski, can]) {
        if (t.includes(u.id)) throw new Error('tam kimlik sızdı');
        expect(t).not.toContain(u.token.split('.')[1]);
      }
    } finally {
      await s2.close();
    }
  });
});

describe('§82 Faz 2: özel elli oda (ağ)', () => {
  const ozel = { reqs: [{ kind: 'cift', size: 2 }, { kind: 'kut', size: 3 }] };
  it('yeni istemci özel elli oda kurar; eski istemci alınmaz, yenisi girer', async () => {
    const a = await client();
    a.send({ t: 'create', name: 'Ali', mode: 'solo', ruleOrder: 'classic', rules: [0, 100], custom: [ozel], caps: ['ozelEl'] } as never);
    const joined = await a.wait('joined');
    const lobby = await a.wait('lobby', (m) => !!m.lobby.custom);
    expect(lobby.lobby.custom).toEqual([ozel]);
    expect(lobby.lobby.picked).toEqual([0, 100]);
    const eski = await client();
    eski.send({ t: 'join', code: joined.code, name: 'Eski' });
    expect((await eski.wait('error')).message).toMatch(/özel el/);
    const yeni = await client();
    yeni.send({ t: 'join', code: joined.code, name: 'Yeni', caps: ['ozelEl'] } as never);
    await yeni.wait('joined');
    // eski istemci jetonu bilse de dönemez
    const donen = await client();
    donen.send({ t: 'rejoin', code: joined.code, token: joined.token });
    expect((await donen.wait('error')).message).toMatch(/özel el/);
    for (const c of [a, eski, yeni, donen]) c.close();
  });
  it('caps bildirmeyen ya da geçersiz tanım yollayan oda kuramaz; eski istemci bugünkü gibi kurar', async () => {
    const a = await client();
    a.send({ t: 'create', name: 'Ali', mode: 'solo', ruleOrder: 'classic', custom: [ozel] } as never);
    expect((await a.wait('error')).message).toMatch(/özel el/);
    const b = await client();
    b.send({ t: 'create', name: 'Banu', mode: 'solo', ruleOrder: 'classic', custom: [{ reqs: [] }], caps: ['ozelEl'] } as never);
    expect((await b.wait('error')).message).toMatch(/geçersiz/);
    const c = await client();
    c.send({ t: 'create', name: 'Cem', mode: 'solo', ruleOrder: 'classic', rules: [1, 100] });
    await c.wait('joined');
    const l = await c.wait('lobby');
    expect(l.lobby.picked).toEqual([1]);
    expect(l.lobby.custom).toBeUndefined();
    for (const x of [a, b, c]) x.close();
  });
});

describe('sürüm ucu', () => {
  it('GET /v1/surum: yetkisiz, yalnız derleme + protokol; kök yanıt değişmedi', async () => {
    const base = `http://localhost:${srv.port}`;
    const r = await fetch(`${base}/v1/surum`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('application/json');
    expect(r.headers.get('cache-control')).toBe('no-store');
    const body = (await r.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(['derleme', 'protokol']);
    expect(body.derleme).toBe(buildCode(process.env.KUT_DERLEME));
    expect(body.protokol).toEqual([...SERVER_CAPS, 'ekMasa']);
    // yetki başlığı gerekmez; başka yöntem bu uca düşmez (hesap API'sinin yanıtını alır)
    const post = await fetch(`${base}/v1/surum`, { method: 'POST' });
    expect(post.status).not.toBe(200);
    const root = await fetch(`${base}/`);
    expect(await root.text()).toMatch(/^kut-server ok/);
  });
});

describe('N23 posta kutusu (/v1/posta/al, /v1/owner/posta)', () => {
  it('genel mesaj, AL, sürüm, geri çekme; parametresiz profil yanıtı değişmez', async () => {
    const owners: string[] = [];
    const s2 = await startServer({ port: 0, ownerIds: owners });
    try {
      const call = async (method: string, path: string, token?: string, body?: unknown) => {
        const r = await fetch(`http://localhost:${s2.port}${path}`, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
        return { status: r.status, body: (await r.json()) as Record<string, any> };
      };
      const make = async () => (await call('POST', '/v1/account')).body as { id: string; token: string };
      const owner = await make();
      const can = await make();
      owners.push(owner.id);
      const eski = (await call('GET', '/v1/profile', can.token)).body;

      const M = { title: 'Özür', text: 'Beklettik.', kp: 150 };
      expect((await call('POST', '/v1/owner/posta', undefined, M)).status).toBe(401);
      expect((await call('POST', '/v1/owner/posta', can.token, M)).status).toBe(403);
      expect((await call('GET', '/v1/owner/posta', can.token)).status).toBe(403);
      expect((await call('POST', '/v1/owner/posta', owner.token, { ...M, kp: 501 })).status).toBe(400);
      const sent = await call('POST', '/v1/owner/posta', owner.token, M);
      expect(sent.status).toBe(201);
      const id = sent.body.mail.id as string;
      const yeni = await make();

      // eski istemci: yanıt, mesajdan önceki ile aynı
      expect((await call('GET', '/v1/profile', can.token)).body).toEqual(eski);
      const p = (await call('GET', '/v1/profile?posta=0', can.token)).body;
      expect(p.genel).toMatchObject({ v: 1, list: [{ id, kp: 150 }] });
      expect(p.mail).toMatchObject({ items: [], receipts: [], gen: [] });
      expect((await call('GET', '/v1/profile?posta=1', can.token)).body).not.toHaveProperty('genel');

      expect((await call('POST', '/v1/posta/al', undefined, { id })).status).toBe(401);
      for (let i = 0; i < 2; i++) expect((await call('POST', '/v1/posta/al', can.token, { id })).body).toEqual({ receipt: { id, kp: 150 } });
      expect((await call('GET', '/v1/profile?posta=1', can.token)).body.mail).toMatchObject({ receipts: [{ id, kp: 150 }], gen: [id] });
      expect((await call('PUT', '/v1/profile', can.token, { profile: { kp: 150, grantsDone: [id] }, baseRev: 0 })).status).toBe(200);
      expect((await call('GET', '/v1/profile?posta=1', can.token)).body.mail.receipts).toEqual([]);
      expect((await call('POST', '/v1/posta/al', can.token, { id })).body).toEqual({ already: true });
      expect((await call('POST', '/v1/posta/al', can.token, { id: 'hosgeldin' })).body).toEqual({ receipt: { id: 'hosgeldin', kp: 100 } });

      expect((await call('POST', '/v1/posta/sil', undefined, { ids: ['hosgeldin'] })).status).toBe(401);
      expect((await call('POST', '/v1/posta/sil', yeni.token, { ids: ['hosgeldin'] })).body).toEqual({ deleted: ['hosgeldin'], taken: [] });
      expect((await call('POST', '/v1/posta/al', yeni.token, { id: 'hosgeldin' })).status).toBe(410);

      expect((await call('POST', '/v1/owner/posta/off', owner.token, { id })).status).toBe(200);
      expect((await call('POST', '/v1/posta/al', yeni.token, { id })).status).toBe(410);
      expect((await call('GET', '/v1/profile?posta=1', can.token)).body.genel).toEqual({ v: 2, list: [] });
      expect((await call('GET', '/v1/owner/posta', owner.token)).body.list).toMatchObject([{ id, off: true }]);
    } finally {
      await s2.close();
    }
  });
});

describe('test girişi sınırları (yerel sunucu)', () => {
  it('oda listesi: test oyuncusu değilse ve şifre yanlışsa 403, çok yanlışta 429; doğru şifre sayılmaz; ayar yoksa kapalı', async () => {
    const test = { code: 'UYDURMA-KOD-DENEME-ABCDEFGH', pass: 'uydurma-sifre-deneme-abcdefgh' };
    const s2 = await startServer({ port: 0, test });
    const s3 = await startServer({ port: 0 });
    try {
      const user = async (port: number) => {
        const c = (await (await fetch(`http://localhost:${port}/v1/account`, { method: 'POST' })).json()) as { token: string };
        return (path: string, body: unknown) => fetch(`http://localhost:${port}${path}`, { method: 'POST', headers: { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, body: (await r.json()) as Record<string, unknown> }));
      };
      const a = await user(s2.port);
      expect((await a('/v1/rooms', { pass: test.pass })).status).toBe(403);
      expect((await a('/v1/redeem', { code: test.code })).status).toBe(200);
      for (let i = 0; i < 30; i++) expect((await a('/v1/rooms', { pass: test.pass })).status).toBe(200);
      for (let i = 0; i < 8; i++) expect((await a('/v1/rooms', { pass: `yanlis${i}` })).status).toBe(403);
      expect((await a('/v1/rooms', { pass: test.pass })).status).toBe(429);
      const b = await user(s3.port);
      expect((await b('/v1/redeem', { code: test.code })).status).toBe(404);
      expect((await b('/v1/rooms', { pass: test.pass })).status).toBe(403);
    } finally {
      await s2.close();
      await s3.close();
    }
  });
});
