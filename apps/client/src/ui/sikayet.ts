import type Phaser from 'phaser';
import type { BildirNeden } from '@kut/core';
import { GIZLILIK_YAYINDA } from '../gizlilik';
import { GAME_H, GAME_W, UI } from '../layout';
import { type DestekSonuc, destekAcik } from '../net/destek';
import { Button } from './Button';
import { NEDENLER } from './destekPlan';
import { icon } from './icons';
import { parcaPencere } from './parcaGeri';
import { type Akis, SIRA, type SikayetHal, sikayetAkisi } from './sikayetPlan';
import { fitText, header, panel, popIn, popOut, txt } from './text';

/** Şikâyet: masada oyuncu kartının içinde, arkadaş ve istek listesinde küçük pencerede. Kurallar: sikayetPlan.ts. */

type Kap = Phaser.GameObjects.Container;
type Gonder = (neden: BildirNeden) => Promise<DestekSonuc>;

const ALINDI = 'Şikâyetin alındı';
const ALINDI_ALT = 'İncelenecek. Kimin şikâyet ettiği söylenmez.';

/** Gizlilik metni yayınlanmadan ve sunucuda ayarı açılmadan hiçbir yerde düğme çizilmez. */
export const sikayetAcik = async (): Promise<boolean> => GIZLILIK_YAYINDA && (await destekAcik()).bildir;

const yaz = (s: Phaser.Scene, c: Kap, x: number, y: number, t: string, boy: number, renk: string, genis: number, ox = 0) => c.add(fitText(txt(s, x, y, '', boy, renk, 900).setOrigin(ox, 0.5), t, genis, boy, 13, false));

const dugme = (s: Phaser.Scene, c: Kap, x: number, y: number, w: number, h: number, t: string, fn: () => void, renk: number) => {
  const b = new Button(s, x, y, w, h, t, fn, renk, 22).setHitSize(w + 8, h + 10);
  c.add(b);
  return b;
};

/** Beş neden: ikişerli, sonuncusu tam en. Gönderilirken seçilen parlak kalır, öbürleri kapanır. */
function nedenler(s: Phaser.Scene, c: Kap, x: number, y: number, w: number, h: number, a: Akis) {
  const hal = a.hal();
  const yari = (w - 10) / 2;
  SIRA.forEach((n, i) => {
    const tam = i === SIRA.length - 1;
    const b = dugme(s, c, tam ? x + w / 2 : x + yari / 2 + (i % 2) * (yari + 10), y + h / 2 + Math.floor(i / 2) * (h + 10), tam ? w : yari, h, NEDENLER.find((q) => q[0] === n)![1], () => a.sec(n), UI.slate);
    if (hal.ad === 'bekle') {
      if (hal.neden === n) b.setSelected(true, UI.slate);
      else b.setEnabled(false);
    }
  });
}

const isaret = (s: Phaser.Scene, c: Kap, x: number, y: number, ok: boolean) => {
  c.add(s.add.graphics().fillStyle(ok ? 0x2e9a5c : 0xb97a1c, 1).fillCircle(x, y, 25));
  c.add(ok ? s.add.image(x, y, icon('check')).setDisplaySize(30, 30) : txt(s, x, y, '!', 32, '#ffffff', 900).setOrigin(0.5));
};

/** Gönderilemedi: nedeni sunucudan gelir, iki satıra sarabilir. */
const hataYazi = (s: Phaser.Scene, c: Kap, x: number, y: number, w: number, mesaj: string) => {
  isaret(s, c, x + 48, y + 52, false);
  yaz(s, c, x + 88, y + 38, 'Gönderilemedi', 27, '#ffffff', w - 104);
  const t = txt(s, x + 88, y + 62, mesaj, 19, UI.cream, 800, { wordWrap: { width: w - 112 }, lineSpacing: 3 });
  // satırlar yakın boyda: son satırda tek sözcük kalmaz
  const satir = t.getWrappedText().length;
  let en = w - 112;
  while (satir > 1 && en > 120 && t.setWordWrapWidth(en - 8).getWrappedText().length === satir) en -= 8;
  c.add(t.setWordWrapWidth(en));
};

export interface KartSikayeti {
  /** Kartın sol kenarı ve düğme sırasının ortası. */
  x: number;
  y: number;
  /** Neden kutusunun yeri (görünüm vitrininin üstüne açılır). */
  kutu: { x: number; y: number; w: number; h: number };
  vitrin: Phaser.GameObjects.GameObject[];
  edildi: boolean;
  /** Kartta "İfadeleri sustur" var mı. */
  sustur: boolean;
  gonder: Gonder;
  /** Kutu açıldı ya da kapandı. */
  acildi: (acik: boolean) => void;
  /** Sonuç geldi; `kapali`: kart bu arada kapanmış. */
  sonuc: (h: SikayetHal, kapali: boolean) => void;
}

/** Masadaki oyuncu kartının "Şikâyet et" düğmesi ve kartın içinde açılan nedenler. */
export function kartSikayeti(s: Phaser.Scene, kart: Kap, o: KartSikayeti) {
  const yer = s.add.container(0, 0);
  const { x, y, w, h } = o.kutu;
  let edildi = o.edildi;
  let akis: Akis | null = null;
  const canli = () => kart.active && !kart.getData('closing');

  const kapat = () => {
    akis = null;
    ciz();
    o.acildi(false);
  };
  const ac = () => {
    const a: Akis = sikayetAkisi(o.gonder, (hal) => {
      if (hal.ad === 'gitti') edildi = true;
      if (hal.ad !== 'bekle') o.sonuc(hal, !canli() || akis !== a);
      if (canli()) ciz();
    });
    akis = a;
    ciz();
    o.acildi(true);
  };
  const dg = new Button(s, o.x + 28 + 91, o.y, 182, 56, '', () => (akis ? akis.hal().ad !== 'bekle' && kapat() : ac()), UI.slate, 17).setHitSize(190, 80);

  const ciz = () => {
    yer.removeAll(true);
    const hal = akis?.hal();
    dg.setLabel(edildi ? 'Şikâyet edildi' : 'Şikâyet et').setIcon(icon(edildi ? 'check' : 'shield'), 22);
    dg.setSelected(!!hal && !edildi, UI.slate).setEnabled(!edildi);
    for (const v of o.vitrin) (v as Phaser.GameObjects.Image).setVisible(!hal);
    if (!akis || !hal) return;
    const g = s.add.graphics();
    g.fillStyle(0x0a2023, 1).fillRoundedRect(x, y, w, h, 20);
    g.lineStyle(3, UI.gold, 1).strokeRoundedRect(x + 1.5, y + 1.5, w - 3, h - 3, 19);
    yer.add(g);
    if (hal.ad === 'sec' || hal.ad === 'bekle') {
      yaz(s, yer, x + 18, y + 27, 'Neden?', 25, UI.goldHex, 200);
      yaz(s, yer, x + w - 18, y + 27, hal.ad === 'sec' ? 'Dokununca gönderilir' : 'Gönderiliyor', 19, UI.muted, 260, 1);
      nedenler(s, yer, x + 14, y + 50, w - 28, 70, akis);
    } else if (hal.ad === 'gitti') {
      isaret(s, yer, x + 48, y + 52, true);
      yaz(s, yer, x + 88, y + 40, ALINDI, 27, '#ffffff', w - 118);
      yaz(s, yer, x + 88, y + 70, ALINDI_ALT, 18, UI.cream, w - 104);
      if (o.sustur) {
        yer.add(s.add.graphics().fillStyle(0x16363a, 1).fillRoundedRect(x + 14, y + 106, w - 28, 72, 14));
        yer.add(s.add.image(x + 46, y + 142, icon('mute')).setDisplaySize(28, 28));
        yaz(s, yer, x + 74, y + 131, 'İfadelerini görmek istemezsen', 18, '#ffffff', w - 98);
        yaz(s, yer, x + 74, y + 155, 'aşağıdaki "İfadeleri sustur"a dokun.', 18, UI.cream, w - 98);
      }
      dugme(s, yer, x + w / 2, y + 234, w - 28, 72, 'Tamam', kapat, UI.green);
    } else {
      hataYazi(s, yer, x, y, w, hal.mesaj);
      const bw = (w - 38) / 2;
      dugme(s, yer, x + 14 + bw / 2, y + 234, bw, 72, 'Vazgeç', kapat, UI.slate);
      dugme(s, yer, x + w - 14 - bw / 2, y + 234, bw, 72, 'Yeniden dene', akis.yeniden, UI.green);
    }
  };
  ciz();
  kart.add([dg, yer]);
}

/** Arkadaş ve istek listesinde: aynı nedenler küçük pencerede; alınınca engellemek de önerilir. */
export function sikayetPenceresi(s: Phaser.Scene, o: { depth: number; ad: string; gonder: Gonder; engelle: () => void }) {
  const kok = s.add.container(0, 0).setDepth(o.depth);
  kok.add(s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.5).setOrigin(0).setInteractive());
  const yer = s.add.container(0, 0);
  kok.add(yer);
  const canli = () => kok.active && !kok.getData('closing');
  const kapat = (sonra?: () => void) => {
    birak();
    popOut(s, kok, sonra);
  };
  const birak = parcaPencere(s, () => kapat());
  kok.once('destroy', birak);
  const w = 640;
  const x = GAME_W / 2 - w / 2;

  const ciz = () => {
    if (!canli()) return;
    yer.removeAll(true);
    const hal = akis.hal();
    const secim = hal.ad === 'sec' || hal.ad === 'bekle';
    const h = secim ? 444 : 306;
    const y = GAME_H / 2 - h / 2 + 10;
    const g = s.add.graphics();
    panel(g, x, y, w, h, 22, UI.panel, 0.99, UI.gold, 1);
    yer.add([g, header(s, GAME_W / 2, y, 'ŞİKÂYET ET')]);
    if (secim) {
      yaz(s, yer, x + 30, y + 58, o.ad, 27, '#ffffff', 330);
      yaz(s, yer, x + w - 30, y + 58, hal.ad === 'sec' ? 'Dokununca gönderilir' : 'Gönderiliyor', 19, UI.muted, 240, 1);
      nedenler(s, yer, x + 28, y + 88, w - 56, 72, akis);
      dugme(s, yer, GAME_W / 2, y + h - 58, 260, 68, 'Vazgeç', () => kapat(), UI.slate).setEnabled(hal.ad === 'sec');
      return;
    }
    const sol = x + 28 + 141;
    const sag = x + w - 28 - 141;
    if (hal.ad === 'gitti') {
      isaret(s, yer, x + 60, y + 86, true);
      yaz(s, yer, x + 104, y + 72, ALINDI, 27, '#ffffff', 490);
      yaz(s, yer, x + 104, y + 104, ALINDI_ALT, 19, UI.cream, 490);
      yaz(s, yer, GAME_W / 2, y + 160, 'İstersen bu oyuncuyu engelleyebilirsin.', 19, UI.muted, 560, 0.5);
      dugme(s, yer, sol, y + 236, 282, 72, 'Engelle', () => kapat(o.engelle), UI.red);
      dugme(s, yer, sag, y + 236, 282, 72, 'Tamam', () => kapat(), UI.green);
    } else if (hal.ad === 'hata') {
      hataYazi(s, yer, x + 12, y + 34, w - 24, hal.mesaj);
      dugme(s, yer, sol, y + 236, 282, 72, 'Vazgeç', () => kapat(), UI.slate);
      dugme(s, yer, sag, y + 236, 282, 72, 'Yeniden dene', akis.yeniden, UI.green);
    }
  };
  const akis = sikayetAkisi(o.gonder, ciz);
  ciz();
  popIn(s, kok);
}
