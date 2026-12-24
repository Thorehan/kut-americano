import type { AccountRecord, AccountStore, ApiResult } from './account';

/**
 * Gizlilik bilgilendirmesinin görüldüğü kaydı. Bir ONAY DEĞİLDİR: oyuncunun hangi metni ne zaman gördüğünü tutar,
 * başka hiçbir şey yazılmaz ve hiçbir özellik buna bağlanmaz. Hesapla birlikte silinir.
 * Ayar (GIZLILIK_KAYIT) yokken uç 404'tür, profil yanıtında alan yoktur.
 *
 *   POST /v1/gizlilik { v, once? } → { gizlilik: { v } }
 *   GET / PUT /v1/profile          → … gizlilik: { v }  (v: hesapta görülen en yeni sürüm, yoksa 0)
 *
 * v: metnin sürümü (istemciyle gelen metnin numarası). once: kaç ms önce görüldü (internetsiz basılmış olabilir).
 */
export const GIZLILIK_PATH = '/v1/gizlilik';

export interface GizlilikKaydi {
  /** Görülen metnin sürümü. */
  v: number;
  /** Görülme anı. */
  at: number;
}

const V_MAX = 9999;
const YIL = 365 * 24 * 60 * 60_000;

export const gizlilikAcik = (env: { GIZLILIK_KAYIT?: string }): boolean => env.GIZLILIK_KAYIT === '1';

export const gizlilikView = (rec: Pick<AccountRecord, 'gizlilik'> | null): { gizlilik: { v: number } } => ({ gizlilik: { v: rec?.gizlilik?.v ?? 0 } });

/** Görüldü kaydını yazar. Aynı ya da daha eski sürüm ilk kaydı değiştirmez (yinelenen istek zararsız). */
export async function gizlilikRequest(store: AccountStore, secret: string, body: unknown, matches: (rec: AccountRecord, secret: string) => Promise<boolean>, now = Date.now()): Promise<ApiResult> {
  const auth = await store.load();
  if (!auth || !(await matches(auth, secret))) return { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } };
  const { v, once } = (body && typeof body === 'object' ? body : {}) as { v?: unknown; once?: unknown };
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > V_MAX) return { status: 400, body: { error: 'Geçersiz istek.' } };
  // anahtar doğrulanırken araya giren yazma (ilerleme) ezilmesin
  const rec = await store.load();
  if (!rec) return { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } };
  if (v <= (rec.gizlilik?.v ?? 0)) return { status: 200, body: gizlilikView(rec) };
  const gecen = typeof once === 'number' && once > 0 ? Math.min(once, YIL) : 0;
  const next: AccountRecord = { ...rec, gizlilik: { v, at: Math.round(now - gecen) } };
  await store.save(next);
  return { status: 200, body: gizlilikView(next) };
}
