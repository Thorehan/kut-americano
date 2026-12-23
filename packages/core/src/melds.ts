import { MsgPart, msg, tilePiece } from './mesaj';
import { COLORS, Color, MAX_VALUE, Tile, colorIndex } from './tiles';

/** kut: aynı sayı farklı renk · seri: aynı renk ardışık · cift: aynı renk aynı sayı (çift eli) */
export type MeldKind = 'kut' | 'seri' | 'cift';

export interface MeldShape {
  kind: MeldKind;
  /** Gösterim sırası. Seri için soldan sağa artan değerler (okeyler yerini tuttuğu konumda). */
  tiles: Tile[];
  /** Seri ve çift için renk. */
  color: Color | null;
  /** Küt/çift: sayı. Seri: başlangıç sayısı. */
  value: number;
}

export interface Meld extends MeldShape {
  id: number;
  owner: number;
  /**
   * Perin sahibi dışında biri tarafından işlenen okeylerin taş id'leri. Bu okeyler alınınca
   * perin sahibine ceza yazılmaz (sahibi bu cezayı kendi oluşturmadı). Ekranda işaretlenir.
   */
  foreignJokers?: number[];
}

export const MELD_NAMES: Record<MeldKind, string> = { kut: 'Küt', seri: 'Seri', cift: 'Çift' };

/**
 * Yere dizilen seri en fazla bu kadar taş olur (ör. 1-2-3-4-5-6-7 olmaz; 1-2-3-4 + 5-6-7 ya da
 * 1-2-3-4-5 + 6-7-8 dizilir). Dizildiği sırada da bu sınırın ötesine işlenemez; sonraki sıralarda
 * yerdeki seri işlemeyle uzayabilir.
 */
export const MAX_SERI_LAY = 5;

function split(tiles: readonly Tile[]) {
  const reals: Tile[] = [];
  const jokers: Tile[] = [];
  for (const t of tiles) (t.joker ? jokers : reals).push(t);
  return { reals, jokers };
}

/** 3-4 taş, aynı sayı, hepsi farklı renk. Okey eksik rengin yerine geçer. */
export function asKut(tiles: readonly Tile[]): MeldShape | null {
  if (tiles.length < 3 || tiles.length > 4) return null;
  const { reals, jokers } = split(tiles);
  if (reals.length === 0) return null;
  const value = reals[0].value;
  const colors = new Set<Color | null>();
  for (const t of reals) {
    if (t.value !== value || colors.has(t.color)) return null;
    colors.add(t.color);
  }
  const ordered = [...reals].sort((a, b) => colorIndex(a.color) - colorIndex(b.color));
  return { kind: 'kut', tiles: [...ordered, ...jokers], color: null, value };
}

/**
 * Oyuncunun dizdiği sıraya göre serinin başına gidecek okey sayısı. Boşluğu dolduran okeyler önce gerçek taşların
 * arasındakilerden, yetmezse hangi yandaysa oradan alınır; artanlardan solda kalanlar başa, ötekiler sona gider.
 */
function jokersBefore(tiles: readonly Tile[], gaps: number): number {
  const firstReal = tiles.findIndex((t) => !t.joker);
  const between = tiles.slice(firstReal, tiles.length - [...tiles].reverse().findIndex((t) => !t.joker)).filter((t) => t.joker).length;
  const jokers = tiles.filter((t) => t.joker).length;
  const after = jokers - firstReal - between + Math.max(0, between - gaps);
  return Math.max(0, jokers - gaps - after);
}

/**
 * En az 3 taş, aynı renk, ardışık. Başa sarma yok: 1..13.
 * Boşlukları okey doldurur; fazla okey önce sona, sona yer yoksa başa eklenir.
 * placed: taşlar oyuncunun dizdiği sırada; gerçek taşların soluna konan fazla okey başa gider (okey · 9 · 10 =
 * 8-9-10), sağına konan sona. O uçta yer yoksa öbür uca.
 */
export function asSeri(tiles: readonly Tile[], placed = false): MeldShape | null {
  const len = tiles.length;
  if (len < 3 || len > MAX_VALUE) return null;
  const { reals, jokers } = split(tiles);
  if (reals.length === 0) return null;
  const color = reals[0].color;
  const byValue = new Map<number, Tile>();
  for (const t of reals) {
    if (t.color !== color || byValue.has(t.value)) return null;
    byValue.set(t.value, t);
  }
  const values = [...byValue.keys()].sort((a, b) => a - b);
  const min = values[0];
  const max = values[values.length - 1];
  if (max - min + 1 > len) return null;
  const before = placed ? jokersBefore(tiles, max - min + 1 - reals.length) : 0;
  const start = Math.min(Math.max(1, min - before), MAX_VALUE - len + 1);
  const ordered: Tile[] = [];
  let j = 0;
  for (let v = start; v < start + len; v++) ordered.push(byValue.get(v) ?? jokers[j++]);
  return { kind: 'seri', tiles: ordered, color, value: start };
}

/** Çift eli için: aynı renk + aynı sayı iki taş; okey bir taşın yerine geçer. */
export function asCift(tiles: readonly Tile[]): MeldShape | null {
  if (tiles.length !== 2) return null;
  const { reals, jokers } = split(tiles);
  if (reals.length === 2 && (reals[0].color !== reals[1].color || reals[0].value !== reals[1].value)) return null;
  const ref = reals[0];
  return { kind: 'cift', tiles: [...reals, ...jokers], color: ref?.color ?? null, value: ref?.value ?? 0 };
}

/**
 * Geçersiz grubun nedeni (§59): genel "geçersiz per" yerine neyin eksik olduğu söylenir.
 * `text` hata kartında, `short` hazırlık etiketinde. cift: Çift Eli'nde açmış oyuncu (2 taşlık çift geçerli).
 * Taş anan nedende `parts` da gelir (mesaj.ts).
 */
export function meldProblem(tiles: readonly Tile[], cift = false): { short: string; text: string; parts?: MsgPart[] } {
  const { reals } = split(tiles);
  const n = tiles.length;
  if (cift && n === 2) return { short: 'Çift olmadı', text: 'Çift aynı renk ve aynı sayıdan iki taş olur (biri okey olabilir).' };
  if (n < 3)
    return {
      short: 'Per olmadı · en az 3 taş',
      text: cift ? 'Per en az 3 taş olur; 2 taşla yalnız çift (aynı renk, aynı sayı) dizilir.' : 'Per en az 3 taş olur.',
    };
  if (reals.length && reals.every((t) => t.value === reals[0].value)) {
    if (n > 4) return { short: 'Küt en çok 4 taş', text: 'Küt en çok 4 taş olur (her renkten bir).' };
    const seen = new Set<Color | null>();
    for (const t of reals) {
      if (seen.has(t.color))
        return {
          short: 'Küt olmadı · aynı renk',
          ...msg`Kütte her taş farklı renk olmalı: iki ${tilePiece(t)} aynı küte girmez.${cift ? ' İkisini çift olarak koyabilirsin.' : ''}`,
        };
      seen.add(t.color);
    }
  }
  if (reals.length && reals.every((t) => t.color === reals[0].color)) {
    if (n > MAX_SERI_LAY && asSeri(tiles)) return { short: `Seri en çok ${MAX_SERI_LAY} taş`, text: `Seri en fazla ${MAX_SERI_LAY} taşla dizilir; fazlasını ayrı per yap.` };
    return { short: 'Seri olmadı', text: "Seri aynı renkte ardışık sayılardan olur (13'ten 1'e geçilmez; boşluğu okey doldurur)." };
  }
  return { short: 'Per olmadı', text: 'Küt: aynı sayı, farklı renkler. Seri: aynı renk, ardışık sayılar.' };
}

export function asKind(kind: MeldKind, tiles: readonly Tile[], placed = false): MeldShape | null {
  return kind === 'kut' ? asKut(tiles) : kind === 'seri' ? asSeri(tiles, placed) : asCift(tiles);
}

/**
 * Grubun olabileceği türler; ilki, tür söylenmeden dizilirse alacağı türdür. İkisi birden yalnız tek gerçek taş +
 * okeylerde olur (12 · okey · okey). cift: çiftin de dizildiği elde iki taşlık grup çifttir.
 */
export function meldKinds(tiles: readonly Tile[], cift = false): MeldKind[] {
  return [...(cift && asCift(tiles) ? ['cift' as const] : []), ...(asSeri(tiles) ? ['seri' as const] : []), ...(asKut(tiles) ? ['kut' as const] : [])];
}

/** Bir grubu (küt ya da seri) olarak yorumlar; ikisi de olabiliyorsa seri önce gelir. */
export function asAnyMeld(tiles: readonly Tile[]): MeldShape | null {
  return asSeri(tiles) ?? asKut(tiles);
}

/**
 * Henüz yere inmemiş bir grubun (Öner'in ya da oyuncunun hazırladığı per, elden bitme dizilimi)
 * ekranda gösterim sırası: yere indiğinde alacağı sıra (§51). Seride okey yerine geçtiği sayının
 * yerinde durur (5 · okey · 7); boşluk yoksa üst uca, üst uç yoksa alt uca gider. Kütte ve çiftte
 * okey sondadır. Per değilse (eksik/yanlış grup) sıra olduğu gibi kalır.
 * cift: Çift Eli'nde iki taşlık grup önce çift olarak yorumlanır. placed: bkz. asSeri; `lay`ın `placed`ı ile aynı
 * verilmeli ki ekrandaki sıra yere inenle aynı olsun.
 */
export function displayOrder(tiles: readonly Tile[], cift = false, placed = false): Tile[] {
  const sh = (cift ? asCift(tiles) : null) ?? asSeri(tiles, placed) ?? asKut(tiles);
  return sh ? sh.tiles : [...tiles];
}

export function seriEnd(m: MeldShape): number {
  return m.value + m.tiles.length - 1;
}

export type AddPosition = 'start' | 'end';

/**
 * Yerdeki pere bu taş işlenebilir mi? (Okey değiştirme yok — S7.)
 * prefer: okey bir serinin iki ucuna da gidebiliyorsa oyuncunun seçtiği uç (yoksa sona).
 */
export function addPosition(meld: MeldShape, tile: Tile, prefer?: AddPosition): AddPosition | null {
  if (meld.kind === 'kut') {
    if (meld.tiles.length >= 4) return null;
    if (tile.joker) return 'end';
    if (tile.value !== meld.value) return null;
    if (meld.tiles.some((t) => !t.joker && t.color === tile.color)) return null;
    return 'end';
  }
  if (meld.kind === 'seri') {
    const end = seriEnd(meld);
    if (tile.joker) {
      if (prefer === 'start' && meld.value > 1) return 'start';
      return end < MAX_VALUE ? 'end' : meld.value > 1 ? 'start' : null;
    }
    if (tile.color !== meld.color) return null;
    if (tile.value === end + 1 && end < MAX_VALUE) return 'end';
    if (tile.value === meld.value - 1 && meld.value > 1) return 'start';
    return null;
  }
  return null;
}

/** Taş işlenmiş yeni peri döndürür (geçersizse null). */
export function withTile<T extends MeldShape>(meld: T, tile: Tile, prefer?: AddPosition): T | null {
  const pos = addPosition(meld, tile, prefer);
  if (!pos) return null;
  if (meld.kind === 'kut') {
    const shaped = asKut([...meld.tiles, tile]);
    return shaped ? { ...meld, tiles: shaped.tiles } : null;
  }
  if (pos === 'end') return { ...meld, tiles: [...meld.tiles, tile] };
  return { ...meld, tiles: [tile, ...meld.tiles], value: meld.value - 1 };
}

// ------------------------------------------------------------ okey değiştirme

export interface JokerSlot {
  /** Okeyin perdeki sırası. */
  index: number;
  /** Okeyin yerini tuttuğu sayı. */
  value: number;
  /** Okeyin yerine geçebilecek renkler (seride tek renk, kütte eksik renkler). */
  colors: Color[];
}

/** Perdeki her okeyin hangi taşın yerini tuttuğu. */
export function jokerSlots(meld: MeldShape): JokerSlot[] {
  if (meld.kind === 'seri') {
    return meld.tiles.flatMap((t, i) => (t.joker ? [{ index: i, value: meld.value + i, colors: [meld.color!] }] : []));
  }
  if (meld.kind === 'kut') {
    // Kütte okey ancak 4'lü kütte alınır: 4'lü kütte okeyler tam olarak eksik renklerin yerindedir.
    // Tek okeyde tek eksik renk; iki okeyde (ör. kırmızı 7 – sarı 7 – okey – okey) okeyler siyah ve mavi 7'dir:
    // siyah 7 ya da mavi 7 ile biri alınır, kalan okey öbür rengin yerinde kalır (N16).
    // 3'lü kütte (ör. kırmızı 7 – sarı 7 – okey) okey hangi rengin yerine geçti belli değil → alınamaz.
    const present = new Set(meld.tiles.filter((t) => !t.joker).map((t) => t.color));
    const missing = COLORS.filter((c) => !present.has(c));
    if (meld.tiles.length < 4 || !missing.length) return [];
    return meld.tiles.flatMap((t, i) => (t.joker ? [{ index: i, value: meld.value, colors: missing }] : []));
  }
  if (meld.kind === 'cift') {
    // Çift Eli: "kırmızı 5 – okey" çiftinde okey ikinci kırmızı 5'in yerini tutar → o taşla alınabilir.
    // İki okeyden oluşan çiftte okeyin yerini tuttuğu taş belli değil → alınamaz.
    if (meld.color === null || meld.tiles.every((t) => t.joker)) return [];
    return meld.tiles.flatMap((t, i) => (t.joker ? [{ index: i, value: meld.value, colors: [meld.color!] }] : []));
  }
  return [];
}

/** Bu taş perdeki bir okeyin yerine konabilir mi? (işlek taş) Okeyin sırasını döndürür. */
export function jokerSwapIndex(meld: MeldShape, tile: Tile): number | null {
  if (tile.joker) return null;
  const slot = jokerSlots(meld).find((s) => s.value === tile.value && s.colors.includes(tile.color!));
  return slot ? slot.index : null;
}

/** Okeyin yerine gerçek taşı koyar; yeni peri ve alınan okeyi döndürür. */
export function withJokerSwapped<T extends MeldShape>(meld: T, tile: Tile): { meld: T; joker: Tile } | null {
  const idx = jokerSwapIndex(meld, tile);
  if (idx === null) return null;
  const joker = meld.tiles[idx];
  const tiles = meld.tiles.slice();
  tiles[idx] = tile;
  if (meld.kind === 'kut') {
    const shaped = asKut(tiles);
    return shaped ? { meld: { ...meld, tiles: shaped.tiles }, joker } : null;
  }
  return { meld: { ...meld, tiles }, joker };
}
