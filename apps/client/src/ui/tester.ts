import Phaser from 'phaser';
import { RoomSummary, testerPassOk } from '@kut/core';
import { testerRooms } from '../account';
import { GAME_H, GAME_W, UI } from '../layout';
import { BADGES, KP, TESTER_KP, TIERED_BADGES, TIER_NAMES, profile, saveProfile, tierState } from '../profile';
import { sfx } from '../sfx';
import { Button } from './Button';
import { promptText } from './htmlPrompt';
import { icon } from './icons';
import { BadgeIcon, badgeIcon } from './badgeIcons';
import { header, onTap, panel, popIn, pressable, txt } from './text';
import { showBubble } from '../view/SeatView';

/**
 * Test oyuncusu araçları (Ayarlar'daki gizli düğme; yalnız test oyuncularına görünür, şifreli).
 * Şifre cihazda tutulmaz; bu oturum boyunca bellekte kalır (izleme bağlantısı sunucuda yeniden doğrular).
 */
let sessionPass: string | null = null;

export function testerPass(): string | null {
  return sessionPass;
}

/** Şifreyi sor (oturumda bir kez). Doğruysa true. */
export async function unlockTesterTools(): Promise<boolean> {
  if (!profile().tester) return false;
  if (sessionPass) return true;
  const v = await promptText({ title: 'TEST ARAÇLARI', note: 'Test oyuncusu şifresi', placeholder: 'Şifre', maxLength: 32, okLabel: 'Aç', password: true });
  if (!v) return false;
  if (!(await testerPassOk(v))) {
    sfx.error();
    return false;
  }
  sessionPass = v;
  return true;
}

function sheet(scene: Phaser.Scene, title: string, W: number, H: number, depth = 1200) {
  const c = scene.add.container(0, 0).setDepth(depth);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  c.add(dim);
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2;
  c.add(scene.add.zone(GAME_W / 2, GAME_H / 2, W, H).setInteractive());
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 22, UI.panel, 0.98, 0x8a55ec, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, title, 0x8a55ec));
  const close = () => {
    scene.tweens.add({ targets: c, alpha: 0, duration: 120, onComplete: () => c.destroy() });
  };
  c.add(new Button(scene, x0 + W - 8, y0 + 8, 46, 46, '', close, UI.red).setIcon(icon('close'), 22));
  onTap(dim, close);
  return { c, x0, y0, W, H, close };
}

/** Test araçları penceresi: KP, rozet aç, odaları gizlice izle. */
export function showTesterTools(scene: Phaser.Scene, onChange: () => void) {
  const { c, x0, y0, W } = sheet(scene, 'TEST ARAÇLARI', 460, 470);
  const cx = GAME_W / 2;
  c.add(txt(scene, cx, y0 + 50, 'Yalnız test oyuncularına görünür', 15, UI.muted, 800).setOrigin(0.5));
  c.add(
    new Button(scene, cx, y0 + 116, W - 80, 58, `+${TESTER_KP.toLocaleString('tr')} ${KP}`, () => {
      profile().kp += TESTER_KP;
      saveProfile();
      sfx.win();
      showBubble(scene, cx, y0 + 70, `+${TESTER_KP.toLocaleString('tr')} ${KP} eklendi`, UI.green, false);
      onChange();
    }, UI.amber, 20).setIcon(icon('plus'), 26),
  );
  c.add(new Button(scene, cx, y0 + 192, W - 80, 58, 'Rozet Aç', () => showBadgeUnlocker(scene, onChange), UI.blue, 20).setIcon(icon('trophy'), 28));
  c.add(new Button(scene, cx, y0 + 268, W - 80, 58, 'Odaları Gizlice İzle', () => void showRoomList(scene), 0x8a55ec, 20).setIcon(icon('globe'), 28));
  c.add(
    txt(scene, cx, y0 + 340, 'İsim değiştirme sınırsız ve ücretsiz.\nMaçtan çıkış cezası yok.', 15, UI.cream, 800, { align: 'center', lineSpacing: 4 }).setOrigin(0.5, 0),
  );
  popIn(scene, c);
}

/** İstenen rozeti aç: tek rozetler açılır, seviyeli rozetler bir sonraki seviyeye çıkar. */
function showBadgeUnlocker(scene: Phaser.Scene, onChange: () => void) {
  const singles = BADGES.filter((b) => !b.tier);
  const rows = singles.length + TIERED_BADGES.length;
  const perCol = Math.ceil(rows / 2);
  const rowH = 44;
  const H = Math.min(680, 110 + perCol * rowH);
  const W = 1000;
  const { c, x0, y0 } = sheet(scene, 'ROZET AÇ', W, H, 1300);
  const g = scene.add.graphics();
  c.add(g);
  const items: { icon: BadgeIcon; name: string; state: () => string; can: () => boolean; open: () => void }[] = [
    ...singles.map((b) => ({
      icon: b.icon,
      name: b.name,
      state: () => (profile().badges.includes(b.id) ? 'Açık ✓' : 'Kilitli'),
      can: () => !profile().badges.includes(b.id),
      open: () => profile().badges.push(b.id),
    })),
    ...TIERED_BADGES.map((d) => ({
      icon: d.icon,
      name: d.name,
      state: () => {
        const t = tierState(d).tier;
        return t ? `${TIER_NAMES[t - 1]} (${t}/${d.counts.length})` : `Kilitli (0/${d.counts.length})`;
      },
      can: () => tierState(d).tier < d.counts.length,
      open: () => profile().badges.push(`${d.id}_${tierState(d).tier + 1}`),
    })),
  ];
  const colW = (W - 60) / 2;
  items.forEach((it, i) => {
    const col = Math.floor(i / perCol);
    const x = x0 + 30 + col * colW;
    const y = y0 + 62 + (i % perCol) * rowH;
    g.fillStyle(0x06191b, 0.55);
    g.fillRoundedRect(x, y, colW - 12, rowH - 6, 12);
    c.add(badgeIcon(scene, x + 22, y + (rowH - 6) / 2, it.icon, 26));
    c.add(txt(scene, x + 44, y + (rowH - 6) / 2, it.name, 16, '#fff', 900).setOrigin(0, 0.5));
    const st = txt(scene, x + colW - 120, y + (rowH - 6) / 2, '', 13, UI.muted, 800).setOrigin(1, 0.5);
    c.add(st);
    const btn = new Button(scene, x + colW - 66, y + (rowH - 6) / 2, 92, 32, 'Aç', () => {
      if (!it.can()) return;
      it.open();
      saveProfile();
      sfx.select();
      paint();
      onChange();
    }, UI.green, 15);
    c.add(btn);
    const paint = () => {
      st.setText(it.state());
      btn.setEnabled(it.can());
    };
    paint();
  });
  popIn(scene, c);
}

async function showRoomList(scene: Phaser.Scene) {
  const pass = sessionPass;
  if (!pass) return;
  const W = 900;
  const H = 600;
  const { c, x0, y0, close } = sheet(scene, 'SÜREN ODALAR', W, H, 1300);
  const body = scene.add.container(0, 0);
  c.add(body);
  const cx = GAME_W / 2;
  const load = async () => {
    body.removeAll(true);
    const wait = txt(scene, cx, y0 + 90, 'Yükleniyor…', 18, UI.muted, 800).setOrigin(0.5);
    body.add(wait);
    const r = await testerRooms(pass);
    if (!body.active) return;
    body.removeAll(true);
    if (!r.ok) {
      body.add(txt(scene, cx, y0 + 90, r.message, 18, UI.redHex, 800).setOrigin(0.5));
      return;
    }
    if (!r.rooms.length) body.add(txt(scene, cx, y0 + 90, 'Şu an süren oda yok.', 18, UI.muted, 800).setOrigin(0.5));
    const g = scene.add.graphics();
    body.add(g);
    r.rooms.slice(0, 7).forEach((rm, i) => {
      const y = y0 + 60 + i * 66;
      g.fillStyle(0x06191b, 0.6);
      g.fillRoundedRect(x0 + 30, y, W - 60, 58, 14);
      const kind = rm.match ? `Maç${rm.table ? ` · ${rm.table}` : ''}` : 'Oda';
      body.add(txt(scene, x0 + 50, y + 8, `${rm.code} · ${kind} · El ${rm.round}/${rm.total} · ${rm.contract}`, 17, '#fff', 900));
      body.add(txt(scene, x0 + 50, y + 33, roomPlayers(rm), 14, UI.muted, 800));
      const z = scene.add.zone(x0 + W / 2, y + 29, W - 60, 58).setInteractive({ useHandCursor: true });
      body.add(z);
      pressable(z, () => {
        close();
        sfx.select();
        scene.scene.start('spectate', { code: rm.code });
      });
      body.add(txt(scene, x0 + W - 54, y + 29, 'İzle ›', 17, UI.goldHex, 900).setOrigin(1, 0.5));
    });
  };
  c.add(new Button(scene, cx, y0 + H - 46, 220, 54, 'Yenile', () => void load(), UI.slate, 18));
  popIn(scene, c);
  await load();
}

function roomPlayers(rm: RoomSummary): string {
  return rm.players.map((p) => `${p.human ? (p.online ? '●' : '○') : '·'} ${p.name}${p.human ? '' : ' (bot)'} (${p.score})`).join('   ');
}
