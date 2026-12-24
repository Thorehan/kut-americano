import Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { KUTU_DERECELERI, type KutuKaynak, type KutuSonuc, PARCA_GEREK, type ParcaTest, derece, parcaTest, parcaView, toplananlar } from '../parca';
import { THEMES, ownsTheme } from '../profile';
import { sfx } from '../sfx';
import { Button } from './Button';
import { icon } from './icons';
import { netYok } from './internetsiz';
import { showNotice } from './notice';
import { DERECE } from './parcaCiz';
import { parcaPencere } from './parcaGeri';
import { kutuAc } from './parcaKutusu';
import { fitText, header, onTap, panel, popIn, popOut, txt } from './text';

/** Test oyuncusunun parça kutusu araçları (K15). Yetkiyi sunucu denetler; yalnız kendi hesabında çalışır. */
const MOR = 0x8a55ec;
type KD = (typeof KUTU_DERECELERI)[number];

const KAYNAK: [KutuKaynak, string][] = [['oyun', 'Oyun'], ['gun', '7. gün'], ['hos', 'Karşılama'], ['kp', 'KP'], ['pass', 'Pass'], ['video', 'Video']];
const DERECELER: [KD | null, string][] = [[null, 'Rastgele'], ...KUTU_DERECELERI.map((d): [KD, string] => [d, DERECE[d].ad])];
const SONUC: [KutuSonuc['tur'] | null, string][] = [[null, 'Çekiliş'], ['parca', 'Parça'], ['kopya', 'Kopya'], ['biten', 'Biten']];

// pencere kapanıp açılınca seçimler durur
let kaynak: KutuKaynak = 'oyun';
let derecesi: KD | null = null;
let sonucu: KutuSonuc['tur'] | null = null;
let sira = 0;

export function parcaTestPenceresi(scene: Phaser.Scene, depth: number, degisti: () => void) {
  const W = 860;
  const H = 540;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2 + 10;
  const c = scene.add.container(0, 0).setDepth(depth);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 22, UI.panel, 0.99, MOR, 1);
  c.add([dim, scene.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive(), g, header(scene, GAME_W / 2, y0, 'PARÇA KUTUSU', MOR)]);
  const kapat = () => {
    kaydiSil();
    popOut(scene, c);
    degisti();
  };
  const kaydiSil = parcaPencere(scene, kapat);
  onTap(dim, kapat);
  c.add(new Button(scene, x0 + W - 8, y0 + 8, 46, 46, '', kapat, UI.red).setIcon(icon('close'), 22).setHitSize(86, 86));
  const durum = txt(scene, x0 + 28, y0 + 48, '', 16, UI.muted, 800).setOrigin(0, 0.5);
  c.add(durum);

  let mesgul = false;
  const yap = async (t: ParcaTest, tamam: string): Promise<boolean> => {
    if (mesgul || netYok(scene, depth + 50)) return false;
    mesgul = true;
    const ok = await parcaTest(t);
    mesgul = false;
    if (!c.active) return false;
    if (ok) sfx.select();
    else sfx.error();
    showNotice(scene, ok ? 'success' : 'warn', ok ? tamam : 'Sunucu kabul etmedi ya da bağlantı yok', { depth: depth + 50 });
    yenile();
    return ok;
  };

  const bw = 150;
  const bx = (i: number) => x0 + W - 28 - bw / 2 - (3 - i) * (bw + 10);
  const secim = <T>(y: number, ad: string, l: [T, string][], deger: () => T, yaz: (v: T) => void) => {
    c.add(txt(scene, x0 + 28, y, ad, 19, '#ffffff', 900).setOrigin(0, 0.5));
    // beşinci ve altıncı seçenek satıra sığsın diye düğmeler daralır
    const en = l.length > 5 ? 112 : l.length > 4 ? 130 : bw;
    const bs = l.map(([v, s], i) =>
      new Button(scene, x0 + W - 28 - en / 2 - (l.length - 1 - i) * (en + 10), y, en, 48, s, () => {
        yaz(v);
        boya();
      }, UI.slate, 17),
    );
    const boya = () => bs.forEach((b, i) => b.setSelected(l[i][0] === deger(), UI.slate));
    boya();
    c.add(bs);
  };
  secim(y0 + 104, 'Kaynak', KAYNAK, () => kaynak, (v) => (kaynak = v));
  secim(y0 + 166, 'Derece', DERECELER, () => derecesi, (v) => (derecesi = v));
  secim(y0 + 228, 'Sonuç', SONUC, () => sonucu, (v) => (sonucu = v));

  const ver = () => yap({ op: 'ver', k: kaynak, ...(derecesi ? { derece: derecesi } : {}), ...(sonucu ? { sonuc: sonucu } : {}) }, 'Kutu eklendi');
  c.add(new Button(scene, x0 + W - 28 - 155, y0 + 294, 310, 54, 'Kutu ver ve aç', async () => {
    const eski = new Set(parcaView()?.kutular.map((k) => k.id));
    if (!(await ver())) return;
    const yeni = parcaView()?.kutular.find((k) => !eski.has(k.id));
    if (yeni) kutuAc(scene, { id: yeni.id, bitince: yenile });
  }, UI.green, 19));
  c.add(new Button(scene, x0 + W - 28 - 310 - 10 - 155, y0 + 294, 310, 54, 'Yalnız kutu ver', () => void ver(), UI.blue, 19));

  // 6/7 yap: sahip olunmayan, parçası olan eşyalar
  const adaylar = () => THEMES.filter((t) => !ownsTheme(t.id) && (derece(t) ?? 'siradan') !== 'siradan');
  c.add(txt(scene, x0 + 28, y0 + 372, `${PARCA_GEREK - 1}/${PARCA_GEREK} yap`, 19, '#ffffff', 900).setOrigin(0, 0.5));
  const ad = txt(scene, bx(1) + 5, y0 + 372, '', 18, UI.cream, 900).setOrigin(0.5);
  const gez = (d: number) => () => {
    sira += d;
    yenile();
  };
  c.add([
    ad,
    new Button(scene, bx(0) - 45, y0 + 372, 60, 48, '‹', gez(-1), UI.slate, 24),
    new Button(scene, bx(2) + 55, y0 + 372, 60, 48, '›', gez(1), UI.slate, 24),
    new Button(scene, bx(3) + 5, y0 + 372, bw - 10, 48, 'Yap', () => {
      const t = adaylar()[sira];
      if (t) void yap({ op: 'eksik', esya: t.id }, `${t.name}: sıradaki kutu tamamlar`);
    }, UI.blue, 18),
  ]);

  c.add(new Button(scene, x0 + 28 + 195, y0 + H - 56, 390, 56, 'Süreleri aç (7. gün, hafta)', () => void yap({ op: 'sure' }, 'Süreler açıldı'), UI.slate, 18));
  let emin = false;
  const sil = new Button(scene, x0 + W - 28 - 195, y0 + H - 56, 390, 56, 'Parçaları sıfırla', async () => {
    if (!emin) {
      emin = true;
      sil.setLabel('Emin misin? Geri alınamaz');
      return;
    }
    emin = false;
    sil.setLabel('Parçaları sıfırla');
    await yap({ op: 'sifirla' }, 'Parçalar, kutular ve parçayla açılan eşyalar silindi');
  }, UI.red, 18);
  c.add(sil);

  function yenile() {
    if (!c.active) return;
    const l = adaylar();
    sira = l.length ? (sira + l.length) % l.length : 0;
    fitText(ad, l[sira]?.name ?? 'Hepsi sende', 240, 18, 13);
    const v = parcaView();
    durum.setText(v ? `Bekleyen kutu ${v.kutular.length} · toplanan eşya ${toplananlar().length} · birleştirilen ${v.acik.length}` : 'Parça kutuları bu sunucuda kapalı');
  }
  yenile();
  popIn(scene, c);
}
