import type Phaser from 'phaser';

/**
 * N14: oyun kutusu (#app) her zaman GÖRÜNEN alana oturur.
 * - iOS Safari / ana ekran: adres ve sekme çubuğu açıkken görünen alan pencereden küçüktür; yalnız CSS
 *   ile (fixed + safe-area) üst kısım çubuğun altında kalabiliyordu. visualViewport ölçüsü CSS
 *   değişkenlerine yazılır (--vv-top, --vv-h), #app bunlara göre konur.
 * - Döndürmeden hemen sonra iOS eski ölçüyü bildirir: ölçüm kısa aralıklarla birkaç kez tekrarlanır ve
 *   Phaser ölçeği yenilenir.
 * - Klavye açıkken (HTML yazı alanı) ölçü değişmez: oyun arkada küçülüp zıplamasın.
 */
export function installViewportFit(getGame: () => Phaser.Game | null) {
  const root = document.documentElement;
  const vv = window.visualViewport;
  const typing = () => {
    const a = document.activeElement;
    return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
  };
  let lastH = -1;
  let lastTop = -1;
  const apply = () => {
    if (typing()) return;
    const h = Math.round(vv ? vv.height : window.innerHeight);
    const top = Math.round(vv ? Math.max(0, vv.offsetTop) : 0);
    if (h <= 0) return;
    if (h !== lastH || top !== lastTop) {
      lastH = h;
      lastTop = top;
      root.style.setProperty('--vv-h', `${h}px`);
      root.style.setProperty('--vv-top', `${top}px`);
    }
    // Phaser ilk yenilemede eski ölçüyle hesaplayabiliyor: bir kare sonra bir kez daha
    getGame()?.scale.refresh();
    requestAnimationFrame(() => getGame()?.scale.refresh());
  };
  const timers: number[] = [];
  const burst = () => {
    timers.splice(0).forEach((t) => clearTimeout(t));
    apply();
    for (const ms of [120, 350, 800]) timers.push(window.setTimeout(apply, ms));
  };
  window.addEventListener('resize', burst);
  window.addEventListener('orientationchange', burst);
  window.addEventListener('pageshow', burst);
  vv?.addEventListener('resize', burst);
  vv?.addEventListener('scroll', apply);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') burst();
  });
  document.addEventListener('focusout', () => window.setTimeout(burst, 50));
  apply();
}
