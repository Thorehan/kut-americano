import Phaser from 'phaser';
import { FONT } from '../layout';
import { profile } from '../profile';
import { TILE_H, TILE_W, tileKey } from '../textures';
import { satirla, tasVar, type RenkliTas } from '../view/tasliYazi';
import { type Weight, txt } from './text';

/** Kısa taş: rakamlı üst bölüm + alt kenar; aradaki noktalı bölüm yok, rakam küçük boyda da okunur. */
const UST = 92;
const ALT = 20;
/** Doku, ekrandaki boyuna yakın çizilir (küçültürken kenarlar kırılmasın). */
const OLCEK = 0.55;

/** Oyuncunun taktığı taş görünümünün kısa hâli; görünüm başına bir kez çizilir. */
function kisaTas(scene: Phaser.Scene, t: RenkliTas): string {
  const src = tileKey({ id: -1, color: t.color, value: t.value, joker: false });
  const key = `kisa-${profile().tileTheme}-${src}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, Math.round(TILE_W * OLCEK), Math.round((UST + ALT) * OLCEK));
  if (!tex) return src;
  const im = scene.textures.get(src).getSourceImage() as HTMLCanvasElement;
  const o = im.width / TILE_W;
  const c = tex.getContext();
  c.imageSmoothingQuality = 'high';
  c.scale(tex.width / TILE_W, tex.height / (UST + ALT));
  c.drawImage(im, 0, 0, im.width, UST * o, 0, 0, TILE_W, UST);
  c.drawImage(im, 0, (TILE_H - ALT) * o, im.width, ALT * o, 0, UST, TILE_W, ALT);
  tex.refresh();
  return key;
}

let olcek: CanvasRenderingContext2D | null = null;
/** Yazının çizileceği genişlik: 8 kat büyük ölçülür (Text'in tam sayıya yuvarladığı ölçü, taştan önceki boşluğu açardı). */
function genislik(s: string, size: number, weight: Weight): number {
  olcek ??= document.createElement('canvas').getContext('2d')!;
  olcek.font = `${weight} ${size * 8}px ${FONT}`;
  return olcek.measureText(s).width / 8;
}

export interface TasliStil {
  size: number;
  color: string;
  weight: Weight;
  /** Taşın yazı boyuna oranı: şeritte 1,35, öğreticide 1,5. */
  kat: number;
  /** En geniş satır; 0 = satır kırılmaz. */
  maxW: number;
  lineSpacing?: number;
  align?: 'left' | 'center';
  /** Zemin rengi ve iç boşluk (öğreticinin sarı ipucu ve etiketleri). */
  zemin?: { x: number; y: number };
}

/**
 * İçinde taş resmi geçebilen yazı. Text gibi kullanılır (setText, setOrigin, width/height). Taş geçmeyen
 * metin bugünkü tek Text ile çizilir: ölçüsü ve görünüşü değişmez.
 */
export class TasliYazi extends Phaser.GameObjects.Container {
  text = '';
  satirSayisi = 1;
  private bg = '';
  private ox = 0;
  private oy = 0;
  /** Taşsız yazının tek Text'i: durum yazısı her saniye ölçülür, nesne yeniden kurulmaz. */
  private tek: Phaser.GameObjects.Text | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    metin: string,
    private stil: TasliStil,
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    this.setText(metin);
  }

  /** Yazı; taşlar `{k7}` işaretiyle. */
  setText(metin: string): this {
    if (metin === this.text && this.list.length) return this;
    this.text = metin;
    return this.ciz();
  }

  setWordWrapWidth(maxW: number): this {
    if (maxW === this.stil.maxW) return this;
    this.stil = { ...this.stil, maxW };
    return this.ciz();
  }

  setFontSize(size: number): this {
    if (size === this.stil.size) return this;
    this.stil = { ...this.stil, size };
    return this.ciz();
  }

  setColor(color: string): this {
    return this.setRenk(color, this.bg);
  }

  setRenk(color: string, zemin: string): this {
    if (color === this.stil.color && zemin === this.bg) return this;
    this.stil = { ...this.stil, color };
    this.bg = zemin;
    return this.ciz();
  }

  setOrigin(ox: number, oy = ox): this {
    if (ox === this.ox && oy === this.oy) return this;
    this.ox = ox;
    this.oy = oy;
    return this.ciz();
  }

  private ciz(): this {
    const eski = tasVar(this.text) ? null : this.tek;
    if (eski) this.remove(eski);
    this.removeAll(true);
    this.tek = null;
    const { size, color, weight, kat, maxW, lineSpacing = 0, align = 'left', zemin } = this.stil;
    const px = zemin?.x ?? 0;
    const py = zemin?.y ?? 0;
    const yaz = (s: string) => txt(this.scene, 0, 0, s, size, color, weight);
    const parcalar: { o: Phaser.GameObjects.Text | Phaser.GameObjects.Image; x: number; y: number }[] = [];
    let w = 0;
    let h = 0;
    if (!tasVar(this.text)) {
      const t = eski ? eski.setFontSize(size).setColor(color).setText(this.text) : yaz(this.text).setAlign(align).setLineSpacing(lineSpacing);
      t.setWordWrapWidth(maxW || null);
      this.tek = t;
      this.satirSayisi = t.getWrappedText().length;
      parcalar.push({ o: t, x: 0, y: 0 });
      w = t.width;
      h = t.height;
    } else {
      const olcer = yaz('Ay');
      const yaziH = olcer.height;
      const olc = (s: string) => genislik(s, size, weight);
      const th = Math.round(size * kat);
      const tw = (th * TILE_W) / (UST + ALT);
      const satirlar = satirla(this.text, olc, tw, maxW || Infinity);
      olcer.destroy();
      this.satirSayisi = satirlar.length;
      w = Math.max(...satirlar.map((s) => s.w));
      satirlar.forEach((s, i) => {
        const sh = s.tasli ? Math.max(yaziH, th + 2) : yaziH;
        const x0 = align === 'center' ? (w - s.w) / 2 : 0;
        for (const q of s.ogeler) {
          const o = 'tas' in q ? this.scene.add.image(0, 0, kisaTas(this.scene, q.tas)).setDisplaySize(tw, th) : yaz(q.yazi);
          parcalar.push({ o: o.setOrigin(0, 0.5), x: x0 + q.x, y: h + sh / 2 });
        }
        h += sh + (i < satirlar.length - 1 ? lineSpacing : 0);
      });
    }
    this.setSize(w + px * 2, h + py * 2);
    const x0 = -this.width * this.ox;
    const y0 = -this.height * this.oy;
    if (this.bg) this.add(this.scene.add.rectangle(x0, y0, this.width, this.height, Phaser.Display.Color.HexStringToColor(this.bg).color).setOrigin(0));
    for (const p of parcalar) this.add(p.o.setPosition(x0 + px + p.x, y0 + py + p.y));
    return this;
  }
}
