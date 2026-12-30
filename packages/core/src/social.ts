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
 *   POST /v1/friends/request  { code } | { name } → { state: 'sent' | 'friends', card? }
 *        (name: oyun adıyla, §61; code: davet bağlantısı `?davet=` / eski `?arkadas=`)
 *   POST /v1/friends/respond  { ref, accept } → { ok }
 *   POST /v1/friends/withdraw { ref }         → { ok }  (gönderdiğin isteği geri çek)
 *   POST /v1/friends/remove   { ref }         → { ok }
 *   POST /v1/friends/block    { ref }         → { ok }
 *   POST /v1/friends/code                     → { code } (yenile)
 *   POST /v1/friends/settings { hidden?, noInvites?, byName? } → { ok }
 *
 * §61 Faz A: arkadaş kodu ekranda gösterilmez; aynı kod hesabın davet anahtarıdır (`?davet=KOD`,
 * yenilenebilir). Ad değişince kart arkadaşlara parça parça iletilir (`push`, DO alarmı).
 */
import type { SeriAlan } from './seri';
import type { AccountRecord, AccountStore, ApiResult } from './account';
import { isTesterRecord } from './spectate';
import { kadroHesabi } from './kadro';
import { nameKey } from './nametext';
import { cleanAvatar } from './yuzler';
import { applyHazir, pruneHazir } from './hazirmesaj';
import { applyRefDone, applyRefJoin, forgetReferral, refDoneReply, referralView } from './referral';

/** Herkese açık oyuncu özeti (profil yazılırken istemcinin gönderdiği; sunucu temizler). */
export interface PublicCard extends SeriAlan {
  name: string;
  avatar?: string;
  color?: number;
  level: number;
  badges: number;
  games: number;
  wins: number;
  /** Çift okey rozetinin bittiği an; yalnız sunucu yazar. Eski kopyada kalmış olabilir: geçtiyse gösterilmez. */
  ciftOkey?: number;
  /** Rozet Çift Eli'nde kazanıldı (mor çerçeve): o rozetin bitiş anı; yalnız sunucu yazar. */
  ciftOkeyMor?: number;
}

export interface FriendEntry {
  id: string;
  ref: string;
  since: number;
  card: PublicCard | null;
  /** Arkadaş adını değiştirdi: 14 gün "eski adı" görünür (§61). */
  prev?: { name: string; until: number };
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
  /** Beni engelleyenler: yalnız hesabım silinince onların listesinden çıkmak için; hiçbir yanıta yazılmaz. */
  engelleyen?: string[];
  /** Eski engellerden karşı tarafa henüz bildirilmeyenler (yoksa kuyruk hiç kurulmadı). */
  engelKuyruk?: string[];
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
  /** Adla istek alma (§61 A-4; varsayılan açık). */
  noByName: boolean;
  /** Adla ekleme denemeleri (saatlik; toplu ad taramasına karşı). */
  nameTries: { count: number; since: number };
  /** Kartımı (ad değişti) iletilecek hesaplar; DO alarmıyla parça parça. */
  push?: { self: string; ids: string[]; prev: string | null };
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
  /** Adla ekleme: hesap başına saatte (§61). */
  nameTries: 30,
  nameTryMs: 60 * 60_000,
  /** Arkadaş listesinde "eski adı" süresi. */
  prevNameMs: 14 * 24 * 60 * 60_000,
  /** Kart iletimi: bir alarmda en çok (Workers Free: çağrı başına 50 alt istek). */
  pushBatch: 20,
  /** Hesap silinirken aynı çağrıda haber verilen en çok hesap (alt istek sınırı); kalanlar silmeKalan ile parça parça. */
  cleanupPeers: 30,
  /** Haber verilemeyen hesaplar en çok bu kadar tur denenir. */
  silmeTur: 24,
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
  const avatar = cleanAvatar(o.avatar);
  if (avatar) card.avatar = avatar;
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
    noByName: false,
    nameTries: { count: 0, since: 0 },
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
  | { k: 'req'; from: string; ref: string; card: PublicCard | null; via?: 'code' | 'name' }
  | { k: 'accept'; from: string; ref: string; card: PublicCard | null }
  | { k: 'withdraw'; from: string }
  | { k: 'remove'; from: string }
  | { k: 'block'; from: string }
  /** Hesap silindi: bu kayıttaki bütün izleri çıkar. `ad`: silinen hesabın adı. */
  | { k: 'deleted'; from: string; ad?: string }
  /** Arkadaşın kartı değişti (ad / görünüm); prev: eski ad (ad değiştiyse). */
  | { k: 'card'; from: string; card: PublicCard | null; prev?: string | null }
  /** Ad dizini: bu hesabın adı daha eski bir hesaba geçti (§61 A-2). */
  | { k: 'nameLost'; key: string }
  /** §61 Faz B: davet bağlantısıyla yeni hesap geldi (davet edenin kaydına; arkadaşlık + bekleyen davet). */
  | { k: 'refJoin'; from: string; ref: string; card: PublicCard | null }
  /** §61 Faz B: davetle gelen koşulu tamamladı (davet edene; ödül + tavanlar orada). ip: gelenin ağ özeti. */
  | { k: 'refDone'; from: string; card: PublicCard | null; ip?: string }
  /** Hazır mesaj (hazirmesaj.ts). */
  | { k: 'hazir'; from: string; ref: string; m: string; key: string; at: number };

export interface PeerReply {
  /**
   * req: 'ok' istek bırakıldı · 'mutual' karşı taraf zaten istek göndermişti, artık arkadaşsınız ·
   * 'friends' zaten arkadaşsınız · 'quiet' sessizce düştü (engel, yakın ret, dolu ya da hesap yok).
   * 'noname' adla istek kapalı (§61; engel yine 'quiet').
   * accept: 'ok' · 'gone' (istek geri çekilmiş). Diğerleri: 'ok'.
   * hazir: 'ok' · 'quiet' arkadaş değil · 'off' mesaj almıyor.
   * refDone (§61 Faz B): 'ok' ödendi · 'wait' sonra yeniden sor · 'quiet' toplam tavan · 'gone' hesap yok.
   */
  r: 'ok' | 'mutual' | 'friends' | 'quiet' | 'gone' | 'noname' | 'wait' | 'off';
  /** mutual / friends: iki tarafın kullanacağı ref. */
  ref?: string;
  /** Karşı tarafın kartı (gönderdiklerin listesinde ad görünsün). */
  card?: PublicCard | null;
}

const without = <T extends { id: string }>(a: T[], id: string) => a.filter((x) => x.id !== id);

/** Karşı tarafın kaydına işlemi uygular. Hesap yoksa (silinmiş) 'quiet'. */
export async function applyPeerOp(store: AccountStore, op: PeerOp, now = Date.now()): Promise<PeerReply> {
  if (op.k === 'refJoin') return applyRefJoin(store, op, now);
  if (op.k === 'refDone') return refDoneReply(await applyRefDone(store, op, now));
  if (op.k === 'hazir') return applyHazir(store, op, now);
  const rec = await store.load();
  if (!rec) return { r: 'quiet' };
  const s = pruneSocial(socialOf(rec), now);
  const me = rec.card ?? null;
  const save = (next: SocialData) => store.save(pruneHazir({ ...rec, social: next }, now));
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
      if (op.via === 'name' && s.noByName) return { r: 'noname' };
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
      await save({
        ...s,
        friends: without(s.friends, op.from),
        incoming: without(s.incoming, op.from),
        outgoing: without(s.outgoing, op.from),
        ...(op.k === 'block' ? { engelleyen: [...(s.engelleyen ?? []).filter((x) => x !== op.from), op.from].slice(-SOCIAL_LIMITS.blocked) } : {}),
      });
      return { r: 'ok' };
    case 'deleted': {
      const drop = (a: string[]) => a.filter((x) => x !== op.from);
      const referral = forgetReferral(rec.referral, op.from, op.ad, now);
      const next: AccountRecord = {
        ...rec,
        social: {
          ...s,
          friends: without(s.friends, op.from),
          incoming: without(s.incoming, op.from),
          outgoing: without(s.outgoing, op.from),
          rejected: without(s.rejected, op.from),
          blocked: drop(s.blocked),
          ...(s.engelleyen ? { engelleyen: drop(s.engelleyen) } : {}),
          ...(s.engelKuyruk ? { engelKuyruk: drop(s.engelKuyruk) } : {}),
          fix: without(s.fix, op.from),
          ...(s.push ? { push: { ...s.push, ids: drop(s.push.ids) } } : {}),
        },
        ...(referral ? { referral } : {}),
      };
      // silinen arkadaşla hazır mesajlar da düşer
      await store.save(pruneHazir(next, now));
      return { r: 'ok' };
    }
    case 'card': {
      const card = op.card;
      let hit = false;
      const upd = <T extends { id: string; card: PublicCard | null }>(a: T[]) =>
        a.map((x) => {
          if (x.id !== op.from) return x;
          hit = true;
          return { ...x, card };
        });
      const friends = upd(s.friends).map((f) =>
        f.id === op.from && op.prev && card && nameKey(op.prev) !== nameKey(card.name)
          ? { ...f, prev: { name: op.prev, until: now + SOCIAL_LIMITS.prevNameMs } }
          : f,
      );
      const incoming = upd(s.incoming);
      const outgoing = upd(s.outgoing);
      if (hit) await save({ ...s, friends, incoming, outgoing });
      return { r: 'ok' };
    }
    case 'nameLost': {
      if (rec.nameReg?.key !== op.key) return { r: 'ok' };
      await store.save({ ...rec, nameReg: undefined, nameLost: op.key });
      return { r: 'ok' };
    }
  }
}

// ------------------------------------------------------------------ hesabın kendi işlemleri

/** Ad dizini kaydı (anahtar başına; §61). owner null: ad bırakıldı, `until`e kadar `prev` dışında kimseye verilmez. */
export interface NameIndexRec {
  owner: string | null;
  /** Sahibin hesap açılış zamanı (çakışmada eski hesap kazanır). */
  created: number;
  display: string;
  prev?: string;
  until?: number;
}

export type NameClaim = { r: 'ok' } | { r: 'taken' } | { r: 'stolen'; loser: string };

export interface NamesEnv {
  /** legacy: Faz A'dan önce seçilmiş ad (çakışmada eski hesap kazanır). */
  claim(key: string, a: { id: string; created: number; display: string; legacy: boolean }): Promise<NameClaim>;
  lookup(key: string): Promise<NameIndexRec | null>;
  /** Sahibi olmayan ama Maç Ara'da görünen adın kartı (kadroAd.ts): gelen istek yanıtsız kalır. Ad alınmasını engellemez. */
  ayrilmis?(key: string): Promise<PublicCard | null>;
  /** Ad bu hesabınsa bırakılır (30 gün kimseye verilmez). */
  release(key: string, id: string): Promise<void>;
  /** N40: kayıt bu hesabınsa (ya da bu hesaptan yeni bırakıldıysa) tamamen kaldırılır; ad hemen alınabilir. */
  drop?(key: string, id: string): Promise<void>;
}

/** Alıcının listesine düşen istek (socialView'daki `incoming` satırı gibi; hesap kimliği yok, `at` birkaç ms farklı olabilir). */
export interface RequestNotice {
  ref: string;
  at: number;
  card: PublicCard | null;
  /** Oyunun yapımcısı (§64). */
  owner?: true;
}

export interface SocialEnv {
  /** Yeni istek alıcının kaydına yazıldı: bağlıysa hemen haber ver. Yalnız gerçekten bırakılan istekte çağrılır; sonucu beklenmez. */
  notify?: (to: string, from: string, n: RequestNotice) => void | Promise<void>;
  /** Karşı hesabın nesnesinde işlemi uygular (Worker'da RPC). */
  peer(id: string, op: PeerOp): Promise<PeerReply>;
  /** Ad dizini (§61; yoksa adla ekleme kapalı). */
  names?: NamesEnv;
  /** Kart iletimi kuyruğa girdi: iletimi başlat (Worker'da DO alarmı). */
  schedule?: () => void | Promise<void>;
  /** Oyunun yapımcısının hesapları (§64; OWNER_IDS): listede `owner` işaretini yalnız sunucu koyar. */
  owners?: readonly string[];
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
export function socialView(s: SocialData, now = Date.now(), owners: readonly string[] = []) {
  // §64: yapımcı işareti kartın içinde değil, sunucunun kimlikten baktığı ayrı alan (istemci kartı yazamaz)
  const own = (id: string): { owner?: true } => (owners.includes(id) ? { owner: true } : {});
  return {
    code: s.code,
    friends: s.friends.map((f) => ({ ref: f.ref, since: f.since, card: f.card, ...(f.prev && f.prev.until > now ? { prev: f.prev.name } : {}), ...own(f.id) })),
    incoming: s.incoming.map((r) => ({ ref: r.ref, at: r.at, card: r.card, ...own(r.id) })),
    outgoing: s.outgoing.map((r) => ({ ref: r.ref, at: r.at, card: r.card, ...own(r.id) })),
    hidden: s.hidden,
    noInvites: s.noInvites,
    byName: !s.noByName,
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
    await store.save(pruneHazir({ ...cur, social: s }, now));
  };

  if (!s.code) {
    s.code = await claimNewCode(env, selfId);
    await commit();
  }

  switch (op) {
    case 'list': {
      // eski engeller: karşı hesap silinince bu listeden çıkabilsin diye bir kez, parça parça bildirilir (engellenene söylenmez)
      if (s.blocked.length && !s.engelKuyruk) s.engelKuyruk = [...s.blocked];
      if (s.engelKuyruk?.length) {
        const part = s.engelKuyruk.slice(0, SOCIAL_LIMITS.fixPerList);
        for (const id of part) {
          const r = await env.peer(id, { k: 'block', from: selfId }).catch(() => null);
          if (!r) continue; // ulaşılamadı: kuyrukta kalır
          s.engelKuyruk = s.engelKuyruk.filter((x) => x !== id);
          // engellenen hesap artık yok: kimliği listede kalmasın
          if (r.r === 'quiet') s.blocked = s.blocked.filter((x) => x !== id);
        }
        await commit();
      }
      // önceki işlemlerde karşı tarafa ulaşamayanlar: birkaçını yeniden dene
      if (s.fix.length) {
        const tryNow = s.fix.slice(0, SOCIAL_LIMITS.fixPerList);
        s.fix = s.fix.slice(SOCIAL_LIMITS.fixPerList);
        for (const f of tryNow) await tell(env, s, f.id, f.op);
        await commit();
      }
      // §61 Faz B: davet bölümü (aylık sayaç, bekleyen davetler; davetle geldiysen davet eden ve ilerleme)
      return ok({ ...socialView(s, now, env.owners), referral: referralView((await store.load()) ?? rec0, now) });
    }
    case 'request': {
      // §61: oyun adıyla (anahtar: Türkçe harf / büyük-küçük / boşluk farkı yok) ya da davet koduyla
      const byName = typeof b.name === 'string';
      let target: string | null = null;
      let ayrilmis: PublicCard | null = null;
      if (byName) {
        const tries = now - s.nameTries.since < SOCIAL_LIMITS.nameTryMs ? s.nameTries : { count: 0, since: now };
        if (tries.count >= SOCIAL_LIMITS.nameTries) return err(429, 'Çok fazla ad denedin, biraz sonra yeniden dene.');
        s.nameTries = { count: tries.count + 1, since: tries.since };
        const key = nameKey(String(b.name).slice(0, 40));
        const hit = key.length >= 2 && env.names ? await env.names.lookup(key) : null;
        target = hit?.owner ?? null;
        if (!target) ayrilmis = (await env.names?.ayrilmis?.(key).catch(() => null)) ?? null;
        if (ayrilmis) target = kadroHesabi(ayrilmis.name);
        if (!target) {
          await commit();
          return err(404, 'Bu adla oyuncu yok · adı tam yaz (büyük/küçük harf, boşluk fark etmez)');
        }
        if (target === selfId) {
          await commit();
          return err(400, 'Bu senin adın.');
        }
      } else {
        const fails = now - s.codeFails.since < SOCIAL_LIMITS.codeLockMs ? s.codeFails : { count: 0, since: now };
        if (fails.count >= SOCIAL_LIMITS.codeFails) return err(429, 'Çok fazla yanlış kod denedin, bir saat sonra yeniden dene.');
        const code = normalizeFriendCode(String(b.code ?? ''));
        target = isFriendCode(code) ? await env.codes.lookup(code) : null;
        if (!target || target === selfId) {
          if (target !== selfId) {
            s.codeFails = { count: fails.count + 1, since: fails.since };
            await commit();
            return err(404, 'Bu bağlantının sahibi bulunamadı (bağlantı yenilenmiş olabilir).');
          }
          return err(400, 'Bu senin kendi davet bağlantın.');
        }
      }
      const save = async (r: ApiResult) => (byName && (await commit()), r);
      if (s.blocked.includes(target)) return save(err(409, 'Bu oyuncuyu engelledin.'));
      const known = s.friends.find((f) => f.id === target);
      if (known) return save(ok({ state: 'friends', card: known.card }));
      const pending = s.outgoing.find((r) => r.id === target);
      if (pending) return save(ok({ state: 'sent', card: pending.card }));
      if (s.friends.length >= SOCIAL_LIMITS.friends) return save(err(409, `En çok ${SOCIAL_LIMITS.friends} arkadaşın olabilir.`));
      if (s.outgoing.length >= SOCIAL_LIMITS.outgoing) return save(err(429, 'Bekleyen isteklerin çok, biraz bekle ya da geri çek.'));
      const sent = s.sent.day === dayOf(now) ? s.sent : { day: dayOf(now), n: 0 };
      if (sent.n >= SOCIAL_LIMITS.requestsPerDay) return save(err(429, `Günde en çok ${SOCIAL_LIMITS.requestsPerDay} istek gönderebilirsin.`));
      if ((rec0.card?.games ?? 0) < 1 && !isTesterRecord(rec0)) return save(err(403, 'İstek göndermek için önce bir oyun bitir.'));
      const ref = newRef();
      const reply: PeerReply | null = ayrilmis ? { r: 'quiet', card: ayrilmis } : await env.peer(target, { k: 'req', from: selfId, ref, card: rec0.card ?? null, via: byName ? 'name' : 'code' }).catch(() => null);
      if (!reply) return save(err(503, 'Şu an gönderilemedi, biraz sonra yeniden dene.'));
      if (reply.r === 'noname') return save(err(403, 'Bu oyuncu adla istek almıyor · davet bağlantısı iste'));
      s.sent = { day: sent.day, n: sent.n + 1 };
      if (!byName) s.codeFails = { count: 0, since: 0 };
      if ((reply.r === 'mutual' || reply.r === 'friends') && reply.ref) {
        s.incoming = without(s.incoming, target);
        s.friends = [...without(s.friends, target), { id: target, ref: reply.ref, since: now, card: reply.card ?? null }];
        await commit();
        return ok({ state: 'friends', ref: reply.ref, card: reply.card ?? null });
      }
      // 'ok' ya da 'quiet': gönderen farkı bilmez (§K8 ret/engel söylenmez)
      s.outgoing = [...without(s.outgoing, target), { id: target, ref, at: now, card: reply.card ?? null }];
      await commit();
      // kayıttan sonra (alıcı hemen kabul edebilir) ve beklemeden: gönderenin yanıtı her durumda aynıdır
      if (reply.r === 'ok') {
        const n: RequestNotice = { ref, at: now, card: rec0.card ?? null, ...(env.owners?.includes(selfId) ? { owner: true } : {}) };
        void Promise.resolve()
          .then(() => env.notify?.(target, selfId, n))
          .catch(() => {});
      }
      return ok({ state: 'sent', ref, card: reply.card ?? null });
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
      // eski engel kuyruğu daha kurulmadıysa bu engel ona eklenip ikinci kez bildirilmesin
      s.engelKuyruk ??= s.blocked.filter((x) => x !== hit.id);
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
      if (typeof b.byName === 'boolean') s.noByName = !b.byName;
      await commit();
      return ok({ hidden: s.hidden, noInvites: s.noInvites, byName: !s.noByName });
    }
  }
}

/**
 * Hesap silinmeden önce: arkadaşlara / isteklere haber ver, kodu ve oyun adını bırak (hata olsa da
 * silme sürer). Aynı çağrıda sınırlı sayıda hesaba haber verilir (Workers Free alt istek sınırı); kalanlar
 * döner, çağıran `silmeParca` ile bitirir. Kimliğimin durduğu bütün hesaplar: arkadaşlar, istekler, davetler,
 * iki yönde engeller.
 */
export async function socialCleanup(rec: AccountRecord, selfId: string, env: SocialEnv): Promise<SilmeKalan | null> {
  if (rec.nameReg && env.names) await env.names.release(rec.nameReg.key, selfId).catch(() => {});
  if (rec.nameFree && rec.nameFree !== rec.nameReg?.key && env.names) await env.names.release(rec.nameFree, selfId).catch(() => {});
  const s = socialOf(rec);
  const r = rec.referral;
  // önce beni görenler (arkadaşlar, istekler), sonra yalnız kimliğimi tutanlar
  const ids = [
    ...new Set([
      ...[...s.friends, ...s.incoming, ...s.outgoing].map((x) => x.id),
      ...(r?.by ? [r.by.id] : []),
      ...[...(r?.pending ?? []), ...(r?.paid ?? [])].map((x) => x.id),
      ...(s.engelleyen ?? []),
      ...s.blocked,
      ...s.fix.map((x) => x.id),
    ]),
  ].filter((id) => id && id !== selfId);
  const ad = rec.nameReg?.display ?? rec.card?.name;
  const kalan = ids.length ? await silmeParca({ self: selfId, ...(ad ? { ad } : {}), ids, tur: 0 }, env, SOCIAL_LIMITS.cleanupPeers) : null;
  if (s.code) await env.codes.release(s.code, selfId).catch(() => {});
  return kalan;
}

/** Silinen hesabın henüz haber verilemeyen karşı hesapları. */
export interface SilmeKalan {
  self: string;
  ad?: string;
  ids: string[];
  /** Hiç kimseye ulaşılamayan tur sayısı. */
  tur: number;
}

/** Bir parçaya haber verir; ulaşılamayanlar sona kalır. Kalan yoksa ya da denemeler bittiyse null. */
export async function silmeParca(k: SilmeKalan, env: Pick<SocialEnv, 'peer'>, batch: number = SOCIAL_LIMITS.pushBatch): Promise<SilmeKalan | null> {
  const part = k.ids.slice(0, batch);
  const lost = (await Promise.all(part.map((id) => env.peer(id, { k: 'deleted', from: k.self, ...(k.ad ? { ad: k.ad } : {}) }).then(() => null, () => id)))).filter((x): x is string => x !== null);
  const ids = [...k.ids.slice(batch), ...lost];
  const tur = lost.length === part.length ? k.tur + 1 : k.tur;
  return ids.length && tur < SOCIAL_LIMITS.silmeTur ? { ...k, ids, tur } : null;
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
