// §72 A ölçüm yardımcıları (repoya girmez): bindirme/aralık taraması + kurulum
window.k72 = (() => {
  const visible = (o) => { for (let p = o; p; p = p.parentContainer) if (!p.visible || p.alpha <= 0.02) return false; return true; };
  const walk = (list, out) => { for (const o of list) { if (!o.active) continue; out.push(o); if (o.list) walk(o.list, out); } return out; };
  const wscale = (o) => { let s = o.scaleY; for (let p = o.parentContainer; p; p = p.parentContainer) s *= p.scaleY; return s; };
  const top = (o) => { let p = o; while (p.parentContainer) p = p.parentContainer; return p; };
  const isBtn = (o) => o.bw !== undefined && o.bh !== undefined && o.label;
  const inBtn = (o) => { for (let p = o.parentContainer; p; p = p.parentContainer) if (isBtn(p)) return p; return null; };
  // gerçek mürekkep kutusu: §75 boşluğu (padding) çıkarılır, satır kutusu ascent/descent'e göre
  const glyph = (t) => {
    const b = t.getBounds(); const s = wscale(t);
    const pt = (t.padding.top || 0) * s, pb = (t.padding.bottom || 0) * s;
    const lines = t.getWrappedText ? t.getWrappedText().length : 1;
    const inner = b.height - pt - pb;
    const pad = (inner * 0.12) / Math.max(1, lines);
    return new Phaser.Geom.Rectangle(b.x, b.y + pt + pad, b.width, Math.max(1, inner - 2 * pad));
  };
  const gap = (a, b) => {
    const dx = Math.max(a.x - b.right, b.x - a.right, 0);
    const dy = Math.max(a.y - b.bottom, b.y - a.bottom, 0);
    if (dx === 0 && dy === 0) return -Math.min(Math.min(a.right, b.right) - Math.max(a.x, b.x), Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y));
    return Math.hypot(dx, dy);
  };
  /** Üstteki katmandaki yazı/simge/düğme çiftlerinden aralığı `min`'den küçük olanlar. */
  const gaps = (min = 4, opts = {}) => {
    const out = [];
    for (const sc of __game.scene.getScenes(true)) {
      const all = walk(sc.children.list, []).filter(visible);
      const dims = all.filter((o) => o.type === 'Rectangle' && o.displayWidth * wscale(o) >= 1200 && o.displayHeight * wscale(o) >= 700 && o.fillAlpha >= 0.3);
      const floor = opts.floor ?? (dims.length ? Math.max(...dims.map((d) => top(d).depth)) : -Infinity);
      const live = all.filter((o) => top(o).depth >= floor);
      const els = [];
      for (const o of live) {
        if (o.type === 'Text' && o.text && o.text.trim() && !inBtn(o)) els.push({ o, kind: 'yazı', name: o.text.slice(0, 30), r: glyph(o) });
        else if (isBtn(o)) {
          // görünen düğme (dokunma alanı değil): merkez ± bw/2, bh/2
          const m = o.getWorldTransformMatrix(); const s = wscale(o);
          const w = o.bw * s, h = o.bh * s;
          els.push({ o, kind: 'düğme', name: '[' + (o.label.text || 'simge') + ']', r: new Phaser.Geom.Rectangle(m.tx - w / 2, m.ty - h / 2, w, h) });
        }
        else if (o.type === 'Image' && !inBtn(o)) {
          const b = o.getBounds();
          const key = o.texture.key;
          if (b.width < 90 && b.height < 90 && !key.startsWith('preview-') && !key.startsWith('tile-') && key !== 'usta-sheen') els.push({ o, kind: 'simge', name: key, r: b });
        }
      }
      for (let i = 0; i < els.length; i++)
        for (let j = i + 1; j < els.length; j++) {
          const A = els[i], B = els[j];
          if (A.kind === 'yazı' && B.kind === 'yazı' && A.o.text === B.o.text && Math.abs(A.r.x - B.r.x) < 4) continue;
          const g = gap(A.r, B.r);
          if (g < min && g > -9999) out.push({ sc: sc.scene.key, a: A.kind + ':' + A.name, b: B.kind + ':' + B.name, gap: +g.toFixed(1), at: [Math.round(Math.max(A.r.x, B.r.x)), Math.round(Math.max(A.r.y, B.r.y))] });
        }
    }
    return out;
  };
  const clearTop = () => { for (const sc of __game.scene.getScenes(true)) sc.children.list.filter((o) => o.depth >= 900).forEach((o) => o.destroy()); run(200); };
  return { gaps, clearTop, glyph };
})();
