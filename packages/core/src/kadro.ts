import type { Game, GameState } from './game';
import type { Contract } from './contracts';
import { dizGroups, type DizBy } from './diz';
import type { RackLayout } from './spectate';
import type { Tile } from './tiles';

/**
 * Eşleşme kadrosu: Maç Ara odasında boş kalan koltuğa sunucunun oturttuğu oyuncu. Bu dosya yalnız yardımcı işlevleri
 * tutar; kadronun kendisi ve bütün süreler sunucu ayarından gelir. Ayar yoksa hiçbir odada kadro koltuğu olmaz ve oda
 * eskisi gibi davranır.
 */

/** En kısa ve en uzun süre (ms). */
export type Aralik = readonly [number, number];

/** Kadro koltuğunun hamle süreleri; sunucu ayarından gelir. */
export interface KadroTempo {
  /** Yan taş sorusuna cevap. */
  istek: Aralik;
  /** Yandan alma ya da ortadan çekme. */
  cek: Aralik;
  /** Turdaki ilk oynama. */
  oyna: Aralik;
  /** Aynı turdaki sonraki oynamalar. */
  devam: Aralik;
  /** El sonunda hazır verme. */
  hazir: Aralik;
  /** Tempo düzeyinin çarpanı (ağır, hızlı). */
  hiz: readonly [number, number];
}

const TEMPO_UST = 60_000;
const ARALIKLAR = ['istek', 'cek', 'oyna', 'devam', 'hazir'] as const;

/** Sunucu ayarındaki süreleri doğrular; bir alan bile bozuksa null (kadro kullanılmaz). */
export function kadroTempo(raw: unknown): KadroTempo | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const cift = (v: unknown, lo: number, hi: number): [number, number] | null =>
    Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi) ? [v[0], v[1]] : null;
  const out: Record<string, Aralik> = {};
  for (const k of ARALIKLAR) {
    const a = cift(o[k], 0, TEMPO_UST);
    if (!a || a[0] > a[1]) return null;
    out[k] = a;
  }
  const hiz = cift(o.hiz, 0.1, 10);
  return hiz ? ({ ...out, hiz } as unknown as KadroTempo) : null;
}

/**
 * Aralıktan bir süre: çoğu alt uca yakın, seyrek olarak uzun. `agirlik` (0..1) kararın zorluğudur: zor kararda uzun
 * süreler sıklaşır.
 */
export function kadroSure(a: Aralik, carpan: number, agirlik: number, rand: () => number): number {
  const us = 3 - 1.5 * Math.min(1, Math.max(0, agirlik));
  return (a[0] + (a[1] - a[0]) * rand() ** us) * carpan;
}

/** Oyuncunun önündeki kararın zorluğu (0..1): açmış oyuncu ve elin sonu daha çok düşündürür. */
export function kararAgirligi(game: Game, seat: number): number {
  const s = game.state;
  return (s.players[seat].opened ? 0.5 : 0.2) + (s.deck.length <= 20 ? 0.4 : 0);
}

const SATIR = 15;

/** Eldeki taşlardan oyuncunun dizmiş olacağı ıstaka: gruplar arasında boşluk, sığmazsa boşluksuz. */
export function kadroDizilimi(hand: readonly Tile[], by: DizBy, reqs?: Contract['reqs']): RackLayout {
  const groups = dizGroups(hand, by, reqs).map((g) => g.map((t) => (t ? t.id : null)));
  const slots: (number | null)[] = [];
  for (const g of groups) {
    if (slots.length % SATIR && (slots.length % SATIR) + g.length > SATIR && g.length <= SATIR) while (slots.length % SATIR) slots.push(null);
    slots.push(...g);
    if (slots.length % SATIR) slots.push(null);
  }
  while (slots.length && slots[slots.length - 1] === null) slots.pop();
  if (slots.length <= SATIR * 2) return { cols: SATIR, slots: [...slots, ...Array<null>(SATIR * 2 - slots.length).fill(null)] };
  // boşluklu dizilim sığmadı
  const ids = groups.flat().filter((x): x is number => x !== null);
  const cols = Math.max(SATIR, Math.ceil(ids.length / 2));
  return { cols, slots: [...ids, ...Array<null>(cols * 2 - ids.length).fill(null)] };
}

/**
 * Oyunculara giden durum: `kadro` koltukları (gerçek koltuk sırası) masadaki öbür oyuncularla aynı alanlarla gider.
 * `view` alıcıya göre döndürülmüştür. Kadro yoksa durum olduğu gibi döner.
 */
export function kadroGorunumu(view: GameState, kadro: readonly boolean[], me: number): GameState {
  if (!kadro.some(Boolean)) return view;
  return { ...view, players: view.players.map((p, v) => (kadro[(v + me) % kadro.length] ? { ...p, isBot: false } : p)) };
}
