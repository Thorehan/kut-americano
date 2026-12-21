import { CAP_GIFT, GIFTS_DONE_KEEP, VERSION_PATH } from '@kut/core';
import { accountApi, syncState } from '../account';
import { flushProfile } from '../posta';
import { profile, saveProfile } from '../profile';
import { connection } from './connection';

/**
 * Masada hediye, istemci tarafı. KP kararı sunucuda: gönderen `giftPaid` gelince öder. Dinleyici uygulama
 * genelindedir (masadan çıkılsa da ödeme işlensin). Kopan bağlantıda kalan borcu profil okuması kapatır (account.ts).
 */
let started = false;
let known = false;

export function initGifts() {
  if (started) return;
  started = true;
  connection.on((m) => {
    if (m.t === 'giftPaid') payGift(m.kp, m.key);
    // yeniden bağlanan koltuğun ayarı sunucuda sıfırlanır
    else if (m.t === 'joined' && known) sendGiftPref();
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
  connection.send({ t: 'giftPref', off: !giftsOn() });
}

/** Hediyeyi gönderir. Yedeklenmemiş KP sunucuda görünmez: önce profil yazılır. */
export async function sendGift(to: number, id: string) {
  if (syncState() !== 'synced') await flushProfile();
  connection.send({ t: 'gift', to, id });
}
