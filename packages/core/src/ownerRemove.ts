import { type AccountRecord, type AccountStore, type ApiResult, type OwnerLogEntry, secretMatches } from './account';
import { isTesterRecord } from './spectate';
import { nameKey } from './nametext';
import type { NameIndexRec } from './social';
import { testerShortId } from './testers';

/**
 * N40: yapımcı, cihazından düşmüş (jetonu kaybolmuş) bir hesabı ADIYLA siler.
 *
 * Uç nokta: POST /v1/owner/account/remove { name, confirm? }
 *  - Yalnız yapımcı (sunucudaki OWNER_IDS + geçerli oturum). Başkası 403, oturumsuz 401.
 *  - `name` kayıtlı oyun adıyla HARFİ HARFİNE eşleşmeli (dizin anahtarı büyük/küçük harfi ayırmaz;
 *    burada görünen yazılış da karşılaştırılır).
 *  - `confirm` yoksa: yalnız ÖNİZLEME döner (hiçbir şey silinmez).
 *  - `confirm` adı aynen tekrar etmeli; etmezse 400.
 *  - Yapımcı hesapları (kendisi dahil) silinemez.
 *  - Silinen hesabın adı hemen boşa çıkar (30 günlük bekletme uygulanmaz: amaç adı geri kullanmak).
 *  - Her silme yapımcının kaydına işlenir (`ownerLog`: zaman, ad, kısa kimlik; tam kimlik yazılmaz).
 * Yanıtlarda tam kimlik ve gizli anahtar yoktur.
 */

export const OWNER_REMOVE_PATH = '/v1/owner/account/remove';
/** Yapımcının kaydında tutulan en çok işlem satırı. */
export const OWNER_LOG_MAX = 100;

/** Silinecek hesabın özeti (önizleme ve silme yanıtı). */
export interface OwnerRemovePreview {
  name: string;
  /** Kısa kimlik (K-XXXX); tam kimlik açılmaz. */
  short: string;
  createdAt: number;
  updatedAt: number;
  games: number;
  tester: boolean;
  friends: number;
}

export interface OwnerRemoveEnv {
  ownerIds: readonly string[];
  /** Ad dizini kaydı (yoksa null). */
  lookup(key: string): Promise<NameIndexRec | null>;
  /** Hedef hesabın özeti; hesap yoksa null. */
  peek(target: string): Promise<OwnerRemovePreview | null>;
  /** Hedef hesabı siler (dizinlerden düşürme ve arkadaşlara haber dahil). */
  wipe(target: string): Promise<void>;
  /** Ad dizini kaydını tamamen kaldırır (ad hemen alınabilir olur). */
  dropName(key: string, target: string): Promise<void>;
}

export function isOwnerRemove(method: string, path: string): boolean {
  return method === 'POST' && path === OWNER_REMOVE_PATH;
}

/** Hedef hesap tarafı: özet. Yalnız sunucu içinden (yetki denetlendikten sonra) çağrılır. */
export function ownerPeekOf(rec: AccountRecord | null, id: string): OwnerRemovePreview | null {
  if (!rec) return null;
  const prof = rec.profile && typeof rec.profile === 'object' ? (rec.profile as Record<string, unknown>) : {};
  const name = rec.nameReg?.display ?? rec.card?.name ?? (typeof prof.name === 'string' ? prof.name.slice(0, 24) : '');
  return {
    name,
    short: testerShortId(id),
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
    games: rec.card?.games ?? 0,
    tester: isTesterRecord(rec),
    friends: rec.social?.friends?.length ?? 0,
  };
}

/** Hedef hesap tarafı: silme. `beforeDelete` kendi isteğiyle silmedeki temizliğin aynısıdır. */
export async function ownerWipe(store: AccountStore, beforeDelete?: (rec: AccountRecord) => Promise<void>): Promise<void> {
  const rec = await store.load();
  if (!rec) return;
  await beforeDelete?.(rec).catch(() => {});
  await store.wipe();
}

/** Ad dizini kaydı bu hesabınsa (ya da bu hesaptan yeni bırakıldıysa) tamamen kaldırılmalı mı. */
export function nameDroppable(cur: NameIndexRec | null, id: string): boolean {
  return !!cur && (cur.owner === id || (cur.owner === null && cur.prev === id));
}

const err = (status: number, error: string, extra: Record<string, unknown> = {}): ApiResult => ({ status, body: { error, ...extra } });

/** Yapımcı tarafı: yetki, ad eşleşmesi, önizleme / onay, silme ve işlem kaydı. */
export async function ownerAccountRemove(store: AccountStore, id: string, secret: string, body: unknown, env: OwnerRemoveEnv, now = Date.now()): Promise<ApiResult> {
  if (!env.ownerIds.includes(id)) return err(403, 'Yetki yok.');
  const rec = await store.load();
  if (!rec || !(await secretMatches(rec, secret))) return err(401, 'Hesap bulunamadı.');
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!name || name.length > 40) return err(400, 'Silinecek hesabın adını yaz.');
  if (b.confirm !== undefined && typeof b.confirm !== 'string') return err(400, 'Geçersiz istek.');
  const key = nameKey(name);
  const idx = key ? await env.lookup(key) : null;
  if (!idx || idx.owner === null) return err(404, 'Bu adla kayıtlı hesap yok.');
  // ad tam eşleşmeli: dizin "KÜT pro" ile "Küt Pro"yu aynı sayar, silme saymaz
  if (idx.display !== name) return err(404, 'Ad tam eşleşmedi: kayıtlı yazılışıyla yaz.', { display: idx.display });
  const target = idx.owner;
  if (target === id || env.ownerIds.includes(target)) return err(403, 'Yapımcı hesabı silinemez.');
  const preview = (await env.peek(target)) ?? { name, short: testerShortId(target), createdAt: 0, updatedAt: 0, games: 0, tester: false, friends: 0 };
  if (b.confirm === undefined) return { status: 200, body: { preview } };
  if (b.confirm !== name) return err(400, 'Onay için hesabın adını aynen yaz.');
  await env.wipe(target);
  await env.dropName(key, target);
  // işlem kaydı (RPC sırasında kayıt değişmiş olabilir: günceli alınır)
  const cur = (await store.load()) ?? rec;
  const entry: OwnerLogEntry = { at: now, op: 'accountRemove', name: preview.name || name, short: preview.short };
  await store.save({ ...cur, ownerLog: [...(cur.ownerLog ?? []), entry].slice(-OWNER_LOG_MAX) });
  return { status: 200, body: { ok: true, removed: preview } };
}
