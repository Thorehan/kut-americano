import { CAP_GIFT, CAP_GIFT_PREF, GIFTS_DONE_KEEP, VERSION_PATH } from '@kut/core';
import { accountApi, syncState, refreshAccount } from '../account';
import { flushProfile } from '../posta';
import { profile, saveProfile } from '../profile';
import { bindJoinCaps, connection } from './connection';

/**
 * Masada hediye, istemci tarafı. KP kararı sunucuda: gönderen `giftPaid` gelince öder. Dinleyici uygulama
 * genelindedir (masadan çıkılsa da ödeme işlensin). Kopan bağlantıda kalan borcu profil okuması kapatır (account.ts).
 */
let started = false;
let known = false;
/** Bu masada sunucuya son bildirilen tercih. */
let bildirilen: boolean | null = null;

export function initGifts() {
  if (started) return;
  started = true;
  // tercih giriş iletisiyle gider: koltuk, tercihi bilinmeden hediye almaz
  bindJoinCaps(() => [giftsOn() ? CAP_GIFT_PREF.acik : CAP_GIFT_PREF.kapali]);
  connection.on((m) => {
    if (m.t === 'giftPaid') payGift(m.kp, m.key);
    // giriş iletisindeki tercihi bilmeyen sunucu için ayrıca, sürüm sorgusu beklenmeden bildirilir (tanımayan sunucu iletiyi geçer);
    // sorgu yanıtlanmadan masada değişen tercih de sıradaki durumla gider
    else if (m.t === 'joined' || (m.t === 'state' && bildirilen !== giftsOn())) sendGiftPref();
  });
}

/** Hediyenin KP'sini düşer; aynı anahtar ikinci kez düşülmez. */
export function payGift(kp: number, key: string): boolean {
  const p = profile();
  if (p.giftsDone?.includes(key)) return false;
  p.kp = Math.max(0, p.kp - Math.max(0, Math.floor(kp)));
  p.giftsDone = [...(p.giftsDone ?? []), key].slice(-GIFTS_DONE_KEEP);
  saveProfile();
  return true;
}

/**
 * Profil okumasındaki açık borçlar (`giftDebits`): `giftPaid` ulaşmadıysa KP burada düşer. Profil yazılınca
 * sunucu borcu kapatır. Profil yalnız son 50 anahtarı tutar: hâlâ açık borcun anahtarı düşerse borç ikinci kez
 * ödenirdi; bu yüzden açık olanlar sona alınır, sığmayan borç sonraki okumaya kalır.
 */
export function payGiftDebits(raw: unknown): void {
  if (!Array.isArray(raw)) return;
  const open = new Map<string, number>();
  for (const d of raw as { key?: unknown; kp?: unknown }[]) {
    if (d && typeof d.key === 'string' && typeof d.kp === 'number' && Number.isFinite(d.kp)) open.set(d.key, Math.max(0, Math.floor(d.kp)));
  }
  const p = profile();
  const done = p.giftsDone ?? [];
  const held = done.filter((k) => open.has(k));
  const fresh = [...open.keys()].filter((k) => !done.includes(k)).slice(0, Math.max(0, GIFTS_DONE_KEEP - held.length));
  if (!fresh.length) return;
  p.kp = Math.max(0, p.kp - fresh.reduce((n, k) => n + open.get(k)!, 0));
  p.giftsDone = [...done.filter((k) => !open.has(k)), ...held, ...fresh].slice(-GIFTS_DONE_KEEP);
  saveProfile();
}

/** Sunucu hediyeleri biliyor mu (bir kez öğrenilir; bilmiyorsa ya da ulaşılamadıysa sonraki masada yine sorulur). */
export async function giftsSupported(): Promise<boolean> {
  if (known) return true;
  const r = await accountApi('GET', VERSION_PATH);
  known = r?.status === 200 && Array.isArray(r.body.protokol) && r.body.protokol.includes(CAP_GIFT);
  return known;
}

/** Hediye alıyor mu (Ayarlar; seçilmediyse açık). */
export function giftsOn(): boolean {
  return !profile().giftsOff;
}

export function sendGiftPref() {
  bildirilen = giftsOn();
  connection.send({ t: 'giftPref', off: !bildirilen });
}

/** Hediyeyi gönderir. Yedeklenmemiş KP sunucuda görünmez: önce profil yazılır. */
export async function sendGift(to: number, id: string) {
  if (syncState() !== 'synced') await flushProfile();
  connection.send({ t: 'gift', to, id });
}

/**
 * Gönderimin yanıtı gelmedi: hediye gitmiş olabilir. Profil hemen okunur; açık borç varsa KP burada düşer
 * (payGiftDebits). true: ödendiği anlaşıldı.
 */
export async function settleGift(): Promise<boolean> {
  const last = () => (profile().giftsDone ?? []).slice(-1)[0];
  const before = last();
  await refreshAccount();
  return last() !== before;
}
