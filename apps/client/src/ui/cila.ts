import type Phaser from 'phaser';
import { GAME_H, GAME_W } from '../layout';

/**
 * "Hafif cila" görünüm dili: arayüz kabuğunun (pencere, kart, düğme, şerit, simge yuvası, bildirim noktası)
 * ortak malzemesi tek yerde. Hiçbir şeyin yerini ya da boyunu değiştirmez; yalnız yüzeye katman ekler:
 *
 *  - pirinç tel: koyu dış hattın dışında ince altın çizgi (pencere, kart, şerit aynı telle çevrilir; düğmeler sade kalır);
 *  - iç gölge: yüzeyin alt kenarında hafif koyuluk (üstteki ışık bandının karşılığı; yüzey "dolgun" görünür);
 *  - simge yuvası: yuvarlağın içinde ince koyu halka (iç gölge) + dışında pirinç tel;
 *  - masa ışığı: zeminin ortasında çok hafif sıcak ışık, köşelerde biraz daha koyu kenar;
 *  - bildirim noktası: tek boy (yalnız nokta / sayılı) ve tek renk.
 *
 * Çizim yükü: düğmeler ve pişirilen paneller dokuya bir kez çizilir (kare başına ek iş yok). Canlı Graphics'e
 * eklenenler birkaç durağan komuttur; hiçbir şey her karede yeniden hesaplanmaz, hiçbir şey hareket etmez.
 *
 * Kapsam: dil ekran ekran açılır (`SAHNE`). `panel()` ve `Button` bu dosyaya bağlıdır; bir sahne listeye girince
 * o sahnedeki bütün pencereler ve düğmeler kendiliğinden cilalanır. Eşya çizimlerine (taş, ıstaka, masa örtüsü,
 * çerçeve, ifade) dokunmaz.
 */
export const CILA = {
  /** Pirinç tel. */
  pirinc: 0xe0bb62,
  pirincHex: '#e0bb62',
  /** Telin kalınlığı (dünya birimi) ve saydamlığı. */
  tel: 1.5,
  telAlfa: 0.72,
  /** Koyu dış hat (mevcut mürekkep rengi). */
  murekkep: 0x06191b,
  /** İç gölge: yüzeyin alt kenarındaki koyuluk. */
  icGolge: 0.11,
  /** Bildirim noktası: yalnız nokta / sayılı yuvarlak yarıçapı, koyu halka kalınlığı, renk. */
  nokta: { r: 8, sayi: 13, halka: 2, renk: 0xe8483c },
  /** Masa ışığı: ortadaki sıcak ışığın ve köşe karartmasının gücü. */
  isik: { orta: 0.085, kose: 0.2 },
} as const;

/**
 * Dilin açılıp kapanan parçaları. Düğmeler sade kalır: çevrelerine tel çizilmez (kullanıcı kararı).
 * `yuzeyTel`: pencere, kart ve şeritlerin çevresindeki pirinç tel. `dugmeGolge`: düğme yüzünün iç gölgesi.
 */
export const CILA_AYAR = { yuzeyTel: true, dugmeTel: false, dugmeGolge: true };

/** Cilanın açık olduğu sahneler. 2. adımda ekranlar buraya eklenir. */
const SAHNE = new Set<string>(['menu']);

export function cilaVar(scene: Phaser.Scene | null | undefined): boolean {
  // deneme ortamındaki sahte sahnelerde `sys` olmayabilir
  const key = scene?.sys?.settings?.key;
  return !!key && SAHNE.has(key);
}

/** Doku anahtarı eki: cilalı ve cilasız çizim aynı önbelleğe düşmesin. */
export const cilaEk = (scene: Phaser.Scene | null | undefined): string => (cilaVar(scene) ? '-c' : '');

/** Bir sahnede cilayı açar/kapatır (örnek görüntüler ve 2. adımın denemeleri için). */
export function cilaSahne(key: string, on: boolean) {
  if (on) SAHNE.add(key);
  else SAHNE.delete(key);
}

// ---------------------------------------------------------------- Graphics (canlı ya da pişirilen çizim)

type G = Phaser.GameObjects.Graphics;

/** Pirinç tel: verilen yuvarlak köşeli dikdörtgenin çizgisi (çağıran, koyu dış hattın dış kenarını verir). */
export function cilaTel(g: G, x: number, y: number, w: number, h: number, r: number, alpha: number = CILA.telAlfa) {
  if (!CILA_AYAR.yuzeyTel) return;
  g.lineStyle(CILA.tel, CILA.pirinc, alpha);
  g.strokeRoundedRect(x, y, w, h, r);
}

/** İç gölge: yüzeyin (x, y, w, h; köşe r) alt kenarında aşağı doğru koyulaşan hafif geçiş (dört ince kademe). */
export function cilaIcGolge(g: G, x: number, y: number, w: number, h: number, r: number, alpha: number = CILA.icGolge) {
  const b = Math.max(8, Math.min(h * 0.3, 36));
  const adim = 4;
  g.fillStyle(0x000000, alpha / adim);
  for (let i = 0; i < adim; i++) {
    const bh = (b * (adim - i)) / adim;
    const rr = Math.max(1, Math.min(r, bh));
    g.fillRoundedRect(x, y + h - bh, w, bh, { tl: 0, tr: 0, bl: rr, br: rr });
  }
}

/**
 * `panel()` çiziminin üstüne cila: koyu dış hattın (x − 3 … x + 1) dışına pirinç tel, zeminin altına iç gölge.
 * `rr`: panelin köşe yarıçapı.
 */
export function cilaPanel(g: G, x: number, y: number, w: number, h: number, rr: number) {
  cilaIcGolge(g, x + 4, y + 4, w - 8, h - 8, Math.max(2, rr - 4));
  cilaTel(g, x - 3, y - 3, w + 6, h + 6, rr + 3);
}

/** Simge yuvası: (cx, cy) ortalı, r yarıçaplı dolu yuvarlağın içine koyu halka, dışına pirinç tel. */
export function cilaYuva(g: G, cx: number, cy: number, r: number) {
  g.lineStyle(Math.max(2, r * 0.07), 0x000000, 0.16);
  g.strokeCircle(cx, cy, r - Math.max(1, r * 0.035));
  g.lineStyle(CILA.tel, CILA.pirinc, CILA.telAlfa);
  g.strokeCircle(cx, cy, r + CILA.tel / 2);
}

// ---------------------------------------------------------------- tuval (bir kez çizilen dokular)

type Ctx = CanvasRenderingContext2D;

/**
 * Düğme yüzünün iç gölgesi: yüzün alt yarısında aşağı doğru koyulaşan geçiş. Çağıran yüzü kırpmış olmalı
 * (ctx.clip); `fh`: yüz yüksekliği.
 */
export function cilaDugmeYuz(ctx: Ctx, w: number, fh: number) {
  if (!CILA_AYAR.dugmeGolge) return;
  const gr = ctx.createLinearGradient(0, fh * 0.5, 0, fh);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,0.17)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, fh * 0.5, w, fh * 0.5);
}

/** Düğmenin çevresine pirinç tel (koyu dış hattın dışında). `path`: w × h gövdeyi `d` kadar taşırarak çizen yol. */
export function cilaDugmeTel(ctx: Ctx, path: (d: number) => void) {
  if (!CILA_AYAR.dugmeTel) return;
  path(1.6);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = 'rgba(224,187,98,0.78)';
  ctx.stroke();
}

/**
 * Masa ışığı (menü zemini dokusuna bir kez boyanır): ortada çok hafif sıcak ışık, köşelerde biraz daha koyu.
 * Zeminle birlikte tek doku; sahneye yeni nesne eklemez.
 */
export function masaIsigi(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const cx = GAME_W / 2;
  const cy = GAME_H * 0.53;
  ctx.save();
  // yatay oval: ışık masanın üstüne yayılmış gibi
  ctx.translate(cx, cy);
  ctx.scale(1, 0.62);
  const isik = ctx.createRadialGradient(0, 0, 20, 0, 0, GAME_W * 0.46);
  isik.addColorStop(0, `rgba(255,236,190,${CILA.isik.orta})`);
  isik.addColorStop(0.55, `rgba(255,236,190,${CILA.isik.orta * 0.4})`);
  isik.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = isik;
  ctx.fillRect(x - cx, (y - cy) / 0.62, w, h / 0.62);
  ctx.restore();
  const kose = ctx.createRadialGradient(cx, GAME_H / 2, GAME_H * 0.62, cx, GAME_H / 2, GAME_W * 0.8);
  kose.addColorStop(0, 'rgba(0,0,0,0)');
  kose.addColorStop(1, `rgba(0,0,0,${CILA.isik.kose})`);
  ctx.fillStyle = kose;
  ctx.fillRect(x, y, w, h);
}

// ekran denetimi / tasarım görüntüsü için (yalnız geliştirme ve VITE_E2E derlemesi; __game ile aynı koşul)
if (typeof window !== 'undefined' && (import.meta.env.DEV || import.meta.env.VITE_E2E)) {
  const w = window as unknown as { __cila?: unknown; __cilaAyar?: Partial<typeof CILA_AYAR> };
  Object.assign(CILA_AYAR, w.__cilaAyar ?? {}); // sayfa açılmadan verilen ayar (dokular çizilmeden önce)
  w.__cila = { sahne: cilaSahne, ayar: CILA_AYAR };
}
