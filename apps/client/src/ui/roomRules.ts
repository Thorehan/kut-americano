import { CONTRACTS, FULL_ORDER, LobbyInfo, ORDER_MAX, SHORT_ORDER } from '@kut/core';

/**
 * Arkadaş odasının el ayarlarını okuma (§28 B, E): bekleme odası, ayar paneli ve gizli izleme aynı
 * özeti yazar. Eski sunucudan gelen lobi (yeni alanlar yok) de doğru okunur.
 */

/** Kural numarasına göre kısa ad (OYUN SIRASI şeridinin kutucukları). */
export const SHORT_NAMES: readonly string[] = [
  '3K', // 3'lü Küt
  '3S', // 3'lü Seri
  '3K+3S',
  '4K',
  '4S',
  '4K+3S',
  '4S+3K',
  '4K+4S',
  '2×4K',
  '2×4S',
  '5S',
  '5S+3K',
  '5S+4K',
  'Elden',
  'Çift',
];

/** Tahmini süre: ana menüdeki oranla (tam oyun 15 el ≈ 50 dk). */
export function estimateMinutes(hands: number): number {
  return Math.max(1, Math.round((hands * 50) / 15));
}

/** Lobinin el ayarı türü: gelişmiş (serbest sıra) · seçili eller · rastgele · sıralı. */
export type HandsKind = 'advanced' | 'picked' | 'random' | 'classic';

export interface RoomHands {
  kind: HandsKind;
  /** Uzunluk (temel ayar). */
  length: 'full' | 'short';
  /** Temel ayardaki seçili eller (null = tüm eller). */
  picked: number[] | null;
  /** Gelişmiş sıra (null = kapalı). */
  order: number[] | null;
  /** Oynanacak liste (rastgelede null). */
  list: number[] | null;
  /** Oynanacak el sayısı. */
  count: number;
  /** Toplam el sınırı (gelişmiş). */
  max: number;
}

export function roomHands(l: LobbyInfo): RoomHands {
  const order = l.order?.length ? l.order : null;
  const length = l.length === 'short' ? 'short' : 'full';
  // yeni sunucu `picked` yollar; eski sunucuda `rules` seçili ellerdir
  const picked = l.picked !== undefined ? (l.picked?.length ? l.picked : null) : (l.rules?.length ? l.rules : null);
  const max = Math.max(ORDER_MAX, l.maxRounds ?? ORDER_MAX);
  if (order) return { kind: 'advanced', length, picked, order, list: order, count: order.length, max };
  if (picked) return { kind: 'picked', length: 'full', picked, order, list: picked, count: picked.length, max };
  const n = length === 'short' ? SHORT_ORDER.length : FULL_ORDER.length;
  if (l.ruleOrder === 'random') return { kind: 'random', length, picked, order, list: null, count: n, max };
  return { kind: 'classic', length, picked, order, list: [...(length === 'short' ? SHORT_ORDER : FULL_ORDER)], count: n, max };
}

/** Tek satır özet: "Tekli · Tam · 15 el · ~50 dk". */
export function handsSummary(l: LobbyInfo): string {
  const h = roomHands(l);
  const mode = l.mode === 'team' ? "Takım 2'ye 2" : 'Tekli';
  const len = h.length === 'short' ? 'Kısa' : 'Tam';
  const kind = h.kind === 'advanced' ? 'Gelişmiş' : h.kind === 'picked' ? 'Seçili' : h.kind === 'random' ? `${len} · Rastgele` : len;
  return `${mode} · ${kind} · ${h.count} el · ~${estimateMinutes(h.count)} dk`;
}

/**
 * Bekleme odasındaki kısa el özeti (telefonda okunaklı tek satır): tam oyun sırasıyla "Tüm eller · 15",
 * değilse kısa adlar; sığmayanlar "… +N" olur (tam liste dokununca açılır). fits: yazı satıra sığar mı.
 */
export function handsBrief(l: LobbyInfo, fits: (s: string) => boolean): string {
  const h = roomHands(l);
  if (!h.list) return 'Her elin kuralı oranlarla çekilir';
  if (h.kind === 'classic' && h.length === 'full') return `Tüm eller · ${h.count}`;
  const names = h.list.map((i) => SHORT_NAMES[i] ?? '?');
  const full = names.join(' · ');
  if (fits(full)) return full;
  for (let n = names.length - 1; n >= 1; n--) {
    const s = `${names.slice(0, n).join(' · ')} … +${names.length - n}`;
    if (fits(s)) return s;
  }
  return `${names[0]} … +${names.length - 1}`;
}

/** Oynanacak ellerin listesi (küçük yazı): gelişmişte kısa adlarla, değilse tam adlarla. */
export function handsList(l: LobbyInfo): string {
  const h = roomHands(l);
  if (!h.list) return 'Her elin kuralı oranlarla çekilir';
  if (h.kind === 'advanced') return h.list.map((i) => SHORT_NAMES[i] ?? '?').join(' · ');
  return h.list.map((i) => CONTRACTS[i]?.name).filter(Boolean).join(' · ');
}
