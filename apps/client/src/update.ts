import { isNative } from './native';

/**
 * Güncelleme bildirimi (İstişare §36 A–B).
 *
 * Her derlemenin kimliği koda gömülür (__APP_VERSION__) ve site köküne `version.json` olarak yazılır.
 * Açık sekme `version.json`'ı önbelleksiz çeker: açılışta, menüye her dönüşte, el sonunda, sekme öne
 * gelince ve 5 dakikada bir. Kimlik farklıysa "güncelleme var" durumu açılır; menü kartı ve el sonu
 * satırı bunu dinler. Bağlantı yoksa sessizce geçer.
 *
 * Mobil uygulamada (Capacitor) web dosyaları uygulamanın içinde: bu denetim kapalı (A4).
 * Geliştirme sunucusunda da kapalı; konsoldan `__update.force()` ile denenir.
 */

/** Bu derlemenin kimliği. */
export const APP_ID: string = __APP_VERSION__;
/** Menüde görünen kısa kimlik (commit kısa kimliği). */
export const SHORT_ID: string = APP_ID.split('-')[0] || APP_ID;
/** Menüdeki sürüm yazısı (A1). */
export const VERSION_LABEL = `v0.5 · ${SHORT_ID}`;

/** Güncellemeye basılınca yeniden yüklemeden önce yazılan iz (aynı sekmede kalır). */
const FLAG_KEY = 'kut-update';
/** Yeniden yüklemeden sonra kimlik hâlâ eskiyse bildirim bir süre susar (döngü olmasın, D). */
const MUTE_KEY = 'kut-update-mute';
const MUTE_MS = 10 * 60_000;
const INTERVAL_MS = 5 * 60_000;
/** Menüye art arda girip çıkınca istek yağmuru olmasın. */
const MIN_GAP_MS = 15_000;

interface Flag {
  /** Güncellemeye basılan sürüm. */
  from: string;
  /** Beklenen yeni sürüm. */
  to: string;
  /** Botlu oyunun el sonundan gelindi: açılınca kayıtlı oyun kaldığı yerden sürer. */
  resume?: boolean;
}

const enabled = !isNative && import.meta.env.PROD;
let pending: string | null = null;
let lastCheck = 0;
let inflight: Promise<void> | null = null;
let justUpdated = false;
let resumeAfter = false;
const listeners = new Set<(id: string) => void>();

function readJson<T>(store: Storage, key: string): T | null {
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function muted(id: string): boolean {
  const m = readJson<{ id: string; until: number }>(localStorage, MUTE_KEY);
  return !!m && m.id === id && Date.now() < m.until;
}

/**
 * Açılışta bir kez: güncellemeden mi gelindi? Kimlik değiştiyse "Güncellendi ✓" gösterilecek;
 * değişmediyse (eski index.html önbellekten geldi) o sürümün bildirimi 10 dk susar.
 */
function readFlag() {
  const f = readJson<Flag>(sessionStorage, FLAG_KEY);
  if (!f) return;
  try {
    sessionStorage.removeItem(FLAG_KEY);
  } catch {
    /* depolama yok */
  }
  if (f.from !== APP_ID) {
    justUpdated = true;
    resumeAfter = !!f.resume;
  } else {
    try {
      localStorage.setItem(MUTE_KEY, JSON.stringify({ id: f.to, until: Date.now() + MUTE_MS }));
    } catch {
      /* depolama yok */
    }
  }
}

function setPending(id: string) {
  if (pending === id) return;
  pending = id;
  for (const l of listeners) l(id);
}

/** Test aracı (§50): gerçek güncelleme olmadan "Yeni sürüm hazır" kartını göster. */
export function forceUpdateCardForTest() {
  setPending(`test-${Date.now().toString(36)}`);
}

/** Güncelleme bekliyor mu. */
export function updatePending(): boolean {
  return pending !== null;
}

/** Güncelleme bulununca çağrılır; aboneliği bırakan işlev döner. */
export function onUpdate(fn: (id: string) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** `version.json`'a bakar (önbelleksiz). Hata olursa sessizce geçer. `force`: aralık sınırını yok say. */
export function checkUpdate(force = false): Promise<void> {
  if (!enabled) return Promise.resolve();
  if (inflight) return inflight;
  if (!force && Date.now() - lastCheck < MIN_GAP_MS) return Promise.resolve();
  lastCheck = Date.now();
  inflight = (async () => {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const v = (await r.json()) as { id?: unknown };
      if (typeof v.id !== 'string' || !v.id || v.id === APP_ID || muted(v.id)) return;
      setPending(v.id);
    } catch {
      /* bağlantı yok: oyun aynen sürer */
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Açılışta, sekme öne gelince ve 5 dakikada bir denetim (main.ts bir kez çağırır). */
export function startUpdateChecks() {
  readFlag();
  if (import.meta.env.DEV && !isNative) {
    // geliştirmede elle deneme: __update.force() → menü kartı / el sonu satırı
    (window as unknown as { __update: object }).__update = { force: (id = 'deneme') => setPending(id), pending: () => pending };
  }
  if (!enabled) return;
  void checkUpdate(true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkUpdate();
  });
  setInterval(() => void checkUpdate(true), INTERVAL_MS);
}

/**
 * Güncelleme sonrası ilk açılış: "Güncellendi ✓" bir kez gösterilsin mi.
 * Menü (ya da kayıtlı oyuna dönülüyorsa masa) çağırır; ikinci çağrı false döner.
 */
export function consumeJustUpdated(): boolean {
  const v = justUpdated;
  justUpdated = false;
  return v;
}

/** Botlu oyunun el sonundan güncellendi: menü kayıtlı oyunu sormadan açar (bir kez). */
export function consumeResumeAfterUpdate(): boolean {
  const v = resumeAfter;
  resumeAfter = false;
  return v;
}

/**
 * Güncelle (B2): kayıtlar yazılır (`beforeReload`), sonra sayfa adresine yeni kimlik eklenerek
 * yeniden yüklenir — GitHub Pages'in önbellekteki eski index.html'i atlanır (D).
 * Online oturum sessionStorage'da durur: açılınca aynı odaya ve koltuğa dönülür (§29).
 */
export function applyUpdate(opts: { resume?: boolean; beforeReload?: () => void } = {}) {
  try {
    opts.beforeReload?.();
  } catch {
    /* kayıt yazılamadı: yine de güncelle */
  }
  const to = pending ?? 'yeni';
  try {
    sessionStorage.setItem(FLAG_KEY, JSON.stringify({ from: APP_ID, to, resume: opts.resume } satisfies Flag));
  } catch {
    /* depolama yok: yükleme ekranı "Yükleniyor…" der */
  }
  const u = new URL(location.href);
  u.searchParams.set('v', to);
  // davet bağlantısı (?oda=) bir kez kullanıldı; odadaysa oturum zaten aynı koltuğa döndürür
  u.searchParams.delete('oda');
  location.replace(u.toString());
}
