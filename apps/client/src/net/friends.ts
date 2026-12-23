import { reportNet } from './online';
import type { InviteRoom, PresenceServerMsg, PublicCard, RequestNotice, SocialView, Where } from '@kut/core';
import { PRESENCE_PING } from '@kut/core';
import { accountApi, accountToken, publicCard } from '../account';
import { SERVER_URLS } from './connection';
import { hazirGeldi, hazirYenile } from './hazirmesaj';

/**
 * Arkadaşlar (§54 K8 Faz A), istemci tarafı.
 *
 * - Liste / istekler / kod: `/v1/friends*` (HTTP). Hesap kimliği hiç görünmez; her arkadaş `ref` ile anılır.
 * - Çevrimiçi durum ve çağrılar: uygulama görünürken tek WebSocket (`/presence`). Arka plana gidince
 *   kapanır (arkadaşlar çevrimdışı görür), öne gelince yeniden açılır.
 * - Eski sunucu (uç nokta yok): `available` false olur; menüdeki sekme "yakında" der, oyun etkilenmez.
 * - Arkadaşlık isteği anında düşer: önce listeye (`socialView().incoming`), aynı anda `liveRequests()` kuyruğuna.
 *   Ekran kartı kuyruktan gösterir; süresi dolunca `dismissRequest`, istek listede kalır.
 * - Oyundayken gelen çağrı bekletilir, oyun bitince (menüye dönünce) süresi dolmamışsa gösterilir.
 */

export type FriendState = 'on' | 'room' | 'game' | 'off';

export interface FriendRow {
  ref: string;
  card: PublicCard | null;
  since: number;
  state: FriendState;
  /** Arkadaş adını değiştirdi: 14 gün eski adı (§61). */
  prev?: string;
  /** Oyunun yapımcısı (§64; işareti sunucu koyar, kartın içinde değil). */
  owner?: boolean;
}

export interface Invite {
  ref: string;
  card: PublicCard | null;
  room: InviteRoom;
  exp: number;
}

type Listener = () => void;

const PING_MS = 50_000;
/** Yoklamaya bu sürede hiçbir şey gelmezse bağlantı ölüdür (ağ değişti, telefon uyudu): yenisi kurulur. */
const PONG_MS = 10_000;

let view: SocialView | null = null;
/** null: henüz bilinmiyor · false: sunucu arkadaşları bilmiyor (eski sürüm) */
let available: boolean | null = null;
const online = new Map<string, { where: Where; card: PublicCard | null }>();
const invites: Invite[] = [];
/** Kartı henüz gösterilmemiş / kapatılmamış yeni istekler (eskiden yeniye). */
let requests: RequestNotice[] = [];
/** Kuyruğa bir kez girmiş (ya da sessiz gelmiş) istekler: aynı istek ikinci kez kart açmaz. */
const noticed = new Set<string>();
/** Bağlantı koptu: o arada gelen istekler yeniden bağlanınca listeden öğrenilir. */
let missed = false;
/** Kapatılan ya da katılınan çağrılar (arkadaş → bitiş anı): yeniden bağlanınca bir daha gösterilmez. */
const seen = new Map<string, number>();
/** Açık bağlantıyı ölü say: bırakılır, yenisi kurulur. */
let dropDead: (() => void) | null = null;
const listeners = new Set<Listener>();
let ws: WebSocket | null = null;
let where: Where = 'menu';
let pingTimer: ReturnType<typeof setInterval> | null = null;
let retry = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let inviteWaiters: Map<string, (r: { ok: boolean; reason?: string }) => void> = new Map();

const PRESENCE_URLS = SERVER_URLS.map((u) => u.replace(/\/$/, '') + '/presence');

function emit() {
  for (const l of [...listeners]) l();
}

/** Değişiklikleri dinle (sahne kapanınca çıkar). */
export function onFriends(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function friendsAvailable(): boolean | null {
  return available;
}

export function socialView(): SocialView | null {
  return view;
}

/** Arkadaşlar: önce çevrimiçi olanlar (oda > menü > oyun), sonra ada göre. */
export function friendRows(): FriendRow[] {
  if (!view) return [];
  const rank: Record<FriendState, number> = { room: 0, on: 1, game: 2, off: 3 };
  return view.friends
    .map((f) => {
      const o = online.get(f.ref);
      const state: FriendState = !o ? 'off' : o.where === 'game' ? 'game' : o.where === 'room' ? 'room' : 'on';
      return { ref: f.ref, card: o?.card ?? f.card, since: f.since, state, prev: (f as { prev?: string }).prev, owner: f.owner === true };
    })
    .sort((a, b) => rank[a.state] - rank[b.state] || (a.card?.name ?? '').localeCompare(b.card?.name ?? '', 'tr'));
}

/** Rozet: bekleyen gelen istek + bekleyen çağrı sayısı. */
export function friendsBadge(): number {
  return (view?.incoming.length ?? 0) + liveInvites().length;
}

export function liveInvites(): Invite[] {
  const now = Date.now();
  for (let i = invites.length - 1; i >= 0; i--) if (invites[i].exp <= now) invites.splice(i, 1);
  return invites.slice();
}

export function dismissInvite(ref: string) {
  const i = invites.findIndex((x) => x.ref === ref);
  if (i >= 0) seen.set(ref, invites.splice(i, 1)[0].exp);
  emit();
}

/** Kartı gösterilecek yeni arkadaşlık istekleri (eskiden yeniye). Yanıtlanan ya da geri çekilen istek kendiliğinden çıkar. */
export function liveRequests(): RequestNotice[] {
  return requests.filter((r) => !view || view.incoming.some((x) => x.ref === r.ref));
}

function queueRequest(q: RequestNotice, quiet = false) {
  if (noticed.has(q.ref)) return;
  noticed.add(q.ref);
  if (!quiet) requests.push(q);
}

/** Kart kapandı (süre doldu ya da kapatıldı): kart bir daha gösterilmez, istek listede bekler. */
export function dismissRequest(ref: string) {
  if (!requests.some((r) => r.ref === ref)) return;
  requests = requests.filter((r) => r.ref !== ref);
  emit();
}

// ------------------------------------------------------------------ HTTP

type Result<T = Record<string, unknown>> = { ok: true; body: T } | { ok: false; message: string; status: number };

async function call<T = Record<string, unknown>>(method: string, path: string, body?: unknown): Promise<Result<T>> {
  const r = await accountApi(method, path, body);
  if (!r) return { ok: false, status: 0, message: 'Sunucuya ulaşılamadı.' };
  if (r.status === 404 && path === '/v1/friends') {
    available = false;
    emit();
    return { ok: false, status: 404, message: 'Arkadaşlar yakında.' };
  }
  if (r.status !== 200) return { ok: false, status: r.status, message: String(r.body.error ?? 'Olmadı, yeniden dene.') };
  return { ok: true, body: r.body as T };
}

/** Listeyi sunucudan yenile. Çevrimiçi bağlantı yoksa kurulur; yeni arkadaş varsa bağlantının bilgisi de yenilenir. */
export function refreshFriends(): Promise<boolean> {
  return pull(false);
}

/** notice: listede ilk kez görülen istekler kart kuyruğuna da girsin (oyuncu listeye bakmıyorken alınan yenileme). */
async function pull(notice: boolean): Promise<boolean> {
  const r = await call<SocialView>('GET', '/v1/friends');
  if (!r.ok) return false;
  available = true;
  const known = view && new Set(view.friends.map((f) => f.ref));
  const asked = view && new Set(view.incoming.map((x) => x.ref));
  view = r.body;
  if (notice && asked) for (const x of view.incoming) if (!asked.has(x.ref)) queueRequest(x);
  emit();
  // davet bağlantısı, karşı tarafın kabulü: arkadaşlık bu cihazdan bir işlem yapılmadan kuruldu
  if (known && view.friends.some((f) => !known.has(f.ref))) send({ t: 'refresh' });
  if (started) open();
  return true;
}

/** Arkadaş listesi değişti: listeyi ve çevrimiçi bağlantının bilgisini yenile. */
async function changed() {
  await refreshFriends();
  send({ t: 'refresh' });
}

/** Arkadaşlık isteği: oyun adıyla (§61) ya da davet bağlantısındaki kodla. Yanıtta karşı tarafın kartı. */
export async function sendRequest(to: { name: string } | { code: string }): Promise<Result<{ state: 'sent' | 'friends'; card?: PublicCard | null }>> {
  const r = await call<{ state: 'sent' | 'friends'; card?: PublicCard | null }>('POST', '/v1/friends/request', to);
  if (r.ok) await changed();
  return r;
}

export async function respond(ref: string, accept: boolean): Promise<Result> {
  const r = await call('POST', '/v1/friends/respond', { ref, accept });
  await changed();
  return r;
}

export async function withdraw(ref: string): Promise<Result> {
  const r = await call('POST', '/v1/friends/withdraw', { ref });
  await changed();
  return r;
}

export async function removeFriend(ref: string): Promise<Result> {
  const r = await call('POST', '/v1/friends/remove', { ref });
  await changed();
  return r;
}

export async function blockPlayer(ref: string): Promise<Result> {
  const r = await call('POST', '/v1/friends/block', { ref });
  await changed();
  return r;
}

export async function renewCode(): Promise<Result<{ code: string }>> {
  const r = await call<{ code: string }>('POST', '/v1/friends/code');
  if (r.ok) await refreshFriends();
  return r;
}

export async function setFriendSettings(s: { hidden?: boolean; noInvites?: boolean; byName?: boolean }): Promise<Result> {
  const r = await call('POST', '/v1/friends/settings', s);
  if (r.ok) await changed();
  return r;
}

/** Kodu okunur yaz: K7Q2 · M9XA */
export function prettyCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)} · ${code.slice(4)}` : code;
}

// ------------------------------------------------------------------ çevrimiçi bağlantı

function send(m: unknown) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
}

/** Şu an nerede (menü / bekleme odası / oyun). Bekletilen çağrılar menüde gösterilir. */
export function setWhere(w: Where) {
  if (w === where) return;
  where = w;
  send({ t: 'where', where: w });
  emit();
}

export function currentWhere(): Where {
  return where;
}

/** Arkadaşı odama çağır. */
export function inviteFriend(ref: string, room: InviteRoom): Promise<{ ok: boolean; reason?: string }> {
  if (ws?.readyState !== WebSocket.OPEN) return Promise.resolve({ ok: false, reason: 'offline' });
  send({ t: 'invite', ref, room });
  return new Promise((resolve) => {
    inviteWaiters.set(ref, resolve);
    setTimeout(() => {
      if (inviteWaiters.get(ref) === resolve) {
        inviteWaiters.delete(ref);
        dropDead?.(); // sunucu yanıt vermedi: sıradaki deneme yeni bağlantıdan gider
        resolve({ ok: false, reason: 'offline' });
      }
    }, 6000);
  });
}

function onMessage(m: PresenceServerMsg) {
  switch (m.t) {
    case 'ready':
      online.clear();
      for (const o of m.online) online.set(o.ref, { where: o.where, card: o.card });
      retry = 0;
      emit();
      void hazirYenile();
      if (missed) void pull(true);
      missed = false;
      return;
    case 'status':
      if (m.where) online.set(m.ref, { where: m.where, card: m.card ?? online.get(m.ref)?.card ?? null });
      else online.delete(m.ref);
      // tanımadığım ref: yeni arkadaşlık (karşı taraf kabul etti) → listeyi yenile
      if (view && !view.friends.some((f) => f.ref === m.ref)) void refreshFriends();
      emit();
      return;
    case 'invite': {
      if (seen.get(m.ref) === m.exp) return;
      const i = invites.findIndex((x) => x.ref === m.ref);
      if (i >= 0) invites.splice(i, 1);
      invites.push({ ref: m.ref, card: m.card, room: m.room, exp: m.exp });
      emit();
      return;
    }
    case 'friendRequest': {
      const q: RequestNotice = { ref: m.ref, at: m.at, card: m.card, ...(m.owner ? { owner: true } : {}) };
      // liste yanıtı beklenmez: kart göründüğü an istek listede de vardır
      if (view && !view.incoming.some((x) => x.ref === q.ref)) view = { ...view, incoming: [...view.incoming, q] };
      queueRequest(q, !!m.quiet);
      emit();
      void pull(false);
      return;
    }
    case 'hazirMesaj':
      hazirGeldi(m);
      return;
    case 'inviteResult': {
      const w = inviteWaiters.get(m.ref);
      inviteWaiters.delete(m.ref);
      w?.({ ok: m.ok, reason: m.reason });
      return;
    }
    case 'error':
      if (m.fatal) retry = 99; // jeton geçersiz: bu oturumda tekrar deneme
      return;
  }
}

function open(i = 0) {
  if (ws || document.visibilityState === 'hidden' || available === false) return;
  const token = accountToken();
  if (!token || i >= PRESENCE_URLS.length) return;
  let sock: WebSocket;
  try {
    sock = new WebSocket(PRESENCE_URLS[i]);
  } catch {
    return;
  }
  ws = sock;
  let opened = false;
  let heard = 0;
  sock.onopen = () => {
    reportNet(true);
    opened = true;
    sock.send(JSON.stringify({ t: 'hello', token, where, card: publicCard(), again: 1 }));
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (sock.readyState !== WebSocket.OPEN) return;
      const before = heard;
      sock.send(PRESENCE_PING);
      setTimeout(() => heard === before && dead(), PONG_MS);
    }, PING_MS);
  };
  sock.onmessage = (e) => {
    heard++;
    reportNet(true); // çağrı geldiyse bağlantı var: tek bir isteğin düşmesi Katıl'ı kapatmasın
    try {
      onMessage(JSON.parse(String(e.data)) as PresenceServerMsg);
    } catch {
      /* bozuk mesaj */
    }
  };
  const lost = () => {
    if (ws !== sock) return; // arka plana giderken kapatılan bağlantı: yerine yenisi açılmış olabilir
    ws = null;
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = null;
    online.clear();
    missed = true;
    emit();
    // açılamadıysa sıradaki adres; açılıp koptuysa artan beklemeyle yeniden
    if (!opened && i + 1 < PRESENCE_URLS.length) return open(i + 1);
    scheduleReconnect();
  };
  const dead = () => {
    if (ws !== sock) return;
    try {
      sock.close();
    } catch {
      /* kapalı */
    }
    lost(); // ölü bağlantıda kapanış bilgisi dakikalarca gelmeyebilir
  };
  sock.onclose = lost;
  dropDead = dead;
}

function scheduleReconnect() {
  if (retryTimer || retry >= 8 || document.visibilityState === 'hidden') return;
  const delay = Math.min(60_000, 2000 * 2 ** retry++);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (available) open();
    else void boot();
  }, delay);
}

function closeSocket() {
  const s = ws;
  ws = null;
  if (pingTimer) clearInterval(pingTimer);
  pingTimer = null;
  try {
    s?.close(1000, 'bg');
  } catch {
    /* kapalı */
  }
  online.clear();
}

/** Liste + çevrimiçi bağlantı. Liste alınamadıysa (o an bağlantı yok) artan beklemeyle yeniden denenir. */
async function boot() {
  if (!(await pull(true)) && available === null) scheduleReconnect();
}

/** Uygulama açılışında bir kez: liste + çevrimiçi bağlantı; görünürlüğe göre aç/kapa. */
export function initFriends() {
  if (started) return;
  started = true;
  // hesap hazırlanırken bekle (ilk açılışta hesap birkaç sn sonra gelir)
  setTimeout(() => void boot(), 1500);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') closeSocket();
    else if (available !== false) {
      retry = 0;
      void boot();
      if (available) open();
    }
  });
}
