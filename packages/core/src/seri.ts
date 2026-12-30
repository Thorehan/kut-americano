import type { AccountStore } from './account';

/**
 * Görünen galibiyet serisi: üst üste kazanılan Maç Ara oyunları ve en yüksek seri. Yalnız sunucu sayar, herkes sıfırdan
 * başlar. Masa sayacının saydığı oyunlar sayılır (masa.ts); arkadaş odası ve botlarla oyun seriyi değiştirmez.
 * Potu kazanan +1 (paylaşan da), kazanamayan 0; oyunu yarıda bırakanın (ilk elde çıkıp maçı bozan dahil) ve çoğunu kopuk geçirenin (kopukOdul.ts) serisi 0.
 * En yüksek seri hiç düşmez.
 */
export interface SeriData {
  n: number;
  en: number;
  /** Son işlenen oyunun kimliği: aynı bildirim ikinci kez gelirse sayılmaz. */
  last?: string;
  /** Masada bağlı kimse kalmadı, oyun bitmeyebilir: sonucu bu ana dek gelmezse oyun yarıda bırakılmış sayılır. */
  aski?: { id: string; until: number };
}

/** Oda → hesap: biten oyunun seriye etkisi. */
export interface SeriOyunu {
  id: string;
  win: boolean;
}

/** Oda → hesap: oyuncu çıktı; `until` varsa çıkmadı, oyun askıda kaldı. */
export interface SeriYarim {
  id: string;
  until?: number;
}

/** Hesabın kendisine giden sayılar (profil yanıtındaki `seri`). */
export interface SeriView {
  simdi: number;
  en: number;
}

/** Başkalarının gördüğü alanlar (masa, oda, eşleşme penceresi, arkadaş kartı); 0 olan gitmez. Yalnız sunucu yazar. */
export interface SeriAlan {
  /** Süren galibiyet serisi. */
  seri?: number;
  /** En yüksek galibiyet serisi. */
  enSeri?: number;
}

const UST = 1e6;

export function seriView(d: SeriData | undefined, now = Date.now()): SeriView {
  return { simdi: !d || (d.aski && now >= d.aski.until) ? 0 : d.n, en: d?.en ?? 0 };
}

export const seriAlan = (v: SeriView | undefined | null): SeriAlan => ({ ...(v?.simdi ? { seri: v.simdi } : {}), ...(v?.en ? { enSeri: v.en } : {}) });

/** Karta hesaptaki seriyi yazar, kartta duran başka değeri siler. Değişiklik yoksa aynı nesne döner. */
export function seriCard<T extends SeriAlan>(d: SeriData | undefined, card: T, now = Date.now()): T {
  const a = seriAlan(seriView(d, now));
  if (card.seri === a.seri && card.enSeri === a.enSeri) return card;
  const { seri: _, enSeri: __, ...rest } = card;
  return { ...rest, ...a } as T;
}

/** Biten oyun. Başka bir oyun askıdaysa o yarıda bırakılmıştır: seri önce sıfırlanır. */
export function applySeri(d: SeriData | undefined, g: SeriOyunu): SeriData {
  if (d?.last === g.id) return d;
  const once = d && (!d.aski || d.aski.id === g.id) ? d.n : 0;
  const n = g.win ? Math.min(UST, once + 1) : 0;
  return { n, en: Math.max(d?.en ?? 0, n), last: g.id };
}

/** Yarıda kalan oyunu hesaba yazar (yalnız sunucu içinden). Sıfırlanacak seri yoksa yazma yapılmaz. */
export async function seriYarim(store: AccountStore, x: SeriYarim, now = Date.now()): Promise<void> {
  const rec = await store.load();
  const d = rec?.seri;
  if (!rec || !d?.n || d.last === x.id || (x.until && d.aski?.id === x.id)) return;
  const seri: SeriData = x.until && !d.aski ? { ...d, aski: { id: x.id, until: x.until } } : { n: 0, en: d.en, last: x.id };
  await store.save({ ...rec, seri, ...(rec.card ? { card: seriCard(seri, rec.card, now) } : {}) });
}
