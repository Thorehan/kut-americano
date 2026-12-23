import Phaser from 'phaser';
import { GAME_W, UI } from '../layout';
import { currentWhere, onFriends, respond, socialView } from '../net/friends';
import { sfx } from '../sfx';
import { DAVET_DERINLIK, DAVET_H, DAVET_Y, davetYeri } from '../view/davetKarti';
import { ISTEK_MS, IstekSirasi, type Istek } from '../view/istekKarti';
import { Button } from './Button';
import { avatar } from './hud';
import { icon } from './icons';
import { netYok } from './internetsiz';
import { showNotice } from './notice';
import { fitName, txt } from './text';
import { decorative } from './tokens';

const SAKLA = 'kut-istek-gorulen';
let sira: IstekSirasi | null = null;

/**
 * Ekranlar arasında ortak: ekran değişince kart kalan süresiyle sürer. Maçta gelen istek de burada "görüldü" olur.
 * Anlık istek (net/friends `friendRequest`) önce listeye yazılır, aynı anda haber verilir: kart için liste yeter;
 * böylece oyun kapalıyken gelen istek ve bildirimi bilmeyen eski sunucu da aynı yoldan geçer.
 */
function siraAl(): IstekSirasi {
  if (sira) return sira;
  let eski: [string, number][] = [];
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SAKLA) ?? '[]');
    if (Array.isArray(v)) eski = v.filter((k): k is [string, number] => Array.isArray(k) && typeof k[0] === 'string' && typeof k[1] === 'number');
  } catch {
    /* depolama yok ya da bozuk */
  }
  const s = (sira = new IstekSirasi(new Map(eski)));
  const oku = () => {
    const v = socialView();
    if (!v) return s.temizle();
    const yeni = s.guncelle(v.incoming, currentWhere() === 'game');
    if (!yeni) return;
    try {
      localStorage.setItem(SAKLA, JSON.stringify(yeni));
    } catch {
      /* depolama yok */
    }
  };
  onFriends(oku);
  oku();
  return s;
}

/** Arkadaşlık isteği kartı: davet kartının dilinde, altında kalan süreyi gösteren ince altın çizgi. */
function istekKarti(scene: Phaser.Scene, r: Istek, onKabul: () => void, onKapat: () => void) {
  const w = 620;
  const hh = DAVET_H;
  const x0 = GAME_W / 2 - w / 2;
  const y0 = DAVET_Y;
  const ad = r.card?.name ?? 'Oyuncu';
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x0, y0 + 6, w, hh, 22);
  g.fillStyle(0x0c2c21, 0.98).fillRoundedRect(x0, y0, w, hh, 22);
  g.lineStyle(3, UI.gold, 1).strokeRoundedRect(x0, y0, w, hh, 22);
  const c = scene.add.container(0, 0, [g]);
  c.add(scene.add.zone(x0, y0, w, hh).setOrigin(0).setInteractive()); // kartın boş yerine dokunmak alttakine geçmez
  const ag = scene.add.graphics();
  c.add(ag);
  c.add(avatar(scene, ag, x0 + 52, y0 + hh / 2, 28, r.card?.color ?? 0x3b8fe6, r.card?.avatar ?? ad.slice(0, 1).toLocaleUpperCase('tr')));
  c.add(fitName(txt(scene, x0 + 98, y0 + 12, '', 22, '#ffffff', 900), ad, w - 98 - 235, 22, 17));
  c.add(txt(scene, x0 + 98, y0 + 45, 'Arkadaşın olmak istiyor', 17, UI.muted, 800));
  c.add(new Button(scene, x0 + w - 150, y0 + hh / 2, 150, 60, 'Kabul', onKabul, UI.green, 20).setIcon(icon('check'), 22).setHitSize(150, 86));
  c.add(new Button(scene, x0 + w - 36, y0 + hh / 2, 48, 48, '', onKapat, UI.slate).setIcon(icon('close'), 20).setHitSize(70, 86));
  const cz = scene.add.graphics();
  c.add(cz);
  const sure = (oran: number) => {
    cz.clear();
    cz.fillStyle(0xffffff, 0.14).fillRoundedRect(x0 + 24, y0 + hh - 9, w - 48, 4, 2);
    if (oran > 0.01) cz.fillStyle(UI.gold, 0.9).fillRoundedRect(x0 + 24, y0 + hh - 9, (w - 48) * oran, 4, 2);
  };
  return { c, sure };
}

/**
 * Gelen arkadaşlık isteğini bu ekranın en üstünde gösterir (menü, oda, profil, mağaza; masada kurulmaz).
 * `bekle` doğruyken (davet kartı duruyor, maça giriliyor) kart yoktur ve süresi işlemez.
 */
export function istekIzle(scene: Phaser.Scene, o: { bekle: () => boolean; derinlik?: number }): void {
  const s = siraAl();
  let kart: ReturnType<typeof istekKarti> | null = null;
  let key = '';
  const kaldir = () => {
    kart?.c.destroy();
    kart = null;
    key = '';
  };
  const kabul = (r: Istek) => {
    if (netYok(scene, o.derinlik && o.derinlik + 1)) return;
    sfx.select();
    s.kapat();
    void respond(r.ref, true).then((q) => {
      if (!scene.sys.isActive()) return;
      showNotice(scene, q.ok ? 'success' : 'warn', q.ok ? `Artık arkadaşsınız: ${r.card?.name ?? 'Oyuncu'}` : q.message, o.derinlik ? { depth: o.derinlik + 1 } : {});
    });
  };
  const adim = (ms: number) => {
    const r = o.bekle() ? null : s.aktif;
    if (!r) return kaldir();
    if (key !== r.ref || !kart?.c.active) {
      kaldir();
      key = r.ref;
      kart = istekKarti(scene, r, () => kabul(r), () => s.kapat());
      const p = davetYeri(true, GAME_W);
      kart.c.setName('istek-karti').setDepth(o.derinlik ?? DAVET_DERINLIK).setPosition(p.x, p.y).setScale(p.scale);
      if (decorative()) {
        kart.c.setAlpha(0);
        scene.tweens.add({ targets: kart.c, alpha: 1, duration: 220 });
      }
      sfx.select();
    } else s.ilerle(ms);
    kart?.sure(s.kalan / ISTEK_MS);
  };
  // davet kartından (900 ms) sonra: ikisi birden bekliyorsa önce davet çıkar
  const ilk = scene.time.delayedCall(1100, () => {
    let son = scene.time.now;
    scene.time.addEvent({
      delay: 100,
      loop: true,
      callback: () => {
        const ms = scene.time.now - son;
        son = scene.time.now;
        adim(ms);
      },
    });
  });
  scene.events.once('shutdown', () => ilk.remove(false));
}
