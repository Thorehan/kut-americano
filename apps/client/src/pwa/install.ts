/**
 * "Uygulamayı yükle" (K34): Chrome / Edge'in kurulum istemi. Ekran bu dosyayı içe aktarır ve düğmesini
 * `canInstall()` doğruyken gösterir. Olay sayfa açılırken gelebildiği için dinleyici içe aktarılırken kurulur.
 *
 * iOS Safari'de bu olay YOKTUR → `canInstall()` hep false: düğme görünmez. Bilerek: iOS'ta "ana ekrana
 * ekle" Safari'den ayrı depolama açar (hesap ayrı kalır, N40), o yüzden teşvik edilmez.
 * Yerel uygulamada (Capacitor) da kapalıdır.
 */
import { isNative } from '../native';

/** Tarayıcının sakladığımız kurulum istemi (standart tür tanımlarında yok). */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallResult = 'accepted' | 'dismissed' | 'unavailable';

let saved: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined' && !isNative) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // tarayıcının kendi küçük çubuğu yerine düğmemiz
    saved = e as InstallPromptEvent;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    saved = null;
    changed();
  });
}

/** Kurulum istemi hazır mı (düğme gösterilsin mi). */
export function canInstall(): boolean {
  return saved !== null;
}

/** Durum değişince haber verir (istem geldi / uygulama kuruldu). Dönen işlev dinlemeyi bırakır. */
export function onInstallChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Kurulum penceresini açar. Yalnız kullanıcı dokunuşu içinde çağrılmalı; istem tek kullanımlıktır. */
export async function promptInstall(): Promise<InstallResult> {
  const e = saved;
  if (!e) return 'unavailable';
  saved = null;
  changed();
  try {
    await e.prompt();
    return (await e.userChoice).outcome;
  } catch {
    return 'unavailable';
  }
}

/** Kurulu uygulama penceresinde mi çalışıyor (tarayıcı sekmesi değil). */
export function isInstalled(): boolean {
  if (typeof window === 'undefined' || isNative) return false;
  const mm = (q: string) => typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
  // Android'de kurulu uygulama "fullscreen" bildirir; sekmedeki tam ekran (Fullscreen API) bununla karışmasın.
  // (F11 ile tam ekran yapılmış sekme ayırt edilemez: orada da true döner.)
  const full = mm('(display-mode: fullscreen)') && !document.fullscreenElement;
  return mm('(display-mode: standalone)') || full || (navigator as { standalone?: boolean }).standalone === true;
}
