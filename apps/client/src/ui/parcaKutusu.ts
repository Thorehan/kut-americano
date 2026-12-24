import Phaser from 'phaser';
import { DOKUNUS_PAYI, ilerleme } from '../alimPlan';
import { GAME_H, GAME_W, UI } from '../layout';
import { type Hata, type KutuSonuc, PARCA_GEREK, birlestirIstegi, derece, kutuAcIstegi, parcalar } from '../parca';
import { birlesPlan, kutuPlan } from '../parcaPlan';
import { isOffline } from '../net/online';
import { type Gain, KP, THEMES, type ThemeItem, type ThemeKind, equipTheme } from '../profile';
import { haptic, sfx } from '../sfx';
import { createTextures } from '../textures';
import { Button } from './Button';
import { damgaCiz, isikCizgisi } from './alimAni';
import { netYok } from './internetsiz';
import { holdKp, releaseKp } from './kpFly';
import { showNotice } from './notice';
import { DERECE, KUTU, PARCA_OLCEK, dereceEtiketi, dilimDoku, dilimKayma, dilimSil, esyaBoy, esyaDoku, kutuCiz, kuyuX, yapbozDoku } from './parcaCiz';
import { parcaPencere } from './parcaGeri';
import { fmt, showGain } from './rewards';
import { fitText, header, panel, popIn, popOut, txt } from './text';
import { HAPTIC, motionReduced } from './tokens';
import { isikDokusu } from './usta';

/**
 * Parça kutusunun iki anı (K15): kutuyu açma ve yedi parçayı birleştirme.
 * - Önce sunucuya sorulur, yanıt gelince an oynar: uygulama ortada kapansa da parça hesaptadır.
 * - Yanıt gelmezse kutu kapalı kalır, "Bağlantı gerekli" yazar.
 * - Açmadan önce içeriği belli eden hiçbir şey çizilmez; bütün kutular aynı görünür.
 * - "Animasyon: az"da sonuç doğrudan görünür.
 */

/** Menüden, pass ve günlük ödül pencerelerinden üstte; KP jetonlarının (9500) altında. */
const DERINLIK = 8600;
/** Altta mağaza kartları ya da menü yazıları varken de sonuç yazısı rahat okunsun. */
const KARARTMA = 0.88;
const KX = GAME_W / 2;
const KY = 270;

export const TUR_AD: Record<ThemeKind, string> = { rack: 'Istaka', tile: 'Taş', back: 'Taş arkası', felt: 'Masa', frame: 'Çerçeve' };

const { Cubic, Sine, Quadratic: Quad } = Phaser.Math.Easing;
const esyaBul = (id: string): ThemeItem => THEMES.find((t) => t.id === id)!;

export const HATA_YAZI: Record<Hata, string> = {
  baglanti: 'Bağlantı gerekli, kutun burada bekliyor.',
  yok: 'Bu kutu daha önce açılmış.',
  kp: `${KP} yetmiyor.`,
  hafta: 'Bu haftaki kutunu aldın. Pazartesi yenilenir.',
  dolu: 'Önce bekleyen kutularını aç.',
  bitti: 'Seyrek eşyaların hepsi sende. Yeni eşyalar gelince yeniden açılır.',
  eksik: 'Parçalar henüz tamam değil.',
  erken: 'Kutun hazır olunca eklenecek.',
  sync: 'Önceki ödüllerin kaydediliyor, biraz sonra yeniden dene.',
};

export interface KutuAcSecenek {
  id: string;
  /** Masada: 7/7 olunca birleştirme burada oynamaz, sıradaki oyunu bekletmez. */
  masada?: boolean;
  /** Pencere kapanınca bir kez; kutu açılmadıysa null. Birleştirme oynadıysa o da bitmiştir. */
  bitince?: (s: KutuSonuc | null) => void;
  /** Birleştirilen eşya için "Kullan" (verilmezse burada takılır). */
  kullan?: (t: ThemeItem) => void;
}

const KUTU_AD = 'kutu-ac';

/** Kutuyu açar; başka bir kutu açılıyorsa (7. gün kutusu ile son video aynı ana geldi) onun bitmesini bekler. */
export function kutuAcSirayla(scene: Phaser.Scene, o: KutuAcSecenek) {
  const once = scene.children.list.find((x) => x.name === KUTU_AD && x.active);
  if (once) once.once('destroy', () => scene.sys?.isActive() && scene.time.delayedCall(150, () => kutuAcSirayla(scene, o)));
  else kutuAc(scene, o);
}

export function kutuAc(scene: Phaser.Scene, o: KutuAcSecenek) {
  const az = motionReduced();
  const plan = kutuPlan(az);
  const c = scene.add.container(0, 0).setDepth(DERINLIK).setName(KUTU_AD);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, KARARTMA).setOrigin(0).setInteractive();
  c.add(dim);
  const baslik = header(scene, KX, 74, 'PARÇA KUTUSU');
  c.add(baslik);

  const kutu = kutuCiz(scene);
  kutu.c.setPosition(KX, KY);
  c.add(kutu.c);
  const not = txt(scene, KX, KY + KUTU.h / 2 + 44, 'Kapağı yana it ya da düğmeye dokun', 18, UI.cream, 800).setOrigin(0.5);
  c.add(not);

  let hal: 'bekle' | 'soruluyor' | 'aciliyor' | 'sonuc' | 'kapandi' = 'bekle';
  let sonuc: KutuSonuc | null = null;
  let kazanc: Gain | null = null;
  let bekletilen = 0;
  let saat: Phaser.Tweens.Tween | null = null;
  let bekleIsik: Phaser.GameObjects.Image | null = null;
  let bekleSaat: Phaser.Time.TimerEvent | null = null;

  const kaydiSil = parcaPencere(scene, () => (hal === 'aciliyor' ? bitir() : hal === 'soruluyor' ? undefined : kapat()));
  const kapat = (sonra?: () => void) => {
    if (hal === 'kapandi') return;
    hal = 'kapandi';
    saat?.stop();
    kaydiSil();
    const s = sonuc;
    popOut(scene, c, () => {
      if (s && s.tur !== 'biten') dilimSil(scene, esyaBul(s.esya));
      if (sonra) sonra();
      else o.bitince?.(s);
    });
  };

  // ---------------------------------------------------------------- düğmeler, kapağı itme
  const by = 560;
  const sonraB = new Button(scene, KX - 140, by, 250, 64, 'Sonra', () => kapat(), UI.slate, 21);
  const acB = new Button(scene, KX + 140, by, 250, 64, 'Kutuyu aç', () => void iste(), UI.green, 21);
  c.add([sonraB, acB]);

  const tut = scene.add.zone(KX, KY, KUTU.icW, KUTU.icH).setInteractive({ useHandCursor: true });
  c.add(tut);
  let itis: { id: number; x: number } | null = null;
  const it = (p: Phaser.Input.Pointer) => {
    if (!itis || itis.id !== p.id || hal !== 'bekle') return;
    // yanıt gelene dek kapak yalnız biraz aralanır: içi görünmeden sorulur
    kutu.kapak.setX(Phaser.Math.Clamp((p.worldX - itis.x) * 0.5, 0, 34));
  };
  const birak = (p: Phaser.Input.Pointer) => {
    if (!itis || itis.id !== p.id) return;
    const dx = p.worldX - itis.x;
    itis = null;
    if (hal !== 'bekle') return;
    if (dx > 50) void iste();
    else geriKay();
  };
  const geriKay = () => {
    if (az) kutu.kapak.setX(0);
    else scene.tweens.add({ targets: kutu.kapak, x: 0, duration: 160, ease: 'Quad.easeOut' });
  };
  tut.on('pointerdown', (p: Phaser.Input.Pointer) => {
    if (hal === 'bekle') itis = { id: p.id, x: p.worldX };
  });
  scene.input.on('pointermove', it);
  scene.input.on('pointerup', birak);
  scene.input.on('pointerupoutside', birak);
  c.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.input.off('pointermove', it);
    scene.input.off('pointerup', birak);
    scene.input.off('pointerupoutside', birak);
  });

  const bekleBitti = () => {
    bekleSaat?.remove(false);
    bekleIsik?.destroy();
    bekleIsik = null;
  };

  async function iste() {
    if (hal !== 'bekle') return;
    if (isOffline()) {
      // genel "bağlantı gelince açılır" sözü burada kutunun kendiliğinden açılacağını düşündürür
      not.setText(HATA_YAZI.baglanti);
      sfx.error();
      return geriKay();
    }
    hal = 'soruluyor';
    acB.setEnabled(false).setLabel('Açılıyor…');
    sonraB.setEnabled(false);
    // yanıt gecikirse kapağın altında ince bir ışık gezer
    bekleSaat = scene.time.delayedCall(500, () => {
      if (az || hal !== 'soruluyor') return;
      const y = KY + KUTU.icH / 2 + 6;
      bekleIsik = scene.add.image(KX - 120, y, isikDokusu(scene)).setDisplaySize(110, 7).setBlendMode(Phaser.BlendModes.ADD);
      c.add(bekleIsik);
      scene.tweens.add({ targets: bekleIsik, x: KX + 120, duration: 900, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
    });
    const r = await kutuAcIstegi(o.id);
    if (!c.active || (hal as string) === 'kapandi') return;
    bekleBitti();
    if (!r.ok) {
      hal = 'bekle';
      sonraB.setEnabled(true);
      acB.setEnabled(true).setLabel('Kutuyu aç');
      geriKay();
      sfx.error();
      if (r.neden === 'yok') {
        showNotice(scene, 'info', HATA_YAZI.yok, { depth: DERINLIK + 50 });
        return kapat();
      }
      not.setText(HATA_YAZI[r.neden]);
      return;
    }
    sonuc = r.sonuc;
    kazanc = r.kazanc;
    if (kazanc?.kp) {
      // sayaç, jeton uçana dek eski sayıda bekler
      bekletilen = kazanc.kp;
      holdKp(scene, bekletilen);
    }
    oynat(r.sonuc);
  }

  // ---------------------------------------------------------------- açılış
  let kare: (t: number) => void = () => undefined;

  function oynat(s: KutuSonuc) {
    hal = 'aciliyor';
    const bas = scene.time.now;
    dim.on('pointerdown', () => hal === 'aciliyor' && scene.time.now - bas >= DOKUNUS_PAYI && bitir());
    tut.disableInteractive();
    for (const x of [not, sonraB, acB]) x.setVisible(false);
    scene.tweens.killTweensOf([kutu.c, kutu.kapak]);
    const kapak0 = kutu.kapak.x;
    const isik = az ? null : isikCizgisi(scene, c, [{ x: KX - KUTU.icW / 2, y: KY - KUTU.icH / 2, w: KUTU.icW, h: KUTU.icH }]);

    // hedef: eşyanın resmi (biten derecede yalnız jeton)
    const t = s.tur === 'biten' ? null : esyaBul(s.esya);
    const no = s.tur === 'biten' ? 4 : s.no;
    const hepsi = t ? [...new Set([...parcalar(t.id), no])] : [];
    const resim = t
      ? scene.add.image(KX, KY, yapbozDoku(scene, t, s.tur === 'parca' ? hepsi.filter((n) => n !== no) : hepsi)).setScale(PARCA_OLCEK).setAlpha(0)
      : null;
    const parca = t ? scene.add.image(0, 0, dilimDoku(scene, t, no)) : scene.add.image(0, 0, 'coin');
    if (resim) c.add(resim);
    c.add(parca.setAlpha(0));
    const kay = t ? dilimKayma(t, no) : { x: 0, y: 0 };
    // yuvaya sığan küçük boy → resimdeki gerçek boy
    const son = t ? PARCA_OLCEK : 1.5;
    const ilk = t ? son * Math.min(0.5, KUTU.kuyuH / esyaBoy(t).h) : 0.6;
    let kapakSesi = false;
    let oturdu = false;

    kare = (ms) => {
      const k = Cubic.InOut(ilerleme(ms, plan.kapak.bas, plan.kapak.sure));
      kutu.kapak.setX(kapak0 + (330 - kapak0) * k).setAlpha(1 - Phaser.Math.Clamp((k - 0.75) * 4, 0, 1));
      if (!kapakSesi && !az) {
        kapakSesi = true;
        sfx.kapak();
      }
      isik?.(ilerleme(ms, plan.isik.bas, plan.isik.sure));
      const y1 = Quad.Out(ilerleme(ms, plan.yuksel.bas, plan.yuksel.sure));
      const g = Sine.InOut(ilerleme(ms, plan.golge.bas, plan.golge.sure));
      const y2 = Cubic.InOut(ilerleme(ms, plan.yerles.bas, plan.yerles.sure));
      kutu.c.setAlpha(1 - g).setY(KY + 40 * g);
      resim?.setAlpha(g);
      // dilimin ortası: yuva → 70 yukarı → resimdeki yeri
      const x = Phaser.Math.Linear(KX + kuyuX(no), KX + kay.x, y2);
      const y = Phaser.Math.Linear(KY - 70 * y1, KY + kay.y, y2);
      const olcek = Phaser.Math.Linear(ilk * (1 + 0.15 * y1), son, y2);
      parca.setScale(olcek).setPosition(x - (kay.x * olcek) / son, y - (kay.y * olcek) / son);
      parca.setAlpha(Math.min(1, y1 * 2.5));
      if (y2 >= 1 && !oturdu) {
        oturdu = true;
        haptic(HAPTIC.medium);
        sfx.place(4);
        if (t && resim && s.tur === 'parca') {
          resim.setTexture(yapbozDoku(scene, t, hepsi));
          parca.setVisible(false);
        } else {
          // kopya: yeri dolu, dilim jetona döner · biten: jetonun kendisi
          parca.setVisible(false);
        }
        if (bekletilen) {
          releaseKp(scene, bekletilen);
          bekletilen = 0;
        }
        if (kazanc) showGain(scene, kazanc, KX + kay.x, KY + kay.y);
      }
    };
    if (plan.bitis === 0) return bitir();
    kare(0);
    saat = scene.tweens.addCounter({ from: 0, to: plan.bitis, duration: plan.bitis, onUpdate: (tw) => hal === 'aciliyor' && kare(tw.getValue() ?? 0), onComplete: () => bitir() });
  }

  function bitir() {
    if (hal !== 'aciliyor') return;
    hal = 'sonuc';
    saat?.stop();
    kare(Math.max(plan.bitis, 1));
    if (sonuc) sonucYaz(sonuc);
  }

  // ---------------------------------------------------------------- sonuç (kendiliğinden kapanmaz)
  function sonucYaz(s: KutuSonuc) {
    const y = KY + 150;
    const satir = (dy: number, yazi: string, boy: number, renk: string) => c.add(fitText(txt(scene, KX, y + dy, '', boy, renk, 900).setOrigin(0.5), yazi, 860, boy, 14));
    const dugme = (x: number, w: number, yazi: string, fn: () => void, renk: number): void => void c.add(new Button(scene, x, by + 24, w, 64, yazi, fn, renk, 21));
    if (s.tur === 'biten') {
      c.add(scene.add.image(KX, KY, 'coin').setScale(1.5));
      satir(0, `${DERECE[s.derece].ad} eşyaların tamam`, 28, '#ffffff');
      satir(40, `+${fmt(s.kp)} ${KP}`, 22, UI.goldHex);
      return dugme(KX, 280, 'Tamam', () => kapat(), UI.green);
    }
    const t = esyaBul(s.esya);
    const tamam = s.tur === 'parca' && s.sayi >= PARCA_GEREK;
    satir(0, t.name, 28, '#ffffff');
    c.add(dereceEtiketi(scene, KX, y + 34, s.derece, 16, true));
    if (s.tur === 'kopya') satir(70, `Bu parça sende vardı · +${fmt(s.kp)} ${KP}`, 19, UI.goldHex);
    else satir(70, `${TUR_AD[t.kind]} · ${s.sayi}/${PARCA_GEREK}${tamam ? (o.masada ? ' · Mağazada birleştirebilirsin' : ' · Birleştirebilirsin') : ' parça'}`, 19, UI.goldHex);
    if (!tamam || o.masada) return dugme(KX, 280, 'Tamam', () => kapat(), UI.green);
    dugme(KX - 140, 250, 'Sonra', () => kapat(), UI.slate);
    dugme(KX + 140, 250, 'Birleştir', () => kapat(() => birlestirAni(scene, { esya: t.id, kullan: o.kullan, bitince: () => o.bitince?.(s) })), UI.green);
  }

  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: az ? 0 : 180, ease: 'Quad.easeOut' });
  if (!az) {
    // kutu yukarıdan ortaya iner
    kutu.c.setY(KY - 60);
    scene.tweens.add({ targets: kutu.c, y: KY, duration: 260, ease: 'Quad.easeOut' });
  }
}

// ------------------------------------------------------------------ birleştirme

export interface BirlestirSecenek {
  esya: string;
  /** Eşya zaten oyuncunun (Pass'in ana ürünü): yalnız gösterim, sunucuya sorulmaz; kendiliğinden başlar. */
  hazir?: boolean;
  /** "Kullan": eşyayı takar. Verilmezse burada takılır. */
  kullan?: (t: ThemeItem) => void;
  /** Pencere kapanınca bir kez. `oldu`: eşya artık oyuncunun. */
  bitince?: (oldu: boolean) => void;
}

/** "PARÇALAR TAMAM": yedi dilim aralıklı durur, "Birleştir"e basınca sırayla oturur, damga basılır. */
export function birlestirAni(scene: Phaser.Scene, o: BirlestirSecenek) {
  const az = motionReduced();
  const plan = birlesPlan(az);
  const t = esyaBul(o.esya);
  const W = 620;
  const H = 470;
  const x0 = KX - W / 2;
  const y0 = GAME_H / 2 - H / 2;
  const ry = y0 + 166;
  const c = scene.add.container(0, 0).setDepth(DERINLIK).setName(KUTU_AD);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, KARARTMA).setOrigin(0).setInteractive();
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 24, UI.panel, 0.99, UI.gold, 1);
  const kap = { x: x0 + 60, y: y0 + 40, w: W - 120, h: 252 };
  g.fillStyle(0x06191b, 0.9).fillRoundedRect(kap.x, kap.y, kap.w, kap.h, 16);
  c.add([dim, g, header(scene, KX, y0, 'PARÇALAR TAMAM')]);

  // dilimler eşyanın ortasından dışa doğru biraz açık durur
  const acik = 0.13;
  const dilimler = Array.from({ length: PARCA_GEREK }, (_, i) => {
    const k = dilimKayma(t, i + 1);
    const img = scene.add.image(KX + k.x * acik, ry + k.y * acik, dilimDoku(scene, t, i + 1)).setScale(PARCA_OLCEK);
    c.add(img);
    return { img, x: k.x * acik, y: k.y * acik };
  });
  const butun = scene.add.image(KX, ry, esyaDoku(scene, t)).setDisplaySize(esyaBoy(t).w, esyaBoy(t).h).setVisible(false);
  c.add(butun);
  c.add(fitText(txt(scene, KX, y0 + 322, '', 26, '#ffffff', 900).setOrigin(0.5), t.name, W - 80, 26, 18));
  const d = derece(t);
  if (d) c.add(dereceEtiketi(scene, KX, y0 + 352, d, 15, true));
  const isik = az ? null : isikCizgisi(scene, c, [kap]);
  const damga = damgaCiz(scene, 'SENİN', x0 + W + 14, y0 + 2).setAlpha(0);
  c.add(damga);

  let hal: 'bekle' | 'soruluyor' | 'oynuyor' | 'bitti' | 'kapandi' = 'bekle';
  let oldu = false;
  let saat: Phaser.Tweens.Tween | null = null;
  const kaydiSil = parcaPencere(scene, () => (hal === 'oynuyor' ? bitir() : hal === 'soruluyor' ? undefined : kapat()));
  const kapat = (kullan = false) => {
    if (hal === 'kapandi') return;
    hal = 'kapandi';
    saat?.stop();
    kaydiSil();
    popOut(scene, c, () => {
      dilimSil(scene, t);
      if (kullan) {
        if (o.kullan) o.kullan(t);
        else {
          equipTheme(t.id);
          createTextures(scene);
          showNotice(scene, 'success', `${t.name} kullanılıyor`);
        }
      }
      o.bitince?.(oldu);
    });
  };

  const by = y0 + H - 60;
  const sol = new Button(scene, KX - 135, by, 240, 62, 'Sonra', () => kapat(), UI.slate, 20);
  const sag = new Button(scene, KX + 135, by, 240, 62, 'Birleştir', () => (hal === 'bitti' ? kapat(true) : void iste()), UI.green, 20);
  c.add([sol, sag]);

  async function iste() {
    if (hal !== 'bekle' || (!o.hazir && netYok(scene, DERINLIK + 50))) return;
    hal = 'soruluyor';
    sol.setEnabled(false);
    sag.setEnabled(false).setLabel('Birleşiyor…');
    const r = o.hazir ? ({ ok: true } as const) : await birlestirIstegi(t.id);
    if (!c.active || (hal as string) === 'kapandi') return;
    if (!r.ok) {
      hal = 'bekle';
      sol.setEnabled(true);
      sag.setEnabled(true).setLabel('Birleştir');
      sfx.error();
      showNotice(scene, 'warn', r.neden === 'baglanti' ? 'Bağlantı gerekli, parçaların burada bekliyor.' : HATA_YAZI[r.neden], { depth: DERINLIK + 50 });
      return;
    }
    oldu = true;
    hal = 'oynuyor';
    sol.setVisible(false);
    sag.setVisible(false);
    const bas = scene.time.now;
    dim.on('pointerdown', () => scene.time.now - bas >= DOKUNUS_PAYI && bitir());
    if (plan.bitis === 0) return bitir();
    saat = scene.tweens.addCounter({ from: 0, to: plan.bitis, duration: plan.bitis, onUpdate: (tw) => hal === 'oynuyor' && kare(tw.getValue() ?? 0), onComplete: () => bitir() });
  }

  let calan = 0;
  let damgali = false;
  function kare(ms: number, sessiz = false) {
    dilimler.forEach((q, i) => {
      const a = Cubic.In(ilerleme(ms, plan.dilim[i], plan.dilimMs));
      q.img.setPosition(KX + q.x * (1 - a), ry + q.y * (1 - a));
    });
    while (calan < PARCA_GEREK && ms >= plan.dilim[calan] + plan.dilimMs) {
      if (!sessiz) sfx.place(calan);
      calan++;
    }
    // dikiş izleri kalmasın: hepsi oturunca eşyanın kendi resmi
    if (calan >= PARCA_GEREK && !butun.visible) {
      butun.setVisible(true);
      dilimler.forEach((q) => q.img.setVisible(false));
    }
    isik?.(ilerleme(ms, plan.isik.bas, plan.isik.sure));
    const k = ilerleme(ms, plan.damga.bas, plan.damga.sure);
    damga.setAlpha(Math.min(1, k * 2)).setScale(1 + 0.7 * (1 - Cubic.In(k)));
    if (k >= 1 && !damgali) {
      damgali = true;
      sfx.alim();
      haptic(HAPTIC.medium);
    }
  }

  function bitir() {
    if (hal !== 'oynuyor') return;
    hal = 'bitti';
    saat?.stop();
    kare(Math.max(plan.bitis, 1), true);
    sol.setVisible(true).setEnabled(true);
    sag.setVisible(true).setEnabled(true).setLabel('Kullan');
  }

  if (az) popIn(scene, c);
  else {
    c.setAlpha(0);
    scene.tweens.add({ targets: c, alpha: 1, duration: 180, ease: 'Quad.easeOut' });
  }
  if (o.hazir) void iste();
}
