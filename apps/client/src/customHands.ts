import {
  CAP_CUSTOM,
  CUSTOM_BASE,
  ORDER_MAX,
  customRows,
  validateCustomContract,
  type CustomContract,
} from "@kut/core";
import { clientCaps } from "./net/connection";

/**
 * Özel eller (§82 Faz 3): cihazdaki "Özel ellerim" listesi ve oda listesinde özel el numaraları.
 * Bütün arayüz `customHandsOn()` kapısının arkasındadır: istemci 'ozelEl' yeteneğini bildirmiyorsa
 * (bugünkü yayın) hiçbir öğe çizilmez.
 */
export const customHandsOn = (): boolean => clientCaps().includes(CAP_CUSTOM);

const KEY = "kut-ozel-eller";
/** Cihazda en çok bu kadar özel el saklanır. */
export const MY_HANDS_MAX = 10;

/** Tanımın kimliği: sıradan bağımsız (aynı istekler = aynı el). */
export function customKey(def: CustomContract): string {
  return customRows(def)
    .map((r) => `${r.kind}${r.size}x${r.count}`)
    .sort()
    .join("+");
}

/** Bozuk ya da yinelenen kayıtlar tek tek atılır (biri bozulunca ötekiler kaybolmaz). */
export function parseHands(raw: string | null): CustomContract[] {
  let list: unknown;
  try {
    list = JSON.parse(raw ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const out: CustomContract[] = [];
  for (const item of list) {
    const c = validateCustomContract(item);
    if (c.ok && !out.some((d) => customKey(d) === customKey(c.def)))
      out.push(c.def);
  }
  return out.slice(0, MY_HANDS_MAX);
}

export function myHands(): CustomContract[] {
  try {
    return parseHands(localStorage.getItem(KEY));
  } catch {
    return [];
  }
}

function write(list: CustomContract[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export type SaveHand = "ok" | "var" | "dolu" | "hata";

/** Kaydeder; `old` verilirse (düzenleme) onun yerine yazar. */
export function saveHand(def: CustomContract, old?: CustomContract): SaveHand {
  const list = myHands();
  const at = old ? list.findIndex((d) => customKey(d) === customKey(old)) : -1;
  if (list.some((d, i) => i !== at && customKey(d) === customKey(def)))
    return "var";
  if (at >= 0) list[at] = def;
  else if (list.length >= MY_HANDS_MAX) return "dolu";
  else list.push(def);
  return write(list) ? "ok" : "hata";
}

export function deleteHand(def: CustomContract) {
  write(myHands().filter((d) => customKey(d) !== customKey(def)));
}

/** Cihazdakiler + odada kullanılan ama cihazda olmayanlar (başka kurucudan kalan tanım da görünür). */
export function withMine(used: readonly CustomContract[]): CustomContract[] {
  const mine = myHands();
  return [
    ...mine,
    ...used.filter((d) => !mine.some((m) => customKey(m) === customKey(d))),
  ];
}

export interface RoomLists {
  rules: number[] | null;
  order: number[] | null;
  customs: CustomContract[];
}

/**
 * Odaya gidecek listeler: kullanılmayan tanımlar atılır, kalanların numaraları (CUSTOM_BASE + i) iki
 * listede birlikte yenilenir. Tanımı olmayan numara listeden düşer.
 */
export function packCustoms(
  rules: readonly number[] | null,
  order: readonly number[] | null,
  customs: readonly CustomContract[],
): RoomLists {
  const used = new Set(
    [...(rules ?? []), ...(order ?? [])].filter(
      (i) => i >= CUSTOM_BASE && customs[i - CUSTOM_BASE],
    ),
  );
  const keep = customs
    .map((_, i) => i)
    .filter((i) => used.has(CUSTOM_BASE + i));
  const map = (l: readonly number[] | null): number[] | null => {
    if (!l) return null;
    const out = l.flatMap((i) =>
      i < CUSTOM_BASE
        ? [i]
        : used.has(i)
          ? [CUSTOM_BASE + keep.indexOf(i - CUSTOM_BASE)]
          : [],
    );
    return out.length ? out : null;
  };
  return {
    rules: map(rules),
    order: map(order),
    customs: keep.map((i) => customs[i]),
  };
}

/** Elleri seç: hazır + özel toplamı sınırı aşmaz. */
export const HANDS_MAX = ORDER_MAX;
