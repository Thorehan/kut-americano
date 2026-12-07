/**
 * Arkadaşlar (İstişare §54 K8 Faz A). Sunucudan bağımsız saf mantık: Cloudflare Worker (her hesap
 * bir AccountDO) ve yerel Node sunucusu aynı işleyiciyi kullanır.
 *
 * - Her hesabın kaydında sunucunun yönettiği `social` alanı (profilden ayrı; istemci yazamaz).
 * - Hesap kimlikleri istemciye hiç gitmez. İstemci arkadaşı / isteği `ref` ile anar: iki taraf için
 *   aynı olan, isteğe özgü rastgele bir dize (çevrimiçi durumu da bu ref ile gider).
 * - Arkadaş kodu: 8 harf. Kod dizini (kod → hesap) ayrı küçük kayıtlarda (`SocialEnv.codes`).
 * - İki hesabı birden değiştiren işler önce işlemi yapanın kaydına yazılır, sonra karşı tarafa
 *   (`SocialEnv.peer`, karşı hesabın kendi nesnesinde tek seferde uygulanır). Karşı taraf
 *   başarısızsa iş `fix` listesine girer ve bir sonraki listede yeniden denenir.
 *
 * Uç noktalar (JSON, Authorization: Bearer id.anahtar):
 *   GET  /v1/friends                         → liste, istekler, kod, ayarlar
 *   POST /v1/friends/request  { code }        → { state: 'sent' | 'friends' }
 *   POST /v1/friends/respond  { ref, accept } → { ok }
 *   POST /v1/friends/withdraw { ref }         → { ok }  (gönderdiğin isteği geri çek)
 *   POST /v1/friends/remove   { ref }         → { ok }
 *   POST /v1/friends/block    { ref }         → { ok }
 *   POST /v1/friends/code                     → { code } (yenile)
 *   POST /v1/friends/settings { hidden?, noInvites? } → { ok }
 */
import type { AccountRecord, AccountStore, ApiResult } from './account';
import { isTesterRecord } from './spectate';

/** Herkese açık oyuncu özeti (profil yazılırken istemcinin gönderdiği; sunucu temizler). */
export interface PublicCard {
  name: string;
  avatar?: string;
  color?: number;
  level: number;
  badges: number;
  games: number;
  wins: number;
}

export interface FriendEntry {
  id: string;
  ref: string;
  since: number;
  card: PublicCard | null;
}

export interface RequestEntry {
  id: string;
  ref: string;
  at: number;
  card: PublicCard | null;
}

/** Karşı tarafa ulaşamayan iş (sonra yeniden denenir). */
export interface PendingFix {
  id: string;
  op: PeerOp;
}

export interface SocialData {
  code: string;
  friends: FriendEntry[];
  incoming: RequestEntry[];
  outgoing: RequestEntry[];
  blocked: string[];
  /** Reddettiğim gönderenler (30 gün yeni istekleri sessizce düşer). */
  rejected: { id: string; at: number }[];
  /** Günlük gönderilen istek sayacı (UTC günü). */
  sent: { day: number; n: number };
  /** Yanlış kod denemeleri (kod tahminine karşı). */
  codeFails: { count: number; since: number };
  /** Çevrimiçi durumumu arkadaşlarıma gösterme. */
  hidden: boolean;
  /** Çağrı alma. */
  noInvites: boolean;
  fix: PendingFix[];
}

export const SOCIAL_LIMITS = {
  friends: 100,
  incoming: 100,
  outgoing: 50,
  blocked: 500,
  requestsPerDay: 20,
  codeFails: 10,
  codeLockMs: 60 * 60_000,
  requestTtlMs: 14 * 24 * 60 * 60_000,
  rejectQuietMs: 30 * 24 * 60 * 60_000,
  /** Bir listede en çok kaç onarım denenir. */
  fixPerList: 5,
} as const;

export const FRIEND_CODE_LENGTH = 8;
/** Karışan harfler yok (I, O, 0, 1). */
export const FRIEND_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomString(len: number, alphabet: string): string {
  const b = new Uint8Array(len);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => alphabet[x % alphabet.length]).join('');
}

export function newFriendCode(): string {
  return randomString(FRIEND_CODE_LENGTH, FRIEND_CODE_ALPHABET);
}

/** Kullanıcının yazdığı kodu düzeltir: boşluk / tire atılır, büyük harf; O→0 değil (alfabede yok). */
export function normalizeFriendCode(s: string): string {
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, FRIEND_CODE_LENGTH);
}

export function isFriendCode(s: string): boolean {
  return s.length === FRIEND_CODE_LENGTH && [...s].every((c) => FRIEND_CODE_ALPHABET.includes(c));
}

/** Arkadaş / istek ref'i (iki taraf aynı ref'i kullanır; hesap kimliği değildir). */
export function newRef(): string {
  return randomString(12, 'abcdefghijkmnpqrstuvwxyz23456789');
}

/** Ağdan gelen kartı temizler (geçersizse null). */
export function cleanPublicCard(c: unknown): PublicCard | null {
  if (!c || typeof c !== 'object') return null;
  const o = c as Record<string, unknown>;
  const n = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
  const name = typeof o.name === 'string' ? o.name.trim().slice(0, 24) : '';
  if (!name) return null;
  const card: PublicCard = { name, level: Math.max(1, n(o.level, 999)), badges: n(o.badges, 999), games: n(o.games, 1e6), wins: n(o.wins, 1e6) };
  if (typeof o.avatar === 'string' && o.avatar.length <= 16) card.avatar = o.avatar;
  if (typeof o.color === 'number' && Number.isFinite(o.color)) card.color = Math.max(0, Math.min(0xffffff, Math.floor(o.color)));
  return card;
}

export function emptySocial(): SocialData {
  return {
    code: '',
    friends: [],
    incoming: [],
    outgoing: [],
    blocked: [],
    rejected: [],
    sent: { day: 0, n: 0 },
    codeFails: { count: 0, since: 0 },
    hidden: false,
    noInvites: false,
    fix: [],
  };
}

/** Kayıttaki arkadaşlık verisi (yoksa boş). Eski kayıtlarda eksik alanlar tamamlanır. */
export function socialOf(rec: AccountRecord): SocialData {
  return { ...emptySocial(), ...(rec.social ?? {}) };
}

/** Süresi dolan istekleri ve sessizlik kayıtlarını atar. */
export function pruneSocial(s: SocialData, now: number): SocialData {
  const ttl = SOCIAL_LIMITS.requestTtlMs;
  return {
    ...s,
    incoming: s.incoming.filter((r) => now - r.at < ttl),
    outgoing: s.outgoing.filter((r) => now - r.at < ttl),
    rejected: s.rejected.filter((r) => now - r.at < SOCIAL_LIMITS.rejectQuietMs),
  };
}

// ------------------------------------------------------------------ karşı taraf işlemleri

/** Karşı hesabın kaydında uygulanan işlem (o hesabın nesnesinde, tek seferde). */
export type PeerOp =
  | { k: 'req'; from: string; ref: string; card: PublicCard | null }
  | { k: 'accept'; from: string; ref: string; card: PublicCard | null }
  | { k: 'withdraw'; from: string }
  | { k: 'remove'; from: string }
  | { k: 'block'; from: string }
  | { k: 'deleted'; from: string };

export interface PeerReply {
  /**
   * req: 'ok' istek bırakıldı · 'mutual' karşı taraf zaten istek göndermişti, artık arkadaşsınız ·
   * 'friends' zaten arkadaşsınız · 'quiet' sessizce düştü (engel, yakın ret, dolu ya da hesap yok).
   * accept: 'ok' · 'gone' (istek geri çekilmiş). Diğerleri: 'ok'.
   */
  r: 'ok' | 'mutual' | 'friends' | 'quiet' | 'gone';
  /** mutual / friends: iki tarafın kullanacağı ref. */
  ref?: string;
  /** Karşı tarafın kartı (gönderdiklerin listesinde ad görünsün). */
  card?: PublicCard | null;
}

const without = <T extends { id: string }>(a: T[], id: string) => a.filter((x) => x.id !== id);

/** Karşı tarafın kaydına işlemi uygular. Hesap yoksa (silinmiş) 'quiet'. */
export async function applyPeerOp(store: AccountStore, op: PeerOp, now = Date.now()): Promise<PeerReply> {
  const rec = await store.load();
  if (!rec) return { r: 'quiet' };
  const s = pruneSocial(socialOf(rec), now);
  const me = rec.card ?? null;
  const save = (next: SocialData) => store.save({ ...rec, social: next });
  switch (op.k) {
    case 'req': {
      if (s.blocked.includes(op.from)) return { r: 'quiet', card: me };
      const f = s.friends.find((x) => x.id === op.from);
      if (f) return { r: 'friends', ref: f.ref, card: me };
      const out = s.outgoing.find((x) => x.id === op.from);
      if (out) {
        if (s.friends.length >= SOCIAL_LIMITS.friends) return { r: 'quiet', card: me };
        await save({ ...s, outgoing: without(s.outgoing, op.from), incoming: without(s.incoming, op.from), friends: [...s.friends, { id: op.from, ref: out.ref, since: now, card: op.card ?? out.card }] });
        return { r: 'mutual', ref: out.ref, card: me };
      }
      if (s.rejected.some((x) => x.id === op.from)) return { r: 'quiet', card: me };
      let incoming = without(s.incoming, op.from);
      incoming.push({ id: op.from, ref: op.ref, at: now, card: op.card });
      if (incoming.length > SOCIAL_LIMITS.incoming) incoming = incoming.slice(-SOCIAL_LIMITS.incoming); // en eski düşer
      await save({ ...s, incoming });
      return { r: 'ok', card: me };
    }
    case 'accept': {
      if (s.friends.some((x) => x.id === op.from)) return { r: 'ok', card: me };
      const out = s.outgoing.find((x) => x.id === op.from && x.ref === op.ref);
      if (!out || s.blocked.includes(op.from)) return { r: 'gone' };
      await save({ ...s, outgoing: without(s.outgoing, op.from), incoming: without(s.incoming, op.from), friends: [...s.friends, { id: op.from, ref: op.ref, since: now, card: op.card ?? out.card }] });
      return { r: 'ok', card: me };
    }
    case 'withdraw':
      await save({ ...s, incoming: without(s.incoming, op.from) });
      return { r: 'ok' };
    case 'remove':
    case 'block':
    case 'deleted':
      await save({ ...s, friends: without(s.friends, op.from), incoming: without(s.incoming, op.from), outgoing: without(s.outgoing, op.from) });
      return { r: 'ok' };
  }
}

// ------------------------------------------------------------------ hesabın kendi işlemleri

export interface SocialEnv {
  /** Karşı hesabın nesnesinde işlemi uygular (Worker'da RPC). */
  peer(id: string, op: PeerOp): Promise<PeerReply>;
  codes: {
    /** Kod boştaysa bu hesaba yazar (true); doluysa false. */
    claim(code: string, id: string): Promise<boolean>;
    lookup(code: string): Promise<string | null>;
    /** Kod bu hesabınsa siler. */
    release(code: string, id: string): Promise<void>;
  };
}

export type FriendsOp = 'list' | 'request' | 'respond' | 'withdraw' | 'remove' | 'block' | 'code' | 'settings';

const err = (status: number, message: string): ApiResult => ({ status, body: { error: message } });
const ok = (body: unknown = { ok: true }): ApiResult => ({ status: 200, body });

const dayOf = (now: number) => Math.floor(now / 86_400_000);

async function claimNewCode(env: SocialEnv, id: string): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const c = newFriendCode();
    if (await env.codes.claim(c, id)) return c;
  }
  throw new Error('kod üretilemedi');
}

/** Karşı tarafa işlem; ulaşılamazsa onarım listesine. */
async function tell(env: SocialEnv, s: SocialData, id: string, op: PeerOp): Promise<PeerReply | null> {
  try {
    return await env.peer(id, op);
  } catch {
    s.fix = [...s.fix.filter((f) => f.id !== id), { id, op }].slice(-50);
    return null;
  }
}

/** İstemciye giden görünüm: hesap kimlikleri yok, yalnız ref. */
export function socialView(s: SocialData) {
  return {
    code: s.code,
    friends: s.friends.map((f) => ({ ref: f.ref, since: f.since, card: f.card })),
    incoming: s.incoming.map((r) => ({ ref: r.ref, at: r.at, card: r.card })),
    outgoing: s.outgoing.map((r) => ({ ref: r.ref, at: r.at, card: r.card })),
    hidden: s.hidden,
    noInvites: s.noInvites,
    limits: { friends: SOCIAL_LIMITS.friends, requestsPerDay: SOCIAL_LIMITS.requestsPerDay },
  };
}
export type SocialView = ReturnType<typeof socialView>;

/**
 * Kimliği doğrulanmış arkadaşlık işlemi. `selfId` jetondaki kimlik (kayıt o kimliğin deposunda;
 * anahtar doğrulanır). Karşı tarafla konuşurken kayıt yeniden okunur ki arada gelen yazmalar ezilmesin.
 */
export async function friendsRequest(
  store: AccountStore,
  selfId: string,
  secret: string,
  op: FriendsOp,
  body: unknown,
  env: SocialEnv,
  auth: (rec: AccountRecord, secret: string) => Promise<boolean>,
  now = Date.now(),
): Promise<ApiResult> {
  const rec0 = await store.load();
  if (!rec0 || !(await auth(rec0, secret))) return err(401, 'Hesap bulunamadı.');
  let s = pruneSocial(socialOf(rec0), now);
  const b = (body ?? {}) as Record<string, unknown>;
  const commit = async () => {
    const cur = (await store.load()) ?? rec0;
    await store.save({ ...cur, social: s });
  };

  if (!s.code) {
    s.code = await claimNewCode(env, selfId);
    await commit();
  }

  switch (op) {
    case 'list': {
      // önceki işlemlerde karşı tarafa ulaşamayanlar: birkaçını yeniden dene
      if (s.fix.length) {
        const tryNow = s.fix.slice(0, SOCIAL_LIMITS.fixPerList);
        s.fix = s.fix.slice(SOCIAL_LIMITS.fixPerList);
        for (const f of tryNow) await tell(env, s, f.id, f.op);
        await commit();
      }
      return ok(socialView(s));
    }
    case 'request': {
      const fails = now - s.codeFails.since < SOCIAL_LIMITS.codeLockMs ? s.codeFails : { count: 0, since: now };
      if (fails.count >= SOCIAL_LIMITS.codeFails) return err(429, 'Çok fazla yanlış kod denendi — bir saat sonra tekrar dene.');
      const code = normalizeFriendCode(String(b.code ?? ''));
      const target = isFriendCode(code) ? await env.codes.lookup(code) : null;
      if (!target || target === selfId) {
        if (target !== selfId) {
          s.codeFails = { count: fails.count + 1, since: fails.since };
          await commit();
          return err(404, 'Bu kodla bir oyuncu bulunamadı.');
        }
        return err(400, 'Bu senin kendi kodun.');
      }
      if (s.blocked.includes(target)) return err(409, 'Bu oyuncuyu engelledin.');
      if (s.friends.some((f) => f.id === target)) return ok({ state: 'friends' });
      if (s.outgoing.some((r) => r.id === target)) return ok({ state: 'sent' });
      if (s.friends.length >= SOCIAL_LIMITS.friends) return err(409, `En çok ${SOCIAL_LIMITS.friends} arkadaşın olabilir.`);
      if (s.outgoing.length >= SOCIAL_LIMITS.outgoing) return err(429, 'Bekleyen isteklerin çok — biraz bekle ya da geri çek.');
      const sent = s.sent.day === dayOf(now) ? s.sent : { day: dayOf(now), n: 0 };
      if (sent.n >= SOCIAL_LIMITS.requestsPerDay) return err(429, `Günde en çok ${SOCIAL_LIMITS.requestsPerDay} istek gönderebilirsin.`);
      if ((rec0.card?.games ?? 0) < 1 && !isTesterRecord(rec0)) return err(403, 'İstek göndermek için önce bir oyun bitir.');
      const ref = newRef();
      const reply = await env.peer(target, { k: 'req', from: selfId, ref, card: rec0.card ?? null }).catch(() => null);
      if (!reply) return err(503, 'Şu an gönderilemedi — biraz sonra tekrar dene.');
      s.sent = { day: sent.day, n: sent.n + 1 };
      s.codeFails = { count: 0, since: 0 };
      if ((reply.r === 'mutual' || reply.r === 'friends') && reply.ref) {
        s.incoming = without(s.incoming, target);
        s.friends = [...without(s.friends, target), { id: target, ref: reply.ref, since: now, card: reply.card ?? null }];
        await commit();
        return ok({ state: 'friends', ref: reply.ref });
      }
      // 'ok' ya da 'quiet': gönderen farkı bilmez (§K8 ret/engel söylenmez)
      s.outgoing = [...without(s.outgoing, target), { id: target, ref, at: now, card: reply.card ?? null }];
      await commit();
      return ok({ state: 'sent', ref });
    }
    case 'respond': {
      const req = s.incoming.find((r) => r.ref === b.ref);
      if (!req) return err(404, 'İstek bulunamadı.');
      s.incoming = without(s.incoming, req.id);
      if (b.accept !== true) {
        s.rejected = [...without(s.rejected as { id: string; at: number }[], req.id), { id: req.id, at: now }];
        await commit();
        return ok();
      }
      if (s.friends.length >= SOCIAL_LIMITS.friends) return err(409, `En çok ${SOCIAL_LIMITS.friends} arkadaşın olabilir.`);
      const reply = await tell(env, s, req.id, { k: 'accept', from: selfId, ref: req.ref, card: rec0.card ?? null });
      if (reply?.r === 'gone') {
        await commit();
        return err(410, 'Bu istek geri çekilmiş.');
      }
      s.friends = [...without(s.friends, req.id), { id: req.id, ref: req.ref, since: now, card: reply?.card ?? req.card }];
      await commit();
      return ok({ ref: req.ref });
    }
    case 'withdraw': {
      const req = s.outgoing.find((r) => r.ref === b.ref);
      if (!req) return ok();
      s.outgoing = without(s.outgoing, req.id);
      await tell(env, s, req.id, { k: 'withdraw', from: selfId });
      await commit();
      return ok();
    }
    case 'remove': {
      const f = s.friends.find((x) => x.ref === b.ref);
      if (!f) return ok();
      s.friends = without(s.friends, f.id);
      await tell(env, s, f.id, { k: 'remove', from: selfId });
      await commit();
      return ok();
    }
    case 'block': {
      const hit = [...s.friends, ...s.incoming, ...s.outgoing].find((x) => x.ref === b.ref);
      if (!hit) return err(404, 'Oyuncu bulunamadı.');
      s.friends = without(s.friends, hit.id);
      s.incoming = without(s.incoming, hit.id);
      s.outgoing = without(s.outgoing, hit.id);
      s.blocked = [...s.blocked.filter((x) => x !== hit.id), hit.id].slice(-SOCIAL_LIMITS.blocked);
      await tell(env, s, hit.id, { k: 'block', from: selfId });
      await commit();
      return ok();
    }
    case 'code': {
      const old = s.code;
      s.code = await claimNewCode(env, selfId);
      await commit();
      await env.codes.release(old, selfId).catch(() => {});
      return ok({ code: s.code });
    }
    case 'settings': {
      if (typeof b.hidden === 'boolean') s.hidden = b.hidden;
      if (typeof b.noInvites === 'boolean') s.noInvites = b.noInvites;
      await commit();
      return ok({ hidden: s.hidden, noInvites: s.noInvites });
    }
  }
}

/** Hesap silinmeden önce: arkadaşlara / isteklere haber ver, kodu bırak (hata olsa da silme sürer). */
export async function socialCleanup(rec: AccountRecord, selfId: string, env: SocialEnv): Promise<void> {
  if (!rec.social) return;
  const s = socialOf(rec);
  const ids = new Set([...s.friends, ...s.incoming, ...s.outgoing].map((x) => x.id));
  await Promise.all([...ids].map((id) => env.peer(id, { k: 'deleted', from: selfId }).catch(() => null)));
  if (s.code) await env.codes.release(s.code, selfId).catch(() => {});
}

/** Çevrimiçi durumu için (PresenceDO): arkadaşlar (kimlik + ortak ref), ayarlar, kart. */
export interface PresenceInfo {
  id: string;
  friends: { id: string; ref: string }[];
  hidden: boolean;
  noInvites: boolean;
  card: PublicCard | null;
}

export function presenceInfo(rec: AccountRecord, id: string): PresenceInfo {
  const s = socialOf(rec);
  return { id, friends: s.friends.map((f) => ({ id: f.id, ref: f.ref })), hidden: s.hidden, noInvites: s.noInvites, card: rec.card ?? null };
}

/** HTTP yolu → arkadaşlık işlemi (yoksa null). */
export function friendsOpOf(method: string, path: string): FriendsOp | null {
  if (path === '/v1/friends' && method === 'GET') return 'list';
  const m = /^\/v1\/friends\/(request|respond|withdraw|remove|block|code|settings)$/.exec(path);
  return m && method === 'POST' ? (m[1] as FriendsOp) : null;
}

/** Bellekte kod dizini (yerel sunucu ve testler). */
export function memoryCodes() {
  const map = new Map<string, string>();
  return {
    map,
    claim: async (code: string, id: string) => {
      if (map.has(code)) return false;
      map.set(code, id);
      return true;
    },
    lookup: async (code: string) => map.get(code) ?? null,
    release: async (code: string, id: string) => {
      if (map.get(code) === id) map.delete(code);
    },
  };
}
