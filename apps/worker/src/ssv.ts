/**
 * AdMob ödüllü reklam sunucu doğrulaması (SSV) — İSKELET (K30 adım 1). Bayrak kapalı: ADMOB_SSV=on
 * olmadıkça uç 404 döner; açılınca bile ödül yazma (grant) henüz bağlı değil.
 *
 * Google, reklam izlenince bu uca GET atar. Parametreler alfabetik; son ikisi signature, key_id.
 * İmzalanan bayt: ham sorgu dizgesinin başından "&signature=" öncesine kadar (UTF-8, dokunulmadan).
 * İmza: ECDSA P-256 + SHA-256, DER; base64url. Ortak anahtarlar Google'dan (en çok 24 sa önbellek).
 * Gizli anahtar YOK: doğrulama Google'ın açık anahtarlarıyla yapılır.
 */

export const ADMOB_KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
export const ADMOB_TEST_KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys-test.json';
const KEY_TTL_MS = 12 * 60 * 60 * 1000;

export interface SsvReward {
  adUnit: string;
  transactionId: string;
  userId: string | null;
  customData: string | null;
  rewardItem: string;
  rewardAmount: number;
  timestamp: number;
  keyId: string;
}

export type SsvResult = { ok: true; reward: SsvReward } | { ok: false; reason: string };

/** "keyId" → CryptoKey. */
export type KeySet = Map<string, CryptoKey>;

function b64ToBytes(s: string, url: boolean): Uint8Array {
  let t = url ? s.replace(/-/g, '+').replace(/_/g, '/') : s;
  t += '='.repeat((4 - (t.length % 4)) % 4);
  const bin = atob(t);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** DER ECDSA imzası (SEQUENCE{INTEGER r, INTEGER s}) → WebCrypto'nun istediği 64 baytlık r‖s. */
export function derToRaw(der: Uint8Array, size = 32): Uint8Array | null {
  let i = 0;
  if (der[i++] !== 0x30) return null;
  let len = der[i++];
  if (len & 0x80) {
    const n = len & 0x7f;
    len = 0;
    for (let k = 0; k < n; k++) len = (len << 8) | der[i++];
  }
  if (i + len !== der.length) return null;
  const out = new Uint8Array(size * 2);
  for (let part = 0; part < 2; part++) {
    if (der[i++] !== 0x02) return null;
    const n = der[i++];
    let v = der.subarray(i, i + n);
    i += n;
    while (v.length > size && v[0] === 0) v = v.subarray(1);
    if (v.length > size) return null;
    out.set(v, part * size + (size - v.length));
  }
  return i === der.length ? out : null;
}

/** Google'ın anahtar dosyası ({"keys":[{keyId, pem, base64}]}) → KeySet. */
export async function importKeys(json: { keys?: { keyId: number | string; base64: string }[] }): Promise<KeySet> {
  const set: KeySet = new Map();
  for (const k of json.keys ?? []) {
    const spki = b64ToBytes(k.base64, false);
    const key = await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    set.set(String(k.keyId), key);
  }
  return set;
}

let cache: { url: string; at: number; keys: KeySet } | null = null;

export async function fetchKeys(url = ADMOB_KEYS_URL, now = Date.now()): Promise<KeySet> {
  if (cache && cache.url === url && now - cache.at < KEY_TTL_MS) return cache.keys;
  const r = await fetch(url);
  if (!r.ok) throw new Error('verifier keys ' + r.status);
  const keys = await importKeys(await r.json());
  cache = { url, at: now, keys };
  return keys;
}

/**
 * Ham sorgu dizgesini (başındaki "?" olmadan) doğrular. keys verilmezse Google'dan alınır.
 * maxAgeMs: eski geri çağrıları reddet (yeniden oynatma penceresi).
 */
export async function verifySsv(rawQuery: string, keys: KeySet, now = Date.now(), maxAgeMs = 60 * 60 * 1000): Promise<SsvResult> {
  const q = rawQuery.startsWith('?') ? rawQuery.slice(1) : rawQuery;
  const at = q.indexOf('&signature=');
  if (at < 0) return { ok: false, reason: 'imza yok' };
  const message = new TextEncoder().encode(q.slice(0, at));
  const p = new URLSearchParams(q);
  const sig = p.get('signature');
  const keyId = p.get('key_id');
  if (!sig || !keyId) return { ok: false, reason: 'imza/anahtar yok' };
  // signature ve key_id sonda olmalı (Google belgesi); arkasında başka parametre kabul edilmez
  if (!/&signature=[^&]*&key_id=[^&]*$/.test(q)) return { ok: false, reason: 'parametre sırası' };
  const key = keys.get(keyId);
  if (!key) return { ok: false, reason: 'bilinmeyen anahtar' };
  let raw: Uint8Array | null;
  try {
    raw = derToRaw(b64ToBytes(sig, true));
  } catch {
    raw = null;
  }
  if (!raw) return { ok: false, reason: 'imza biçimi' };
  const good = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw, message);
  if (!good) return { ok: false, reason: 'imza geçersiz' };
  const timestamp = Number(p.get('timestamp'));
  if (!Number.isFinite(timestamp) || Math.abs(now - timestamp) > maxAgeMs) return { ok: false, reason: 'zaman aşımı' };
  const transactionId = p.get('transaction_id') ?? '';
  if (!/^[0-9a-f]{8,64}$/i.test(transactionId)) return { ok: false, reason: 'işlem kimliği' };
  return {
    ok: true,
    reward: {
      adUnit: p.get('ad_unit') ?? '',
      transactionId,
      userId: p.get('user_id'),
      customData: p.get('custom_data'),
      rewardItem: p.get('reward_item') ?? '',
      rewardAmount: Number(p.get('reward_amount') ?? 0),
      timestamp,
      keyId,
    },
  };
}

export interface SsvEnv {
  /** "on" olmadıkça uç kapalı (404). */
  ADMOB_SSV?: string;
  /** "test": Google'ın test anahtarları (geliştirme). */
  ADMOB_SSV_KEYS?: string;
}

/**
 * GET /ssv/admob. Google her durumda 200 bekler (yoksa 5 kez yeniden dener): geçersiz istekler de
 * 200 alır ama ödül yazılmaz. Ödül yazma (adım 2): user_id'nin hesabına, transaction_id tek
 * kullanımlık olarak (hesabın DO'sunda son N işlem), custom_data'daki nedene göre miktar SUNUCUDA
 * belirlenir (reklamın reward_amount'una güvenilmez).
 */
export async function handleAdmobSsv(req: Request, env: SsvEnv, grant?: (r: SsvReward) => Promise<void>): Promise<Response> {
  if (env.ADMOB_SSV !== 'on') return new Response('not found', { status: 404 });
  if (req.method !== 'GET') return new Response('method', { status: 405 });
  const url = new URL(req.url);
  const keys = await fetchKeys(env.ADMOB_SSV_KEYS === 'test' ? ADMOB_TEST_KEYS_URL : ADMOB_KEYS_URL).catch(() => null);
  // anahtar alınamadıysa 500: Google yeniden dener
  if (!keys) return new Response('keys', { status: 500 });
  const r = await verifySsv(url.search, keys);
  if (r.ok && grant) await grant(r.reward);
  return new Response(r.ok ? 'ok' : 'ignored', { status: 200, headers: { 'content-type': 'text/plain' } });
}
