/**
 * Benzersiz oyun adı (İstişare §61 Faz A). Sunucudan bağımsız saf mantık: Worker (her ad anahtarı
 * `name:<anahtar>` adlı küçük bir AccountDO kaydı) ve yerel Node sunucusu aynı işlevleri kullanır.
 *
 * - Anahtar `nameKey` (Türkçe harf / büyük-küçük / boşluk farkı yok). Görünen ad yazıldığı gibi kalır.
 * - Ad alma tek kayıtta tek adımdır (iki kişi aynı anda alamaz). Önce yeni ad alınır, sonra eski ad
 *   bırakılır; bırakılan ad 30 gün yalnız eski sahibine açıktır.
 * - Geçiş: her hesap ilk profil eşitlemesinde adını dizine yazar. Varsayılan ad ("Oyuncu …") çakışırsa
 *   sunucu sessizce yeni varsayılan verir; seçilmiş ad çakışırsa eski hesap (açılış tarihi önce olan)
 *   kazanır, diğeri bir kez ücretsiz YENİ AD SEÇ görür (A-2).
 * - Seçilmiş ad 7 günde bir değişir (test oyuncusu hariç); arkadaş kartları ad değişince iletilir.
 *
 * Uç noktalar (JSON, Authorization: Bearer id.anahtar):
 *   GET  /v1/name/check?name=…    → { ok, mine?, reason?, message?, suggestions? }
 *   POST /v1/name { name, free?, gift? } → { name } (free: yalnız adı eski hesaba geçmişse;
 *        gift: kayıtlı hesabın ilk ad seçimi ya da bir kerelik ücretsiz hakkı, `nickRight`)
 */
import { nickRight, type AccountRecord, type AccountStore, type ApiResult } from './account';
import { isTesterRecord } from './spectate';
import { ciftOkeyCard } from './ciftOkey';
import { nameDroppable } from './ownerRemove';
import { DEFAULT_NAME_RE, SUGGESTED_NAME_RE, checkNameText, defaultName, nameCandidates, nameKey, suggestedName } from './nametext';
import { SOCIAL_LIMITS, pruneSocial, socialOf, type NameClaim, type NameIndexRec, type PublicCard, type SocialData, type SocialEnv } from './social';

export const NAME_LIMITS = {
  /** Seçilmiş ad değiştirme aralığı (A-3). */
  changeMs: 7 * 24 * 60 * 60_000,
  /** Bırakılan ad bu süre kimseye verilmez (eski sahibi geri alabilir). */
  holdMs: 30 * 24 * 60 * 60_000,
  /** Canlı denetim: hesap başına saatte (sunucu belleğinde sayılır). */
  checksPerHour: 120,
  /** Adla ekleme: IP başına saatte. */
  ipTriesPerHour: 60,
  /** Önerilerde en çok kaç aday denenir. */
  suggestTries: 8,
} as const;

const NAME_BANNED = 'Bu ad kullanılamaz, başka bir ad seç.';

const err = (status: number, message: string, extra: Record<string, unknown> = {}): ApiResult => ({ status, body: { error: message, ...extra } });
const ok = (body: Record<string, unknown>): ApiResult => ({ status: 200, body });

// ------------------------------------------------------------------ ad dizini kaydı

/** Dizin kaydında ad alma (tek kayıt, tek adım). `next` undefined: kayıt değişmez. */
export function indexClaim(
  cur: NameIndexRec | null,
  a: { id: string; created: number; display: string; legacy: boolean },
  now: number,
): { next?: NameIndexRec; reply: NameClaim } {
  const mine = (): NameIndexRec => ({ owner: a.id, created: a.created, display: a.display });
  if (!cur) return { next: mine(), reply: { r: 'ok' } };
  if (cur.owner === a.id) return { next: cur.display === a.display ? undefined : { ...cur, display: a.display }, reply: { r: 'ok' } };
  if (cur.owner === null) {
    if ((cur.until ?? 0) <= now || cur.prev === a.id) return { next: mine(), reply: { r: 'ok' } };
    return { reply: { r: 'taken' } };
  }
  // başkasında: Faz A'dan önce seçilmiş adlarda eski hesap kazanır (A-2)
  if (a.legacy && a.created < cur.created) return { next: mine(), reply: { r: 'stolen', loser: cur.owner } };
  return { reply: { r: 'taken' } };
}

/** Ad bırakılır: 30 gün yalnız eski sahibine açık. */
export function indexRelease(cur: NameIndexRec | null, id: string, now: number): NameIndexRec | null {
  if (!cur || cur.owner !== id) return null;
  return { owner: null, created: 0, display: cur.display, prev: id, until: now + NAME_LIMITS.holdMs };
}

/** Bırakılmış adın bekletmesi doldu: kayıt (ad ve eski sahibin kimliği) silinmeli. */
export function nameExpired(cur: NameIndexRec | null, now: number): boolean {
  return !!cur && cur.owner === null && (cur.until ?? 0) <= now;
}

/** Ad bu hesap için boş mu (dizin kaydına göre). */
export function nameFreeFor(cur: NameIndexRec | null, id: string, now: number): boolean {
  if (!cur) return true;
  if (cur.owner !== null) return cur.owner === id;
  return (cur.until ?? 0) <= now || cur.prev === id;
}

/** Bellekte ad dizini (yerel sunucu ve testler). */
export function memoryNames(now: () => number = Date.now) {
  const map = new Map<string, NameIndexRec>();
  return {
    map,
    claim: async (key: string, a: { id: string; created: number; display: string; legacy: boolean }) => {
      const r = indexClaim(map.get(key) ?? null, a, now());
      if (r.next) map.set(key, r.next);
      return r.reply;
    },
    lookup: async (key: string) => {
      const cur = map.get(key) ?? null;
      if (!nameExpired(cur, now())) return cur;
      map.delete(key);
      return null;
    },
    release: async (key: string, id: string) => {
      const next = indexRelease(map.get(key) ?? null, id, now());
      if (next) map.set(key, next);
    },
    drop: async (key: string, id: string) => {
      if (nameDroppable(map.get(key) ?? null, id)) map.delete(key);
    },
  };
}

/** Kayan pencerede sayaç (sunucu belleğinde; depoya yazmaz). */
export class RateWindow {
  private hits = new Map<string, { n: number; since: number }>();
  constructor(
    private max: number,
    private windowMs = 60 * 60_000,
  ) {}
  /** Bir deneme say; sınır aşıldıysa false. */
  hit(key: string, now = Date.now()): boolean {
    let h = this.hits.get(key);
    if (!h || now - h.since >= this.windowMs) h = { n: 0, since: now };
    h.n++;
    this.hits.set(key, h);
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (now - v.since >= this.windowMs) this.hits.delete(k);
    return h.n <= this.max;
  }
}

// ------------------------------------------------------------------ yardımcılar

/** Kayıtlı ad varsa kart onunla, çift okey rozeti de hesaptaki hâliyle gider (istemci başka değer gönderse de). */
export function regCard(rec: AccountRecord, raw: PublicCard | null): PublicCard | null {
  const card = raw && ciftOkeyCard(rec.ciftOkey, raw, Date.now(), rec.ciftOkeyMor);
  if (!card || !rec.nameReg) return card;
  return card.name === rec.nameReg.display ? card : { ...card, name: rec.nameReg.display };
}

/** Kartın ad değişikliğini arkadaşlara / isteklere iletilecek kuyruğa koyar. */
export function queueCardPush(s: SocialData, selfId: string, prev: string | null): SocialData {
  const ids = [...new Set([...s.friends, ...s.incoming, ...s.outgoing].map((x) => x.id))];
  if (!ids.length) return { ...s, push: undefined };
  return { ...s, push: { self: selfId, ids, prev } };
}

/**
 * Kuyruktaki kart iletiminden bir parça (en çok 20 hesap). Kalan varsa true (alarm yeniden kurulur).
 * Ulaşılamayan hesap atlanır: onun listesinde ad, sonraki ad değişiminde ya da çevrimiçi olunca düzelir.
 */
export async function pushCardBatch(store: AccountStore, env: SocialEnv, batch: number = SOCIAL_LIMITS.pushBatch): Promise<boolean> {
  const rec = await store.load();
  const q = rec?.social?.push;
  if (!rec || !q || !q.ids.length) return false;
  const part = q.ids.slice(0, batch);
  const card = rec.card ?? null;
  await Promise.all(part.map((id) => env.peer(id, { k: 'card', from: q.self, card, prev: q.prev }).catch(() => null)));
  const cur = (await store.load()) ?? rec;
  const s = socialOf(cur);
  // arada yeni bir ad değişimi kuyruğu yenilediyse ona dokunma
  if (JSON.stringify(s.push) !== JSON.stringify(q)) return !!s.push?.ids.length;
  const rest = q.ids.slice(batch);
  await store.save({ ...cur, social: { ...s, push: rest.length ? { ...q, ids: rest } : undefined } });
  return rest.length > 0;
}

const pick = (b: unknown) => (b && typeof b === 'object' ? (b as Record<string, unknown>) : {});

/** Kayıt sonrası: istemciye dönen ad alanları. */
const nameBody = (rec: AccountRecord) => ({
  ...(rec.nameReg ? { name: rec.nameReg.display } : {}),
  nameLost: rec.nameLost !== undefined,
});

/** Önceki yarım kalan ad bırakmayı tamamla. */
async function finishFree(store: AccountStore, selfId: string, env: SocialEnv): Promise<void> {
  const rec = await store.load();
  if (!rec?.nameFree || !env.names) return;
  if (rec.nameFree !== rec.nameReg?.key) await env.names.release(rec.nameFree, selfId);
  const cur = (await store.load()) ?? rec;
  await store.save({ ...cur, nameFree: undefined });
}

/**
 * Yeni adı kayda ve karta yaz, eski adı bırak, kartı arkadaşlara iletmeyi kuyruğa koy.
 * `claim` çoktan alınmış olmalı.
 */
async function commitName(store: AccountStore, selfId: string, env: SocialEnv, display: string, at: number, now: number, nick?: AccountRecord['nick']): Promise<AccountRecord> {
  const cur = (await store.load())!;
  const old = cur.nameReg;
  const key = nameKey(display);
  const prevName = old?.display ?? cur.card?.name ?? null;
  const card: PublicCard = cur.card ? { ...cur.card, name: display } : { name: display, level: 1, badges: 0, games: 0, wins: 0 };
  let social = cur.social;
  const changed = prevName !== display;
  if (changed && cur.social) social = queueCardPush(pruneSocial(socialOf(cur), now), selfId, prevName);
  const next: AccountRecord = {
    ...cur,
    nameReg: { key, display, at },
    nameLost: undefined,
    nameFree: old && old.key !== key ? old.key : undefined,
    card,
    ...(social ? { social } : {}),
    ...(nick ? { nick } : {}),
  };
  await store.save(next);
  if (next.nameFree) await finishFree(store, selfId, env).catch(() => {});
  if (changed && social?.push) await env.schedule?.();
  return (await store.load()) ?? next;
}

/** Sunucunun verdiği boş varsayılan ad (Oyuncu + 5–6 hane). */
async function assignDefault(store: AccountStore, selfId: string, env: SocialEnv, rec: AccountRecord, now: number, lost?: string): Promise<AccountRecord | null> {
  for (let i = 0; i < 6; i++) {
    const display = defaultName(i);
    const c = await env.names!.claim(nameKey(display), { id: selfId, created: rec.createdAt, display, legacy: false });
    if (c.r === 'ok') {
      const next = await commitName(store, selfId, env, display, 0, now);
      if (lost === undefined) return next;
      await store.save({ ...next, nameLost: lost });
      return (await store.load()) ?? next;
    }
  }
  return null;
}

/**
 * Profil yazıldıktan sonra kartın adını dizinle eşitler (§61 geçiş ve eski istemci).
 * `nameApi`: istemci adı `/v1/name` ile değiştirir; profil yolundan ad değiştirilmez, kayıtlı ad döner.
 */
export async function syncName(store: AccountStore, selfId: string, env: SocialEnv, body: unknown, now = Date.now()): Promise<Record<string, unknown>> {
  if (!env.names) return {};
  let rec = await store.load();
  if (!rec?.card) return {};
  if (rec.nameFree) await finishFree(store, selfId, env).catch(() => {});
  rec = (await store.load()) ?? rec;
  const want = rec.card!.name;
  const key = nameKey(want);
  const reg = rec.nameReg;
  const nameApi = pick(body).nameApi === 1;
  const prof = pick(rec.profile);
  const nameSet = prof.nameSet === true;

  if (reg) {
    if (key === reg.key) {
      // aynı anahtar: yalnız yazılış (büyük/küçük harf, boşluk) değişti
      if (want !== reg.display && nameApi === false && checkNameText(want, { owner: isOwner(env, selfId), tester: isTesterRecord(rec) }).ok) {
        await env.names.claim(key, { id: selfId, created: rec.createdAt, display: want, legacy: false });
        rec = await commitName(store, selfId, env, want, reg.at, now);
      } else if (want !== reg.display) {
        await store.save({ ...rec, card: regCard(rec, rec.card!) });
        rec = (await store.load()) ?? rec;
      }
      return nameBody(rec);
    }
    if (!nameApi) {
      // eski istemci profil yolundan adını değiştirdi: kurallar uyarsa al, uymazsa kayıtlı ad kalır
      const r = await setName(store, selfId, env, { name: want }, now);
      if (r.status === 200) return nameBody((await store.load()) ?? rec);
    }
    await store.save({ ...rec, card: regCard(rec, rec.card!) });
    return nameBody((await store.load()) ?? rec);
  }

  // ilk kayıt (Faz A geçişi ya da yeni hesap)
  if (rec.nameLost !== undefined && rec.nameLost === key) return nameBody(rec);
  const isDefault = !nameSet || DEFAULT_NAME_RE.test(key);
  if (key.length < 2) {
    // anahtarı olmayan eski ad (yalnız simge vb.): varsayılan verilir, oyuncu bir kez yeni ad seçer
    const next = await assignDefault(store, selfId, env, rec, now, isDefault ? undefined : '');
    return next ? nameBody(next) : {};
  }
  const c: NameClaim = env.names.ayrilmis?.(key) ? { r: 'taken' } : await env.names.claim(key, { id: selfId, created: rec.createdAt, display: want, legacy: !isDefault });
  if (c.r === 'ok' || c.r === 'stolen') {
    if (c.r === 'stolen') await env.peer(c.loser, { k: 'nameLost', key }).catch(() => null);
    rec = await commitName(store, selfId, env, want, 0, now);
    return nameBody(rec);
  }
  if (isDefault) {
    const next = await assignDefault(store, selfId, env, rec, now);
    return next ? nameBody(next) : {};
  }
  // seçilmiş ad daha eski bir hesapta: kart adı kalır, oyuncu bir kez ücretsiz yeni ad seçer
  await store.save({ ...rec, nameLost: key });
  return { nameLost: true };
}

/** Boş ad önerileri (alınmış adın benzerleri; dizinde boş olanlar). */
async function suggest(env: SocialEnv, selfId: string, name: string, now: number, n = 3): Promise<string[]> {
  const out: string[] = [];
  for (const cand of nameCandidates(name).slice(0, NAME_LIMITS.suggestTries)) {
    if (out.length >= n) break;
    const cur = await env.names!.lookup(nameKey(cand)).catch(() => undefined);
    if (cur !== undefined && nameFreeFor(cur, selfId, now)) out.push(cand);
  }
  return out;
}

/** İsteyen hesap oyunun yapımcısı mı (§64 R4; OWNER_IDS sunucu ortamından). */
function isOwner(env: SocialEnv, id: string): boolean {
  return !!env.owners?.includes(id);
}

/** Canlı denetim: ad kurallara uyuyor mu, boş mu, 7 gün doldu mu. */
export async function checkName(store: AccountStore, selfId: string, env: SocialEnv, body: unknown, now = Date.now()): Promise<ApiResult> {
  const rec = await store.load();
  if (!rec) return err(401, 'Hesap bulunamadı.');
  if (!env.names) return err(404, 'Bulunamadı.');
  const raw = String(pick(body).name ?? '').slice(0, 40);
  const t = checkNameText(raw, { owner: isOwner(env, selfId), tester: isTesterRecord(rec) });
  if (!t.ok) return ok({ ok: false, reason: t.problem, message: t.message });
  const key = nameKey(t.name);
  if (rec.nameBan?.includes(key)) return ok({ ok: false, reason: 'kural', message: NAME_BANNED });
  if (rec.nameReg?.key === key) return ok({ ok: true, mine: true, name: t.name });
  const wait = pick(body).gift === true && nickRight(rec) ? 0 : waitLeft(rec, now, pick(body).free === true);
  if (wait > 0) return ok({ ok: false, reason: 'wait', message: waitText(wait), wait });
  const cur = await env.names.lookup(key);
  if (nameFreeFor(cur, selfId, now) && !env.names.ayrilmis?.(key)) return ok({ ok: true, name: t.name });
  return ok({ ok: false, reason: 'taken', message: 'Bu ad alınmış', suggestions: await suggest(env, selfId, t.name, now) });
}

/** 7 gün kuralı: kalan süre (ms). Test oyuncusu ve ücretsiz yeniden seçim muaf. */
function waitLeft(rec: AccountRecord, now: number, free: boolean): number {
  if ((free && rec.nameLost !== undefined) || isTesterRecord(rec)) return 0;
  const at = rec.nameReg?.at ?? 0;
  return at ? Math.max(0, at + NAME_LIMITS.changeMs - now) : 0;
}

function waitText(ms: number): string {
  const d = Math.ceil(ms / 86_400_000);
  return d > 1 ? `Adını 7 günde bir değiştirebilirsin · ${d} gün kaldı` : 'Adını 7 günde bir değiştirebilirsin · yarın açılır';
}

/** Adı değiştir (oyuncunun seçtiği ad). */
export async function setName(store: AccountStore, selfId: string, env: SocialEnv, body: unknown, now = Date.now()): Promise<ApiResult> {
  const rec = await store.load();
  if (!rec) return err(401, 'Hesap bulunamadı.');
  if (!env.names) return err(404, 'Bulunamadı.');
  const b = pick(body);
  const t = checkNameText(String(b.name ?? '').slice(0, 40), { owner: isOwner(env, selfId), tester: isTesterRecord(rec) });
  if (!t.ok) return err(400, t.message, { reason: t.problem });
  const key = nameKey(t.name);
  if (rec.nameBan?.includes(key)) return err(400, NAME_BANNED, { reason: 'kural' });
  const free = b.free === true && rec.nameLost !== undefined;
  const right = b.gift === true ? nickRight(rec) : null;
  // ilk seçimde öneri olduğu gibi kabul edildiyse hak bir kez daha kalır; başka her ad değişimi hakkı bitirir
  const suggested = right === 'needed' && SUGGESTED_NAME_RE.test(key);
  const nick = nickRight(rec) ? (suggested ? 'suggested' : 'chosen') : undefined;
  if (rec.nameReg?.key === key) {
    if (t.name !== rec.nameReg.display) {
      await env.names.claim(key, { id: selfId, created: rec.createdAt, display: t.name, legacy: false });
      await commitName(store, selfId, env, t.name, rec.nameReg.at, now);
    }
    // ilk ad sorusunda şimdiki adıyla devam etti
    if (right === 'needed') await store.save({ ...((await store.load()) ?? rec), nick });
    return ok({ name: t.name });
  }
  const wait = right ? 0 : waitLeft(rec, now, free);
  if (wait > 0) return err(429, waitText(wait), { reason: 'wait', wait });
  const c: NameClaim = env.names.ayrilmis?.(key) ? { r: 'taken' } : await env.names.claim(key, { id: selfId, created: rec.createdAt, display: t.name, legacy: false });
  if (c.r !== 'ok') return err(409, 'Bu ad alınmış', { reason: 'taken', suggestions: await suggest(env, selfId, t.name, now) });
  const next = await commitName(store, selfId, env, t.name, free || suggested ? 0 : now, now, nick);
  return ok({ name: next.nameReg!.display });
}

/**
 * Yapımcı adı geri alır (destek.ts): hesap boş bir varsayılan ada geçer, `nameLost` ile bir kez ücretsiz YENİ AD SEÇ
 * görür ve geri alınan adı yeniden seçemez. `key`: bildirilen ad; oyuncu bu arada adını değiştirdiyse dokunulmaz.
 */
export async function takeBackName(store: AccountStore, selfId: string, env: SocialEnv, key: string, now = Date.now()): Promise<'ok' | 'gone' | 'changed'> {
  const rec = await store.load();
  if (!rec) return 'gone';
  const cur = rec.nameReg?.key ?? nameKey(rec.card?.name ?? '');
  if (!key || cur !== key) return 'changed';
  if (!env.names) throw new Error('ad dizini yok');
  // yasak önce yazılır: varsayılan ad alınırken oyuncu aynı adı yeniden seçemesin
  const banned: AccountRecord = { ...rec, nameBan: [...(rec.nameBan ?? []).filter((x) => x !== key), key].slice(-20) };
  await store.save(banned);
  if (!(await assignDefault(store, selfId, env, banned, now, key))) throw new Error('ad verilemedi');
  return 'ok';
}

/** İlk ad ekranının önerisi: dizinde boş bir "kutoyuncu####" (bulunamazsa 5–6 haneli). */
export async function suggestNick(env: Pick<SocialEnv, 'names'>, selfId: string, now = Date.now()): Promise<string> {
  let name = suggestedName(0);
  for (let i = 0; i < NAME_LIMITS.suggestTries; i++) {
    name = suggestedName(i);
    const cur = await env.names?.lookup(nameKey(name)).catch(() => null);
    if (nameFreeFor(cur ?? null, selfId, now)) return name;
  }
  return name;
}

export type NameOp = 'check' | 'set';

/** HTTP yolu → ad işlemi (yoksa null). */
export function nameOpOf(method: string, path: string): NameOp | null {
  if (path === '/v1/name/check' && method === 'GET') return 'check';
  if (path === '/v1/name' && method === 'POST') return 'set';
  return null;
}

/** Kimliği doğrulanmış ad işlemi. */
export async function nameRequest(
  store: AccountStore,
  selfId: string,
  secret: string,
  op: NameOp,
  body: unknown,
  env: SocialEnv,
  auth: (rec: AccountRecord, secret: string) => Promise<boolean>,
  now = Date.now(),
): Promise<ApiResult> {
  const rec = await store.load();
  if (!rec || !(await auth(rec, secret))) return err(401, 'Hesap bulunamadı.');
  return op === 'check' ? checkName(store, selfId, env, body, now) : setName(store, selfId, env, body, now);
}
