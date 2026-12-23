import { CAP_HAZIR, isHazirMesaj } from '@kut/core';
import type { HazirNotice, HazirView } from '@kut/core';
import { accountApi } from '../account';
import { sunucuYetenek } from './yetenek';

/**
 * Arkadaşlar arası hazır mesajlar, istemci tarafı (sunucu: core/hazirmesaj.ts). Liste çevrimiçi bağlantı
 * kurulunca okunur (friends.ts), sonra yeni mesajlar o bağlantıdan düşer. Sunucuda kapalıysa hiçbir şey çizilmez.
 */
const OFF = 'Sunucuya ulaşılamadı — internetini kontrol et.';
let view: HazirView | null = null;
/** Son okumadan beri değişti: geç gelen eski yanıt yeni satırı silmesin. */
let changes = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const l of [...listeners]) l();
}

/** Değişiklikleri dinle (sahne kapanınca çıkar). */
export function onHazir(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** null: sunucuda kapalı ya da henüz okunmadı (düğme çizilmez). */
export function hazirMesajlar(): HazirView | null {
  return view;
}

/** Bir arkadaşla konuşma, eskiden yeniye (bu sürümün tanımadığı mesaj atlanır). */
export function konusma(ref: string): HazirView['list'] {
  return view?.list.filter((x) => x.ref === ref && isHazirMesaj(x.m)) ?? [];
}

/** Okunmamış: bir arkadaştan ya da toplam (masada yalnız bu sayı gösterilir). */
export function hazirYeni(ref?: string): number {
  if (!view) return 0;
  return ref ? (view.yeni[ref] ?? 0) : Object.values(view.yeni).reduce((a, n) => a + n, 0);
}

export async function hazirYenile(): Promise<void> {
  if (!(await sunucuYetenek())?.includes(CAP_HAZIR)) return;
  const at = changes;
  const r = await accountApi('GET', '/v1/mesaj');
  if (r?.status !== 200 || !Array.isArray(r.body.list)) return;
  if (at !== changes) return hazirYenile();
  view = r.body as unknown as HazirView;
  emit();
}

/** Çevrimiçi bağlantıdan yeni mesaj. */
export function hazirGeldi(n: HazirNotice): void {
  changes++;
  if (!view) return void hazirYenile();
  if (view.list.some((x) => !x.ben && x.ref === n.ref && x.at === n.at && x.m === n.m)) return;
  view = { ...view, list: [...view.list, { ref: n.ref, m: n.m, at: n.at }], yeni: { ...view.yeni, [n.ref]: hazirYeni(n.ref) + 1 } };
  emit();
}

/** Gönderir. `key`: dokunuş başına bir kez üretilir; aynı anahtarla yeniden deneme ikinci mesaj göndermez. */
export async function hazirGonder(ref: string, m: string, key: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const r = await accountApi('POST', '/v1/mesaj', { ref, m, key });
  if (!r) return { ok: false, message: OFF };
  if (r.status !== 200) return { ok: false, message: String(r.body.error ?? 'Gönderilemedi.') };
  const at = Number(r.body.at);
  if (view && !view.list.some((x) => x.ben && x.ref === ref && x.at === at)) {
    changes++;
    view = { ...view, list: [...view.list, { ref, m, at, ben: true }] };
    emit();
  }
  return { ok: true };
}

/** Konuşma ekranda: o arkadaştan gelenler okundu. */
export async function hazirOkundu(ref: string): Promise<void> {
  if (!view || !hazirYeni(ref)) return;
  const at = Math.max(...view.list.filter((x) => x.ref === ref && !x.ben).map((x) => x.at));
  const { [ref]: _, ...yeni } = view.yeni;
  changes++;
  view = { ...view, yeni };
  emit();
  await accountApi('POST', '/v1/mesaj/okundu', { ref, at });
}

/** "Mesaj alma" ayarı. */
export async function hazirAyar(kapali: boolean): Promise<{ ok: true } | { ok: false; message: string }> {
  const r = await accountApi('POST', '/v1/mesaj/ayar', { kapali });
  if (r?.status !== 200) return { ok: false, message: r ? String(r.body.error ?? 'Kaydedilemedi.') : OFF };
  changes++;
  if (view) view = { ...view, kapali };
  emit();
  return { ok: true };
}
