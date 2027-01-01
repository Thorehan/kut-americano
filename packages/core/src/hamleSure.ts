/**
 * Üst üste süresini dolduran oyuncunun hamle süresi kısalır; kendisi bir hamle yapınca tam süre geri gelir. Yalnız oynama
 * süresi (taş çekildikten sonrası) kısalır: yandan al / ortadan çek kararı ve istek sorusu aynı kalır. Bağlantısı kopuk
 * oyuncunun turu sayılmaz. Ayar (HAMLE_SURE, gizli değişken) yokken her şey eskisi gibidir. Değerler depoya yazılmaz.
 *
 * Ayar JSON'dur, iki değer de zorunludur: {"kez": sayı, "sn": sayı}
 *   kez: üst üste bu kadar tur süresi dolunca kısalır (en az 1)
 *   sn: kısalan oynama süresi, saniye; normal süreden uzun yazılırsa normal süre geçerlidir
 */
export interface HamleSure {
  kez: number;
  sn: number;
}

/** Ayar yoksa ya da bozuksa null. */
export function hamleSureOku(raw: string | undefined | null): HamleSure | null {
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const { kez, sn, ...fazla } = v as Record<string, unknown>;
  const olur = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
  return olur(kez, 1, 100) && olur(sn, 5, 600) && !Object.keys(fazla).length ? { kez, sn } : null;
}
