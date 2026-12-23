import Phaser from 'phaser';
import { GAME_W, UI } from '../layout';
import { profile, saveProfile } from '../profile';
import { clearNameLost } from '../account';
import { checkName, claimName } from '../net/names';
import { Button } from './Button';
import { header, panel, popIn, popOut, txt } from './text';
import { icon } from './icons';
import { showNotice } from './notice';
import { renamePlayer } from './rename';

/**
 * YENİ AD SEÇ (§61 n-4, A-2): adlar benzersiz olunca seçtiği ad daha eski bir hesapta çıkan oyuncu
 * bir kez yeni ad seçer. Ücretsiz, video yok; 3 boş öneri + "Kendim yazayım". KP, seviye, rozet ve
 * arkadaşlar değişmez. Pencere seçim yapılmadan kapanmaz (ad yeniden çakışmasın).
 */
export function showNameLost(scene: Phaser.Scene, onDone?: () => void): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(1300);
  c.add(scene.add.rectangle(0, 0, GAME_W, 720, 0x000000, 0.6).setOrigin(0).setInteractive());
  const w = 760;
  const h = 440;
  const x0 = GAME_W / 2 - w / 2;
  const y0 = 140;
  const g = scene.add.graphics();
  panel(g, x0, y0, w, h, 24, UI.panel, 0.99, UI.gold, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, 'YENİ AD SEÇ'));
  const old = profile().name;
  c.add(txt(scene, GAME_W / 2, y0 + 60, `Adlar artık tek: "${old}" adı senden önce açılmış`, 19, UI.cream, 800).setOrigin(0.5, 0));
  c.add(txt(scene, GAME_W / 2, y0 + 90, 'bir hesapta. Yeni adını ücretsiz seç (video yok).', 19, UI.cream, 800).setOrigin(0.5, 0));
  c.add(txt(scene, GAME_W / 2, y0 + 130, 'KP, seviye, rozetler ve arkadaşların aynen kalır.', 16, UI.muted, 800).setOrigin(0.5, 0));
  const chips = scene.add.container(0, 0);
  c.add(chips);
  let sel = '';
  let busy = false;
  let okBtn: Button | null = null;

  const close = () => {
    popOut(scene, c, () => onDone?.());
  };
  const done = (name: string) => {
    const p = profile();
    p.name = name;
    p.nameSet = true;
    saveProfile();
    clearNameLost();
    showNotice(scene, 'success', `Yeni adın: ${name}`);
    close();
  };

  const paint = (list: string[], msg = '') => {
    chips.removeAll(true);
    if (!list.length) {
      chips.add(txt(scene, GAME_W / 2, y0 + 216, msg || 'Öneri bulunamadı · "Kendim yazayım" ile seç', 17, UI.muted, 800).setOrigin(0.5));
    }
    list.slice(0, 3).forEach((s, i) => {
      const b = new Button(scene, GAME_W / 2 - 230 + i * 230, y0 + 216, 210, 58, s, () => {
        sel = s;
        paint(list);
      }, UI.slate, 18).setHitSize(220, 86);
      b.setSelected(sel === s, UI.slate);
      chips.add(b);
    });
    okBtn?.destroy();
    okBtn = new Button(scene, GAME_W / 2 + 150, y0 + h - 76, 260, 62, sel ? `${sel} olsun` : 'Seç', async () => {
      if (!sel || busy) return;
      busy = true;
      const r = await claimName(sel, true);
      busy = false;
      if (!c.active) return;
      if (r.ok) return done(r.name);
      showNotice(scene, 'warn', r.message);
      sel = r.suggestions[0] ?? '';
      paint(r.suggestions);
    }, UI.green, 18).setIcon(icon('check'), 24).setHitSize(260, 86);
    okBtn.setEnabled(!!sel);
    c.add(okBtn);
  };

  c.add(
    new Button(scene, GAME_W / 2 - 150, y0 + h - 76, 260, 62, 'Kendim yazayım', async () => {
      if (busy) return;
      busy = true;
      const ok = await renamePlayer(scene, { x: GAME_W / 2, y: y0 }, { free: true });
      busy = false;
      if (ok && c.active) {
        showNotice(scene, 'success', `Yeni adın: ${profile().name}`);
        close();
      }
    }, UI.blue, 18)
      .setIcon(icon('edit'), 22)
      .setHitSize(260, 86),
  );
  paint([], 'Öneriler hazırlanıyor…');
  void checkName(old, true).then((r) => {
    if (!c.active) return;
    const list = r.kind === 'bad' ? r.suggestions : r.kind === 'ok' ? [old] : [];
    sel = list[0] ?? '';
    paint(list, r.kind === 'offline' ? 'Sunucuya ulaşılamadı · biraz sonra yeniden dene' : '');
  });
  popIn(scene, c);
  return c;
}
