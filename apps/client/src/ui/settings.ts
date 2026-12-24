import type Phaser from 'phaser';
import { authStatus, isOwnerAccount, sessionDropped, shortAccountId, syncState } from '../account';
import { GAME_H, GAME_W, UI } from '../layout';
import { destekAcik, kutuOku } from '../net/destek';
import { giftsOn } from '../net/hediye';
import { profile, saveProfile } from '../profile';
import { sfx } from '../sfx';
import { ipucuAcik, ipucuBastan, setIpucuAcik } from '../ustaIpucu';
import { setYakinBak, yakinBakOn } from '../yakinBak';
import { accountPanel } from './accountPanel';
import { Button } from './Button';
import { GIZLILIK_YAYINDA } from '../gizlilik';
import { gizlilikMetni } from './gizlilikWin';
import { IconName, icon } from './icons';
import { showNotice } from './notice';
import { linkedProviders, shownProviders } from './saglayici';
import { settingList } from './settingRows';
import { type KutuSatiri, type SettingsHooks, aboutRows, accountDoor, accountRows, helpRows } from './settingsPlan';
import { fitText, header, onTap, panel, popIn, popOut, pressable, txt } from './text';
import { DUR, applyMotion, dur, motionReduced } from './tokens';

/**
 * AYARLAR: ilk ekranda altı aç/kapa kutusu, altlarında bir aç/kapa şeridi (tek dokunuş) ve üç kapı (Hesap, Yardım, Hakkında). Kapının içi dar
 * bir liste; "Geri" (ve Android geri tuşu) tek adımda kutulara döner. Hiçbir sayfa kaymaz.
 */
export type SettingsTopic = 'hesap' | 'yardim' | 'hakkinda';
/** Hesap konusunun iç sayfası (giriş sistemi açıkken). */
type Page = SettingsTopic | 'hesabim' | null;

export interface SettingsWindow {
  c: Phaser.GameObjects.Container;
  /** Bir üst sayfaya döner; zaten kutulardaysa false. */
  back: () => boolean;
  go: (page: SettingsTopic | null) => void;
  close: () => void;
}

const TITLE: Record<SettingsTopic | 'hesabim', string> = { hesap: 'HESAP', yardim: 'YARDIM', hakkinda: 'HAKKINDA', hesabim: 'HESABIM' };

const TILE_W = 250;
const TILE_H = 130;
const DOOR_H = 122;
const GAP = 14;
const HOME_W = 3 * TILE_W + 2 * GAP + 58;
const HOME_H = 656;
/** Masa şeridi: görünen boyu; dokunma alanı alttaki açıklamaya da uzanır (640 genişlikte 44 px). */
const SERIT_H = 64;
const LIST_W = 640;
const LIST_TOP = 110;
const PAD = 24;
/** Başlık şeridi pencerenin üstüne taşar: en uzun liste de ekranda kalır. */
const LIST_MAX = GAME_H - 64 - LIST_TOP - PAD;

interface Tile {
  name: string;
  ic: () => IconName;
  on: () => boolean;
  labels?: [string, string];
  flip: () => void;
}

export function openSettings(scene: Phaser.Scene, k: SettingsHooks): SettingsWindow {
  const c = scene.add.container(0, 0).setDepth(1000);
  c.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
  const frame = scene.add.container(0, 0);
  const g = scene.add.graphics();
  const close = () => {
    popOut(scene, c);
    k.closed();
  };
  const x = new Button(scene, 0, 0, 56, 56, '', close, UI.red).setIcon(icon('close'), 26).setHitSize(88, 88);
  frame.add([g, x]);
  const body = scene.add.container(0, 0);
  c.add([frame, body]);

  let page: Page = null;
  let mine: ReturnType<typeof accountPanel> = null;
  /** Sunucuda mesaj formu açık mı (öğrenilene kadar satırlar çizilmez). */
  let destek = false;
  let kutu: KutuSatiri | null = null;

  /** Pencereyi içeriğin boyuna getirir; dönen değer üst kenarı. */
  const size = (w: number, h: number): number => {
    const y = Math.round((GAME_H - h) / 2) + 10;
    g.clear();
    panel(g, GAME_W / 2 - w / 2, y, w, h, 22, UI.panel, 0.99, UI.stroke, 1);
    x.setPosition(GAME_W / 2 + w / 2 - 10, y + 10);
    return y;
  };

  const tiles: Tile[] = [
    {
      name: 'Ses',
      ic: () => (sfx.muted ? 'mute' : 'sound'),
      on: () => !sfx.muted,
      flip: () => {
        sfx.setMuted(!sfx.muted);
        sfx.unlock();
      },
    },
    {
      // §26 G6: seçilmediyse cihazın "hareketi azalt" tercihi geçerli
      name: 'Animasyon',
      ic: () => 'sparkle',
      on: () => !motionReduced(),
      labels: ['Tam', 'Az'],
      flip: () => {
        profile().reduceMotion = !motionReduced();
        saveProfile();
        applyMotion(scene);
      },
    },
    {
      name: 'İfadeler',
      ic: () => 'smile',
      on: () => profile().showEmotes !== false,
      flip: () => {
        profile().showEmotes = profile().showEmotes === false;
        saveProfile();
      },
    },
    {
      name: 'Masada\nhediyeler',
      ic: () => 'gift',
      on: giftsOn,
      flip: () => {
        profile().giftsOff = giftsOn() || undefined;
        saveProfile();
      },
    },
    // yeni masada geçerli olur
    { name: 'Yakından\nbakma', ic: () => 'zoom', on: yakinBakOn, flip: () => setYakinBak(!yakinBakOn()) },
    {
      name: "Usta'nın\nipuçları",
      ic: () => 'cap',
      on: ipucuAcik,
      flip: () => {
        setIpucuAcik(!ipucuAcik());
        if (ipucuAcik()) k.tips();
      },
    },
  ];

  /** Kutunun ortak gövdesi: zemin, simge, ad ve altında durumu; yazılar birlikte ortalanır. */
  const box = (bx: number, by: number, h: number, name: string, tap: () => void) => {
    const b = scene.add.graphics();
    const my = by + h / 2 - 3; // görünen yüzün ortası (altta koyu dudak var)
    const img = scene.add.image(bx + 42, my, icon('gear'));
    const z = scene.add.zone(bx + TILE_W / 2, by + h / 2, TILE_W, h).setInteractive({ useHandCursor: true });
    const t = txt(scene, bx + 80, 0, name, 27, '#ffffff', 900, { lineSpacing: -4 });
    const d = txt(scene, bx + 80, 0, 'Açık', 23, UI.muted, 900);
    t.setY(my - (t.height + d.height - 2) / 2);
    d.setY(t.y + t.height - 2);
    body.add([b, img, t, d, z]);
    pressable(z, tap, 22);
    return (o: { fill: number; edge: number; disc: number; ic: IconName; text: string; color: string; dim?: boolean }) => {
      b.clear();
      b.fillStyle(0x06191b, 1).fillRoundedRect(bx, by, TILE_W, h, 22);
      b.fillStyle(o.fill, 1).fillRoundedRect(bx + 3, by + 3, TILE_W - 6, h - 9, 20);
      if (o.edge) b.lineStyle(3, o.edge, 1).strokeRoundedRect(bx + 4.5, by + 4.5, TILE_W - 9, h - 12, 18.5);
      b.fillStyle(o.disc, 1).fillCircle(bx + 42, my, 28);
      img.setTexture(icon(o.ic)).setDisplaySize(32, 32).setAlpha(o.dim ? 0.65 : 1);
      fitText(d.setColor(o.color), o.text, TILE_W - 80 - 14, 23, 18, false);
      return b;
    };
  };

  /** Kutuların altında boydan boya aç/kapa: arkadaş odasında kurucunun masası yerine kendi masam. Yeni oyunda geçerli olur. */
  const masaSeridi = (bx: number, by: number) => {
    const w = 3 * TILE_W + 2 * GAP;
    const my = by + SERIT_H / 2 - 3;
    const b = scene.add.graphics();
    const img = scene.add.image(bx + 42, my, icon('home')).setDisplaySize(28, 28);
    const ad = txt(scene, bx + 80, my, 'Hep kendi masamı göster', 25, '#ffffff', 900).setOrigin(0, 0.5);
    const not = txt(scene, ad.x + ad.width + 14, my + 1, 'arkadaş odasında', 21, UI.muted, 800).setOrigin(0, 0.5);
    const d = txt(scene, bx + w - 24, my, '', 23, UI.muted, 900).setOrigin(1, 0.5);
    const z = scene.add.zone(bx + w / 2, by + SERIT_H / 2, w, SERIT_H).setInteractive({ useHandCursor: true });
    const alt = scene.add.zone(bx + w / 2, by + SERIT_H + 12, w, 24).setInteractive({ useHandCursor: true });
    body.add([b, img, ad, not, d, z, alt]);
    const ciz = () => {
      const on = profile().kendiMasam === true;
      b.clear();
      b.fillStyle(0x06191b, 1).fillRoundedRect(bx, by, w, SERIT_H, 20);
      b.fillStyle(on ? 0x1d7a50 : 0x173034, 1).fillRoundedRect(bx + 3, by + 3, w - 6, SERIT_H - 9, 18);
      b.lineStyle(3, on ? 0x5fe08a : 0x3a5c60, 1).strokeRoundedRect(bx + 4.5, by + 4.5, w - 9, SERIT_H - 12, 16.5);
      b.fillStyle(on ? 0x0f4a30 : 0x0a2023, 1).fillCircle(bx + 42, my, 22);
      img.setAlpha(on ? 1 : 0.65);
      not.setColor(on ? '#d2ffe2' : UI.muted);
      d.setText(on ? 'Açık' : 'Kapalı').setColor(on ? '#d2ffe2' : UI.muted);
    };
    const cevir = () => {
      profile().kendiMasam = profile().kendiMasam ? undefined : true;
      saveProfile();
      ciz();
    };
    pressable(z, cevir, 20);
    onTap(alt, cevir);
    ciz();
  };

  const home = () => {
    const y = size(HOME_W, HOME_H);
    const x0 = GAME_W / 2 - HOME_W / 2 + 29;
    const col = (i: number) => x0 + (i % 3) * (TILE_W + GAP);
    const label = (t: string, ly: number) => body.add(txt(scene, x0 + 4, ly, t, 24, UI.goldHex, 900).setOrigin(0, 0.5));
    label('Dokun: aç / kapat', y + 56);
    tiles.forEach((t, i) => {
      const draw = box(col(i), y + 80 + Math.floor(i / 3) * (TILE_H + 12), TILE_H, t.name, () => {
        t.flip();
        paintTile();
      });
      const paintTile = () => {
        const on = t.on();
        draw({
          fill: on ? 0x1d7a50 : 0x173034,
          edge: on ? 0x5fe08a : 0x3a5c60,
          disc: on ? 0x0f4a30 : 0x0a2023,
          ic: t.ic(),
          text: (t.labels ?? ['Açık', 'Kapalı'])[on ? 0 : 1],
          color: on ? '#d2ffe2' : UI.muted,
          dim: !on,
        });
      };
      paintTile();
    });
    masaSeridi(x0, y + 80 + 2 * (TILE_H + 12));
    const y2 = y + 80 + 2 * (TILE_H + 12) + SERIT_H;
    body.add(txt(scene, GAME_W / 2, y2 + 24, 'Yakından bakma: perlere basılı tut ya da iki parmakla yakınlaştır', 22, UI.muted, 700).setOrigin(0.5));
    label('Diğer', y2 + 60);
    const acc = accountDoor();
    const doors: { key: SettingsTopic; name: string; ic: IconName; text: string; color: string; warn?: boolean }[] = [
      { key: 'hesap', name: 'Hesap', ic: 'user', ...acc },
      { key: 'yardim', name: 'Yardım', ic: 'book', text: 'Kurallar', color: UI.muted },
      { key: 'hakkinda', name: 'Hakkında', ic: 'shield', text: 'Sürüm', color: UI.muted },
    ];
    doors.forEach((t, i) => {
      const by = y2 + 82;
      const b = box(col(i), by, DOOR_H, t.name, () => show(t.key))({ fill: 0x1c5158, edge: t.warn ? UI.gold : 0, disc: 0x0a2a2e, ic: t.ic, text: t.text, color: t.color });
      const ax = col(i) + TILE_W - 20;
      const ay = by + DOOR_H / 2 - 20;
      b.lineStyle(5, 0xa9d2cb, 1).beginPath().moveTo(ax - 12, ay - 12).lineTo(ax, ay).lineTo(ax - 12, ay + 12).strokePath();
    });
    return y;
  };

  /** Alt sayfa: içerik önce ölçülür, pencere ona göre boylanır ve ortalanır. */
  const sheet = (draw: (at: Phaser.GameObjects.Container, w: number, resize: (h: number) => void) => void) => {
    const inner = scene.add.container(GAME_W / 2 - LIST_W / 2 + PAD, 0);
    const top = scene.add.container(0, 0);
    body.add([inner, top]);
    top.add(new Button(scene, GAME_W / 2 - LIST_W / 2 + 98, 62, 148, 62, 'Geri', () => back(), UI.slate, 24).setIcon(icon('back'), 24).setHitSize(160, 88));
    top.add(header(scene, GAME_W / 2, 0, TITLE[page!]).setScale(1.2));
    draw(inner, LIST_W - 2 * PAD, (h) => {
      const y = size(LIST_W, LIST_TOP + h + PAD);
      top.setY(y);
      inner.setY(y + LIST_TOP);
    });
  };

  const tipsAgain = () => {
    ipucuBastan();
    k.tips();
    showNotice(scene, 'success', 'İpuçları baştan gösterilecek');
  };

  const paint = () => {
    body.removeAll(true);
    mine = null;
    if (page === 'hesabim' && authStatus() === 'off') page = 'hesap';
    if (page === null) {
      body.add(header(scene, GAME_W / 2, home(), 'AYARLAR').setScale(1.2));
      return;
    }
    sheet((at, w, resize) => {
      if (page === 'hesabim') {
        mine = accountPanel(scene, w, resize);
        if (mine) at.add(mine.c);
        return;
      }
      const rows = page === 'hesap' ? accountRows(k, () => show('hesabim')) : page === 'yardim' ? helpRows(k, tipsAgain, destek && GIZLILIK_YAYINDA) : aboutRows(k, kutu, GIZLILIK_YAYINDA ? () => gizlilikMetni(scene) : null);
      resize(settingList(scene, at, 0, 0, w, rows, LIST_MAX));
    });
  };

  const show = (p: Page) => {
    page = p;
    paint();
    body.setAlpha(0);
    scene.tweens.killTweensOf(body);
    scene.tweens.add({ targets: body, alpha: 1, duration: dur(DUR.fast) });
  };
  const back = () => {
    if (page === null) return false;
    show(page === 'hesabim' ? 'hesap' : null);
    return true;
  };

  // yedekleme ve oturum durumu pencere açıkken değişebilir ("Yedekleniyor…" → "Açık")
  const stamp = () => `${syncState()}|${authStatus()}|${sessionDropped()}|${shortAccountId()}|${shownProviders()}|${linkedProviders()}`;
  let last = stamp();
  const watch = scene.time.addEvent({
    delay: 1000,
    loop: true,
    callback: () => {
      if (stamp() === last || scene.input.activePointer.isDown || c.getData('closing')) return;
      last = stamp();
      if (page === 'hesabim' && authStatus() !== 'off') mine?.paint();
      else if (page === null || page === 'hesap' || page === 'hesabim') paint();
    },
  });
  c.once('destroy', () => watch.remove(false));

  const destekSor = async () => {
    const yenile = () => {
      if (c.active && !c.getData('closing') && (page === 'yardim' || page === 'hakkinda')) paint();
    };
    destek = (await destekAcik()).destek;
    if (!destek) return;
    if (isOwnerAccount()) {
      const r = await kutuOku();
      const onYeni = (n: number) => {
        kutu = { yeni: n, onYeni };
        yenile();
      };
      if (r !== 'denied' && r !== 'kapali') kutu = { yeni: r && r.yeni.mesaj + r.yeni.bildirim, onYeni };
    }
    yenile();
  };
  void destekSor();

  paint();
  popIn(scene, c);
  return { c, back, go: show, close };
}
