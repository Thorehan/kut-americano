import Phaser from 'phaser';
import { authStatus, loginName } from '../account';
import { UI } from '../layout';
import { profile } from '../profile';
import { Button } from './Button';
import { type AccountInfo, accountInfo, changeEmailFlow, changePasswordFlow, forgotNow, requireAccount, signOutFlow } from './login';
import { fitText, header, onTap, panel, txt } from './text';

/**
 * Ayarlar'ın yanındaki "HESABIM" paneli (x 884, y 71, 380×578). Ayarlar'daki hiçbir şey oynamaz; giriş sistemi
 * kapalıyken (authStatus 'off') panel hiç kurulmaz. Giriş adı / oyun adı ayrımı satırların başlığında yazar.
 */
const X = 884;
const Y = 71;
const W = 380;
const H = 578;
const PAD = 28;
const ROW_H = 66;
const ROW_STEP = 76;

export function accountPanel(scene: Phaser.Scene): { c: Phaser.GameObjects.Container; paint: () => void } | null {
  if (authStatus() === 'off') return null;
  const c = scene.add.container(0, 0);
  let info: AccountInfo | null | undefined; // undefined: soruluyor · null: ulaşılamadı
  let asked = 0;
  const cx = X + W / 2;
  const iw = W - PAD * 2;

  const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    c.add(o);
    return o;
  };
  const link = (y: number, t: string, run: () => void) => {
    const l = add(txt(scene, cx, y, t, 15, '#8fd3ff', 900).setOrigin(0.5));
    add(scene.add.graphics()).fillStyle(0x8fd3ff, 0.55).fillRect(cx - l.width / 2, y + 10, l.width, 1.5);
    onTap(add(scene.add.zone(cx, y, Math.max(200, l.width + 24), 44).setInteractive({ useHandCursor: true })), run);
  };

  /** Bilgi satırı: küçük başlık + değer; sağda düğme ya da not. Uzun değer küçülür, yetmezse alt satıra iner (kısaltılmaz). */
  const row = (y: number, title: string, value: string, right?: { button: string; run: () => void } | { note: string }, color: string = UI.cream) => {
    add(scene.add.graphics()).fillStyle(0x06191b, 0.55).fillRoundedRect(X + PAD, y, iw, ROW_H, 12);
    let room = iw - 28;
    if (right && 'button' in right) {
      const bw = 92;
      add(new Button(scene, X + W - PAD - 12 - bw / 2, y + ROW_H / 2, bw, 42, right.button, right.run, UI.slate, 15)).setHitSize(bw + 16, 64);
      room -= bw + 10;
    } else if (right) {
      const n = add(txt(scene, X + W - PAD - 14, y + ROW_H / 2, right.note, 13, UI.goldHex, 800, { align: 'right' }).setOrigin(1, 0.5));
      room -= n.width + 12;
    }
    const head = add(txt(scene, X + PAD + 14, y + 10, title, 13, UI.muted, 800));
    if (head.width > room) head.setWordWrapWidth(room);
    const v = add(txt(scene, X + PAD + 14, y + 10 + head.height, '', 17, color, 900));
    fitText(v, value, room, 17, 13, false);
    if (v.width > room) v.setWordWrapWidth(room, true);
  };

  const message = (y: number, t: string, size = 16, color: string = UI.cream) => add(txt(scene, cx, y, t, size, color, 800, { align: 'center', lineSpacing: 5, wordWrap: { width: iw } }).setOrigin(0.5, 0));

  const after = (p: Promise<unknown>) => void p.then(() => ask());

  const paint = () => {
    if (!c.active) return;
    c.removeAll(true);
    const g = add(scene.add.graphics());
    panel(g, X, Y, W, H, 22, UI.panel, 0.98, UI.stroke, 1);
    add(header(scene, cx, Y, 'HESABIM'));
    const st = authStatus();
    if (st === 'signedOut') {
      const t = message(136, 'Oturumun kapandı', 20, UI.goldHex);
      const m = message(t.y + t.height + 12, 'Online oynamak ve ilerlemeni yedeklemek için yeniden giriş yap. Hesabın ve ilerlemen duruyor.');
      const y = m.y + m.height + 18;
      row(y, 'Giriş adı', loginName() ?? '—');
      add(new Button(scene, cx, y + ROW_H + 46, iw, 56, 'Giriş yap', () => after(requireAccount(scene)), UI.green, 19));
      link(y + ROW_H + 106, 'Parolamı unuttum', () => after(forgotNow()));
      return;
    }
    if (st === 'guest') {
      const t = message(136, 'Hesabın henüz tamamlanmadı', 20, UI.goldHex);
      const m = message(t.y + t.height + 12, 'Online oynamak ve ilerlemeni her cihazda kullanmak için kısa bir kayıt yeter.');
      add(new Button(scene, cx, m.y + m.height + 52, iw, 56, 'Hesabımı tamamla', () => after(requireAccount(scene)), UI.green, 19));
      return;
    }
    const y0 = Y + 40;
    row(y0, 'Giriş adı · yalnız giriş için', loginName() ?? info?.username ?? '—');
    row(y0 + ROW_STEP, 'Oyun adı · masada görünen', profile().name, { note: "Profil'den\ndeğişir" });
    const newMail = info?.pending?.kind === 'email' ? info.pending : undefined;
    row(
      y0 + ROW_STEP * 2,
      newMail ? 'E-posta · kod bekleniyor' : 'E-posta',
      info === undefined ? 'Yükleniyor…' : info === null ? 'Bağlantı yok' : (info.email ?? '—'),
      info ? { button: newMail ? 'Kodu yaz' : 'Değiştir', run: () => after(changeEmailFlow(scene, newMail)) } : undefined,
      info ? UI.cream : UI.muted,
    );
    row(y0 + ROW_STEP * 3, 'Parola', '••••••••', { button: 'Değiştir', run: () => after(changePasswordFlow(scene)) });
    const y = y0 + ROW_STEP * 4;
    add(new Button(scene, cx, y + 32, iw, 52, 'Bu cihazdan çık', () => after(signOutFlow(false)), UI.slate, 18));
    link(y + 86, 'Bütün cihazlardan çık', () => after(signOutFlow(true)));
    message(y + 118, 'Hesabı silmek parolanı ister.', 15, UI.muted);
  };

  /** E-posta ve bekleyen kod sunucudan sorulur (cihazda saklanmaz). */
  const ask = () => {
    paint();
    if (authStatus() !== 'registered') return;
    const n = ++asked;
    void accountInfo().then((r) => {
      if (n !== asked || !c.active) return;
      info = r ?? (info || null);
      paint();
    });
  };
  ask();
  return { c, paint: ask };
}
