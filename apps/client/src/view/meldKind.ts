import type { Meld, MeldKind, MeldShape } from '@kut/core';

/**
 * İki okeyle açılan belirsiz per (tek gerçek taş + okeyler, ör. 6 · okey · okey): küt mü seri mi taşlardan
 * anlaşılmaz, altına küçük "seri" / "küt" yazılır. Öteki perlerde (iki gerçek taş yeter) yazı yok.
 */
export function kindNote(m: Pick<Meld, 'kind' | 'tiles'>): 'seri' | 'küt' | null {
  if (m.kind === 'cift' || m.tiles.length < 3 || m.tiles.filter((t) => !t.joker).length !== 1) return null;
  return m.kind === 'seri' ? 'seri' : 'küt';
}

/** Yazının ölçüleri: perle birlikte küçülür ama 13'ün altına inmez. Yazı taşın alt dudağına biner, OKEY yazısına değmez. */
export function kindNoteSize(scale: number): { font: number; h: number; over: number } {
  const font = Math.max(13, Math.min(17, Math.round(42.5 * scale)));
  return { font, h: font + 2, over: 20 * scale };
}

const SUFFIX = ["'li", "'li", "'lü", "'lü", "'li", "'lı", "'li", "'li", "'lu", "'lu", "'li", "'li", "'lü"];

/** Seçim kartının adı: "12'li Küt" · "11 · 12 · 13 Seri". */
export function kindTitle(sh: Pick<MeldShape, 'kind' | 'value' | 'tiles'>): string {
  if (sh.kind === 'seri') return `${sh.tiles.map((_, i) => sh.value + i).join(' · ')} Seri`;
  return `${sh.value}${SUFFIX[sh.value - 1]} Küt`;
}

/** Yere indirirken gönderilecek türler; hiç seçim yapılmadıysa alan hiç gitmez (hamle bugünkü gibi). */
export function kindsField(n: number, kinds: readonly (MeldKind | null | undefined)[]): { kinds?: (MeldKind | null)[] } {
  return kinds.some(Boolean) ? { kinds: Array.from({ length: n }, (_, i) => kinds[i] ?? null) } : {};
}
