// Küt: Kural Okey — sahnelerde taşı basılı tutup sürükleyerek oynatma (§78 ek, N32). Bağımlılık yok.
// Adımlar yine radyo düğmelerindedir: betik yalnız doğru yere bırakılan taşla bir sonraki adımı seçer.
// Betik yüklenmezse ya da "hareketi azalt" açıksa sahne düğmelerle ve ok tuşlarıyla aynen oynanır.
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

    const isaretle = () => {
      sahne.classList.toggle('js-hazir', acik());
      masa.querySelectorAll('.tutulabilir').forEach((e) => e.classList.remove('tutulabilir'));
      const a = adimlar[simdi()];
      if (a && acik()) masa.querySelectorAll(a.kaynak).forEach((e) => e.classList.add('tutulabilir'));
    };
    const git = (i) => {
      const r = radyo[i];
      if (!r) return;
      r.checked = true;
      r.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const hedefi = (a) => masa.querySelector(a.hedef);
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
      // görünmez taş (ör. destedeki sıradaki taş) üstte olabilir: imlecin altındaki bütün öğelere bakılır
      if (!a || !document.elementsFromPoint(e.clientX, e.clientY).some((el) => masa.contains(el) && el.closest(a.kaynak))) return;
      e.preventDefault();
      const els = [...masa.querySelectorAll(a.tasi)];
      tut = { a, els, x: e.clientX, y: e.clientY, id: e.pointerId, oynadi: false };
      try { masa.setPointerCapture(e.pointerId); } catch {}
      els.forEach((el) => el.classList.add('tutuluyor'));
      hedefi(a).classList.add('bekliyor');
    });
    masa.addEventListener('pointermove', (e) => {
      if (!tut || e.pointerId !== tut.id) return;
      const dx = e.clientX - tut.x;
      const dy = e.clientY - tut.y;
      if (Math.abs(dx) + Math.abs(dy) > 8) tut.oynadi = true;
      tut.els.forEach((el) => (el.style.translate = `${dx}px ${dy}px`));
      hedefi(tut.a).classList.toggle('ustunde', isabet(tut.a, e));
    });
    const birak = (e) => {
      if (!tut || e.pointerId !== tut.id) return;
      const t = tut;
      tut = null;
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
    masa.addEventListener('pointerup', birak);
    masa.addEventListener('pointercancel', birak);
    isaretle();
  }
})();
