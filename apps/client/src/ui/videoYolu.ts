import Phaser from 'phaser';
import { UI } from '../layout';
import { videoBekliyor, videoGunu, videoIzlendi } from '../parca';
import { KP, VIDEO_DAILY_LIMIT, VIDEO_REWARDS, videosLeft } from '../profile';
import { icon } from './icons';
import { showNotice } from './notice';
import { kapaliKutu } from './parcaCiz';
import { HATA_YAZI, kutuAcSirayla } from './parcaKutusu';
import { oranPenceresi } from './parcaWin';
import { onTap, txt } from './text';

/**
 * Günün video yolu: jetonlar ve son basamakta kapalı parça kutusu. İzlenen jeton dolar; sıra kutuya gelince kutu
 * durağan ışıkla öne çıkar (hiçbir şey büyüyüp küçülmez), alınınca tik gelir. Sayıyı ve kutuyu sunucu belirler
 * (`parca.video`); alan yoksa bu yol hiç çizilmez, eski beş yuvarlak kalır.
 */
export interface VideoYol {
  /** Bugün sayılan video. */
  say: number;
  /** Kaçıncı video kutu verir. */
  gerek: number;
  /** Bugünkü kutu alındı. */
  alindi: boolean;
  /** Bugün kalan hak kutuya yetiyor (kaynak gün ortasında açıldıysa yetmeyebilir). */
  yeter: boolean;
}

/** Tasarım görüntüsü için elle verilen yol (yalnız geliştirme ve VITE_E2E derlemesi). */
let denemeYol: VideoYol | null = null;
if (typeof window !== 'undefined' && (import.meta.env.DEV || import.meta.env.VITE_E2E)) (window as unknown as { __videoYol?: (v: VideoYol | null) => void }).__videoYol = (v) => void (denemeYol = v);

export function videoYol(): VideoYol | null {
  if (denemeYol) return denemeYol;
  const v = videoGunu();
  // kutunun basamağı yolda yoksa (sunucu farklı sayı gönderirse) kutu sözü verilmez
  return v && v.gerek >= 1 && v.gerek <= VIDEO_DAILY_LIMIT ? { say: v.say, gerek: v.gerek, alindi: v.kutu, yeter: videosLeft() >= v.gerek - v.say } : null;
}

/** Sıradaki video kutuyu veriyor. */
export const siradaKutu = (y: VideoYol | null): boolean => !!y && !y.alindi && y.say === y.gerek - 1 && videosLeft() > 0;

/** Video düğmesinin yazısı: kutu sıradaysa "Parça kutusu", değilse verilen yazı. */
export const videoYazi = (yazi: string): string => (siradaKutu(videoYol()) ? 'Parça kutusu' : yazi);

export interface VideoYolOlcu {
  /** Basamaklar arası. */
  ara: number;
  jeton: number;
  kutu: number;
  /** Basamakların altında ne verdikleri yazar. */
  yazili?: boolean;
  /** Kutunun dokunma alanı (kutunun ortasından dx, dy kayık); verilmezse kutu dokunulmaz. */
  dokun?: { w: number; h: number; dx?: number; dy?: number };
  /** Sıradaki kutunun ışığı en çok bu kadar taşar (dar yerde komşulara değmesin); verilmezse kutuyla orantılı. */
  isik?: number;
  /** Olasılıklar penceresinin derinliği. */
  derinlik: number;
}

/** Yolu (x, y) ortalı çizer. */
export function videoYoluCiz(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, v: VideoYol, o: VideoYolOlcu) {
  const n = VIDEO_DAILY_LIMIT;
  // kutu jetondan geniş: onun basamağı fark kadar uzar, yolun tamamı ortada kalır
  const fark = (o.kutu - o.jeton) / 2;
  const yer = (i: number) => x - ((n - 1) * o.ara) / 2 - fark + i * o.ara + (i >= v.gerek ? 2 * fark : i === v.gerek - 1 ? fark : 0);
  const kal = Math.max(3, o.jeton * 0.2);
  const g = scene.add.graphics();
  g.fillStyle(0x06191b, 1).fillRoundedRect(yer(0), y - kal / 2 - 1.5, yer(n - 1) - yer(0), kal + 3, kal / 2 + 1);
  g.fillStyle(0x2a4d51, 1).fillRoundedRect(yer(0), y - kal / 2, yer(n - 1) - yer(0), kal, kal / 2);
  if (v.say > 1) g.fillStyle(UI.gold, 1).fillRoundedRect(yer(0), y - kal / 2, yer(Math.min(n, v.say) - 1) - yer(0), kal, kal / 2);
  c.add(g);
  const sirada = siradaKutu(v);
  for (let i = 0; i < n; i++) {
    const px = yer(i);
    const dolu = i < v.say;
    const r = o.jeton / 2;
    if (i === v.gerek - 1) {
      const kh = (o.kutu * 210) / 380;
      const kg = scene.add.graphics();
      if (sirada) {
        if (o.isik) kg.fillStyle(0xffd76a, 0.4).fillRoundedRect(px - o.kutu / 2 - o.isik, y - kh / 2 - o.isik, o.kutu + 2 * o.isik, kh + 2 * o.isik, o.kutu * 0.1 + o.isik).fillStyle(0xffd76a, 1).fillRoundedRect(px - o.kutu / 2 - 2.5, y - kh / 2 - 2.5, o.kutu + 5, kh + 5, o.kutu * 0.1 + 1);
        else for (const [d, a] of [[0.32, 0.16], [0.2, 0.26], [0.09, 0.5]]) kg.fillStyle(0xffd76a, a).fillRoundedRect(px - o.kutu * (0.5 + d), y - kh / 2 - o.kutu * d, o.kutu * (1 + 2 * d), kh + 2 * o.kutu * d, o.kutu * (0.08 + d));
      } else kg.fillStyle(0x06191b, 1).fillRoundedRect(px - o.kutu / 2 - 1.5, y - kh / 2 - 1.5, o.kutu + 3, kh + 3, o.kutu * 0.1);
      const im = kapaliKutu(scene, px, y, o.kutu);
      c.add([kg, im]);
      const verilmez = !v.alindi && !v.yeter && !videoBekliyor();
      if (v.alindi || verilmez) im.setAlpha(0.55);
      if (v.alindi) {
        const t = Math.max(7, o.kutu * 0.2);
        c.add([scene.add.graphics().fillStyle(0x06191b, 1).fillCircle(px, y, t + 1.5).fillStyle(0x21a957, 1).fillCircle(px, y, t), scene.add.image(px, y, icon('check')).setDisplaySize(t * 1.4, t * 1.4)]);
      }
      if (o.dokun) {
        const z = scene.add.zone(px + (o.dokun.dx ?? 0), y + (o.dokun.dy ?? 0), o.dokun.w, o.dokun.h).setInteractive({ useHandCursor: true });
        onTap(z, () => oranPenceresi(scene, o.derinlik));
        c.add(z);
      }
    } else {
      const jg = scene.add.graphics().fillStyle(0x06191b, 1).fillCircle(px, y, r + 1.5);
      if (!dolu) jg.fillStyle(0x2a4d51, 1).fillCircle(px, y, r);
      c.add(jg);
      const im = scene.add.image(px, y, 'coin').setDisplaySize(o.jeton, o.jeton);
      if (!dolu) im.setAlpha(0.3);
      c.add(im);
    }
    if (o.yazili) {
      const kutulu = i === v.gerek - 1;
      c.add(txt(scene, px, y + o.jeton / 2 + 16, `+${VIDEO_REWARDS[i]}`, 14, dolu ? UI.muted : '#ffffff', 900).setOrigin(0.5));
      if (kutulu && (v.alindi || v.yeter || videoBekliyor())) c.add(txt(scene, px, y + o.jeton / 2 + 33, 've kutu', 14, sirada ? UI.goldHex : UI.cream, 900).setOrigin(0.5));
    }
  }
}

/** Görevler'deki açıklama satırı. */
export function videoYolYazi(v: VideoYol): string {
  const left = videosLeft();
  if (left <= 0) return !v.alindi && videoBekliyor() ? 'Kutun bağlantı gelince verilecek' : 'Bugünkü video ödülleri bitti · yarın yenilenir';
  if (v.alindi) return `Bugünkü kutunu aldın · kalan ${left}/${VIDEO_DAILY_LIMIT}`;
  const sirada = `Sıradaki video: +${VIDEO_REWARDS[VIDEO_DAILY_LIMIT - left]} ${KP}`;
  if (siradaKutu(v)) return `${sirada} ve parça kutusu`;
  if (!v.yeter) return `${sirada} · kalan ${left}/${VIDEO_DAILY_LIMIT}`;
  return `Son videoda parça kutusu var · kalan ${left}/${VIDEO_DAILY_LIMIT}`;
}

/**
 * Günlük haktan düşen video bitti (ödül verildikten sonra çağrılır): sunucuya bildirilir, kutu geldiyse açılır.
 * Bağlantı kopuksa istek saklanır, kutu sonra ana menüdeki kutulara düşer. Kaynak kapalıysa hiçbir şey olmaz.
 */
export function videoKutusu(scene: Phaser.Scene) {
  const yol = videoYol();
  const soz = !!yol && !yol.alindi && (yol.say >= yol.gerek - 1 || videosLeft() <= 0);
  const istek = videoIzlendi();
  let acik = true; // sahne yeniden başlarsa (Yeni Oyun) kutu yeni oyunun üstüne açılmaz
  const kapandi = () => (acik = false);
  scene.events.once('shutdown', kapandi);
  scene.time.delayedCall(1100, () => {
    void istek.then((r) => {
      if (!acik) return;
      scene.events.off('shutdown', kapandi);
      if (r.ok) {
        if (r.kutu) kutuAcSirayla(scene, { id: r.kutu, masada: scene.scene.key === 'table' });
      } else if (soz && r.neden === 'baglanti') showNotice(scene, 'info', 'Kutun bağlantı gelince verilecek');
      else if (soz && r.neden === 'erken') showNotice(scene, 'info', HATA_YAZI.erken);
    });
  });
}
