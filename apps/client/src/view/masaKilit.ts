import { TUM_MASALAR, type LockState, type MasaId, type MasaTanimi } from '@kut/core';

/**
 * Online masa kartlarının durumu (saf hesap): kilitli mi, KP mi yetmiyor, koşul satırları ne yazar; hangi masa
 * yeni açıldı. Eşikler ve sayım çekirdekte (masa.ts), çizim ui/masaKilidi.ts ve ui/onlineMac.ts.
 */

/** Sunucunun saydığı online seviyenin ekrandaki adı (profildeki "Seviye" ile karışmasın). */
export const MASA_SEVIYE = 'Masa seviyesi';

/** Masa adının "-de" eki; ad çekirdekteki listeden okunur, değişirse yalnız bu ek gözden geçirilir. */
const DE: Record<MasaId, string> = { caylak: "'ta", esnaf: "'ta", usta: "'da", ustabasi: "'nda", aga: "'da", pasa: "'da" };
const masada = (id: MasaId): string => `${TUM_MASALAR.find((t) => t.id === id)!.name}${DE[id]}`;

export interface Kosul {
  /** Karttaki kısa ad ("Çaylak'ta kazan") ve açıklama penceresindeki ad ("Çaylak'ta galibiyet"). */
  kisa: string;
  uzun: string;
  /** Koşulu aşan değer koşul kadar gösterilir (7/5 yazmaz). */
  var: number;
  gerek: number;
}

/**
 * Kilitli masanın iki koşulu; açık masada boş. Koşul masası ile bu masa arasında başka masa varsa oradaki galibiyet de
 * sayılır, satır bunu söyler (kısa ad iki satır olur). `liste`: gösterilen masalar, ücret sırasıyla.
 */
export function kosullar(id: MasaId, l: LockState, liste: readonly MasaTanimi[]): Kosul[] {
  if (l.open || !l.level || !l.wins) return [];
  const sira = (t: MasaId) => liste.findIndex((x) => x.id === t);
  const ust = sira(id) - sira(l.wins.table) > 1;
  const yer = masada(l.wins.table);
  const k = (kisa: string, uzun: string, have: number, need: number): Kosul => ({ kisa, uzun, var: Math.min(have, need), gerek: need });
  return [k(MASA_SEVIYE, MASA_SEVIYE, l.level.have, l.level.need), k(ust ? `${yer} ya da\nüstünde kazan` : `${yer} kazan`, `${yer}${ust ? ' ya da üstünde' : ''} galibiyet`, l.wins.have, l.wins.need)];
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
  acik: MasaId[];
  yeni: MasaId[];
}

/**
 * Son kayda göre yeni açılan masa. İlk kayıtta (yeni cihaz, başka hesap) kutlama olmaz: masalar çoktan açılmış olabilir.
 * `kutla`: açılma penceresi gösterilecek masa (birden çoksa en üstteki). Kayıt bütün masaları tutar: ek masalar bir süre
 * gösterilmezse (`acikMi` false) açılmışlıkları unutulmaz, geri gelince yeniden kutlanmaz.
 */
export function masaAcilis(onceki: MasaKayit | null, id: string, acikMi: (t: MasaId) => boolean): { kayit: MasaKayit; kutla: MasaId | null } {
  const acik = TUM_MASALAR.map((t) => t.id).filter(acikMi);
  if (!onceki || onceki.id !== id) return { kayit: { id, acik, yeni: [] }, kutla: null };
  const yeni = acik.filter((t) => !onceki.acik.includes(t));
  return { kayit: { id, acik: TUM_MASALAR.map((t) => t.id).filter((t) => acik.includes(t) || onceki.acik.includes(t)), yeni: [...onceki.yeni.filter((t) => !yeni.includes(t)), ...yeni] }, kutla: yeni[yeni.length - 1] ?? null };
}
