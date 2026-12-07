/**
 * Yalnız sahibe özel test oyuncusu listesi (İstişare §41, §54 Dalga 3 K10).
 *
 * Sahip yetkisi: sunucudaki gizli değişken `OWNER_IDS` (hesap kimlikleri, virgülle). Depoya
 * yazılmaz. İstemcide gizlemek yetmez: liste yalnız jetonu doğrulanan ve kimliği bu listede olan
 * hesaba verilir; diğerleri 403 alır.
 *
 * Dizin: test oyuncusu başına tek kayıt (Worker'da tek MatchmakerDO('global') deposunda
 * `tester:<id>`; yeni sınıf ve göç yok). Yazma anları:
 *   - test kodu kabul edilince (katıldı),
 *   - test oyuncusunun profili yazılınca: ad değiştiyse hemen, değilse en çok saatte bir.
 * Bugünkü (dizinden önceki) test oyuncuları profillerini ilk eşitlediklerinde eklenir; katılma anı
 * bilinmediği için `legacy` işaretlenir ("ilk görülme").
 *
 * Uç nokta: GET /v1/owner/testers[?seen=1] → { testers, newSince, now }. `seen=1`: sekme açıldı,
 * sahibin `ownerSeenAt`'i şimdi olur (YENİ etiketleri bir sonraki açılışta kalkar).
 * Gizlilik: listede yalnız ad, eski ad, kısa kimlik, tarihler ve oyun sayısı (tam kimlik, jeton,
 * kod ya da şifre yok).
 */
import { type AccountRecord, type AccountStore, type ApiResult, isAccountId, secretMatches } from './account';
import { regCard } from './names';
import type { NameAuditRow } from './nameaudit';
import { isTesterRecord } from './spectate';

/** Ad değişmedikçe dizin en çok bu aralıkla yazılır (son görülme / oyun sayısı). */
export const TESTER_DIR_EVERY_MS = 60 * 60_000;

/** Dizindeki kayıt (sunucuda). */
export interface TesterEntry {
  id: string;
  name: string;
  /** Ad değiştiyse bir önceki ad. */
  prevName?: string;
  avatar?: string;
  color?: number;
  joinedAt: number;
  /** Katılma anı bilinmiyor (dizinden önceki test oyuncusu): joinedAt ilk görülme anıdır. */
  legacy?: boolean;
  seenAt: number;
  games: number;
}

/** Sahibe giden satır: tam kimlik yerine kısa kimlik. */
export type TesterRow = Omit<TesterEntry, 'id'> & { short: string };

export interface OwnerTestersReply {
  testers: TesterRow[];
  /** §64 kuru sayım: süzgece takılan eski kayıtlı adlar (yalnız yapımcıya; eski sunucuda yok). */
  nameAudit?: NameAuditRow[];
  /** Sahibin bir önceki bakışı (bundan sonra katılanlar YENİ). 0: hiç bakmadı. */
  newSince: number;
  now: number;
}

/** Dizine yazılacak güncel bilgi. */
export interface TesterUpdate {
  id: string;
  name: string;
  avatar?: string;
  color?: number;
  games: number;
  /** Test kodu şimdi kabul edildi. */
  joined?: boolean;
}

export interface TesterDir {
  upsert(u: TesterUpdate, now: number): Promise<void>;
  remove(id: string): Promise<void>;
  list(): Promise<TesterEntry[]>;
}

/** Ayarlardaki biçimle aynı kısa kimlik (ör. K-7Q2M). */
export function testerShortId(id: string): string {
  return `K-${id.slice(1, 5).toUpperCase()}`;
}

/** `OWNER_IDS` değeri → geçerli hesap kimlikleri. */
export function ownerIdsOf(raw: string | undefined | null): string[] {
  return String(raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(isAccountId);
}

/** Dizin kaydını güncel bilgiyle birleştirir. */
export function mergeTester(prev: TesterEntry | null, u: TesterUpdate, now: number): TesterEntry {
  const look = { ...(u.avatar ? { avatar: u.avatar } : {}), ...(u.color !== undefined ? { color: u.color } : {}) };
  if (!prev) return { id: u.id, name: u.name, ...look, joinedAt: now, ...(u.joined ? {} : { legacy: true }), seenAt: now, games: u.games };
  const renamed = !!u.name && !!prev.name && u.name !== prev.name;
  const next: TesterEntry = {
    id: prev.id,
    name: u.name || prev.name,
    ...(renamed ? { prevName: prev.name } : prev.prevName ? { prevName: prev.prevName } : {}),
    ...look,
    joinedAt: prev.joinedAt,
    ...(prev.legacy ? { legacy: true } : {}),
    seenAt: now,
    games: Math.max(prev.games, u.games),
  };
  return next;
}

const pick = (b: unknown) => (b && typeof b === 'object' ? (b as Record<string, unknown>) : {});

/** Hesap kaydından dizin bilgisi (kart; yoksa profildeki ad). */
export function testerUpdateOf(rec: AccountRecord, id: string): TesterUpdate {
  const card = regCard(rec, rec.card ?? null);
  const prof = pick(rec.profile);
  const name = card?.name ?? (typeof prof.name === 'string' ? prof.name.trim().slice(0, 24) : '');
  return {
    id,
    name,
    ...(card?.avatar ? { avatar: card.avatar } : {}),
    ...(card?.color !== undefined ? { color: card.color } : {}),
    games: card?.games ?? 0,
  };
}

/**
 * Test oyuncusunun dizin kaydını gerekiyorsa yazar (profil yazımı ve test kodu kabulünden sonra).
 * Test oyuncusu değilse hiçbir şey yapmaz. Hata atmaz; yazılamazsa sonraki eşitlemede yeniden dener.
 */
export async function syncTesterDir(store: AccountStore, id: string, dir: TesterDir, now = Date.now(), joined = false): Promise<boolean> {
  const rec = await store.load();
  if (!rec || !isTesterRecord(rec)) return false;
  const u = testerUpdateOf(rec, id);
  const last = rec.testerDir;
  if (!joined && last && last.name === u.name && now - last.at < TESTER_DIR_EVERY_MS) return false;
  try {
    await dir.upsert({ ...u, ...(joined ? { joined: true } : {}) }, now);
  } catch {
    return false;
  }
  // RPC sırasında başka bir istek kaydı değiştirmiş olabilir: güncelini al
  const cur = (await store.load()) ?? rec;
  await store.save({ ...cur, testerDir: { at: now, name: u.name } });
  return true;
}

/** Hesap silinirken: test oyuncusuysa dizinden düşer. */
export async function dropTesterDir(rec: AccountRecord, id: string, dir: TesterDir): Promise<void> {
  if (isTesterRecord(rec) || rec.testerDir) await dir.remove(id);
}

/** Sahibin listesi. `ownerIds`: sunucunun gizli değişkeninden. */
export async function ownerRequest(
  store: AccountStore,
  id: string,
  secret: string,
  ownerIds: readonly string[],
  dir: TesterDir,
  mark: boolean,
  now = Date.now(),
  /** §64 kuru sayım listesi (verilmezse yanıtta alan yok). */
  audit?: () => Promise<NameAuditRow[]>,
): Promise<ApiResult> {
  if (!ownerIds.includes(id)) return { status: 403, body: { error: 'Yetki yok.' } };
  const rec = await store.load();
  if (!rec || !(await secretMatches(rec, secret))) return { status: 401, body: { error: 'Hesap bulunamadı.' } };
  const list = await dir.list();
  // sahip(ler) de test oyuncusu olabilir: kendi listesinde görünmez
  const testers: TesterRow[] = list
    .filter((t) => !ownerIds.includes(t.id))
    .sort((a, b) => b.joinedAt - a.joinedAt)
    .map(({ id: full, ...rest }) => ({ ...rest, short: testerShortId(full) }));
  const newSince = rec.ownerSeenAt ?? 0;
  if (mark) await store.save({ ...rec, ownerSeenAt: now });
  const nameAudit = audit ? await audit().catch(() => undefined) : undefined;
  const body: OwnerTestersReply = { testers, newSince, now, ...(nameAudit ? { nameAudit } : {}) };
  return { status: 200, body };
}

/** HTTP yolu → sahip işlemi (yoksa null). */
export function ownerOpOf(method: string, path: string): 'testers' | null {
  return path === '/v1/owner/testers' && method === 'GET' ? 'testers' : null;
}

/** Bellekte dizin (yerel sunucu ve testler). */
export function memoryTesters(): TesterDir & { map: Map<string, TesterEntry> } {
  const map = new Map<string, TesterEntry>();
  return {
    map,
    upsert: async (u, now) => void map.set(u.id, mergeTester(map.get(u.id) ?? null, u, now)),
    remove: async (id) => void map.delete(id),
    list: async () => [...map.values()],
  };
}
