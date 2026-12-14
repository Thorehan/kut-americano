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

type InkPad = { t: number; b: number; l: number; r: number };
type InkText = Phaser.GameObjects.Text & { _inkPad?: InkPad };
const NO_PAD: InkPad = { t: 0, b: 0, l: 0, r: 0 };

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

/**
 * N41b: yatay taşma. Phaser satır genişliğini harfin ilerleme genişliğinden (advance) alır ve konturun yalnız yarısını
 * iki yana ekler; ilerleme kutusunun dışına uzanan harf mürekkebi (T'nin solu, "El"in l'si) ve gölge kayması/bulanıklığı
 * tuvalden taşar, kontur düz kesilir ("Taş At"ın T'si). Satır başına mürekkep ölçülür, hizalama payı düşülür.
 * Harf aralığı ya da sabit genişlik varsa ölçülmez (Phaser harf harf çizer).
 */
export function inkOverflowX(t: Phaser.GameObjects.Text): { left: number; right: number } {
  const c = measureCtx();
  const st = t.style as Phaser.GameObjects.TextStyle & { _font: string; letterSpacing?: number; fixedWidth?: number };
  if (!c || !t.text || st.letterSpacing || st.fixedWidth) return { left: 0, right: 0 };
  c.font = st._font;
  const lines = t.getWrappedText(t.text);
  const sw = st.strokeThickness ?? 0;
  const ws = lines.map((s) => Math.ceil(sw + c.measureText(s).width));
  const textW = Math.max(0, ...ws);
  let left = 0;
  let right = 0;
  lines.forEach((s, i) => {
    if (!s) return;
    const m = c.measureText(s);
    const off = st.align === 'center' ? (textW - ws[i]) / 2 : st.align === 'right' ? textW - ws[i] : 0;
    // satır tuvalde off + sw/2'den başlar; kontur harf dış hattının sw/2 dışına (yuvarlak birleşim)
    left = Math.max(left, m.actualBoundingBoxLeft - off);
    right = Math.max(right, off + sw + m.actualBoundingBoxRight - textW);
  });
  const shadow = st.shadowFill || (st.shadowStroke && sw > 0);
  if (shadow) {
    left += Math.max(0, -st.shadowOffsetX) + st.shadowBlur;
    right += Math.max(0, st.shadowOffsetX) + st.shadowBlur;
  }
  return { left, right };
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
    this._inkPad = { ...NO_PAD };
    return setPadding.apply(this, a);
  };

  proto.updateText = function (this: InkText) {
    const pad = this.padding;
    const ink = this._inkPad ?? NO_PAD;
    // çağıranın boşluğu (eklenen hariç)
    const userT = (pad.top ?? 0) - ink.t;
    const userB = (pad.bottom ?? 0) - ink.b;
    const userL = (pad.left ?? 0) - ink.l;
    const userR = (pad.right ?? 0) - ink.r;
    let t = 0;
    let b = 0;
    let l = 0;
    let r = 0;
    // yalnız taşan ya da kenara 1 px'ten yakın yazı: kenar yumuşatması (konturun yarı saydam saçağı) geometrik
    // sınırın ~yarım px dışına düşer; tam sınırda biten mürekkebin saçağı da kesiliyordu ("Maç"ın ç çengeli, N41b)
    const AA = 1;
    const need = (over: number) => (over > -AA ? Math.ceil(over + AA) : 0);
    if (this.text && !this.style.fixedHeight) {
      const o = inkOverflow(this);
      t = need(o.top - userT);
      b = need(o.bottom - userB);
    }
    if (this.text) {
      const o = inkOverflowX(this);
      l = need(o.left - userL);
      r = need(o.right - userR);
    }
    pad.top = userT + t;
    pad.bottom = userB + b;
    pad.left = userL + l;
    pad.right = userR + r;
    this._inkPad = { t, b, l, r };
    return updateText.call(this);
  };

  // çapa düzeltmesi: eklenen üst boşluk mürekkebi aşağı iter, yükseklik artışı da çapayı kaydırır;
  // ikisi birbirini götürür, yazı yerinde kalır
  proto.updateDisplayOrigin = function (this: InkText) {
    updateDisplayOrigin.call(this);
    const ink = this._inkPad;
    if (ink && (ink.t || ink.b || ink.l || ink.r)) {
      const self = this as unknown as { _displayOriginX: number; _displayOriginY: number };
      self._displayOriginY += ink.t - this.originY * (ink.t + ink.b);
      self._displayOriginX += ink.l - this.originX * (ink.l + ink.r);
    }
    return this;
  };
}
