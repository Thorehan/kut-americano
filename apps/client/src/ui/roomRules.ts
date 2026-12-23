import { CUSTOM_NAME_LONG, FULL_ORDER, LobbyInfo, ORDER_MAX, SHORT_ORDER, contractAt, contractOf, hasCift, type Contract, type CustomContract, type GameState, type RoundResult } from '@kut/core';
import { isaretle } from '../view/tasliYazi';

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

/** Kısa ad: hazır elde yukarıdaki tablo, özel elde (§82) tanımdan ("2Ç+2×3K"). */
export function shortOf(i: number, customs?: readonly CustomContract[]): string {
  return SHORT_NAMES[i] ?? contractAt(i, customs)?.short?.replace(/ \+ /g, '+') ?? '?';
}

/** Dar yerde (kural kartı, şerit, el sonu başlığı) ad: uzun özel el adı kısa biçimle ("2Ç + 4K + 5S + 3S"). */
export function tightName(c: Contract): string {
  return c.custom && c.name.length > CUSTOM_NAME_LONG ? (c.short ?? c.name) : c.name;
}

/** Kural kartının açıklaması (2 satır): özel elde tam açıklama sığmaz, kısası yazılır; uzun ad buraya iner.
 * Örnek taşlar `{k7}` işaretiyle gelir (view/tasliYazi). */
export function cardDescription(c: Contract): string {
  if (!c.custom) return c.descriptionParts ? isaretle(c.descriptionParts) : c.description;
  const tiles = c.reqs.reduce((n, r) => n + r.size, 0);
  if (c.name.length > CUSTOM_NAME_LONG) return `${c.name}: hepsini aynı anda aç.`;
  const open = c.reqs.length > 1 ? `Hepsini aynı anda aç (${tiles} taş).` : `${tiles} taşla aç.`;
  return hasCift(c) ? `${open} Çift: aynı renk, aynı sayı.` : open;
}

/** Biten elin adı: özel elde dar yere sığan biçim. `ri`: oyunun kaçıncı eli (0'dan). */
export function resultName(s: GameState, r: RoundResult, ri: number, short = false): string {
  if (!r.custom) return r.contractName;
  const c = contractOf(s, s.firstRound + ri);
  return short ? (c.short ?? c.name) : tightName(c);
}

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
  /** Odadaki özel el tanımları (§82); numaralar CUSTOM_BASE + i. */
  customs: CustomContract[];
}

export function roomHands(l: LobbyInfo): RoomHands {
  const order = l.order?.length ? l.order : null;
  const length = l.length === 'short' ? 'short' : 'full';
  // yeni sunucu `picked` yollar; eski sunucuda `rules` seçili ellerdir
  const picked = l.picked !== undefined ? (l.picked?.length ? l.picked : null) : (l.rules?.length ? l.rules : null);
  const max = Math.max(ORDER_MAX, l.maxRounds ?? ORDER_MAX);
  const customs = l.custom ?? [];
  if (order) return { kind: 'advanced', customs, length, picked, order, list: order, count: order.length, max };
  if (picked) return { kind: 'picked', customs, length: 'full', picked, order, list: picked, count: picked.length, max };
  const n = length === 'short' ? SHORT_ORDER.length : FULL_ORDER.length;
  if (l.ruleOrder === 'random') return { kind: 'random', customs, length, picked, order, list: null, count: n, max };
  return { kind: 'classic', customs, length, picked, order, list: [...(length === 'short' ? SHORT_ORDER : FULL_ORDER)], count: n, max };
}

/** Tek satır özet: "Tekli · Tam · 15 el · ~50 dk". */
export function handsSummary(l: LobbyInfo): string {
  const h = roomHands(l);
  const mode = l.mode === 'team' ? "Takım 2'ye 2" : 'Tekli';
  const len = h.length === 'short' ? 'Kısa' : 'Tam';
  const kind = h.customs.length ? 'Özel elli' : h.kind === 'advanced' ? 'Gelişmiş' : h.kind === 'picked' ? 'Seçili' : h.kind === 'random' ? `${len} · Rastgele` : len;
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
  const names = h.list.map((i) => shortOf(i, h.customs));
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
  if (h.kind === 'advanced') return h.list.map((i) => shortOf(i, h.customs)).join(' · ');
  return h.list.map((i) => contractAt(i, h.customs)?.name).filter(Boolean).join(' · ');
}
