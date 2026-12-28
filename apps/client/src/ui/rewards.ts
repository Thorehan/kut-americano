import Phaser from 'phaser';
import { HAPTIC } from './tokens';
import { GAME_H, GAME_W, UI } from '../layout';
import { Badge, DAILY_REWARDS, Gain, KP, claimDaily, dailyAvailable } from '../profile';
import { gunlukBugunKapali, gunlukKapatildi } from '../gunlukKapat';
import { haptic, sfx } from '../sfx';
import { Button } from './Button';
import { header, panel, popIn, popOut, txt } from './text';
import { icon } from './icons';
import { BadgeIcon, badgeIcon } from './badgeIcons';
import { flyKp, xpSpot } from './kpFly';
import { playRewardedVideo } from './videoAd';
import { netButton, netYok } from './internetsiz';
import { gunKutusu, gunKutusuVar, parcaAcik } from '../parca';
import { showNotice } from './notice';
import { kapaliKutu } from './parcaCiz';
import { HATA_YAZI, kutuAcSirayla } from './parcaKutusu';

export function fmt(n: number): string {
  return n.toLocaleString('tr-TR');
}

/** Kazancın çıktığı yer: az önce basılan düğme; yoksa ekran ortası. */
function gainFrom(scene: Phaser.Scene): { x: number; y: number } {
  const p = scene.input?.activePointer;
  if (p && p.upTime > 0 && performance.now() - p.upTime < 700) return { x: p.worldX, y: p.worldY };
  return { x: GAME_W / 2, y: GAME_H / 2 };
}

/** Kazanç: KP, jeton olarak KP balonuna uçar (K38); XP kısa yazıyla, seviye ve rozet ardından şeritle gösterilir. */
export function showGain(scene: Phaser.Scene, g: Gain | null, x?: number, y?: number) {
  if (!g) return;
  const at = gainFrom(scene);
  if (g.kp > 0) flyKp(scene, g.kp, x ?? at.x, y ?? at.y);
  if (g.kp > 0 && g.xp <= 0) sfx.pop();
  if (g.xp > 0) {
    // masada balonun altında durur: taşları ve el sonu tablosunu örtmez
    const spot = xpSpot(scene);
    const tx = spot?.x ?? x ?? GAME_W / 2;
    const ty = spot?.y ?? y ?? GAME_H / 2;
    const t = txt(scene, tx, ty, `+${g.xp} XP`, spot ? 16 : 24, UI.goldHex, 900).setOrigin(0.5).setDepth(9500).setShadow(0, 3, 'rgba(0,0,0,0.6)', 6);
    t.setScale(0.5);
    scene.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: t, y: ty - (spot ? 0 : 40), alpha: 0, delay: 1200, duration: 600, onComplete: () => t.destroy() });
    sfx.pop();
  }
  if (g.levelUp) scene.time.delayedCall(700, () => banner(scene, `SEVİYE ${g.levelUp}!`, `Seviye ödülü dahil`, 'star'));
  (g.badges ?? []).forEach((b, i) => scene.time.delayedCall(1200 + i * 1600, () => showBadge(scene, b)));
}

export function showBadge(scene: Phaser.Scene, b: Badge) {
  banner(scene, `Rozet: ${b.name}`, b.reward > 0 ? `+${fmt(b.reward)} ${KP} · ödülünü Rozetler'den al` : b.desc, b.icon);
}

interface PendingBanner {
  title: string;
  sub: string;
  ic: BadgeIcon;
}
/** Bir şeridin ekranda kaldığı süre + ara (sıradaki bundan sonra iner). */
const BANNER_GAP_MS = 2900;
/** Sahne kapanırken gösterilemeyen şeritler: sonraki sahne (ör. ana menü) gösterir; hiçbiri kaybolmaz. */
let carried: PendingBanner[] = [];
const queues = new Map<Phaser.Scene, { items: PendingBanner[]; hold: () => boolean; nextAt: number }>();

/**
 * Sahne şeritleri sıraya alsın: `hold()` doğruyken (ör. el sonu / oyun sonu penceresi açık, başlığı
 * örtmesin) bekler, sonra sırayla birer birer iner. Önceki sahneden kalan şeritler de buraya gelir.
 */
export function holdBanners(scene: Phaser.Scene, hold: () => boolean = () => false) {
  const q = { items: [...carried], hold, nextAt: 0 };
  carried = [];
  queues.set(scene, q);
  const tick = scene.time.addEvent({
    delay: 200,
    loop: true,
    callback: () => {
      if (!q.items.length || q.hold() || scene.time.now < q.nextAt) return;
      const b = q.items.shift()!;
      q.nextAt = scene.time.now + BANNER_GAP_MS;
      drawBanner(scene, b.title, b.sub, b.ic);
    },
  });
  scene.events.once('shutdown', () => {
    tick.remove(false);
    carried.push(...q.items);
    queues.delete(scene);
  });
}

/** Üstten inen kısa kutlama şeridi (soldaki simge çizim ikon; §26 G5). Sahne sıraya alıyorsa sıraya girer. */
export function banner(scene: Phaser.Scene, title: string, sub: string, ic: BadgeIcon) {
  const q = queues.get(scene);
  if (q) q.items.push({ title, sub, ic });
  else drawBanner(scene, title, sub, ic);
}

function drawBanner(scene: Phaser.Scene, title: string, sub: string, ic: BadgeIcon) {
  const c = scene.add.container(GAME_W / 2, -60).setDepth(9600);
  const g = scene.add.graphics();
  panel(g, -260, -40, 520, 80, 20, 0x14402f, 0.98, UI.gold, 1);
  c.add(g);
  c.add(badgeIcon(scene, -228, 0, ic, 44));
  c.add(txt(scene, -192, -26, title, 22, UI.goldHex, 900));
  c.add(txt(scene, -192, 4, sub, 15, UI.cream, 800));
  scene.tweens.add({ targets: c, y: 70, duration: 380, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: c, y: -80, delay: 2400, duration: 300, ease: 'Cubic.easeIn', onComplete: () => c.destroy() });
  sfx.chime();
  haptic(HAPTIC.medium);
}

/** Günlük ödülün altındaki şerit (K15): 7. günde parça kutusu var. */
function kutuSeridi(scene: Phaser.Scene, c: Phaser.GameObjects.Container, day: number) {
  const w = 756;
  const x = GAME_W / 2 - w / 2;
  const y = 394;
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 0.8).fillRoundedRect(x, y, w, 62, 16);
  c.add([g, kapaliKutu(scene, x + 58, y + 31, 76)]);
  c.add(txt(scene, x + 112, y + 20, '7. günde bir parça kutusu', 18, '#ffffff', 900).setOrigin(0, 0.5));
  c.add(txt(scene, x + 112, y + 43, 'Bir eşyanın 7 parçasını birleştir, eşya senin olsun', 15, UI.muted, 800).setOrigin(0, 0.5));
  const n = DAILY_REWARDS.length - day;
  c.add(txt(scene, x + w - 24, y + 31, n === 0 ? 'Bugün' : n === 1 ? 'Yarın' : `${n} gün kaldı`, 18, UI.goldHex, 900).setOrigin(1, 0.5));
}

/**
 * 7. günün ödülü alındı: kutu istenir, KP jetonları indikten sonra ortaya gelir. `soz`: pencerede kutu gösterilmişti;
 * gösterilmediyse (kutu daha geç açılacak) istek sessizce saklanır.
 */
function gunKutusuAc(scene: Phaser.Scene, soz: boolean, onDone?: () => void) {
  const istek = gunKutusu();
  scene.time.delayedCall(1100, () => {
    void istek.then((r) => {
      if (!scene.sys.isActive()) return;
      if (r.ok) return kutuAcSirayla(scene, { id: r.kutu, bitince: onDone });
      if (!soz) return;
      if (r.neden === 'baglanti') showNotice(scene, 'info', 'Parça kutun internet gelince eklenecek');
      else if (r.neden === 'erken') showNotice(scene, 'info', HATA_YAZI.erken);
    });
  });
}

/** Günlük ödül bugün kendiliğinden açılacak mı. */
export const gunlukAcilacak = () => !gunlukBugunKapali() && !!dailyAvailable();

/** Menünün kendiliğinden açtığı günlük ödül. Görevler'deki "Al" doğrudan showDailyPopup'ı çağırır, her zaman açar. */
export function gunlukKendiliginden(scene: Phaser.Scene, onDone?: () => void) {
  if (!gunlukBugunKapali()) showDailyPopup(scene, onDone);
}

/** Günlük ödül penceresi: al ya da video izleyip 2 kat al. Çarpı ödülü yakmaz: Görevler'den alınır. */
export function showDailyPopup(scene: Phaser.Scene, onDone?: () => void) {
  const d = dailyAvailable();
  if (!d) return;
  const kutulu = gunKutusuVar(DAILY_REWARDS.length - d.day);
  const c = scene.add.container(0, 0).setDepth(8000);
  c.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
  const g = scene.add.graphics();
  panel(g, GAME_W / 2 - 400, 150, 800, 420, 24, 0x0c2c21, 0.98, UI.gold, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, 150, 'GÜNLÜK ÖDÜL'));
  c.add(txt(scene, GAME_W / 2, 196, `Her gün gel, ödül büyüsün · ${d.day}. gün`, 19, UI.cream, 800).setOrigin(0.5, 0));
  DAILY_REWARDS.forEach((amt, i) => {
    const x = GAME_W / 2 - 330 + i * 110;
    const y = 320;
    const past = i + 1 < d.day;
    const now = i + 1 === d.day;
    const big = i === DAILY_REWARDS.length - 1;
    const bg = scene.add.graphics();
    bg.fillStyle(0x06191b, 1);
    bg.fillRoundedRect(x - 50, y - 54, 100, 116, 16);
    bg.fillStyle(now ? 0xc58a0c : past ? 0x11743a : 0x0d2c30, 1);
    bg.fillRoundedRect(x - 48, y - 52, 96, 112, 14);
    bg.fillStyle(now ? UI.gold : past ? 0x21a957 : 0x184a50, 1);
    bg.fillRoundedRect(x - 48, y - 52, 96, 106, 14);
    bg.fillStyle(0xffffff, now ? 0.35 : 0.08);
    bg.fillRoundedRect(x - 42, y - 47, 84, 22, 10);
    c.add(bg);
    c.add(txt(scene, x, y - 42, big ? 'BÜYÜK' : `${i + 1}. gün`, 15, now ? '#5a3300' : UI.muted, 900).setOrigin(0.5, 0));
    if (past) c.add(txt(scene, x, y - 2, '✓', 34, '#fff', 900).setOrigin(0.5).setStroke('#11743a', 5));
    else if (big && kutulu) c.add([scene.add.image(x - 25, y - 2, 'coin').setScale(0.46), kapaliKutu(scene, x + 19, y - 2, 46)]);
    else c.add(scene.add.image(x, y - 2, 'coin').setScale(big ? 0.72 : 0.6));
    c.add(txt(scene, x, y + 32, fmt(amt), 20, now ? '#5a3300' : '#ffffff', 900).setOrigin(0.5));
  });
  if (kutulu) kutuSeridi(scene, c, d.day);
  const close = (gain: Gain | null) => {
    popOut(scene, c);
    showGain(scene, gain);
    onDone?.();
    if (gain && parcaAcik() && d.day === DAILY_REWARDS.length) gunKutusuAc(scene, kutulu, onDone);
  };
  c.add(new Button(scene, GAME_W / 2 - 150, 500, 260, 62, `Al · +${fmt(d.amount)} ${KP}`, () => close(claimDaily(1)), UI.slate, 19));
  const dbl = new Button(scene, GAME_W / 2 + 150, 500, 280, 62, `2 Kat · +${fmt(d.amount * 2)} ${KP}`, async () => {
    if (netYok(scene, 8500)) return;
    c.setVisible(false);
    const ok = await playRewardedVideo(scene, `+${fmt(d.amount * 2)} ${KP}`);
    c.setVisible(true);
    if (ok) close(claimDaily(2));
  }, UI.green, 19);
  dbl.setIcon(icon('video'), 28);
  netButton(dbl, () => dbl.setColor(UI.green).setShine('video', '2×'));
  c.add(dbl);
  const kapat = () => {
    gunlukKapatildi();
    popOut(scene, c);
  };
  c.add(new Button(scene, GAME_W / 2 + 400 - 10, 150 + 10, 46, 46, '', kapat, UI.red).setIcon(icon('close'), 22).setHitSize(86, 86));
  popIn(scene, c);
}
