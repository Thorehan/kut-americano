import { TABLES, type LockState, type TableId } from '@kut/core';

/**
 * Online masa kartlarının durumu (saf hesap): kilitli mi, KP mi yetmiyor, koşul satırları ne yazar; hangi masa
 * yeni açıldı. Eşikler ve sayım çekirdekte (masa.ts), çizim ui/masaKilidi.ts ve ui/onlineMac.ts.
 */

/** Sunucunun saydığı online seviyenin ekrandaki adı (profildeki "Seviye" ile karışmasın). */
export const MASA_SEVIYE = 'Masa seviyesi';

const DE: Record<TableId, string> = { caylak: "Çaylak'ta", esnaf: "Esnaf'ta", usta: "Usta'da", aga: "Ağa'da" };

export interface Kosul {
  /** Karttaki kısa ad ("Çaylak'ta kazan") ve açıklama penceresindeki ad ("Çaylak'ta galibiyet"). */
  kisa: string;
  uzun: string;
  /** Koşulu aşan değer koşul kadar gösterilir (7/5 yazmaz). */
  var: number;
  gerek: number;
}

/** Kilitli masanın iki koşulu; açık masada boş. */
export function kosullar(l: LockState): Kosul[] {
  if (l.open || !l.level || !l.wins) return [];
  const k = (kisa: string, uzun: string, have: number, need: number): Kosul => ({ kisa, uzun, var: Math.min(have, need), gerek: need });
  return [k(MASA_SEVIYE, MASA_SEVIYE, l.level.have, l.level.need), k(`${DE[l.wins.table]} kazan`, `${DE[l.wins.table]} galibiyet`, l.wins.have, l.wins.need)];
}

/** Dört gerçek oyuncuda pot; botlar giriş ödemez, o yüzden "en çok". */
export const potEnCok = (fee: number): number => fee * 4;

export type MasaDurum = 'acik' | 'kilitli' | 'kpaz';

/** Kilit KP'den önce gelir: kilitli masada ücretin yetip yetmediği söylenmez. */
export function masaDurum(fee: number, kp: number, l: LockState): MasaDurum {
  return !l.open ? 'kilitli' : fee > kp ? 'kpaz' : 'acik';
}

/** Cihazdaki kayıt: açık olduğu görülen masalar ve henüz seçilmemiş yeni masalar (kartta YENİ yazar). */
export interface MasaKayit {
  id: string;
  acik: TableId[];
  yeni: TableId[];
}

/**
 * Son kayda göre yeni açılan masa. İlk kayıtta (yeni cihaz, başka hesap) kutlama olmaz: masalar çoktan açılmış olabilir.
 * `kutla`: açılma penceresi gösterilecek masa (birden çoksa en üstteki).
 */
export function masaAcilis(onceki: MasaKayit | null, id: string, acikMi: (t: TableId) => boolean): { kayit: MasaKayit; kutla: TableId | null } {
  const acik = TABLES.map((t) => t.id).filter(acikMi);
  if (!onceki || onceki.id !== id) return { kayit: { id, acik, yeni: [] }, kutla: null };
  const yeni = acik.filter((t) => !onceki.acik.includes(t));
  return { kayit: { id, acik: TABLES.map((t) => t.id).filter((t) => acik.includes(t) || onceki.acik.includes(t)), yeni: [...onceki.yeni.filter((t) => !yeni.includes(t)), ...yeni] }, kutla: yeni[yeni.length - 1] ?? null };
}
