import Phaser from 'phaser';
import { RoomSummary, normalizeCode, testerPassOk } from '@kut/core';
import { testerRooms } from '../account';
import { GAME_H, GAME_W, UI } from '../layout';
import { BADGES, KP, TESTER_KP, TIERED_BADGES, TIER_NAMES, profile, saveProfile, tierState } from '../profile';
import { sfx } from '../sfx';
import { Button } from './Button';
import { promptText } from './htmlPrompt';
import { icon } from './icons';
import { BadgeIcon, badgeIcon } from './badgeIcons';
import { header, onTap, panel, popIn, popOut, pressable, txt } from './text';
import { showNotice } from './notice';

/**
 * Test oyuncusu araçları (Ayarlar'daki gizli düğme; yalnız test oyuncularına görünür, şifreli).
 * Şifre cihazda tutulmaz; bu oturum boyunca bellekte kalır (izleme bağlantısı sunucuda yeniden doğrular).
 */
let sessionPass: string | null = null;

export function testerPass(): string | null {
  return sessionPass;
}

/**
 * Şifreyi sor (oturumda bir kez). 'ok': açıldı · 'wrong': yanlış şifre · 'cancel': İptal, boş bırakıp
 * kapatma ya da yetki yok (§50 T1: iptalde uyarı yok, şifre denetlenmez).
 */
export async function unlockTesterTools(): Promise<'ok' | 'wrong' | 'cancel'> {
  if (!profile().tester) return 'cancel';
  if (sessionPass) return 'ok';
  const v = await promptText({ title: 'TEST ARAÇLARI', note: 'Test oyuncusu şifresi', placeholder: 'Şifre', maxLength: 32, okLabel: 'Aç', password: true });
  if (!v) return 'cancel';
  if (!(await testerPassOk(v))) {
    sfx.error();
    return 'wrong';
  }
  sessionPass = v;
  return 'ok';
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
  const close = () => popOut(scene, c);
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
      showNotice(scene, 'success', `+${TESTER_KP.toLocaleString('tr')} ${KP} eklendi`);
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

/** İzleme listesinin sekmesi (pencere kapanıp açılınca hatırlanır). */
let roomTab: 'match' | 'friend' | null = null;
const ROOM_LIST_REFRESH_MS = 5000;
const ROOM_ROWS = 6;

/**
 * Odaları gizlice izle (§28 A): Online maçlar / Arkadaş odaları sekmeleri, bekleyen odalar da
 * listelenir; satıra dokununca izlenir. Liste boş olsa bile oda koduyla doğrudan izlenebilir.
 * Pencere açıkken liste 5 sn'de bir yenilenir.
 */
async function showRoomList(scene: Phaser.Scene) {
  const pass = sessionPass;
  if (!pass) return;
  const W = 960;
  const H = 620;
  const { c, x0, y0, close } = sheet(scene, 'ODALARI İZLE', W, H, 1300);
  const cx = GAME_W / 2;
  const watch = (code: string) => {
    close();
    sfx.select();
    scene.scene.start('spectate', { code });
  };
  let rooms: RoomSummary[] = [];
  let error = '';
  let loaded = false;
  // sekmeler ve "Kodla İzle"
  const tabMatch = new Button(scene, x0 + 160, y0 + 66, 250, 50, '', () => pick('match'), UI.slate, 16);
  const tabFriend = new Button(scene, x0 + 420, y0 + 66, 250, 50, '', () => pick('friend'), UI.slate, 16);
  c.add([tabMatch, tabFriend]);
  c.add(
    new Button(scene, x0 + W - 140, y0 + 66, 220, 50, 'Kodla İzle', async () => {
      const v = await promptText({ title: 'ODA KODU', note: 'Listede olmasa da izlenir.', placeholder: 'ABCD', maxLength: 4, upper: true, okLabel: 'İzle' });
      const code = v ? normalizeCode(v) : '';
      if (code.length === 4 && c.active) watch(code);
    }, 0x8a55ec, 16).setIcon(icon('edit'), 22),
  );
  const body = scene.add.container(0, 0);
  c.add(body);
  const foot = txt(scene, x0 + 40, y0 + H - 46, '', 14, UI.muted, 800).setOrigin(0, 0.5);
  c.add(foot);
  const pick = (t: 'match' | 'friend') => {
    roomTab = t;
    sfx.select();
    paint();
  };
  const paint = () => {
    if (!body.active) return;
    const match = rooms.filter((r) => r.match);
    const friend = rooms.filter((r) => !r.match);
    const tab = roomTab ?? (match.length || !friend.length ? 'match' : 'friend');
    tabMatch.setLabel(`Online maçlar (${match.length})`).setSelected(tab === 'match', UI.slate);
    tabFriend.setLabel(`Arkadaş odaları (${friend.length})`).setSelected(tab === 'friend', UI.slate);
    body.removeAll(true);
    const list = tab === 'match' ? match : friend;
    const msg = !loaded ? 'Yükleniyor…' : error || (list.length ? '' : tab === 'match' ? 'Şu an online maç yok.' : 'Şu an açık arkadaş odası yok.');
    if (msg) body.add(txt(scene, cx, y0 + 150, msg, 18, error ? UI.redHex : UI.muted, 800).setOrigin(0.5));
    const g = scene.add.graphics();
    body.add(g);
    list.slice(0, ROOM_ROWS).forEach((rm, i) => {
      const y = y0 + 106 + i * 70;
      const waiting = rm.status === 'waiting';
      g.fillStyle(0x06191b, 0.6);
      g.fillRoundedRect(x0 + 30, y, W - 60, 62, 14);
      body.add(txt(scene, x0 + 50, y + 31, rm.code, 24, '#fff', 900).setOrigin(0, 0.5));
      // durum rozeti
      const bw = 104;
      g.fillStyle(waiting ? UI.gold : UI.green, 1);
      g.fillRoundedRect(x0 + 140, y + 17, bw, 28, 14);
      body.add(txt(scene, x0 + 140 + bw / 2, y + 31, waiting ? 'Bekliyor' : 'Oynanıyor', 14, waiting ? '#3a2600' : '#fff', 900).setOrigin(0.5));
      body.add(txt(scene, x0 + 260, y + 9, roomDetail(rm), 16, '#fff', 900));
      body.add(txt(scene, x0 + 260, y + 35, roomPlayers(rm), 14, UI.muted, 800));
      const z = scene.add.zone(x0 + W / 2, y + 31, W - 60, 62).setInteractive({ useHandCursor: true });
      body.add(z);
      pressable(z, () => watch(rm.code));
      body.add(txt(scene, x0 + W - 54, y + 31, 'İzle ›', 17, UI.goldHex, 900).setOrigin(1, 0.5));
    });
    const more = list.length - ROOM_ROWS;
    foot.setText(`${more > 0 ? `+${more} oda daha (kodla izlenebilir) · ` : ''}Liste ${ROOM_LIST_REFRESH_MS / 1000} sn'de bir yenilenir`);
  };
  let busy = false;
  const load = async () => {
    if (busy) return;
    busy = true;
    const r = await testerRooms(pass);
    busy = false;
    if (!c.active) return;
    loaded = true;
    error = r.ok ? '' : r.message;
    if (r.ok) rooms = r.rooms;
    paint();
  };
  c.add(new Button(scene, x0 + W - 140, y0 + H - 46, 200, 52, 'Yenile', () => void load(), UI.slate, 17));
  const tick = scene.time.addEvent({ delay: ROOM_LIST_REFRESH_MS, loop: true, callback: () => void load() });
  c.once('destroy', () => tick.remove(false));
  paint();
  popIn(scene, c);
  await load();
}

/** Satırın üst yazısı: oynanan odada el/kural, bekleyen odada mod ve seçilen eller. */
function roomDetail(rm: RoomSummary): string {
  const kind = rm.match ? `Maç${rm.table ? ` · ${rm.table}` : ''}` : rm.mode === 'team' ? 'Takım' : 'Tekli';
  if (rm.status !== 'waiting') return `${kind} · El ${rm.round}/${rm.total} · ${rm.contract}`;
  const hands = rm.rules ? `Seçili ${rm.rules.length} el` : rm.ruleOrder === 'random' ? 'Rastgele kurallar' : `${rm.total} el`;
  const seated = rm.players.filter((p) => p.human).length;
  return `${kind} · ${hands} · ${seated}/4 oyuncu`;
}

function roomPlayers(rm: RoomSummary): string {
  if (rm.status === 'waiting') return rm.players.map((p) => (p.human ? `${p.online ? '●' : '○'} ${p.name}` : '· boş')).join('   ');
  return rm.players.map((p) => `${p.human ? (p.online ? '●' : '○') : '·'} ${p.name}${p.human ? '' : ' (bot)'} (${p.score})`).join('   ');
}
