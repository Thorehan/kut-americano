import { type AccountRecord, type AccountStore, type ApiResult, authFail, isRegistered, newAccountCredentials, parseToken, sameHash, sha256Hex } from './account';
import { AUTH_LIMITS, tasimaOzeti } from './auth';

/**
 * Misafir hesabının oyunun bir adresinden öbürüne taşınması (tarayıcı deposu adrese bağlıdır). Dış kimlik istemez.
 * Ayar (ADRES_TASIMA) yokken uçlar 404'tür, hesapta ve yanıtlarda alan yoktur.
 *
 *   POST /v1/tasi/bas   {}               → { code, validMs }             (jetonlu; hesabın durduğu sayfa ister, yenisi eskisini geçersiz kılar)
 *                       409 { reason: 'kayitli' }: hesap Google'a ya da parolaya bağlı, öbür adreste giriş yapılır
 *                       401 { reason: 'tasindi' }: hesap buradan daha önce taşınmış
 *   POST /v1/tasi/bilgi { code }          → { name, level, kp, badges }   (jetonsuz; onay ekranı)
 *   POST /v1/tasi/bitir { code, anahtar } → { id }                        (jetonsuz; jeton artık `id.anahtar`)
 *                       410 { reason: 'bitti' }: kodun süresi doldu ya da kullanıldı
 *
 * Yarıda kalan taşıma hesabı ortada bırakmaz: yeni anahtarı taşınılan sayfa üretir ve göndermeden önce saklar, aynı
 * istek yinelenince yanıt aynıdır. Eski anahtar, yenisiyle profil ilk kez okununca (ya da yazılınca) kapanır
 * (account.ts → tasiKapat); o ana kadar eski sayfada oyun sürer. Ayar sonradan kapatılsa da başlamış taşımalar tamamlanır.
 */
export type TasiOp = 'bas' | 'bilgi' | 'bitir';

export const adresTasimaAcik = (env: { ADRES_TASIMA?: string }): boolean => env.ADRES_TASIMA === '1';

export function tasiOpOf(method: string, path: string): TasiOp | null {
  const m = method === 'POST' ? /^\/v1\/tasi\/(bas|bilgi|bitir)$/.exec(path) : null;
  return m ? (m[1] as TasiOp) : null;
}

const BITTI: ApiResult = { status: 410, body: { error: 'Bu bağlantının süresi doldu ya da kullanıldı, eski adresten yeniden dene.', reason: 'bitti' } };

/** Jetonsuz isteğin kodu: hangi hesap, hangi sır. Okunamazsa yanıt 410'dur. */
export function tasiKodu(body: unknown): { id: string; secret: string } | null {
  const code = (body as { code?: unknown } | null)?.code;
  return parseToken(`Bearer ${typeof code === 'string' ? code : ''}`);
}

export async function tasiBas(store: AccountStore, selfId: string, secret: string, matches: (rec: AccountRecord, secret: string) => Promise<boolean>, now = Date.now()): Promise<ApiResult> {
  const first = await store.load();
  if (!first || !(await matches(first, secret))) return authFail(first, await sha256Hex(secret));
  const kod = newAccountCredentials().secret;
  const k = await sha256Hex(kod);
  // özet hesaplanırken araya giren yazma ezilmesin
  const rec = await store.load();
  if (!rec) return authFail(rec);
  if (isRegistered(rec)) return { status: 409, body: { error: 'Hesabın zaten bağlı, yeni adreste aynı girişi kullan.', reason: 'kayitli' } };
  await store.save({ ...rec, tasi: { k, until: now + AUTH_LIMITS.moveMs } });
  return { status: 200, body: { code: `${selfId}.${kod}`, validMs: AUTH_LIMITS.moveMs } };
}

/** Onay ekranı: hangi hesap. Kod harcanmaz. */
export async function tasiBilgi(store: AccountStore, kod: string, now = Date.now()): Promise<ApiResult> {
  const k = await sha256Hex(kod);
  const rec = await store.load();
  if (!rec?.tasi || isRegistered(rec) || now > rec.tasi.until || !sameHash(rec.tasi.k, k)) return BITTI;
  return { status: 200, body: tasimaOzeti(rec) };
}

export async function tasiBitir(store: AccountStore, selfId: string, kod: string, anahtar: unknown, now = Date.now()): Promise<ApiResult> {
  if (typeof anahtar !== 'string' || !/^[A-Za-z0-9]{40}$/.test(anahtar)) return { status: 400, body: { error: 'Geçersiz istek.' } };
  const [k, h] = [await sha256Hex(kod), await sha256Hex(anahtar)];
  const rec = await store.load();
  if (!rec?.tasi || !sameHash(rec.tasi.k, k)) return BITTI;
  const tamam: ApiResult = { status: 200, body: { id: selfId } };
  // kod ilk anahtara bağlanır: yanıtı kaybolan istek yinelenebilir, başka anahtarla kullanılamaz
  if (rec.tasi.h) return sameHash(rec.tasi.h, h) && (rec.tasi.bitti || !isRegistered(rec)) ? tamam : BITTI;
  if (now > rec.tasi.until || isRegistered(rec)) return BITTI;
  await store.save({ ...rec, tasi: { ...rec.tasi, h } });
  return tamam;
}
