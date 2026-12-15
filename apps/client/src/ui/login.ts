import type Phaser from 'phaser';
import { AUTH_LIMITS, NAME_MAX, NAME_MAX_TESTER, checkEmailText, checkNameText, checkPasswordText, checkUserText } from '@kut/core';
import {
  accountApi,
  authStatus,
  canPlayOnline,
  checkLoginName,
  clearNameLost,
  completeAccount,
  confirmCode,
  isOwnerAccount,
  loginName,
  nickRight,
  refreshAccount,
  resendCode,
  suggestedNick,
} from '../account';
import { checkName, claimName } from '../net/names';
import { levelOf, profile, saveProfile } from '../profile';
import { type Field, type FormWindow, formWindow } from './formWindow';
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

// ------------------------------------------------------------ ortak alanlar

/**
 * Gizlilik / onay satırı: metin gelince buraya yazılır, kayıt ekranında açıklama kutusunun altında görünür (yeri
 * ayrıldı). Boşken çizilmez. Giriş sistemi açılmadan önce metin gerekir.
 */
const PRIVACY_NOTE = '';

const cleanUser = (v: string) => v.trim().toLowerCase();
const passwordValid = (user?: () => string) => (v: string) => checkPasswordText(v, user?.());
const PASS_HINT = `en az ${AUTH_LIMITS.passwordMin} karakter`;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** "Yeniden gönder (0:47)" satırı; süre (ms) bitince basılır. */
function resendLink(w: FormWindow<never>, first: number, send: () => Promise<{ ok: true; resendIn: number } | { ok: false; message: string }>) {
  let until = Date.now() + first;
  const b = w.link('', async () => {
    b.disabled = true;
    const r = await send();
    until = Date.now() + (r.ok ? r.resendIn : 10_000);
    w.message(r.ok ? 'Yeni kod gönderildi.' : r.message, r.ok ? 'ok' : 'er');
    paint();
  });
  const paint = () => {
    const left = Math.ceil((until - Date.now()) / 1000);
    b.disabled = left > 0;
    b.textContent = left > 0 ? `Gelmedi mi? Yeniden gönder (${mmss(left)})` : 'Gelmedi mi? Yeniden gönder';
  };
  paint();
  const t = setInterval(() => (w.wrap.isConnected ? paint() : clearInterval(t)), 500);
  return b;
}

// ------------------------------------------------------------ kayıt

interface Sent {
  to: string;
  resendIn: number;
}

/** Yarım kalan kayıt: kod gönderilmiş, henüz yazılmamış (uygulama o arada kapandıysa kod ekranından sürer). */
async function pendingCode(): Promise<Sent | null> {
  const r = await accountApi('GET', '/v1/auth/me');
  const p = r?.status === 200 ? (r.body.pending as { kind?: string; to?: string; resendIn?: number } | undefined) : undefined;
  return p?.kind === 'protect' && p.to ? { to: p.to, resendIn: Number(p.resendIn ?? 0) } : null;
}

/** Kayıt formu; `keep`: kod ekranından geri dönülünce ad ve e-posta yazılı gelir (parola saklanmaz). */
function registerWindow(keep: { user: string; email: string }): Promise<Sent | null> {
  return formWindow<Sent | null>('Kayıt ol', { d: 700, t: 700 }, (w) => {
    w.side(
      [
        { title: 'Giriş adı', tone: '#7fd8cc', text: 'Yalnız giriş yaparken yazarsın. Kimse görmez, sonradan değişmez.' },
        { title: 'Oyun adı', tone: '#ffcf5a', text: 'Masada görünen adın. Kayıttan sonra seçersin.' },
      ],
      PRIVACY_NOTE,
    );
    const user = w.field({
      name: 'username',
      label: 'Giriş adı',
      hint: 'kimse görmez',
      value: keep.user,
      autocomplete: 'username',
      max: AUTH_LIMITS.userMax,
      valid: (v) => checkUserText(cleanUser(v)),
      live: async (v) => {
        const r = await checkLoginName(cleanUser(v));
        // bağlantı yoksa engellenmez: gönderirken sunucu söyler
        return r.ok ? { ok: true, text: '✓ uygun' } : { ok: r.status !== 200, text: r.status === 200 ? r.message : '' };
      },
    });
    const email = w.field({ name: 'email', label: 'E-posta', hint: 'kod göndereceğiz', type: 'email', value: keep.email, autocomplete: 'email', max: 254, valid: (v) => checkEmailText(v) });
    const pass = w.field({ name: 'new-password', label: 'Parola', hint: PASS_HINT, type: 'password', autocomplete: 'new-password', max: AUTH_LIMITS.passwordMax, valid: passwordValid(() => cleanUser(user.value())) });
    w.messageRow();
    w.onBack = () => w.done(null);
    w.buttons(
      w.button('Geri', 'slate', () => w.back(), 110),
      w.submitButton('Kod gönder', async () => {
        keep.user = cleanUser(user.value());
        keep.email = email.value();
        const r = await completeAccount(keep.user, keep.email, pass.value());
        if (r.ok) w.done({ to: r.to, resendIn: r.resendIn });
        else w.fail(r.message, /giriş adı/i.test(r.message) ? user : undefined);
      }),
    );
    return keep.user ? pass : user;
  });
}

/** 6 haneli e-posta kodu. 'ok': hesap tamam · 'edit': adres düzeltilecek. */
export function codeWindow(title: string, s: Sent, editLabel: string): Promise<'ok' | 'edit'> {
  return formWindow<'ok' | 'edit'>(title, { d: 480, t: 500 }, (w) => {
    w.text(['6 haneli kodu ', { t: s.to, b: true }, ' adresine gönderdik.', '\n', `Kod ${AUTH_LIMITS.codeMs / 60_000} dakika geçerli.`]);
    const code = w.code({ name: 'code', label: 'E-postadaki 6 haneli kod' }, () => void w.submit());
    w.messageRow();
    w.onBack = () => w.done('edit');
    w.buttons(
      w.button(editLabel, 'slate', () => w.back(), 150),
      w.submitButton('Doğrula', async () => {
        const r = await confirmCode(code.value());
        if (r.ok) return w.done('ok');
        code.set('');
        w.fail(r.message, code);
      }),
    );
    w.links(resendLink(w as FormWindow<never>, s.resendIn, resendCode));
    return code;
  });
}

/** Kayıt → kod → oyun adı. false: geri dönüldü. */
async function registerFlow(): Promise<boolean> {
  const keep = { user: '', email: '' };
  let sent = await pendingCode();
  for (;;) {
    sent ??= await registerWindow(keep);
    if (!sent) return false;
    if ((await codeWindow('E-postanı doğrula', sent, 'Adresi düzelt')) === 'ok') break;
    sent = null;
  }
  await nickFlow();
  return true;
}

// ------------------------------------------------------------ oyun adı

/** İlk oyun adı: öneri yazılı gelir, isteyen değiştirir. Adını daha önce seçmiş oyuncuya çıkmaz (nickRight). */
export async function nickFlow(): Promise<void> {
  if (nickRight() !== 'needed') return;
  const first = (await suggestedNick()) ?? '';
  const p = profile();
  const shown = loginName();
  await formWindow<void>('Oyun adın', { d: 500, t: 560 }, (w) => {
    w.text(['Masada ve sıralamada bu adla görünürsün.', '\n', { t: shown ? `Giriş adın (${shown}) kimseye görünmez.` : 'Giriş adın kimseye görünmez.', tone: 'mut' }]);
    const text = (v: string) => {
      const t = checkNameText(v, { owner: isOwnerAccount(), tester: !!p.tester });
      return t.ok ? null : t.message;
    };
    const ad: Field = w.field({
      name: 'nickname',
      label: 'Oyun adı',
      value: first,
      autocomplete: 'off',
      max: p.tester ? NAME_MAX_TESTER : NAME_MAX,
      action: {
        label: 'Başka öner',
        run: async (f) => {
          const n = await suggestedNick();
          if (n) f.set(n);
          else w.message('Sunucuya ulaşılamadı — biraz sonra tekrar dene.');
        },
      },
      valid: text,
      live: async (v) => {
        const r = await checkName(v, false, true);
        if (r.kind === 'ok') return { ok: true, text: '✓ uygun' };
        return r.kind === 'bad' ? { ok: false, text: r.reason === 'taken' ? 'alınmış ✗' : r.message } : { ok: true, text: '' };
      },
    });
    w.messageRow();
    w.buttons(
      w.submitButton('Bu adla başla', async () => {
        const t = checkNameText(ad.value(), { owner: isOwnerAccount(), tester: !!p.tester });
        if (!t.ok) return w.fail(t.message, ad);
        const r = await claimName(t.name, false, true);
        if (!r.ok) {
          w.fail(r.message, r.status === 0 ? undefined : ad);
          skip.style.display = ''; // ad bir hata yüzünden alınamıyorsa oyuncu takılmasın: hak Profil'de durur
          return;
        }
        p.name = r.name;
        p.nameSet = true;
        saveProfile();
        clearNameLost();
        w.done();
      }),
    );
    w.text(["Şimdi değiştirmezsen Profil'de bir kez ücretsiz değiştirebilirsin."], true);
    const skip = w.links(w.link("Sonra seç (Profil'den)", () => w.done()));
    skip.style.display = 'none';
    return ad;
  });
}

let running = false;

/** Giriş akışı sürüyor (iki pencere arasında sunucu beklenirken de): menü araya başka pencere açmasın. */
export function loginBusy(): boolean {
  return running;
}

/** Seçimden sonuna dek akış; hesap tamamlandıysa true. */
async function gate(scene: Phaser.Scene, online: boolean): Promise<boolean> {
  for (;;) {
    const c = await gateWindow(online);
    if (c === 'guest') return false;
    if (c === 'login') return false;
    if (await registerFlow()) {
      showNotice(scene, 'success', 'Hesabın hazır · online masalar açık');
      return true;
    }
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

/** Kayıtlı ama oyun adı hiç sorulamamış (uygulama o arada kapandı, bağlantı koptu): açılışta sorulur. */
export async function firstNick(): Promise<void> {
  if (running || nickRight() !== 'needed') return;
  running = true;
  try {
    await nickFlow();
  } finally {
    running = false;
  }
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
