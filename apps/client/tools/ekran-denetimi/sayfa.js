// K25a ekran denetimi — sayfa içi bölüm (derlenmiş oyunda, VITE_E2E=1: window.__game ve __kutPrompt var).
// Dünya ölçüsü = 1280×720 oyun pikseli. Yazı mürekkebi her Text'in kendi tuvalinden okunur (gerçek piksel),
// dikey ortalama Türkçe işaretsiz değerle (Ç Ş Ğ İ Ü Ö'nün işaretleri hariç; §ortalama ilkesi) hesaplanır.
(() => {
  if (window.__denetim) return;
  const GW = 1280, GH = 720;
  const G = () => window.__game;
  const S = (k) => G().scene.getScene(k);
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  const r1 = (v) => Math.round(v * 10) / 10;
  const MARKS = { Ç: 'C', Ş: 'S', Ğ: 'G', İ: 'I', Ü: 'U', Ö: 'O', ç: 'c', ş: 's', ğ: 'g', ü: 'u', ö: 'o' };
  const ctx = document.createElement('canvas').getContext('2d');

  async function kadar(f, ms = 15000) {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      try {
        if (f()) return true;
      } catch {}
      await bekle(50);
    }
    return false;
  }

  /** Bütün sonlu ara geçişleri sona sarar (giriş animasyonları beklenmesin). Sonsuz döngüler kalır. */
  function sar() {
    for (const s of G().scene.getScenes(true))
      for (const tw of s.tweens.getTweens()) {
        try {
          if (tw.totalDuration > 0 && tw.totalDuration < 20000 && !(tw.repeat === -1 || tw.loop === -1)) tw.seek(tw.totalDuration);
        } catch {}
      }
  }

  async function sahne(key, data) {
    const cur = G().scene.getScenes(true)[0];
    cur.scene.start(key, data);
    await kadar(() => S(key).sys.isActive());
    await bekle(700);
    sar();
    await bekle(250);
  }

  function menuTemizle() {
    const m = S('menu');
    if (!m?.sys.isActive()) return;
    m.overlay?.destroy();
    m.overlay = null;
    // kendiliğinden açılan pencereler (hoş geldin, günlük ödül, yarım kalan oyun) yüksek derinlikte
    for (const o of [...m.sys.displayList.list]) if (o.depth >= 900) o.destroy();
  }

  async function menu() {
    if (!S('menu').sys.isActive()) await sahne('menu');
    await bekle(1500); // whenFree ile gelen pencereler önce açılsın, sonra kapatılsın
    menuTemizle();
    await bekle(200);
  }

  async function masa(mode, tanitim) {
    await sahne('table', { mode, seed: 44 });
    const t = S('table');
    await kadar(() => t.s && t.s.phase === 'action' && !t.dealBusy && t.deal == null, 20000);
    if (tanitim) {
      await kadar(() => t.introPhase === 'center', 8000);
      await bekle(600);
      return;
    }
    t.skipRuleIntro?.();
    await bekle(400);
    sar();
    await bekle(300);
  }

  async function pencere(opts) {
    await menu();
    void window.__kutPrompt(opts);
    await bekle(400);
    document.activeElement?.blur?.();
  }

  const DURUMLAR = {
    'menu-acilis': async () => {
      await kadar(() => S('menu').sys.isActive());
      await bekle(2200);
      sar();
    },
    menu: menu,
    'menu-ayarlar': async () => (await menu(), S('menu').showSettings(), await bekle(500), sar()),
    'menu-online': async () => (await menu(), S('menu').showOnlinePicker(), await bekle(500), sar()),
    'menu-botlar': async () => (await menu(), S('menu').showBotSheet(), await bekle(500), sar()),
    'menu-kurallar': async () => (await menu(), S('menu').showHowTo(), await bekle(500), sar()),
    'menu-arkadaslar': async () => (await menu(), S('menu').openFriendsWin(), await bekle(600), sar()),
    profil: () => sahne('profile', { tab: 0 }),
    gorevler: () => sahne('profile', { tab: 1 }),
    rozetler: () => sahne('profile', { tab: 2 }),
    magaza: () => sahne('profile', { tab: 3 }),
    lobi: async () => (await sahne('lobby', {}), await bekle(800), sar()),
    'masa-tekli': () => masa('solo', false),
    'masa-tanitim': () => masa('solo', true),
    'masa-takim': () => masa('team', false),
    'pencere-ad': () => pencere({ title: 'Oyuncu adın', value: 'Oyuncu 3', maxLength: 16, okLabel: '2 video izle · Kaydet', note: 'İsim değiştirmek 2 kısa video ister (en fazla 3).', foot: 'Ad 7 günde bir değişir · bıraktığın ad 30 gün kimseye verilmez', check: async () => ({ ok: false, text: 'Bu ad alınmış', suggestions: ['Oyuncu 07', 'Oyuncu TR', 'Oyuncu 34'] }) }),
    'pencere-onay': () => pencere({ title: 'SON ONAY', note: 'Emin misin? Silmek için oyuncu adını aynen yaz: Oyuncu 3', placeholder: 'Oyuncu 3', maxLength: 16, okLabel: 'Hesabı Sil', danger: true }),
  };

  async function git(ad) {
    // açık HTML penceresi kalmasın
    for (const d of document.querySelectorAll('body > div')) if (d.style.zIndex === '50') d.remove();
    if (G().input) G().input.enabled = true;
    await DURUMLAR[ad]();
  }

  // ---------------------------------------------------------------- ölçüm yardımcıları

  const isButton = (o) => o && o.type === 'Container' && typeof o.faceRect === 'function' && o.label && o.label.type === 'Text';

  function dunyaKutu(o, x0, y0, x1, y1) {
    const m = o.getWorldTransformMatrix();
    const ps = [
      [x0, y0],
      [x1, y0],
      [x0, y1],
      [x1, y1],
    ].map(([x, y]) => m.transformPoint(x, y, { x: 0, y: 0 }));
    const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
    return { l: Math.min(...xs), t: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys) };
  }

  const inkCache = new WeakMap();
  /** Text'in mürekkep kutusu (dünya); tuval pikselinden. ham: işaretli, duz: işaretsiz (yalnız tek satır). */
  function murekkep(t) {
    const c = t.canvas;
    if (!c || !c.width || !c.height || !t.text || !t.text.trim()) return null;
    const key = t.text + '|' + c.width + 'x' + c.height + '|' + t.style._font + t.style.color + t.style.stroke + t.style.strokeThickness;
    let ink = inkCache.get(c);
    if (!ink || ink.key !== key) {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++)
          if (d[(y * c.width + x) * 4 + 3] > 128) {
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
      ink = { key, px: x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1] };
      inkCache.set(c, ink);
    }
    if (!ink.px) return null;
    const sx = t.width / c.width, sy = t.height / c.height;
    const [a, b, cc, dd] = ink.px;
    const L = (x) => x * sx - t.displayOriginX, T = (y) => y * sy - t.displayOriginY;
    const ham = dunyaKutu(t, L(a), T(b), L(cc), T(dd));
    let duz = ham;
    const satir = (t.getWrappedText ? t.getWrappedText(t.text) : t.text.split('\n')).length;
    if (satir === 1 && /[ÇŞĞİÜÖçşğüö]/.test(t.text)) {
      ctx.font = t.style._font;
      const mr = ctx.measureText(t.text), mp = ctx.measureText(t.text.replace(/[ÇŞĞİÜÖçşğüö]/g, (ch) => MARKS[ch]));
      const up = Math.max(0, mr.actualBoundingBoxAscent - mp.actualBoundingBoxAscent);
      const dn = Math.max(0, mr.actualBoundingBoxDescent - mp.actualBoundingBoxDescent);
      duz = dunyaKutu(t, L(a), T(b) + up, L(cc), T(dd) - dn);
    }
    return { ham, duz, satir };
  }

  const imgCache = new Map();
  /** Görselin görünen pikselleri (saydam pay hariç), dünya kutusu; ikonların mürekkebi için. */
  function gorselMurekkep(img) {
    const f = img.frame;
    if (!f) return img.getBounds();
    const key = img.texture.key + '|' + f.name;
    let px = imgCache.get(key);
    if (px === undefined) {
      px = null;
      try {
        const cw = f.cutWidth, ch = f.cutHeight;
        const c = document.createElement('canvas');
        c.width = cw;
        c.height = ch;
        const g = c.getContext('2d');
        g.drawImage(f.source.image, f.cutX, f.cutY, cw, ch, 0, 0, cw, ch);
        const d = g.getImageData(0, 0, cw, ch).data;
        let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
        for (let y = 0; y < ch; y++)
          for (let x = 0; x < cw; x++)
            if (d[(y * cw + x) * 4 + 3] > 128) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
        if (x1 >= 0) px = [x0 / cw, y0 / ch, (x1 + 1) / cw, (y1 + 1) / ch];
      } catch {}
      imgCache.set(key, px);
    }
    if (!px) return img.getBounds();
    const W = img.width, H = img.height, ox = img.displayOriginX, oy = img.displayOriginY;
    const B = dunyaKutu(img, px[0] * W - ox, px[1] * H - oy, px[2] * W - ox, px[3] * H - oy);
    return { x: B.l, y: B.t, right: B.r, bottom: B.b };
  }

  function hedefKutu(o) {
    const h = o.input?.hitArea;
    if (!h) return null;
    const dox = o.displayOriginX ?? 0, doy = o.displayOriginY ?? 0;
    if (h.radius != null) return dunyaKutu(o, h.x - h.radius - dox, h.y - h.radius - doy, h.x + h.radius - dox, h.y + h.radius - doy);
    if (h.width != null && h.height != null) {
      // Ellipse: x,y merkez; Rectangle: x,y sol üst
      if (h.type === 2 /* ELLIPSE */) return dunyaKutu(o, h.x - h.width / 2 - dox, h.y - h.height / 2 - doy, h.x + h.width / 2 - dox, h.y + h.height / 2 - doy);
      return dunyaKutu(o, h.x - dox, h.y - doy, h.x + h.width - dox, h.y + h.height - doy);
    }
    if (h.getBounds) {
      const b = h.getBounds();
      return dunyaKutu(o, b.x - dox, b.y - doy, b.x + b.width - dox, b.y + b.height - doy);
    }
    return null;
  }

  const kes = (A, B) => ({ w: Math.min(A.r, B.r) - Math.max(A.l, B.l), h: Math.min(A.b, B.b) - Math.max(A.t, B.t) });
  const kisa = (s) => (s.length > 28 ? s.slice(0, 27) + '…' : s).replace(/\n/g, ' ⏎ ');

  const dugmeAdi = (b) => (b.label.text?.trim() ? `"${kisa(b.label.text)}"` : `(ikon ${b.icon?.texture?.key ?? "?"})`);

  function ad(o, owner) {
    if (isButton(o)) return `düğme ${dugmeAdi(o)}`;
    if (o.type === 'Text') return `"${kisa(o.text)}"`;
    if (owner && isButton(owner)) return `düğme ${dugmeAdi(owner)}`;
    // kapta ilk yazı
    const ilkYazi = (c) => {
      for (const ch of c.list ?? []) {
        if (ch.type === 'Text' && ch.text?.trim()) return ch.text;
        const t = ch.list && ilkYazi(ch);
        if (t) return t;
      }
      return null;
    };
    const kap = o.list ? o : o.parentContainer;
    const y = kap && ilkYazi(kap);
    const b = hedefKutu(o) ?? { l: o.x, t: o.y, r: o.x, b: o.y };
    const yer = `@${Math.round((b.l + b.r) / 2)},${Math.round((b.t + b.b) / 2)}`;
    const tx = o.texture?.key && o.texture.key !== '__DEFAULT' && o.texture.key !== '__MISSING' ? ` ${o.texture.key}` : '';
    return (y ? `"${kisa(y)}" yakını ` : '') + o.type + tx + yer;
  }

  function olc() {
    const game = G();
    const cr = game.canvas.getBoundingClientRect();
    const k = cr.width / GW; // CSS px / dünya px
    const dugum = [];
    let i = 0;
    for (const s of game.scene.getScenes(true)) {
      if (!s.sys.settings.visible) continue;
      s.sys.displayList.depthSort?.();
      const gez = (list, v0, a0, owner) => {
        for (const o of list) {
          const v = v0 && o.visible !== false;
          const a = a0 * (o.alpha ?? 1);
          dugum.push({ o, i: i++, v, a, owner });
          if (o.list) gez(o.list, v, a, owner ?? (isButton(o) ? o : null));
        }
      };
      gez(s.sys.displayList.list, true, 1, null);
    }
    // en üst tam ekran dokunma kalkanı: altındakiler görülse de dokunulamaz/örtülüdür
    let kalkan = -1;
    for (const d of dugum) {
      if (!d.v || !d.o.input?.enabled) continue;
      const b = hedefKutu(d.o);
      if (b && b.r - b.l >= 1150 && b.b - b.t >= 640) kalkan = Math.max(kalkan, d.i);
    }
    const ust = dugum.filter((d) => d.i > kalkan && d.v);
    const out = { k: Math.round(k * 1000) / 1000, tuval: [Math.round(cr.left), Math.round(cr.top), Math.round(cr.width), Math.round(cr.height)], kalkan: kalkan >= 0, kesilme: [], bindirme: [], ortalama: [], kucukYazi: [], dokunma: [], kisaltilan: [], minYazi: null, yaziSayisi: 0, hedefSayisi: 0 };

    // yazılar
    const yazilar = [];
    for (const d of ust) {
      if (d.o.type !== 'Text' || d.a < 0.35) continue;
      const m = murekkep(d.o);
      if (!m) continue;
      const fs = parseFloat(d.o.style.fontSize) * Math.abs(d.o.getWorldTransformMatrix().scaleY);
      yazilar.push({ d, m, fs });
      const B = m.ham;
      const disari = B.l < -0.5 || B.t < -0.5 || B.r > GW + 0.5 || B.b > GH + 0.5;
      const icerde = B.r > 0 && B.b > 0 && B.l < GW && B.t < GH;
      if (disari && icerde) out.kesilme.push({ ne: ad(d.o), neden: 'ekran kenarı', kutu: [r1(B.l), r1(B.t), r1(B.r), r1(B.b)] });
      if (!icerde) continue;
      if (d.o.text.includes('…')) out.kisaltilan.push(ad(d.o));
      if (fs < (window.__denetimEsik?.enKucukYazi ?? 13) - 0.01) out.kucukYazi.push({ ne: ad(d.o), px: r1(fs), css: r1(fs * k) });
      if (out.minYazi == null || fs < out.minYazi.px) out.minYazi = { ne: ad(d.o), px: r1(fs), css: r1(fs * k) };
    }
    out.yaziSayisi = yazilar.length;
    // bindirme (yazı ↔ yazı)
    for (let x = 0; x < yazilar.length; x++)
      for (let y = x + 1; y < yazilar.length; y++) {
        const A = yazilar[x], B = yazilar[y];
        const q = kes(A.m.ham, B.m.ham);
        if (q.w <= 0.5 || q.h <= 0.5) continue;
        if (A.d.o.text === B.d.o.text && Math.abs(A.m.ham.l - B.m.ham.l) < 3 && Math.abs(A.m.ham.t - B.m.ham.t) < 3) continue;
        out.bindirme.push({ a: ad(A.d.o), b: ad(B.d.o), w: r1(q.w), h: r1(q.h) });
      }
    // düğmeler: kesilme + ortalama
    for (const d of ust) {
      if (!isButton(d.o) || d.a < 0.35) continue;
      const btn = d.o, lab = btn.label;
      if (!lab.visible || !lab.text?.trim()) continue;
      const m = murekkep(lab);
      if (!m) continue;
      const f = btn.faceRect();
      const F = dunyaKutu(btn, f.x, f.y, f.x + f.w, f.y + f.h);
      const I = m.ham;
      if (I.l < F.l - 0.5 || I.r > F.r + 0.5 || I.t < F.t - 0.5 || I.b > F.b + 0.5) out.kesilme.push({ ne: ad(btn), neden: 'düğme yüzü dışına taşıyor', kutu: [r1(I.l), r1(I.t), r1(I.r), r1(I.b)] });
      let gl = m.duz.l, gr = m.duz.r;
      const ic = btn.icon;
      if (ic && ic.visible) {
        const b = gorselMurekkep(ic);
        gl = Math.min(gl, b.x);
        gr = Math.max(gr, b.right);
      }
      const dx = (gl + gr) / 2 - (F.l + F.r) / 2;
      const dy = (m.duz.t + m.duz.b) / 2 - (F.t + F.b) / 2;
      const esik = window.__denetimEsik?.ortalama ?? 1;
      if (m.satir === 1 && (Math.abs(dx) > esik || Math.abs(dy) > esik)) out.ortalama.push({ ne: ad(btn), dx: r1(dx), dy: r1(dy) });
    }
    // dokunma hedefleri (CSS px); HTML penceresi açıkken oyun dokunuş almaz (setPromptInputGuard) → yalnız pencere
    const gorulen = new Set();
    for (const d of game.input.enabled ? ust : []) {
      const o = d.o;
      if (!o.input?.enabled || d.a < 0.05) continue;
      const B = hedefKutu(o);
      if (!B) continue;
      if (B.r <= 0 || B.b <= 0 || B.l >= GW || B.t >= GH) continue;
      out.hedefSayisi++;
      const w = (B.r - B.l) * k, h = (B.b - B.t) * k;
      let isim = ad(o, d.owner);
      if (!isim.includes('"') && !isim.startsWith('düğme')) {
        // adsız alan: içine düşen ilk yazı
        const y = yazilar.find((Y) => { const cx = (Y.m.ham.l + Y.m.ham.r) / 2, cy = (Y.m.ham.t + Y.m.ham.b) / 2; return cx >= B.l && cx <= B.r && cy >= B.t && cy <= B.b; });
        if (y) isim = `"${kisa(y.d.o.text)}" alanı ` + isim;
      }
      const anahtar = isim + Math.round(w) + 'x' + Math.round(h);
      if (gorulen.has(anahtar)) continue;
      gorulen.add(anahtar);
      out.dokunma.push({ ne: isim, w: r1(w), h: r1(h) });
    }
    // HTML pencereleri
    for (const wrap of document.querySelectorAll('body > div')) {
      if (wrap.style.zIndex !== '50') continue;
      for (const e of wrap.querySelectorAll('div,button,span,p')) if (e.scrollWidth > e.clientWidth + 1 && e.tagName !== 'INPUT') out.kesilme.push({ ne: `HTML "${kisa(e.textContent || '')}"`, neden: 'yazı kutusundan taşıyor' });
      for (const e of wrap.querySelectorAll('button,input')) {
        const r = e.getBoundingClientRect();
        if (!r.width) continue;
        out.hedefSayisi++;
        out.dokunma.push({ ne: `HTML ${e.tagName === 'INPUT' ? 'giriş' : `düğme "${kisa(e.textContent || '')}"`}`, w: r1(r.width), h: r1(r.height) });
      }
      const form = wrap.querySelector('form');
      if (form) {
        const r = form.getBoundingClientRect();
        if (r.left < -0.5 || r.right > innerWidth + 0.5) out.kesilme.push({ ne: 'HTML pencere', neden: 'ekran yanlarından taşıyor' });
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- başarım

  async function kare(ms) {
    const d = [];
    let son = performance.now();
    const t0 = son;
    await new Promise((res) => {
      const f = (t) => {
        d.push(t - son);
        son = t;
        if (t - t0 < ms) requestAnimationFrame(f);
        else res();
      };
      requestAnimationFrame(f);
    });
    d.shift();
    const s = [...d].sort((a, b) => a - b);
    const fps = (d.length / (son - t0)) * 1000;
    return { fps: r1(fps), p95: r1(s[Math.floor(s.length * 0.95)] ?? 0), uzun: d.filter((x) => x > 50).length, kare: d.length };
  }

  function bilgi() {
    const gl = G().renderer?.gl;
    let gpu = G().renderer?.type === 2 ? 'WebGL' : 'Canvas';
    try {
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      if (ext) gpu += ' · ' + gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    } catch {}
    return { gpu, ua: navigator.userAgent };
  }

  window.__denetim = { git, olc, kare, bilgi, durumlar: Object.keys(DURUMLAR), hazir: () => !!(G() && S('menu')?.sys.isActive()) };
})();
