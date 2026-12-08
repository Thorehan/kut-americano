// §75 tarama yardımcıları (yalnız ölçüm; oyunun koduna girmez)
window.__ft = performance.now();
__game.loop.sleep();
window.run = (ms) => { const n = Math.ceil(ms / 16.67); for (let i = 0; i < n; i++) { window.__ft += 16.67; __game.step(window.__ft, 16.67); } };
window.save = (n) => { const p = new Promise((ok) => __game.renderer.snapshot((img) => { const out = []; for (const [W, H, pf] of [[1280, 720, '1280-'], [812, 457, '812-']]) { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(img, 0, 0, W, H); out.push(fetch('http://127.0.0.1:5999/?n=' + pf + n + '.jpg', { method: 'POST', body: c.toDataURL('image/jpeg', 0.92) }).then(r => r.text())); } Promise.all(out).then(ok); })); window.__ft += 16.67; __game.step(window.__ft, 16.67); return p; };
// bölge yakın görüntüsü: dünya koordinatında dikdörtgen, k kat büyütülmüş PNG yerine JPG
window.zoomSave = (n, x, y, w, h, k = 4) => new Promise((ok) => { __game.renderer.snapshot((img) => { const s = img.width / 1280; const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, x * s, y * s, w * s, h * s, 0, 0, w * k, h * k); fetch('http://127.0.0.1:5999/?n=' + n + '.jpg', { method: 'POST', body: c.toDataURL('image/jpeg', 0.95) }).then(r => r.text()).then(ok); }); window.__ft += 16.67; __game.step(window.__ft, 16.67); });

const mctx = document.createElement('canvas').getContext('2d');
function overflow(t) {
  const st = t.style;
  const s = t.text;
  if (!s) return { top: 0, bottom: 0 };
  mctx.font = st._font;
  const m = mctx.measureText(s.replace(/\n/g, ' '));
  const shadow = st.shadowFill || (st.shadowStroke && st.strokeThickness > 0);
  const oy = shadow ? st.shadowOffsetY : 0;
  const blur = shadow ? st.shadowBlur : 0;
  return { top: m.actualBoundingBoxAscent - st.metrics.ascent + Math.max(0, -oy) + blur, bottom: m.actualBoundingBoxDescent - st.metrics.descent + Math.max(0, oy) + blur };
}
function visibleDeep(o) { for (let p = o; p; p = p.parentContainer) { if (!p.visible || p.alpha === 0) return false; } return true; }
function texts(scene) {
  const out = [];
  const walk = (o) => { if (o.type === 'Text') out.push(o); if (o.list) o.list.forEach(walk); };
  scene.children.list.forEach(walk);
  return out;
}
window.scan = (label) => {
  const rows = [];
  for (const sc of __game.scene.getScenes(true)) {
    for (const t of texts(sc)) {
      if (!t.active || !t.text || !visibleDeep(t)) continue;
      const o = overflow(t);
      const ink = t._inkPad || { t: 0, b: 0 };
      const pt = t.padding.top, pb = t.padding.bottom;
      const userT = pt - ink.t, userB = pb - ink.b;
      const clipNow = Math.max(o.top - pt, o.bottom - pb);
      const clipWas = Math.max(o.top - userT, o.bottom - userB);
      const wm = t.getWorldTransformMatrix();
      const ly = -t.displayOriginY + pt + t.style.strokeThickness / 2 + t.style.metrics.ascent;
      const p = wm.transformPoint(-t.displayOriginX, ly);
      rows.push({ scr: label, sc: sc.scene.key, s: t.text.slice(0, 40).replace(/\n/g, ' / '), top: +o.top.toFixed(2), bot: +o.bottom.toFixed(2), clipNow: +clipNow.toFixed(2), clipWas: +clipWas.toFixed(2), bx: +p.x.toFixed(2), by: +p.y.toFixed(2), fs: t.style.fontSize, stroke: t.style.strokeThickness });
    }
  }
  (window.__scan ||= []).push(...rows);
  return rows.length;
};
window.summary = () => {
  const R = window.__scan || [];
  const now = R.filter((r) => r.clipNow > 0);
  const was = R.filter((r) => r.clipWas > 0);
  return { total: R.length, clippedNow: now.length, clippedWithoutFix: was.length, screens: [...new Set(R.map((r) => r.scr))] };
};
window.sceneGo = (key, data) => { const cur = __game.scene.getScenes(true)[0]; cur.scene.start(key, data); run(1200); return __game.scene.getScenes(true).map((s) => s.scene.key); };
window.ready = true;

// görünen bir yazıyı bulup çevresinin 1280 ve 812 yakın görüntüsünü kaydeder (aynı çıktı boyu)
window.findText = (str) => { for (const sc of __game.scene.getScenes(true)) { const t = texts(sc).find((o) => o.active && o.text === str && visibleDeep(o)); if (t) return t; } return null; };
window.zoomText = (n, str, pad = 14, k = 5) => new Promise((ok, bad) => {
  const t = findText(str); if (!t) return bad('yok: ' + str);
  const b = t.getBounds(); const x = Math.floor(b.x - pad), y = Math.floor(b.y - pad), w = Math.ceil(b.width + pad * 2), h = Math.ceil(b.height + pad * 2);
  __game.renderer.snapshot((img) => {
    const jobs = [];
    for (const [W, H, pf] of [[1280, 720, '1280-'], [812, 457, '812-']]) {
      const full = document.createElement('canvas'); full.width = W; full.height = H; full.getContext('2d').drawImage(img, 0, 0, W, H);
      const f = W / 1280; const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      g.drawImage(full, x * f, y * f, w * f, h * f, 0, 0, w * k, h * k);
      jobs.push(fetch('http://127.0.0.1:5999/?n=' + pf + n + '.jpg', { method: 'POST', body: c.toDataURL('image/jpeg', 0.95) }).then((r) => r.text()));
    }
    Promise.all(jobs).then(ok);
  });
  window.__ft += 16.67; __game.step(window.__ft, 16.67);
});
// §75 sınama dizgisi: ui/text.ts txt (düz, çizgili), header(), Button etiketi
window.SINAMA = 'ÇŞĞİÖÜ çşğıöü gjpqy';
window.probe = async () => {
  const T = await import('/src/ui/text.ts'); const B = await import('/src/ui/Button.ts');
  const sc = __game.scene.getScenes(true)[0];
  const c = sc.add.container(0, 0).setDepth(5000);
  const bg = sc.add.rectangle(640, 360, 1280, 720, 0x163a2a, 1); c.add(bg);
  const items = [
    T.txt(sc, 60, 40, SINAMA, 16), T.txt(sc, 60, 80, SINAMA, 22, '#ffe08a', 900), T.txt(sc, 60, 130, SINAMA, 30, '#ffffff', 800),
    T.txt(sc, 60, 190, SINAMA, 20, '#ffffff', 900).setStroke('#3a2200', 4), T.txt(sc, 60, 240, SINAMA, 26, '#ffffff', 900).setStroke('#000', 6),
    T.txt(sc, 60, 300, SINAMA, 18).setShadow(0, 2, 'rgba(0,0,0,0.5)', 2, false, true),
  ];
  c.add(items);
  c.add(T.header(sc, 900, 60, SINAMA));
  for (const [i, col] of [[0, 0x2e9a5c], [1, 0xd08a1a], [2, 0xb03a3a]]) c.add(new B.Button(sc, 900, 180 + i * 90, 380, 64, SINAMA, () => {}, col, 22));
  c.add(new B.Button(sc, 900, 450, 300, 46, SINAMA, () => {}, 0x2e9a5c, 16));
  window.__probe = c; run(100);
  return c.list.length;
};
