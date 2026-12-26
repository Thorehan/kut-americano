import type { GameState } from '@kut/core';

/**
 * Bir oyunun cihazdaki izi (rozet sayaçları için). Kaydedilip sürdürülen ya da yeniden bağlanılan oyunda
 * masa yeniden kurulur; bu oyunda yenen işlek cezası burada saklanır (el geçmişindeki ek cezalar okeyi
 * alınma ve elde okey kalma cezalarıyla aynı tutarda toplandığı için işlek oradan ayrılamıyor).
 */

const KEY = 'kut-islek';
const GOREV_KEY = 'kut-gorev-bas';

/** Oyunun anahtarı: yerel oyunda tohum; çevrimiçinde (tohum gizli) oyunun değişmeyen alanları. */
export function gameKey(s: Pick<GameState, 'seed' | 'mode' | 'firstRound' | 'contractOrder' | 'players'>): string {
  if (s.seed) return `s:${s.seed}`;
  return `o:${s.mode}:${s.firstRound}:${s.contractOrder.join('.')}:${s.players.map((p) => p.name).join('|')}`;
}

/** Bu oyunda yenen işlek cezası (başka oyunun kaydıysa 0). */
export function readIslek(key: string): number {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { k?: unknown; n?: unknown } | null;
    return v && v.k === key && typeof v.n === 'number' && v.n > 0 ? Math.floor(v.n) : 0;
  } catch {
    return 0;
  }
}

export function writeIslek(key: string, n: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ k: key, n }));
  } catch {
    /* depolama yok: bu oturumda sayaç masada kalır */
  }
}

export function clearIslek() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(GOREV_KEY); // aynı oyuncularla kurulan yeni oyunun anahtarı aynı olabilir
  } catch {
    /* yok */
  }
}

/** Görevlerin oyun başındaki ilerlemesi: oyunun kaydı varsa o, yoksa `simdi` kaydedilir (sürdürülen oyunda baştaki kalır). */
export function gorevBasi(key: string, simdi: Record<string, number>): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(GOREV_KEY) ?? 'null') as { k?: unknown; g?: unknown } | null;
    if (v && v.k === key && v.g && typeof v.g === 'object') return v.g as Record<string, number>;
    localStorage.setItem(GOREV_KEY, JSON.stringify({ k: key, g: simdi }));
  } catch {
    /* depolama yok: bu oturumdaki durum kullanılır */
  }
  return simdi;
}
