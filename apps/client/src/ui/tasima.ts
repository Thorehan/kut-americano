import { type AuthResult, type LoginProof, authStatus, dropMove, finishMove, moveInfo, movePending, movedAway, onAuthState, refreshAccount, sessionDropped, signInWith, startMove } from '../account';
import { saglayiciAdlari, uygulamaIci } from '../koruKural';
import { type FormWindow, formWindow } from './formWindow';
import { type Taken, providerButtons, providerReturn } from './koru';
import { alone, deviceLabel, guestProgress, reloadGame } from './login';
import { fmt } from './rewards';
import { drawable, linkedProviders, providerName, shownProviders } from './saglayici';

/**
 * "Tarayıcıda devam et": Google, uygulamaların (Instagram, TikTok…) içindeki sayfada açılmaz. Misafir bir bağlantıyla
 * aynı hesabı kendi tarayıcısında sürdürür ve orada bağlar. İlk tarayıcı: moveFlow · öbür tarayıcı: moveArrived.
 * Yalnız sağlayıcı açıkken görünür.
 */

/** Oyun bir uygulamanın içindeki sayfada mı açıldı. */
export const inApp = () => uygulamaIci(navigator.userAgent);

/** Bu cihazdaki misafir hesabı başka tarayıcıya taşınabilir mi. */
export function canMove(): boolean {
  const s = authStatus();
  return (s === 'off' || s === 'guest') && !sessionDropped() && shownProviders().length > 0 && !linkedProviders().length;
}

/** Bu tarayıcıda bağlanan sağlayıcılar; sunucunun listesi henüz gelmediyse çizilebilenler (kapalıysa düğme yerine neden yazar). */
const targets = () => (shownProviders().length ? shownProviders() : drawable());
const which = () => saglayiciAdlari(targets().map(providerName), 'ya da');

// ------------------------------------------------------------ ilk tarayıcı

type LinkState = 'load' | 'fail' | 'ready' | 'copied' | 'manual' | 'late';

async function copyText(input: HTMLInputElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(input.value);
    return true;
  } catch {
    input.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }
}

/** Bağlantı penceresi. 'moved': hesap o sırada öbür tarayıcıda açıldı. */
async function linkWindow(): Promise<'back' | 'moved'> {
  const off: (() => void)[] = [];
  const end = await formWindow<'back' | 'moved'>('Tarayıcıda devam et', { d: 520, t: 560 }, (w) => {
    const line = w.text([' ']);
    const adr = w.address();
    const close = w.button('Vazgeç', 'slate', () => w.back(), 130);
    const go = w.button('Bağlantıyı kopyala', 'green', () => void act());
    w.buttons(close, go);
    const foot = w.text([' '], true);
    w.onBack = () => w.done('back');

    let st: LinkState = 'load';
    let until = 0;
    let mins = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const paint = (next: LinkState, error = '') => {
      st = next;
      const url = next !== 'fail' && next !== 'late';
      (adr.parentElement as HTMLElement).style.display = url ? '' : 'none';
      go.classList.toggle('sol', next === 'load');
      if (next === 'copied') w.retext(line, [{ t: 'Kopyalandı ✓', tone: 'ok', b: true }, " Chrome'u ya da Safari'yi aç, adres satırına yapıştır."]);
      else if (next === 'manual') w.retext(line, [{ t: 'Kopyalanamadı.', tone: 'al', b: true }, ' Adrese basılı tut, tümünü seçip kopyala.']);
      else if (next === 'fail') w.retext(line, [{ t: error, tone: 'er' }]);
      else if (next === 'late') w.retext(line, ['Bağlantının süresi doldu.']);
      else w.retext(line, [`Bağlantıyı kopyala, tarayıcında aç, ${which()} ile bağla.`]);
      w.retext(foot, [next === 'fail' || next === 'late' ? '' : `${mins ? `${mins} dakika geçerli. ` : ''}Kimseyle paylaşma.`]);
      w.relabel(close, next === 'copied' ? 'Kapat' : 'Vazgeç');
      w.relabel(go, next === 'copied' ? 'Yeniden kopyala' : next === 'fail' || next === 'manual' ? 'Yeniden dene' : next === 'late' ? 'Yeni bağlantı al' : 'Bağlantıyı kopyala');
    };
    const load = async () => {
      adr.value = 'Hazırlanıyor…';
      clearTimeout(timer);
      paint('load');
      const r = await startMove();
      if (!w.wrap.isConnected) return;
      if (!r.ok) return movedAway() ? w.done('moved') : paint('fail', r.message);
      adr.value = r.url;
      until = Date.now() + r.validMs;
      mins = Math.floor(r.validMs / 60_000);
      timer = setTimeout(() => paint('late'), r.validMs);
      paint('ready');
    };
    const act = async () => {
      if (st === 'load') return;
      if (st === 'fail' || st === 'late') return load();
      if (Date.now() >= until) return paint('late');
      const ok = await copyText(adr);
      if (!w.wrap.isConnected) return;
      paint(ok ? 'copied' : 'manual');
      if (!ok) adr.select();
    };

    // oyuncu öbür tarayıcıdan dönünce: hesap taşındıysa pencere bunu söyler
    const look = () => void (document.visibilityState === 'visible' && st !== 'load' && refreshAccount());
    window.addEventListener('focus', look);
    document.addEventListener('visibilitychange', look);
    off.push(
      onAuthState(() => movedAway() && w.done('moved')),
      () => window.removeEventListener('focus', look),
      () => document.removeEventListener('visibilitychange', look),
      () => clearTimeout(timer),
    );
    setTimeout(() => void load(), 0); // pencere önce ekrana gelsin
  });
  off.forEach((fn) => fn());
  return end;
}

/** "Tarayıcıda devam et". 'back': oyuncu vazgeçti, geldiği pencereye dönülür. */
export async function moveFlow(): Promise<'back' | 'moved'> {
  const r = await linkWindow();
  if (r === 'moved') await movedWindow();
  return r;
}

/** Bu tarayıcıdaki hesap öbür tarayıcıda açıldı. Buradan da girilebilir (uygulama içinde değilse). */
export async function movedWindow(): Promise<void> {
  const again = await formWindow<boolean>('Hesabın tarayıcında', { d: 520, t: 560 }, (w) => {
    w.text(['Hesabın tarayıcında açık. Oradan devam et.']);
    w.buttons(w.button('Tamam', 'green', () => w.done(false)));
    if (!inApp() && targets().length) w.links(w.link('Bu tarayıcıda giriş yap', () => w.done(true)));
    w.onBack = () => w.done(false);
  });
  if (again) await providerReturn(targets());
}

// ------------------------------------------------------------ öbür tarayıcı

interface Mover {
  name: string;
  /** "Seviye 6", "3.450 KP", "2 rozet" */
  had: string[];
}

/** Bağlantının hesabı; süresi dolduysa ya da vazgeçildiyse null. */
async function arrived(live: () => boolean): Promise<Mover | null> {
  for (;;) {
    const r = await moveInfo();
    if (!live()) return null; // oyuncu menüden çıktı: kod durur, dönüşte yine sorulur
    if (r.ok) return { name: r.name, had: [`Seviye ${r.level}`, `${fmt(r.kp)} KP`, ...(r.badges ? [`${r.badges} rozet`] : [])] };
    if (r.reason === 'bitti') {
      await lateWindow();
      return null;
    }
    // giriş yolu sunucuda kapalı: hiçbir şey gösterilmez
    const again = r.status !== 404 && (await formWindow<boolean>('Hesabını sürdür', { d: 520, t: 560 }, (w) => {
      w.text(['Bağlantı açılamadı.', '\n', r.message]);
      w.buttons(w.button('Vazgeç', 'slate', () => w.done(false)), w.button('Yeniden dene', 'green', () => w.done(true)));
      w.onBack = () => w.done(false);
    }));
    if (!again) {
      dropMove();
      return null;
    }
  }
}

function lateWindow(): Promise<void> {
  return formWindow<void>('Bağlantı geçersiz', { d: 520, t: 560 }, (w) => {
    w.text(['Bağlantının süresi doldu ya da daha önce kullanıldı.', '\n', 'İlk tarayıcıdan yenisini al.']);
    w.buttons(w.button('Tamam', 'green', () => w.done()));
    w.onBack = () => w.done();
  });
}

/** Bu tarayıcıdaki misafir ilerlemesi birleşmez, önceden söylenir. */
function replaceWindow(m: Mover, here: string[]): Promise<boolean> {
  return formWindow<boolean>('Bu tarayıcıdaki ilerleme', { d: 600, t: 620 }, (w) => {
    w.text(['Buradaki misafir ilerlemesi ', { t: m.name, tone: 'al', b: true }, ' hesabına ', { t: 'eklenmez', tone: 'al', b: true }, '.']);
    w.cards([
      [{ t: 'Bu tarayıcıda şimdi', b: true }, { t: here.join(' · ') }, { t: 'Bu tarayıcıdan kalkar', tone: 'er' }],
      [{ t: m.name, b: true }, { t: m.had.join(' · ') }, { t: 'Bu tarayıcıda açılır', tone: 'ok' }],
    ]);
    w.buttons(w.button('Vazgeç', 'slate', () => w.done(false)), w.button(`${m.name} ile devam et`, 'green', () => w.done(true)));
    w.onBack = () => w.done(false);
  });
}

type Approve = 'in' | 'back' | 'gone' | 'lost' | Taken;

function approveWindow(m: Mover, note: string, own: boolean): Promise<Approve> {
  return formWindow<Approve>('Hesabını sürdür', { d: 520, t: 560 }, (w) => {
    w.text([{ t: m.name, tone: 'al', b: true }, ' hesabını bu tarayıcıda sürdür.', '\n', `${which()} hesabına bağlanacak, öbür tarayıcıdaki oturum kapanacak.`]);
    w.chips(m.had);
    const b = providerButtons(
      w,
      async (p, proof) => {
        const r = await finishMove(p, proof, deviceLabel());
        if (r.ok) w.done('in');
        else if (r.reason === 'baska') w.done({ p, proof });
        else if (r.reason === 'bitti') w.done('gone');
        // yanıt gelmedi ya da hesap bağlandı ama inemedi: artık aynı kimlikle giriş gerekir
        else if (r.status === 0 || !movePending()) w.done('lost');
        else w.message(r.message);
      },
      { list: targets(), away: "Bağlantıyı Chrome'da ya da Safari'de aç." },
    );
    if (note) w.message(note);
    w.text([`${m.name} senin hesabın değilse devam etme.`, ...(own ? ['\n', 'Bu tarayıcıdaki hesabın kapanır, ona yine girebilirsin.'] : [])], true);
    leave(w, b.busy, 'back');
  });
}

const leave = <T>(w: FormWindow<T>, busy: () => boolean, v: T) => {
  const close = () => !busy() && w.done(v);
  w.links(w.link('Vazgeç', close));
  w.onBack = close;
};

/** Seçilen kimlik başka oyun hesabına bağlı. 'back': başka kimlik seçilecek · 'stop': vazgeçildi. */
function otherWindow(m: Mover, t: Taken): Promise<'in' | 'back' | 'stop' | { note: string }> {
  return formWindow<'in' | 'back' | 'stop' | { note: string }>('Kayıtlı hesabın var', { d: 520, t: 560 }, (w) => {
    w.text([`Bu ${providerName(t.p)} hesabı başka bir oyun hesabına bağlı.`, '\n', 'O hesaba girersen ', { t: m.name, tone: 'al', b: true }, ' hesabının ilerlemesi oraya ', { t: 'geçmez', tone: 'al', b: true }, '.']);
    w.messageRow();
    w.buttons(
      w.button(`Başka ${providerName(t.p)} seç`, 'slate', () => w.done('back')),
      w.submitButton('O hesaba gir', async () => {
        const r = await signInWith(t.p, t.proof, deviceLabel());
        if (r.ok) w.done('in');
        else if (r.reason === 'belge' || r.reason === 'yok') w.done({ note: r.reason === 'yok' ? 'O hesap artık bağlı değil. Yeniden seç.' : r.message });
        else w.fail(r.message);
      }),
    );
    leave(w, () => w.locked, 'stop');
  });
}

/** finishMove'un yanıtı gelmedi: hesap bağlanmış olabilir, aynı kimlikle girilir. */
function lostWindow(): Promise<'in' | 'back' | { note: string }> {
  return formWindow<'in' | 'back' | { note: string }>('Hesabını sürdür', { d: 520, t: 560 }, (w) => {
    w.text(['Yanıt gelmedi ama hesabın bağlanmış olabilir.', '\n', `Aynı ${which()} hesabını yeniden seç.`]);
    const b = providerButtons(
      w,
      async (p, proof: LoginProof) => {
        const r: AuthResult = await signInWith(p, proof, deviceLabel());
        if (r.ok) w.done('in');
        else if (r.reason === 'yok' && movePending()) w.done({ note: 'Hesap bağlanmamış. Yeniden dene.' });
        else w.message(r.message);
      },
      { list: targets() },
    );
    leave(w, b.busy, 'back');
  });
}

/** Sayfa bağlantıyla açıldıysa (movePending) onay ekranı; öbür açılış pencereleri bunu bekler. `live`: menü hâlâ açık mı. */
export function moveArrived(live: () => boolean): Promise<void> {
  return alone(async () => {
    const m = await arrived(live);
    if (!m) return;
    // bağlı hesap sunucuda durur ve yine girilebilir; yalnız misafirin ilerlemesi kalkar
    const own = linkedProviders().length > 0 || authStatus() === 'registered';
    const here = own ? null : guestProgress();
    if (here && !(await replaceWindow(m, here))) return dropMove();
    let note = '';
    for (;;) {
      const a = await approveWindow(m, note, own);
      note = '';
      if (a === 'gone') return lateWindow();
      const r = a === 'lost' ? await lostWindow() : typeof a === 'object' ? await otherWindow(m, a) : a;
      if (r === 'in') {
        dropMove();
        return reloadGame();
      }
      if (typeof r === 'object') note = r.note;
      else if (r === 'stop' || typeof a !== 'object') return dropMove();
    }
  });
}
