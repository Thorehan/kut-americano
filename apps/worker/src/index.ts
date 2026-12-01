import { DurableObject } from 'cloudflare:workers';
import {
  AccountRecord,
  AccountStore,
  ApiResult,
  CODE_ALPHABET,
  CODE_LENGTH,
  Client,
  ClientMsg,
  DEFAULT_TIMING,
  MATCH_JOIN_MS,
  MatchPref,
  prefGameOptions,
  TableId,
  tableFee,
  MAX_PROFILE_BYTES,
  MMClientMsg,
  MMServerMsg,
  MatchPlayer,
  Matchmaker,
  Room,
  ServerMsg,
  accountRequest,
  cleanContractList,
  createAccount,
  newAccountCredentials,
  normalizeCode,
  parseToken,
  ROOM_SUMMARY_TTL_MS,
  RoomSummary,
  testerPassOk,
} from '@kut/core';

/**
 * Cloudflare Worker: bağlantıyı doğru odaya (Durable Object) yönlendirir.
 *   /ws?code=ABCD  → o odaya katıl / geri dön
 *   /ws?new=1      → yeni kod üret, o koda ait odaya bağlan (ilk mesaj 'create')
 *   /              → sağlık kontrolü
 *   /mm            → maç bulma sırası (tek MatchmakerDO)
 *   /v1/account, /v1/profile → hesap ve bulut profil (her hesap bir AccountDO; bkz. core/account.ts)
 * Her oda tek bir Durable Object'tir; oyun durumu onun belleğinde tutulur.
 */

export interface Env {
  ROOMS: DurableObjectNamespace<RoomDO>;
  ACCOUNTS: DurableObjectNamespace<AccountDO>;
  MATCH: DurableObjectNamespace<MatchmakerDO>;
  ALLOWED_ORIGINS?: string;
}

function allowedOrigins(env: Env): string[] {
  return (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Hesap API'si: CORS, gövde sınırı, hesabın Durable Object'ine yönlendirme. */
async function accountApi(req: Request, env: Env, path: string): Promise<Response> {
  const origin = req.headers.get('Origin') ?? '';
  const allowed = allowedOrigins(env);
  const okOrigin = !origin || !allowed.length || allowed.includes(origin);
  const cors: Record<string, string> = {
    'access-control-allow-origin': okOrigin && origin ? origin : allowed[0] ?? '*',
    'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
  const json = (r: ApiResult) => new Response(JSON.stringify(r.body), { status: r.status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (!okOrigin) return json({ status: 403, body: { error: 'origin not allowed' } });

  let body: unknown = null;
  if (req.method === 'PUT' || (req.method === 'POST' && (path === '/v1/redeem' || path === '/v1/rooms'))) {
    const text = await req.text();
    if (text.length > MAX_PROFILE_BYTES + 1024) return json({ status: 413, body: { error: 'Profil çok büyük.' } });
    try {
      body = JSON.parse(text);
    } catch {
      return json({ status: 400, body: { error: 'Geçersiz JSON.' } });
    }
  }
  if (path === '/v1/account' && req.method === 'POST') {
    const { id, secret } = newAccountCredentials();
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id)).create(id, secret));
  }
  // test oyuncusu: süren odaların listesi (hesap + şifre sunucuda doğrulanır)
  if (path === '/v1/rooms' && req.method === 'POST') {
    if (!(await isTester(env, req.headers.get('Authorization'), (body as { pass?: unknown } | null)?.pass))) return json({ status: 403, body: { error: 'Yetki yok.' } });
    return json({ status: 200, body: { rooms: await env.MATCH.get(env.MATCH.idFromName('global')).listRooms() } });
  }
  const isProfile = path === '/v1/profile' && (req.method === 'GET' || req.method === 'PUT');
  const isDelete = path === '/v1/account' && req.method === 'DELETE';
  const isRedeem = path === '/v1/redeem' && req.method === 'POST';
  if (!isProfile && !isDelete && !isRedeem) return json({ status: 404, body: { error: 'Bulunamadı.' } });
  const tok = parseToken(req.headers.get('Authorization'));
  if (!tok) return json({ status: 401, body: { error: 'Giriş gerekli.' } });
  const stub = env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id));
  return json(await stub.request(isRedeem ? 'redeem' : isDelete ? 'delete' : req.method === 'GET' ? 'get' : 'put', tok.secret, body));
}

/** Test oyuncusu mu: şifre + hesabın test kodunu kullanmış olması (AccountDO'da). */
async function isTester(env: Env, auth: string | null, pass: unknown): Promise<boolean> {
  if (!(await testerPassOk(pass))) return false;
  const tok = parseToken(auth);
  if (!tok) return false;
  const r = (await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).request('tester', tok.secret, null)) as ApiResult;
  return r.status === 200 && !!(r.body as { tester?: boolean }).tester;
}

function newCode(): string {
  const b = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/v1/')) return accountApi(req, env, url.pathname);
    if (req.headers.get('Upgrade') !== 'websocket') {
      return new Response('kut-server ok (cloudflare)\n', { headers: { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' } });
    }
    const allowed = allowedOrigins(env);
    const origin = req.headers.get('Origin') ?? '';
    if (allowed.length && !allowed.includes(origin)) return new Response('origin not allowed', { status: 403 });

    if (url.pathname === '/mm') return env.MATCH.get(env.MATCH.idFromName('global')).fetch(req);
    const code = url.searchParams.get('new') ? newCode() : normalizeCode(url.searchParams.get('code') ?? '');
    if (code.length !== CODE_LENGTH) return new Response('bad room code', { status: 400 });
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    const fwd = new Request(req, { headers: new Headers(req.headers) });
    fwd.headers.set('x-room-code', code);
    return stub.fetch(fwd);
  },
};

class SocketClient implements Client {
  constructor(readonly ws: WebSocket) {}
  send(msg: ServerMsg) {
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      /* kapanmış */
    }
  }
  close() {
    try {
      this.ws.close(1000, 'replaced');
    } catch {
      /* zaten kapalı */
    }
  }
}

const MAX_MSG = 8 * 1024;

/** Bir oda. WebSocket'ler açık kaldıkça bellekte yaşar; herkes çıkınca kendiliğinden kapanır. */
export class RoomDO extends DurableObject<Env> {
  private room: Room | null = null;
  private code = '';

  /** Maç bulma bu odayı maç odası olarak hazırlar; oyuncuların biletlerini döner. */
  async prepareMatch(code: string, players: MatchPlayer[], pref: MatchPref = 'short', table: TableId = 'caylak'): Promise<string[]> {
    if (this.room && (this.room.humans > 0 || this.room.game)) throw new Error('oda dolu');
    this.code = code;
    this.room?.dispose();
    this.room = this.wire(
      new Room(code, 'solo', 'classic', DEFAULT_TIMING, () => this.unlist()),
    );
    const o = prefGameOptions(pref);
    return this.room.prepareMatch(players, o.length, MATCH_JOIN_MS, o.fixedOrder, tableFee(table), table);
  }

  async fetch(req: Request): Promise<Response> {
    this.code = req.headers.get('x-room-code') ?? this.code;
    const pair = new WebSocketPair();
    const [clientSide, serverSide] = Object.values(pair) as [WebSocket, WebSocket];
    serverSide.accept();
    const client = new SocketClient(serverSide);
    serverSide.addEventListener('message', (e) => {
      const data = typeof e.data === 'string' ? e.data : '';
      if (!data || data.length > MAX_MSG) return;
      let msg: ClientMsg;
      try {
        msg = JSON.parse(data);
      } catch {
        return;
      }
      try {
        this.onMessage(client, msg);
      } catch (err) {
        console.error('mesaj hatası', err);
        client.send({ t: 'error', message: 'Sunucu hatası.' });
      }
    });
    const gone = () => this.room?.disconnect(client);
    serverSide.addEventListener('close', gone);
    serverSide.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: clientSide });
  }

  /** Oda listesi (test oyuncuları): oyun başlayınca / el değişince kaydol, boşalınca düş. */
  private wire(room: Room): Room {
    room.onUpdate = (r) => {
      const sm = r.summary();
      if (sm) void this.env.MATCH.get(this.env.MATCH.idFromName('global')).listRoom(sm).catch(() => {});
    };
    return room;
  }

  private unlist() {
    if (this.code) void this.env.MATCH.get(this.env.MATCH.idFromName('global')).unlistRoom(this.code).catch(() => {});
  }

  private async spectate(client: SocketClient, msg: { token?: unknown; pass?: unknown }) {
    const ok = await isTester(this.env, `Bearer ${String(msg.token ?? '')}`, msg.pass);
    if (!ok) return client.send({ t: 'error', message: 'Yetki yok.', fatal: true });
    if (!this.room) return client.send({ t: 'error', message: 'Oda bulunamadı.', fatal: true });
    const err = this.room.spectate(client);
    if (err) client.send({ t: 'error', message: err, fatal: true });
  }

  private onMessage(client: SocketClient, msg: ClientMsg) {
    switch (msg.t) {
      case 'spectate':
        void this.spectate(client, msg);
        return;
      case 'ping':
        client.send({ t: 'pong' });
        return;
      case 'create': {
        if (this.room && this.room.humans > 0) {
          // çok nadir: üretilen kod dolu bir odaya denk geldi
          client.send({ t: 'error', message: 'Oda kurulamadı, tekrar dene.', fatal: true });
          return;
        }
        this.room?.dispose();
        // herkes çıkınca Durable Object kendiliğinden uyur; oda bellekle birlikte gider
        this.room = this.wire(
          new Room(this.code, msg.mode === 'team' ? 'team' : 'solo', msg.ruleOrder === 'random' ? 'random' : 'classic', DEFAULT_TIMING, () => this.unlist()),
        );
        this.room.rules = cleanContractList(msg.rules);
        if (this.room.rules) this.room.ruleOrder = 'classic';
        this.room.join(client, msg.name, msg);
        return;
      }
      case 'join': {
        if (!this.room) return client.send({ t: 'error', message: 'Böyle bir oda yok. Kodu kontrol et.', fatal: true });
        const r = this.room.join(client, msg.name, msg, typeof msg.ticket === 'string' ? msg.ticket : undefined);
        if (typeof r === 'string') client.send({ t: 'error', message: r, fatal: true });
        return;
      }
      case 'rejoin': {
        const seat = this.room?.rejoin(client, String(msg.token ?? ''));
        if (seat === null || seat === undefined) client.send({ t: 'error', message: 'Oda bulunamadı ya da süresi doldu.', fatal: true });
        return;
      }
      default:
        this.room?.handle(client, msg);
    }
  }
}

/**
 * Bir oyuncu hesabı: profilin bulut yedeği. Her hesap kendi Durable Object'idir (kimliğe göre),
 * bu yüzden aynı hesaba gelen istekler sırayla işlenir ve kayıtlar birbirini ezmez.
 */
export class AccountDO extends DurableObject<Env> {
  private store(): AccountStore {
    const st = this.ctx.storage;
    return {
      load: async () => (await st.get<AccountRecord>('account')) ?? null,
      save: async (r) => st.put('account', r),
      wipe: async () => st.deleteAll(),
    };
  }

  async create(id: string, secret: string): Promise<ApiResult> {
    return createAccount(this.store(), id, secret);
  }

  async request(op: 'get' | 'put' | 'delete' | 'redeem' | 'tester', secret: string, body: unknown): Promise<ApiResult> {
    return accountRequest(this.store(), op, secret, body);
  }
}

/** Maç bulma sırası: tek bir küresel Durable Object (bağlantılar açık kaldıkça bellekte). */
export class MatchmakerDO extends DurableObject<Env> {
  private mm = new Matchmaker(async (players, pref, table) => {
    const code = newCode();
    const tickets = await this.env.ROOMS.get(this.env.ROOMS.idFromName(code)).prepareMatch(code, players, pref, table);
    return { code, tickets };
  });

  /** Süren odalar (test oyuncusu listesi). Bellekte; DO uyursa odalar sonraki elde yeniden kaydolur. */
  private rooms = new Map<string, RoomSummary>();

  async listRoom(sm: RoomSummary) {
    this.rooms.set(sm.code, sm);
  }

  async unlistRoom(code: string) {
    this.rooms.delete(code);
  }

  async listRooms(): Promise<RoomSummary[]> {
    const now = Date.now();
    for (const [k, v] of this.rooms) if (now - v.updatedAt > ROOM_SUMMARY_TTL_MS || v.phase === 'gameOver') this.rooms.delete(k);
    return [...this.rooms.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket gerekli', { status: 426 });
    const pair = new WebSocketPair();
    const [clientSide, serverSide] = Object.values(pair) as [WebSocket, WebSocket];
    serverSide.accept();
    const client = {
      send: (m: MMServerMsg) => {
        try {
          serverSide.send(JSON.stringify(m));
        } catch {
          /* kapanmış */
        }
      },
    };
    serverSide.addEventListener('message', (e) => {
      const data = typeof e.data === 'string' ? e.data : '';
      if (!data || data.length > MAX_MSG) return;
      try {
        const m = JSON.parse(data) as MMClientMsg;
        if (m && typeof m === 'object') this.mm.handle(client, m);
      } catch {
        /* bozuk mesaj */
      }
    });
    const gone = () => this.mm.disconnect(client);
    serverSide.addEventListener('close', gone);
    serverSide.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: clientSide });
  }
}
