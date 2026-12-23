import type { AuthProvider } from '@kut/core';
import { type LoginProof, providerLinked, providerOpen, providerStart } from '../account';
import { isNative } from '../native';

/**
 * Google / Apple giriş düğmesi. Düğmeyi sağlayıcının kendi betiği çizer (kural: logo ve düğme bizim çizimimiz olamaz);
 * betik yalnız düğme gösterilecekken yüklenir, oyun açılışında hiçbir istek gitmez.
 */

const GOOGLE_JS = 'https://accounts.google.com/gsi/client';
const LOAD_MS = 12_000;
/** Google düğmesinin eni (en çok 400); boyu 40 ("large"). */
export const BTN_W = 300;

interface GoogleId {
  initialize(o: { client_id: string; nonce: string; callback: (r: { credential?: string }) => void; auto_select: boolean; ux_mode: 'popup' }): void;
  renderButton(el: HTMLElement, o: Record<string, string | number>): void;
}
const googleId = () => (window as { google?: { accounts?: { id?: GoogleId } } }).google?.accounts?.id;

let loading: Promise<boolean> | null = null;

function loadGoogle(): Promise<boolean> {
  if (googleId()) return Promise.resolve(true);
  loading ??= new Promise<boolean>((resolve) => {
    const s = document.createElement('script');
    const end = (ok: boolean) => {
      clearTimeout(t);
      if (!ok) {
        s.remove();
        loading = null; // yeniden denenebilsin
      }
      resolve(ok);
    };
    const t = setTimeout(() => end(false), LOAD_MS);
    s.src = GOOGLE_JS;
    s.async = true;
    s.onload = () => end(!!googleId());
    s.onerror = () => end(false);
    document.head.append(s);
  });
  return loading;
}

type Draw = (host: HTMLElement, start: { nonce: string; clientId: string }, width: number, onProof: (p: LoginProof) => void) => Promise<boolean>;

/** Çizilebilen düğmeler. Apple'ınki eklenince (çekirdek ve sunucu hazır) buraya bir satır girer; o güne dek görünmez. */
const DRAW: Partial<Record<AuthProvider, Draw>> = {
  google: async (host, start, width, onProof) => {
    if (!(await loadGoogle())) return false;
    const id = googleId()!;
    id.initialize({ client_id: start.clientId, nonce: start.nonce, auto_select: false, ux_mode: 'popup', callback: (r) => r.credential && onProof({ token: r.credential, nonce: start.nonce }) });
    id.renderButton(host, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'center', width, locale: 'tr' });
    return true;
  },
};

const NAME: Record<AuthProvider, string> = { apple: 'Apple', google: 'Google' };
export const providerName = (p: AuthProvider) => NAME[p];

const ALL: AuthProvider[] = ['google', 'apple'];

/**
 * Bu cihazda gösterilecek düğmeler. Uygulamada (iOS / Android) hiçbiri: sağlayıcıların web düğmesi uygulama içi
 * sayfada desteklenmiyor, yerel giriş gerekir; iOS'ta ayrıca Google, Apple girişi olmadan sunulamaz.
 */
export function shownProviders(): AuthProvider[] {
  return drawable().filter((p) => providerOpen(p));
}

/** Bu cihazda çizilebilenler; sunucuda açık olduğuna bakılmaz (liste henüz gelmemiş olabilir). */
export function drawable(): AuthProvider[] {
  return isNative ? [] : ALL.filter((p) => !!DRAW[p]);
}

export function linkedProviders(): AuthProvider[] {
  return isNative ? [] : ALL.filter((p) => providerLinked(p));
}

/** Düğmeyi `host` içine çizer; oyuncu hesabını seçince `onProof`. validMs: düğmenin geçerli kaldığı süre. */
export async function drawProvider(p: AuthProvider, host: HTMLElement, width: number, onProof: (proof: LoginProof) => void): Promise<{ ok: true; validMs: number } | { ok: false; message: string }> {
  const start = await providerStart(p);
  if (!start.ok) return { ok: false, message: start.message };
  const drawn = await DRAW[p]!(host, start, width, onProof).catch(() => false);
  return drawn ? { ok: true, validMs: start.validMs } : { ok: false, message: `${NAME[p]} düğmesi yüklenemedi. İnternetini kontrol et.` };
}
