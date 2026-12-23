import type Phaser from 'phaser';
import { AUTH_LIMITS, NAME_MAX, NAME_MAX_TESTER, checkEmailText, checkNameText, checkPasswordText, checkUserText } from '@kut/core';
import {
  accountApi,
  authStatus,
  canPlayOnline,
  changeEmail,
  changePassword,
  checkLoginName,
  clearNameLost,
  completeAccount,
  confirmCode,
  deleteAccountWith,
  isOwnerAccount,
  loginName,
  nickRight,
  refreshAccount,
  forgotPassword,
  guestMatches,
  movedAway,
  providerLinked,
  sessionDropped,
  signInWith,
  remindLoginName,
  resendCode,
  resetPassword,
  signIn,
  signOut,
  suggestedNick,
} from '../account';
import { checkName, claimName } from '../net/names';
import { levelOf, profile, saveProfile } from '../profile';
import { type Field, type FormWindow, formWindow } from './formWindow';
import { misafirUyarilir } from '../koruKural';
import { type Taken, providerButtons, providerReturn, spareLink, takenWindow, tryLink } from './koru';
import { showNotice } from './notice';
import { fmt } from './rewards';
import { linkedProviders, providerName, shownProviders } from './saglayici';
import { canMove, moveFlow, movedWindow } from './tasima';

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

type Choice = 'register' | 'login' | 'guest' | 'friends' | 'bots' | 'linked' | 'move' | Taken;

/**
 * Pencerenin açıldığı an: 'first' uygulama açılışı · 'online' kayıt baştan şart · misafir maç hakkı (guestMatches)
 * 'warn' son hak kaldı · 'over' hak bitti (arkadaş odası ve botlar açık kalır).
 */
type Gate = 'first' | 'online' | 'warn' | 'over';

/** Kayıt ol / Giriş yap / Google, Apple / kayıtsız. E-postalı kayıt kapalıyken yalnız sağlayıcı düğmesi görünür. */
function gateWindow(mode: Gate, note: string): Promise<Choice> {
  const had = guestProgress();
  const fresh = mode === 'first' && !had;
  const mail = authStatus() === 'guest';
  const list = shownProviders();
  const move = canMove();
  const end = had ? ':' : '.';
  return formWindow<Choice>(fresh ? "Küt'e hoş geldin" : mode === 'warn' ? '1 misafir maçın kaldı' : 'Hesabını tamamla', { d: 520, t: 560 }, (w) => {
    if (mode === 'warn') {
      w.text(['Misafir olarak bir online maç daha oynayabilirsin.', '\n', 'Misafir hesabın yalnız bu cihazdan açılır.', '\n', `Kayıt olursan ilerlemen hesabında saklanır${end}`]);
      if (had) w.chips(had);
    } else if (mode === 'over') {
      w.text(['Misafir maçların bitti. Online Maç için hesabını tamamla.', '\n', `İlerlemen korunur, hepsi hesabına geçer${end}`]);
      if (had) w.chips(had);
    } else if (had && guestMatches()) {
      w.text(['Misafir hesabın yalnız bu cihazdan açılır.', '\n', 'Kayıt olursan ilerlemen hesabında saklanır:']);
      w.chips(had);
    } else if (fresh) w.text(['Hesabınla ilerlemen her cihazda seninle, online masalar açık.']);
    else if (had) {
      w.text(['Online oynamak için kısa bir kayıt gerekiyor.', '\n', 'İlerlemen korunur, hepsi hesabına geçer:']);
      w.chips(had);
    } else w.text(['Online oynamak için kısa bir kayıt gerekiyor.']);
    if (mail) w.buttons(w.button(fresh ? 'Giriş yap' : 'Hesabım var', 'slate', () => w.done('login')), w.button(fresh ? 'Kayıt ol' : 'Hesabımı tamamla', 'green', () => w.done('register')));
    if (list.length) {
      if (mail) w.or();
      providerButtons(
        w,
        async (p, proof) => {
          const r = await tryLink(p, proof);
          if (typeof r === 'object' && 'error' in r) w.message(r.error);
          else w.done(r);
        },
        { list, row: true, minor: mail, spare: !mail, move: move ? () => w.done('move') : undefined },
      );
      if (note) w.message(note);
    } else if (!mail) w.text(['Bu cihazda hesap bağlama henüz açık değil.'], true); // çıkmaz pencere olmasın
    const later = () => w.done('guest');
    const spare = mail ? spareLink(w, list, move ? () => w.done('move') : undefined) : []; // e-postalı girişle satıra yer kalmaz
    if (mode === 'over') w.links(w.link('Arkadaşla oyna', () => w.done('friends')), w.link('Botlarla oyna', () => w.done('bots')), ...spare);
    // misafir hakkı varken kayıtsız oyuncu online da oynar: "botlarla" denmez
    else w.links(w.link(mode === 'warn' ? 'Şimdi değil' : guestMatches() ? (fresh ? 'Kayıtsız dene' : 'Şimdi değil') : fresh ? 'Kayıtsız dene (botlarla)' : 'Şimdilik botlarla oyna', later), ...spare);
    w.onBack = mode === 'first' ? null : later;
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

export interface AccountInfo {
  username?: string;
  /** Maskeli adres (k••••@…). */
  email?: string;
  pending?: Sent & { kind: string };
}

/** Hesabın sunucudaki özeti; ulaşılamazsa null. */
export async function accountInfo(): Promise<AccountInfo | null> {
  const r = await accountApi('GET', '/v1/auth/me');
  if (r?.status !== 200) return null;
  const p = r.body.pending as { kind?: string; to?: string; resendIn?: number } | undefined;
  return {
    ...(typeof r.body.username === 'string' ? { username: r.body.username } : {}),
    ...(typeof r.body.email === 'string' ? { email: r.body.email } : {}),
    ...(p?.kind && p.to ? { pending: { kind: p.kind, to: p.to, resendIn: Number(p.resendIn ?? 0) } } : {}),
  };
}

/** Yarım kalan kayıt: kod gönderilmiş, henüz yazılmamış (uygulama o arada kapandıysa kod ekranından sürer). */
async function pendingCode(): Promise<Sent | null> {
  const p = (await accountInfo())?.pending;
  return p?.kind === 'protect' ? p : null;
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
async function registerFlow(pending: Promise<Sent | null>): Promise<boolean> {
  const keep = { user: '', email: '' };
  // seçim penceresi açıkken sorulmuştu; yavaş bağlantıda ekran boş kalmasın diye en çok 1,5 sn beklenir
  let sent = await Promise.race([pending, new Promise<null>((r) => setTimeout(() => r(null), 1500))]);
  for (;;) {
    sent ??= await registerWindow(keep);
    if (!sent) return false;
    if ((await codeWindow('E-postanı doğrula', sent, 'Adresi düzelt')) === 'ok') break;
    sent = null;
  }
  await nickFlow();
  return true;
}

// ------------------------------------------------------------ giriş

/** Oturum listesinde görünen kısa cihaz adı. */
export function deviceLabel(): string {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Tarayıcı';
}

/** Cihaz başka hesaba geçti: oyun o hesabın ilerlemesiyle baştan açılır. */
export function reloadGame() {
  write(ASKED_KEY, '1');
  location.reload();
}

/** Misafir ilerlemesi varken başka hesaba geçmeden önce: birleşmediği açıkça söylenir. */
function warnWindow(had: string[]): Promise<'login' | 'register' | 'back'> {
  return formWindow<'login' | 'register' | 'back'>('Bu cihazdaki ilerleme', { d: 600, t: 620 }, (w) => {
    w.text(['Başka bir hesaba girersen buradaki misafir ilerlemesi o hesaba ', { t: 'eklenmez', tone: 'al', b: true }, '.']);
    w.cards([
      [{ t: 'Bu cihazda şimdi', b: true }, { t: had.join(' · ') }, { t: 'Bu cihazdan kalkar', tone: 'er' }],
      [{ t: 'Girdiğin hesap', b: true }, { t: 'Kendi ilerlemesi iner' }, { t: 'Orada hiçbir şey silinmez', tone: 'ok' }],
    ]);
    w.buttons(w.button('Yine de giriş yap', 'slate', () => w.done('login')), w.button('Bu ilerlemeyle kayıt ol', 'green', () => w.done('register')));
    w.links(w.link('Vazgeç', () => w.back()));
    w.onBack = () => w.done('back');
  });
}

const userField = (value: string, hint = 'oyun adın değil') => ({
  name: 'username',
  label: 'Giriş adı',
  hint,
  value,
  autocomplete: 'username',
  max: 40,
  valid: (v: string) => (v ? null : 'Giriş adını yaz'),
});

type LoginEnd = 'ok' | 'back' | 'forgot' | 'remind' | 'move';

function loginWindow(keep: { user: string }, closed: boolean): Promise<LoginEnd> {
  return formWindow<LoginEnd>(closed ? 'Yeniden giriş yap' : 'Giriş yap', { d: 460, t: 520 }, (w) => {
    if (closed) w.text(['Bu cihazdaki oturumun kapandı. Hesabın ve ilerlemen duruyor.']);
    const user = w.field(userField(keep.user));
    const pass = w.field({ name: 'password', label: 'Parola', type: 'password', autocomplete: 'current-password', max: AUTH_LIMITS.passwordMax, valid: (v) => (v ? null : 'Parolanı yaz') });
    w.messageRow();
    w.onBack = () => w.done('back');
    const leave = (to: LoginEnd) => () => {
      keep.user = cleanUser(user.value());
      w.done(to);
    };
    w.buttons(
      w.button(closed ? 'Vazgeç' : 'Geri', 'slate', () => w.back(), 110),
      w.submitButton('Giriş yap', async () => {
        keep.user = cleanUser(user.value());
        const r = await signIn(keep.user, pass.value(), deviceLabel());
        if (r.ok) return w.done('ok');
        // yanlış parolada alan boşalmaz: "Göster" ile düzeltilebilsin
        w.fail(r.message, r.status === 0 ? undefined : pass);
      }),
    );
    // oturumu kapanmış hesapta yalnız o hesaba bağlı olanlar
    const list = shownProviders().filter((p) => !closed || providerLinked(p));
    const move = canMove() ? leave('move') : undefined;
    if (list.length) {
      w.or();
      w.wrap.classList.add('dar');
      providerButtons(
        w,
        async (p, proof) => {
          const r = await signInWith(p, proof, deviceLabel());
          if (r.ok) return w.done('ok');
          const none = closed ? 'Bağladığın hesabı seç.' : r.mail ? 'Giriş adın ve parolanla gir.' : 'Başka bir hesap seç.';
          w.message(r.reason === 'yok' ? `Bu ${providerName(p)} hesabına bağlı oyun hesabı yok. ${none}` : r.message);
        },
        { list, row: true, ownMessage: false, minor: true, move, spare: false },
      );
    }
    w.links(w.link('Parolamı unuttum', leave('forgot')), w.link('Giriş adımı unuttum', leave('remind')), ...spareLink(w, list, move));
    return keep.user ? pass : user;
  });
}

/** Parolamı unuttum: giriş adı → e-postadaki kod + yeni parola. true: yeni parolayla giriş yapıldı. */
async function forgotFlow(keep: { user: string }): Promise<boolean> {
  for (;;) {
    const user = await formWindow<string | null>('Parolamı unuttum', { d: 460, t: 520 }, (w) => {
      w.text(['Giriş adını yaz; kayıtlı e-postana 6 haneli kod gönderelim.']);
      const f = w.field(userField(keep.user));
      w.messageRow();
      w.onBack = () => w.done(null);
      w.buttons(
        w.button('Geri', 'slate', () => w.back(), 110),
        w.submitButton('Kod gönder', async () => {
          const u = cleanUser(f.value());
          const r = await forgotPassword(u);
          if (r.ok) w.done(u);
          else w.fail(r.message);
        }),
      );
      return f;
    });
    if (!user) return false;
    keep.user = user;
    if (await resetWindow(user)) return true;
  }
}

function resetWindow(user: string): Promise<boolean> {
  return formWindow<boolean>('Yeni parola', { d: 520, t: 600 }, (w) => {
    w.hiddenUser(user);
    // her durumda aynı yazı: hesabın varlığı ve gönderim sınırı (1 dk) buradan belli olmaz
    w.text(['Bu giriş adına kayıtlı bir hesap varsa e-postasına kod gönderdik.', '\n', { t: 'Kod gelmediyse 1 dakika sonra yeniden isteyebilirsin.', tone: 'mut' }]);
    const code = w.field({
      name: 'code',
      label: 'E-postadaki kod',
      hint: innerHeight < 500 ? '' : `${AUTH_LIMITS.codeMs / 60_000} dk geçerli`,
      autocomplete: 'one-time-code',
      max: 12,
      valid: (v) => (v.replace(/\D/g, '').length === 6 ? null : '6 haneli kodu yaz'),
    });
    code.input.inputMode = 'numeric';
    const pass = w.field({ name: 'new-password', label: 'Yeni parola', hint: PASS_HINT, type: 'password', autocomplete: 'new-password', max: AUTH_LIMITS.passwordMax, valid: passwordValid(() => user) });
    w.pairOnPhone();
    w.messageRow();
    w.onBack = () => w.done(false);
    w.buttons(
      w.button('Geri', 'slate', () => w.back(), 110),
      w.submitButton('Kaydet ve gir', async () => {
        const r = await resetPassword(user, code.value().replace(/\D/g, ''), pass.value(), deviceLabel());
        if (r.ok) w.done(true);
        else w.fail(r.message, /kod/i.test(r.message) ? code : /parola/i.test(r.message) ? pass : undefined);
      }),
    );
    w.text(['Yeni parola öbür cihazlardaki oturumları kapatır.'], true);
    return code;
  });
}

/** Giriş adımı unuttum: yanıt, adres kayıtlı olsa da olmasa da aynıdır. */
function remindWindow(): Promise<void> {
  return formWindow<void>('Giriş adımı unuttum', { d: 460, t: 520 }, (w) => {
    w.text(['Kayıtlı e-postanı yaz; giriş adını oraya gönderelim.']);
    const f = w.field({ name: 'email', label: 'E-posta', type: 'email', autocomplete: 'email', max: 254, valid: checkEmailText });
    w.messageRow();
    w.onBack = () => w.done();
    w.buttons(
      w.button('Geri', 'slate', () => w.back(), 110),
      w.submitButton('Gönder', async () => {
        const r = await remindLoginName(f.value());
        if (r.ok) w.message('Bu adrese kayıtlı bir hesap varsa giriş adını gönderdik.', 'ok');
        else w.fail(r.message);
      }),
    );
    return f;
  });
}

/** Giriş akışı. 'ok' olunca oyun yeniden yüklenir; 'back': önceki ekrana · 'register': kayıt seçildi. */
async function loginFlow(closed = false): Promise<'ok' | 'back' | 'register'> {
  const had = closed ? null : guestProgress();
  if (had) {
    const c = await warnWindow(had);
    if (c !== 'login') return c;
  }
  const keep = { user: closed ? (loginName() ?? '') : '' };
  for (;;) {
    const e = await loginWindow(keep, closed);
    if (e === 'back') return 'back';
    if (e === 'move') {
      if ((await moveFlow()) === 'moved') return 'ok'; // bu tarayıcıda giriş bitti, pencereler kapanır
    } else if (e === 'remind') await remindWindow();
    else if (e === 'ok' || (await forgotFlow(keep))) {
      reloadGame();
      return 'ok';
    }
  }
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
          else w.message('Sunucuya ulaşılamadı, biraz sonra yeniden dene.');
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

// ------------------------------------------------------------ Hesabım (Ayarlar)

/** Aynı anda tek akış; sürerken yeni basış yok sayılır. */
export async function alone(fn: () => Promise<void>): Promise<void> {
  if (running) return;
  running = true;
  try {
    await fn();
  } finally {
    running = false;
  }
}

/** Oturumu kapanmış hesapta doğrudan "Parolamı unuttum". */
export function forgotNow(): Promise<void> {
  return alone(async () => {
    if (await forgotFlow({ user: loginName() ?? '' })) reloadGame();
  });
}

const oldPassword = (label: string) => ({
  name: 'password',
  label,
  type: 'password' as const,
  autocomplete: 'current-password',
  max: AUTH_LIMITS.passwordMax,
  valid: (v: string) => (v ? null : 'Parolanı yaz'),
});

export function changePasswordFlow(scene: Phaser.Scene): Promise<void> {
  return alone(async () => {
    const ok = await formWindow<boolean>('Parola değiştir', { d: 480, t: 560 }, (w) => {
      w.hiddenUser(loginName() ?? '');
      const old = w.field(oldPassword('Şimdiki parola'));
      const pass = w.field({
        name: 'new-password',
        label: 'Yeni parola',
        hint: PASS_HINT,
        type: 'password',
        autocomplete: 'new-password',
        max: AUTH_LIMITS.passwordMax,
        valid: (v) => checkPasswordText(v, loginName() ?? undefined) ?? (v === old.value() ? 'Eskisiyle aynı olmasın' : null),
      });
      w.messageRow();
      w.onBack = () => w.done(false);
      w.buttons(
        w.button('Vazgeç', 'slate', () => w.back(), 120),
        w.submitButton('Kaydet', async () => {
          const r = await changePassword(old.value(), pass.value());
          if (r.ok) w.done(true);
          else w.fail(r.message, r.status === 403 ? old : undefined);
        }),
      );
      w.text(['Öbür cihazlardaki oturumlar kapanır.'], true);
      return old;
    });
    if (ok) showNotice(scene, 'success', 'Parolan değişti');
  });
}

/** Yeni adres + parola → yeni adrese gelen kod. `pending`: yarım kalmış değişiklik, kod ekranından sürer. */
export function changeEmailFlow(scene: Phaser.Scene, pending?: Sent): Promise<void> {
  return alone(async () => {
    let email = '';
    let sent: Sent | null = pending ?? null;
    for (;;) {
      sent ??= await formWindow<Sent | null>('E-posta değiştir', { d: 480, t: 560 }, (w) => {
        const f = w.field({ name: 'email', label: 'Yeni e-posta', hint: 'kod göndereceğiz', type: 'email', value: email, autocomplete: 'email', max: 254, valid: checkEmailText });
        const pass = w.field(oldPassword('Parola'));
        w.messageRow();
        w.onBack = () => w.done(null);
        w.buttons(
          w.button('Vazgeç', 'slate', () => w.back(), 120),
          w.submitButton('Kod gönder', async () => {
            email = f.value();
            const r = await changeEmail(pass.value(), email);
            if (r.ok) w.done({ to: r.to, resendIn: r.resendIn });
            else w.fail(r.message, r.status === 403 ? pass : undefined);
          }),
        );
        w.text(['Kodu yazana kadar eski adresin geçerli kalır.'], true);
        return f;
      });
      if (!sent) return;
      if ((await codeWindow('E-postanı doğrula', sent, 'Adresi düzelt')) === 'ok') break;
      sent = null;
    }
    showNotice(scene, 'success', 'E-posta adresin değişti');
  });
}

/** Çıkış onayı. İlerleme önce yedeklenir; yedeklenemezse çıkılmaz (signOut söyler). */
export function signOutFlow(all: boolean): Promise<void> {
  return alone(async () => {
    const out = await formWindow<boolean>(all ? 'Bütün cihazlardan çık' : 'Bu cihazdan çık', { d: 480, t: 560 }, (w) => {
      w.text([
        all ? 'Bu cihaz dahil bütün oturumların kapanır.' : 'Bu cihazdaki oturumun kapanır.',
        '\n',
        'İlerlemen hesabında durur. Yeniden girmek için',
        '\n',
        ...(loginName() ? ['giriş adın (', { t: loginName()!, b: true }, ') ve parolan gerekir.'] : [`aynı ${linkedProviders().map(providerName).join(' ya da ')} hesabını seçersin.`]),
      ]);
      w.messageRow();
      w.onBack = () => w.done(false);
      w.buttons(
        w.button('Vazgeç', 'slate', () => w.back()),
        w.submitButton('Çık', async () => {
          const r = await signOut(all);
          if (r.ok) w.done(true);
          else w.fail(r.message);
        }, 'red'),
      );
    });
    if (!out) return;
    // cihaz boş misafir oldu: sıradaki kişi açılış penceresini görsün
    try {
      localStorage.removeItem(ASKED_KEY);
    } catch {
      /* depolama yok */
    }
    location.reload();
  });
}

/** Kayıtlı hesabı silmenin son adımı: parola. 'silindi': çağıran oyunu yeniden yükler · 'taninmadi': sunucu hesabı tanımıyor. */
export function deleteWithPassword(): Promise<'silindi' | 'taninmadi' | 'vazgecti'> {
  return formWindow<'silindi' | 'taninmadi' | 'vazgecti'>('Son onay', { d: 480, t: 560 }, (w) => {
    w.hiddenUser(loginName() ?? '');
    w.text(['Hesabın, giriş adın ve bütün ilerlemen ', { t: 'kalıcı olarak', tone: 'er', b: true }, ' silinir.', '\n', 'Silmek için parolanı yaz.']);
    const pass = w.field(oldPassword('Parola'));
    w.messageRow();
    w.onBack = () => w.done('vazgecti');
    w.buttons(
      w.button('Vazgeç', 'slate', () => w.back()),
      w.submitButton('Hesabı Sil', async () => {
        const r = await deleteAccountWith(pass.value());
        if (r.ok) w.done('silindi');
        else if (r.reason === 'taninmadi') w.done('taninmadi');
        else w.fail(r.message, r.status === 403 ? pass : undefined);
      }, 'red'),
    );
    return pass;
  });
}

let running = false;

/** Giriş akışı sürüyor (iki pencere arasında sunucu beklenirken de): menü araya başka pencere açmasın. */
export function loginBusy(): boolean {
  return running;
}

/** Seçimden sonuna dek akış; hesap tamamlandıysa true. */
async function gate(scene: Phaser.Scene, mode: Gate): Promise<GateEnd> {
  const ready = (): GateEnd => {
    showNotice(scene, 'success', 'Hesabın hazır · online masalar açık');
    return 'ok';
  };
  let note = '';
  for (;;) {
    const pending = authStatus() === 'guest' ? pendingCode() : Promise.resolve(null);
    const c = await gateWindow(mode, note);
    note = '';
    if (c === 'guest') return 'no';
    if (c === 'friends' || c === 'bots') return c;
    if (c === 'move') {
      if ((await moveFlow()) === 'moved') return 'no';
      continue;
    }
    if (c === 'linked') {
      await nickFlow();
      return ready();
    }
    if (typeof c === 'object') {
      const t = await takenWindow(c.p, c.proof);
      if (t === 'in') {
        reloadGame();
        return 'no';
      }
      if (t !== 'back') note = t.note;
      continue;
    }
    if (c === 'login') {
      const r = await loginFlow();
      if (r === 'ok') return 'no'; // oyun yeniden yükleniyor
      if (r === 'back') continue;
    }
    if (await registerFlow(pending)) return ready();
  }
}

/** 'ok' hesap hazır · 'no' vazgeçildi · hak bitti penceresinden arkadaş odası ya da botlar seçildi. */
export type GateEnd = 'ok' | 'no' | 'friends' | 'bots';

const GUEST_KEY = 'kut-misafir-uyari'; // resetProfile de siler (profile.ts)

/** Misafirin son online maç hakkı kaldı: menüde bir kez söylenecek mi (sunucu ayarı kapalıyken hep false). */
export function guestWarnDue(): boolean {
  return misafirUyarilir({ hak: guestMatches(), kayitYolu: authStatus() === 'guest' || shownProviders().length > 0, status: authStatus(), dropped: sessionDropped(), asked: read(GUEST_KEY) === '1' });
}

/** Misafir hakkı penceresi: 'warn' son hak kaldı (bir kez) · 'over' hak bitti, online maç için kayıt gerekir. */
export async function guestGate(scene: Phaser.Scene, mode: 'warn' | 'over'): Promise<GateEnd> {
  if (running) return 'no';
  running = true;
  try {
    if (mode === 'warn') write(GUEST_KEY, '1');
    return await gate(scene, mode);
  } finally {
    running = false;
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
    const ok = (await gate(scene, 'first')) === 'ok';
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
    if (movedAway()) {
      await movedWindow(); // hesap öbür tarayıcıda: burada giriş istenmez
      return false;
    }
    if (authStatus() === 'signedOut') {
      // giriş adı yoksa parolası da yoktur (yalnız Google / Apple): parola penceresi çıkmaz olurdu
      if (loginName() || !(await providerReturn())) await loginFlow(true);
      return false;
    }
    const ok = (await gate(scene, 'online')) === 'ok';
    write(ASKED_KEY, '1');
    return ok && canPlayOnline();
  } finally {
    running = false;
  }
}
