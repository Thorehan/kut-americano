import type { MasaId, MatchPref } from '@kut/core';
import { matchQueue } from './net/matchmaking';

/** Maç sonundaki "Yeniden ara": menü bu kayıtla açılınca aynı tür ve masayla aramaya başlar. */
export const TEKRAR_KEY = 'yenidenAra';

export interface Tekrar {
  pref: MatchPref;
  table: MasaId;
}

const oku = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};

/**
 * Biten maçın türü ve masası. `masa`: sunucunun bildirdiği masa. Sayfa maç sırasında yenilendiyse sıra sıfırlanmıştır:
 * tür (ve eski sunucuda masa) cihazda saklanan son seçimden gelir.
 */
export function sonArama(masa?: MasaId): Tekrar {
  const sirada = matchQueue.since > 0;
  const pref = sirada ? matchQueue.pref : (oku('kut-online-pref') as MatchPref | null);
  return { pref: pref ?? 'short', table: masa ?? (sirada ? matchQueue.table : ((oku('kut-online-table') as MasaId | null) ?? 'caylak')) };
}
