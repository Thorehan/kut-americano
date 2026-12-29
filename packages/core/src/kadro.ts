import type { GameState } from './game';
import type { Contract } from './contracts';
import { dizGroups, type DizBy } from './diz';
import { nameKey } from './nametext';
import type { RackLayout } from './spectate';
import type { Tile } from './tiles';

/**
 * Eşleşme kadrosu: Maç Ara odasında boş kalan koltuğa sunucunun oturttuğu oyuncu. Bu dosya yalnız yardımcı işlevleri
 * tutar; kadronun kendisi ve bütün süreler sunucu ayarından gelir. Ayar yoksa hiçbir odada kadro koltuğu olmaz ve oda
 * eskisi gibi davranır.
 */

/** En kısa ve en uzun süre (ms). */
export type Aralik = readonly [number, number];

export const KADRO_ONEK = 'kadro:';
/** Kadrodaki adın istek ve bildirim kayıtlarındaki kimliği: hesap değildir. */
export const kadroHesabi = (ad: string): string => KADRO_ONEK + nameKey(ad);

/** Kadro koltuklarının temposu (kadroZaman.ts); sunucu ayarından gelir. Süreler ms. */
export interface KadroTempo {
  /** Yan taş isteği sorusuna cevap. */
  istek: Aralik;
  /** Yandan alma kararı (almayıp ortadan çekse de). */
  yan: Aralik;
  /** Düşünmeden ortadan çekme. */
  cek: Aralik;
  /** Kuralı açma. */
  ac: Aralik;
  /** Sıradaki ilk dizme ya da işleme. */
  isle: Aralik;
  /** Art arda dizme ve işlemelerin arası. */
  ara: Aralik;
  /** Taş atma. */
  at: Aralik;
  /** Elin ilk hamlesinden önce ıstakaya bakma. */
  bak: Aralik;
  /** El sonunda hazır verme. */
  hazir: Aralik;
  /** Oyun bitince masada kalma. */
  cikis: Aralik;
  /** Tempo düzeyinin çarpanı (ağır, hızlı). */
  hiz: readonly [number, number];
  /** Kişiden kişiye ve elden ele yayılım (0–1). */
  kisi: number;
  el: number;
  /** Uzun düşünme ve hemen oynama: [olasılık, çarpan]. */
  uzun: readonly [number, number];
  an: readonly [number, number];
  /** Süresinin sonuna kadar bekleme olasılığı. */
  son: number;
  /** Bir kararda rakipleri en çok bekletme süresi. */
  ust: number;
}

const TEMPO_UST = 60_000;
const ARALIKLAR = ['istek', 'yan', 'cek', 'ac', 'isle', 'ara', 'at', 'bak', 'hazir', 'cikis'] as const;

/** Sunucu ayarındaki tempoyu doğrular; bir alan bile bozuksa null (kadro kullanılmaz). */
export function kadroTempo(raw: unknown): KadroTempo | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const sayi = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  const cift = (v: unknown, a: [number, number], b: [number, number]): [number, number] | null =>
    Array.isArray(v) && v.length === 2 && sayi(v[0], ...a) && sayi(v[1], ...b) ? [v[0], v[1]] : null;
  const out: Record<string, Aralik> = {};
  for (const k of ARALIKLAR) {
    const a = cift(o[k], [0, TEMPO_UST], [0, TEMPO_UST]);
    if (!a || a[0] > a[1]) return null;
    out[k] = a;
  }
  const hiz = cift(o.hiz, [0.1, 10], [0.1, 10]);
  const uzun = cift(o.uzun, [0, 1], [1, 10]);
  const an = cift(o.an, [0, 1], [0, 1]);
  if (!hiz || !uzun || !an || !sayi(o.kisi, 0, 1) || !sayi(o.el, 0, 1) || !sayi(o.son, 0, 1) || !sayi(o.ust, 1, TEMPO_UST)) return null;
  return { ...out, hiz, uzun, an, kisi: o.kisi, el: o.el, son: o.son, ust: o.ust } as unknown as KadroTempo;
}

/**
 * Aralıktan bir süre: çoğu alt uca yakın, seyrek olarak uzun. `agirlik` (0..1) büyüdükçe uzun süreler sıklaşır.
 */
export function kadroSure(a: Aralik, carpan: number, agirlik: number, rand: () => number): number {
  const us = 3 - 1.5 * Math.min(1, Math.max(0, agirlik));
  return (a[0] + (a[1] - a[0]) * rand() ** us) * carpan;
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
