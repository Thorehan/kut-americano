import type Phaser from 'phaser';
import { authStatus, loginName } from '../account';
import { UI } from '../layout';
import { profile } from '../profile';
import { Button } from './Button';
import { type AccountInfo, accountInfo, changeEmailFlow, changePasswordFlow, forgotNow, requireAccount, signOutFlow } from './login';
import { RowSpec, settingRow } from './settingRows';
import { linkedProviders, providerName } from './saglayici';
import { onTap, txt } from './text';

/**
 * Ayarlar → Hesap → "Hesabım" sayfasının içi (pencereyi ve başlığı ui/settings.ts çizer). Giriş sistemi
 * kapalıyken (authStatus 'off') kurulmaz. Giriş adı / oyun adı ayrımı satırların altında yazar.
 */
const ROW_H = 86;
const ROW_GAP = 8;

export function accountPanel(scene: Phaser.Scene, x: number, y: number, w: number): { c: Phaser.GameObjects.Container; paint: () => void } | null {
  if (authStatus() === 'off') return null;
  const c = scene.add.container(0, 0);
  let info: AccountInfo | null | undefined; // undefined: soruluyor · null: ulaşılamadı
  let asked = 0;
  const cx = x + w / 2;

  const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    c.add(o);
    return o;
  };
  const row = (i: number, r: RowSpec) => settingRow(scene, c, x, y + i * (ROW_H + ROW_GAP), w, ROW_H, r);
  const message = (my: number, t: string, size: number, color: string) => add(txt(scene, cx, my, t, size, color, 800, { align: 'center', lineSpacing: 6, wordWrap: { width: w * 0.8, useAdvancedWrap: true } }).setOrigin(0.5, 0));
  const after = (p: Promise<unknown>) => void p.then(() => ask());

  const paint = () => {
    if (!c.active) return;
    c.removeAll(true);
    const st = authStatus();
    if (st === 'signedOut') {
      row(0, { title: 'Giriş adı', sub: 'Yalnız girişte kullanılır', right: { kind: 'status', text: loginName() ?? '—', color: UI.cream } });
      const t = message(y + 122, 'Oturumun kapandı', 28, UI.goldHex);
      const m = message(t.y + t.height + 12, 'Online oynamak ve ilerlemeni yedeklemek için yeniden giriş yap.\nHesabın ve ilerlemen duruyor.', 22, UI.cream);
      const by = m.y + m.height + 60;
      add(new Button(scene, cx, by, 420, 66, 'Giriş yap', () => after(requireAccount(scene)), UI.green, 24).setHitSize(430, 88));
      const l = add(txt(scene, cx, by + 86, 'Parolamı unuttum', 21, '#8fd3ff', 900).setOrigin(0.5));
      add(scene.add.graphics()).fillStyle(0x8fd3ff, 0.55).fillRect(cx - l.width / 2, by + 101, l.width, 2);
      onTap(add(scene.add.zone(cx, by + 90, Math.max(300, l.width + 40), 88).setInteractive({ useHandCursor: true })), () => after(forgotNow()));
      return;
    }
    if (st === 'guest') {
      const t = message(y + 80, 'Hesabın henüz tamamlanmadı', 28, UI.goldHex);
      const m = message(t.y + t.height + 12, 'Online oynamak ve ilerlemeni her cihazda kullanmak için kısa bir kayıt yeter.', 22, UI.cream);
      add(new Button(scene, cx, m.y + m.height + 64, 420, 66, 'Hesabımı tamamla', () => after(requireAccount(scene)), UI.green, 24).setHitSize(430, 88));
      return;
    }
    const linked = linkedProviders().map(providerName);
    // yalnız Google (ileride Apple) ile kaydolan: giriş adı, e-posta ve parola yok
    const open = !loginName() && !info?.username && linked.length > 0;
    if (open) row(0, { title: `${linked.join(' ve ')} hesabı`, sub: 'Yeniden girerken aynı hesabı seç', right: { kind: 'status', text: 'Bağlı ✓', color: UI.greenHex } });
    else row(0, { title: 'Giriş adı', sub: 'Yalnız girişte kullanılır', right: { kind: 'status', text: loginName() ?? info?.username ?? '—', color: UI.cream } });
    row(1, { title: 'Oyun adı', sub: "Masada görünen adın, Profil'den değişir", right: { kind: 'status', text: profile().name, color: UI.cream } });
    if (!open) mailAndPassword();
    const by = y + (open ? 2 : 4) * (ROW_H + ROW_GAP) + 48;
    const bw = w / 2 - 8;
    add(new Button(scene, x + bw / 2, by, bw, 66, 'Bu cihazdan çık', () => after(signOutFlow(false)), UI.slate, 22).setHitSize(bw, 88));
    add(new Button(scene, x + w - bw / 2, by, bw, 66, 'Bütün cihazlardan çık', () => after(signOutFlow(true)), UI.slate, 22).setHitSize(bw, 88));
  };

  const mailAndPassword = () => {
    const newMail = info?.pending?.kind === 'email' ? info.pending : undefined;
    row(2, {
      title: newMail ? 'E-posta · kod bekleniyor' : 'E-posta',
      sub: info === undefined ? 'Yükleniyor…' : info === null ? 'Bağlantı yok' : (info.email ?? '—'),
      right: info ? { kind: 'button', text: newMail ? 'Kodu yaz' : 'Değiştir', run: () => after(changeEmailFlow(scene, newMail)) } : undefined,
    });
    row(3, { title: 'Parola', sub: '••••••••', right: { kind: 'button', text: 'Değiştir', run: () => after(changePasswordFlow(scene)) } });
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
