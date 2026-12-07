/**
 * §64 kuru sayım: bugünkü süzgece (R3 uygunsuz, R4 ayrılmış/yapımcı taklidi) takılan ESKİ kayıtlı adlar.
 *
 * Hiçbir ad değişmez, oyuncuya hiçbir şey görünmez: yalnız sayılır ve yapımcıya özel listeye yazılır
 * (TEST ARAÇLARI → yapımcı sekmesi). nameLost uygulaması ayrı karar.
 *
 * Ne zaman bakılır: hesap profilini okuduğunda (oyun açılışı, GET /v1/profile). Denetim bellekte
 * yapılır; yazım YALNIZ durum değişince olur:
 *   - ad ilk kez takıldı ya da takılan ad değişti → dizine 1 yazım + hesap kaydına 1 yazım;
 *   - takılan ad artık temiz (oyuncu adını değiştirdi) → dizinden silme + hesap kaydına 1 yazım;
 *   - aksi hâlde (temiz ad ya da zaten yazılmış) → yazım yok.
 * Dizin: Worker'da tek MatchmakerDO('global') deposunda `nameaudit:<id>` (K10 test oyuncusu dizini
 * gibi; yeni sınıf ve göç yok). Hesap silinince düşer.
 */
import { type AccountRecord, type AccountStore } from './account';
import { DEFAULT_NAME_RE, isBadName, isReservedName, nameKey } from './nametext';
import { testerShortId } from './testers';

export type NameAuditReason = 'reserved' | 'bad';

/** Dizindeki kayıt (sunucuda; tam kimlik yalnız anahtar ve silme için). */
export interface NameAuditEntry {
  id: string;
  name: string;
  reason: NameAuditReason;
  /** İlk görülme. */
  at: number;
}

/** Yapımcıya giden satır: tam kimlik yerine kısa kimlik. */
export type NameAuditRow = Omit<NameAuditEntry, 'id'> & { short: string };

export interface NameAuditDir {
  put(e: NameAuditEntry): Promise<void>;
  remove(id: string): Promise<void>;
  list(): Promise<NameAuditEntry[]>;
}

/** Ad bugünkü süzgece takılıyor mu (yapımcının kendi adı R4'ten muaf). */
export function nameAuditReason(name: string, owner = false): NameAuditReason | null {
  if (!name) return null;
  // sunucunun verdiği varsayılan ad ("Oyuncu 57612") seçilemez ama meşrudur: sayılmaz
  if (DEFAULT_NAME_RE.test(nameKey(name))) return null;
  if (isReservedName(name, { owner })) return 'reserved';
  if (isBadName(name)) return 'bad';
  return null;
}

/** Hesabın kayıtlı (görünen) adı; kayıt yoksa eski istemcinin kartındaki ad. */
export function auditedName(rec: AccountRecord): string {
  return rec.nameReg?.display ?? (typeof rec.card?.name === 'string' ? rec.card.name : '');
}

/**
 * Profil okunduktan sonra: gerekirse dizini ve hesap kaydındaki işareti günceller. Hata atmaz;
 * yazılamazsa bir sonraki okumada yeniden dener. Döner: yazım oldu mu.
 */
export async function syncNameAudit(store: AccountStore, id: string, dir: NameAuditDir, owner = false, now = Date.now()): Promise<boolean> {
  const rec = await store.load();
  if (!rec) return false;
  const name = auditedName(rec);
  const reason = nameAuditReason(name, owner);
  const mark = rec.nameAudit;
  if (reason && mark?.name === name) return false;
  if (!reason && !mark) return false;
  try {
    if (reason) await dir.put({ id, name, reason, at: mark?.at ?? now });
    else await dir.remove(id);
  } catch {
    return false;
  }
  const cur = (await store.load()) ?? rec;
  const next: AccountRecord = { ...cur };
  if (reason) next.nameAudit = { name, at: mark?.at ?? now };
  else delete next.nameAudit;
  await store.save(next);
  return true;
}

/** Hesap silinirken: listedeyse düşer. */
export async function dropNameAudit(rec: AccountRecord, id: string, dir: NameAuditDir): Promise<void> {
  if (rec.nameAudit) await dir.remove(id);
}

/** Yapımcının listesi: en yeni önce, yapımcı(lar) hariç. */
export function nameAuditRows(list: NameAuditEntry[], ownerIds: readonly string[]): NameAuditRow[] {
  return list
    .filter((e) => !ownerIds.includes(e.id))
    .sort((a, b) => b.at - a.at)
    .map(({ id, ...rest }) => ({ ...rest, short: testerShortId(id) }));
}

/** Bellekte dizin (yerel sunucu ve testler). */
export function memoryNameAudit(): NameAuditDir & { map: Map<string, NameAuditEntry> } {
  const map = new Map<string, NameAuditEntry>();
  return {
    map,
    put: async (e) => void map.set(e.id, e),
    remove: async (id) => void map.delete(id),
    list: async () => [...map.values()],
  };
}
