// K25a ekran denetimi — sayfa içi bölüm (derlenmiş oyunda, VITE_E2E=1: window.__game ve __kutPrompt var).
// Dünya ölçüsü = 1280×720 oyun pikseli. Yazı mürekkebi her Text'in kendi tuvalinden okunur (gerçek piksel),
// dikey ortalama Türkçe işaretsiz değerle (Ç Ş Ğ İ Ü Ö'nün işaretleri hariç; §ortalama ilkesi) hesaplanır. K26: düğme yazısında
// dikey ölçü büyük harf bandıdır (taban çizgisi ile 'H' üstü arası); ikonlu düğmede ikonun görünen pikselleri de ortada olmalı.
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

  // K34: sahte kurulum istemi. Gerçek istem başsız tarayıcıda her zaman gelmez; kart ölçülsün diye olay elle atılır.
  // (iOS'ta ve yerel uygulamada gerçekte hiç gelmez: iOS cihazlarındaki bulgu yalnız yerleşim içindir.)
  function yuklemeIstemi(ac) {
    if (!ac) return void window.dispatchEvent(new Event('appinstalled')); // saklanan istemi bırakır: kart kalkar
    const e = new Event('beforeinstallprompt', { cancelable: true });
    e.prompt = async () => {};
    e.userChoice = Promise.resolve({ outcome: 'dismissed' });
    window.dispatchEvent(e);
  }

  async function menuYukle() {
    await menu();
    const m = S('menu');
    // × (Sonra) kaydı ve güncelleme kartı yükleme kartını gizler: ikisi de kaldırılır
    for (const k of Object.keys(localStorage)) if (k.endsWith('kut-install-later')) localStorage.removeItem(k);
    m.updateCard?.destroy();
    m.updateCard = null;
    yuklemeIstemi(true);
    if (!(await kadar(() => m.installCard?.active, 4000))) throw new Error('yükleme kartı görünmedi (canInstall / installCard)');
    await bekle(500);
    sar();
    await bekle(200);
  }

  async function menu() {
    yuklemeIstemi(false); // 'menu-yukle' durumundan kalan kart öbür durumlara taşmasın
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
    'menu-yukle': menuYukle,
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
    // N41: bütün HTML pencere çağrıları (MenuScene, LobbyScene, SpectateScene, friends, tester, rename)
    'pencere-hediye': () => pencere({ title: 'HEDİYE KODU', note: 'Sana verilen kodu yaz (büyük/küçük harf fark etmez).', placeholder: 'KUT-XXXX-XXXX', maxLength: 32, upper: true, okLabel: 'Kullan' }),
    'pencere-oda': () => pencere({ title: 'Oda kodu', placeholder: 'ABCD', maxLength: 4, upper: true, okLabel: 'Katıl' }),
    'pencere-izle': () => pencere({ title: 'ODA KODU', note: 'Listede olmasa da izlenir.', placeholder: 'ABCD', maxLength: 4, upper: true, okLabel: 'İzle' }),
    'pencere-arkadas': () => pencere({ title: 'ARKADAŞININ OYUN ADI', placeholder: 'ör. Kerem 07', maxLength: 20, okLabel: 'İstek Gönder' }),
    'pencere-test': () => pencere({ title: 'TEST ARAÇLARI', note: 'Test oyuncusu şifresi', placeholder: 'Şifre', maxLength: 32, okLabel: 'Aç', password: true }),
    'pencere-ad-yeni': () => pencere({ title: 'YENİ ADIN', value: 'Oyuncu 3', maxLength: 16, okLabel: 'Kaydet', note: 'Yeni adını ücretsiz seç (video yok).', check: async () => ({ ok: true, text: 'Bu ad uygun' }) }),
    // N41: Phaser pencereleri (onay, el sonu, oyun sonu, puan tablosu, masa menüsü)
    'menu-hesap-sil': async () => (await menu(), S('menu').confirmDeleteAccount(), await bekle(500), sar()),
    'menu-hediye-sonuc': async () => (await menu(), S('menu').showGiftResult({ label: '500 Küt Puanı', kp: 500 }), await bekle(500), sar()),
    'menu-deneyim': async () => (await menu(), S('menu').showExperience(), await bekle(500), sar()),
    'masa-el-sonu': async () => (await masa('solo', false), elBitir(false), await bekle(2600), sar(), await bekle(200)),
    'masa-oyun-sonu': async () => (await masa('solo', false), elBitir(true), await bekle(2600), sar(), await bekle(200)),
    // K22: dört koltukta çizimli emote (konum kuralı) ve ifade tepsisi
    'masa-emote': async () => {
      await masa('solo', false);
      const t = S('table');
      [[1, 'huff'], [2, 'laugh'], [3, 'tea'], [0, 'congrats']].forEach(([seat, id]) => t.showEmote(seat, id));
      await bekle(700);
    },
    'masa-emote-tepsi': async () => (await masa('solo', false), S('table').toggleEmoteTray(), await bekle(500)),
    'masa-puan': async () => (await masa('solo', false), S('table').showScores(), await bekle(500), sar()),
    'masa-menu': async () => (await masa('solo', false), S('table').showGameMenu(), await bekle(500), sar()),
    'menu-ogretici': async () => (await menu(), S('menu').showTutorialChoice(), await bekle(500), sar()),
    'masa-iskarta': async () => (await masa('solo', false), S('table').showDiscardPile(1), await bekle(500), sar()),
    'masa-oyuncu': async () => (await masa('solo', false), S('table').showPlayerCard(1), await bekle(500), sar()),
    'masa-cikis': async () => (await masa('solo', false), S('table').confirmExit(), await bekle(500), sar()),
  };

  /** Eli deste bitişiyle kapatır (oyunu=true: son el, oyun sonu); pencere hemen açılır. */
  function elBitir(oyunu) {
    const t = S('table');
    const g = t.ctrl.game;
    t.ctrl.hold?.(1e9);
    const st = g.state;
    if (oyunu) st.roundIndex = st.contractOrder.length - 1;
    st.phase = 'action';
    g.finishRound(null, null);
    t.closeOverlay();
    t.roundShown = st.history.length;
    if (st.phase === 'gameOver' && t.showFinal) t.showFinal();
    else t.showRoundResult();
  }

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

  // N41 iç boşluk ilkesi: pencerede her yazı/denetim kenardan ≥ 24 px (dünya px; telefonda tuval küçülünce ≈ 15–16 CSS px),
  // kartta (pencereden küçük kap) yanlar ≥ 16, üst-alt ≥ 8; yazı satırı kabın en çok %88'i; tek kelimelik dul satır yok.
  // HTML pencerede CSS px: ≥ 24, dar/kısa ekranda (genişlik < 420 ya da yükseklik < 500) ≥ 16.
  const ICB = () => window.__denetimEsik?.icBosluk ?? { pencere: 24, telefon: 16, kartYan: 16, kartDikey: 8, satir: 0.88, pencereEn: 300, pencereBoy: 160 };

  /** Phaser yazısında kendiliğinden bölünen paragrafın son satırı tek kelime mi. */
  function dulSatir(t) {
    if (!t.style.wordWrapWidth && !t.style.wordWrapCallback) return null;
    for (const p of t.text.split('\n')) {
      const L = t.getWrappedText(p).map((x) => x.trim()).filter(Boolean);
      if (L.length > 1 && !/\s/.test(L[L.length - 1])) return L[L.length - 1];
    }
    return null;
  }

  /** HTML metninin satırları (kelime kutularından). */
  function htmlSatirlar(el) {
    const out = [];
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const re = /\S+/g;
      let m;
      while ((m = re.exec(n.textContent))) {
        const rg = document.createRange();
        rg.setStart(n, m.index);
        rg.setEnd(n, m.index + m[0].length);
        const r = [...rg.getClientRects()].find((q) => q.width > 0);
        if (!r) continue;
        let s = out.find((x) => Math.abs(x.y - r.top) < r.height / 2);
        if (!s) out.push((s = { y: r.top, l: r.left, r: r.right, b: r.bottom, k: [] }));
        s.l = Math.min(s.l, r.left);
        s.r = Math.max(s.r, r.right);
        s.b = Math.max(s.b, r.bottom);
        s.k.push(m[0]);
      }
    }
    return out.sort((a, b) => a.y - b.y);
  }

  /** Konturlu (-webkit-text-stroke > 0) boş olmayan metin düğümleri. */
  function htmlKonturMetinleri(kok) {
    const w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT);
    const r = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.textContent.trim() || !n.parentElement) continue;
      if (parseFloat(getComputedStyle(n.parentElement).webkitTextStrokeWidth) > 0) r.push(n);
    }
    return r;
  }

  let konturCtx = null;
  /** Metnin mürekkep kutusu (measureText + yarım kontur) en yakın overflow'lu atasının dolgu kutusunu aşıyorsa aşan kenarlar. */
  function htmlKonturTasma(tn) {
    const el = tn.parentElement;
    const cs = getComputedStyle(el);
    const sw = parseFloat(cs.webkitTextStrokeWidth) / 2;
    konturCtx ??= document.createElement('canvas').getContext('2d');
    konturCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    konturCtx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const m = konturCtx.measureText(tn.textContent);
    const rg = document.createRange();
    rg.selectNodeContents(tn);
    const R = rg.getBoundingClientRect();
    if (!R.width) return null;
    const olcek = R.width / (m.width || R.width);
    const ink = {
      l: R.left - (m.actualBoundingBoxLeft + sw) * olcek,
      r: R.left + (m.actualBoundingBoxRight + sw) * olcek,
      t: R.top + (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent - sw) * olcek,
      b: R.top + (m.fontBoundingBoxAscent + m.actualBoundingBoxDescent + sw) * olcek,
    };
    const kenar = [];
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const as = getComputedStyle(a);
      if (as.overflowX === 'visible' && as.overflowY === 'visible') continue;
      const ar = a.getBoundingClientRect();
      const k = { l: ar.left + parseFloat(as.borderLeftWidth), r: ar.right - parseFloat(as.borderRightWidth), t: ar.top + parseFloat(as.borderTopWidth), b: ar.bottom - parseFloat(as.borderBottomWidth) };
      if (as.overflowX !== 'visible') {
        if (ink.l < k.l - 0.5) kenar.push('sol');
        if (ink.r > k.r + 0.5) kenar.push('sağ');
      }
      if (as.overflowY !== 'visible') {
        if (ink.t < k.t - 0.5) kenar.push('üst');
        if (ink.b > k.b + 0.5) kenar.push('alt');
      }
      break;
    }
    return kenar.length ? kenar.join('+') : null;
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
    const out = { k: Math.round(k * 1000) / 1000, tuval: [Math.round(cr.left), Math.round(cr.top), Math.round(cr.width), Math.round(cr.height)], kalkan: kalkan >= 0, kesilme: [], bindirme: [], ortalama: [], kucukYazi: [], dokunma: [], kisaltilan: [], icBosluk: [], dul: [], kontur: [], minYazi: null, yaziSayisi: 0, hedefSayisi: 0 };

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
    // N41b kontur kırpılması: konturlu ya da gölgeli yazının kendi tuvalinin en dış sütun/satırında mürekkep varsa
    // kontur (ya da gölge) tuval kenarına dayanmış, yani kesilmiştir. Piksel taraması (yazının kendi tuvali).
    for (const { d } of yazilar) {
      const o = d.o, st = o.style;
      const golge = st.shadowFill || (st.shadowStroke && st.strokeThickness > 0); // inkFit ile aynı: konturu olmayan kontur gölgesi çizilmez
      const konturlu = st.strokeThickness > 0 || (golge && (st.shadowBlur > 0 || st.shadowOffsetX || st.shadowOffsetY));
      if (!konturlu || o.isCropped || !o.canvas || !o.context) continue;
      const cw = o.canvas.width, ch = o.canvas.height;
      if (cw < 3 || ch < 3) continue;
      const kenar = [];
      try {
        const sutun = (x) => { const v = o.context.getImageData(x, 0, 1, ch).data; let n = 0; for (let j = 3; j < v.length; j += 4) if (v[j] > 64) n++; return n; };
        const satir = (y) => { const v = o.context.getImageData(0, y, cw, 1).data; let n = 0; for (let j = 3; j < v.length; j += 4) if (v[j] > 64) n++; return n; };
        if (sutun(0) > 1) kenar.push('sol');
        if (sutun(cw - 1) > 1) kenar.push('sağ');
        if (satir(0) > 1) kenar.push('üst');
        if (satir(ch - 1) > 1) kenar.push('alt');
      } catch {
        continue;
      }
      if (kenar.length) out.kontur.push({ ne: ad(o), kenar: kenar.join('+') });
    }
    // bindirme (yazı ↔ yazı). Hareket hâlindeki yazı (uçan "+100 KP" gibi, kendisi ya da kabı tween'de) yerleşim değildir: sayılmaz.
    const hareketli = (o) => { for (let p = o; p; p = p.parentContainer) if (p.scene?.tweens?.isTweening(p)) return true; return false; };
    for (let x = 0; x < yazilar.length; x++)
      for (let y = x + 1; y < yazilar.length; y++) {
        const A = yazilar[x], B = yazilar[y];
        const q = kes(A.m.ham, B.m.ham);
        if (q.w <= 0.5 || q.h <= 0.5) continue;
        if (A.d.o.text === B.d.o.text && Math.abs(A.m.ham.l - B.m.ham.l) < 3 && Math.abs(A.m.ham.t - B.m.ham.t) < 3) continue;
        if (hareketli(A.d.o) || hareketli(B.d.o)) continue;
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
      // K26: dikeyde ölçü büyük harf bandıdır (taban çizgisi ile 'H' üstü arası); harfsiz etiket (yalnız emoji/simge) mürekkeple.
      // İkonlu düğmede ikonun görünen pikselleri de yüz ortasında olmalı.
      let dy;
      if (/[A-Za-zÇŞĞİÜÖçşğüöı0-9]/.test(lab.text)) {
        ctx.font = lab.style._font;
        const cap = ctx.measureText('H').actualBoundingBoxAscent;
        const sk = lab.getWorldTransformMatrix().scaleY;
        const base = lab.getWorldTransformMatrix().transformPoint(0, -lab.displayOriginY + (lab.padding.top ?? 0) + lab.style.strokeThickness / 2 + lab.style.metrics.ascent, { x: 0, y: 0 }).y;
        dy = base - (cap * sk) / 2 - (F.t + F.b) / 2;
      } else dy = (m.duz.t + m.duz.b) / 2 - (F.t + F.b) / 2;
      const dyIkon = ic && ic.visible ? (() => { const b = gorselMurekkep(ic); return (b.y + b.bottom) / 2 - (F.t + F.b) / 2; })() : 0;
      const esik = window.__denetimEsik?.ortalama ?? 1;
      if (m.satir === 1 && (Math.abs(dx) > esik || Math.abs(dy) > esik || Math.abs(dyIkon) > esik))
        out.ortalama.push({ ne: ad(btn), dx: r1(dx), dy: r1(dy), ...(dyIkon ? { dyIkon: r1(dyIkon) } : {}) });
    }
    // N41 iç boşluk: yazı ve düğme ↔ içinde durduğu en küçük pencere/kart kenarı (panel() kenarları, ui/text.ts)
    const E = ICB();
    const kaplar = [];
    for (const d of ust) {
      if (d.o.type !== 'Graphics' || !d.o.__kap || d.a < 0.35) continue;
      for (const q of d.o.__kap) {
        const B = dunyaKutu(d.o, q.x, q.y, q.x + q.w, q.y + q.h);
        const w = B.r - B.l, h = B.b - B.t;
        if ((w >= 1150 && h >= 640) || w < 100 || h < 40) continue;
        kaplar.push({ B, w, h, i: d.i, pencere: w >= E.pencereEn && h >= E.pencereBoy });
      }
    }
    const kapBul = (I, i) => {
      const cx = (I.l + I.r) / 2, cy = (I.t + I.b) / 2;
      let en = null;
      for (const q of kaplar) if (q.i < i && cx >= q.B.l && cx <= q.B.r && cy >= q.B.t && cy <= q.B.b && (!en || q.w * q.h < en.w * en.h)) en = q;
      return en;
    };
    const bosluk = (ne, I, i, yazi, dugme) => {
      if (!game.input.enabled) return; // HTML pencere açık: alttaki oyun ölçülmez
      const q = kapBul(I, i);
      if (!q) return;
      if (q.pencere && (I.t + I.b) / 2 - q.B.t < 30) return; // başlık şeridi (header()) üst kenara oturur
      const yan = Math.min(I.l - q.B.l, q.B.r - I.r), dikey = Math.min(I.t - q.B.t, q.B.b - I.b);
      // kenarın üstüne bilerek konan öğe (köşedeki kapat düğmesi, kenara taşan rozet) kenar boşluğu sayılmaz
      if (dugme && (yan < 0 || dikey < 0)) return;
      if (!q.pencere && yazi && /^\d{1,3}$/.test(ne.replace(/"/g, ''))) return; // kartın köşesindeki sayı rozeti (seviye)
      const ey = q.pencere ? E.pencere : E.kartYan, ed = q.pencere ? E.pencere : E.kartDikey;
      const kap = `${Math.round(q.w)}×${Math.round(q.h)} ${q.pencere ? 'pencere' : 'kart'}`;
      // kap başına en az boşluk (rapor: "nerede, kaç px")
      q.enAz ??= { kap: `${kap} @${Math.round(q.B.l)},${Math.round(q.B.t)}`, yan: 1e9, yanNe: '', dikey: 1e9, dikeyNe: '' };
      if (yan < q.enAz.yan) (q.enAz.yan = r1(yan)), (q.enAz.yanNe = ne);
      if (dikey < q.enAz.dikey) (q.enAz.dikey = r1(dikey)), (q.enAz.dikeyNe = ne);
      if (yan < ey - 0.5 || dikey < ed - 0.5) out.icBosluk.push({ ne, kap, yan: r1(yan), dikey: r1(dikey), esik: `${ey}/${ed}` });
      if (yazi && q.pencere && I.r - I.l > E.satir * q.w + 0.5) out.icBosluk.push({ ne, kap, neden: 'satır geniş', oran: Math.round(((I.r - I.l) / q.w) * 100), esik: Math.round(E.satir * 100) });
    };
    for (const Y of yazilar) {
      if (Y.d.owner) continue; // düğme yazısı: düğmenin kendisi ölçülür
      bosluk(ad(Y.d.o), Y.m.ham, Y.d.i, true);
      const dul = game.input.enabled && dulSatir(Y.d.o);
      if (dul) out.dul.push({ ne: ad(Y.d.o), son: dul });
    }
    for (const d of ust) {
      if (!isButton(d.o) || d.a < 0.35) continue;
      const f = d.o.faceRect();
      bosluk(ad(d.o), dunyaKutu(d.o, f.x, f.y, f.x + f.w, f.y + f.h + 5), d.i, false, true); // + 5 px dudak
    }
    out.kaplar = kaplar.filter((q) => q.enAz).map((q) => q.enAz);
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
      // N41b: HTML'de konturlu yazı (-webkit-text-stroke) — mürekkep (harf + yarım kontur) en yakın kırpan kutunun dışına taşıyor mu
      for (const tn of htmlKonturMetinleri(wrap)) {
        const sonuc = htmlKonturTasma(tn);
        if (sonuc) out.kontur.push({ ne: `HTML "${kisa(tn.textContent)}"`, kenar: sonuc });
      }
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
        // N41: yazı/denetim ↔ pencere iç kenarı (CSS px), satır genişliği, dul satır
        const cs = getComputedStyle(form);
        const ic = { l: r.left + parseFloat(cs.borderLeftWidth), r: r.right - parseFloat(cs.borderRightWidth), b: r.bottom - parseFloat(cs.borderBottomWidth) };
        const icW = ic.r - ic.l;
        const esik = innerWidth < 420 || innerHeight < 500 ? E.telefon : E.pencere;
        const baslik = form.firstElementChild;
        let alt = 1e9, altNe = '', enAzYan = 1e9, enAzYanNe = '';
        for (const e of form.querySelectorAll('div,button,input')) {
          if (e === baslik || baslik.contains(e) || e.parentElement.closest('button')) continue;
          const er = e.getBoundingClientRect();
          if (!er.width || !er.height) continue;
          const yazi = e.tagName === 'DIV' && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
          if (!yazi && e.tagName !== 'BUTTON' && e.tagName !== 'INPUT') continue;
          const ne = `HTML ${e.tagName === 'INPUT' ? 'giriş' : e.tagName === 'BUTTON' ? `düğme "${kisa(e.textContent.trim())}"` : `"${kisa(e.textContent.trim())}"`}`;
          let K = { l: er.left, r: er.right, b: er.bottom + (e.tagName === 'BUTTON' ? 7 : 0) }; // düğme: 5 px dudak + 2 px hat
          if (yazi) {
            const S = htmlSatirlar(e);
            K = { l: Math.min(...S.map((x) => x.l)), r: Math.max(...S.map((x) => x.r)), b: Math.max(...S.map((x) => x.b)) };
            const gen = Math.max(...S.map((x) => x.r - x.l));
            if (gen > E.satir * icW + 0.5) out.icBosluk.push({ ne, kap: `${Math.round(r.width)}×${Math.round(r.height)} HTML`, neden: 'satır geniş', oran: Math.round((gen / icW) * 100), esik: Math.round(E.satir * 100) });
            if (S.length > 1 && S[S.length - 1].k.length === 1) out.dul.push({ ne, son: S[S.length - 1].k[0] });
          }
          const yan = Math.min(K.l - ic.l, ic.r - K.r);
          if (yan < enAzYan) (enAzYan = yan), (enAzYanNe = ne);
          if (yan < esik - 0.5) out.icBosluk.push({ ne, kap: `${Math.round(r.width)}×${Math.round(r.height)} HTML`, yan: r1(yan), dikey: null, esik: `${esik}` });
          if (ic.b - K.b < alt) (alt = ic.b - K.b), (altNe = ne);
        }
        out.kaplar.push({ kap: `${Math.round(r.width)}×${Math.round(r.height)} HTML`, yan: r1(enAzYan), yanNe: enAzYanNe, dikey: r1(alt), dikeyNe: altNe + ' (alt)' });
        if (alt < esik - 0.5) out.icBosluk.push({ ne: altNe + ' (alt kenar)', kap: `${Math.round(r.width)}×${Math.round(r.height)} HTML`, yan: null, dikey: r1(alt), esik: `${esik}` });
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
