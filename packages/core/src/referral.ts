/**
 * Davet (referans) ödülü (İstişare §61 Faz B; kararlar A-6). Sunucudan bağımsız saf mantık: Worker
 * (AccountDO) ve yerel Node sunucusu aynı işleyiciyi kullanır.
 *
 * - Davetle gelen: davet bağlantısını (`?davet=KOD`) açan YENİ hesap (hesap en çok 7 günlük). Bağlantıyı
 *   açınca iki hesap arkadaş olur, davet edenin kaydına "bekleyen davet" yazılır.
 * - Koşul: davetle gelen 3 online oyun bitirir. Online oyunun sonu sunucuda kesin (oda): bitişte koltuğu
 *   insan olan ve hesabı doğrulanmış her oyuncunun sayacı bir artar. Bot masası istemcide, sayılmaz.
 * - Ödül: davet eden +200 KP, gelen +100 KP. Davet eden başına ayda 10, toplam 50 ödüllü davet; aynı ağdan
 *   (IP özeti) gelen davetler ayda 2. Davet edenin hesabı en az 7 günlük ve en az 3 online oyun bitirmiş olmalı.
 *   Davet eden henüz uygun değilse ya da aylık hakkı dolduysa ödül bekler (gelen her online oyunda yeniden
 *   sorulur, 60 gün boyunca).
 * - Teslim: KP cihazda tutulduğu için ödül hesaba "bekleyen ödül" olarak yazılır. İstemci profil okumasında
 *   alır, bir kez uygular, kimliğiyle onaylar (`/v1/referral/ack`).
 *
 * Uç noktalar (JSON, Authorization: Bearer id.anahtar):
 *   POST /v1/referral/claim { code } → { state: 'joined', name, need, kp } · 403 { reason: 'old' } · 409 { reason: 'already' }
 *   POST /v1/referral/ack   { ids }  → { ok }
 *   GET  /v1/profile                 → … grants: [{ id, kp, text }]  (bekleyen ödüller)
 *   GET  /v1/friends                 → … referral: ReferralView
 */
import { type AccountRecord, type AccountStore, type ApiResult, bumpCount, sha256Hex } from './account';
import { adin } from './tiles';
import { addOkeyMail, type OkeyMail } from './posta';
import { type OdulOyunu, type OdulSinir, odulSay } from './odulSinir';
import { KOPUK_KAPSAM } from './kopukOdul';
import { type BitenSayi, sayiEkle } from './oyunSayi';
import { applySeri, seriCard, type SeriOyunu } from './seri';
import { ciftOkeyCard, ciftOkeyEnd } from './ciftOkey';
import { applyMasaGame, type MasaGame } from './masa';
import { type PeerOp, type PeerReply, type SocialEnv, isFriendCode, newRef, normalizeFriendCode, pruneSocial, socialOf, SOCIAL_LIMITS } from './social';
import { applyPassGame, passOf, trDayNum, type PassGame } from './pass';

const DAY = 86_400_000;

export const REFERRAL = {
  /** Davet edene. */
  inviterKp: 200,
  /** Davetle gelene. */
  inviteeKp: 100,
  /** Davetle gelenin bitirmesi gereken online oyun. */
  games: 3,
  /** Davetle gelen hesap en çok bu kadar eski olabilir (bağlantıyı açtığında). */
  newAccountMs: 7 * DAY,
  /** Davet eden: en az bu kadar eski hesap ve bu kadar online oyun. */
  inviterMinAgeMs: 7 * DAY,
  inviterMinGames: 3,
  /** Davet eden başına ödüllü davet: ayda / toplam. */
  perMonth: 10,
  total: 50,
  /** Aynı ağdan (IP özeti) gelen ödüllü davet, davet eden başına ayda. */
  perIpMonth: 2,
  /** Davetle gelen ödülü bu süre içinde hak etmeli (bağlantıyı açtığı andan). */
  windowMs: 60 * DAY,
  /** Sonuçlanan davette karşı hesabın kimliği bu süre sonunda silinir; davet yalnız sayı olarak kalır. */
  izMs: 90 * DAY,
  /** Bekleyen davet listesi (davet eden) ve bekleyen ödül sınırı (toplam ödüllü davetten büyük: hiçbiri düşmez). */
  maxPending: 50,
  maxGrants: 60,
} as const;

/** Bekleyen ödül (istemci bir kez uygular, kimliğiyle onaylar). */
export interface Grant {
  id: string;
  kp: number;
  text: string;
  at: number;
  /** Metinde adı geçen hesap (o hesap silinince ad çıkarılır). */
  from?: string;
  /** Posta kutusunda AL'a basıldı (bkz. posta.ts); fiş kapanınca kayıttan çıkar. */
  taken?: number;
}

export interface ReferralData {
  /** Sunucunun saydığı biten online oyunlar (§61 Faz B'den sonra). */
  online: number;
  /** Bu hesap davetle geldi: davet eden, ne zaman, gelenin ağ özeti, davet edenin adı (gösterim). */
  by?: { id: string; at: number; ip?: string; name?: string };
  /** Davetin sonucu (gelen tarafı): ödendi / toplam tavan / süre doldu / davet eden yok. */
  done?: { r: 'paid' | 'cap' | 'expired' | 'gone'; at: number };
  /** Davet eden tarafı: bağlantısıyla gelip henüz ödül hak etmemiş hesaplar. */
  pending?: { id: string; at: number }[];
  /** Davet eden tarafı: ödüllü davetler (en çok `total`). Kimlik boşsa: hesap silindi ya da süre doldu, yalnız sayılır. */
  paid?: { id: string; at: number; ip?: string }[];
  grants?: Grant[];
}

export function referralOf(rec: AccountRecord): ReferralData {
  return { online: 0, ...(rec.referral ?? {}) };
}

/** UTC ay anahtarı (ör. 2026-12). */
export function monthOf(t: number): string {
  return new Date(t).toISOString().slice(0, 7);
}

/** Ağ (IP) özeti: adres saklanmaz, yalnız kısa özet. */
export async function ipDigest(ip: string | null | undefined): Promise<string | undefined> {
  if (!ip) return undefined;
  return (await sha256Hex(`kut-ref-ip:${ip}`)).slice(0, 16);
}

const err = (status: number, message: string, extra: Record<string, unknown> = {}): ApiResult => ({ status, body: { error: message, ...extra } });

/** İstemciye giden bekleyen ödüller. */
export function grantsView(rec: AccountRecord): { id: string; kp: number; text: string }[] {
  return (rec.referral?.grants ?? []).map((g) => ({ id: g.id, kp: g.kp, text: g.text }));
}

const INVITED = 'Davet ettiğin oyuncu';
const inviterText = (who: string) => `Davetin tamamlandı: ${who} ${REFERRAL.games} online oyun bitirdi`;
const inviteeText = (who?: string) => `Hoş geldin ödülün: ${who ? `${adin(who)} davetiyle` : 'davetle'} geldin ve ${REFERRAL.games} online oyun bitirdin`;
/** Eskiden yazılmış ödüllerdeki metin: yalnız hesap silinince adı bulup çıkarmak için. */
const inviteeTextEski = (who: string) => `Davet tamamlandı: ${who} ile ${REFERRAL.games} online oyun · hoş geldin ödülü`;

/** Süresi geçen ağ özetleri ve kimlikler düşmüş kayıt (değişiklik yoksa aynı nesne). */
export function pruneReferral(rec: AccountRecord, now: number): AccountRecord {
  const r = rec.referral;
  if (!r) return rec;
  const month = monthOf(now);
  let hit = false;
  const paid = r.paid?.map((p) => {
    const id = now - p.at < REFERRAL.izMs ? p.id : '';
    // ağ özeti yalnız aylık sınır için gerekir
    const ip = monthOf(p.at) === month ? p.ip : undefined;
    if (id === p.id && ip === p.ip) return p;
    hit = true;
    return { id, at: p.at, ...(ip ? { ip } : {}) };
  });
  const pending = r.pending?.filter((p) => now - p.at < REFERRAL.windowMs);
  if (pending?.length !== r.pending?.length) hit = true;
  let by = r.by;
  if (by?.ip && (r.done || now - by.at > REFERRAL.windowMs)) {
    const { ip: _, ...rest } = by;
    by = rest;
  }
  if (by?.id && r.done && now - r.done.at >= REFERRAL.izMs) by = { ...by, id: '' };
  if (!hit && by === r.by) return rec;
  return { ...rec, referral: { ...r, ...(paid ? { paid } : {}), ...(pending ? { pending } : {}), ...(by ? { by } : {}) } };
}

/** `from` hesabı silindi: davet kaydındaki kimliği, ağ özeti ve adı çıkar; ödüllü davet sayısı aynı kalır. */
export function forgetReferral(r: ReferralData | undefined, from: string, ad: string | undefined, now: number): ReferralData | undefined {
  if (!r) return r;
  const invited = !!r.paid?.some((p) => p.id === from);
  const inviter = r.by?.id === from;
  const grants = r.grants?.map((g) => {
    // kimliği yazılmamış eski ödül: metin birebir o adla kurulmuşsa
    const mine = g.from ? g.from === from : !!ad && ((invited && g.text === inviterText(ad)) || (inviter && (g.text === inviteeText(ad) || g.text === inviteeTextEski(ad))));
    if (!mine) return g;
    const { from: _, ...rest } = g;
    return { ...rest, text: g.text.startsWith('Davetin') ? inviterText(INVITED) : inviteeText() };
  });
  return {
    ...r,
    ...(r.pending ? { pending: r.pending.filter((p) => p.id !== from) } : {}),
    ...(r.paid ? { paid: r.paid.map((p) => (p.id === from ? { id: '', at: p.at } : p)) } : {}),
    ...(r.by && inviter ? { by: { id: '', at: r.by.at }, done: r.done ?? { r: 'gone' as const, at: now } } : {}),
    ...(grants ? { grants } : {}),
  };
}

function addGrant(r: ReferralData, kp: number, text: string, from: string, now: number): ReferralData {
  const id = `g${now.toString(36)}${newRef().slice(0, 6)}`;
  return { ...r, grants: [...(r.grants ?? []), { id, kp, text, at: now, from }].slice(-REFERRAL.maxGrants) };
}

/** Arkadaşlar penceresindeki davet bölümü için (hesap kimlikleri yok). */
export function referralView(rec: AccountRecord, now = Date.now()) {
  const r = referralOf(rec);
  const month = monthOf(now);
  const paid = r.paid ?? [];
  const thisMonth = paid.filter((p) => monthOf(p.at) === month).length;
  const waiting = (r.pending ?? []).filter((p) => now - p.at < REFERRAL.windowMs).length;
  return {
    kp: { inviter: REFERRAL.inviterKp, invitee: REFERRAL.inviteeKp },
    need: REFERRAL.games,
    month: thisMonth,
    perMonth: REFERRAL.perMonth,
    left: Math.max(0, Math.min(REFERRAL.perMonth - thisMonth, REFERRAL.total - paid.length)),
    total: paid.length,
    waiting,
    /** Davet edenin kendisi henüz uygun değil (yeni hesap ya da 3 online oyun yok): ödüller bekler. */
    eligible: inviterReady(rec, r, now),
    ...(r.by ? { by: { name: r.by.name ?? '', games: Math.min(r.online, REFERRAL.games), ...(r.done ? { done: r.done.r } : {}) } } : {}),
  };
}
export type ReferralView = ReturnType<typeof referralView>;

function inviterReady(rec: AccountRecord, r: ReferralData, now: number): boolean {
  return now - rec.createdAt >= REFERRAL.inviterMinAgeMs && r.online >= REFERRAL.inviterMinGames;
}

// ------------------------------------------------------------------ karşı taraf (peer) işlemleri

/** Davet edenin kaydında: bağlantısıyla yeni hesap geldi (arkadaşlık + bekleyen davet). */
export async function applyRefJoin(store: AccountStore, op: Extract<PeerOp, { k: 'refJoin' }>, now = Date.now()): Promise<PeerReply> {
  const rec = await store.load();
  if (!rec) return { r: 'quiet' };
  const s = pruneSocial(socialOf(rec), now);
  if (s.blocked.includes(op.from)) return { r: 'quiet' };
  const r = referralOf(rec);
  const pending = [...(r.pending ?? []).filter((p) => p.id !== op.from && now - p.at < REFERRAL.windowMs), { id: op.from, at: now }].slice(-REFERRAL.maxPending);
  const known = s.friends.find((f) => f.id === op.from);
  const without = <T extends { id: string }>(a: T[]) => a.filter((x) => x.id !== op.from);
  let ref = known?.ref ?? op.ref;
  let friends = s.friends;
  if (!known) {
    // arkadaş listesi doluysa arkadaşlık kurulmaz; davet yine sayılır
    if (s.friends.length < SOCIAL_LIMITS.friends) friends = [...s.friends, { id: op.from, ref, since: now, card: op.card }];
    else ref = '';
  }
  await store.save({
    ...rec,
    social: { ...s, friends, incoming: without(s.incoming), outgoing: without(s.outgoing) },
    referral: { ...r, pending },
  });
  return { r: ref ? 'friends' : 'ok', ...(ref ? { ref } : {}), card: rec.card ?? null };
}

/**
 * Davet edenin kaydında: davetle gelen koşulu tamamladı. 'paid' ödül yazıldı · 'wait' davet eden henüz uygun
 * değil ya da aylık / ağ hakkı dolu (sonra yeniden sorulur) · 'cap' toplam tavan · 'gone' hesap yok.
 */
export async function applyRefDone(store: AccountStore, op: Extract<PeerOp, { k: 'refDone' }>, now = Date.now()): Promise<'paid' | 'wait' | 'cap' | 'gone'> {
  const had = await store.load();
  if (!had) return 'gone';
  const rec = pruneReferral(had, now);
  let r = referralOf(rec);
  const paid = r.paid ?? [];
  if (paid.some((p) => p.id === op.from)) return 'paid'; // aynı davet iki kez ödenmez
  if (paid.length >= REFERRAL.total) return 'cap';
  if (!inviterReady(rec, r, now)) return 'wait';
  const month = monthOf(now);
  const inMonth = paid.filter((p) => monthOf(p.at) === month);
  if (inMonth.length >= REFERRAL.perMonth) return 'wait';
  // bu ay silinmiş hesabın ağı bilinmez: aynı ağdan sayılır
  if (op.ip && inMonth.filter((p) => p.ip === op.ip || !p.id).length >= REFERRAL.perIpMonth) return 'wait';
  const who = op.card?.name ? op.card.name : INVITED;
  r = addGrant(r, REFERRAL.inviterKp, inviterText(who), op.from, now);
  r = { ...r, pending: (r.pending ?? []).filter((p) => p.id !== op.from), paid: [...paid, { id: op.from, at: now, ...(op.ip ? { ip: op.ip } : {}) }] };
  await store.save({ ...rec, referral: r });
  return 'paid';
}

// ------------------------------------------------------------------ hesabın kendi işlemleri

export type ReferralOp = 'claim' | 'ack';

export function referralOpOf(method: string, path: string): ReferralOp | null {
  const m = /^\/v1\/referral\/(claim|ack)$/.exec(path);
  return m && method === 'POST' ? (m[1] as ReferralOp) : null;
}

/**
 * Kimliği doğrulanmış davet işlemi. `ip`: isteğin ağ özeti (ipDigest; yoksa ağ sınırı uygulanmaz).
 */
export async function referralRequest(
  store: AccountStore,
  selfId: string,
  secret: string,
  op: ReferralOp,
  body: unknown,
  env: Pick<SocialEnv, 'peer' | 'codes'>,
  auth: (rec: AccountRecord, secret: string) => Promise<boolean>,
  ip?: string,
  now = Date.now(),
): Promise<ApiResult> {
  const rec0 = await store.load();
  if (!rec0 || !(await auth(rec0, secret))) return err(401, 'Hesap bulunamadı.');
  const b = (body ?? {}) as Record<string, unknown>;
  if (op === 'ack') {
    const ids = Array.isArray(b.ids) ? b.ids.filter((x): x is string => typeof x === 'string').slice(0, 50) : [];
    const r = referralOf(rec0);
    if (ids.length && r.grants?.some((g) => ids.includes(g.id))) await store.save({ ...rec0, referral: { ...r, grants: r.grants.filter((g) => !ids.includes(g.id)) } });
    return { status: 200, body: { ok: true } };
  }
  // claim
  const r0 = referralOf(rec0);
  if (r0.by) return err(409, 'Bu hesap zaten bir davetle geldi.', { reason: 'already', name: r0.by.name ?? '' });
  if (now - rec0.createdAt > REFERRAL.newAccountMs) return err(403, 'Davet ödülü yalnız yeni oyuncular için.', { reason: 'old' });
  const code = normalizeFriendCode(String(b.code ?? ''));
  const target = isFriendCode(code) ? await env.codes.lookup(code) : null;
  if (!target) return err(404, 'Bu bağlantının sahibi bulunamadı (bağlantı yenilenmiş olabilir).', { reason: 'nocode' });
  if (target === selfId) return err(400, 'Bu senin kendi davet bağlantın.', { reason: 'self' });
  const ref = newRef();
  const reply = await env.peer(target, { k: 'refJoin', from: selfId, ref, card: rec0.card ?? null }).catch(() => null);
  if (!reply) return err(503, 'Şu an kaydedilemedi, biraz sonra yeniden dene.');
  if (reply.r === 'quiet') return err(404, 'Bu bağlantının sahibi bulunamadı (bağlantı yenilenmiş olabilir).', { reason: 'nocode' });
  const name = reply.card?.name ?? '';
  // arada başka yazım olmuş olabilir: kayıt yeniden okunur
  const rec = (await store.load()) ?? rec0;
  const s = pruneSocial(socialOf(rec), now);
  const without = <T extends { id: string }>(a: T[]) => a.filter((x) => x.id !== target);
  const friends =
    reply.ref && !s.friends.some((f) => f.id === target) ? [...s.friends, { id: target, ref: reply.ref, since: now, card: reply.card ?? null }] : s.friends;
  await store.save({
    ...rec,
    social: { ...s, friends, incoming: without(s.incoming), outgoing: without(s.outgoing) },
    referral: { ...referralOf(rec), by: { id: target, at: now, name, ...(ip ? { ip } : {}) } },
  });
  return { status: 200, body: { state: 'joined', name, friends: !!reply.ref, need: REFERRAL.games, kp: { you: REFERRAL.inviteeKp, them: REFERRAL.inviterKp } } };
}

/**
 * Oda bir online oyunun bittiğini bildirdi (yalnız sunucu içinden; istemci çağıramaz): sayaç bir artar.
 * Davetle gelen koşulu tamamladıysa davet edene sorulur; ödendiyse gelen de ödülünü alır.
 */
export async function onlineGameDone(store: AccountStore, selfId: string, env: Pick<SocialEnv, 'peer'>, now = Date.now(), game?: PassGame & { mates?: string[]; masa?: MasaGame; mail?: OkeyMail; cifts?: number; mor?: boolean; odul?: OdulOyunu; kopuk?: true; seri?: SeriOyunu; sayi?: BitenSayi }, sinir: OdulSinir | null = null): Promise<void> {
  let rec0 = await store.load();
  if (!rec0) return;
  // online masa sayacı (aynı yazma); bu oyun zaten sayıldıysa bildirim ikinci kez gelmiştir
  if (game?.masa) {
    if (rec0.masa?.last === game.masa.id) return;
    rec0 = { ...rec0, masa: applyMasaGame(rec0.masa, game.masa) };
  }
  if (game?.seri) {
    const seri = applySeri(rec0.seri, game.seri);
    rec0 = { ...rec0, seri, ...(rec0.card ? { card: seriCard(seri, rec0.card, now) } : {}) };
  }
  // günlük ödül sınırı (yalnız ayar açıkken): sayaç aynı yazmayla
  const odul = sinir && game?.odul ? odulSay(rec0, game.odul, game, game.mail, sinir, now) : undefined;
  if (odul === null) return;
  if (odul) rec0 = odul.rec;
  // okeyle bitiş ödülü aynı yazmayla kutuya düşer; kutuda duran kimlik = bu oyun sayılmış (tekrar gelen bildirim)
  const mail = game?.mail;
  if (mail) {
    if (rec0.mail?.items?.some((x) => x.id === mail.id)) return;
    rec0 = addOkeyMail(rec0, mail, now, odul?.okey);
  }
  // çift okey rozeti: aynı yazma; kart da güncellenir ki yeni arkadaşa giden kopya doğru olsun
  if (game?.cifts) {
    // Çift Eli'nde kazanıldıysa rozet mor (aynı oyunda ikisi de olduysa mor kazanır); sonraki normal çift okey süreyi
    // uzatır, mor olanın süresini değiştirmez
    const ciftOkey = ciftOkeyEnd(now);
    const ciftOkeyMor = game.mor ? ciftOkey : rec0.ciftOkeyMor;
    rec0 = { ...rec0, ciftOkey, ...(ciftOkeyMor ? { ciftOkeyMor } : {}), ...(rec0.card ? { card: ciftOkeyCard(ciftOkey, rec0.card, now, ciftOkeyMor) } : {}) };
  }
  // oyunun çoğunu kopuk geçiren (kopukOdul.ts): sayaçlar ve pass puanı artmaz
  const sayilir = !(game?.kopuk && KOPUK_KAPSAM.sayac);
  // rozet sayacı: masada en az bir arkadaşla biten oyun (arkadaş sayısı ne olursa olsun bir)
  const arkadasla = !!game?.mates?.some((m) => rec0!.social?.friends.some((f) => f.id === m));
  if (sayilir && arkadasla) rec0 = bumpCount(rec0, 'friendGames');
  if (game?.sayi) rec0 = sayiEkle(rec0, game.sayi, arkadasla, now);
  let r = referralOf(rec0);
  if (sayilir) r = { ...r, online: Math.min(r.online + 1, 1e6) };
  // §72 B: çevrimiçi oyunun pass puanı aynı yazmayla (sunucu sayar; istemci çağıramaz)
  const pass = game && !(game.kopuk && KOPUK_KAPSAM.pass) ? applyPassGame(passOf(rec0.pass, now), game, odul?.pass, odul && game.odul?.tur === 'bot' ? trDayNum(now) : undefined) : rec0.pass;
  await store.save({ ...rec0, referral: r, ...(pass ? { pass } : {}) });
  if (!r.by || r.done || r.online < REFERRAL.games) return;
  const by = r.by;
  let res: 'paid' | 'wait' | 'cap' | 'gone' | 'expired';
  if (now - by.at > REFERRAL.windowMs) res = 'expired';
  else {
    const reply = await env.peer(by.id, { k: 'refDone', from: selfId, card: rec0.card ?? null, ...(by.ip ? { ip: by.ip } : {}) }).catch(() => null);
    if (!reply) return; // ulaşılamadı: sonraki oyunda yeniden
    res = reply.r === 'ok' ? 'paid' : reply.r === 'gone' ? 'gone' : reply.r === 'quiet' ? 'cap' : 'wait';
  }
  if (res === 'wait') return;
  const rec = (await store.load()) ?? rec0;
  let next = referralOf(rec);
  next = { ...next, done: { r: res, at: now } };
  if (res === 'paid') next = addGrant(next, REFERRAL.inviteeKp, inviteeText(by.name), by.id, now);
  await store.save(pruneReferral({ ...rec, referral: next }, now));
}

/** PeerReply ← applyRefDone sonucu (ağ üzerinden tek tip yanıt). */
export function refDoneReply(x: 'paid' | 'wait' | 'cap' | 'gone'): PeerReply {
  return { r: x === 'paid' ? 'ok' : x === 'gone' ? 'gone' : x === 'cap' ? 'quiet' : 'wait' };
}
