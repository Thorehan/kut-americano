import Phaser from 'phaser';
import { sawBalon } from '../balon';
import { GAME_H, GAME_W, UI } from '../layout';
import { type Donusen, KUTU_DERECELERI, PARCA_GEREK, type ParcaOran, derece, donusenGoruldu, kutuAl, onParca, parcaView, toplananlar } from '../parca';
import { hazirKutu } from '../kutuHal';
import { passKutusuVar } from '../pass';
import { onPosta, takeMail } from '../posta';
import { KP, THEMES, type ThemeItem, profile } from '../profile';
import { sfx } from '../sfx';
import { Button } from './Button';
import { icon } from './icons';
import { netButton, netYok } from './internetsiz';
import { kaynakSirasi } from './kutuKart';
import { showNotice } from './notice';
import { DERECE, dereceEtiketi, esyaBoy, kapaliKutu, yapbozDoku } from './parcaCiz';
import { parcaPencere } from './parcaGeri';
import { HATA_YAZI, birlestirAni, kutuAc } from './parcaKutusu';
import { fmt } from './rewards';
import { fitText, header, onTap, panel, popIn, popOut, pressable, txt } from './text';

/**
 * "Parça kutusu" penceresi (K15; ana menüdeki kart açar): solda hazır kutu (Posta'daki de sayılır), hiç yoksa KP ile
 * kutu; sağda toplanan eşyalar, altta kutunun geldiği yerler.
 * "İçinden ne çıkar?" aynı pencerede açılır. Bütün sayılar (fiyat, olasılık, KP) sunucudan gelir, burada yazmaz.
 */
export interface ParcaWinOpts {
  /** Toplanan eşyaya dokunuldu: mağazada o eşyanın kartına git. */
  git: (t: ThemeItem) => void;
  /** Birleştirilen eşyayı tak ("Kullan"). */
  kullan: (t: ThemeItem) => void;
  /** Pencere kapandı ya da KP değişti: arkadaki ekran yenilensin. */
  degisti: () => void;
  /** Yalnız "İçinden ne çıkar?" sayfası, bu derinlikte (`oranPenceresi`). */
  oranlar?: number;
}

const DERINLIK = 2400;
const W = 1040;
const X0 = GAME_W / 2 - W / 2;
/** Sol sütun. */
const LX = X0 + 28;
const LW = 372;
/** Sağ sütun. */
const RX = LX + LW + 24;
const RW = X0 + W - 28 - RX;
/** Kutu ve toplananlar bölümünün, altındaki kaynak sırasının boyu. */
const ICH = 424;
const KAYNAK_H = 86;

/** "İçinden ne çıkar?": kutu penceresinin olasılıklar sayfası, tek başına. Sayılar gelmemişse açılmaz (false). */
export function oranPenceresi(scene: Phaser.Scene, derinlik: number): boolean {
  if (!parcaView()?.oran) return false;
  const bos = () => undefined;
  parcaPenceresi(scene, { git: bos, kullan: bos, degisti: bos, oranlar: derinlik });
  return true;
}

export function parcaPenceresi(scene: Phaser.Scene, o: ParcaWinOpts) {
  const yalnizOran = o.oranlar !== undefined;
  if (!yalnizOran) sawBalon('parca');
  const H = yalnizOran ? 560 : 592;
  const Y0 = yalnizOran ? GAME_H / 2 - H / 2 + 8 : 74;
  const ICY = Y0 + (yalnizOran ? 44 : 40);
  const kok = scene.add.container(0, 0).setDepth(o.oranlar ?? DERINLIK);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  kok.add(dim);
  const tut = scene.add.container(0, 0);
  kok.add(tut);
  tut.add(scene.add.zone(GAME_W / 2, Y0 + H / 2, W, H).setInteractive());

  let sayfa: 'kutu' | 'oran' = yalnizOran ? 'oran' : 'kutu';
  let onay = false;
  let mesgul = false;
  /** Üstte kutu açma ya da birleştirme var: sonuç oynanmadan burada görünmesin. */
  let ustte = false;
  /** Bir "Al" dokunuşunun anahtarı: yanıt gelmediyse aynı anahtarla denenir, ikinci kutu alınmaz. */
  let anahtar: string | null = null;
  let govde: Phaser.GameObjects.Container | null = null;

  const kapat = () => {
    off();
    offPosta();
    kaydiSil();
    popOut(scene, kok);
    o.degisti();
  };
  const geri = () => {
    if (!yalnizOran && (sayfa === 'oran' || onay)) {
      sayfa = 'kutu';
      onay = false;
      ciz();
    } else kapat();
  };
  const kaydiSil = parcaPencere(scene, geri);
  onTap(dim, kapat);

  const kutu = (x: number, y: number, w: number, h: number) => {
    const g = scene.add.graphics();
    g.fillStyle(0x06191b, 0.55).fillRoundedRect(x, y, w, h, 16);
    govde!.add(g);
    return g;
  };
  const bolme = (x: number, w: number, vurgu: boolean) => {
    const g = scene.add.graphics();
    panel(g, x, ICY, w, ICH, 22, UI.panel, 0.95, vurgu ? UI.gold : UI.stroke, 1);
    govde!.add(g);
  };
  const yaz = (x: number, y: number, s: string, boy: number, renk: string, genis: number, orta = true) => {
    const t = fitText(txt(scene, x, y, '', boy, renk, 900).setOrigin(orta ? 0.5 : 0, 0.5), s, genis, boy, 13, false);
    govde!.add(t);
    return t;
  };

  /** Kutu açma ya da birleştirme sürerken bu pencere gizlenir: altından ikinci başlık ve düğmeler görünmesin. */
  const ustAc = () => {
    ustte = true;
    tut.setVisible(false);
  };
  const donus = () => {
    ustte = false;
    if (!kok.active) return;
    tut.setVisible(true);
    ciz();
    o.degisti();
  };
  const ac = (id: string) => {
    ustAc();
    kutuAc(scene, { id, kullan: o.kullan, bitince: donus });
  };

  /** Posta'daki kutu alınır ve hemen açılır (Posta'daki düğmeyle aynı istek). */
  const postadanAc = async (mesaj: string) => {
    if (mesgul || netYok(scene, DERINLIK + 100)) return;
    mesgul = true;
    ciz();
    const r = await takeMail(mesaj);
    mesgul = false;
    if (!kok.active || kok.getData('closing')) return; // alındıysa kutu bekleyenlerde durur
    ciz();
    if (r.ok && 'kutu' in r) return ac(r.kutu);
    if (r.ok) return; // başka cihazda alınmış
    sfx.error();
    showNotice(scene, 'warn', r.message, { depth: DERINLIK + 100 });
  };

  const al = async () => {
    if (mesgul || netYok(scene, DERINLIK + 100)) return;
    mesgul = true;
    anahtar ??= `al-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    ciz();
    const r = await kutuAl(anahtar);
    mesgul = false;
    if (r.ok || r.neden !== 'baglanti') anahtar = null;
    if (!kok.active || kok.getData('closing')) return;
    if (r.ok) {
      onay = false;
      o.degisti(); // arkadaki KP sayısı düşsün
    }
    ciz();
    if (r.ok) return ac(r.kutu);
    sfx.error();
    showNotice(scene, 'warn', r.neden === 'baglanti' ? 'Bağlantı gerekli. Kutu alınmadıysa KP de düşmez.' : HATA_YAZI[r.neden], { depth: DERINLIK + 100 });
  };

  // ---------------------------------------------------------------- sol: kutu
  const solCiz = () => {
    const v = parcaView();
    const cx = LX + LW / 2;
    const hazir = hazirKutu();
    if (hazir) onay = false; // kutu açılınca harcama onayına değil "Kutu al"a dönülür
    bolme(LX, LW, !!hazir);
    govde!.add(kapaliKutu(scene, cx, ICY + 116, LW - 60));
    if (!v) return void yaz(cx, ICY + 244, 'Bağlantı gerekli', 20, UI.cream, LW - 48);
    const by = ICY + ICH - 54;
    if (hazir) {
      const { sayi: n, ilk, yalnizPosta } = hazir;
      yaz(cx, ICY + 244, n === 1 ? 'Bir kutun var' : `${n} kutun var`, 28, '#ffffff', LW - 48);
      yaz(cx, ICY + 278, yalnizPosta ? 'Posta kutunda bekliyor' : 'İçinden bir eşyanın parçası çıkar', 17, UI.muted, LW - 48);
      const b = new Button(scene, cx, by, LW - 48, 68, mesgul ? 'Açılıyor…' : 'Kutuyu aç', () => (ilk.posta ? void postadanAc(ilk.id) : ac(ilk.id)), UI.green, 23);
      govde!.add(netButton(b, () => b.setColor(UI.green)).setEnabled(!mesgul));
    } else if (!v.al) {
      yaz(cx, ICY + 240, 'Bekleyen kutun yok', 24, '#ffffff', LW - 48);
      const nerede = passKutusuVar() ? ['Maç Ara oyunlarının sonunda, 7 günlük', "girişte ve Küt Pass'te çıkabilir"] : ['Maç Ara oyunlarının sonunda', 've 7 günlük girişte çıkabilir'];
      nerede.forEach((s, i) => yaz(cx, ICY + 268 + i * 22, s, 16, UI.muted, LW - 48));
    } else {
      const { fiyat, neden } = v.al;
      const eksik = fiyat - profile().kp;
      if (onay) {
        yaz(cx, ICY + 244, `${fmt(fiyat)} ${KP} harcanacak`, 24, UI.goldHex, LW - 48);
        yaz(cx, ICY + 278, `Kalan ${fmt(Math.max(0, -eksik))} ${KP}`, 17, UI.cream, LW - 48);
        const bw = (LW - 48 - 12) / 2;
        govde!.add(new Button(scene, LX + 24 + bw / 2, by, bw, 64, 'Vazgeç', geri, UI.slate, 19).setEnabled(!mesgul));
        govde!.add(new Button(scene, LX + LW - 24 - bw / 2, by, bw, 64, mesgul ? 'Alınıyor…' : 'Al', () => void al(), UI.green, 20).setEnabled(!mesgul));
      } else {
        yaz(cx, ICY + 244, 'Kutu al', 28, '#ffffff', LW - 48);
        yaz(cx, ICY + 278, neden === 'bitti' ? 'Seyrek eşyaların hepsi sende' : 'İçinden bir eşyanın parçası çıkar', 17, UI.muted, LW - 48);
        const kapali = neden === 'hafta' ? 'Pazartesi yenilenir' : neden === 'dolu' ? 'Önce kutularını aç' : neden === 'bitti' ? 'Yeni eşyalar gelince' : v.al.kalan <= 0 ? 'Pazartesi yenilenir' : eksik > 0 ? `${fmt(eksik)} ${KP} daha gerekli` : null;
        const b = new Button(scene, cx, by, LW - 48, 68, kapali ?? `Kutu al · ${fmt(fiyat)} ${KP}`, () => {
          onay = true;
          ciz();
        }, UI.amber, 23);
        govde!.add(kapali ? b.setColor(UI.slate).setEnabled(false) : netButton(b, () => b.setColor(UI.amber)));
      }
    }
    // olasılıklar, kutu alma düğmesinin hemen üstünde
    if (v.oran) {
      const y = ICY + 318;
      const t = yaz(cx, y, 'İçinden ne çıkar?', 18, '#8fd3ff', LW - 48);
      const g = scene.add.graphics();
      g.fillStyle(0x8fd3ff, 0.55).fillRect(t.x - t.width / 2, y + 12, t.width, 1.5);
      // alan, alttaki düğmenin üst kenarında biter
      const z = scene.add.zone(cx, y - 4, Math.max(220, t.width + 40), 44).setInteractive({ useHandCursor: true });
      pressable(z, () => {
        sayfa = 'oran';
        ciz();
      });
      govde!.add([g, z]);
    }
  };

  // ---------------------------------------------------------------- sağ: topladıkların
  const sagCiz = () => {
    bolme(RX, RW, false);
    yaz(RX + 24, ICY + 34, 'Topladıkların', 23, '#ffffff', RW - 48, false);
    const l = toplananlar();
    if (!l.length) {
      const cx = RX + RW / 2;
      yaz(cx, ICY + ICH / 2 - 22, 'Kutudan çıkan parçalar burada birikir', 20, UI.cream, RW - 60);
      yaz(cx, ICY + ICH / 2 + 14, `${PARCA_GEREK} parçayı birleştir, eşya senin olsun`, 17, UI.muted, RW - 60);
      return;
    }
    if (l.length > 4) {
      const t = yaz(RX + RW - 24, ICY + 34, `ve ${l.length - 4} eşya daha`, 16, UI.muted, 200, false);
      t.setX(RX + RW - 24 - t.width);
    }
    const ara = 14;
    const kw = (RW - 48 - ara) / 2;
    const kh = (ICH - 64 - 24 - ara) / 2;
    l.slice(0, 4).forEach(({ esya, nos }, i) => {
      const x = RX + 24 + (i % 2) * (kw + ara);
      const y = ICY + 64 + Math.floor(i / 2) * (kh + ara);
      const tamam = nos.length >= PARCA_GEREK;
      const g = scene.add.graphics();
      g.fillStyle(0x0d2c30, 1).fillRoundedRect(x, y, kw, kh, 14);
      g.lineStyle(2, tamam ? UI.gold : UI.stroke, tamam ? 1 : 0.45).strokeRoundedRect(x, y, kw, kh, 14);
      govde!.add(g);
      const boy = esyaBoy(esya);
      const rh = kh - 78;
      const k = Math.min((kw - 28) / boy.w, rh / boy.h);
      govde!.add(scene.add.image(x + kw / 2, y + 12 + rh / 2, yapbozDoku(scene, esya, nos)).setDisplaySize(boy.w * k, boy.h * k));
      const z = scene.add.zone(x, y, kw, kh).setOrigin(0).setInteractive({ useHandCursor: true });
      pressable(z, () => {
        kapat();
        o.git(esya);
      });
      govde!.add(z);
      yaz(x + 14, y + kh - 46, esya.name, 17, '#ffffff', kw - 28 - 44, false);
      const s = yaz(x, y + kh - 46, `${nos.length}/${PARCA_GEREK}`, 17, UI.goldHex, 60, false);
      s.setX(x + kw - 14 - s.width);
      if (tamam) {
        const b = new Button(scene, x + kw / 2, y + 12 + rh / 2, 150, 48, 'Birleştir', () => {
          ustAc();
          birlestirAni(scene, { esya: esya.id, kullan: o.kullan, bitince: donus });
        }, UI.green, 18);
        govde!.add(b);
      }
      const d = derece(esya);
      if (d) govde!.add(dereceEtiketi(scene, x + 14, y + kh - 20, d, 13));
    });
  };

  // ---------------------------------------------------------------- "İçinden ne çıkar?"
  const oranCiz = (r: ParcaOran) => {
    const x = LX;
    const w = W - 56;
    const oh = Y0 + H - 28 - ICY;
    kutu(x, ICY, w, oh);
    const biten = parcaView()?.biten ?? [];
    yaz(x + 28, ICY + 34, 'Kutudan tek parça çıkar. Hangi dereceden çıkacağı:', 19, UI.cream, w - 56, false);
    KUTU_DERECELERI.forEach((d, i) => {
      const y = ICY + 88 + i * 58;
      const g = kutu(x + 24, y - 25, w - 48, 50);
      g.lineStyle(1.5, DERECE[d].renk, 0.6).strokeRoundedRect(x + 24, y - 25, w - 48, 50, 14);
      govde!.add(dereceEtiketi(scene, x + 44, y, d, 19));
      yaz(x + 262, y, `%${fmt(r[d])}`, 22, '#ffffff', 90, false);
      const kp = `${fmt(r.kp[d])} ${KP}`;
      const s = biten.includes(d) ? `Hepsini tamamladın: parça yerine ${kp} verir` : `Aynı parça yeniden çıkarsa ${kp} olur`;
      yaz(x + 372, y, s, 17, biten.includes(d) ? UI.greenHex : UI.muted, w - 372 - 48, false);
    });
    const satirlar = [
      ...(r.acik ? [`Aynı anda en çok ${KUTU_DERECELERI.map((d) => `${r.acik![d]} ${DERECE[d].ad}`).join(', ').replace(/, ([^,]*)$/, ' ve $1')} eşya toplarsın. Yenisi, biri tamamlanınca başlar.`] : ['Başladığın eşyaların parçaları önceliklidir.']),
      'Sende olan eşyanın parçası çıkmaz.',
      ...(r.tekrar > 0 ? [`Elindeki bir parçanın yeniden çıkma olasılığı %${fmt(r.tekrar)}.`] : []),
      'Karşılama kutusundan Seyrek bir eşyanın parçası çıkar.',
    ];
    satirlar.forEach((s, i) => yaz(x + 28, ICY + 276 + i * 30, s, 17, UI.cream, w - 56, false));
    govde!.add(new Button(scene, GAME_W / 2, ICY + oh - 24 - 28, 220, 56, 'Geri', geri, UI.slate, 20).setIcon(icon('back'), 22));
  };

  const ciz = () => {
    if (!kok.active || kok.getData('closing')) return;
    if (yalnizOran && !parcaView()?.oran) return kapat(); // özellik bu arada kapandı
    govde?.destroy();
    govde = scene.add.container(0, 0);
    tut.add(govde);
    const g = scene.add.graphics();
    panel(g, X0, Y0, W, H, 22, UI.panel, 0.99, UI.gold, 1);
    govde.add([g, header(scene, GAME_W / 2, Y0, sayfa === 'oran' ? 'İÇİNDEN NE ÇIKAR?' : 'PARÇA KUTUSU')]);
    const r = parcaView()?.oran;
    if (sayfa === 'oran' && r) oranCiz(r);
    else {
      solCiz();
      sagCiz();
      kaynakSirasi(scene, govde, LX, ICY + ICH + 14, W - 56, KAYNAK_H);
    }
    govde.add(new Button(scene, X0 + W - 8, Y0 + 8, 46, 46, '', kapat, UI.red).setIcon(icon('close'), 22).setHitSize(86, 86));
  };

  const tazele = () => void (!mesgul && !ustte && ciz());
  const off = onParca(tazele);
  const offPosta = onPosta(tazele);
  scene.events.once('shutdown', () => (off(), offPosta()));
  ciz();
  popIn(scene, kok);
}

// ------------------------------------------------------------------ dönüşen parçalar

const donusenYazi = (d: Donusen): string => {
  const ad = THEMES.find((t) => t.id === d.esya)?.name ?? '';
  const yeni = d.gecen ? THEMES.find((t) => t.id === d.gecen)?.name : null;
  if (yeni) return `${ad}: ${d.adet} parçan artık ${yeni} için sayılıyor`;
  return d.kp ? `${ad}: ${d.adet} parçan ${fmt(d.kp)} ${KP} oldu` : '';
};

/** Parçası toplanırken satın alınan eşyalar: ne olduğu bir kez yazılır. */
export function donusenBildir(scene: Phaser.Scene) {
  const l = parcaView()?.donusen ?? [];
  if (!l.length) return;
  l.map(donusenYazi)
    .filter(Boolean)
    .forEach((s, i) => scene.time.delayedCall(i * 1800, () => showNotice(scene, 'success', s)));
  void donusenGoruldu(l.map((d) => d.id));
}
