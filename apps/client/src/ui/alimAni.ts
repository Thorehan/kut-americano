import Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { type ThemeItem, profile } from '../profile';
import { DOKUNUS_PAYI, alimPlan, dilim, ilerleme } from '../alimPlan';
import { haptic, sfx } from '../sfx';
import { createThemePreviews } from '../textures';
import { avatar } from './hud';
import type { KpHarcama } from './kpFly';
import { rackPreview } from './rackArt';
import { capCenterY, fitText, panel, popOut, txt } from './text';
import { HAPTIC, motionReduced } from './tokens';
import { isikDokusu, themeThumb } from './usta';

/**
 * Alım anı ("Senin oldu"): mağazadan alınan görünüm ortada yerine oturur, üstünden bir kez ışık geçer, damgası
 * basılır. KP ve parça bu an başlamadan kesin yazılmıştır; an yalnız gösterir, yarıda kalması bir şeyi değiştirmez.
 * - Kendiliğinden kapanır, dokununca hemen geçer. Düğmesi ve sürekli dönen hareketi yok.
 * - Jeton uçuşu ayrıdır (`harcama`): verilmezse an parçanın gelişinden başlar (ileride parayla alım).
 * - "Animasyon: az"da hareket yok: parça, ad ve damga yerinde durur.
 * Rozetle açılan usta parçasının kutlaması (ui/usta.ts) bilerek daha büyüktür.
 */
export interface AlimAni {
  /** Dokunma ya da geri tuşu: an hemen kapanır. */
  gec(): void;
}

export interface Kutu {
  x: number;
  y: number;
  w: number;
  h: number;
}

const { Cubic, Sine } = Phaser.Math.Easing;

export function alimAni(
  scene: Phaser.Scene,
  o: {
    /** Tek parça ya da setin bütün parçaları (sırasıyla). */
    parcalar: ThemeItem[];
    /** Bu alımda gelenler; öbürleri baştan yerinde durur. */
    yeni: readonly string[];
    ad: string;
    alt: string;
    damga: string;
    harcama?: KpHarcama;
    /** An bitince ya da geçilince, bir kez. */
    bitince: () => void;
  },
): AlimAni {
  createThemePreviews(scene);
  const az = motionReduced();
  const plan = alimPlan({ yeni: o.yeni.length, jetonlu: !!o.harcama, az });
  const c = scene.add.container(0, 0).setDepth(2700);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.45).setOrigin(0).setInteractive();
  c.add(dim);

  const tek = o.parcalar.length === 1;
  const W = tek ? 440 : 780;
  const H = tek ? 330 : 274;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2;
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 24, UI.panel, 0.99, UI.gold, 1);
  c.add(g);

  const kutular: Kutu[] = [];
  const hareketler: ((v: number) => void)[] = [];
  o.parcalar.forEach((t, i) => {
    const k: Kutu = tek ? { x: GAME_W / 2 - 170, y: y0 + 24, w: 340, h: 206 } : { x: GAME_W / 2 - 360 + i * 146, y: y0 + 28, w: 136, h: 140 };
    kutular.push(k);
    g.fillStyle(0x06191b, 0.9).fillRoundedRect(k.x, k.y, k.w, k.h, 16);
    g.lineStyle(2, UI.gold, 0.7).strokeRoundedRect(k.x, k.y, k.w, k.h, 16);
    const cy = tek ? k.y + k.h / 2 : k.y + (t.kind === 'frame' ? 56 : 52);
    const olcek = tek ? 1.4 : t.kind === 'rack' || t.kind === 'frame' ? 0.56 : 0.5;
    if (o.yeni.includes(t.id)) hareketler.push(gelis(scene, c, t, k.x + k.w / 2, cy, olcek));
    else themeThumb(scene, c, t, k.x + k.w / 2, cy, olcek);
    if (!tek) c.add(fitText(txt(scene, k.x + k.w / 2, k.y + 118, '', 15, '#ffffff', 900).setOrigin(0.5), t.name, k.w - 12, 15, 13));
  });
  const adY = tek ? y0 + 262 : y0 + 204;
  c.add(fitText(txt(scene, GAME_W / 2, adY, '', 28, '#ffffff', 900).setOrigin(0.5), o.ad, W - 48, 28, 20));
  c.add(txt(scene, GAME_W / 2, adY + 32, o.alt, 16, UI.goldHex, 900).setOrigin(0.5));

  const isik = az ? null : isikCizgisi(scene, c, kutular);
  const damga = damgaCiz(scene, o.damga, x0 + W + 14, y0 + 2);
  c.add(damga);

  let calan = 0;
  let damgali = false;
  const kare = (t: number) => {
    hareketler.forEach((h, i) => h(ilerleme(t, plan.gelis[i] ?? 0, plan.gelisMs)));
    // her parça yerine otururken bir tık (setin sonuna doğru perde biraz yükselir)
    while (calan < plan.gelis.length && t >= plan.gelis[calan] + plan.gelisMs * 0.45) {
      if (!az) sfx.place(calan * 2);
      calan++;
    }
    isik?.(ilerleme(t, plan.isik, plan.isikMs));
    const d = ilerleme(t, plan.damga, plan.damgaMs);
    damga.setAlpha(Math.min(1, d * 2)).setScale(1 + 0.7 * (1 - Cubic.In(d)));
    if (d >= 1 && !damgali) {
      damgali = true;
      sfx.alim();
      haptic(HAPTIC.medium);
    }
  };

  let bitti = false;
  let saat: Phaser.Tweens.Tween | null = null;
  let sayac: Phaser.Time.TimerEvent | null = null;
  const kapat = () => {
    if (bitti) return;
    bitti = true;
    saat?.stop();
    sayac?.remove(false);
    o.harcama?.birak();
    popOut(scene, c, o.bitince);
  };
  const basladi = scene.time.now;
  const gec = () => {
    if (scene.time.now - basladi >= DOKUNUS_PAYI) kapat();
  };
  dim.on('pointerdown', gec);

  if (az) {
    o.harcama?.birak();
    kare(plan.bitis);
    sayac = scene.time.delayedCall(plan.bitis, kapat);
    return { gec };
  }
  if (plan.jeton !== null) {
    o.harcama?.ucur(GAME_W / 2, kutular[0].y + kutular[0].h / 2);
    sfx.coins(0, 4);
  }
  kare(0);
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: 150, ease: 'Quad.easeOut' });
  saat = scene.tweens.addCounter({
    from: 0,
    to: plan.bitis,
    duration: plan.bitis,
    onUpdate: (tw) => !bitti && kare(tw.getValue() ?? 0),
    onComplete: kapat,
  });
  return { gec };
}

/** Parçanın türüne göre gelişi. Dönen işlev 0-1 ilerlemeyi çizer; 1'de parça mağaza kartındaki hâliyle durur. */
function gelis(scene: Phaser.Scene, c: Phaser.GameObjects.Container, t: ThemeItem, x: number, y: number, k: number): (v: number) => void {
  if (t.kind === 'rack') return istakaGelisi(scene, c, t, x, y, k);
  if (t.kind === 'felt') return ortuGelisi(scene, c, t, x, y, k);
  if (t.kind === 'frame') return cerceveGelisi(scene, c, t, x, y, k);
  return tasGelisi(scene, c, t, x, y, k);
}

/** Istaka üstten yerine oturur, taşlar soldan sağa üstüne dizilir. */
function istakaGelisi(scene: Phaser.Scene, c: Phaser.GameObjects.Container, t: ThemeItem, x: number, y: number, k: number) {
  const [tahta, ...ustu] = rackPreview(scene, t.id, x, y + 6 * k, 196 * k) as Phaser.GameObjects.Image[];
  // pahalı ıstakanın kendi ışık şeridi burada geçmez: anda tek ışık çizgisi var
  const taslar = ustu.filter((q) => {
    if (q.texture.key !== 'rack-isik') return true;
    q.destroy();
    return false;
  });
  c.add([tahta, ...taslar]);
  const ty = tahta.y;
  const ys = taslar.map((q) => q.y);
  const pay = 0.55 / taslar.length;
  return (v: number) => {
    const a = dilim(v, 0, 0.45);
    tahta.setAlpha(Math.min(1, a * 2.5)).setY(ty - 46 * k * (1 - Cubic.Out(a)));
    taslar.forEach((q, i) => {
      const b = dilim(v, 0.4 + i * pay * 0.7, 0.4 + i * pay * 0.7 + 0.2);
      q.setAlpha(b).setY(ys[i] - 26 * k * (1 - Cubic.Out(b)));
    });
  };
}

/** Taş: sırtı dönük gelir, yüzünü döner. Taş arkası: yüzü dönük gelir, sırtını döner. */
function tasGelisi(scene: Phaser.Scene, c: Phaser.GameObjects.Container, t: ThemeItem, x: number, y: number, k: number) {
  const p = profile();
  const son = `preview-${t.id}`;
  const oteki = `preview-${t.kind === 'tile' ? p.backTheme : p.tileTheme}`;
  const ilk = scene.textures.exists(oteki) ? oteki : son;
  const s = 0.5 * k;
  const taslar = [-1, 0, 1].map((i) => scene.add.image(x + i * 50 * k, y + Math.abs(i) * 3, ilk).setScale(s).setAngle(i * 6));
  c.add(taslar);
  return (v: number) =>
    taslar.forEach((q, i) => {
      const a = dilim(v, i * 0.2, i * 0.2 + 0.6);
      const dondu = a >= 0.5;
      if (q.texture.key !== (dondu ? son : ilk)) q.setTexture(dondu ? son : ilk);
      q.setAlpha(Math.min(1, a * 5)).setScale(s * Math.max(0.02, Math.abs(Math.cos(Math.PI * Sine.InOut(a)))), s);
    });
}

/** Masa örtüsü ortadan iki yana serilir. */
function ortuGelisi(scene: Phaser.Scene, c: Phaser.GameObjects.Container, t: ThemeItem, x: number, y: number, k: number) {
  const img = scene.add.image(x, y, `preview-${t.id}`).setScale(0.95 * k);
  c.add(img);
  const w = img.frame.realWidth;
  const h = img.frame.realHeight;
  return (v: number) => {
    const a = Cubic.Out(v);
    const gen = Math.max(1, Math.round(w * a));
    img.setAlpha(Math.min(1, v * 6)).setCrop((w - gen) / 2, 0, gen, h);
  };
}

/** Çerçeve, profil resminin çevresinde saat yönünde tamamlanır. */
function cerceveGelisi(scene: Phaser.Scene, c: Phaser.GameObjects.Container, t: ThemeItem, x: number, y: number, k: number) {
  const p = profile();
  const cy = y + 4;
  const r = 46 * k;
  const sade = scene.add.graphics();
  c.add(sade);
  const yuz0 = avatar(scene, sade, x, cy, r, p.color, p.avatar);
  const cerceveli = scene.add.graphics();
  c.add([yuz0, cerceveli]);
  c.add(avatar(scene, cerceveli, x, cy, r, p.color, p.avatar, t.id));
  yuz0.destroy(); // yüz bir kez, en üstte
  const dilimG = scene.make.graphics({}, false);
  cerceveli.setMask(dilimG.createGeometryMask());
  cerceveli.once(Phaser.GameObjects.Events.DESTROY, () => dilimG.destroy());
  return (v: number) => {
    const a = Cubic.Out(v);
    dilimG.clear();
    if (a <= 0) return;
    dilimG.fillStyle(0xffffff, 1);
    if (a >= 1) dilimG.fillCircle(x, cy, r * 2);
    else dilimG.slice(x, cy, r * 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * a, false).fillPath();
  };
}

/** Kutuların üstünden bir kez geçen ışık çizgisi (kutu dışına taşmaz). */
export function isikCizgisi(scene: Phaser.Scene, c: Phaser.GameObjects.Container, kutular: Kutu[]) {
  const sol = kutular[0].x;
  const son = kutular[kutular.length - 1];
  const w = son.x + son.w - sol;
  const { y, h } = kutular[0];
  const img = scene.add
    .image(sol, y + h / 2, isikDokusu(scene))
    .setDisplaySize(72, h * 1.7)
    .setAngle(18)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setVisible(false);
  const m = scene.make.graphics({}, false);
  m.fillStyle(0xffffff, 1);
  for (const k of kutular) m.fillRoundedRect(k.x, k.y, k.w, k.h, 16);
  img.setMask(m.createGeometryMask());
  img.once(Phaser.GameObjects.Events.DESTROY, () => m.destroy());
  c.add(img);
  return (v: number) => void img.setVisible(v > 0 && v < 1).setX(sol - 60 + (w + 120) * Sine.InOut(v));
}

/** Hafif eğik altın mühür: panelin sağ üst köşesine oturur (`sag`: sağ ucu), parçaya ve yazıya değmez. */
export function damgaCiz(scene: Phaser.Scene, yazi: string, sag: number, y: number): Phaser.GameObjects.Container {
  const t = capCenterY(txt(scene, 0, 0, yazi, 21, '#3b2300', 900).setOrigin(0.5), 0);
  const w = t.width + 32;
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 1).fillRoundedRect(-w / 2 - 3, -21, w + 6, 42, 12);
  g.fillStyle(UI.gold, 1).fillRoundedRect(-w / 2, -18, w, 36, 10);
  g.lineStyle(2, 0x3b2300, 0.55).strokeRoundedRect(-w / 2 + 4, -14, w - 8, 28, 7);
  return scene.add.container(sag - w / 2, y, [g, t]).setAngle(-8);
}
