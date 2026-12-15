import type Phaser from 'phaser';
import { authStatus, canPlayOnline, refreshAccount } from '../account';
import { levelOf, profile } from '../profile';
import { formWindow } from './formWindow';
import { showNotice } from './notice';
import { fmt } from './rewards';

/**
 * Giriş ekranları (kayıt, giriş, oyun adı). Sunucudaki giriş sistemi kapalıyken (authStatus 'off') hiçbiri açılmaz.
 * Kayıt yalnız çevrimiçi oyun içindir: botlarla oyun kayıtsız sürer (kullanıcı kararı).
 *
 * İki ad ayrıdır ve her ekranda öyle yazılır: GİRİŞ ADI (yalnız girişte, kimse görmez) · OYUN ADI (masada görünen).
 */

/** Açılış penceresi bu cihazda bir kez sorulur; sonra yalnız online'a basınca. */
const ASKED_KEY = 'kut-giris-soruldu';

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* depolama kapalı */
  }
};

/** Misafirin kaybedecek ilerlemesi var mı (yeni oyuncunun başlangıç puanı sayılmaz). */
export function guestProgress(): string[] | null {
  const p = profile();
  if (!p.xp && !p.badges.length && !p.stats.gamesPlayed && p.kp < 1000) return null;
  return [`Seviye ${levelOf(p.xp)}`, `${fmt(p.kp)} KP`, ...(p.badges.length ? [`${p.badges.length} rozet`] : [])];
}

type Choice = 'register' | 'login' | 'guest';

/** Kayıt ol / Giriş yap / kayıtsız. Kapatma yok: alttaki küçük satır botlarla sürdürür. */
function gateWindow(online: boolean): Promise<Choice> {
  const had = guestProgress();
  const fresh = !online && !had;
  return formWindow<Choice>(fresh ? "Küt'e hoş geldin" : 'Hesabını tamamla', { d: 520, t: 560 }, (w) => {
    if (fresh) w.text(['Hesabınla ilerlemen her cihazda seninle, online masalar açık.']);
    else if (had) {
      w.text(['Online oynamak için kısa bir kayıt gerekiyor.', '\n', 'İlerlemen korunur, hepsi hesabına geçer:']);
      w.chips(had);
    } else w.text(['Online oynamak için kısa bir kayıt gerekiyor.']);
    w.buttons(w.button(fresh ? 'Giriş yap' : 'Hesabım var', 'slate', () => w.done('login')), w.button(fresh ? 'Kayıt ol' : 'Hesabımı tamamla', 'green', () => w.done('register')));
    // Apple / Google düğmelerinin yeri burasıdır (hazır olunca): w.buttons(...)
    w.links(w.link(fresh ? 'Kayıtsız dene (botlarla)' : 'Şimdilik botlarla oyna', () => w.done('guest')));
    w.onBack = online ? () => w.done('guest') : null;
  });
}

let running = false;

/** Seçimden sonuna dek akış; hesap tamamlandıysa true. */
async function gate(scene: Phaser.Scene, online: boolean): Promise<boolean> {
  void scene;
  for (;;) {
    const c = await gateWindow(online);
    if (c === 'guest') return false;
    return false;
  }
}

/** Uygulama açılışında sorulacak mı. */
export function firstGateDue(): boolean {
  return authStatus() === 'guest' && read(ASKED_KEY) !== '1';
}

/** Açılış penceresi: yeni oyuncuya hoş geldin, mevcut misafire "hesabını tamamla". Seçimden sonra bir daha çıkmaz. */
export async function firstGate(scene: Phaser.Scene): Promise<boolean> {
  if (running || !firstGateDue()) return false;
  running = true;
  try {
    const ok = await gate(scene, false);
    write(ASKED_KEY, '1');
    return ok;
  } finally {
    running = false;
  }
}

/** Sunucu "kayit" dedi (durum burada henüz bilinmiyor olabilir): önce tazelenir, sonra pencere; olmadıysa uyarı. */
export async function accountAsked(scene: Phaser.Scene, message: string): Promise<boolean> {
  if (canPlayOnline()) await refreshAccount();
  if (canPlayOnline()) {
    showNotice(scene, 'warn', message);
    return false;
  }
  return requireAccount(scene);
}

/** Çevrimiçi bir işten önce: hesap hazırsa ya da tamamlanırsa true. Çağıran önce canPlayOnline()'a bakar. */
export async function requireAccount(scene: Phaser.Scene): Promise<boolean> {
  if (canPlayOnline()) return true;
  if (running) return false;
  running = true;
  try {
    const ok = await gate(scene, true);
    write(ASKED_KEY, '1');
    return ok && canPlayOnline();
  } finally {
    running = false;
  }
}
