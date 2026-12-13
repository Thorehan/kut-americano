// Kutulu yazıların ortalaması: görünen mürekkep kutusunun merkezi ile kutunun (dolgu kutusu) merkezi arasındaki fark (px).
// Mürekkep: canvas measureText (actualBoundingBox*), taban çizgisi = metin aralığının üstü + fontBoundingBoxAscent.
((SEC) => {
  const cv = document.createElement('canvas').getContext('2d');
  const out = [];
  const seen = new Set();
  for (const [sel, mod] of SEC) for (const el of document.querySelectorAll(sel)) {
    if (seen.has(el)) continue; seen.add(el);
    const cs = getComputedStyle(el);
    const B = el.getBoundingClientRect();
    if (!B.width || cs.visibility === 'hidden' || +cs.opacity === 0 || el.closest('[hidden]')) continue;
    let L = 1e9, R = -1e9, T = 1e9, Bo = -1e9, n = 0, T2 = 1e9, B2 = -1e9, isaret = false;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const t = w.currentNode; const s = t.data.trim(); if (!s) continue;
      const pcs = getComputedStyle(t.parentElement);
      if (pcs.display === 'none' || +pcs.opacity === 0) continue;
      const r = document.createRange(); r.selectNodeContents(t);
      const rects = [...r.getClientRects()].filter((x) => x.width > 0);
      if (rects.length !== 1) { if (rects.length > 1) { n = -1; break; } continue; }
      const rc = rects[0];
      cv.font = `${pcs.fontStyle} ${pcs.fontWeight} ${pcs.fontSize} ${pcs.fontFamily}`;
      cv.letterSpacing = pcs.letterSpacing === 'normal' ? '0px' : pcs.letterSpacing;
      const m = cv.measureText(t.data.replace(/^\s+/, ''));
      const lead = t.data.length - t.data.replace(/^\s+/, '').length ? cv.measureText(' ').width : 0;
      const base = rc.top + (rc.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
      const x0 = rc.left + lead;
      L = Math.min(L, x0 - m.actualBoundingBoxLeft); R = Math.max(R, x0 + m.actualBoundingBoxRight);
      T = Math.min(T, base - m.actualBoundingBoxAscent); Bo = Math.max(Bo, base + m.actualBoundingBoxDescent); n++;
      // Türkçe harf işaretleri (İ Ü Ö Ç Ş Ğ ı noktası) olmadan aynı yazının dikey mürekkep kutusu
      const yalin = t.data.replace(/^\s+/, '').replace(/[İÜÖÇŞĞ]/g, (c) => ({ İ: 'I', Ü: 'U', Ö: 'O', Ç: 'C', Ş: 'S', Ğ: 'G' })[c]).replace(/[üöçşğ]/g, (c) => ({ ü: 'u', ö: 'o', ç: 'c', ş: 's', ğ: 'g' })[c]);
      if (yalin !== t.data.replace(/^\s+/, '')) isaret = true;
      const m2 = cv.measureText(yalin);
      T2 = Math.min(T2, base - m2.actualBoundingBoxAscent); B2 = Math.max(B2, base + m2.actualBoundingBoxDescent);
    }
    if (n <= 0) { if (n < 0) out.push({ sel, txt: el.textContent.trim().slice(0, 24), not: 'çok satırlı' }); continue; }
    const bl = parseFloat(cs.borderLeftWidth), br = parseFloat(cs.borderRightWidth), bt = parseFloat(cs.borderTopWidth), bb = parseFloat(cs.borderBottomWidth);
    const cx = (B.left + bl + B.right - br) / 2, cy = (B.top + bt + B.bottom - bb) / 2;
    const dx = +((L + R) / 2 - cx).toFixed(1), dy = +((T + Bo) / 2 - cy).toFixed(1);
    const dy2 = +((T2 + B2) / 2 - cy).toFixed(1);
    const bad = (mod.includes('h') && Math.abs(dx) > 1) || (mod.includes('v') && Math.abs(dy) > 1);
    out.push({ sel, txt: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 24), dx: mod.includes('h') ? dx : null, dy, ...(isaret ? { dyIsaretsiz: dy2 } : {}), bad });
  }
  return JSON.stringify({ asan: out.filter((o) => o.bad), tum: out.length, ornek: out.slice(0, 0) });
})(window.__ORTA || [
  ['.play', 'hv'], ['.btn-ghost', 'hv'], ['.chips a', 'hv'], ['.nav a', 'hv'], ['.nokta', 'hv'], ['.dug', 'hv'],
  ['.elc span', 'hv'], ['.elc', 'v'], ['.rozet', 'hv'], ['.rakip', 'hv'], ['.logo-tiles span', 'hv'], ['.tag', 'hv'],
  ['.hands li', 'v'], ['.x', 'hv'], ['.toc a', 'v'], ['.damga', 'hv'], ['.yeniden', 'v'],
]);
