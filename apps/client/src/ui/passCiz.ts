import Phaser from 'phaser';
import { EMOTES, PASS_THEMES, type PassPiece } from '@kut/core';
import { sarayIsik } from '../kisSarayi';
import { ekranTemasi, passTeaser, passTheme } from '../pass';
import type { PassEki } from '../passEk';
import { ikiSatir } from '../passSoz';
import { profile, THEMES, type ThemeItem } from '../profile';
import { createThemePreviews } from '../textures';
import { EMOTE_BUBBLE } from './emotes';
import { avatar } from './hud';
import { winterImage } from './kisCiz';
import { star8, txt } from './text';
import { themeThumb } from './usta';

/** Küt Pass ekranlarının ortak çizimleri: eşya önizlemesi, set kolajı, ay ifadesi ve sözü, ek eşya; ay adları. */

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const monthName = (m: string) => MONTHS[Number(m.split('-')[1]) - 1] ?? '';
/** "Ocak'ta", "Nisan'da", "Eylül'de" (bulunma eki). */
const MONTHS_AT = ["Ocak'ta", "Şubat'ta", "Mart'ta", "Nisan'da", "Mayıs'ta", "Haziran'da", "Temmuz'da", "Ağustos'ta", "Eylül'de", "Ekim'de", "Kasım'da", "Aralık'ta"];
export const monthAt = (m: string) => MONTHS_AT[Number(m.split('-')[1]) - 1] ?? '';

// Kış Masalı renkleri
export const ICE = 0xcfe9ff;
export const SNOW = 0xffffff;
/** Ödül hücresinde parça önizlemesinin genişliği (px). */
export const CELL_ART: Record<PassPiece, number> = { tile: 88, back: 88, felt: 100, rack: 100, frame: 62 };

/**
 * Parça önizlemesi: oyundaki gerçek doku (mağazadaki önizlemeyle aynı). `ucretli`: pass yolunun seti
 * (`theme.paid`; satılmaz, şimdilik yalnız gösterim). `size`: önizlemenin genişliği (px).
 */
export function drawPiece(scene: Phaser.Scene, c: Phaser.GameObjects.Container, kind: PassPiece, x: number, y: number, size: number, ucretli = false) {
  const theme = passTheme() ?? passTeaser()?.theme ?? PASS_THEMES.kis;
  esyaCiz(scene, c, (ucretli ? theme.paid.set : theme.set)[kind], kind, x, y, size);
}

/** Kimliği verilen görünüm eşyasının önizlemesi. `size`: önizlemenin genişliği (px). */
export function esyaCiz(scene: Phaser.Scene, c: Phaser.GameObjects.Container, id: string, kind: PassPiece, x: number, y: number, size: number) {
  createThemePreviews(scene, [id]);
  // themeThumb ölçüleri (k = 1): taş/arka üçlüsü ~150, masa ~190, ıstaka 196, çerçeve ~120 px genişlik
  const k = size / (kind === 'tile' || kind === 'back' ? 150 : kind === 'frame' ? 120 : 196);
  themeThumb(scene, c, { id, kind } as ThemeItem, x, y, k);
}

/** Ekrandaki ay Kış Masalı mı: kar noktaları ve kuzey ışığı yalnız onda çizilir. */
export const kisAyi = (): boolean => (ekranTemasi()?.id ?? 'kis') === 'kis';

/** Pass setinin arkasındaki durağan ışık (w×h): kışın kuzey ışığı, öbür aylarda sade bahar ışığı. */
export function setIsigi(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.Image {
  const kis = kisAyi();
  const key = kis ? 'pass-kuzey-isigi' : 'pass-bahar-isigi';
  if (!scene.textures.exists(key)) {
    const tx = scene.textures.createCanvas(key, 480, 300)!;
    if (kis) sarayIsik(tx.getContext(), 480, 300);
    else baharIsigi(tx.getContext(), 480, 300);
    tx.refresh();
  }
  return scene.add.image(x, y, key).setDisplaySize(w, h);
}

/** Ortadan yayılan yumuşak yeşil ışık. */
function baharIsigi(c: CanvasRenderingContext2D, w: number, h: number) {
  c.save();
  c.scale(1, h / w);
  const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, 'rgba(142,205,150,0.5)');
  g.addColorStop(0.55, 'rgba(96,170,150,0.24)');
  g.addColorStop(1, 'rgba(96,170,150,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, w);
  c.restore();
}

/** Beş parçalı set kolajı: masa arkada, ıstaka önde, taş ve arka üst köşelerde, çerçeve ortada. */
export function drawSet(scene: Phaser.Scene, c: Phaser.GameObjects.Container, x: number, y: number, s: number, ucretli = false) {
  if (ucretli) c.add(setIsigi(scene, x, y - 4 * s, 214 * s, 124 * s));
  drawPiece(scene, c, 'felt', x, y - 6 * s, 128 * s, ucretli);
  drawPiece(scene, c, 'tile', x - 46 * s, y - 42 * s, 60 * s, ucretli);
  drawPiece(scene, c, 'back', x + 46 * s, y - 42 * s, 60 * s, ucretli);
  drawPiece(scene, c, 'rack', x, y + 36 * s, 100 * s, ucretli);
  drawPiece(scene, c, 'frame', x, y - 13 * s, 46 * s, ucretli);
  if (ucretli && kisAyi()) {
    const g = scene.add.graphics();
    g.fillStyle(SNOW, 0.95);
    for (const [dx, dy, r] of [[-62, -4, 5], [62, -2, 5], [-56, 44, 4], [58, 46, 5]]) star8(g, x + dx * s, y + dy * s, r * s, 0.3);
    c.add(g);
  }
}

/** Ay tepkisi: çizimi (K13); henüz çizimi olmayan tepki emojisiyle. h: yükseklik. */
export function emotePic(scene: Phaser.Scene, id: string, x: number, y: number, h: number): Phaser.GameObjects.Image | Phaser.GameObjects.Text {
  return winterImage(scene, id, x, y, h) ?? txt(scene, x, y, EMOTES.find((e) => e.id === id)?.text ?? '', Math.round(h * 0.6), '#ffffff', 900).setOrigin(0.5);
}

/** Ay sözü: masadaki krem konuşma balonunda, tırnaksız. (x, y) balonun ortası; `boy`: yazı boyu. */
export function sozBalonu(scene: Phaser.Scene, c: Phaser.GameObjects.Container, s: string, x: number, y: number, boy: number, tekSatir = false) {
  const t = txt(scene, x, y, tekSatir ? s : ikiSatir(s), boy, '#3a2400', 900).setOrigin(0.5).setAlign('center');
  const w = Math.ceil(t.width) + boy * 1.5;
  const h = Math.ceil(t.height) + boy * 0.7;
  const r = Math.min(h / 2, boy);
  const g = scene.add.graphics();
  const ciz = (renk: number, k: number) => {
    g.fillStyle(renk, 1).fillRoundedRect(x - w / 2 - k, y - h / 2 - k, w + 2 * k, h + 2 * k, r + k);
    g.fillTriangle(x - boy * 0.5 - k, y + h / 2 - 1, x + boy * 0.5 + k, y + h / 2 - 1, x - boy * 0.35, y + h / 2 + boy * 0.65 + k);
  };
  ciz(0x06191b, 2);
  ciz(EMOTE_BUBBLE, 0);
  c.add([g, t]);
}

/** Ek eşya: profil resmi oyuncunun kendi renginde (r: dairenin yarıçapı); çerçeve mağazadaki önizlemesiyle. Taş arkası ve masa `esyaCiz` ile çizilir. */
export function ekCiz(scene: Phaser.Scene, c: Phaser.GameObjects.Container, ek: PassEki, x: number, y: number, r: number) {
  if (!ek.yuz) return themeThumb(scene, c, THEMES.find((t) => t.id === ek.item)!, x, y, r / 46);
  const g = scene.add.graphics();
  c.add([g, avatar(scene, g, x, y, r, profile().color, ek.yuz)]);
}
