import Phaser from 'phaser';

/**
 * §75 Yazılarda kesilme: tek yerden düzeltme (bütün Phaser yazıları).
 *
 * Kök neden: Phaser bir yazının satır kutusunu sabit bir sınama dizgisinin ("|MÉqgy") üst ve alt
 * uzantısına göre keser. Bu dizginin dışına taşan harfler (Ç ve Ş çengeli, İ noktası, Ğ şapkası) ile
 * düğme etiketlerinin aşağı kayan kontur gölgesi (setShadow(0, 2, …, stroke)) yazının kendi tuvalinden
 * taşar ve kesilir.
 *
 * Düzeltme: yazı her yeniden çizilirken asıl metnin gerçek mürekkep sınırı (harfler + kontur + gölge)
 * ölçülür. Satır kutusunu aşıyorsa yalnız aşan kadar üst ve alt boşluk eklenir. Satır aralığı değişmez.
 * Yazının yeri de değişmez: çapa (origin) noktası eklenen boşluk kadar düzeltilir. Mürekkep ekranda
 * piksel piksel aynı yerde kalır, yalnız artık kesilmez. Aşmayan yazıya hiç dokunulmaz.
 */

type InkText = Phaser.GameObjects.Text & { _inkPad?: { t: number; b: number } };

let ctx: CanvasRenderingContext2D | null = null;

function measureCtx(): CanvasRenderingContext2D | null {
  if (!ctx) ctx = document.createElement('canvas').getContext('2d');
  return ctx;
}

/** Yazının satır kutusunu üstten ve alttan ne kadar aştığı (mantıksal birim, eklenen boşluk hariç). */
export function inkOverflow(t: Phaser.GameObjects.Text): { top: number; bottom: number } {
  const c = measureCtx();
  const st = t.style as Phaser.GameObjects.TextStyle & { _font: string; metrics: { ascent: number; descent: number } };
  const s = t.text;
  if (!c || !s) return { top: 0, bottom: 0 };
  c.font = st._font;
  const m = c.measureText(s.replace(/\n/g, ' '));
  if (!('actualBoundingBoxAscent' in m)) return { top: 0, bottom: 0 };
  const met = st.metrics;
  // gölge: dolgu ya da kontur gölgesi açıksa mürekkep o kadar kayar ve bulanıklık kadar yayılır
  const shadow = st.shadowFill || (st.shadowStroke && st.strokeThickness > 0);
  const oy = shadow ? st.shadowOffsetY : 0;
  const blur = shadow ? st.shadowBlur : 0;
  return {
    top: m.actualBoundingBoxAscent - met.ascent + Math.max(0, -oy) + blur,
    bottom: m.actualBoundingBoxDescent - met.descent + Math.max(0, oy) + blur,
  };
}

let installed = false;

/** Bir kez, oyun kurulmadan önce çağrılır (main.ts). */
export function installInkFit() {
  if (installed) return;
  installed = true;
  const proto = Phaser.GameObjects.Text.prototype as unknown as {
    updateText: () => unknown;
    setPadding: (...a: unknown[]) => unknown;
    updateDisplayOrigin: () => unknown;
  };
  const updateText = proto.updateText;
  const setPadding = proto.setPadding;
  const updateDisplayOrigin = proto.updateDisplayOrigin;

  // çağıranın kendi boşluğu yeniden yazılınca eklenen boşluk unutulur (çağıranınki esas)
  proto.setPadding = function (this: InkText, ...a: unknown[]) {
    this._inkPad = { t: 0, b: 0 };
    return setPadding.apply(this, a);
  };

  proto.updateText = function (this: InkText) {
    const pad = this.padding;
    const ink = this._inkPad ?? { t: 0, b: 0 };
    // çağıranın boşluğu (eklenen hariç)
    const userT = (pad.top ?? 0) - ink.t;
    const userB = (pad.bottom ?? 0) - ink.b;
    let t = 0;
    let b = 0;
    if (this.text && !this.style.fixedHeight) {
      const o = inkOverflow(this);
      // yalnız gerçekten taşan yazı; tuval yüksekliği çözünürlükle yuvarlandığı için yarım piksel payı
      const ot = o.top - userT;
      const ob = o.bottom - userB;
      t = ot > 0 ? Math.ceil(ot + 0.5) : 0;
      b = ob > 0 ? Math.ceil(ob + 0.5) : 0;
    }
    pad.top = userT + t;
    pad.bottom = userB + b;
    this._inkPad = { t, b };
    return updateText.call(this);
  };

  // çapa düzeltmesi: eklenen üst boşluk mürekkebi aşağı iter, yükseklik artışı da çapayı kaydırır;
  // ikisi birbirini götürür, yazı yerinde kalır
  proto.updateDisplayOrigin = function (this: InkText) {
    updateDisplayOrigin.call(this);
    const ink = this._inkPad;
    if (ink && (ink.t || ink.b)) {
      const self = this as unknown as { _displayOriginY: number };
      self._displayOriginY += ink.t - this.originY * (ink.t + ink.b);
    }
    return this;
  };
}
