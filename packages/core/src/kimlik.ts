/**
 * Kimlik sağlayıcıyla giriş (bugün Google; Apple aynı yapıya eklenir). Kitaplık ve Firebase yok: sağlayıcının
 * verdiği kimlik belgesi (ID token) sunucuda, sağlayıcının açık anahtarlarıyla doğrulanır.
 *
 * Akış: istemci sunucudan tek kullanımlık değer (nonce) alır → sağlayıcının düğmesi bu değerle belge verir →
 * belge sunucuya gelir. İmza, veren, hedef istemci, süre ve nonce tutmadan hiçbir hesap işlemi yapılmaz.
 * Nonce'un kullanıldığı, sağlayıcı kimliğinin dizin kaydında tutulur: bir belge hep aynı kayda gider.
 */
import { err, hmacHex, type AuthProvider } from './auth';
import { sameHash, type ApiResult } from './account';

export const GOOGLE_KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];
/** Tek kullanımlık değerin ömrü. */
export const NONCE_MS = 10 * 60_000;
/** Saat farkı payı. */
const SKEW_MS = 60_000;
const MAX_TOKEN = 4096;

/** Doğrulanmış kimlik (yalnız sunucu üretir; istemciden gelen hiçbir alan buraya doğrudan geçmez). */
export interface ExternalId {
  p: AuthProvider;
  /** Sağlayıcının değişmeyen kullanıcı kimliği. */
  sub: string;
  /** Dizin anahtarı (HMAC): düz kimlik dizinde tutulmaz. */
  key: string;
  /** Yalnız sağlayıcının sahibi olduğunu kesin bildiği adres (küçük harf). */
  email?: string;
  nonce: string;
  /** Nonce en geç bu ana dek geçerliydi (kullanıldı kaydı o zamana dek tutulur). */
  until: number;
}

/** Virgülle ayrılmış istemci kimlikleri; ilki web istemcisidir. Biçimi tutmayan atlanır. */
export function googleClientIds(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(s));
}

// ------------------------------------------------------------------ tek kullanımlık değer

/** İmzalı değer: verilirken hiçbir yere yazılmaz. */
export async function newNonce(pepper: string, now: number): Promise<string> {
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
  const head = `${now.toString(36)}.${rand}`;
  return `${head}.${await hmacHex(pepper, `nonce:${head}`)}`;
}

/** Değer bu sunucunun ve süresi geçmemişse bittiği an, değilse null. */
export async function nonceUntil(pepper: string, nonce: unknown, now: number): Promise<number | null> {
  const m = typeof nonce === 'string' ? /^([0-9a-z]{1,11})\.([0-9a-f]{32})\.([0-9a-f]{64})$/.exec(nonce) : null;
  if (!m || !sameHash(m[3], await hmacHex(pepper, `nonce:${m[1]}.${m[2]}`))) return null;
  const until = parseInt(m[1], 36) + NONCE_MS;
  return now < until && until - NONCE_MS <= now + SKEW_MS ? until : null;
}

// ------------------------------------------------------------------ açık anahtarlar

/** WebCrypto anahtarı (tarayıcı, Workers ve Node tiplerinde aynı yazılsın). */
type VerifyKey = Awaited<ReturnType<typeof crypto.subtle.importKey>>;
type Jwk = { kid?: string; kty?: string; alg?: string; use?: string; n?: string; e?: string };
export interface KeyReply {
  keys: Jwk[];
  /** Yanıtın önbellek ömrü. */
  maxAgeMs: number;
}

export async function fetchJwks(url = GOOGLE_KEYS_URL): Promise<KeyReply> {
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error('kimlik anahtarları ' + r.status);
  const age = /max-age=(\d+)/.exec(r.headers.get('cache-control') ?? '');
  return { keys: ((await r.json()) as { keys?: Jwk[] }).keys ?? [], maxAgeMs: Number(age?.[1] ?? 3600) * 1000 };
}

/** Sağlayıcının anahtarları: yanıtın bildirdiği süre kadar bellekte; tanınmayan anahtar en çok dakikada bir yeniden sorulur. */
export class KeyCache {
  private keys = new Map<string, VerifyKey>();
  private until = 0;
  private asked = -Infinity;
  private busy: Promise<void> | null = null;

  constructor(private load: () => Promise<KeyReply> = () => fetchJwks()) {}

  /** Anahtar; yoksa null. Anahtarlar hiç alınamadıysa fırlatır. */
  async get(kid: string, now: number): Promise<VerifyKey | null> {
    if (now >= this.until || (!this.keys.has(kid) && now - this.asked >= 60_000)) {
      this.busy ??= this.refresh(now).finally(() => (this.busy = null));
      await this.busy;
    }
    return this.keys.get(kid) ?? null;
  }

  private async refresh(now: number): Promise<void> {
    this.asked = now;
    const r = await this.load();
    const next = new Map<string, VerifyKey>();
    for (const k of r.keys) {
      if (!k.kid || k.kty !== 'RSA' || !k.n || !k.e || (k.alg && k.alg !== 'RS256') || (k.use && k.use !== 'sig')) continue;
      next.set(k.kid, await crypto.subtle.importKey('jwk', { kty: 'RSA', n: k.n, e: k.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']));
    }
    if (!next.size) throw new Error('kimlik anahtarı yok');
    this.keys = next;
    this.until = now + Math.min(Math.max(r.maxAgeMs, 60_000), 24 * 60 * 60_000);
  }
}

// ------------------------------------------------------------------ belge doğrulama

function fromB64url(s: string): Uint8Array {
  const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const parse = (part: string) => JSON.parse(new TextDecoder().decode(fromB64url(part))) as Record<string, unknown>;

export interface GoogleClaims {
  sub: string;
  email?: string;
}

/** Google kimlik belgesi: geçerliyse kimlik, değilse null. Anahtarlara ulaşılamazsa fırlatır. */
export async function verifyGoogle(token: unknown, nonce: string, clientIds: readonly string[], keys: KeyCache, now: number): Promise<GoogleClaims | null> {
  if (typeof token !== 'string' || token.length > MAX_TOKEN) return null;
  const m = /^([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(token);
  if (!m) return null;
  let head: Record<string, unknown>;
  let c: Record<string, unknown>;
  let sig: Uint8Array;
  try {
    head = parse(m[1]);
    c = parse(m[2]);
    sig = fromB64url(m[3]);
  } catch {
    return null;
  }
  if (head?.alg !== 'RS256' || typeof head.kid !== 'string' || !c) return null;
  // ucuz denetimler önce: bize ait olmayan belge için anahtar sorulmaz
  if (!GOOGLE_ISSUERS.includes(c.iss as string) || !clientIds.includes(c.aud as string) || c.nonce !== nonce) return null;
  if (typeof c.exp !== 'number' || c.exp * 1000 + SKEW_MS <= now || typeof c.iat !== 'number' || c.iat * 1000 - SKEW_MS > now) return null;
  if (typeof c.sub !== 'string' || !/^[\x21-\x7e]{1,255}$/.test(c.sub)) return null;
  const key = await keys.get(head.kid, now);
  if (!key) return null;
  type Bytes = Parameters<typeof crypto.subtle.digest>[1];
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig as Bytes, new TextEncoder().encode(`${m[1]}.${m[2]}`) as Bytes))) return null;
  // Google yalnız Gmail ve kurumsal (hd) adreslerin sahibini kesin bilir; öbürleri kayda geçmez
  const email = typeof c.email === 'string' ? c.email.trim().toLowerCase() : '';
  const sure = c.email_verified === true && (email.endsWith('@gmail.com') || (typeof c.hd === 'string' && !!c.hd));
  return { sub: c.sub, ...(sure && email.length <= 254 ? { email } : {}) };
}

export interface ProviderConfig {
  pepper: string;
  google: { clientIds: string[]; keys: KeyCache };
}

export const BAD_PROOF = 'Google girişi doğrulanamadı — yeniden dene.';

/** İstek gövdesi { provider, token, nonce } → doğrulanmış kimlik ya da hata yanıtı. */
export async function identify(body: unknown, cfg: ProviderConfig, now = Date.now()): Promise<ExternalId | ApiResult> {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  if (b.provider !== 'google') return err(400, 'Bu giriş yolu desteklenmiyor.');
  const until = await nonceUntil(cfg.pepper, b.nonce, now);
  if (!until) return err(400, BAD_PROOF, { reason: 'belge' });
  let c: GoogleClaims | null;
  try {
    c = await verifyGoogle(b.token, b.nonce as string, cfg.google.clientIds, cfg.google.keys, now);
  } catch {
    return err(503, 'Google’a şu an ulaşılamıyor — biraz sonra tekrar dene.');
  }
  if (!c) return err(400, BAD_PROOF, { reason: 'belge' });
  return { p: 'google', sub: c.sub, key: await hmacHex(cfg.pepper, `ext:google:${c.sub}`), ...(c.email ? { email: c.email } : {}), nonce: (b.nonce as string).split('.')[1], until };
}
