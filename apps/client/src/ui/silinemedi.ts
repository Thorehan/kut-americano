import Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { forgetDevice, refreshAccount, retryDroppedSession, sessionDropped, shortAccountId, syncState } from '../account';
import { hesabiYenidenSor } from '../silSonuc';
import { Button } from './Button';
import { header, panel, popIn, popOut, txt } from './text';

/**
 * Hesap silinemedi: sunucu bu cihazdaki hesabı tanımadı. Hiçbir şey silinmemiştir ve pencere bunu söyler.
 * "Yeniden dene" hesaba ulaşırsa `tekrarSor` silmeyi baştan sorar; "Yalnız bu cihazdan sil" ikinci onaydan geçer.
 */
export function showSilinemedi(scene: Phaser.Scene, tekrarSor: () => void): Phaser.GameObjects.Container {
  const w = 760;
  const h = 370;
  const { c, y0 } = pencere(scene, 1100, w, h, 'HESAP SİLİNEMEDİ');
  const id = shortAccountId();
  c.add(txt(scene, GAME_W / 2, y0 + 58, 'Hiçbir şey silinmedi.', 21, UI.cream, 900).setOrigin(0.5, 0));
  c.add(
    txt(scene, GAME_W / 2, y0 + 94, 'Sunucu bu cihazdaki hesabı tanımıyor.\nHesap orada duruyor da olabilir, daha önce silinmiş de.', 18, UI.cream, 800, {
      align: 'center',
      lineSpacing: 4,
    }).setOrigin(0.5, 0),
  );
  c.add(txt(scene, GAME_W / 2, y0 + 158, 'Önce yeniden dene. Olmazsa hesap numaranı not al.', 16, UI.muted, 800).setOrigin(0.5, 0));
  if (id) c.add(txt(scene, GAME_W / 2, y0 + 188, `Hesap numaran: ${id}`, 20, UI.goldHex, 900).setOrigin(0.5, 0));
  const status = txt(scene, GAME_W / 2, y0 + 242, '', 16, UI.muted, 800).setOrigin(0.5);
  c.add(status);
  let busy = false;
  const by = y0 + h - 66;

  c.add(new Button(scene, GAME_W / 2 - 266, by, 170, 64, 'Vazgeç', () => !busy && popOut(scene, c), UI.slate, 19).setHitSize(178, 88));
  c.add(
    new Button(
      scene,
      GAME_W / 2 - 30,
      by,
      270,
      64,
      'Yalnız bu cihazdan sil',
      () => {
        if (busy) return;
        // onay açıkken bu pencere gizlenir (iki başlık üst üste görünmesin); vazgeçince geri gelir
        c.setVisible(false);
        const onay = cihazdanSilOnayi(scene, id, () => c.active && c.setVisible(true));
        c.once('destroy', () => onay.destroy()); // geri tuşu alttaki pencereyi kapatır: onay tek başına kalmasın
      },
      UI.red,
      19,
    ).setHitSize(278, 88),
  );
  c.add(
    new Button(
      scene,
      GAME_W / 2 + 236,
      by,
      230,
      64,
      'Yeniden dene',
      async () => {
        if (busy) return;
        busy = true;
        status.setText('Deneniyor…').setColor(UI.muted);
        const r = await hesabiYenidenSor({ sessionDropped, retryDroppedSession, refreshAccount, syncState });
        busy = false;
        if (!c.active) return;
        if (r === 'ok') return popOut(scene, c, tekrarSor);
        status
          .setText(r === 'offline' ? 'Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.' : 'Sunucu bu hesabı hâlâ tanımıyor.')
          .setColor(r === 'offline' ? UI.muted : UI.redHex);
      },
      UI.green,
      19,
    ).setHitSize(238, 88),
  );
  popIn(scene, c);
  return c;
}

/** Son onay: silinen yalnız cihazdaki kayıttır; hesap numarası bundan sonra okunamaz. */
function cihazdanSilOnayi(scene: Phaser.Scene, id: string | null, vazgec: () => void): Phaser.GameObjects.Container {
  const w = 680;
  const h = 300;
  const { c, y0 } = pencere(scene, 1200, w, h, 'BU CİHAZDAN SİLİNSİN Mİ?');
  c.add(txt(scene, GAME_W / 2, y0 + 60, 'Bu cihazdaki ilerlemen silinir, geri alınamaz.', 20, UI.cream, 900).setOrigin(0.5, 0));
  c.add(txt(scene, GAME_W / 2, y0 + 96, 'Sunucudaki hesabın silinmiş sayılmaz.', 20, UI.redHex, 900).setOrigin(0.5, 0));
  if (id) c.add(txt(scene, GAME_W / 2, y0 + 138, `Hesap numaran ${id}. Silince burada görünmez, şimdi not al.`, 16, UI.muted, 800).setOrigin(0.5, 0));
  const by = y0 + h - 66;
  let bitti = false;
  c.add(new Button(scene, GAME_W / 2 - 150, by, 260, 64, 'Vazgeç', () => !bitti && popOut(scene, c, vazgec), UI.slate, 19).setHitSize(270, 88));
  c.add(
    new Button(
      scene,
      GAME_W / 2 + 150,
      by,
      260,
      64,
      'Bu cihazdan sil',
      () => {
        if (bitti) return;
        bitti = true;
        forgetDevice();
        location.reload(); // yeni oyuncu gibi baştan başla
      },
      UI.red,
      19,
    ).setHitSize(270, 88),
  );
  popIn(scene, c);
  return c;
}

/** Ortak çatı: karartma, kırmızı çerçeveli panel, başlık şeridi. */
function pencere(scene: Phaser.Scene, depth: number, w: number, h: number, baslik: string) {
  const c = scene.add.container(0, 0).setDepth(depth);
  c.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.65).setOrigin(0).setInteractive());
  const y0 = GAME_H / 2 - h / 2;
  const g = scene.add.graphics();
  panel(g, GAME_W / 2 - w / 2, y0, w, h, 22, UI.panel, 0.99, UI.red, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, baslik, UI.red));
  return { c, y0 };
}
