import { PASS } from '@kut/core';
import { onFriends, socialView } from './net/friends';
import { onPass, passState } from './pass';
import { award } from './profile';

/**
 * Sunucudan gelen bilgilerle açılan rozetler (badgeSet 3): İlk Arkadaş (arkadaş listesi) ve Ay Yolcusu
 * (bu ayki Küt Pass kademesi 30'a ulaştı; ay değişince kademe sıfırlanır, rozet kalır). Liste ya da pass
 * görünümü her güncellendiğinde bakılır; rozet bir kez verilir, ödülü Rozetler'den alınır.
 */
export function checkServerBadges() {
  if ((socialView()?.friends.length ?? 0) > 0) award('firstFriend');
  const v = passState();
  if (v && v.tier >= PASS.tiers) award('passMonth');
}

export function initBadgeSources() {
  onFriends(checkServerBadges);
  onPass(checkServerBadges);
  checkServerBadges();
}
