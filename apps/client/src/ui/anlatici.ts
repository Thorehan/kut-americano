import Phaser from 'phaser';
import { GAME_H, GAME_W, UI } from '../layout';
import { sfx } from '../sfx';
import { type IpucuYeri, ipucuAcik, ipucuGor, ipucuGoruldu, karsilamaBekliyor } from '../ustaIpucu';
import { Button } from './Button';
import { promptOpen } from './htmlPrompt';
import { loginBusy } from './login';
import { header, onTap, popOut, txt } from './text';
import { DUR, EASE, decorative, dur } from './tokens';
import { type UstaYuz, ustaBust, ustaTam } from './ustaCiz';

/** Usta'nın balonları: her ekrana ilk girişte bir kez, "Anladım" ile kapanır (masada hiç çıkmaz). */
const METIN: Record<IpucuYeri, { yuz: UstaYuz; baslik: string; yazi: string }> = {
  menu: { yuz: 'anlatan', baslik: 'Burası ana menü.', yazi: "Online oynamak için Online Oyna'ya, alışmak için Botlarla Oyna'ya dokun." },
  mac: { yuz: 'anlatan', baslik: 'Rakiplerini burada bulursun.', yazi: 'Önce oyun türünü, sonra masanı seç. Giriş ücretini herkes koyar, potu kazanan alır.' },
  bot: { yuz: 'neseli', baslik: 'Burada acele yok.', yazi: 'Botlarla istediğin kadar alış. Vaktin azsa Kısa oyunu seç, beş elde biter.' },
  lobi: { yuz: 'neseli', baslik: 'Arkadaşlarınla burada buluşursun.', yazi: 'Oda kurup kodunu gönder ya da sana gelen dört haneli kodu gir.' },
  oda: { yuz: 'anlatan', baslik: 'Masan kuruldu.', yazi: 'Arkadaşların kodla gelir, boş koltukta bot oynar. Herkes hazır olunca oyun başlar.' },
  odaKatil: { yuz: 'neseli', baslik: 'Odaya girdin.', yazi: "Hazırım'a dokun. Herkes hazır olunca oyun başlar, boş koltukta bot oynar." },
  profil: { yuz: 'sakin', baslik: 'Burası senin köşen.', yazi: "Resmin, adın ve sonuçların burada. Masadaki hâlini Görünüm'de ayarla." },
  gorevler: { yuz: 'anlatan', baslik: 'Bugünün işleri burada.', yazi: 'Görevini bitirince ödülünü buradan al. Günlük giriş hediyeni de unutma.' },
  rozetler: { yuz: 'neseli', baslik: 'Emeğin burada görünür.', yazi: 'Oynadıkça rozet kazanırsın. Birine dokun, nasıl alınacağını gör.' },
  magaza: { yuz: 'anlatan', baslik: 'Burası mağaza.', yazi: 'Taşını, masanı, ıstakanı burada değiştirirsin. Küt Puanını oynadıkça kazanırsın.' },
  arkadaslar: { yuz: 'neseli', baslik: 'Dostlarını buraya yaz.', yazi: 'Arkadaşını oyun adıyla ekle, çevrimiçi olunca oyuna çağır.' },
  posta: { yuz: 'anlatan', baslik: 'Haberler buraya gelir.', yazi: "Hediye gelirse mesajı aç, Al'a dokun." },
  pass: { yuz: 'neseli', baslik: 'Küt Pass bir ay sürer.', yazi: 'Oynadıkça puan toplar, kademe atlar, sıradaki ödülü alırsın.' },
};

type Kap = Phaser.GameObjects.Container;
const KREM = 0xfff4dc;
const MUREKKEP = 0x2b2118;
const DERINLIK = 8600; // günlük ödül (8000) ve pencerelerin üstünde, bildirimlerin altında

/** Ekranı karartan başka bir pencere açık mı (`kap`: ipucunun ait olduğu pencere sayılmaz). */
function baskaPencere(s: Phaser.Scene, kap?: Kap, haric?: Kap): boolean {
  if (promptOpen() || loginBusy()) return true;
  return s.children.list.some((o) => {
    if (!(o instanceof Phaser.GameObjects.Container) || o === kap || o === haric || !o.active || o.getData('closing')) return false;
    const d = o.list[0];
    return d instanceof Phaser.GameObjects.Rectangle && d.width >= GAME_W && d.height >= GAME_H && !!d.input?.enabled;
  });
}

/** Krem konuşma kutusu; kuyruğu soldaki Usta'yı gösterir. */
function kutu(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, kuyrukY: number) {
  g.fillStyle(0x000000, 0.3).fillRoundedRect(x, y + 8, w, h, 34);
  g.fillStyle(MUREKKEP, 1).fillRoundedRect(x - 6, y - 6, w + 12, h + 12, 40);
  g.fillTriangle(x + 4, kuyrukY - 32, x - 58, kuyrukY, x + 4, kuyrukY + 32);
  g.fillStyle(KREM, 1).fillRoundedRect(x, y, w, h, 34);
  g.fillTriangle(x + 6, kuyrukY - 21, x - 42, kuyrukY, x + 6, kuyrukY + 21);
}

/** Karartma + içerik kabı. İlk çocuk tam ekran dokunmatik dikdörtgen: diğer pencereler bunu açık pencere sayar, bekler. */
function sahne(s: Phaser.Scene, koyu: number, isik?: [number, number, number, number]): { c: Kap; ic: Kap; arka: Phaser.GameObjects.Rectangle } {
  const c = s.add.container(0, 0).setDepth(DERINLIK);
  const arka = s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, isik ? 0 : koyu).setOrigin(0).setInteractive();
  c.add(arka);
  if (isik) {
    // ışıklı yer karartılmaz; tuvalin dışı pageDim ile aynı oranda kararır
    const [x, y, w, h] = isik;
    const g = s.add.graphics().setData('pageDim', koyu);
    g.fillStyle(0x000000, koyu);
    g.fillRect(0, 0, GAME_W, y).fillRect(0, y + h, GAME_W, GAME_H - y - h).fillRect(0, y, x, h).fillRect(x + w, y, GAME_W - x - w, h);
    g.lineStyle(5, UI.gold, 1).strokeRoundedRect(x, y, w, h, 22);
    c.add(g);
  }
  const ic = s.add.container(0, 0);
  c.add(ic);
  c.setAlpha(0);
  s.tweens.add({ targets: c, alpha: 1, duration: dur(DUR.base), ease: EASE.out });
  if (decorative()) {
    ic.setY(26);
    s.tweens.add({ targets: ic, y: 0, duration: DUR.slow, ease: EASE.spring });
  }
  return { c, ic, arka };
}

/** Menü balonunda ışıklı kalan yer: Online Oyna ve Botlarla Oyna. */
const MENU_ISIK: [number, number, number, number] = [424, 268, 432, 210];

const X = 297;
const Y = 487;
/**
 * Ana düğmesi altta olan pencerede balon düğmenin hemen üstünde durur (BAŞLA 478'de).
 * Ekranın üstüne alınmaz: rozet bildirimleri orada çıkar.
 */
const YUKARIDA: Partial<Record<IpucuYeri, number>> = { bot: 250 };
const W = 953;
const H = 206;

function balon(s: Phaser.Scene, yer: IpucuYeri, bitti: () => void): Kap {
  const m = METIN[yer];
  const y = YUKARIDA[yer] ?? Y;
  const { c, ic, arka } = sahne(s, 0.5, yer === 'menu' ? MENU_ISIK : undefined);
  const g = s.add.graphics();
  kutu(g, X, y, W, H, y + 104);
  ic.add([g, ustaBust(s, 150, y + 103, 229, m.yuz)]);
  const baslik = txt(s, X + 42, 0, m.baslik, 33, '#2b2118', 900);
  const yazi = txt(s, X + 42, 0, m.yazi, 29, '#2b2118', 700, { wordWrap: { width: 654 }, lineSpacing: 2 });
  const y0 = y + (H - baslik.height - 4 - yazi.height) / 2;
  baslik.setY(y0);
  yazi.setY(y0 + baslik.height + 4);
  const kapat = () => {
    ipucuGor(yer);
    popOut(s, c, bitti);
  };
  const dugme = new Button(s, X + W - 30 - 98, y + H / 2, 196, 78, 'Anladım', kapat, UI.green, 28).setHitSize(212, 110);
  // kutunun dışına dokunmak kapatmaz: düğme bir kez kıpırdar
  arka.on('pointerdown', () => {
    if (decorative() && !s.tweens.isTweening(dugme)) s.tweens.add({ targets: dugme, scale: 1.07, duration: 110, yoyo: true });
  });
  ic.add([baslik, yazi, dugme]);
  c.setData('ustaKapat', kapat);
  sfx.select();
  return c;
}

interface Secenek {
  /** İpucunun ait olduğu pencere: kapanırsa ipucu çıkmaz (açıksa birlikte gider). */
  kap?: Kap;
  /** Ekran hâlâ bu ipucunun ekranı mı (sekme ya da görünüm değiştiyse sırasını sonraki girişe bırakır). */
  gecerli?: () => boolean;
  /** Ekran bu kadar süre penceresiz kalınca çıkar (ms). */
  sakin?: number;
  /** Doğruyken balon bekler (ör. önce açılacak pencere sırada). */
  mesgul?: () => boolean;
}

/**
 * Bu ekrana ilk girişse Usta'nın balonunu gösterir. Başka pencere (günlük ödül, yarım oyun, giriş, onay…) açıkken
 * bekler, üst üste binmez. "Anladım"a basılmadan ekrandan çıkılırsa sonraki girişte yeniden çıkar.
 */
export function ustaIpucu(s: Phaser.Scene, yer: IpucuYeri, o: Secenek = {}) {
  const bekle = (s.data.get('ustaBekleyen') as Set<IpucuYeri> | undefined) ?? new Set<IpucuYeri>();
  s.data.set('ustaBekleyen', bekle);
  const cikmaz = () => !ipucuAcik() || ipucuGoruldu(yer) || karsilamaBekliyor();
  if (cikmaz() || bekle.has(yer)) return;
  bekle.add(yer);
  const sakin = o.sakin ?? 350;
  let bos = 0;
  let c: Kap | null = null;
  const t = s.time.addEvent({ delay: 125, loop: true, callback: () => bak() });
  const birak = () => {
    t.remove(false);
    bekle.delete(yer);
  };
  const bak = () => {
    const gitti = (o.kap && (!o.kap.active || o.kap.getData('closing'))) || (o.gecerli && !o.gecerli());
    if (gitti) {
      birak();
      if (c?.active) popOut(s, c);
      return;
    }
    if (c) {
      // balon açıkken üstüne başka pencere açıldıysa (ör. Ayarlar) balon çekilir, görülmüş sayılmaz; pencere kapanınca yeniden çıkar
      if (c.active && !c.getData('closing') && baskaPencere(s, o.kap, c)) {
        const k = c;
        c = null;
        bos = 0;
        popOut(s, k);
      }
      return;
    }
    if (cikmaz()) return birak();
    if (o.mesgul?.() || baskaPencere(s, o.kap) || s.cameras.main.fadeEffect.isRunning) return void (bos = 0);
    bos += 125;
    if (bos < sakin) return;
    c = balon(s, yer, birak);
  };
  s.events.once('shutdown', () => bekle.delete(yer));
}

/** Android geri tuşu: açık balon ya da karşılama varsa kapatır (karşılamada "Oyuna geç" sayılır). */
export function ustaGeri(s: Phaser.Scene): boolean {
  const c = s.children.list.find((o) => o.active && !o.getData('closing') && o.getData('ustaKapat')) as Kap | undefined;
  if (!c) return false;
  (c.getData('ustaKapat') as () => void)();
  return true;
}

/** İlk açılış: Usta el sallar, iki yol sunar. `getir`: oyunun yeni adresinde, eski hesabını getirecek oyuncuya alt satır. */
export function ustaKarsilama(s: Phaser.Scene, o: { ogret: () => void; gec: () => void; getir?: () => void }) {
  const { c, ic } = sahne(s, 0.62);
  const x = 478;
  const y = 176;
  const w = 780;
  const h = 384;
  const g = s.add.graphics();
  kutu(g, x, y, w, o.getir ? h + 54 : h, y + 124);
  ic.add([ustaTam(s, 226, 692, 1.1, 'selam', 'neseli', decorative()), g]);
  ic.add(header(s, x + w / 2, y + 2, 'HOŞ GELDİN!').setScale(1.45));
  ic.add(txt(s, x + 48, y + 70, 'Ben bu kıraathanenin ustasıyım.', 35, '#2b2118', 900));
  ic.add(txt(s, x + 48, y + 126, 'Burada her elin ayrı bir kuralı var. Yeniysen yanında dururum, adım adım gösteririm.', 31, '#2b2118', 700, { wordWrap: { width: w - 96 }, lineSpacing: 4 }));
  const bitir = (fn: () => void) => () => popOut(s, c, fn);
  const by = y + h - 76;
  ic.add(new Button(s, x + w / 2 - 128, by, 318, 80, 'Adım adım öğret', bitir(o.ogret), UI.green, 29));
  ic.add(new Button(s, x + w / 2 + 174, by, 246, 80, 'Oyuna geç', bitir(o.gec), UI.slate, 29));
  if (o.getir) {
    const soru = txt(s, 0, y + h + 8, 'Daha önce oynadın mı?', 26, '#5a4a38', 700).setOrigin(0, 0.5);
    const bag = txt(s, 0, y + h + 8, 'Hesabını getir', 26, '#0f6a9c', 900).setOrigin(0, 0.5);
    soru.setX(x + (w - soru.width - 12 - bag.width) / 2);
    bag.setX(soru.x + soru.width + 12);
    const alan = s.add.rectangle(bag.x + bag.width / 2, y + h + 8, bag.width + 60, 60, 0, 0).setInteractive({ useHandCursor: true });
    onTap(alan, o.getir);
    ic.add([soru, bag, s.add.rectangle(bag.x + bag.width / 2, y + h + 24, bag.width, 2, 0x0f6a9c), alan]);
  }
  c.setData('ustaKapat', bitir(o.gec));
}
