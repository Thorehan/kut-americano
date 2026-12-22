import { PASS } from '@kut/core';
import { accountCounts, onAccountCounts } from './account';
import { onFriends, socialView } from './net/friends';
import { onPass, passState } from './pass';
import { SERVER_TIERS, TIERED_BADGES, award, bindServerCounts, profile, tierId, tierValue } from './profile';

/**
 * Sunucudan gelen bilgilerle açılan rozetler (badgeSet 3): İlk Arkadaş (arkadaş listesi), Can Dost / Davetçi /
 * Cömert (hesabın sunucu sayaçları) ve Ay Yolcusu
 * (bu ayki Küt Pass kademesi 30'a ulaştı; ay değişince kademe sıfırlanır, rozet kalır). Liste ya da pass
 * görünümü her güncellendiğinde bakılır; rozet bir kez verilir, ödülü Rozetler'den alınır.
 */
export function checkServerBadges() {
  if ((socialView()?.friends.length ?? 0) > 0) award('firstFriend');
  const v = passState();
  if (v && v.tier >= PASS.tiers) award('passMonth');
  // Can Dost / Davetçi / Cömert: sunucu sayısı eşiği geçince kademe bir kez verilir (sayı sonra 0 görünse de kalır)
  const p = profile();
  for (const def of TIERED_BADGES.filter((d) => SERVER_TIERS.includes(d.id))) {
    const n = tierValue(def, p);
    def.counts.forEach((c, i) => n >= c && award(tierId(def, i + 1)));
  }
}

export function initBadgeSources() {
  bindServerCounts((k) => accountCounts()[k]);
  onAccountCounts(checkServerBadges);
  onFriends(checkServerBadges);
  onPass(checkServerBadges);
  checkServerBadges();
}
