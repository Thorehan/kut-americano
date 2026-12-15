import Phaser from 'phaser';

/**
 * K13: yol satırlarından (tasarım sayfasındaki çizimin aynısı) tuval dokusu. Doku istenen boyda bir kez çizilir:
 * küçültme bulanıklığı olmaz, dosya yüklenmez.
 */
export const INK = '#2b2118';
/** Alttan üste: yol, dolgu ('' yok), çizgi, kalınlık, saydamlık, [derece, x, y] dönme. */
export type PathRow = [d: string, fill: string, stroke?: string, width?: number, alpha?: number, rot?: [number, number, number]];

export function paintRows(c: CanvasRenderingContext2D, rows: PathRow[]) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const [d, fill, stroke, width, alpha, rot] of rows) {
    const p = new Path2D(d);
    c.save();
    if (rot) {
      c.translate(rot[1], rot[2]);
      c.rotate((rot[0] * Math.PI) / 180);
      c.translate(-rot[1], -rot[2]);
    }
    c.globalAlpha = alpha ?? 1;
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke && width) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke(p);
    }
    c.restore();
  }
}

/** `key` dokusunu w × h piksel kurar (varsa dokunmaz); çizim `draw`da, ölçek çağıranda. */
export function pathTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): string {
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w, h)!;
    const c = tex.getContext();
    c.save();
    draw(c);
    c.restore();
    tex.refresh();
  }
  return key;
}
