/**
 * Yükleme ekranı (İstişare §36 C): `index.html` içindeki #boot katmanı betik inmeden görünür.
 * Çubuk gerçek adımlarla dolar (betik → yazı tipleri → dokular → menü); oyun ilk kez çizilince
 * yumuşakça solar. 10 sn takılma uyarısı `index.html`deki küçük satır içi betikte (betik hiç
 * inmese de çalışsın diye).
 */

/** Yükleme ekranı en az bu kadar görünür (çok hızlı açılışta yanıp sönmesin). */
const MIN_VISIBLE_MS = 300;
/** Solma süresi (index.html'deki CSS geçişiyle aynı). */
const FADE_MS = 350;

let finished = false;

function el(): HTMLElement | null {
  return document.getElementById('boot');
}

/** İlerleme: 0–1 arası; geri gitmez. */
export function bootStep(p: number) {
  const fill = el()?.querySelector<HTMLElement>('.boot-fill');
  if (!fill) return;
  const cur = Number.parseFloat(fill.style.width) || 0;
  const next = Math.max(cur, Math.round(Math.min(1, p) * 100));
  fill.style.width = `${next}%`;
}

/** Oyun hazır: çubuk dolar, en az 300 ms görünmüşse solar ve kaldırılır. */
export function bootDone() {
  const b = el();
  if (!b || finished) return;
  finished = true;
  bootStep(1);
  const w = window as unknown as { __kutBootFail?: number };
  if (w.__kutBootFail) clearTimeout(w.__kutBootFail);
  b.classList.remove('fail');
  // performance.now() sayfa açılışından beri geçen süre: katman ilk boyamadan beri ekranda
  const wait = Math.max(0, MIN_VISIBLE_MS - performance.now());
  setTimeout(() => {
    b.classList.add('done');
    setTimeout(() => b.remove(), FADE_MS + 50);
  }, wait);
}
