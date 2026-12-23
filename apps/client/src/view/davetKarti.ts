import type { Invite } from '../net/friends';

/**
 * Menüdeki çağrı kartının derinliği: Arkadaşlar, Online Oyna, Botlarla Oyna, Kurallar, Ayarlar ve posta
 * pencerelerinin (1000–1100) üstünde; onay kutuları (1200+), hesap uyarıları ve "Maç bulundu"nun (1500) altında.
 */
export const DAVET_DERINLIK = 1150;

/**
 * Kartta yazan her şey ve "Katıl"ın gideceği oda. Aynı arkadaş yeni oda açıp yeniden çağırırsa (ya da odadaki kişi
 * sayısı, süre değişirse) anahtar değişir ve kart yenilenir; yalnız arkadaşa bakılsaydı eski odanın kartı kalırdı.
 */
export function davetAnahtari(inv: Invite | undefined): string {
  if (!inv) return '';
  const { code, mode, length, n } = inv.room;
  return [inv.ref, code, inv.exp, mode, length, n].join('|');
}

/** Kartın menüdeki üst kenarı ve boyu (Botlarla Oyna yazısıyla alt çubuk arası, y 498–586). */
export const DAVET_Y = 498;
export const DAVET_H = 88;
const PENCEREDE = { ust: 2, olcek: 0.9 };

/**
 * Kartın kabının yeri. Pencere açıkken bildirimler gibi ekranın en üstüne geçer: menüdeki yerinde kalsaydı "Başla" ve
 * "Maç Ara" düğmelerini örterdi. Orada %90 boydadır; alt kenarı (81) Arkadaşlar'ın sekmelerine (82) değmez.
 */
export function davetYeri(pencere: boolean, genislik: number): { x: number; y: number; scale: number } {
  if (!pencere) return { x: 0, y: 0, scale: 1 };
  const { ust, olcek } = PENCEREDE;
  return { x: (genislik / 2) * (1 - olcek), y: ust - DAVET_Y * olcek, scale: olcek };
}

/** Oda, profil ve mağazada kartın derinliği: o ekranların pencerelerinin (en çok 4000) üstünde, uyarıların (4500) ve "bağlanıyor"un (5000) altında. */
export const DAVET_DERINLIK_EKRAN = 4100;

/** Gösterilecek çağrı: en son gelen; içinde olduğum odaya çağrı gösterilmez. */
export function gosterilecekDavet(davetler: readonly Invite[], oda?: string): Invite | undefined {
  const uygun = davetler.filter((d) => d.room.code !== oda);
  return uygun[uygun.length - 1];
}
