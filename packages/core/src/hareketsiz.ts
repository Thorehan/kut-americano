/**
 * Uzun süre açılmayan misafir hesap silinir (24 ay); en az 30 gün önce Posta kutusuna uyarı düşer. Sunucu ayarı
 * kapalıyken yalnız son açılış günü tutulur: uyarı da silme de yapılmaz.
 *
 * - Yalnız kayıtsız hesap. Kayıtlı hesap, test oyuncusu ve yapımcı hesabı hiç silinmez.
 * - Açılış = sunucudan profil okuma ya da yazma; hesabı açan her istek süreyi baştan başlatır.
 * - Misafirin e-postası yoktur: uyarı yalnız oyunun içinden ulaşır. Oyunu açan zaten silinmekten çıkar.
 */
import { type AccountStore, isRegistered } from './account';
import { addMail } from './posta';
import { isTesterRecord } from './spectate';

const DAY = 86_400_000;

export const HAREKETSIZ = {
  /** Son açılıştan silmeye: 24 ay (artık gün payıyla). */
  silMs: 731 * DAY,
  /** Uyarıdan silmeye en az. */
  uyariMs: 30 * DAY,
  /** Son açılış en çok günde bir yazılır. */
  yazMs: DAY,
  /** Hesap en geç bu arayla yeniden denetlenir. */
  denetMs: 180 * DAY,
} as const;

/** Hesap kaydındaki son açılış (yalnız misafirde). `id`: alarm kendi hesabının kimliğini bilmez. */
export interface GorulmeData {
  id: string;
  at: number;
  /** Uyarının yazıldığı an. */
  uyari?: number;
}

const UYARI = {
  title: 'Hesabın silinmek üzereydi',
  text: 'Uzun süre açılmayan misafir hesaplar 24 ay sonra silinir. Oyunu açtığın için süre yeniden başladı, ilerlemen duruyor.',
};

/** Hesap açıldı. true: kayıt yenilendi, çağıran denetim zamanını kurar. */
export async function hesapGoruldu(store: AccountStore, id: string, now = Date.now()): Promise<boolean> {
  const rec = await store.load();
  if (!rec) return false;
  const g = rec.gorulme;
  if (isRegistered(rec)) {
    if (g) {
      const { gorulme: _, ...rest } = rec;
      await store.save(rest);
    }
    return false;
  }
  if (g && g.uyari === undefined && now - g.at < HAREKETSIZ.yazMs) return false;
  await store.save({ ...rec, gorulme: { id, at: now } });
  return true;
}

/**
 * Denetim (hesabın kendi alarmı): `sil` silinecek hesap, `sonra` bir sonraki denetim anı, null: bu hesapta kural yok.
 * Uyarı yazılmadan ve üstünden süresi geçmeden hiçbir hesap `sil` dönmez.
 */
export async function hareketsizDenet(store: AccountStore, acik: boolean, ownerIds: readonly string[], now = Date.now()): Promise<{ sil: string } | { sonra: number } | null> {
  const rec = await store.load();
  const g = rec?.gorulme;
  if (!rec || !g || isRegistered(rec) || isTesterRecord(rec) || ownerIds.includes(g.id)) return null;
  const sonra = (t: number) => ({ sonra: Math.min(t, now + HAREKETSIZ.denetMs) });
  if (!acik) return sonra(now + HAREKETSIZ.denetMs);
  const son = Math.max(g.at, rec.updatedAt);
  const uyariAt = son + HAREKETSIZ.silMs - HAREKETSIZ.uyariMs;
  if (now < uyariAt) return sonra(uyariAt);
  // uyarıdan sonra açılmışsa o uyarı sayılmaz
  if (g.uyari === undefined || g.uyari < son) {
    await store.save(addMail({ ...rec, gorulme: { ...g, uyari: now } }, { id: `h:${now.toString(36)}`, k: 'bilgi', ...UYARI, at: now }, now));
    return sonra(now + HAREKETSIZ.uyariMs);
  }
  const silAt = Math.max(son + HAREKETSIZ.silMs, g.uyari + HAREKETSIZ.uyariMs);
  return now >= silAt ? { sil: g.id } : sonra(silAt);
}
