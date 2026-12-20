/**
 * "Bağlı mı" bilgisinin tek kaynağı (K36 internetsiz kip). Ekranlar yalnız `isOffline` ve `onOfflineChange` kullanır.
 *
 * - Kanıt, zaten yapılan isteklerden gelir: hesap isteği yanıt aldı / hiçbir adrese ulaşamadı, oyun ve arkadaş
 *   bağlantısı açıldı. Cihazın kendi bilgisi (`navigator.onLine`) yalnız ipucudur; sunucudan gelen yanıt onu geçer.
 * - Durum hemen değişmez: karşı kanıt gelmeden kısa bir süre beklenir (dalgalanmada yanıp sönmesin).
 * - Yoklama yalnız bu bilgi kullanılıyorsa ve bağlantı yokken yapılır: en çok dakikada bir, bir de cihaz "ağ geldi"
 *   deyince. Kimse kullanmıyorsa hiçbir ek istek gitmez.
 */
export const OFFLINE_HOLD_MS = 3000;
export const ONLINE_HOLD_MS = 1000;
export const PROBE_MS = 60_000;

let off = typeof navigator !== 'undefined' && navigator.onLine === false;
/** Beklemedeki değişiklik (yönü) ve zamanlayıcısı. */
let turning: { to: boolean; timer: ReturnType<typeof setTimeout> } | null = null;
let probeTimer: ReturnType<typeof setTimeout> | null = null;
let used = false;
let probe: () => unknown = () => {};
const listeners = new Set<(offline: boolean) => void>();

/** Sunucuya ulaşılamıyor (kararlı durum; kısa kopmada değişmez). */
export function isOffline(): boolean {
  use();
  return off;
}

/** Durum değişince çağrılır; dönen işlev dinlemeyi bırakır. */
export function onOfflineChange(fn: (offline: boolean) => void): () => void {
  use();
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** Bağlantı yokken denenecek istek (account.ts bağlar; sonucu `reportNet` ile kendisi bildirir). */
export function bindProbe(fn: () => unknown) {
  probe = fn;
}

/** Bir isteğin sonucu: true = sunucu yanıtladı, false = hiçbir adrese ulaşılamadı. */
export function reportNet(ok: boolean) {
  // arka plandaki uygulamanın istekleri cihaz tarafından kesilebilir: kanıt sayılmaz
  if (!ok && typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  if (off && !ok) planProbe(); // az önce denendi: sıradaki yoklama buradan sayılır
  turn(!ok);
}

function turn(to: boolean) {
  if (turning?.to === to) return;
  if (turning) clearTimeout(turning.timer);
  turning = null;
  if (off === to) return;
  turning = {
    to,
    timer: setTimeout(
      () => {
        turning = null;
        off = to;
        planProbe();
        for (const l of [...listeners]) l(off);
      },
      to ? OFFLINE_HOLD_MS : ONLINE_HOLD_MS,
    ),
  };
}

function planProbe() {
  if (probeTimer) clearTimeout(probeTimer);
  probeTimer = null;
  if (!off || !used) return;
  probeTimer = setTimeout(() => {
    planProbe();
    probe();
  }, PROBE_MS);
}

function use() {
  if (used) return;
  used = true;
  planProbe();
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('offline', () => turn(true));
  window.addEventListener('online', () => {
    if (!off) turn(false); // beklemedeki "koptu" düşer; kopuksa kanıtı sunucu verir
    else if (used) probe();
  });
}
