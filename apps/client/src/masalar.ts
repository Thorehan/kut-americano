import { CAP_EK_MASA, TABLES, TUM_MASALAR, ekMasaMi, type LockState, type MasaId, type MasaTanimi, type TableId } from '@kut/core';
import { tableLockOf } from './account';
import { sunucuYetenek } from './net/yetenek';

/**
 * Oyuncuya gösterilen online masalar. Ek masalar yalnız sunucu duyurursa görünür: tanımayan sunucu o masayı seçeni
 * sessizce Çaylak'a oturtur.
 */
let ek = false;

export const masalar = (): readonly MasaTanimi[] => (ek ? TUM_MASALAR : TABLES);

/** Sunucuya sorar; masa listesi değiştiyse true (öğrenilen yanıt saklanır, ulaşılamazsa sonra yine sorulur). */
export async function masalariOgren(): Promise<boolean> {
  const once = ek;
  const y = await sunucuYetenek();
  if (y) ek = y.includes(CAP_EK_MASA);
  return ek !== once;
}

/**
 * Maç bozulunca sıraya dönülecek masa: son seçilen (`son`: cihazdaki kayıt). Sunucu ek masayı duyurmuyorsa ya da KP
 * yetmiyorsa Çaylak.
 */
export async function donulecekMasa(son: string | null, kp: () => number): Promise<MasaId> {
  if (son && ekMasaMi(son)) await masalariOgren();
  return masalar().find((t) => t.id === son && t.fee <= kp())?.id ?? 'caylak';
}

/** Masanın kilidi (account.ts bütün masaları hesaplar, türü dört masayla yazılı). */
export const masaKilidi = (id: MasaId): LockState => tableLockOf(id as TableId);
