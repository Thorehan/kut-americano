/**
 * Giriş sistemi Faz 1 (İstişare §57 + e-posta ek raporu). Sunucudan bağımsız saf mantık: Worker
 * (her hesap bir AccountDO; giriş adı ve e-posta dizini `user:<ad>` / `mail:<HMAC>` adlı küçük
 * AccountDO kayıtları) ve yerel Node sunucusu aynı işlevleri kullanır.
 *
 * - Misafir oyun sürer. "Hesabını tamamla" mevcut hesaba giriş adı + e-posta + parola EKLER; kimlik
 *   değişmez (KP, rozet, test yetkisi, arkadaşlar aynen). E-posta 6 haneli kodla doğrulanınca korunur.
 * - Parola yalnız sunucuda: PBKDF2-HMAC-SHA256 (100.000) + Worker sırrıyla HMAC ("biber"). Düz parola,
 *   e-posta adresi ve kodlar hiçbir yere loglanmaz.
 * - Oturum: her girişte rastgele anahtar; sunucuda yalnız SHA-256 özeti, 180 gün kayan. İlk cihazın
 *   misafir anahtarı o hesabın ilk oturumu sayılır (geriye uyum).
 * - Giriş adı / e-posta varlığı sızmaz: girişte tek mesaj, "unuttum" yollarında her durumda aynı yanıt.
 *
 * Uç noktalar (JSON). Jetonlu (Authorization: Bearer id.anahtar):
 *   GET  /v1/auth/me                         → { registered, username?, email?, providers?, nick?, sessions, pending? }
 *   GET  /v1/auth/nick                       → { name: "kutoyuncu4561", right }  (ilk oyun adı önerisi)
 *   GET  /v1/auth/check?username=…           → { ok, message? }
 *   POST /v1/auth/protect { username, email, password } → { sent, to, resendIn }
 *   POST /v1/auth/verify  { code }           → { ok, username, email }
 *   POST /v1/auth/resend                     → { sent, to, resendIn }
 *   POST /v1/auth/email   { password, email } → { sent, to, resendIn }  (sonra verify)
 *   POST /v1/auth/password { old, password } → { ok }  (öbür oturumlar kapanır)
 *   POST /v1/auth/logout  { all? }           → { ok }  (all: isteği yapan cihaz dahil bütün oturumlar kapanır)
 * Jetonsuz:
 *   POST /v1/auth/register { username, email, password } → { id, token, sent, to, resendIn }  (sonra verify)
 *   POST /v1/auth/login  { username, password, label? } → { id, token, username }
 *   POST /v1/auth/forgot { username }        → { ok }  (her durumda aynı)
 *   POST /v1/auth/reset  { username, code, password, label? } → { id, token, username }
 *   POST /v1/auth/remind { email }           → { ok }  (her durumda aynı)
 *
 * Kimlik sağlayıcı (bkz. kimlik.ts; istemci kimlikleri tanımlı değilse bu yollar yok). provider: 'google' | 'apple'.
 *   POST /v1/auth/nonce    { provider }                          → { nonce, clientId, validMs }  (jetonsuz)
 *   POST /v1/auth/external { provider, token, nonce, label?, create? } → { id, token, username? } · 201 { …, created }  (jetonsuz)
 *                          bağlı hesap yoksa ve create gelmediyse 404 { reason: 'yok', mail? }: aynı belgeyle yeniden sorulabilir
 *   POST /v1/auth/link     { provider, token, nonce, password? } → { ok, providers }  (jetonlu; hesap kimliği değişmez)
 *   POST /v1/auth/unlink   { provider, password? }               → { ok, providers }  (jetonlu; tek giriş yolu kaldırılamaz)
 * Misafir hesabını başka tarayıcıda sürdürme (yalnız kayıtsız hesap; kod tek başına hesabı açmaz, dış kimlik ister):
 *   POST /v1/auth/move                                           → { code, validMs }  (jetonlu; yenisi eskisini geçersiz kılar)
 *   POST /v1/auth/moveinfo { code }                              → { name, level, kp, badges }  (jetonsuz; onay ekranı için)
 *   POST /v1/auth/moveend  { code, provider, token, nonce, label? } → { id, token }  (jetonsuz; hesap bağlanır, eski oturum kapanır)
 *                          kod geçersizse 410 { reason: 'bitti' }; kimlik başka hesaba bağlıysa 409 { reason: 'baska' }, kod durur
 */
import { SESSION_MS, authFail, isRegistered, newAccountCredentials, nickRight, parseToken, sameHash, sha256Hex, type AccountRecord, type AccountStore, type ApiResult } from './account';
import { RateWindow, suggestNick } from './names';
import { giftBalance } from './gifts';
import { isBadName, isReservedName } from './nametext';
import type { SocialEnv } from './social';
import type { ExternalId } from './kimlik';

export const AUTH_LIMITS = {
  /** Aynı e-posta adresine (hangi hesaptan olursa olsun) saatte en çok bu kadar doğrulama kodu. */
  mailCodesPerHour: 6,
  /** PBKDF2 tekrar sayısı (K-7: düşürülmez; Workers'ta üst sınır da budur). */
  iterations: 100_000,
  passwordMin: 8,
  passwordMax: 128,
  userMin: 3,
  userMax: 16,
  /** Doğrulama / sıfırlama kodu: 15 dk, 5 yanlışta geçersiz. */
  codeMs: 15 * 60_000,
  codeTries: 5,
  /** Başka tarayıcıda sürdürme kodu. */
  moveMs: 15 * 60_000,
  /** Aynı adrese yeniden gönderme beklemesi; hesap başına saatte 3, günde 10 gönderim. */
  resendMs: 60_000,
  sendsPerHour: 3,
  sendsPerDay: 10,
  /**
   * Ağ başına sayaçlar (bellekte; türler: authTryKind). Aynı ağı (yurt, kafe, mobil ağ) çok oyuncu paylaşır: parola /
   * kod denemeleri dar, sağlayıcının imzalı belgesini ya da uzun rastgele kod isteyenler geniş ve ayrı sayılır.
   */
  ip: { send: { max: 10, ms: 3_600_000 }, login: { max: 10, ms: 60_000 }, ext: { max: 120, ms: 60_000 } },
  /** "Tarayıcıda devam et" bağlantısı alma: ağ değil oturum başına, dakikada. */
  movesPerMinute: 5,
  /** Giriş adı canlı denetimi: hesap başına dakikada 30. */
  checksPerMinute: 30,
  /** E-posta başına "giriş adımı unuttum": saatte 3 (dizin kaydının belleğinde). */
  remindsPerHour: 3,
  /** Yanlış parola: 5'te kilit; 15 dk → 1 sa → 24 sa. Başarılı giriş sıfırlar. */
  lockAfter: 5,
  lockSteps: [15 * 60_000, 60 * 60_000, 24 * 60 * 60_000],
  /** Hesap başına en çok oturum (eskisi düşer). */
  maxSessions: 10,
  /** Bir e-posta en çok kaç hesapta (E-4). */
  mailAccounts: 3,
  /** Doğrulanmamış bekleyen kayıt (e-posta + parola özeti) en geç bu sürede silinir. */
  pendingKeepMs: 7 * 24 * 60 * 60_000,
} as const;

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

// ------------------------------------------------------------------ kayıt

export interface PwHash {
  /** PBKDF2 tekrar sayısı (ileride girişte sessizce yükseltilebilir). */
  it: number;
  salt: string;
  hash: string;
}

export interface AuthSession {
  /** Oturum anahtarının SHA-256 özeti. */
  h: string;
  /** Cihaz etiketi ("Android · Chrome"). */
  label: string;
  at: number;
  seen: number;
}

export interface AuthCode {
  kind: 'protect' | 'email' | 'reset';
  /** Kodun HMAC özeti. */
  h: string;
  until: number;
  tries: number;
  /** Kodun gittiği adres. */
  to: string;
  sent: number;
  /** protect: seçilen giriş adı ve parola özeti (doğrulanınca yazılır). */
  user?: string;
  pw?: PwHash;
}

/** Kimlik sağlayıcılar (kimlik.ts). */
export type AuthProvider = 'apple' | 'google';

export interface ProviderId {
  p: AuthProvider;
  /** Sağlayıcının değişmeyen kullanıcı kimliği. */
  sub: string;
  at: number;
}

export interface AuthData {
  /** Bağlı kimlik sağlayıcılar. */
  ids?: ProviderId[];
  /** Giriş adı (küçük harf). Varsa hesap korunmuştur. */
  user?: string;
  pw?: PwHash;
  /** Doğrulanmış e-posta (küçük harf) ve doğrulanma zamanı. */
  email?: string;
  emailAt?: number;
  /** Korunma zamanı. */
  at?: number;
  sessions: AuthSession[];
  /** Bekleyen doğrulama kodu (koruma ya da e-posta değişimi). */
  code?: AuthCode;
  /** Bekleyen parola sıfırlama kodu (ayrı: jetonsuz yoldan başlatılır). */
  reset?: AuthCode;
  /** Başka tarayıcıda sürdürme kodu (özeti; tek kullanımlık). */
  move?: { h: string; until: number };
  sends: { hour: number; hourSince: number; day: number; daySince: number; last: number; to: string };
  fails: { count: number; level: number; until: number };
}

export function emptyAuth(): AuthData {
  return {
    sessions: [],
    sends: { hour: 0, hourSince: 0, day: 0, daySince: 0, last: 0, to: '' },
    fails: { count: 0, level: 0, until: 0 },
  };
}

/** Kayıttaki giriş verisi (eksik alanlar tamamlanmış, süresi geçmiş oturum / kod ayıklanmış). */
export function authOf(rec: AccountRecord, now: number): AuthData {
  const a = { ...emptyAuth(), ...rec.auth };
  a.sessions = (a.sessions ?? []).filter((s) => now - s.seen < SESSION_MS);
  if (a.code && now - a.code.until > AUTH_LIMITS.pendingKeepMs) a.code = undefined;
  if (a.reset && now > a.reset.until) a.reset = undefined;
  if (a.move && now > a.move.until) a.move = undefined;
  return a;
}

// ------------------------------------------------------------------ ortam

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/** Kimlik sağlayıcı dizini: `ext:<HMAC>` → hesap kimliği. Aynı dış kimlik iki hesaba bağlanamaz. */
export interface ExtIndex {
  claim(key: string, id: string): Promise<boolean>;
  lookup(key: string): Promise<string | null>;
  release(key: string, id: string): Promise<void>;
  /** Tek kullanımlık değeri tüket (daha önce kullanıldıysa false). */
  use(key: string, nonce: string, until: number): Promise<boolean>;
  /** Bu kimlikle bir kez alınan ödülü hesaba işaretle; başka hesapta alındıysa false. İz `until` anına kadar kalır. */
  odul(key: string, id: string, until: number): Promise<boolean>;
}

/** Hesap tarafı işlemlerinin dış dünyası (dizinler, e-posta, sır). */
export interface AuthEnv {
  /** Worker sırrı ("biber"): parola özeti, kod özeti ve e-posta dizini anahtarı bununla HMAC'lenir. */
  pepper: string;
  /** Yalnız testler: PBKDF2 tekrar sayısı (varsayılan AUTH_LIMITS.iterations). */
  iterations?: number;
  users: {
    /** Giriş adını bu hesaba al (başkasındaysa false). */
    claim(user: string, id: string): Promise<boolean>;
    lookup(user: string): Promise<string | null>;
    release(user: string, id: string): Promise<void>;
  };
  mails: {
    /** E-posta dizinine hesabı ekle (sınır doluysa false). */
    add(key: string, id: string, max: number): Promise<boolean>;
    list(key: string): Promise<string[]>;
    remove(key: string, id: string): Promise<void>;
    /** Bu adrese kod gönderim sayacı (bellekte): saatlik sınır aşıldıysa false. */
    codeHit(key: string): Promise<boolean>;
  };
  /** Kimlik sağlayıcı dizini (açık değilse yok). */
  exts?: ExtIndex;
  /** Ad dizini: ilk oyun adı önerisi için (yoksa denetimsiz önerilir). */
  names?: SocialEnv['names'];
  /** E-posta gönder (başarısızsa fırlatır). */
  send(m: Mail): Promise<void>;
}

// ------------------------------------------------------------------ şifreleme yardımcıları

const enc = new TextEncoder();
/** WebCrypto'nun bayt girdisi (tarayıcı, Workers ve Node tiplerinde aynı yazılsın). */
type Bytes = Parameters<typeof crypto.subtle.digest>[1];

function b64(bytes: Uint8Array): string {
  let s = '';
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s);
}

function unb64(s: string): Uint8Array {
  const raw = atob(s);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function hmacBytes(key: string, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', enc.encode(key) as Bytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data as Bytes));
}

export async function hmacHex(key: string, data: string): Promise<string> {
  return Array.from(await hmacBytes(key, enc.encode(data)), (x) => x.toString(16).padStart(2, '0')).join('');
}

async function pbkdf2(password: string, salt: Uint8Array, it: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFC')) as Bytes, 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as Bytes, iterations: it }, key, 256));
}

/** Parola özeti: PBKDF2 (16 bayt rastgele tuz) + biberle HMAC. */
export async function hashPassword(password: string, pepper: string, it: number = AUTH_LIMITS.iterations): Promise<PwHash> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const d = await pbkdf2(password, salt, it);
  return { it, salt: b64(salt), hash: b64(await hmacBytes(pepper, d)) };
}

export async function passwordMatches(h: PwHash, password: string, pepper: string): Promise<boolean> {
  const d = await pbkdf2(password, unb64(h.salt), h.it);
  return sameHash(h.hash, b64(await hmacBytes(pepper, d)));
}

/** Olmayan giriş adında da aynı süre harcansın (ad varlığı süreden anlaşılmasın). */
export async function dummyPasswordWork(password: string, pepper: string, it: number = AUTH_LIMITS.iterations): Promise<void> {
  await hashPassword(password.slice(0, AUTH_LIMITS.passwordMax) || 'x', pepper, it);
}

/** 6 haneli kod (eşit dağılımlı). */
export function newCode(): string {
  const b = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(b);
    if (b[0] < 4_294_000_000) return String(b[0] % 1_000_000).padStart(6, '0');
  }
}

async function codeHash(pepper: string, id: string, kind: string, code: string): Promise<string> {
  return hmacHex(pepper, `code:${kind}:${id}:${code}`);
}

/** E-posta dizini anahtarı: düz adres dizinde tutulmaz. */
export async function mailKey(pepper: string, email: string): Promise<string> {
  return hmacHex(pepper, `mail:${email}`);
}

// ------------------------------------------------------------------ metin kuralları

/** Giriş adı: küçük harf, baştaki / sondaki boşluk yok. */
export function cleanUser(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function checkUserText(user: string): string | null {
  if (user.length < AUTH_LIMITS.userMin || user.length > AUTH_LIMITS.userMax) return `Giriş adı ${AUTH_LIMITS.userMin}–${AUTH_LIMITS.userMax} karakter olmalı`;
  if (!/^[a-z0-9_]+$/.test(user)) return 'Yalnız a–z, 0–9 ve _ kullanılabilir (Türkçe harf yok)';
  if (isReservedName(user)) return 'Bu ad ayrılmış, başka bir ad seç';
  if (isBadName(user)) return 'Bu ad uygun değil, başka bir ad seç';
  return null;
}

export function cleanEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function checkEmailText(email: string): string | null {
  if (email.length > 254 || !/^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/.test(email)) return 'Geçerli bir e-posta yaz';
  return null;
}

export function checkPasswordText(pw: unknown, user?: string): string | null {
  if (typeof pw !== 'string' || [...pw].length < AUTH_LIMITS.passwordMin) return `Parola en az ${AUTH_LIMITS.passwordMin} karakter olmalı`;
  if (pw.length > AUTH_LIMITS.passwordMax) return `Parola en çok ${AUTH_LIMITS.passwordMax} karakter olabilir`;
  if (user && pw.trim().toLowerCase() === user) return 'Parola giriş adıyla aynı olamaz';
  return null;
}

/** "kerem@gmail.com" → "k••••@gmail.com" (Hesap ekranı). */
export function maskEmail(email: string): string {
  const at = email.indexOf('@');
  if (at < 1) return '•••';
  // sabit sayıda nokta: adın uzunluğu da görünmesin
  return email[0] + '••••' + email.slice(at);
}

function cleanLabel(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 40) : '';
  return s || 'Bilinmeyen cihaz';
}

function waitText(ms: number): string {
  return ms >= HOUR ? `${Math.ceil(ms / HOUR)} saat` : `${Math.max(1, Math.ceil(ms / 60_000))} dakika`;
}

// ------------------------------------------------------------------ e-posta metinleri

const MAIL_FOOT =
  '\n\nBu e-posta hesap güvenliği için gönderilen zorunlu bir bildirimdir, reklam değildir.\nAydınlatma metni: oyunda Ayarlar → Hesap → Aydınlatma metni.\n— Küt: Kural Okey';

function codeMail(to: string, code: string, kind: AuthCode['kind']): Mail {
  const why =
    kind === 'reset'
      ? 'Küt: Kural Okey parolanı yenilemek için kodun:'
      : kind === 'email'
        ? 'Küt: Kural Okey hesabının yeni e-posta adresini doğrulamak için kodun:'
        : 'Küt: Kural Okey hesabını tamamlamak için doğrulama kodun:';
  return {
    to,
    subject: kind === 'reset' ? `Parola yenileme kodun: ${code}` : `Doğrulama kodun: ${code}`,
    text: `${why}\n\n    ${code}\n\nKod 15 dakika geçerli. Kimseyle paylaşma; Küt ekibi kodunu asla sormaz.\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; hesabında bir şey değişmez.${MAIL_FOOT}`,
  };
}

function remindMail(to: string, users: string[]): Mail {
  return {
    to,
    subject: 'Giriş adların',
    text: `Bu e-posta adresine bağlı Küt: Kural Okey giriş adları:\n\n${users.map((u) => `    ${u}`).join('\n')}\n\nGiriş Yap ekranında bu adlardan birini ve parolanı yaz. Parolanı da unuttuysan "Parolamı unuttum".\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.${MAIL_FOOT}`,
  };
}

function emailChangedMail(to: string, user: string): Mail {
  return {
    to,
    subject: 'E-posta adresin değişti',
    text: `Küt: Kural Okey hesabının (giriş adı: ${user}) e-posta adresi değiştirildi; bu adres artık hesapta kayıtlı değil.\n\nBu değişikliği sen yapmadıysan hesabına gir, parolanı değiştir ve e-postanı geri al.${MAIL_FOOT}`,
  };
}

/** Güvenlik bildirimi: parola oyun içinden ya da sıfırlama koduyla değişti. */
function passwordChangedMail(to: string, user: string): Mail {
  return {
    to,
    subject: 'Parolan değişti',
    text: `Küt: Kural Okey hesabının (giriş adı: ${user}) parolası az önce değiştirildi. Öbür cihazlardaki oturumlar kapatıldı.\n\nBunu sen yaptıysan bir şey yapman gerekmez.\nSen yapmadıysan parolanı hemen yenile: Giriş Yap → Parolamı unuttum.${MAIL_FOOT}`,
  };
}

/** Güvenlik bildirimi: hesaba dış giriş yolu eklendi / kaldırıldı. */
function linkMail(to: string, p: AuthProvider, on: boolean): Mail {
  const name = PROVIDER_NAME[p];
  return {
    to,
    subject: on ? `Hesabına ${name} bağlandı` : `${name} bağlantısı kaldırıldı`,
    text: `Küt: Kural Okey hesabına ${name} ile giriş az önce ${on ? 'eklendi' : 'kaldırıldı'}.\n\nBunu sen yaptıysan bir şey yapman gerekmez.\nSen yapmadıysan parolanı hemen yenile: Giriş Yap → Parolamı unuttum.${MAIL_FOOT}`,
  };
}

export const PROVIDER_NAME: Record<AuthProvider, string> = { apple: 'Apple', google: 'Google' };

/** Parolası olmayan (yalnız Apple / Google ile girilen) hesaba "unuttum" yanıtı: kod yok, yalnız bilgi. */
function noPasswordMail(to: string, ids: ProviderId[]): Mail {
  const names = [...new Set(ids.map((x) => PROVIDER_NAME[x.p]))].join(' ya da ');
  return {
    to,
    subject: 'Hesabına nasıl girersin',
    text: `Bu adrese bağlı Küt: Kural Okey hesabına ${names} ile giriliyor; hesabın ayrı bir parolası yok, bu yüzden yenileme kodu göndermedik.\n\nGiriş Yap ekranında ${names} ile devam et. O hesabın parolasını unuttuysan onu ${names} üzerinden yenilemelisin.\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; hesabında bir şey değişmez.${MAIL_FOOT}`,
  };
}

// ------------------------------------------------------------------ ortak adımlar

export const err = (status: number, message: string, extra: Record<string, unknown> = {}): ApiResult => ({ status, body: { error: message, ...extra } });
const ok = (body: Record<string, unknown>): ApiResult => ({ status: 200, body });

/** Gönderim sınırı: aynı adrese 60 sn, hesap başına saatte 3, günde 10. */
function sendGate(a: AuthData, to: string, now: number): { sends: AuthData['sends'] } | { wait: number } {
  const s = { ...a.sends };
  if (now - s.hourSince >= HOUR) Object.assign(s, { hour: 0, hourSince: now });
  if (now - s.daySince >= DAY) Object.assign(s, { day: 0, daySince: now });
  if (s.to === to && now - s.last < AUTH_LIMITS.resendMs) return { wait: AUTH_LIMITS.resendMs - (now - s.last) };
  if (s.day >= AUTH_LIMITS.sendsPerDay) return { wait: s.daySince + DAY - now };
  if (s.hour >= AUTH_LIMITS.sendsPerHour) return { wait: s.hourSince + HOUR - now };
  return { sends: { ...s, hour: s.hour + 1, day: s.day + 1, last: now, to } };
}

function lockLeft(a: AuthData, now: number): number {
  return a.fails.until > now ? a.fails.until - now : 0;
}

/** Yanlış parola sayılır; 5'te kilit (15 dk → 1 sa → 24 sa). */
function failed(a: AuthData, now: number): AuthData {
  const count = a.fails.count + 1;
  if (count < AUTH_LIMITS.lockAfter) return { ...a, fails: { ...a.fails, count } };
  const level = Math.min(a.fails.level + 1, AUTH_LIMITS.lockSteps.length);
  return { ...a, fails: { count: 0, level, until: now + AUTH_LIMITS.lockSteps[level - 1] } };
}

const LOCK_TEXT = (ms: number) => `Çok fazla yanlış deneme, ${waitText(ms)} sonra yeniden dene.`;
const WRONG_LOGIN = 'Giriş adı ya da parola yanlış.';

/** Yeni oturum: anahtar istemciye bir kez gider, sunucuda yalnız özeti kalır. */
async function newSession(a: AuthData, label: unknown, now: number): Promise<{ auth: AuthData; secret: string }> {
  const { secret } = newAccountCredentials();
  const s: AuthSession = { h: await sha256Hex(secret), label: cleanLabel(label), at: now, seen: now };
  const sessions = [...a.sessions, s].sort((x, y) => y.seen - x.seen).slice(0, AUTH_LIMITS.maxSessions);
  return { auth: { ...a, sessions }, secret };
}

/** Bu oturum dışındakiler kapanır (ilk cihaz anahtarı da, bu oturum o değilse). */
async function keepOnly(rec: AccountRecord, a: AuthData, secret: string | null): Promise<{ rec: AccountRecord; auth: AuthData }> {
  const h = secret ? await sha256Hex(secret) : '';
  if (h && sameHash(rec.secretHash, h)) return { rec, auth: { ...a, sessions: [] } };
  return { rec: { ...rec, secretHash: 'kapali' }, auth: { ...a, sessions: a.sessions.filter((s) => h && s.h === h) } };
}

async function sendCode(
  store: AccountStore,
  rec: AccountRecord,
  a: AuthData,
  selfId: string,
  kind: AuthCode['kind'],
  to: string,
  env: AuthEnv,
  now: number,
  extra: Partial<AuthCode> = {},
): Promise<ApiResult> {
  const g = sendGate(a, to, now);
  if ('wait' in g) return err(429, `Biraz bekle, ${waitText(g.wait)} sonra yeniden gönderebilirsin.`, { wait: g.wait });
  if (kind !== 'reset' && !(await env.mails.codeHit(await mailKey(env.pepper, to)))) return err(429, 'Bu adrese çok fazla kod gönderildi, 1 saat sonra yeniden dene.', { wait: HOUR });
  const code = newCode();
  const c: AuthCode = { kind, h: await codeHash(env.pepper, selfId, kind, code), until: now + AUTH_LIMITS.codeMs, tries: 0, to, sent: now, ...extra };
  const next: AuthData = { ...a, sends: g.sends, ...(kind === 'reset' ? { reset: c } : { code: c }) };
  await store.save({ ...rec, auth: next });
  try {
    await env.send(codeMail(to, code, kind));
  } catch {
    return err(503, 'E-posta gönderilemedi, biraz sonra yeniden dene.');
  }
  return ok({ sent: true, to, resendIn: AUTH_LIMITS.resendMs });
}

/** Kod denetimi: doğruysa true; yanlışsa deneme sayılır (kayıt yazılır). */
async function codeOk(store: AccountStore, rec: AccountRecord, a: AuthData, slot: 'code' | 'reset', selfId: string, raw: unknown, env: AuthEnv, now: number): Promise<ApiResult | true> {
  const c = a[slot];
  const generic = slot === 'reset';
  if (!c || now > c.until) return generic ? err(400, 'Kod yanlış ya da süresi dolmuş.') : err(410, 'Kodun süresi doldu, yeniden gönder.');
  if (c.tries >= AUTH_LIMITS.codeTries) return generic ? err(400, 'Kod yanlış ya da süresi dolmuş.') : err(410, 'Çok fazla yanlış deneme, yeni kod iste.');
  const code = typeof raw === 'string' ? raw.replace(/\D/g, '') : '';
  if (code.length === 6 && sameHash(c.h, await codeHash(env.pepper, selfId, c.kind, code))) return true;
  const tries = c.tries + 1;
  await store.save({ ...rec, auth: { ...a, [slot]: { ...c, tries } } });
  const left = AUTH_LIMITS.codeTries - tries;
  if (generic) return err(400, 'Kod yanlış ya da süresi dolmuş.');
  return left > 0 ? err(400, `Kod yanlış · ${left} hakkın kaldı.`, { left }) : err(410, 'Çok fazla yanlış deneme, yeni kod iste.');
}

// ------------------------------------------------------------------ jetonlu işlemler (hesabın kendi nesnesinde)

export type AuthTokenOp = 'me' | 'nick' | 'check' | 'protect' | 'verify' | 'resend' | 'email' | 'password' | 'logout' | 'link' | 'unlink' | 'move';
export type AuthPublicOp = 'register' | 'login' | 'forgot' | 'reset' | 'remind' | 'nonce' | 'external' | 'moveinfo' | 'moveend';
export type AuthOp = AuthTokenOp | AuthPublicOp;

const TOKEN_OPS: AuthTokenOp[] = ['me', 'nick', 'check', 'protect', 'verify', 'resend', 'email', 'password', 'logout', 'link', 'unlink', 'move'];
const PUBLIC_OPS: AuthPublicOp[] = ['register', 'login', 'forgot', 'reset', 'remind', 'nonce', 'external', 'moveinfo', 'moveend'];
/** Yalnız bir kimlik sağlayıcı açıkken var olan işlemler. */
const EXT_OPS: AuthOp[] = ['nonce', 'external', 'link', 'unlink', 'move', 'moveinfo', 'moveend'];
/**
 * "İlerlemeni koru" (giriş sistemi kapalı, yalnız dış kimlikle isteğe bağlı koruma): açık olan işlemler. Parola ve
 * e-posta isteyenler yoktur; çevrimiçi oyun kayıt istemez.
 */
const KEEP_OPS: AuthOp[] = [...EXT_OPS, 'me', 'logout'];
export const isKeepOp = (op: AuthOp) => KEEP_OPS.includes(op);

/** HTTP yolu → giriş işlemi (yoksa null). ext: bir kimlik sağlayıcı açık mı. */
export function authOpOf(method: string, path: string, ext = false): AuthOp | null {
  const m = /^\/v1\/auth\/([a-z]+)$/.exec(path);
  if (!m) return null;
  const op = m[1] as AuthOp;
  if (!ext && EXT_OPS.includes(op)) return null;
  const read = op === 'me' || op === 'nick' || op === 'check';
  if (method === 'GET') return read ? op : null;
  if (method !== 'POST' || read) return null;
  return (TOKEN_OPS as string[]).includes(op) || (PUBLIC_OPS as string[]).includes(op) ? op : null;
}

export function isPublicAuthOp(op: AuthOp): op is AuthPublicOp {
  return (PUBLIC_OPS as string[]).includes(op);
}

export const NEED_ACCOUNT = 'Online oynamak için hesabını tamamla.';

/**
 * Çevrimiçi kapısı (yalnız giriş sistemi açıkken kurulur; bağlantı başına bir tane): odaya / sıraya giriş
 * iletisi kayıtlı hesap anahtarı ister. Denetim sürerken gelen iletiler sırasını bekler; bağlantı bu arada
 * kapandıysa hiçbiri işlenmez. Anahtar odaya geçmez (silinir). Koltuğa dönüş (rejoin) oda jetonuyladır, serbest.
 */
export class LoginGate<M extends { t: string }> {
  private chain: Promise<void> | null = null;

  constructor(
    private registered: (token: string) => Promise<boolean>,
    private alive: () => boolean,
    private run: (m: M) => void,
    private deny: () => void,
  ) {}

  receive(m: M): Promise<void> {
    const gated = m.t === 'create' || m.t === 'join' || m.t === 'queue';
    if (!gated && !this.chain) {
      this.run(m);
      return Promise.resolve();
    }
    const job = (this.chain ?? Promise.resolve())
      .then(async () => {
        if (gated) {
          const { acc, ...rest } = m as M & { acc?: unknown };
          const ok = typeof acc === 'string' && !!acc && (await this.registered(acc).catch(() => false));
          if (!this.alive()) return;
          if (!ok) return this.deny();
          return this.run(rest as unknown as M);
        }
        if (this.alive()) this.run(m);
      })
      .catch((e) => console.error('mesaj hatası', e))
      .finally(() => {
        if (this.chain === job) this.chain = null;
      });
    this.chain = job;
    return job;
  }
}

/** E-posta gönderen işlemler: IP sayacı gönderim sınırına göre işler. */
export function authSends(op: AuthOp): boolean {
  return op === 'register' || op === 'password' || op === 'protect' || op === 'resend' || op === 'email' || op === 'forgot' || op === 'remind';
}

export type AuthTry = keyof typeof AUTH_LIMITS.ip;

/**
 * Ağ başına deneme sayacı: gönderen işlemler 'send', parola / kod denemeleri 'login', dış kimlik ve taşıma 'ext',
 * öbürleri sayılmaz (`move` oturum başına sayılır).
 */
export function authTryKind(op: AuthOp): AuthTry | null {
  if (authSends(op)) return 'send';
  if (op === 'external' || op === 'link' || op === 'moveinfo' || op === 'moveend') return 'ext';
  return isPublicAuthOp(op) && op !== 'nonce' ? 'login' : null;
}

/** Jetonlu giriş işlemi (kimlik doğrulanır). `who`: yalnız `link` için, sunucunun doğruladığı dış kimlik. */
export async function authRequest(
  store: AccountStore,
  selfId: string,
  secret: string,
  op: AuthTokenOp,
  body: unknown,
  env: AuthEnv,
  auth: (rec: AccountRecord, secret: string) => Promise<boolean>,
  now = Date.now(),
  who?: ExternalId,
): Promise<ApiResult> {
  const rec = await store.load();
  if (!rec || !(await auth(rec, secret))) return authFail(rec);
  const a = authOf(rec, now);
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const it = env.iterations ?? AUTH_LIMITS.iterations;

  if (op === 'me') {
    const h = await sha256Hex(secret);
    const right = nickRight(rec);
    const legacy = rec.secretHash.length === 64 ? 1 : 0;
    const pend = a.code && now <= a.code.until ? { kind: a.code.kind, to: a.code.to, resendIn: Math.max(0, a.sends.last + AUTH_LIMITS.resendMs - now) } : undefined;
    return ok({
      registered: isRegistered(rec),
      ...(a.ids?.length ? { providers: a.ids.map((x) => x.p) } : {}),
      ...(right ? { nick: right } : {}),
      ...(a.user ? { username: a.user } : {}),
      ...(a.email ? { email: maskEmail(a.email), verified: true } : {}),
      sessions: a.sessions.length + legacy,
      thisDevice: a.sessions.find((s) => s.h === h)?.label ?? (legacy && sameHash(rec.secretHash, h) ? 'İlk cihaz' : ''),
      ...(pend ? { pending: pend } : {}),
    });
  }

  if (op === 'nick') return ok({ name: await suggestNick({ names: env.names }, selfId, now), right: nickRight(rec) });

  if (op === 'check') {
    const user = cleanUser(b.username);
    const bad = checkUserText(user);
    if (bad) return ok({ ok: false, message: bad });
    const owner = await env.users.lookup(user);
    return ok(owner && owner !== selfId ? { ok: false, message: 'Bu giriş adı alınmış' } : { ok: true });
  }

  if (op === 'protect') {
    if (a.user) return err(409, 'Hesabın zaten tamamlanmış.');
    const user = cleanUser(b.username);
    const email = cleanEmail(b.email);
    const bad = checkUserText(user) ?? checkEmailText(email) ?? checkPasswordText(b.password, user);
    if (bad) return err(400, bad);
    const owner = await env.users.lookup(user);
    if (owner && owner !== selfId) return err(409, 'Bu giriş adı alınmış', { field: 'username' });
    // gönderim sınırı parola özetinden önce (CPU boşa harcanmasın)
    const g = sendGate(a, email, now);
    if ('wait' in g) return err(429, `Biraz bekle, ${waitText(g.wait)} sonra yeniden gönderebilirsin.`, { wait: g.wait });
    const pw = await hashPassword(b.password as string, env.pepper, it);
    return sendCode(store, rec, a, selfId, 'protect', email, env, now, { user, pw });
  }

  if (op === 'resend') {
    const c = a.code;
    if (!c) return err(410, 'Bekleyen kod yok, baştan başla.');
    return sendCode(store, rec, a, selfId, c.kind, c.to, env, now, c.kind === 'protect' ? { user: c.user, pw: c.pw } : {});
  }

  if (op === 'verify') {
    const r = await codeOk(store, rec, a, 'code', selfId, b.code, env, now);
    if (r !== true) return r;
    const c = a.code!;
    if (c.kind === 'protect') {
      if (a.user) return err(409, 'Hesabın zaten tamamlanmış.');
      if (!c.user || !c.pw) return err(410, 'Bekleyen kayıt yok, baştan başla.');
      if (!(await env.users.claim(c.user, selfId))) {
        await store.save({ ...rec, auth: { ...a, code: undefined } });
        return err(409, 'Bu giriş adı az önce alındı, başka bir ad seç.', { field: 'username' });
      }
      // e-posta artık kanıtlandı: sınır dolduysa söylemek adres varlığını yabancıya sızdırmaz
      const key = await mailKey(env.pepper, c.to);
      if (!(await env.mails.add(key, selfId, AUTH_LIMITS.mailAccounts))) {
        await env.users.release(c.user, selfId);
        await store.save({ ...rec, auth: { ...a, code: undefined } });
        return err(409, `Bu e-posta en çok ${AUTH_LIMITS.mailAccounts} hesapta kullanılabilir, başka bir adres yaz.`, { field: 'email' });
      }
      // dış kimlikten gelmiş başka adres varsa dizinden düşer
      if (a.email && a.email !== c.to) await env.mails.remove(await mailKey(env.pepper, a.email), selfId);
      const next: AuthData = { ...a, user: c.user, pw: c.pw, email: c.to, emailAt: now, at: now, code: undefined, fails: { count: 0, level: 0, until: 0 } };
      await store.save({ ...rec, auth: next });
      return ok({ ok: true, username: c.user, email: maskEmail(c.to) });
    }
    if (c.kind === 'email') {
      if (!a.user) return err(409, 'Önce hesabını tamamla.');
      const key = await mailKey(env.pepper, c.to);
      if (!(await env.mails.add(key, selfId, AUTH_LIMITS.mailAccounts))) {
        await store.save({ ...rec, auth: { ...a, code: undefined } });
        return err(409, `Bu e-posta en çok ${AUTH_LIMITS.mailAccounts} hesapta kullanılabilir, başka bir adres yaz.`, { field: 'email' });
      }
      const old = a.email;
      if (old && old !== c.to) await env.mails.remove(await mailKey(env.pepper, old), selfId);
      await store.save({ ...rec, auth: { ...a, email: c.to, emailAt: now, code: undefined } });
      if (old && old !== c.to) await env.send(emailChangedMail(old, a.user)).catch(() => {});
      return ok({ ok: true, username: a.user, email: maskEmail(c.to) });
    }
    return err(410, 'Bekleyen kod yok, baştan başla.');
  }

  if (op === 'move') return startMove(store, rec, a, selfId, now);
  if (op === 'link' && !a.pw) return link(store, a, selfId, who, env, now);
  if (op === 'unlink' && (!a.user || !a.pw)) return unlink(store, a, selfId, b.provider, env, now);

  // aşağıdakiler kayıtlı hesap ister
  if (!isRegistered(rec)) return err(409, 'Önce hesabını tamamla.');

  if (op === 'logout') {
    if (b.all) {
      await store.save({ ...rec, secretHash: 'kapali', auth: { ...a, sessions: [] } });
      return ok({ ok: true });
    }
    // yalnız bu cihaz
    const h = await sha256Hex(secret);
    const next = sameHash(rec.secretHash, h) ? { ...rec, secretHash: 'kapali', auth: a } : { ...rec, auth: { ...a, sessions: a.sessions.filter((s) => s.h !== h) } };
    await store.save(next);
    return ok({ ok: true });
  }

  if (!a.user || !a.pw) return err(409, 'Önce giriş adı ve parola ekle.');
  // parola isteyenler: kilit ve yanlış sayacı girişle ortak
  const left = lockLeft(a, now);
  if (left) return err(429, LOCK_TEXT(left), { wait: left });
  const pwField = op === 'password' ? b.old : b.password;
  if (typeof pwField !== 'string' || !(await passwordMatches(a.pw, pwField, env.pepper))) {
    const f = failed(a, now);
    await store.save({ ...rec, auth: f });
    const l = lockLeft(f, now);
    return l ? err(429, LOCK_TEXT(l), { wait: l }) : err(403, 'Parola yanlış.', { field: 'password' });
  }
  const good: AuthData = { ...a, fails: { count: 0, level: 0, until: 0 } };

  if (op === 'link') return link(store, a, selfId, who, env, now);

  if (op === 'unlink') return unlink(store, a, selfId, b.provider, env, now);

  if (op === 'password') {
    const bad = checkPasswordText(b.password, a.user);
    if (bad) return err(400, bad);
    const pw = await hashPassword(b.password as string, env.pepper, it);
    const kept = await keepOnly(rec, { ...good, pw, reset: undefined }, secret);
    await store.save({ ...kept.rec, auth: kept.auth });
    // bildirim gitmese de parola değişmiştir
    if (a.email) await env.send(passwordChangedMail(a.email, a.user)).catch(() => {});
    return ok({ ok: true });
  }

  // op === 'email'
  const email = cleanEmail(b.email);
  const bad = checkEmailText(email);
  if (bad) return err(400, bad);
  if (email === a.email) return err(400, 'Bu e-posta hesabında zaten kayıtlı.');
  return sendCode(store, rec, good, selfId, 'email', email, env, now);
}

// ------------------------------------------------------------------ kimlik sağlayıcı (hesap tarafı)

export const extKey = (pepper: string, x: Pick<ProviderId, 'p' | 'sub'>) => hmacHex(pepper, `ext:${x.p}:${x.sub}`);
const usedProof = (p: AuthProvider) => err(400, `${PROVIDER_NAME[p]} girişinin süresi doldu, yeniden dene.`, { reason: 'belge' });

/**
 * Kaydı yazmadan hemen önce yeniden okuyup yalnız giriş alanını değiştirir: dizinlere sorulurken araya giren profil
 * yazımı (ilerleme) ezilmez. Hesap bu arada silindiyse false.
 */
async function patchAuth(store: AccountStore, now: number, change: (a: AuthData) => AuthData): Promise<boolean> {
  const rec = await store.load();
  if (!rec) return false;
  await store.save({ ...rec, auth: change(authOf(rec, now)) });
  return true;
}

/** Dış kimliği hesaba yaz; hesapta e-posta yoksa ve dizinde yer varsa kesin bilinen adres de yazılır. Geri alma işlevi döner. */
async function attach(store: AccountStore, a: AuthData, who: ExternalId, selfId: string, env: AuthEnv, now: number): Promise<(() => Promise<void>) | null> {
  const mail = !a.email && who.email ? await mailKey(env.pepper, who.email) : '';
  const added = !!mail && (await env.mails.add(mail, selfId, AUTH_LIMITS.mailAccounts));
  let wrote = false;
  let used = false;
  await patchAuth(store, now, (x) => {
    if (x.ids?.some((y) => y.p === who.p)) return x;
    wrote = true;
    used = added && !x.email;
    return { ...x, ids: [...(x.ids ?? []), { p: who.p, sub: who.sub, at: now }], at: x.at ?? now, ...(used ? { email: who.email, emailAt: now } : {}) };
  });
  const dropMail = async () => void (added && (await env.mails.remove(mail, selfId)));
  if (!used) await dropMail();
  if (!wrote) return null;
  return async () => {
    await patchAuth(store, now, (x) => {
      const ids = x.ids?.filter((y) => y.p !== who.p || y.sub !== who.sub);
      return { ...x, ids: ids?.length ? ids : undefined, ...(used && x.email === who.email ? { email: undefined, emailAt: undefined } : {}) };
    });
    if (used) await dropMail();
  };
}

/** Bu hesaba (misafir dahil) dış kimlik bağla: hesap kimliği ve ilerleme aynı kalır. */
async function link(store: AccountStore, a: AuthData, selfId: string, who: ExternalId | undefined, env: AuthEnv, now: number): Promise<ApiResult> {
  if (!who || !env.exts) return err(400, 'Bu giriş yolu desteklenmiyor.');
  const cur = a.ids?.find((x) => x.p === who.p);
  if (cur && cur.sub !== who.sub) {
    // kaldırılamayan tek bağlantı için "önce onu kaldır" denmez
    const canDrop = (!!a.user && !!a.pw) || a.ids!.some((x) => x.p !== who.p);
    const name = PROVIDER_NAME[who.p];
    return err(409, canDrop ? `Hesabına başka bir ${name} hesabı bağlı, önce onu kaldır.` : `Bu oyun hesabı başka bir ${name} hesabına bağlı. Girişte o ${name} hesabını kullan.`, { reason: 'dolu' });
  }
  const taken = () => err(409, `Bu ${PROVIDER_NAME[who.p]} hesabı başka bir oyun hesabına bağlı.`, { reason: 'baska' });
  const owner = await env.exts.lookup(who.key);
  if (owner && owner !== selfId) return taken();
  if (!(await env.exts.use(who.key, who.nonce, who.until))) return usedProof(who.p);
  // önce kayıt, sonra dizin: dizin hiçbir zaman bağlantıyı bilmeyen bir hesabı göstermez
  const undo = cur ? async () => {} : await attach(store, a, who, selfId, env, now);
  if (!undo) return err(409, 'Hesap az önce değişti, yeniden dene.');
  if (!(await env.exts.claim(who.key, selfId))) {
    await undo();
    return taken();
  }
  if (a.pw && (a.fails.count || a.fails.level)) await patchAuth(store, now, (x) => ({ ...x, fails: { count: 0, level: 0, until: 0 } }));
  if (!cur && a.email) await env.send(linkMail(a.email, who.p, true)).catch(() => {});
  return ok({ ok: true, providers: ((await store.load())?.auth?.ids ?? []).map((x) => x.p) });
}

/** Bağlantıyı kaldır. Tek giriş yolu kaldırılamaz: hesaba bir daha girilemezdi. */
async function unlink(store: AccountStore, a: AuthData, selfId: string, p: unknown, env: AuthEnv, now: number): Promise<ApiResult> {
  const gone = (a.ids ?? []).filter((x) => x.p === p);
  if (!gone.length) return err(404, 'Bu hesapta böyle bir bağlantı yok.');
  let left: ProviderId[] | null = null;
  // önce kayıt, sonra dizin: yarıda kalırsa dizindeki eski satır ilk girişte kendiliğinden düşer
  await patchAuth(store, now, (x) => {
    const ids = (x.ids ?? []).filter((y) => y.p !== p);
    if (!ids.length && (!x.user || !x.pw)) return x;
    left = ids;
    return { ...x, fails: { count: 0, level: 0, until: 0 }, ids: ids.length ? ids : undefined };
  });
  if (!left) return err(409, 'Hesabına girmek için başka yolun yok, bu bağlantı kaldırılamaz.', { reason: 'tekYol' });
  for (const x of gone) await env.exts?.release(await extKey(env.pepper, x), selfId).catch(() => {});
  if (a.email) await env.send(linkMail(a.email, gone[0].p, false)).catch(() => {});
  return ok({ ok: true, providers: (left as ProviderId[]).map((x) => x.p) });
}

/** Dış kimlikle giriş (hesabın kendi nesnesinde): yeni oturum. Hesap yoksa ya da bu kimliğe bağlı değilse null. */
export async function authExtLogin(store: AccountStore, selfId: string, who: ExternalId, body: unknown, now = Date.now()): Promise<ApiResult | null> {
  const rec = await store.load();
  if (!rec?.auth?.ids?.some((x) => x.p === who.p && x.sub === who.sub)) return null;
  const s = await newSession(authOf(rec, now), (body as { label?: unknown } | null)?.label, now);
  await store.save({ ...rec, auth: s.auth });
  return ok({ id: selfId, token: `${selfId}.${s.secret}`, ...(s.auth.user ? { username: s.auth.user } : {}) });
}

/** Az önce açılmış boş hesaba dış kimliği yaz. */
export async function authExtAttach(store: AccountStore, selfId: string, who: ExternalId, env: AuthEnv, now = Date.now()): Promise<void> {
  const rec = await store.load();
  if (rec) await attach(store, authOf(rec, now), who, selfId, env, now);
}

// ------------------------------------------------------------------ misafir hesabını başka tarayıcıda sürdürme

const MOVE_GONE = err(410, 'Bu bağlantının süresi doldu ya da kullanıldı, ilk tarayıcından yenisini al.', { reason: 'bitti' });

async function startMove(store: AccountStore, rec: AccountRecord, a: AuthData, selfId: string, now: number): Promise<ApiResult> {
  if (isRegistered(rec)) return err(409, 'Hesabın zaten bağlı, öbür tarayıcıda aynı girişi kullan.', { reason: 'kayitli' });
  const { secret } = newAccountCredentials();
  await store.save({ ...rec, auth: { ...a, move: { h: await sha256Hex(secret), until: now + AUTH_LIMITS.moveMs } } });
  return ok({ code: `${selfId}.${secret}`, validMs: AUTH_LIMITS.moveMs });
}

/** Geçerli kodun hesabı; değilse null. */
async function movable(store: AccountStore, secret: string, now: number): Promise<{ rec: AccountRecord; h: string } | null> {
  const rec = await store.load();
  if (!rec || isRegistered(rec)) return null;
  const move = authOf(rec, now).move;
  const h = await sha256Hex(secret);
  return move && sameHash(move.h, h) ? { rec, h } : null;
}

/** Onay ekranı: hangi hesap. Kod harcanmaz. */
export async function authMoveInfo(store: AccountStore, secret: string, now = Date.now()): Promise<ApiResult> {
  const m = await movable(store, secret, now);
  if (!m) return MOVE_GONE;
  const { nameReg, card } = m.rec;
  return ok({ name: nameReg?.display ?? card?.name ?? 'Misafir', level: card?.level ?? 1, kp: Math.max(0, giftBalance(m.rec)), badges: card?.badges ?? 0 });
}

/** Kodun hesabına doğrulanmış dış kimlik bağlanır ve yeni oturum açılır; önceki anahtarların hepsi kapanır. */
export async function authMoveEnd(store: AccountStore, selfId: string, secret: string, who: ExternalId, body: unknown, env: AuthEnv, now = Date.now()): Promise<ApiResult> {
  const m = await movable(store, secret, now);
  if (!m) return MOVE_GONE;
  // kod önce harcanır (aynı anda iki istek gelirse yalnız biri sürer); bağlanamazsa geri konur
  let move: AuthData['move'];
  await patchAuth(store, now, (a) => {
    if (a.move?.h !== m.h) return a;
    move = a.move;
    return { ...a, move: undefined };
  });
  const rec = move && (await store.load());
  if (!rec) return MOVE_GONE;
  let r: ApiResult | null = null;
  try {
    r = await link(store, authOf(rec, now), selfId, who, env, now);
  } finally {
    if (r?.status !== 200) await patchAuth(store, now, (a) => (a.move ? a : { ...a, move }));
  }
  if (r.status !== 200) return r;
  const done = await store.load();
  if (!done) return MOVE_GONE;
  const s = await newSession({ ...authOf(done, now), sessions: [] }, (body as { label?: unknown } | null)?.label, now);
  await store.save({ ...done, secretHash: 'kapali', auth: s.auth });
  return ok({ id: selfId, token: `${selfId}.${s.secret}` });
}

// ------------------------------------------------------------------ jetonsuz işlemler (hesap tarafı)

/** Giriş: giriş adı dizinden bulunmuş hesabın nesnesinde. */
export async function authLogin(store: AccountStore, selfId: string, user: string, body: unknown, env: AuthEnv, now = Date.now()): Promise<ApiResult> {
  const b = (body ?? {}) as Record<string, unknown>;
  const rec = await store.load();
  const password = typeof b.password === 'string' ? b.password : '';
  if (!rec?.auth?.user || rec.auth.user !== user || !rec.auth.pw) {
    await dummyPasswordWork(password, env.pepper, env.iterations);
    return err(401, WRONG_LOGIN);
  }
  const a = authOf(rec, now);
  const left = lockLeft(a, now);
  if (left) return err(429, LOCK_TEXT(left), { wait: left });
  if (!(await passwordMatches(a.pw!, password, env.pepper))) {
    const f = failed(a, now);
    await store.save({ ...rec, auth: f });
    const l = lockLeft(f, now);
    return l ? err(429, LOCK_TEXT(l), { wait: l }) : err(401, WRONG_LOGIN);
  }
  const s = await newSession({ ...a, fails: { count: 0, level: 0, until: 0 } }, b.label, now);
  await store.save({ ...rec, auth: s.auth });
  return ok({ id: selfId, token: `${selfId}.${s.secret}`, username: a.user });
}

/**
 * Parolamı unuttum: doğrulanmış e-posta varsa sıfırlama kodu gider. Parolası olmayan (yalnız Apple / Google)
 * hesapta kod yerine bilgi e-postası gider. `who`: giriş adı; ya da (yalnız parolasız hesapta, giriş adı
 * olmayabileceği için) hesabın doğrulanmış e-postası. Yanıt her durumda aynı (çağıran verir).
 */
export async function authForgot(store: AccountStore, selfId: string, who: string, env: AuthEnv, now = Date.now()): Promise<void> {
  const rec = await store.load();
  const email = rec?.auth?.email;
  if (!rec?.auth || !who || !email) return;
  if (!rec.auth.pw) {
    if (!rec.auth.ids?.length || (rec.auth.user !== who && email !== who)) return;
    const a = authOf(rec, now);
    const g = sendGate(a, email, now);
    if ('wait' in g) return;
    await store.save({ ...rec, auth: { ...a, sends: g.sends } });
    await env.send(noPasswordMail(email, rec.auth.ids)).catch(() => {});
    return;
  }
  if (rec.auth.user !== who) return;
  await sendCode(store, rec, authOf(rec, now), selfId, 'reset', email, env, now).catch(() => {});
}

/** Kodla yeni parola: bütün oturumlar kapanır, bu cihaza yeni oturum açılır. */
export async function authReset(store: AccountStore, selfId: string, user: string, body: unknown, env: AuthEnv, now = Date.now()): Promise<ApiResult> {
  const b = (body ?? {}) as Record<string, unknown>;
  const rec = await store.load();
  if (!rec?.auth?.user || rec.auth.user !== user) return err(400, 'Kod yanlış ya da süresi dolmuş.');
  const a = authOf(rec, now);
  const r = await codeOk(store, rec, a, 'reset', selfId, b.code, env, now);
  if (r !== true) return r;
  const bad = checkPasswordText(b.password, user);
  if (bad) return err(400, bad, { field: 'password' });
  const pw = await hashPassword(b.password as string, env.pepper, env.iterations ?? AUTH_LIMITS.iterations);
  const s = await newSession({ ...a, pw, reset: undefined, sessions: [], fails: { count: 0, level: 0, until: 0 } }, b.label, now);
  await store.save({ ...rec, secretHash: 'kapali', auth: s.auth });
  // bildirim gitmese de parola değişmiştir
  if (a.email) await env.send(passwordChangedMail(a.email, user)).catch(() => {});
  return ok({ id: selfId, token: `${selfId}.${s.secret}`, username: user });
}

/** "Giriş adımı unuttum": bu hesabın doğrulanmış e-postası buysa ve parolayla giriliyorsa giriş adı. */
export async function authUserFor(store: AccountStore, email: string): Promise<string | null> {
  const a = (await store.load())?.auth;
  return a?.user && a.pw && a.email === email ? a.user : null;
}

/** Hesap silinirken: giriş adı, e-posta ve dış kimlik dizin kayıtları bırakılır. */
export async function authCleanup(rec: AccountRecord, selfId: string, env: AuthEnv): Promise<void> {
  const a = rec.auth;
  if (!a) return;
  if (a.user) await env.users.release(a.user, selfId).catch(() => {});
  if (a.email) await env.mails.remove(await mailKey(env.pepper, a.email), selfId).catch(() => {});
  for (const x of a.ids ?? []) await env.exts?.release(await extKey(env.pepper, x), selfId).catch(() => {});
}

/** Korunmuş hesap parolasız silinmez (eski istemci de silemez; güncelleyince parola sorulur). */
export async function deleteAllowed(rec: AccountRecord | null, body: unknown, env: AuthEnv | null, now = Date.now()): Promise<ApiResult | null> {
  if (!rec?.auth?.user || !rec.auth.pw) return null;
  if (!env) return err(503, 'Giriş sistemi şu an kapalı.');
  const a = authOf(rec, now);
  const left = lockLeft(a, now);
  if (left) return err(429, LOCK_TEXT(left), { wait: left });
  const pw = (body as { password?: unknown } | null)?.password;
  if (typeof pw === 'string' && (await passwordMatches(a.pw!, pw, env.pepper))) return null;
  return err(403, typeof pw === 'string' ? 'Parola yanlış.' : 'Hesabı silmek için parolanı yaz.', { field: 'password' });
}

// ------------------------------------------------------------------ jetonsuz işlemler (yönlendirici)

/** Jetonsuz işlemlerin dış dünyası: dizinler, hesaba RPC, gönderim. */
export interface AuthPublicEnv {
  /** Boş yeni hesap (kayıt). */
  create(): Promise<{ id: string; token: string }>;
  pepper: string;
  iterations?: number;
  users: {
    lookup(user: string): Promise<string | null>;
    /** Olmayan ada yanlış deneme (bellekte): kilitli gibi davranılacaksa kalan süre, değilse 0. */
    miss(user: string): Promise<number>;
  };
  mails: {
    list(key: string): Promise<string[]>;
    /** Bu adrese hatırlatma sayacı (bellekte): sınır aşıldıysa false. */
    hit(key: string): Promise<boolean>;
  };
  account(id: string): {
    /** Yeni açılmış hesapta korumayı başlatır (kod gönderir). */
    protect(token: string, body: unknown): Promise<ApiResult>;
    /** Kayıt başlatılamadı: az önce açılmış boş hesap silinir. */
    discard(): Promise<void>;
    login(user: string, body: unknown): Promise<ApiResult>;
    forgot(user: string): Promise<void>;
    reset(user: string, body: unknown): Promise<ApiResult>;
    userFor(email: string): Promise<string | null>;
  };
  send(m: Mail): Promise<void>;
  /** Kimlik sağlayıcı (açık değilse yok). */
  ext?: ExtIndex & {
    /** Açık sağlayıcılar ve web istemci kimlikleri. */
    clientIds: Partial<Record<AuthProvider, string>>;
    nonce(): Promise<string>;
    validMs: number;
    identify(body: unknown): Promise<ExternalId | ApiResult>;
    login(id: string, who: ExternalId, body: unknown): Promise<ApiResult | null>;
    attach(id: string, who: ExternalId): Promise<void>;
    moveInfo(id: string, secret: string): Promise<ApiResult>;
    moveEnd(id: string, secret: string, who: ExternalId, body: unknown): Promise<ApiResult>;
  };
}

/** Dış kimlikle giriş; bağlı hesap yoksa yalnız istenirse yeni hesap açılır. */
async function extSignIn(b: Record<string, unknown>, env: AuthPublicEnv): Promise<ApiResult> {
  const x = env.ext!;
  const who = await x.identify(b);
  if ('status' in who) return who;
  const used = usedProof(who.p);
  let fresh = false;
  const id = await x.lookup(who.key);
  if (id) {
    if (!(await x.use(who.key, who.nonce, who.until))) return used;
    fresh = true;
    const r = await x.login(id, who, b);
    if (r) return r;
    await x.release(who.key, id); // hesap silinmiş ya da bağlantı kaldırılmış: eski satır
  }
  if (b.create !== true) {
    // aynı adresle açılmış hesap varsa söylenir: adresin sahibi olduğu kanıtlandı
    const mail = !!who.email && (await env.mails.list(await mailKey(env.pepper, who.email))).length > 0;
    return err(404, `Bu ${PROVIDER_NAME[who.p]} hesabına bağlı bir oyun hesabı yok.`, { reason: 'yok', ...(mail ? { mail: true } : {}) });
  }
  if (!fresh && !(await x.use(who.key, who.nonce, who.until))) return used;
  const made = await env.create();
  await x.attach(made.id, who);
  if (await x.claim(who.key, made.id)) return { status: 201, body: { ...made, created: true } };
  // aynı anda başka bir istek açmış: onun hesabına girilir
  await env.account(made.id).discard().catch(() => {});
  const winner = await x.lookup(who.key);
  return (winner && (await x.login(winner, who, b))) || used;
}

export async function authPublic(op: AuthPublicOp, body: unknown, env: AuthPublicEnv): Promise<ApiResult> {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  if (op === 'moveinfo' || op === 'moveend') {
    if (!env.ext) return err(404, 'Bulunamadı.');
    const c = parseToken(`Bearer ${typeof b.code === 'string' ? b.code : ''}`);
    if (!c) return MOVE_GONE;
    if (op === 'moveinfo') return env.ext.moveInfo(c.id, c.secret);
    const who = await env.ext.identify(b);
    return 'status' in who ? who : env.ext.moveEnd(c.id, c.secret, who, { label: b.label });
  }
  if (op === 'nonce' || op === 'external') {
    if (!env.ext) return err(404, 'Bulunamadı.');
    if (op === 'external') return extSignIn(b, env);
    const clientId = b.provider === 'google' || b.provider === 'apple' ? env.ext.clientIds[b.provider] : undefined;
    if (!clientId) return err(400, 'Bu giriş yolu desteklenmiyor.');
    return ok({ nonce: await env.ext.nonce(), clientId, validMs: env.ext.validMs });
  }
  if (op === 'register') {
    // kayıt = hesap aç + koru, tek adım. Cihazda misafir hesabı varsa istemci bunun yerine `protect` kullanır.
    const user = cleanUser(b.username);
    const email = cleanEmail(b.email);
    const bad = checkUserText(user) ?? checkEmailText(email) ?? checkPasswordText(b.password, user);
    if (bad) return err(400, bad);
    if (await env.users.lookup(user)) return err(409, 'Bu giriş adı alınmış', { field: 'username' });
    const { id, token } = await env.create();
    const r = await env.account(id).protect(token, { username: user, email, password: b.password });
    if (r.status !== 200) {
      await env.account(id).discard().catch(() => {});
      return r;
    }
    return { status: 201, body: { ...(r.body as object), id, token } };
  }
  if (op === 'login') {
    const user = cleanUser(b.username);
    const id = user && user.length <= AUTH_LIMITS.userMax ? await env.users.lookup(user) : null;
    if (!id) {
      await dummyPasswordWork(typeof b.password === 'string' ? b.password : '', env.pepper, env.iterations);
      const left = await env.users.miss(user);
      return left ? err(429, LOCK_TEXT(left), { wait: left }) : err(401, WRONG_LOGIN);
    }
    return env.account(id).login(user, b);
  }
  if (op === 'forgot') {
    const user = cleanUser(b.username);
    const id = user.length <= AUTH_LIMITS.userMax ? await env.users.lookup(user) : null;
    if (id) await env.account(id).forgot(user).catch(() => {});
    return ok({ ok: true });
  }
  if (op === 'reset') {
    const user = cleanUser(b.username);
    const bad = checkPasswordText(b.password, user);
    if (bad) return err(400, bad, { field: 'password' });
    const id = user.length <= AUTH_LIMITS.userMax ? await env.users.lookup(user) : null;
    if (!id) return err(400, 'Kod yanlış ya da süresi dolmuş.');
    return env.account(id).reset(user, b);
  }
  // remind
  const email = cleanEmail(b.email);
  if (checkEmailText(email)) return err(400, 'Geçerli bir e-posta yaz');
  const key = await mailKey(env.pepper, email);
  if (!(await env.mails.hit(key))) return ok({ ok: true });
  const ids = await env.mails.list(key);
  const found = await Promise.all(ids.map((id) => env.account(id).userFor(email).catch(() => null)));
  const users = found.filter((u): u is string => !!u);
  // parolayla girilmeyen hesap: giriş adı yerine nasıl girildiği yazılır (parolalı hesapta bu çağrı etkisizdir)
  for (const [i, u] of found.entries()) if (!u) await env.account(ids[i]).forgot(email).catch(() => {});
  if (users.length) await env.send(remindMail(email, users)).catch(() => {});
  return ok({ ok: true });
}

// ------------------------------------------------------------------ bellekte dizinler (yerel sunucu ve testler)

export function memoryAuthIndex(now: () => number = Date.now) {
  const users = new Map<string, string>();
  const mails = new Map<string, string[]>();
  const misses = new Map<string, { n: number; since: number }>();
  const reminds = new Map<string, { n: number; since: number }>();
  const codes = new RateWindow(AUTH_LIMITS.mailCodesPerHour);
  const outbox: Mail[] = [];
  const exts = new Map<string, string>();
  const used = new Map<string, number>();
  const odul = new Map<string, { h: string; until: number }>();
  return {
    users: {
      map: users,
      claim: async (u: string, id: string) => {
        const cur = users.get(u);
        if (cur && cur !== id) return false;
        users.set(u, id);
        return true;
      },
      lookup: async (u: string) => users.get(u) ?? null,
      release: async (u: string, id: string) => void (users.get(u) === id && users.delete(u)),
      /** Olmayan ada yanlış deneme: 15 dk'da 5'ten sonra kilitli gibi. */
      miss: async (u: string) => {
        const t = now();
        let m = misses.get(u);
        if (!m || t - m.since >= AUTH_LIMITS.lockSteps[0]) m = { n: 0, since: t };
        m.n++;
        misses.set(u, m);
        return m.n >= AUTH_LIMITS.lockAfter ? m.since + AUTH_LIMITS.lockSteps[0] - t : 0;
      },
    },
    mails: {
      map: mails,
      add: async (k: string, id: string, max: number) => {
        const cur = mails.get(k) ?? [];
        if (cur.includes(id)) return true;
        if (cur.length >= max) return false;
        mails.set(k, [...cur, id]);
        return true;
      },
      list: async (k: string) => mails.get(k) ?? [],
      remove: async (k: string, id: string) => {
        const rest = (mails.get(k) ?? []).filter((x) => x !== id);
        if (rest.length) mails.set(k, rest);
        else mails.delete(k);
      },
      codeHit: async (k: string) => codes.hit(k, now()),
      hit: async (k: string) => {
        const t = now();
        let m = reminds.get(k);
        if (!m || t - m.since >= HOUR) m = { n: 0, since: t };
        m.n++;
        reminds.set(k, m);
        return m.n <= AUTH_LIMITS.remindsPerHour;
      },
    },
    exts: {
      map: exts,
      claim: async (k: string, id: string) => {
        const cur = exts.get(k);
        if (cur && cur !== id) return false;
        exts.set(k, id);
        return true;
      },
      lookup: async (k: string) => exts.get(k) ?? null,
      release: async (k: string, id: string) => {
        if (exts.get(k) !== id) return;
        exts.delete(k);
        const o = odul.get(k);
        if (o) odul.set(k, { h: '', until: o.until }); // izde hesap kimliği kalmaz
      },
      odul: async (k: string, id: string, until: number) => {
        const o = odul.get(k);
        if (o && o.until > now() && o.h !== id) return false;
        odul.set(k, { h: id, until });
        return true;
      },
      use: async (k: string, nonce: string, until: number) => {
        for (const [n, t] of used) if (t <= now()) used.delete(n);
        if (used.has(`${k}:${nonce}`)) return false;
        used.set(`${k}:${nonce}`, until);
        return true;
      },
    },
    outbox,
    send: async (m: Mail) => {
      outbox.push(m);
      if (outbox.length > 50) outbox.shift();
    },
  };
}
