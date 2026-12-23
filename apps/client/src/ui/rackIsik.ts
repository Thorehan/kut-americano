import Phaser from 'phaser';
import { isikliIstaka } from '../istakaCizim';
import { motionReduced } from './tokens';

const EN = 170;
const BOY = 198;
const GECIS = 1500; // bir geçiş (ms)
const ARA = 8500; // iki geçiş arası (ms)

/**
 * Işık şeridi: en pahalı dört ıstakanın üstünden ara sıra yatık, yumuşak bir ışık geçer; öbür ıstakalarda null.
 * Tek küçük görüntü, maskesiz: şerit tahtanın boyundadır, uçlarda sönerek girer ve çıkar. "Animasyon: az" seçiliyken
 * geçmez (oyun sırasında değiştirilse de). (x, y) tahtanın sol üstü, dünya biriminde w×h.
 */
export function rackIsik(scene: Phaser.Scene, id: string | undefined, x: number, y: number, w: number, h: number): Phaser.GameObjects.Image | null {
  if (!isikliIstaka(id)) return null;
  if (!scene.textures.exists('rack-isik')) {
    const tx = scene.textures.createCanvas('rack-isik', EN, BOY)!;
    const ctx = tx.getContext();
    const g = ctx.createLinearGradient(20, 78, 150, 120);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(24, BOY);
    ctx.lineTo(84, 0);
    ctx.lineTo(146, 0);
    ctx.lineTo(86, BOY);
    ctx.closePath();
    ctx.fill();
    tx.refresh();
  }
  const k = (h - 4) / BOY;
  const img = scene.add.image(x, y + 2, 'rack-isik').setOrigin(0).setScale(k).setBlendMode(Phaser.BlendModes.SCREEN).setVisible(false);
  const yol = w - EN * k;
  const tw = scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: GECIS,
    ease: 'Sine.easeInOut',
    delay: 1200 + Math.random() * 1800, // aynı sayfadaki ıstakalar birlikte parlamasın
    repeat: -1,
    repeatDelay: ARA,
    onUpdate: (t) => {
      const v = t.getValue() ?? 0;
      const a = motionReduced() ? 0 : Math.min(1, Math.sin(Math.PI * v) * 2.2);
      img.setVisible(a > 0.01).setAlpha(a).setX(x + yol * v);
    },
  });
  img.once(Phaser.GameObjects.Events.DESTROY, () => tw.remove());
  return img;
}
