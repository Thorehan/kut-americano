import { CAP_BILDIR, CAP_DESTEK, VERSION_PATH } from '@kut/core';
import type { BildirNeden, DestekTur, IsDurum, IsView, KutuListe } from '@kut/core';
import { accountApi } from '../account';
import { isNative } from '../native';
import { APP_ID } from '../update';
import { connection } from './connection';

/**
 * Yapımcıya mesaj, oyuncu bildirme ve yapımcının gelen kutusu, istemci tarafı (sunucu: core/destek.ts).
 * İki özellik sunucuda ayrı ayrı açılır; kapalıysa düğmeleri çizilmez.
 */
const OFF = 'Sunucuya ulaşılamadı — internetini kontrol et.';
const REPORT_WAIT_MS = 8000;

export type DestekSonuc = { ok: true; message?: string } | { ok: false; message: string };

let caps: { destek: boolean; bildir: boolean } | null = null;

/** Hangileri açık (öğrenilince oturum boyu saklanır; ulaşılamazsa ikisi de kapalı sayılır, sonra yine sorulur). */
export async function destekAcik(): Promise<{ destek: boolean; bildir: boolean }> {
  if (caps) return caps;
  const r = await accountApi('GET', VERSION_PATH);
  const p = r?.status === 200 && Array.isArray(r.body.protokol) ? (r.body.protokol as unknown[]) : null;
  if (!p) return { destek: false, bildir: false };
  return (caps = { destek: p.includes(CAP_DESTEK), bildir: p.includes(CAP_BILDIR) });
}

/** Form açılınca bir kez üretilir: aynı anahtarla yeniden gönderim ikinci mesaj açmaz. */
export function yeniAnahtar(): string {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

async function post(path: string, body: unknown): Promise<{ ok: true; body: Record<string, unknown> } | { ok: false; message: string; status: number }> {
  const r = await accountApi('POST', path, body);
  if (!r) return { ok: false, status: 0, message: OFF };
  if (r.status === 200 || r.status === 201) return { ok: true, body: r.body };
  return { ok: false, status: r.status, message: String(r.body.error ?? 'İşlem yapılamadı.') };
}

/** Yapımcıya mesaj. Sürüm ve cihaz türü kendiliğinden eklenir (formda oyuncuya söylenir). */
export async function mesajGonder(tur: DestekTur, text: string, key: string): Promise<DestekSonuc> {
  const cihaz = isNative || matchMedia('(pointer: coarse)').matches ? 'telefon' : 'bilgisayar';
  const r = await post('/v1/destek', { tur, text, key, surum: APP_ID, cihaz });
  return r.ok ? { ok: true } : { ok: false, message: r.message };
}

/** Arkadaş ya da istek listesinden bildirme. */
export async function bildirRef(ref: string, neden: BildirNeden): Promise<DestekSonuc> {
  const r = await post('/v1/bildir', { ref, neden });
  return r.ok ? { ok: true, message: String(r.body.message ?? '') } : { ok: false, message: r.message };
}

/** Masadan bildirme. `to`: kendi görünümünde koltuk (1..3). */
export function bildirKoltuk(to: number, neden: BildirNeden): Promise<DestekSonuc> {
  return new Promise((resolve) => {
    const end = (r: DestekSonuc) => {
      clearTimeout(timer);
      off();
      resolve(r);
    };
    const timer = setTimeout(() => end({ ok: false, message: OFF }), REPORT_WAIT_MS);
    const off = connection.on((m) => {
      if (m.t === 'reported' && m.to === to) end({ ok: m.ok, message: m.message ?? '' });
    });
    connection.send({ t: 'report', to, neden });
  });
}

// ------------------------------------------------------------------ yapımcı

/** Bir sayfa. 'denied': yapımcı değil · 'kapali': sunucuda kapalı · null: ulaşılamadı. */
export async function kutuOku(f: { tur?: IsView['k']; durum?: IsDurum; sonra?: string } = {}): Promise<KutuListe | 'denied' | 'kapali' | null> {
  const q = new URLSearchParams(Object.entries(f).filter((x): x is [string, string] => !!x[1])).toString();
  const r = await accountApi('GET', `/v1/owner/kutu${q ? `?${q}` : ''}`);
  if (r?.status === 403) return 'denied';
  if (r?.status === 404) return 'kapali';
  return r?.status === 200 && Array.isArray(r.body.list) ? (r.body as unknown as KutuListe) : null;
}

/** `gone`: iş artık yok (hesap silindi); satır listeden çıkarılır. */
export type KutuSonuc = { ok: true; is: IsView } | { ok: false; message: string; gone: boolean };

async function isle(ne: 'durum' | 'yanit' | 'ad', body: unknown): Promise<KutuSonuc> {
  const r = await post(`/v1/owner/kutu/${ne}`, body);
  return r.ok ? { ok: true, is: r.body.is as IsView } : { ok: false, message: r.message, gone: r.status === 404 };
}

export const kutuDurum = (ref: string, durum: IsDurum) => isle('durum', { ref, durum });
/** Mesajda yanıt, bildirimde uyarı: oyuncunun Posta kutusuna düşer. */
export const kutuYanit = (ref: string, text: string, key: string) => isle('yanit', { ref, text, key });
/** Bildirilen adı geri al: oyuncuya boş bir ad verilir, bir kez ücretsiz yeni ad seçer. */
export const kutuAdAl = (ref: string) => isle('ad', { ref });
