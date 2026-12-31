import Phaser from 'phaser';
import { GAME_W, UI } from '../layout';
import { type SurenYanit, connection } from '../net/connection';
import { tableName } from '../net/economy';
import { isOffline, onOfflineChange } from '../net/online';
import { onSuren, surenBaskaSekmede, surenKayit } from '../net/surenOyun';
import { DAVET_H, DAVET_Y } from '../view/davetKarti';
import { EL_TAZE_MS, type KartHali, type SurenBilgi, kartHali, kartMetni, kayitBilgisi, surenSatiri, yeniMacSorulur } from '../view/surenKart';
import { type Dugme, oyunPenceresi } from './baskaSekme';
import { Button } from './Button';
import { icon } from './icons';
import { netYok } from './internetsiz';
import { showNotice } from './notice';
import { fitText, popIn, popOut, txt } from './text';
import { decorative } from './tokens';

const GRI = 0x5d6f70;

/** Küçük masa: ahşap kenar, çuha, ortada bir taş. */
function masaIsareti(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number) {
  g.fillStyle(0x7a4421, 1).fillRoundedRect(x - 27 * k, y - 19 * k, 54 * k, 38 * k, 11 * k);
  g.fillStyle(0x2f9a5c, 1).fillRoundedRect(x - 22 * k, y - 14 * k, 44 * k, 28 * k, 7 * k);
  g.fillStyle(0xd9cba6, 1).fillRoundedRect(x - 7 * k, y - 8 * k, 14 * k, 19 * k, 3 * k);
  g.fillStyle(0xfff8e7, 1).fillRoundedRect(x - 7 * k, y - 10 * k, 14 * k, 18 * k, 3 * k);
  g.fillStyle(0xd23c32, 1).fillCircle(x, y - k, 3 * k);
}

/** Menüdeki "Süren oyunun var" kartı; oda çağrısı kartının yerinde ve boyunda. Kapatma düğmesi yoktur. */
function surenKarti(scene: Phaser.Scene, hal: KartHali, bilgi: SurenBilgi, onDugme: () => void): Phaser.GameObjects.Container {
  const w = 620;
  const h = DAVET_H;
  const x0 = GAME_W / 2 - w / 2;
  const y0 = DAVET_Y;
  const gri = hal === 'netyok';
  const m = kartMetni(hal, bilgi);
  const c = scene.add.container(0, 0).setDepth(6).setName('suren-kart');
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x0, y0 + 6, w, h, 22);
  g.fillStyle(0x0c2c21, 0.98).fillRoundedRect(x0, y0, w, h, 22);
  g.lineStyle(3, gri ? GRI : UI.gold, 1).strokeRoundedRect(x0, y0, w, h, 22);
  masaIsareti(g, x0 + 54, y0 + h / 2, 1.15);
  const yaziX = x0 + 104;
  const yaziW = w - 104 - 210 - 14;
  const baslik = fitText(txt(scene, yaziX, y0 + 14, '', 23, '#ffffff', 900), m.baslik, yaziW, 23, 18);
  const alt = fitText(txt(scene, yaziX, y0 + 49, '', 17, UI.muted, 800), m.alt, yaziW, 17, 13);
  const dugme = new Button(scene, x0 + w - 113, y0 + h / 2, 194, 60, m.dugme, onDugme, gri ? GRI : hal === 'baska' ? UI.blue : UI.green, 21)
    .setIcon(icon('play'), 22)
    .setHitSize(200, 88);
  c.add([g, baslik, alt, dugme]);
  if (gri) for (const o of [g, baslik, alt, dugme]) o.setAlpha(0.75);
  return c;
}

/** Yeni maça ya da odaya girmeden önceki soru; × ile vazgeçilir. Seçilen iş pencere kalkarken başlar. */
function yeniMacSorusu(scene: Phaser.Scene, bilgi: SurenBilgi, depth: number, o: { don: () => void; yeni: Dugme }) {
  const kapat = (sonra?: () => void) => {
    if (!c.active || c.getData('closing')) return;
    popOut(scene, c);
    sonra?.();
  };
  const { c, x0, y0, w } = oyunPenceresi(scene, depth, 'SÜREN OYUNUN VAR', 360, { yazi: 'Oyuna Dön', bas: () => kapat(o.don) }, { yazi: o.yeni.yazi, bas: () => kapat(o.yeni.bas) });
  c.setName('suren-soru');
  c.add(fitText(txt(scene, GAME_W / 2, y0 + 84, '', 19, UI.muted, 900).setOrigin(0.5), surenSatiri(bilgi), w - 72, 19, 15));
  c.add(txt(scene, GAME_W / 2, y0 + 122, 'Yeni maça girersen', 22, UI.cream, 900).setOrigin(0.5));
  c.add(txt(scene, GAME_W / 2, y0 + 154, 'bu oyuna bir daha dönemezsin', 22, UI.cream, 900).setOrigin(0.5));
  c.add(new Button(scene, x0 + w - 34, y0 + 36, 48, 48, '', () => kapat(), UI.slate).setIcon(icon('close'), 20).setHitSize(88, 88));
  popIn(scene, c);
  return { c, kapat: () => kapat() };
}

/** Sunucunun son yanıtı, hangi koltuk için ve ne zaman; ekranlar arasında ortak. */
let son: { token: string; durum: SurenYanit['durum']; at: number } | null = null;
/** Uygulama sık sık öne gelirse arka arkaya sorulmaz: her soru odayı uyandırır. */
const ARA_MS = 15_000;

function durum() {
  const kayit = surenKayit();
  const yanit = kayit && son?.token === kayit.token ? son : null;
  const baska = surenBaskaSekmede();
  const elTaze = baska || (yanit?.durum === 'suruyor' && Date.now() - yanit.at < EL_TAZE_MS);
  return { kayit, yanit: yanit?.durum, baska, bilgi: kayit && kayitBilgisi(kayit, tableName, elTaze) };
}

/** Süren oyun kartını menüde gösterir. Sunucuya menü açılınca, uygulama öne gelince ve internet dönünce sorulur. */
export class SurenIzle {
  kart: Phaser.GameObjects.Container | null = null;
  private hal: KartHali | null = null;
  private soruluyor = false;
  private acik = true;

  constructor(
    private scene: Phaser.Scene,
    private don: () => void,
  ) {
    const one = () => void (document.visibilityState === 'visible' && this.sor());
    document.addEventListener('visibilitychange', one);
    const birak = [
      onSuren(() => this.tazele()),
      onOfflineChange((off) => {
        this.tazele();
        if (!off) this.sor(true);
      }),
      () => document.removeEventListener('visibilitychange', one),
    ];
    scene.time.addEvent({ delay: 5000, loop: true, callback: () => this.tazele() }); // "başka sekmede" işareti ve el eskir
    scene.events.once('shutdown', () => {
      this.acik = false;
      birak.forEach((f) => f());
      this.kart = null;
    });
    this.tazele();
    this.sor(true);
  }

  private sor(hemen = false) {
    const k = surenKayit();
    if (!k || this.soruluyor || isOffline()) return;
    if (!hemen && son?.token === k.token && son.durum !== 'ulasilamadi' && Date.now() - son.at < ARA_MS) return;
    this.soruluyor = true;
    const gorundu = !!this.kart?.active && this.hal !== 'baska'; // yanıt kaydı silince kart hemen kalkar
    void connection.surenSor().then((y) => {
      this.soruluyor = false;
      son = { token: k.token, durum: y.durum, at: Date.now() };
      if (!this.acik) return;
      this.tazele();
      if (gorundu && (y.durum === 'bitti' || y.durum === 'yok')) showNotice(this.scene, 'info', 'Oyun sen yokken bitti');
    });
  }

  private tazele() {
    if (!this.acik) return;
    const d = durum();
    const hal = kartHali({ ...d, offline: isOffline() });
    const key = hal && d.bilgi ? Object.values(kartMetni(hal, d.bilgi)).join('|') + hal : '';
    if (key === (this.kart?.getData('key') ?? '')) return;
    const yeni = !this.kart;
    this.kart?.destroy();
    this.kart = null;
    this.hal = hal;
    if (!hal || !d.bilgi) return;
    this.kart = surenKarti(this.scene, hal, d.bilgi, () => void (netYok(this.scene) || this.don())).setData('key', key);
    if (yeni && decorative()) {
      this.kart.setAlpha(0);
      this.scene.tweens.add({ targets: this.kart, alpha: 1, duration: 220 });
    }
  }
}

/**
 * Yeni maça ya da odaya girmeden önce: süren oyun varsa sorar, yoksa `yeni.bas` hemen çalışır. Dönen işlev açık soruyu
 * kapatır (geri tuşu); soru açılmadıysa null.
 */
export function yeniMactanOnce(scene: Phaser.Scene, depth: number, yeni: Dugme, don: () => void): (() => boolean) | null {
  const d = durum();
  if (!d.bilgi || !yeniMacSorulur(d)) {
    yeni.bas();
    return null;
  }
  const w = yeniMacSorusu(scene, d.bilgi, depth, { don, yeni });
  return () => {
    if (!w.c.active || w.c.getData('closing')) return false;
    w.kapat();
    return true;
  };
}
