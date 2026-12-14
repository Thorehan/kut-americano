import { AddPosition, MAX_SERI_LAY, MELD_NAMES, MeldShape, addPosition, jokerSlots, jokerSwapIndex, seriEnd, withJokerSwapped, withTile } from './melds';
import { COLOR_NAMES, MAX_VALUE, Tile, tileName } from './tiles';

/**
 * Birden çok taşı AYNI pere tek seferde işleme planı (N43).
 *
 * Tek tek denenince sıra sonucu değiştirir: "mavi 12 – siyah 12 – okey" kütüne kırmızı 12 ile sarı 12
 * birlikte işlenirken önce biri EKLENİR (küt 4'lü olur, okeyin yerini tuttuğu renk belli olur), sonra öbürü
 * okeyin YERİNE geçer (okey ele gelir). Önce değişim denenirse 3'lü kütte okey alınamadığı için ikinci taş
 * "uymuyor" görünür. Seride tersi olur: önce değişim, sonra uca ekleme (N22). Bu yüzden plan bütün sıraları
 * arar ve en çok taşı yerleştireni seçer; seçim sırasından bağımsızdır.
 *
 * İstemci, botlar ve testler aynı işlevi kullanır; adımlar sırayla `swapJoker` / `addToMeld` hamlesi olarak
 * oynanır (çevrimiçi oda da bu hamleleri aynı `Game` ile doğrular).
 */

/** Aynı sırada bir serinin aynı ucuna en çok bu kadar taş işlenir (§31). game.ts LAYOFF_END_LIMIT ile aynıdır (test eşitliği doğrular). */
export const PLAN_END_LIMIT = 2;
const LAYOFF_END_LIMIT = PLAN_END_LIMIT;

export interface LayoffStep {
  tile: Tile;
  /** swap: taş perdeki okeyin yerine geçer, okey ele gelir · add: taş pere eklenir. */
  kind: 'swap' | 'add';
  /** Eklemede taşın gittiği uç (seride; kütte 'end'). */
  at?: AddPosition;
}

export interface LayoffPlan<T extends MeldShape = MeldShape> {
  /** Oynanacak adımlar, sırasıyla. */
  steps: LayoffStep[];
  /** Bu pere işlenemeyen taşlar (elde kalır). */
  rest: Tile[];
  /** Adımlar oynanınca perin son hâli. */
  meld: T;
  /** Ele gelen okeyler. */
  jokers: Tile[];
}

/** Bu sıranın sınırları: uçlara bu sırada işlenmiş taş sayıları (§31) ve per bu sırada mı dizildi (§21). */
export interface LayoffLimits {
  used?: { start: number; end: number };
  fresh?: boolean;
}

/** Arama üst sınırı (düğüm): gerçek ellerde birkaç yüzü geçmez; aşılırsa o ana dek bulunan en iyi plan döner. */
const NODE_CAP = 40_000;

interface Best {
  steps: LayoffStep[];
  swaps: number;
  /** Elden eklenen okey sayısı (eşitlikte azı yeğlenir: okey elde kalsın). */
  spent: number;
  meld: MeldShape;
}

export function planLayoff<T extends MeldShape>(meld: T, tiles: readonly Tile[], limits: LayoffLimits = {}): LayoffPlan<T> {
  // seçim sırasından bağımsızlık: aday taşlar kimliğe göre sıralanır
  const pool = [...tiles].sort((a, b) => a.id - b.id);
  const fresh = !!limits.fresh;
  let best: Best = { steps: [], swaps: 0, spent: 0, meld };
  let nodes = 0;

  // sıra: en çok taş · eşitse en çok alınan okey · eşitse elden en az okey harcayan
  const better = (steps: LayoffStep[], swaps: number, spent: number) =>
    steps.length !== best.steps.length ? steps.length > best.steps.length : swaps !== best.swaps ? swaps > best.swaps : spent < best.spent;

  const rec = (m: MeldShape, left: Tile[], used: { start: number; end: number }, steps: LayoffStep[], swaps: number) => {
    const spent = steps.reduce((n, s) => n + (s.kind === 'add' && s.tile.joker ? 1 : 0), 0);
    if (better(steps, swaps, spent)) best = { steps: [...steps], swaps, spent, meld: m };
    if (!left.length || best.steps.length === pool.length || ++nodes > NODE_CAP) return;
    // aynı taşın (aynı renk-sayı ya da okey) iki kopyası aynı dalı iki kez açmasın
    const seen = new Set<string>();
    for (let i = 0; i < left.length; i++) {
      const t = left[i];
      const key = t.joker ? 'J' : `${t.color}${t.value}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const others = left.filter((_, j) => j !== i);
      // 1) okeyin yerine geç (uç sınırına sayılmaz)
      // (bu planda elden eklenen okey geri alınmaz: eklenip alınması boş hamledir)
      const sw = withJokerSwapped(m, t);
      if (sw && !steps.some((s) => s.kind === 'add' && s.tile.id === sw.joker.id)) {
        steps.push({ tile: t, kind: 'swap' });
        rec(sw.meld, others, used, steps, swaps + 1);
        steps.pop();
      }
      // 2) ekle: bu sırada dizilmiş dolu seriye eklenmez (§21); seride aynı uca sınır (§31)
      if (fresh && m.kind === 'seri' && m.tiles.length >= MAX_SERI_LAY) continue;
      const prefs: (AddPosition | undefined)[] = t.joker && m.kind === 'seri' ? ['end', 'start'] : [undefined];
      const tried = new Set<AddPosition>();
      for (const prefer of prefs) {
        const pos = addPosition(m, t, prefer);
        if (!pos || tried.has(pos)) continue;
        tried.add(pos);
        if (m.kind === 'seri' && used[pos] >= LAYOFF_END_LIMIT) continue;
        const next = withTile(m, t, pos);
        if (!next) continue;
        steps.push({ tile: t, kind: 'add', at: pos });
        rec(next, others, m.kind === 'seri' ? { ...used, [pos]: used[pos] + 1 } : used, steps, swaps);
        steps.pop();
      }
    }
  };
  rec(meld, pool, { start: limits.used?.start ?? 0, end: limits.used?.end ?? 0 }, [], 0);

  const placed = new Set(best.steps.map((s) => s.tile.id));
  // ele gelen okeyler: adımlar yeniden oynanarak toplanır
  const jokers: Tile[] = [];
  let cur: MeldShape = meld;
  for (const s of best.steps) {
    if (s.kind === 'swap') {
      const r = withJokerSwapped(cur, s.tile)!;
      jokers.push(r.joker);
      cur = r.meld;
    } else cur = withTile(cur, s.tile, s.at)!;
  }
  return { steps: best.steps, rest: tiles.filter((t) => !placed.has(t.id)), meld: best.meld as T, jokers };
}

// ------------------------------------------------------------ ret nedeni

const lower = (s: string) => s.toLocaleLowerCase('tr');
const colorName = (c: string | null) => (c ? lower(COLOR_NAMES[c as keyof typeof COLOR_NAMES]) : '');

/**
 * Taş bu pere neden işlenemiyor (ekleme de okey değişimi de olmuyorsa). İşlenebiliyorsa null.
 * Metin taşı adıyla anar ve neyin uyacağını söyler: "Sarı 12 bu küte girmez: kütte sarı zaten var."
 */
export function layoffRefusal(meld: MeldShape, tile: Tile, limits: LayoffLimits = {}): string | null {
  const name = tileName(tile);
  const canSwap = jokerSwapIndex(meld, tile) !== null;
  const pos = addPosition(meld, tile);
  if (meld.kind === 'cift') {
    if (canSwap) return null;
    return tile.joker ? `Okey çifte eklenmez.` : `${name} bu çifte işlenmez: çifte taş eklenmez${meld.tiles.some((t) => t.joker) && meld.color ? `; okeyin yerine yalnız ${colorName(meld.color)} ${meld.value} geçer` : ''}.`;
  }
  if (meld.kind === 'kut') {
    if (canSwap || pos) return null;
    if (tile.joker) return `Okey bu küte girmez: küt dolu (4 taş).`;
    if (tile.value !== meld.value) return `${name} bu küte girmez: küt ${meld.value}'lerden oluşuyor.`;
    if (meld.tiles.some((t) => !t.joker && t.color === tile.color)) return `${name} bu küte girmez: kütte ${colorName(tile.color)} ${meld.value} zaten var.`;
    return `${name} bu küte girmez: küt dolu (4 taş).`;
  }
  // seri
  if (canSwap) return null;
  if (pos) {
    if (limits.fresh && meld.tiles.length >= MAX_SERI_LAY) return `${name} şimdi işlenmez: bu seriyi bu sırada dizdin, ${MAX_SERI_LAY} taştan uzatamazsın.`;
    const used = limits.used;
    if (used && used[pos] >= LAYOFF_END_LIMIT) {
      const other: AddPosition = pos === 'end' ? 'start' : 'end';
      if (!(tile.joker && addPosition(meld, tile, other) === other && used[other] < LAYOFF_END_LIMIT)) return `${name} şimdi işlenmez: bu serinin bu ucuna bu sırada ${LAYOFF_END_LIMIT} taş işledin.`;
    }
    return null;
  }
  if (tile.joker) return `Okey bu seriye girmez: seri 1'den 13'e dolu.`;
  const c = colorName(meld.color);
  const end = seriEnd(meld);
  const fits: string[] = [];
  if (meld.value > 1) fits.push(`${c} ${meld.value - 1}`);
  if (end < MAX_VALUE) fits.push(`${c} ${end + 1}`);
  for (const s of jokerSlots(meld)) fits.push(`${c} ${s.value} (okeyin yerine)`);
  const what = fits.length ? `bu seriye ${fits.join(' ya da ')} işlenir` : 'bu seri dolu';
  if (tile.color !== meld.color) return `${name} bu seriye girmez: seri ${c}; ${what}.`;
  return `${name} bu seriye girmez: ${what}.`;
}

/** Ret metinlerinde per türü adı ("küt" / "seri" / "çift"). */
export function meldKindName(meld: MeldShape): string {
  return lower(MELD_NAMES[meld.kind]);
}
