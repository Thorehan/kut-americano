import type Phaser from 'phaser';
import { authStatus, loginName } from '../account';
import { UI } from '../layout';
import { profile } from '../profile';
import { Button } from './Button';
import { type AccountInfo, accountInfo, changeEmailFlow, changePasswordFlow, forgotNow, requireAccount, signOutFlow } from './login';
import { type RowSpec, settingList } from './settingRows';
import { linkedProviders, providerName } from './saglayici';
import { onTap, txt } from './text';

/**
 * Ayarlar → Hesap → "Hesabım" sayfasının içi (pencereyi ve başlığı ui/settings.ts çizer). Giriş sistemi
 * kapalıyken (authStatus 'off') kurulmaz. Kabın içinde 0,0'dan çizer; her çizimde boyunu `resize` ile bildirir. Giriş adı / oyun adı ayrımı satırların altında yazar.
 */
export function accountPanel(scene: Phaser.Scene, w: number, resize: (h: number) => void): { c: Phaser.GameObjects.Container; paint: () => void } | null {
  if (authStatus() === 'off') return null;
  const c = scene.add.container(0, 0);
  let info: AccountInfo | null | undefined; // undefined: soruluyor · null: ulaşılamadı
  let asked = 0;
  const cx = w / 2;

  const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    c.add(o);
    return o;
  };
  const message = (my: number, t: string, size: number, color: string) => add(txt(scene, cx, my, t, size, color, 800, { align: 'center', lineSpacing: 6, wordWrap: { width: w * 0.88, useAdvancedWrap: true } }).setOrigin(0.5, 0));
  const after = (p: Promise<unknown>) => void p.then(() => ask());

  const paint = () => {
    if (!c.active) return;
    c.removeAll(true);
    const st = authStatus();
    if (st === 'signedOut') {
      const top = settingList(scene, c, 0, 0, w, [{ title: 'Giriş adı', sub: 'Yalnız girişte kullanılır', right: { kind: 'status', text: loginName() ?? '—', color: UI.cream } }]);
      const t = message(top + 28, 'Oturumun kapandı', 28, UI.goldHex);
      const m = message(t.y + t.height + 12, 'Online oynamak ve ilerlemeni yedeklemek için yeniden giriş yap.\nHesabın ve ilerlemen duruyor.', 22, UI.cream);
      const by = m.y + m.height + 54;
      add(new Button(scene, cx, by, 420, 72, 'Giriş yap', () => after(requireAccount(scene)), UI.green, 26).setHitSize(430, 88));
      const l = add(txt(scene, cx, by + 86, 'Parolamı unuttum', 23, '#8fd3ff', 900).setOrigin(0.5));
      add(scene.add.graphics()).fillStyle(0x8fd3ff, 0.55).fillRect(cx - l.width / 2, by + 101, l.width, 2);
      onTap(add(scene.add.zone(cx, by + 90, Math.max(300, l.width + 40), 88).setInteractive({ useHandCursor: true })), () => after(forgotNow()));
      resize(by + 112);
      return;
    }
    if (st === 'guest') {
      const t = message(24, 'Hesabın henüz tamamlanmadı', 28, UI.goldHex);
      const m = message(t.y + t.height + 12, 'Online oynamak ve ilerlemeni her cihazda kullanmak için kısa bir kayıt yeter.', 22, UI.cream);
      add(new Button(scene, cx, m.y + m.height + 58, 420, 72, 'Hesabımı tamamla', () => after(requireAccount(scene)), UI.green, 26).setHitSize(430, 88));
      resize(m.y + m.height + 106);
      return;
    }
    const linked = linkedProviders().map(providerName);
    // yalnız Google (ileride Apple) ile kaydolan: giriş adı, e-posta ve parola yok
    const open = !loginName() && !info?.username && linked.length > 0;
    const rows: RowSpec[] = [
      open
        ? { title: `${linked.join(' ve ')} hesabı`, sub: 'Yeniden girerken aynı hesabı seç', right: { kind: 'status', text: 'Bağlı ✓', color: UI.greenHex } }
        : { title: 'Giriş adı', sub: 'Yalnız girişte kullanılır', right: { kind: 'status', text: loginName() ?? info?.username ?? '—', color: UI.cream } },
      { title: 'Oyun adı', sub: "Masada görünen adın, Profil'den değişir", right: { kind: 'status', text: profile().name, color: UI.cream } },
      ...(open ? [] : mailAndPassword()),
    ];
    const by = settingList(scene, c, 0, 0, w, rows) + 18 + 36;
    const bw = w / 2 - 8;
    add(new Button(scene, bw / 2, by, bw, 72, 'Bu cihazdan çık', () => after(signOutFlow(false)), UI.slate, 21).setHitSize(bw, 88));
    add(new Button(scene, w - bw / 2, by, bw, 72, 'Bütün cihazlardan çık', () => after(signOutFlow(true)), UI.slate, 21).setHitSize(bw, 88));
    resize(by + 36);
  };

  const mailAndPassword = (): RowSpec[] => {
    const newMail = info?.pending?.kind === 'email' ? info.pending : undefined;
    return [
      {
        title: 'E-posta',
        sub: `${info === undefined ? 'Yükleniyor…' : info === null ? 'Bağlantı yok' : (info.email ?? '—')}${newMail ? '\nKod bekleniyor' : ''}`,
        right: info ? { kind: 'button', text: newMail ? 'Kodu yaz' : 'Değiştir', run: () => after(changeEmailFlow(scene, newMail)) } : undefined,
      },
      { title: 'Parola', sub: '••••••••', right: { kind: 'button', text: 'Değiştir', run: () => after(changePasswordFlow(scene)) } },
    ];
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
