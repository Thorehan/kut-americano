// Küt: Kural Okey — sahne tanı kipi (N39). Yalnız adres ?tani=1 ile açılınca yüklenir; sayfaya sabit bir panel koyar:
// tarayıcı, PointerEvent, "hareketi azalt", sahne.js yüklendi mi, sahne hazır mı ve son dokunma / işaretçi olayları.
// Kullanıcı telefonda açıp ekran görüntüsü yollasın diye. Hiçbir yere veri göndermez.
(function () {
  var kut = document.createElement('pre');
  kut.setAttribute('aria-hidden', 'true');
  kut.style.cssText = 'position:fixed;left:6px;right:6px;top:6px;z-index:99999;max-height:38vh;overflow:auto;margin:0;padding:8px 10px;' +
    'background:rgba(8,24,26,.94);color:#fff4dc;border:2px solid #ffc845;border-radius:10px;font:600 12px/1.35 ui-monospace,Menlo,monospace;white-space:pre-wrap;pointer-events:none';
  var olaylar = [];
  var hatalar = [];
  function ad(el) {
    if (!el || !el.tagName) return String(el);
    var c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
    return el.tagName.toLowerCase() + (c ? '.' + c : '');
  }
  function yaz() {
    var s = document.querySelector('.sahne[data-surukle]');
    var r = s ? [].slice.call(s.querySelectorAll('.adim-r')).findIndex(function (x) { return x.checked; }) + 1 : 0;
    var satir = [
      'TANI  ' + new Date().toLocaleTimeString(),
      'tarayıcı: ' + navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 120),
      'PointerEvent: ' + !!window.PointerEvent + '   dokunma noktası: ' + (navigator.maxTouchPoints || 0),
      'hareketi azalt: ' + matchMedia('(prefers-reduced-motion: reduce)').matches + '   pointer coarse: ' + matchMedia('(pointer: coarse)').matches,
      'html: "' + document.documentElement.className + '"   sahne.js: ' + (window.__sahneJs ? 'yüklendi' : 'YOK'),
      'sahne: ' + (s ? (s.classList.contains('js-hazir') ? 'js-hazir' : 'HAZIR DEĞİL') + '   adım ' + r : 'yok'),
      'hata: ' + (hatalar.length ? hatalar.join(' | ') : 'yok'),
      '— son olaylar —'
    ].concat(olaylar.slice(-14));
    kut.textContent = satir.join('\n');
  }
  function kaydet(e) {
    var t = e.type;
    var son = olaylar[olaylar.length - 1] || '';
    if ((t === 'pointermove' || t === 'touchmove') && son.indexOf(t) === 0) { olaylar[olaylar.length - 1] = son.replace(/ ×(\d+)$/, '') + ' ×' + ((+(son.match(/ ×(\d+)$/) || [0, 1])[1]) + 1); return yaz(); }
    var x = e.touches && e.touches[0] ? e.touches[0] : e;
    var ust = typeof x.clientX === 'number' ? document.elementFromPoint(x.clientX, x.clientY) : null;
    var ek = t === 'pointerdown' || t === 'touchstart' ? '  touch-action=' + getComputedStyle(e.target).touchAction + '  üstteki=' + ad(ust) : '';
    if (t === 'touchstart') ek += '  iptal edildi=' + e.defaultPrevented;
    olaylar.push(t + (e.pointerType ? '(' + e.pointerType + ')' : '') + ' ' + ad(e.target) + ek);
    yaz();
  }
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'contextmenu', 'selectstart', 'click']
    .forEach(function (t) { addEventListener(t, kaydet, { capture: true, passive: true }); });
  addEventListener('touchstart', function (e) { setTimeout(function () { var s = olaylar[olaylar.length - 1]; if (s && s.indexOf('touchstart') === 0) { olaylar[olaylar.length - 1] = s.replace(/iptal edildi=\w+/, 'iptal edildi=' + e.defaultPrevented); yaz(); } }, 0); }, { passive: true });
  addEventListener('error', function (e) { hatalar.push((e.message || 'yükleme hatası') + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : e.target && e.target.src ? ' ' + e.target.src.split('/').pop() : '')); yaz(); }, true);
  document.addEventListener('change', yaz, true);
  function kur() { document.body.appendChild(kut); yaz(); setInterval(yaz, 1000); }
  if (document.body) kur(); else addEventListener('DOMContentLoaded', kur);
})();
