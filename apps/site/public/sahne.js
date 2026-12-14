// Küt: Kural Okey — sahnelerde taşı basılı tutup sürükleyerek oynatma (§78 ek, N32). Bağımlılık yok.
// Adımlar yine radyo düğmelerindedir: betik yalnız doğru yere bırakılan taşla bir sonraki adımı seçer.
// Betik yüklenmezse ya da "hareketi azalt" açıksa sahne düğmelerle ve ok tuşlarıyla aynen oynanır.
// N36: adımda `sec` varsa per önce seçilir (taşlar tek tek kalkar), sonra yere sürüklenir ya da yere dokunulur.
(() => {
  if (!window.PointerEvent) return;
  const azalt = matchMedia('(prefers-reduced-motion: reduce)');
  const kare = (f) => requestAnimationFrame(() => requestAnimationFrame(f));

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

    const isaretle = () => {
      sahne.classList.toggle('js-hazir', acik());
      masa.querySelectorAll('.tutulabilir,.secilebilir,.secili').forEach((e) => e.classList.remove('tutulabilir', 'secilebilir', 'secili'));
      masa.querySelectorAll('.bekliyor').forEach((e) => e.classList.remove('bekliyor'));
      sahne.querySelectorAll('.el-ipucu[data-ilk]').forEach((p) => { p.textContent = p.dataset.ilk; p.classList.remove('uyari'); });
      secili = new Set();
      const a = adimlar[simdi()];
      masa.classList.toggle('secimde', !!(a && a.sec && acik()));
      if (a && acik()) masa.querySelectorAll(a.kaynak).forEach((e) => e.classList.add('tutulabilir', ...(a.sec ? ['secilebilir'] : [])));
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
        return yaz(a.sec.uyari, true);
      }
      if (hazir(a) && altta(e, a.hedef)) {
        e.preventDefault();
        return yerles([...secili], () => git(simdi() + 1));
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
      // dokunup bırakmak da sayılır (düğme gibi); sürüklenen taş hedefe yakın bırakılmalı
      if (e.type === 'pointerup' && (!t.oynadi || isabet(t.a, e))) {
        if (t.a.titre) navigator.vibrate?.(35);
        yerles(t.els, () => git(simdi() + 1));
      } else {
        t.els.forEach((el) => {
          el.classList.remove('tutuluyor');
          el.style.translate = '';
        });
      }
    };
    const secimBirak = (t, e) => {
      const { a } = t;
      if (!t.oynadi) {
        // dokunmak seçer ya da seçimi kaldırır
        if (e.type === 'pointerup') secili.has(t.tas) ? secili.delete(t.tas) : secili.add(t.tas);
        return secimiGoster(a);
      }
      if (e.type === 'pointerup' && hazir(a) && isabet(a, e)) return yerles(t.els, () => git(simdi() + 1));
      t.els.forEach((el) => {
        el.classList.remove('tutuluyor');
        el.style.translate = '';
      });
      if (!hazir(a)) yaz(a.sec.ipucuSec ?? null);
    };
    masa.addEventListener('pointerup', birak);
    masa.addEventListener('pointercancel', birak);
    isaretle();
  }
})();
