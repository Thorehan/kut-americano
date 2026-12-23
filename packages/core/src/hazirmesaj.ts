/**
 * Arkadaşlar arası hazır mesajlar: yalnız bu sabit listedeki kimlikler gönderilir, serbest yazı yok. Sunucudan
 * bağımsız saf mantık (Worker ve yerel sunucu aynı işlevleri kullanır).
 *
 * - Yalnız karşılıklı arkadaşlar. İki taraf da kendi kopyasını hesap kaydında tutar; arkadaş `ref` ile anılır.
 * - Çevrimiçi arkadaşa çevrimiçi bağlantısından hemen düşer; değilse kaydında bekler, açınca görür.
 * - 30 gün ve sınırlı sayıda tutulur. Arkadaşlık bitince, engellenince ya da hesap silinince konuşma silinir.
 * - Karşı taraf arkadaşlığı bitirmişse gönderene söylenmez (yanıt olağan başarıyla aynıdır).
 *
 * Uç noktalar (HAZIR_MESAJ ayarı yokken YOKTUR, 404):
 *   GET  /v1/mesaj                    → HazirView
 *   POST /v1/mesaj { ref, m, key }    → { ok, at }
 *   POST /v1/mesaj/okundu { ref, at } → { ok }
 *   POST /v1/mesaj/ayar { kapali }    → { ok, kapali }
 */
import type { AccountRecord, AccountStore, ApiResult } from './account';
import { type PeerOp, type PeerReply, type SocialEnv, socialOf } from './social';

export interface HazirMesaj {
  id: string;
  text: string;
}

/** Kimlikler kalıcıdır: metin düzeltilebilir, kimlik yeniden kullanılmaz. */
export const HAZIR_MESAJLAR: readonly HazirMesaj[] = [
  { id: 'selam', text: 'Selam!' },
  { id: 'mac', text: 'Maç yapalım mı?' },
  { id: 'oda', text: 'Oda kuruyorum, gelir misin?' },
  { id: 'geliyorum', text: 'Birazdan geliyorum' },
  { id: 'bekle', text: 'Beş dakika bekler misin?' },
  { id: 'aksam', text: 'Akşam oynayalım mı?' },
  { id: 'sonra', text: 'Şimdi olmaz, sonra oynayalım' },
  { id: 'tamam', text: 'Tamam' },
  { id: 'iyioyun', text: 'İyi oyundu' },
  { id: 'tebrik', text: 'Tebrikler!' },
  { id: 'tesekkur', text: 'Teşekkürler' },
  { id: 'gorusuruz', text: 'Görüşürüz' },
];

const TEXT = new Map(HAZIR_MESAJLAR.map((x) => [x.id, x.text]));

export function isHazirMesaj(id: unknown): id is string {
  return typeof id === 'string' && TEXT.has(id);
}

/** Bilinmeyen kimlikte boş (yeni sunucu, eski istemci): satır çizilmez. */
export function hazirMesajText(id: string): string {
  return TEXT.get(id) ?? '';
}

const DAY = 86_400_000;

export const HAZIR = {
  keepMs: 30 * DAY,
  /** Arkadaş başına ve hesapta toplam en çok (iki yön birlikte). */
  arkadasMax: 30,
  toplamMax: 300,
  dakika: 10,
  gun: 200,
} as const;

/** r: arkadaşın ref'i · m: mesaj kimliği · k: gönderim anahtarı · o: ben gönderdim. */
export interface HazirItem {
  r: string;
  m: string;
  at: number;
  k: string;
  o?: 1;
}

export interface HazirData {
  list?: HazirItem[];
  /** Arkadaş başına okunan son mesajın anı. */
  seen?: Record<string, number>;
  /** Mesaj alma kapalı. */
  off?: boolean;
  /** Gönderim anları (son dakika) ve günlük sayı. */
  sent?: { son: number[]; day: number; n: number };
}

/** Eskiyen ve artık arkadaş olunmayan satırlar düşmüş kayıt (değişiklik yoksa aynı nesne). */
export function pruneHazir(rec: AccountRecord, now = Date.now()): AccountRecord {
  const h = rec.hazir;
  if (!h?.list?.length && !h?.seen) return rec;
  const refs = new Set(socialOf(rec).friends.map((f) => f.ref));
  const had = h.list ?? [];
  const list = had.filter((x) => refs.has(x.r) && now - x.at < HAZIR.keepMs);
  const seen = Object.entries(h.seen ?? {});
  const keep = seen.filter(([r]) => refs.has(r));
  if (list.length === had.length && keep.length === seen.length) return rec;
  return { ...rec, hazir: { ...h, list, seen: Object.fromEntries(keep) } };
}

function add(rec: AccountRecord, item: HazirItem, now: number): AccountRecord {
  const cur = pruneHazir(rec, now);
  const list = cur.hazir?.list ?? [];
  if (list.some((x) => x.r === item.r && x.k === item.k && x.o === item.o)) return cur;
  const next = [...list, item];
  const same = next.filter((x) => x.r === item.r);
  const drop = same.length > HAZIR.arkadasMax ? same[0] : null;
  return { ...cur, hazir: { ...cur.hazir, list: next.filter((x) => x !== drop).slice(-HAZIR.toplamMax) } };
}

/** Alıcının tarafı (PeerOp 'hazir'). 'quiet': arkadaş değil · 'off': mesaj almıyor. */
export async function applyHazir(store: AccountStore, op: Extract<PeerOp, { k: 'hazir' }>, now = Date.now()): Promise<PeerReply> {
  const rec = await store.load();
  if (!rec || !socialOf(rec).friends.some((f) => f.id === op.from && f.ref === op.ref)) return { r: 'quiet' };
  if (rec.hazir?.off) return { r: 'off' };
  await store.save(add(rec, { r: op.ref, m: op.m, at: op.at, k: op.key }, now));
  return { r: 'ok' };
}

export interface HazirView {
  kapali: boolean;
  /** Eskiden yeniye; `ben`: ben gönderdim. */
  list: { ref: string; m: string; at: number; ben?: true }[];
  /** Arkadaş başına okunmamış sayısı (yalnız sıfırdan büyükler). */
  yeni: Record<string, number>;
}

export function hazirView(rec: AccountRecord, now = Date.now()): HazirView {
  const h = pruneHazir(rec, now).hazir;
  const yeni: Record<string, number> = {};
  for (const x of h?.list ?? []) if (!x.o && x.at > (h?.seen?.[x.r] ?? 0)) yeni[x.r] = (yeni[x.r] ?? 0) + 1;
  return { kapali: !!h?.off, list: (h?.list ?? []).map((x) => ({ ref: x.r, m: x.m, at: x.at, ...(x.o ? { ben: true as const } : {}) })), yeni };
}

export type HazirOp = 'list' | 'gonder' | 'okundu' | 'ayar';

export function hazirOpOf(method: string, path: string): HazirOp | null {
  if (path === '/v1/mesaj') return method === 'GET' ? 'list' : method === 'POST' ? 'gonder' : null;
  if (method !== 'POST') return null;
  return path === '/v1/mesaj/okundu' ? 'okundu' : path === '/v1/mesaj/ayar' ? 'ayar' : null;
}

/** Alıcının açık bağlantılarına giden satır. */
export interface HazirNotice {
  ref: string;
  m: string;
  at: number;
}

export interface HazirEnv {
  peer: SocialEnv['peer'];
  /** Alıcı bağlıysa hemen haber ver; sonucu beklenmez. */
  notify?: (to: string, n: HazirNotice) => void | Promise<void>;
}

const err = (status: number, message: string, extra: Record<string, unknown> = {}): ApiResult => ({ status, body: { error: message, ...extra } });

export async function hazirRequest(
  store: AccountStore,
  selfId: string,
  secret: string,
  op: HazirOp,
  body: unknown,
  env: HazirEnv,
  auth: (rec: AccountRecord, secret: string) => Promise<boolean>,
  now = Date.now(),
): Promise<ApiResult> {
  const first = await store.load();
  if (!first || !(await auth(first, secret))) return err(401, 'Hesap bulunamadı.');
  // anahtar doğrulanırken gelen mesaj ezilmesin
  const rec = (await store.load()) ?? first;
  const b = (body ?? {}) as Record<string, unknown>;
  if (op === 'list') return { status: 200, body: hazirView(rec, now) };
  if (op === 'ayar') {
    if (typeof b.kapali !== 'boolean') return err(400, 'Bir şeyler ters gitti, oyunu kapatıp yeniden aç.');
    await store.save({ ...rec, hazir: { ...rec.hazir, off: b.kapali || undefined } });
    return { status: 200, body: { ok: true, kapali: b.kapali } };
  }
  const f = socialOf(rec).friends.find((x) => x.ref === b.ref);
  if (op === 'okundu') {
    if (!f || typeof b.at !== 'number' || !Number.isFinite(b.at)) return err(400, 'Bir şeyler ters gitti, oyunu kapatıp yeniden aç.');
    // gösterilmemiş mesaj okunmuş sayılmasın: en çok kayıttaki son mesajın anı
    const last = Math.max(0, ...(rec.hazir?.list ?? []).filter((x) => x.r === f.ref && !x.o).map((x) => x.at));
    const at = Math.min(last, b.at);
    if (at > (rec.hazir?.seen?.[f.ref] ?? 0)) await store.save(pruneHazir({ ...rec, hazir: { ...rec.hazir, seen: { ...rec.hazir?.seen, [f.ref]: at } } }, now));
    return { status: 200, body: { ok: true } };
  }
  if (!isHazirMesaj(b.m) || typeof b.key !== 'string' || !/^[\w-]{6,40}$/.test(b.key)) return err(400, 'Bir şeyler ters gitti, oyunu kapatıp yeniden aç.');
  if (!f) return err(404, 'Arkadaş bulunamadı.');
  const { m, key } = b as { m: string; key: string };
  const old = rec.hazir?.list?.find((x) => x.o && x.r === f.ref && x.k === key);
  if (old) return { status: 200, body: { ok: true, at: old.at } };
  const day = Math.floor(now / DAY);
  const s = rec.hazir?.sent;
  const son = (s?.son ?? []).filter((t) => now - t < 60_000);
  const n = s?.day === day ? s.n : 0;
  if (son.length >= HAZIR.dakika || n >= HAZIR.gun) return err(429, n >= HAZIR.gun ? 'Bugün çok mesaj gönderdin, yarın devam edebilirsin.' : 'Çok hızlı gönderiyorsun, biraz bekle.');
  // hak, karşı tarafa sorulmadan ayrılır (aynı anda gelen istekler sınırı aşamasın)
  await store.save({ ...rec, hazir: { ...rec.hazir, sent: { son: [...son, now], day, n: n + 1 } } });
  const r = await env.peer(f.id, { k: 'hazir', from: selfId, ref: f.ref, m, key, at: now }).catch(() => null);
  if (!r) return err(503, 'Şu an gönderilemedi, biraz sonra yeniden dene.');
  if (r.r === 'off') return err(409, 'Arkadaşın şu an mesaj almıyor.', { reason: 'kapali' });
  const cur = (await store.load()) ?? rec;
  await store.save(add(cur, { r: f.ref, m, at: now, k: key, o: 1 }, now));
  if (r.r === 'ok')
    void Promise.resolve()
      .then(() => env.notify?.(f.id, { ref: f.ref, m, at: now }))
      .catch(() => {});
  return { status: 200, body: { ok: true, at: now } };
}
