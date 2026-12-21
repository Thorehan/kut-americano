import { sameHash, sha256Hex, type ApiResult } from './account';
import { normalizeRedeemCode } from './redeem';
import { normalizeTesterPass } from './spectate';

/**
 * Test girişi (yalnız sunucu): test oyuncusu kodu ve test araçları şifresi sunucunun gizli ayarlarındadır
 * (`TEST_KODU`, `TEST_SIFRESI`); depoda ve istemcide ne değer ne özet durur. Ayar yoksa ya da kısaysa o giriş kapalıdır.
 */
export interface TestSecrets {
  code?: string;
  pass?: string;
}

/** Ayarın en az uzunluğu (kodda yalnız harf ve rakam sayılır). En çok 32: oyundaki giriş kutularının sınırı. */
export const TEST_SECRET_MIN = 20;

/** Yanlış deneme sınırları, hepsi saatlik. Hesap başına kod sınırı REDEEM_MAX_FAILS'tir. */
export const TEST_LIMITS = {
  windowMs: 60 * 60_000,
  /** Şifre, hesap başına. */
  account: 8,
  /** Ağ adresi başına. */
  ip: { kod: 20, sifre: 20 },
  /** Bütün sunucu. */
  all: { kod: 100, sifre: 60 },
};
export type TestTry = 'kod' | 'sifre';

export const TOO_MANY = 'Çok fazla yanlış deneme — biraz sonra tekrar dene.';

async function matches(given: string, secret: string): Promise<boolean> {
  if (secret.length < TEST_SECRET_MIN) return false;
  return sameHash(await sha256Hex(given), await sha256Hex(secret));
}

export const testCodeMatches = (given: unknown, s?: TestSecrets) => matches(normalizeRedeemCode(String(given ?? '')), normalizeRedeemCode(s?.code ?? ''));
export const testPassMatches = (given: unknown, s?: TestSecrets) => matches(normalizeTesterPass(given), normalizeTesterPass(s?.pass));

/** Süreli deneme sayacı. */
export interface TryCount {
  n: number;
  since: number;
}
export function triesLeft(c: TryCount | undefined, max: number, now: number): boolean {
  return !c || now - c.since >= TEST_LIMITS.windowMs || c.n < max;
}
export function addTry(c: TryCount | undefined, now: number): TryCount {
  return c && now - c.since < TEST_LIMITS.windowMs ? { n: c.n + 1, since: c.since } : { n: 1, since: now };
}

/** Ağ başına ve genel sayaçlar. Worker'da AccountDO nesneleri, yerel sunucuda bellek. */
export interface TryCounter {
  /** Yer varsa denemeyi baştan sayar (eşzamanlı istekler sınırı aşamaz); yoksa false. */
  take(kind: TestTry, ip: string): Promise<boolean>;
  /** Sayılan deneme yanlış çıkmadı: geri verilir. */
  give(kind: TestTry, ip: string): Promise<void>;
}

/** Bir sayaç kutusu: `take` / `give`in ortak hesabı. */
export function takeTry(c: TryCount | undefined, max: number, now: number): TryCount | null {
  return triesLeft(c, max, now) ? addTry(c, now) : null;
}
export function giveTry(c: TryCount | undefined): TryCount | undefined {
  return c && c.n > 0 ? { ...c, n: c.n - 1 } : c;
}

/** Denemeyi ağ ve genel sınırla çalıştırır. Yalnız yanlış değer (404 kod, `reason: 'sifre'`) sayılı kalır. */
export async function limitedTry(c: TryCounter, kind: TestTry, ip: string, run: () => Promise<ApiResult>): Promise<ApiResult> {
  if (!(await c.take(kind, ip))) return { status: 429, body: { error: TOO_MANY } };
  const r = await run();
  const wrong = kind === 'kod' ? r.status === 404 : (r.body as { reason?: unknown }).reason === 'sifre';
  if (!wrong) await c.give(kind, ip);
  return r;
}

/** Bellekte sayaç (yerel sunucu ve testler). */
export function memoryTries(now: () => number = Date.now): TryCounter {
  const m = new Map<string, TryCount>();
  const put = (k: string, v: TryCount | undefined) => void (v ? m.set(k, v) : m.delete(k));
  return {
    take: async (kind, ip) => {
      const i = takeTry(m.get(`${kind}:${ip}`), TEST_LIMITS.ip[kind], now());
      const a = i && takeTry(m.get(kind), TEST_LIMITS.all[kind], now());
      if (!i || !a) return false;
      put(`${kind}:${ip}`, i);
      put(kind, a);
      return true;
    },
    give: async (kind, ip) => {
      put(`${kind}:${ip}`, giveTry(m.get(`${kind}:${ip}`)));
      put(kind, giveTry(m.get(kind)));
    },
  };
}
