import type Phaser from 'phaser';
import type { BildirimView, IsView, MesajView } from '@kut/core';
import { UI } from '../layout';
import { type KutuSonuc, kutuAdAl, kutuDurum, kutuOku, kutuYanit, yeniAnahtar } from '../net/destek';
import { sfx } from '../sfx';
import { balonCiz } from './balonCiz';
import { EKRANDA, NEDENLER, YANIT_MAX, adDuruyor, anahtarci, isGun, isOzet, sayac, sayfaYazi, sonGun, turOf } from './destekPlan';
import { MOR, alan, cip, dugme, kutu, pencere, yaz } from './destekOrtak';
import { icon } from './icons';
import { showNotice } from './notice';
import { fitText, pressable, txt } from './text';
import { uzunYazi } from './uzunYazi';

/**
 * GELEN KUTUSU (yalnız yapımcı; Ayarlar › Hakkında): oyuncu mesajları ve bildirimler tek listede. Yetkiyi sunucu
 * denetler. Bildirim sayısı kanıt sayılmaz, kendiliğinden yaptırım yok; uyarı ve ad kaldırma onay ister.
 */
type Yeni = { mesaj: number; bildirim: number };

/** `onYeni`: bakılmamış iş sayısı değişti (Ayarlar'daki satır). */
export function openGelenKutusu(s: Phaser.Scene, onYeni?: (n: number) => void) {
  let tur: IsView['k'] | undefined;
  let kapanan = false;
  let list: IsView[] = [];
  let sonra: string | undefined;
  let yeni: Yeni = { mesaj: 0, bildirim: 0 };
  let page = 0;
  let hal: 'yukleniyor' | 'tamam' | 'yok' = 'yukleniyor';
  let istek = 0;
  const p = pencere(s, 1100, MOR);

  const say = (y: Yeni) => {
    yeni = y;
    onYeni?.(y.mesaj + y.bildirim);
  };

  /** Baştan okur ya da (`devam`) sıradaki sunucu sayfasını ekler. */
  const oku = async (devam = false) => {
    const no = ++istek;
    if (!devam) {
      list = [];
      sonra = undefined;
      page = 0;
    }
    hal = 'yukleniyor';
    render();
    const r = await kutuOku({ ...(tur ? { tur } : {}), ...(kapanan ? { durum: 'kapali' as const } : {}), ...(devam && sonra ? { sonra } : {}) });
    if (no !== istek || !p.alive()) return;
    if (r === 'denied' || r === 'kapali') {
      p.close();
      return showNotice(s, 'warn', r === 'denied' ? 'Bunu yapma yetkin yok.' : 'Gelen kutusu şu an kapalı.');
    }
    if (!r) hal = 'yok';
    else {
      hal = 'tamam';
      list = [...list, ...r.list.filter((x) => !list.some((q) => q.ref === x.ref))];
      sonra = r.sonra;
      say(r.yeni);
      if (devam && list.length > (page + 1) * EKRANDA) page++;
    }
    render();
  };

  const cikar = (ref: string) => {
    list = list.filter((x) => x.ref !== ref);
    page = Math.min(page, Math.max(0, Math.ceil(list.length / EKRANDA) - 1));
    if (!list.length && sonra) return void oku();
    render();
  };
  const azalt = (is: IsView) => is.durum === 'yeni' && say({ ...yeni, [is.k]: Math.max(0, yeni[is.k] - 1) });

  /** İşlemden dönen yeni hâl satıra yazılır; süzgece uymuyorsa satır listeden çıkar. */
  const guncelle = (eski: IsView, is: IsView) => {
    if (is.durum !== 'yeni') azalt(eski);
    list = list.map((x) => (x.ref === is.ref ? is : x));
    if ((is.durum === 'kapali') !== kapanan) cikar(is.ref);
    else render();
  };
  const gitti = (is: IsView) => {
    azalt(is);
    cikar(is.ref);
  };

  const ac = (is: IsView) => {
    sfx.select();
    const o: IsOpts = { guncelle, gitti };
    if (is.k === 'mesaj') openMesaj(s, is, o);
    else openBildirim(s, is, o);
  };

  const git = (d: number) => {
    sfx.select();
    const n = page + d;
    if (n * EKRANDA >= list.length && sonra) return void oku(true);
    page = n;
    render();
  };

  const render = () =>
    p.ciz(1120, 640, 'GELEN KUTUSU', (c, x0, y0) => {
      const x = x0 + 28;
      const sag = x0 + 1092;
      let cx = x;
      for (const [k, t, w] of [[undefined, 'Hepsi', 130], ['mesaj', 'Mesajlar', 176], ['bildirim', 'Bildirimler', 204]] as const) {
        cip(s, c, cx + w / 2, y0 + 80, w, 64, t, tur === k, () => {
          if (tur === k) return;
          sfx.select();
          tur = k;
          void oku();
        });
        const b = k ? balonCiz(s, cx + w - 8, y0 + 54, yeni[k]) : null;
        if (b) c.add(b);
        cx += w + 18;
      }
      for (const [k, t, bx] of [[false, 'Bekleyen', sag - 74 - 158], [true, 'Kapanan', sag - 74]] as const)
        cip(s, c, bx, y0 + 80, 148, 64, t, kapanan === k, () => {
          if (kapanan === k) return;
          sfx.select();
          kapanan = k;
          void oku();
        });

      if (!list.length) {
        const my = y0 + 330;
        if (hal === 'yukleniyor') yaz(s, c, x0 + 560, my, 'Yükleniyor…', 25, UI.muted, 0.5, 800);
        else if (hal === 'yok') {
          yaz(s, c, x0 + 560, my - 40, 'Sunucuya ulaşılamadı.', 27, '#ffffff', 0.5);
          dugme(s, c, x0 + 560, my + 40, 300, 72, 'Yeniden dene', () => void oku(), UI.green);
        } else {
          c.add(s.add.image(x0 + 560, my - 40, icon('check')).setDisplaySize(84, 84).setAlpha(0.35));
          yaz(s, c, x0 + 560, my + 40, kapanan ? 'Kapanan iş yok.' : 'Bekleyen iş yok.', 29, '#ffffff', 0.5);
          if (!kapanan) yaz(s, c, x0 + 560, my + 80, 'Yeni mesaj ya da bildirim gelince burada görünür.', 23, UI.muted, 0.5, 800);
        }
        return;
      }
      const g = s.add.graphics();
      c.add(g);
      list.slice(page * EKRANDA, (page + 1) * EKRANDA).forEach((is, i) => {
        const y = y0 + 128 + i * 106;
        const taze = is.durum === 'yeni';
        kutu(g, x, y, 1064, 96, taze ? 0x1f4d55 : 0x0a2023, 18, taze ? UI.gold : 0);
        g.fillStyle(0x06191b, 1).fillCircle(x + 50, y + 48, 29);
        const bil = is.k === 'bildirim';
        c.add(s.add.image(x + 50, y + 48, icon(is.k === 'mesaj' ? turOf(is.tur).ic : 'shield')).setDisplaySize(32, 32).setTint(bil ? 0xffb35c : 0x8fd6ff));
        const son = sonGun(is);
        yaz(s, c, sag - 24, y + 32, isGun(is.at), 22, UI.muted, 1, 800);
        const r2 = son || taze ? yaz(s, c, sag - 24, y + 66, son ? son.text : 'Yeni', 22, son?.gecti ? UI.redHex : UI.goldHex, 1) : null;
        const ad = fitText(yaz(s, c, x + 96, y + 32, '', 27), is.ad, 560, 27, 18);
        yaz(s, c, ad.x + ad.width + 14, y + 33, is.short, 22, UI.muted, 0, 800);
        fitText(yaz(s, c, x + 96, y + 66, '', 23, UI.cream, 0, 800), isOzet(is), 1064 - 96 - 48 - (r2?.width ?? 0), 23, 21);
        const z = s.add.zone(x + 532, y + 48, 1064, 96).setInteractive({ useHandCursor: true });
        c.add(z);
        pressable(z, () => ac(is), 18);
      });
      const fy = y0 + 592;
      yaz(s, c, x + 4, fy, 'Bildirim sayısı kanıt değildir.', 23, UI.muted, 0, 800);
      if (list.length > EKRANDA || sonra) {
        const bos = hal !== 'yukleniyor';
        dugme(s, c, sag - 240, fy, 96, 60, '‹', () => git(-1), UI.slate, 30).setEnabled(page > 0 && bos);
        yaz(s, c, sag - 144, fy, sayfaYazi(page, list.length, !!sonra), 24, UI.cream, 0.5);
        dugme(s, c, sag - 48, fy, 96, 60, '›', () => git(1), UI.slate, 30).setEnabled(bos && ((page + 1) * EKRANDA < list.length || !!sonra));
      }
    });
  void oku();
}

interface IsOpts {
  guncelle: (eski: IsView, is: IsView) => void;
  gitti: (is: IsView) => void;
}

/** İş penceresinin ortak yanı: açılınca bakıldı sayılır, işlemler tek tek gider, kalkmış iş pencereyi kapatır. */
function isPenceresi<T extends IsView>(s: Phaser.Scene, ilk: T, o: IsOpts, render: () => void) {
  const p = pencere(s, 1200, MOR);
  const st = { is: ilk, busy: false };
  const yaptir = async (istek: Promise<KutuSonuc>, sessiz = false): Promise<boolean> => {
    if (!sessiz) {
      st.busy = true;
      render();
    }
    const r = await istek;
    if (!sessiz) st.busy = false;
    if (!s.sys.isActive()) return false;
    if (r.ok) {
      const eski = st.is;
      st.is = r.is as T;
      o.guncelle(eski, r.is);
    } else if (r.gone) {
      o.gitti(st.is);
      if (p.alive()) p.close();
    }
    if (!r.ok && (!sessiz || r.gone)) showNotice(s, 'warn', r.message);
    if (p.alive()) render();
    return r.ok;
  };
  const kapat = async () => {
    if (st.busy) return;
    const ac = st.is.durum === 'kapali';
    if (!(await yaptir(kutuDurum(st.is.ref, ac ? 'acik' : 'kapali')))) return;
    showNotice(s, 'success', ac ? 'İş yeniden açıldı' : 'İş kapandı');
    p.close();
  };
  return { p, st, yaptir, kapat, kapatYazi: () => (st.is.durum === 'kapali' ? 'Yeniden aç' : 'İşi kapat') };
}

const DUGME_W = 280;

function openMesaj(s: Phaser.Scene, ilk: MesajView, o: IsOpts) {
  let metin = '';
  /** Yanıtlanmış işte yeni yanıt yazılıyor. */
  let yeniden = false;
  const anahtar = anahtarci(yeniAnahtar);
  const { p, st, yaptir, kapat, kapatYazi } = isPenceresi(s, ilk, o, () => render());

  const yazdir = async () => {
    if (st.busy) return;
    const v = await uzunYazi(s, { baslik: 'Yanıtın', value: metin, max: YANIT_MAX });
    metin = v.trim() ? v : '';
    render();
  };
  const gonder = async () => {
    const t = metin.trim();
    if (st.busy || !t) return;
    if (!(await yaptir(kutuYanit(st.is.ref, t, anahtar(t))))) return;
    metin = '';
    yeniden = false;
    showNotice(s, 'success', 'Yanıtın gönderildi');
    if (p.alive()) render();
  };

  const render = () =>
    p.ciz(940, 644, 'MESAJ', (c, x0, y0) => {
      const { is, busy } = st;
      const x = x0 + 28;
      const w = 884;
      const son = sonGun(is);
      if (son) yaz(s, c, x0 + 908, y0 + 66, son.text, 24, son.gecti ? UI.redHex : UI.goldHex, 1);
      yaz(s, c, x0 + 908, y0 + (son ? 102 : 66), isGun(is.at), 22, UI.muted, 1, 800);
      fitText(yaz(s, c, x + 4, y0 + 66, '', 30), is.ad, 600, 30, 18);
      const alt = [is.short, turOf(is.tur).ad, is.surum && `sürüm ${is.surum}`, is.cihaz, is.simdi && `bugünkü adı ${is.simdi}`].filter(Boolean).join(' · ');
      fitText(yaz(s, c, x + 4, y0 + 102, '', 22, UI.muted, 0, 800), alt, son ? w - 110 : w - 8, 22, 14);
      const oku = () => void uzunYazi(s, { baslik: is.ad, value: is.text, max: 0, oku: true });
      alan(s, c, x, y0 + 130, w, 140, { text: is.text, run: oku });

      const yanitli = !!is.yanit && !yeniden;
      yaz(s, c, x + 4, y0 + 302, yanitli ? `Yanıtın · ${isGun(is.yanit!.at).toLocaleLowerCase('tr')}` : 'Yanıtın oyuncunun Posta kutusuna düşer', 24, UI.goldHex);
      if (yanitli) alan(s, c, x, y0 + 328, w, 154, { text: is.yanit!.text, run: () => void uzunYazi(s, { baslik: 'Yanıtın', value: is.yanit!.text, max: 0, oku: true }) });
      else alan(s, c, x, y0 + 328, w, 154, { text: metin, placeholder: 'Yanıtını yaz…', sayac: sayac(metin, YANIT_MAX), yaz: true, run: () => void yazdir() });
      yaz(s, c, x + 4, y0 + 508, yanitli ? 'Oyuncunun Posta kutusuna düştü.' : 'Gönderdikten sonra değişmez.', 22, UI.muted, 0, 800);
      dugme(s, c, x + 130, y0 + 580, 260, 72, kapatYazi(), () => void kapat(), UI.slate).setEnabled(!busy);
      if (yanitli)
        dugme(s, c, x + w - 170, y0 + 580, 340, 72, 'Bir yanıt daha yaz', () => {
          yeniden = true;
          render();
        }, UI.green, 26).setEnabled(!busy);
      else dugme(s, c, x + w - 170, y0 + 580, 340, 72, busy ? 'Bekle…' : 'Yanıtı gönder', () => void gonder(), UI.green, 26).setEnabled(!busy && !!metin);
    });
  render();
  if (ilk.durum === 'yeni') void yaptir(kutuDurum(ilk.ref, 'acik'), true);
}

function openBildirim(s: Phaser.Scene, ilk: BildirimView, o: IsOpts) {
  /** Vazgeçilen uyarı metni pencere açıkken durur. */
  let metin = '';
  const anahtar = anahtarci(yeniAnahtar);
  const { p, st, yaptir, kapat, kapatYazi } = isPenceresi(s, ilk, o, () => render());

  const uyar = async () => {
    if (st.busy) return;
    const v = await uzunYazi(s, { baslik: 'Uyarı', value: metin, max: YANIT_MAX, placeholder: 'Oyuncuya ne söylemek istiyorsun?' });
    metin = v.trim();
    if (!metin || !p.alive()) return;
    onay(s, {
      ad: 'UYARI GÖNDERİLSİN Mİ?',
      kim: st.is.simdi ?? st.is.ad,
      metin: 'Oyuncunun Posta kutusuna düşer.\nGönderdikten sonra değişmez.',
      alinti: metin,
      tamam: 'Uyarıyı gönder',
      renk: UI.amber,
      run: async () => {
        if (!(await yaptir(kutuYanit(st.is.ref, metin, anahtar(metin))))) return;
        metin = '';
        showNotice(s, 'success', 'Uyarı gönderildi');
      },
    });
  };
  const adKaldir = () => {
    if (st.busy) return;
    onay(s, {
      ad: 'AD KALDIRILSIN MI?',
      kim: st.is.simdi ?? st.is.ad,
      metin: 'Oyuncunun adı hemen kaldırılır ve bu adı bir daha seçemez.\nYeni bir adı ücretsiz seçer; ilerlemesi aynen durur.\nGeri alınamaz.',
      tamam: 'Adı kaldır',
      renk: UI.red,
      run: async () => {
        if (await yaptir(kutuAdAl(st.is.ref))) showNotice(s, 'success', 'Ad kaldırıldı');
      },
    });
  };

  const render = () =>
    p.ciz(940, 600, 'BİLDİRİM', (c, x0, y0) => {
      const { is, busy } = st;
      const x = x0 + 28;
      const w = 884;
      const g = s.add.graphics();
      c.add(g);
      const tarih = yaz(s, c, x0 + 908, y0 + 66, `Son bildirim: ${isGun(is.at).toLocaleLowerCase('tr')}`, 22, UI.muted, 1, 800);
      fitText(yaz(s, c, x + 4, y0 + 66, '', 30), is.ad, w - tarih.width - 30, 30, 18);
      fitText(yaz(s, c, x + 4, y0 + 102, '', 22, UI.muted, 0, 800), is.short + (is.simdi ? ` · bugünkü adı ${is.simdi}` : ''), w - 8, 22, 14);
      kutu(g, x, y0 + 130, w, 250, 0x0a2023);
      yaz(s, c, x + 26, y0 + 166, `${is.kisi} farklı oyuncu bildirdi`, 27);
      [...NEDENLER]
        .sort((a, b) => (is.nedenler[b[0]] ?? 0) - (is.nedenler[a[0]] ?? 0))
        .forEach(([k, t], i) => {
          const n = is.nedenler[k] ?? 0;
          const nx = x + 26 + (i % 2) * 428;
          const ny = y0 + 210 + Math.floor(i / 2) * 42;
          yaz(s, c, nx, ny, t, 24, n ? UI.cream : UI.muted, 0, 800);
          yaz(s, c, nx + 380, ny, String(n), 25, n ? '#ffffff' : UI.muted, 1);
        });
      yaz(s, c, x + 26, y0 + 346, 'Bildirim sayısı kanıt değildir.', 23, UI.goldHex, 0, 800);
      const son = is.islem?.[is.islem.length - 1];
      if (son) yaz(s, c, x + w - 26, y0 + 346, `${isGun(son.at)}: ${son.ne === 'ad' ? 'ad kaldırıldı' : 'uyarıldı'}`, 23, UI.muted, 1, 800);
      const durur = adDuruyor(is);
      c.add(txt(s, x + 4, y0 + 402, durur ? 'Uyarı Posta kutusuna düşer. Adı kaldırılan oyuncu yeni ad seçer.\nİkisi de önce onay sorar.' : 'Uyarı Posta kutusuna düşer, önce onay sorar.\nBildirilen ad artık kullanılmıyor, kaldırılacak ad yok.', 23, UI.muted, 800, { lineSpacing: 7 }));
      dugme(s, c, x + 140, y0 + 536, DUGME_W, 72, kapatYazi(), () => void kapat(), UI.slate).setEnabled(!busy);
      dugme(s, c, x + w / 2, y0 + 536, DUGME_W, 72, 'Adı kaldır', adKaldir, UI.red).setEnabled(!busy && durur);
      dugme(s, c, x + w - 140, y0 + 536, DUGME_W, 72, busy ? 'Bekle…' : 'Uyar', () => void uyar(), UI.amber).setEnabled(!busy);
    });
  render();
  if (ilk.durum === 'yeni') void yaptir(kutuDurum(ilk.ref, 'acik'), true);
}

interface Onay {
  ad: string;
  /** Kime yapılıyor. */
  kim: string;
  metin: string;
  /** Gönderilecek metin (uyarı). */
  alinti?: string;
  tamam: string;
  renk: number;
  run: () => Promise<void>;
}

/** Geri dönüşü olmayan iş öncesi onay. */
function onay(s: Phaser.Scene, o: Onay) {
  const p = pencere(s, 1300, o.renk);
  const W = 760;
  const h = o.alinti ? 520 : 372;
  p.ciz(W, h, o.ad, (c, x0, y0) => {
    fitText(yaz(s, c, x0 + W / 2, y0 + 74, '', 30, '#ffffff', 0.5), o.kim, W - 80, 30, 18);
    c.add(txt(s, x0 + W / 2, y0 + 104, o.metin, 23, UI.cream, 800, { align: 'center', wordWrap: { width: W - 100 }, lineSpacing: 5 }).setOrigin(0.5, 0));
    if (o.alinti) alan(s, c, x0 + 28, y0 + 184, W - 56, 206, { text: o.alinti, run: () => void uzunYazi(s, { baslik: 'Uyarı', value: o.alinti!, max: 0, oku: true }) });
    const by = y0 + h - 68;
    dugme(s, c, x0 + 28 + 170, by, 340, 76, 'Vazgeç', p.close, UI.slate, 26);
    dugme(s, c, x0 + W - 28 - 170, by, 340, 76, o.tamam, () => {
      p.close();
      void o.run();
    }, o.renk, 26);
  });
}
