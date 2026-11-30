import Phaser from 'phaser';
import { UI } from '../layout';
import { nameChangeCost, profile, saveProfile } from '../profile';
import { showBubble } from '../view/SeatView';
import { promptText } from './htmlPrompt';
import { playRewardedVideo } from './videoAd';

/**
 * İsim değiştirme (İstişare §15 C8): ilk belirleme ücretsiz; sonraki değişiklikler 1, 2,
 * en fazla 3 kısa video ister. Profil ve online lobi aynı akışı kullanır.
 * İsim değiştiyse true döner.
 */
export async function renamePlayer(scene: Phaser.Scene, bubbleAt: { x: number; y: number }): Promise<boolean> {
  const p = profile();
  const cost = nameChangeCost();
  const v = await promptText({
    title: 'Oyuncu adın',
    value: p.name,
    maxLength: 16,
    okLabel: cost ? `${cost} video izle` : 'Kaydet',
    note: cost ? `İsim değiştirmek ${cost} kısa video ister (en fazla 3).` : p.tester ? 'Test oyuncusu: isim değiştirme ücretsiz.' : 'İlk isim belirleme ücretsiz.',
  });
  const name = v?.slice(0, 16);
  if (!name || name === p.name) return false;
  for (let i = 0; i < cost; i++) {
    const ok = await playRewardedVideo(scene, `İsim değişikliği · ${i + 1}/${cost}`, false);
    if (!ok) {
      showBubble(scene, bubbleAt.x, bubbleAt.y, 'Video yarıda kaldı — isim değişmedi', UI.red, false);
      return false;
    }
  }
  if (p.nameSet) p.nameChanges++;
  p.nameSet = true;
  p.name = name;
  saveProfile();
  return true;
}
