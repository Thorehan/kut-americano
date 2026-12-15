import { CUSTOM_BASE, cleanCustomContracts, validContractIndex, type GameState } from '@kut/core';

/**
 * Yerel (botlu) oyunun otomatik kaydı: her hamleden sonra yazılır, oyun bitince silinir.
 * Uygulama kapanırsa (arama, sistemin kapatması) menüde "kaldığın yerden devam" sunulur.
 * Online oyunlar kaydedilmez (sunucu yeniden bağlanmayı zaten yönetir).
 */

const KEY = 'kut-save';
const VERSION = 1;
/** Özel elli oyun (§82): eski sürüm tanımları bilmez, bu yüzden kaydı açmasın diye ayrı sürüm yazılır. */
const VERSION_CUSTOM = 2;

interface SaveFile {
  v: number;
  at: number;
  state: GameState;
}

export function writeSave(state: GameState) {
  try {
    if (state.phase === 'gameOver') {
      localStorage.removeItem(KEY);
      return;
    }
    localStorage.setItem(KEY, JSON.stringify({ v: saveVersion(state), at: Date.now(), state } satisfies SaveFile));
  } catch {
    /* depolama dolu ya da yok: kayıtsız devam */
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* yok */
  }
}

/** Kaydın sürümü: yalnız özel elli oyun 2 yazar (hazır kurallı oyunun kaydı eskisiyle aynı kalır). */
export const saveVersion = (s: Pick<GameState, 'customContracts'>): number => (s.customContracts?.length ? VERSION_CUSTOM : VERSION);

/** Sürüm ile içerik tutarlı mı; özel ellerin tanımları geçerli ve her el numarasının karşılığı var mı. */
export function saveUsable(v: unknown, s: Pick<GameState, 'customContracts' | 'contractOrder'>): boolean {
  if (v !== saveVersion(s)) return false;
  if (v === VERSION) return !s.contractOrder.some((i) => i >= CUSTOM_BASE);
  const customs = cleanCustomContracts(s.customContracts);
  return !!customs && s.contractOrder.every((i) => validContractIndex(i, customs.length));
}

/** Geçerli bir kayıt varsa durumu döndürür (bozuk / eski sürüm kayıtları atılır). */
export function loadSave(): { state: GameState; at: number } | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const f = JSON.parse(raw) as SaveFile;
    const s = f?.state;
    if (!s || !Array.isArray(s.players) || s.players.length !== 4 || !Array.isArray(s.contractOrder) || !saveUsable(f.v, s) || s.phase === 'gameOver') {
      clearSave();
      return null;
    }
    return { state: s, at: f.at };
  } catch {
    clearSave();
    return null;
  }
}
