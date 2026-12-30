/**
 * Oyunun çoğunu kopuk geçiren oyuncuya oyun sonu ödülü verilmez. Ölçü oyuncunun kendi turlarıdır: koltuk bağlı değilken
 * sunucunun bitirdiği turlar "kopuk" sayılır. Dönüş payında geri gelenin turu ve bağlıyken süresi dolanın turu kopuk
 * değildir. Ayar (KOPUK_ODUL, gizli değişken) yokken hiçbir şey sayılmaz. Değerler depoya yazılmaz.
 *
 * Ayar JSON'dur, iki değer de zorunludur: {"yuzde": sayı, "tur": sayı}
 *   yuzde: kopuk turların payı bunu AŞARSA ödül yok (1..99)
 *   tur: koltuk bundan az tur tamamladıysa kural çalışmaz (en az 1)
 */
export interface KopukOdul {
  yuzde: number;
  tur: number;
}

/** Bir koltuğun bu oyunda tamamladığı turlar. */
export interface KopukTur {
  top: number;
  kopuk: number;
}

/**
 * Kuralın kapsamı: true olan ödül kopuk oyuncuya verilmez. Bağlıyken okeyle bitirdiği elin ödülü kapsamda değildir.
 * XP, derece KP'si ve "oyunu bitir / kazan" görevleri istemcidedir: oyun sonu durumundaki `odulYok` ile bildirilir.
 */
export const KOPUK_KAPSAM = {
  /** Pot, ödül alabilenler arasında en düşük puanlıya gider. */
  pot: true,
  /** Küt Pass puanı. */
  pass: true,
  /** Parça kutusu. */
  kutu: true,
  /** Online masa sayacı (galibiyet, XP). */
  masa: true,
  /** Davet sayacı ve arkadaşla biten oyun sayacı. */
  sayac: true,
} as const satisfies Record<string, boolean>;

/** Ayar yoksa ya da bozuksa null. */
export function kopukOdulOku(raw: string | undefined | null): KopukOdul | null {
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const { yuzde, tur, ...fazla } = v as Record<string, unknown>;
  const olur = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) <= max;
  return olur(yuzde, 99) && olur(tur, 1000) && !Object.keys(fazla).length ? { yuzde, tur } : null;
}

export const kopukGecti = (t: KopukTur | undefined, a: KopukOdul): boolean => !!t && t.top >= a.tur && t.kopuk * 100 > a.yuzde * t.top;

/** Kayıttan okunan sayaçlar; bozuksa null (kural o oyunda çalışmaz). */
export function kopukTurOku(raw: unknown, koltuk: number): KopukTur[] | null {
  if (!Array.isArray(raw) || raw.length !== koltuk) return null;
  const say = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
  const out = raw.map((t) => (t && say(t.top) && say(t.kopuk) && t.kopuk <= t.top ? { top: t.top as number, kopuk: t.kopuk as number } : null));
  return out.every((t): t is KopukTur => t !== null) ? out : null;
}
