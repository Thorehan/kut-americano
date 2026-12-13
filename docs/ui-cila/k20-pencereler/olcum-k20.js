// K20 kod denetimi: yedi HTML penceresini (promptText) çağrı yerlerindeki seçeneklerle açar; kesilme, bindirme,
// ekrana sığma ve ortalama (mürekkep ortası ↔ yüz ortası) ölçer. Pencere açık kalır (görüntü için); k20b.close() kapatır.
(() => {
  const K = (window.k20b = {});
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const NAME = 'Oyuncu 3';
  const W = {
    ad: { title: 'Oyuncu adın', value: NAME, maxLength: 16, okLabel: '2 video izle · Kaydet', note: 'İsim değiştirmek 2 kısa video ister (en fazla 3).', foot: 'Ad 7 günde bir değişir · bıraktığın ad 30 gün kimseye verilmez', check: async () => ({ ok: true, text: 'Uygun ✓' }) },
    adOneri: { title: 'Oyuncu adın', value: 'Kerem', maxLength: 16, okLabel: '2 video izle · Kaydet', note: 'İsim değiştirmek 2 kısa video ister (en fazla 3).', foot: 'Ad 7 günde bir değişir · bıraktığın ad 30 gün kimseye verilmez', check: async () => ({ ok: false, text: 'Bu ad alınmış', suggestions: ['Kerem 07', 'Kerem TR', 'Kerem 34'] }) },
    hediye: { title: 'HEDİYE KODU', note: 'Sana verilen kodu yaz (büyük/küçük harf fark etmez).', placeholder: 'KUT-XXXX-XXXX', maxLength: 32, upper: true, okLabel: 'Kullan' },
    sil: { title: 'SON ONAY', note: `Emin misin? Silmek için oyuncu adını aynen yaz: ${NAME}`, placeholder: NAME, maxLength: 16, okLabel: 'Hesabı Sil', danger: true },
    oda: { title: 'Oda kodu', placeholder: 'ABCD', maxLength: 4, upper: true, okLabel: 'Katıl' },
    arkadas: { title: 'ARKADAŞININ OYUN ADI', value: '', placeholder: 'ör. Kerem 07', maxLength: 16, okLabel: 'İstek Gönder' },
    sifre: { title: 'TEST ARAÇLARI', note: 'Test oyuncusu şifresi', placeholder: 'Şifre', maxLength: 32, okLabel: 'Aç', password: true },
    testOda: { title: 'ODA KODU', note: 'Listede olmasa da izlenir.', placeholder: 'ABCD', maxLength: 4, upper: true, okLabel: 'İzle' },
  };
  K.names = Object.keys(W);
  const wrapEl = () => [...document.querySelectorAll('body > div')].reverse().find((d) => d.style.zIndex === '50');
  K.close = () => { const w = wrapEl(); [...(w?.querySelectorAll('button') ?? [])].find((b) => b.textContent === 'İptal')?.click(); };
  const MARKS = { Ç: 'C', Ş: 'S', Ğ: 'G', İ: 'I', Ü: 'U', Ö: 'O', ç: 'c', ş: 's', ğ: 'g', ü: 'u', ö: 'o' };
  const ctx = document.createElement('canvas').getContext('2d');
  const r1 = (v) => Math.round(v * 10) / 10;
  /** Bağımsız ölçüm: taban çizgisi DOM'dan (sıfır boyutlu işaret), mürekkep yazı tipinden; yatayda da. */
  function inkCheck(span, face, faceH) {
    const cs = getComputedStyle(span);
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const raw = span.textContent, plain = raw.replace(/[ÇŞĞİÜÖçşğüö]/g, (c) => MARKS[c]);
    const mark = document.createElement('span'); mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    span.append(mark); const base = mark.getBoundingClientRect().top; mark.remove();
    const sr = span.getBoundingClientRect(), fr = face.getBoundingClientRect();
    const fc = { x: fr.left + fr.width / 2, y: fr.top + (faceH ?? fr.height) / 2 };
    const a = ctx.measureText(raw), b = ctx.measureText(plain);
    const textW = a.width, left = sr.left + (sr.width - textW) / 2; // inline-block: içerik genişliği = yazı
    return {
      yazi: raw,
      dx: r1((left - a.actualBoundingBoxLeft + left + a.actualBoundingBoxRight) / 2 - fc.x),
      dy: r1(base + (a.actualBoundingBoxDescent - a.actualBoundingBoxAscent) / 2 - fc.y),
      dyTaban: r1(base + (b.actualBoundingBoxDescent - b.actualBoundingBoxAscent) / 2 - fc.y),
      kesik: span.scrollWidth > span.clientWidth + 1,
    };
  }
  K.measure = () => {
    const wrap = wrapEl(); if (!wrap) return null;
    const box = wrap.querySelector('form'), h = box.children[0];
    const r = (e) => e.getBoundingClientRect();
    const out = { kutu: [Math.round(r(box).left), Math.round(r(box).top), Math.round(r(box).width), Math.round(r(box).height)], ekran: [innerWidth, innerHeight] };
    const hr = r(h), br = r(box);
    out.ekranda = hr.top >= 0 && br.bottom <= innerHeight && br.left >= 0 && br.right <= innerWidth;
    out.seritPanelde = hr.left >= br.left && hr.right <= br.right;
    out.baslik = inkCheck(h.firstElementChild, h, 38);
    out.dugmeler = [...box.querySelectorAll('button')].map((b) => ({ ...inkCheck(b.firstElementChild, b), renk: getComputedStyle(b).backgroundImage.match(/#[0-9a-f]{6}|rgb\([^)]+\)/gi)?.slice(-1)[0], font: getComputedStyle(b).fontSize }));
    out.kesilen = [...box.querySelectorAll('div,button,span')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.tagName !== 'INPUT').map((e) => (e.textContent || '').slice(0, 24));
    const kids = [...box.children].map((e) => ({ t: e.tagName + ':' + (e.textContent || '').slice(0, 12), b: r(e) }));
    out.bindirme = [];
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const A = kids[i].b, B = kids[j].b;
      if (A.height && B.height && A.bottom > B.top + 0.5 && B.bottom > A.top + 0.5 && A.right > B.left && B.right > A.left) out.bindirme.push(kids[i].t + ' × ' + kids[j].t);
    }
    // en dar boşluk: ardışık kardeşler arasında (dikey)
    const vis = kids.filter((k) => k.b.height && k.t !== kids[0].t).sort((x, y) => x.b.top - y.b.top);
    out.enDarBosluk = Math.round(Math.min(...vis.slice(1).map((k, i) => k.b.top - vis[i].b.bottom), hr.bottom < (vis[0]?.b.top ?? 1e9) ? vis[0].b.top - hr.bottom : 99));
    return out;
  };
  K.open = async (name) => {
    K.close(); await sleep(100);
    const P = await import(location.origin + '/src/ui/htmlPrompt.ts');
    void P.promptText(W[name]);
    await sleep(name.startsWith('ad') ? 900 : 250);
    document.activeElement?.blur?.(); // imleç görüntüde yanıp sönmesin
    await (document.fonts?.ready ?? Promise.resolve());
    await sleep(100);
    return K.measure();
  };
})();
