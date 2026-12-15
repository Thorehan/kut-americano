import Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { retryDroppedSession, sessionDropped, shortAccountId, startFreshAccount } from '../account';
import { Button } from './Button';
import { header, onTap, panel, popIn, popOut, txt } from './text';
import { icon } from './icons';
import { showNotice } from './notice';

/**
 * N40: OTURUM DÜŞTÜ. Sunucu bu cihazdaki hesabı tanımadı (401); account.ts jetonu silmez, yedekler ve
 * yeni hesabı sessizce açmaz. Bu pencere oyuncuya ne olduğunu söyler ve kararı ona bırakır:
 * "Yeniden dene" (geçici sorun olabilir) ya da "Yeni hesapla devam et" (son onaylı).
 * Engellemez (köşeden kapanır) ama kaçırılmaz: durum sürdükçe menüye her dönüşte yeniden çıkar,
 * Ayarlar'daki bulut yedeği satırı da durumu yazar. Çevrimdışıyken çıkmaz (yalnız 401). Masada çıkmaz.
 */
export function showSessionDropped(scene: Phaser.Scene, onDone?: () => void): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(1300);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  c.add(dim);
  const w = 760;
  const h = 360;
  const x0 = GAME_W / 2 - w / 2;
  const y0 = 180;
  const g = scene.add.graphics();
  panel(g, x0, y0, w, h, 24, UI.panel, 0.99, UI.amber, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, 'HESABINA ULAŞILAMADI', UI.amber));
  const id = shortAccountId() ?? '';
  c.add(txt(scene, GAME_W / 2, y0 + 62, `Bu cihazdaki hesabına${id ? ` (${id})` : ''} ulaşılamadı.`, 21, UI.cream, 900).setOrigin(0.5, 0));
  c.add(txt(scene, GAME_W / 2, y0 + 98, 'İlerlemen bu cihazda duruyor ama şu an yedeklenmiyor.', 18, UI.cream, 800).setOrigin(0.5, 0));
  c.add(txt(scene, GAME_W / 2, y0 + 130, 'Geçici bir sorunsa "Yeniden dene" düzeltir.', 16, UI.muted, 800).setOrigin(0.5, 0));
  const status = txt(scene, GAME_W / 2, y0 + 196, '', 17, UI.muted, 800).setOrigin(0.5);
  c.add(status);
  let busy = false;

  const close = () => popOut(scene, c, () => onDone?.());
  c.add(new Button(scene, x0 + w - 10, y0 + 10, 46, 46, '', close, UI.slate).setIcon(icon('close'), 22).setHitSize(64, 64));

  const retry = new Button(scene, GAME_W / 2 + 166, y0 + h - 76, 300, 64, 'Yeniden dene', async () => {
    if (busy) return;
    busy = true;
    status.setText('Deneniyor…').setColor(UI.muted);
    const r = await retryDroppedSession();
    busy = false;
    if (!c.active) return;
    if (r === 'ok') {
      showNotice(scene, 'success', 'Hesabına yeniden ulaşıldı · bulut yedeği açık');
      return close();
    }
    status
      .setText(r === 'offline' ? 'Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.' : 'Sunucu bu hesabı hâlâ tanımıyor.')
      .setColor(r === 'offline' ? UI.muted : UI.redHex);
  }, UI.green, 19).setHitSize(310, 88);
  const fresh = new Button(scene, GAME_W / 2 - 166, y0 + h - 76, 300, 64, 'Yeni hesapla devam et', () => {
    if (busy) return;
    // son onay açıkken uyarı gizlenir (iki başlık üst üste görünmesin); vazgeçince geri gelir
    c.setVisible(false);
    confirmFresh(scene, id, (ok) => {
      if (!c.active) return;
      c.setVisible(true);
      if (ok) close();
      else if (ok === false) status.setText('Sunucuya ulaşılamadı. Hiçbir şey değişmedi.').setColor(UI.muted);
    });
  }, UI.slate, 19).setHitSize(310, 88);
  c.add([fresh, retry]);
  popIn(scene, c);
  return c;
}

/** Son onay: eski hesaba bu cihazdan dönülemeyeceği açıkça yazılır. */
function confirmFresh(scene: Phaser.Scene, id: string, done: (ok: boolean | null) => void) {
  const c = scene.add.container(0, 0).setDepth(1400);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive();
  c.add(dim);
  const w = 720;
  const h = 330;
  const x0 = GAME_W / 2 - w / 2;
  const y0 = 195;
  const g = scene.add.graphics();
  panel(g, x0, y0, w, h, 22, UI.panel, 0.99, UI.red, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, 'YENİ HESAP AÇILSIN MI?', UI.red));
  c.add(txt(scene, GAME_W / 2, y0 + 62, 'Bu cihaz yeni bir hesapla devam eder.', 20, UI.cream, 800).setOrigin(0.5, 0));
  c.add(txt(scene, GAME_W / 2, y0 + 96, `Eski hesaba${id ? ` (${id})` : ''} bu cihazdan bir daha dönülemez.`, 20, UI.redHex, 900).setOrigin(0.5, 0));
  c.add(txt(scene, GAME_W / 2, y0 + 138, 'Bu cihazdaki ilerlemen (KP, rozetler, kozmetikler) yeni hesaba yazılır.', 16, UI.muted, 800).setOrigin(0.5, 0));
  c.add(txt(scene, GAME_W / 2, y0 + 164, 'Oyun adın eski hesapta kayıtlı kalırsa yeni ad seçmen istenir.', 16, UI.muted, 800).setOrigin(0.5, 0));
  let busy = false;
  const close = (ok?: boolean) => popOut(scene, c, () => done(ok ?? null));
  onTap(dim, () => !busy && close());
  c.add(new Button(scene, GAME_W / 2 - 150, y0 + h - 74, 260, 64, 'Vazgeç', () => !busy && close(), UI.slate, 19).setHitSize(270, 88));
  const go = new Button(scene, GAME_W / 2 + 150, y0 + h - 74, 260, 64, 'Yeni hesap aç', async () => {
    if (busy) return;
    busy = true;
    go.setLabel('Açılıyor…');
    const ok = await startFreshAccount();
    busy = false;
    if (!c.active) return;
    if (ok) showNotice(scene, 'success', `Yeni hesap açıldı · ${shortAccountId() ?? ''}`);
    close(ok);
  }, UI.red, 19).setHitSize(270, 88);
  c.add(go);
  popIn(scene, c);
}

/** Ayarlar'daki bulut yedeği satırı için (N40): düşmüş oturumun metni. */
export function droppedSyncLine(): string | null {
  return sessionDropped() ? `Bulut yedeği durdu: hesabına ulaşılamadı · ${shortAccountId() ?? ''}` : null;
}

// ekran denetimi / tasarım görüntüsü için (yalnız geliştirme ve VITE_E2E derlemesi; __game ile aynı koşul)
if (import.meta.env.DEV || import.meta.env.VITE_E2E)
  Object.assign(((window as unknown as { __kutN40?: Record<string, unknown> }).__kutN40 ??= {}), { showSessionDropped, sessionDropped });
