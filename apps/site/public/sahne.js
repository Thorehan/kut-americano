// Küt: Kural Okey — sahnelerde taşı basılı tutup sürükleyerek oynatma (§78 ek, N32). Bağımlılık yok.
// Adımlar yine radyo düğmelerindedir: betik yalnız doğru yere bırakılan taşla bir sonraki adımı seçer.
// Betik yüklenmezse ya da "hareketi azalt" açıksa sahne düğmelerle ve ok tuşlarıyla aynen oynanır.
// N36: adımda `sec` varsa per önce seçilir (taşlar tek tek kalkar), sonra yere sürüklenir.
// Taşa dokunmak adımı bitirmez: yalnız doğru yere sürüklenen taş bitirir. Öğretici el, taşın nereden nereye
// gideceğini gösterir (kullanıcı dokununca durur, bir süre bir şey yapılmazsa yeniden oynar).
(() => {
  if (!window.PointerEvent) return;
  const azalt = matchMedia('(prefers-reduced-motion: reduce)');
  const kare = (f) => requestAnimationFrame(() => requestAnimationFrame(f));
  // dokunmatik: parmak gelince sürüklemeli adımların düğmesi gizlenir; fare ya da klavye (Tab) gelince geri görünür
  const kok = document.documentElement;
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') kok.classList.add('dokun'); else if (e.pointerType === 'mouse') kok.classList.remove('dokun'); }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) kok.classList.remove('dokun'); }, true);

  for (const sahne of document.querySelectorAll('.sahne[data-surukle]')) {
    const adimlar = JSON.parse(sahne.dataset.surukle);
    const radyo = [...sahne.querySelectorAll('.adim-r')];
    const masa = sahne.querySelector('.masa');
    const simdi = () => radyo.findIndex((r) => r.checked);
    const acik = () => !azalt.matches;
    let tut = null;
    let secili = new Set();
    const ipucu = () => sahne.querySelector(`.y${simdi() + 1} .el-ipucu`);
    const yaz = (metin, uyari) => {
      const p = ipucu();
      if (!p) return;
      p.dataset.ilk ??= p.textContent;
      p.textContent = metin ?? p.dataset.ilk;
      p.classList.toggle('uyari', !!uyari);
    };
    const secimTaslari = (a) => [...masa.querySelectorAll(a.kaynak)];
    const hazir = (a) => secili.size === secimTaslari(a).length;
    const secimiGoster = (a) => {
      const hepsi = secimTaslari(a);
      hepsi.forEach((e) => {
        e.classList.toggle('secili', secili.has(e));
        e.classList.toggle('tutulabilir', !secili.has(e) || hazir(a));
      });
      hedefi(a).classList.toggle('bekliyor', hazir(a));
      const n = secili.size;
      yaz(n === 0 ? null : hazir(a) ? a.sec.hazir : a.sec.sayac.replace('{n}', n).replace('{k}', hepsi.length - n));
    };

    // öğretici el: parmak ucu taşın üstüne gelir, basar, hedefe sürükler, bırakır (seçimde: taşlara tek tek dokunur)
    const el = document.createElement('div');
    el.className = 'el-isaret';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<svg viewBox="0 0 40 48"><g fill="#0f3438" stroke="#0f3438" stroke-width="3" stroke-linejoin="round"><rect x="13" y="1" width="10" height="27" rx="5"/><rect x="21" y="16" width="8" height="14" rx="4"/><rect x="28" y="19" width="7" height="13" rx="3.5"/><rect x="3" y="24" width="12" height="9" rx="4.5" transform="rotate(28 9 28)"/><rect x="9" y="22" width="27" height="24" rx="10"/></g><g fill="#fff4dc"><rect x="13" y="1" width="10" height="27" rx="5"/><rect x="21" y="16" width="8" height="14" rx="4"/><rect x="28" y="19" width="7" height="13" rx="3.5"/><rect x="3" y="24" width="12" height="9" rx="4.5" transform="rotate(28 9 28)"/><rect x="9" y="22" width="27" height="24" rx="10"/></g><path d="M23 21v6M29 23v6" stroke="#0f3438" stroke-width="1.4" stroke-linecap="round" fill="none" opacity=".45"/></svg>';
    masa.append(el);
    let oyun = null;
    let saat = 0;
    let golgeler = [];
    const durdur = () => {
      clearTimeout(saat);
      oyun?.cancel();
      oyun = null;
      golgeler.forEach((g) => g.remove());
      golgeler = [];
    };
    // elin altında taşın yarı saydam gölgesi de kayar: "taşı sürükle" görünür olsun (destede üstteki taş)
    // gölgeler hedef noktada bitişik bir sıra olur (aradaki boşluk taşınmaz)
    const golge = (kaynak, [hx, hy], timing) => {
      const m = masa.getBoundingClientRect();
      const tl = kaynak.map((k) => (k.matches('img') ? k : k.querySelector('img:last-of-type'))).filter(Boolean);
      tl.forEach((t, i) => {
        const b = t.getBoundingClientRect();
        const dx = hx + (i - (tl.length - 1) / 2) * b.width * 1.06 - (b.left - m.left + b.width / 2);
        const dy = hy - (b.top - m.top + b.height / 2);
        const g = document.createElement('img');
        g.className = 'el-golge';
        g.alt = '';
        g.src = t.currentSrc || t.src;
        g.style.cssText = `left:${b.left - m.left}px;top:${b.top - m.top}px;width:${b.width}px;height:${b.height}px`;
        masa.append(g);
        golgeler.push(g);
        g.animate([
          { opacity: 0, translate: '0 0', offset: 0 },
          { opacity: 0, translate: '0 0', offset: 0.2 },
          { opacity: 0.7, translate: '0 0', offset: 0.24, easing: 'cubic-bezier(.45,0,.25,1)' },
          { opacity: 0.7, translate: `${dx}px ${dy}px`, offset: 0.62 },
          { opacity: 0, translate: `${dx}px ${dy}px`, offset: 0.76 },
          { opacity: 0, translate: `${dx}px ${dy}px`, offset: 1 },
        ], timing);
      });
    };
    const merkez = (x) => {
      const m = masa.getBoundingClientRect();
      const b = (Array.isArray(x) ? x : [x]).map((e) => e.getBoundingClientRect());
      const l = Math.min(...b.map((v) => v.left)), r = Math.max(...b.map((v) => v.right));
      const t = Math.min(...b.map((v) => v.top)), u = Math.max(...b.map((v) => v.bottom));
      return [(l + r) / 2 - m.left, (t + u) / 2 - m.top];
    };
    const goster = () => {
      durdur();
      const a = adimlar[simdi()];
      if (!a || !acik() || tut) return;
      const g = el.getBoundingClientRect().width / 40;
      const at = ([x, y], s = 1) => `translate(${x - 18 * g}px, ${y - 2 * g}px) scale(${s})`;
      let kf;
      if (a.sec && !hazir(a)) {
        const kalan = secimTaslari(a).filter((e) => !secili.has(e));
        const n = kalan.length;
        kf = [{ opacity: 0, transform: at(merkez(kalan[0]), 1.15), offset: 0 }];
        kalan.forEach((t, i) => {
          const p = merkez(t);
          const o = (i + 0.35) / (n + 0.6);
          const d = 0.7 / (n + 0.6);
          kf.push({ opacity: 1, transform: at(p), offset: o }, { opacity: 1, transform: at(p, 0.86), offset: o + d * 0.3 }, { opacity: 1, transform: at(p), offset: o + d * 0.6 });
        });
        kf.push({ opacity: 0, transform: at(merkez(kalan[n - 1])), offset: 1 });
      } else {
        const kaynak = a.sec ? [...secili] : [...masa.querySelectorAll(a.kaynak)].filter((e) => getComputedStyle(e).opacity !== '0');
        if (!kaynak.length) return;
        // el ortadaki taştan tutar; hedef: adımın yuvası (taşın varacağı yer) ya da hedefin ortası
        const p = merkez(kaynak[Math.floor((kaynak.length - 1) / 2)]);
        const mb = masa.getBoundingClientRect();
        const h = a.yuva ? [((a.yuva[0] + 4.5) / 100) * mb.width, (a.yuva[1] / 100) * mb.height + (6.23 / 100) * mb.width] : merkez(hedefi(a));
        kf = [
          { opacity: 0, transform: at(p, 1.15), offset: 0 },
          { opacity: 1, transform: at(p), offset: 0.14 },
          { opacity: 1, transform: at(p, 0.86), offset: 0.24 },
          { opacity: 1, transform: at(h, 0.86), offset: 0.62, easing: 'ease-out' },
          { opacity: 1, transform: at(h), offset: 0.72 },
          { opacity: 0, transform: at(h), offset: 0.86 },
          { opacity: 0, transform: at(h), offset: 1 },
        ];
        kf[2].easing = 'cubic-bezier(.45,0,.25,1)';
        golge(kaynak, h, { duration: 2600, iterations: 3, fill: 'both' });
      }
      oyun = el.animate(kf, { duration: a.sec && !hazir(a) ? 900 * secimTaslari(a).filter((e) => !secili.has(e)).length + 900 : 2600, iterations: 3, fill: 'both' });
      oyun.onfinish = () => rehber(5000);
    };
    const rehber = (ms) => {
      durdur();
      saat = setTimeout(goster, ms);
    };
    const yanlisDokunus = (a) => {
      const metin = a.sec ? a.sec.dokun : a.dokun;
      if (metin) yaz(metin, true);
      rehber(250);
    };
    // telefonda kaydırırken adres çubuğu yüksekliği değiştirir: el yalnız genişlik değişince yeniden ölçülür
    let gen = innerWidth;
    addEventListener('resize', () => {
      if (innerWidth === gen) return;
      gen = innerWidth;
      if (oyun) rehber(400);
    });

    const isaretle = () => {
      sahne.classList.toggle('js-hazir', acik());
      masa.querySelectorAll('.tutulabilir,.secilebilir,.secili').forEach((e) => e.classList.remove('tutulabilir', 'secilebilir', 'secili'));
      masa.querySelectorAll('.bekliyor').forEach((e) => e.classList.remove('bekliyor'));
      sahne.querySelectorAll('.el-ipucu[data-ilk]').forEach((p) => { p.textContent = p.dataset.ilk; p.classList.remove('uyari'); });
      secili = new Set();
      const a = adimlar[simdi()];
      masa.classList.toggle('secimde', !!(a && a.sec && acik()));
      if (a && acik()) masa.querySelectorAll(a.kaynak).forEach((e) => e.classList.add('tutulabilir', ...(a.sec ? ['secilebilir'] : [])));
      rehber(900);
    };
    const git = (i) => {
      const r = radyo[i];
      if (!r) return;
      r.checked = true;
      r.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const hedefi = (a) => masa.querySelector(a.hedef);
    // dokunma alanı: taş 44 px'ten küçükse görünmez bir payla 44 px'e büyür; paylar çakışırsa merkezi en yakın taş seçilir
    const yakin = (e, sec) => {
      let en = null;
      let ed = Infinity;
      for (const el of masa.querySelectorAll(sec)) {
        if (getComputedStyle(el).opacity === '0') continue;
        const b = el.getBoundingClientRect();
        const px = Math.max(0, (44 - b.width) / 2);
        const py = Math.max(0, (44 - b.height) / 2);
        if (e.clientX < b.left - px || e.clientX > b.right + px || e.clientY < b.top - py || e.clientY > b.bottom + py) continue;
        const d = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2);
        if (d < ed) {
          ed = d;
          en = el;
        }
      }
      return en;
    };
    const isabet = (a, e) => {
      const b = hedefi(a).getBoundingClientRect();
      const p = Math.max(24, b.width * 0.25);
      return e.clientX > b.left - p && e.clientX < b.right + p && e.clientY > b.top - p && e.clientY < b.bottom + p;
    };
    // bırakılan yerden yeni yuvasına kayar (FLIP): önceki konum ölçülür, adım değişir, aradaki fark geri sarılır
    const yerles = (els, sonra) => {
      const once = els.map((e) => e.getBoundingClientRect());
      els.forEach((e) => {
        e.classList.add('yerlesiyor');
        e.classList.remove('tutuluyor');
        e.style.translate = '';
      });
      sonra();
      els.forEach((e, i) => {
        const b = e.getBoundingClientRect();
        e.style.translate = `${once[i].left - b.left}px ${once[i].top - b.top}px`;
      });
      kare(() => els.forEach((e) => {
        e.classList.remove('yerlesiyor');
        e.style.translate = '';
      }));
    };

    radyo.forEach((r) => r.addEventListener('change', isaretle));
    azalt.addEventListener?.('change', isaretle);
    masa.addEventListener('dragstart', (e) => e.preventDefault());
    masa.addEventListener('pointerdown', (e) => {
      if (tut || !acik() || e.button > 0) return;
      durdur();
      const a = adimlar[simdi()];
      if (a && a.sec) return secimBas(a, e);
      // görünmez taş (ör. destedeki sıradaki taş) üstte olabilir: konuma göre bakılır, görünmezler atlanır
      if (!a || !yakin(e, a.kaynak)) return;
      e.preventDefault();
      const els = [...masa.querySelectorAll(a.tasi)];
      tut = { a, els, x: e.clientX, y: e.clientY, id: e.pointerId, oynadi: false };
      try { masa.setPointerCapture(e.pointerId); } catch {}
      els.forEach((el) => el.classList.add('tutuluyor'));
      hedefi(a).classList.add('bekliyor');
    });
    const altta = (e, sec) => document.elementsFromPoint(e.clientX, e.clientY).map((el) => masa.contains(el) && el.closest(sec)).find(Boolean);
    const secimBas = (a, e) => {
      const isabetli = yakin(e, a.sec.yanlis ? `${a.kaynak},${a.sec.yanlis}` : a.kaynak);
      const yanlis = a.sec.yanlis && isabetli?.matches(a.sec.yanlis) ? isabetli : null;
      if (yanlis) {
        e.preventDefault();
        yanlis.classList.remove('salla');
        void yanlis.offsetWidth;
        yanlis.classList.add('salla');
        yanlis.addEventListener('animationend', () => yanlis.classList.remove('salla'), { once: true });
        yaz(a.sec.uyari, true);
        return rehber(2200);
      }
      if (hazir(a) && altta(e, a.hedef)) {
        e.preventDefault();
        return yanlisDokunus(a);
      }
      const tas = isabetli?.matches(a.kaynak) ? isabetli : null;
      if (!tas) return;
      e.preventDefault();
      const els = hazir(a) ? [...secili] : [tas];
      tut = { a, els, tas, x: e.clientX, y: e.clientY, id: e.pointerId, oynadi: false, sec: true };
      try { masa.setPointerCapture(e.pointerId); } catch {}
    };
    masa.addEventListener('pointermove', (e) => {
      if (!tut || e.pointerId !== tut.id) return;
      const dx = e.clientX - tut.x;
      const dy = e.clientY - tut.y;
      if (Math.abs(dx) + Math.abs(dy) > 8 && !tut.oynadi) {
        tut.oynadi = true;
        tut.els.forEach((el) => el.classList.add('tutuluyor'));
      }
      if (tut.sec && !tut.oynadi) return;
      tut.els.forEach((el) => (el.style.translate = `${dx}px ${dy}px`));
      hedefi(tut.a).classList.toggle('ustunde', isabet(tut.a, e));
    });
    const birak = (e) => {
      if (!tut || e.pointerId !== tut.id) return;
      const t = tut;
      tut = null;
      if (t.sec) return secimBirak(t, e);
      hedefi(t.a).classList.remove('ustunde', 'bekliyor');
      // yalnız sürüklenip hedefe yakın bırakılan taş sayılır; dokunup bırakmak yol gösterir
      if (e.type === 'pointerup' && t.oynadi && isabet(t.a, e)) {
        if (t.a.titre) navigator.vibrate?.(35);
        yerles(t.els, () => git(simdi() + 1));
      } else {
        t.els.forEach((el) => {
          el.classList.remove('tutuluyor');
          el.style.translate = '';
        });
        if (e.type === 'pointerup' && !t.oynadi) yanlisDokunus(t.a);
        else rehber(1600);
      }
    };
    const secimBirak = (t, e) => {
      const { a } = t;
      if (!t.oynadi) {
        // dokunmak seçer ya da seçimi kaldırır
        if (e.type === 'pointerup') secili.has(t.tas) ? secili.delete(t.tas) : secili.add(t.tas);
        secimiGoster(a);
        return rehber(hazir(a) ? 500 : 2200);
      }
      if (e.type === 'pointerup' && hazir(a) && isabet(a, e)) return yerles(t.els, () => git(simdi() + 1));
      t.els.forEach((el) => {
        el.classList.remove('tutuluyor');
        el.style.translate = '';
      });
      if (!hazir(a)) yaz(a.sec.ipucuSec ?? null);
      rehber(1600);
    };
    masa.addEventListener('pointerup', birak);
    masa.addEventListener('pointercancel', birak);
    isaretle();
  }
})();
