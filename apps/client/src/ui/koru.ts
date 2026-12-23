import type { AuthProvider } from '@kut/core';
import { type LoginProof, authStatus, linkProvider, sessionDropped, signInWith } from '../account';
import { KORU_SEVIYE, koruSorulur, saglayiciAdlari } from '../koruKural';
import { levelOf, profile } from '../profile';
import { type FormWindow, formWindow } from './formWindow';
import { alone, deviceLabel, guestProgress } from './login';
import { BTN_H, BTN_W, drawProvider, linkedProviders, providerName, shownProviders } from './saglayici';

/**
 * "İlerlemeni koru": misafir, hesabını Google'a (ileride Apple'a) isteğe bağlı bağlar; bağlamadan da her şeyi oynar.
 * Yeri Ayarlar → Hesap; ayrıca Seviye 5'te misafire bir kez kendiliğinden çıkar. Sunucuda sağlayıcı kapalıyken hiçbiri yok.
 */

const ASKED_KEY = 'kut-koru-soruldu'; // resetProfile de siler (profile.ts)

const asked = () => {
  try {
    return localStorage.getItem(ASKED_KEY) === '1';
  } catch {
    return true; // hatırlanamıyorsa her açılışta sorulmasın
  }
};
const markAsked = () => {
  try {
    localStorage.setItem(ASKED_KEY, '1');
  } catch {
    /* depolama kapalı */
  }
};

const names = (list: AuthProvider[], join: 've' | 'ya da') => saglayiciAdlari(list.map(providerName), join);

/**
 * Sağlayıcı düğmeleri + mesaj satırı. Hesap seçilince `use` çalışır; o sürerken `busy` true (pencere kapanmaz).
 * Olmadıysa düğme yeni belgeyle yeniden çizilir, mesaj kalır.
 */
function providerButtons(w: FormWindow<never>, use: (p: AuthProvider, proof: LoginProof) => Promise<void>, onReady = () => {}): { busy: () => boolean } {
  const box = document.createElement('div');
  box.style.cssText = `display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:${BTN_H + 4}px;width:${BTN_W}px;max-width:100%;margin:2px auto 0`;
  const line = document.createElement('span');
  line.style.color = '#a9d2cb';
  w.main.append(box);
  w.messageRow();
  let busy = false;
  let round = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const draw = async () => {
    const my = ++round;
    clearTimeout(timer);
    const live = () => my === round && w.wrap.isConnected;
    line.textContent = 'Hazırlanıyor…';
    const hosts = shownProviders().map((p) => {
      const host = document.createElement('div');
      host.style.cssText = `width:${BTN_W}px;max-width:100%;color-scheme:light`; // koyu sayfada çerçeve beyaz kutu çizmesin
      return { p, host };
    });
    box.replaceChildren(line, ...hosts.map((h) => h.host));
    const done = await Promise.all(hosts.map(({ p, host }) => drawProvider(p, host, (proof) => live() && void take(p, proof))));
    if (!live()) return;
    const ok = done.filter((d) => d.ok);
    if (!ok.length) {
      const bad = done.find((d) => !d.ok);
      w.message(bad && !bad.ok ? bad.message : 'Şu an kullanılamıyor, biraz sonra yeniden dene.');
      box.replaceChildren(
        w.link('Yeniden dene', () => {
          w.message('');
          void draw();
        }),
      );
      return;
    }
    line.remove();
    onReady();
    // belgenin süresi dolmadan düğme tazelenir
    timer = setTimeout(() => live() && !busy && void draw(), Math.max(30_000, Math.min(...ok.map((d) => d.validMs)) - 60_000));
  };
  const take = async (p: AuthProvider, proof: LoginProof) => {
    if (busy) return;
    busy = true;
    w.message('');
    line.textContent = 'Bağlanıyor…';
    box.replaceChildren(line);
    try {
      await use(p, proof);
    } finally {
      busy = false;
    }
    if (w.wrap.isConnected) void draw();
  };
  setTimeout(() => void draw(), 0); // pencere önce ekrana gelsin
  return { busy: () => busy };
}

type Ask = 'close' | 'linked' | { p: AuthProvider; proof: LoginProof };

function protectWindow(once: boolean, note: string): Promise<Ask> {
  const had = guestProgress();
  const level = levelOf(profile().xp);
  const which = names(shownProviders(), 'ya da');
  return formWindow<Ask>('İlerlemeni koru', { d: 520, t: 540 }, (w) => {
    const end = had ? ':' : '.';
    if (once) w.text([`${level === KORU_SEVIYE ? `Seviye ${level} oldun! ` : ''}${which} hesabını bağla, telefonun değişse de ilerlemen kaybolmasın${end}`]);
    else w.text([`${which} hesabını bağla. Telefonun değişirse ya da oyunu yeniden kurarsan bu hesaba geri dönersin${end}`]);
    if (had) w.chips(had);
    const b = providerButtons(
      w as unknown as FormWindow<never>,
      async (p, proof) => {
        const r = await linkProvider(p, proof);
        if (r.ok) w.done('linked');
        else if (r.reason === 'baska') w.done({ p, proof });
        // sunucunun metni "önce onu kaldır" der; tek giriş yolu kaldırılamadığı için burada söylenmez
        else w.message(r.reason === 'dolu' ? `Bu hesap başka bir ${providerName(p)} hesabına bağlı.` : r.message);
      },
      () => once && markAsked(),
    );
    if (note) w.message(note);
    const close = () => !b.busy() && w.done('close');
    if (once) w.text(['İstediğin zaman Ayarlar → Hesap bölümünden de bağlayabilirsin.'], true);
    else w.text([had ? 'Bağlamadan da her şeyi oynayabilirsin.' : `Daha önce bağladıysan aynı ${which} hesabını seç, eski hesabın açılır.`], true);
    w.links(w.link('Şimdi değil', close));
    w.onBack = close;
  });
}

/** Seçilen kimlik başka oyun hesabına bağlı: o hesaba geçilebilir; bu cihazdaki ilerleme oraya geçmez, önceden söylenir. */
function takenWindow(p: AuthProvider, proof: LoginProof): Promise<'back' | 'in' | { note: string }> {
  const had = guestProgress();
  return formWindow<'back' | 'in' | { note: string }>('Kayıtlı hesabın var', { d: 520, t: 540 }, (w) => {
    w.text([`Bu ${providerName(p)} hesabı başka bir oyun hesabına bağlı. O hesaba girebilirsin.`]);
    if (had) {
      w.text(['Bu cihazdaki ilerleme o hesaba ', { t: 'geçmez', tone: 'al', b: true }, ':']);
      w.chips(had);
    }
    w.messageRow();
    w.onBack = () => w.done('back');
    w.buttons(
      w.button('Vazgeç', 'slate', () => w.back()),
      w.submitButton('O hesaba gir', async () => {
        const r = await signInWith(p, proof, deviceLabel());
        if (r.ok) w.done('in');
        else if (r.reason === 'belge' || r.reason === 'yok') w.done({ note: r.reason === 'yok' ? 'O hesap artık bağlı değil. Yeniden seç.' : r.message });
        else w.fail(r.message);
      }),
    );
  });
}

function linkedWindow(): Promise<void> {
  const list = linkedProviders();
  return formWindow<void>('İlerlemen korunuyor', { d: 520, t: 540 }, (w) => {
    w.text([`Bu hesap ${names(list, 've')} hesabına bağlı.`]);
    w.text([`Yeni telefonda Ayarlar → Hesap → İlerlemeni koru bölümünden aynı ${names(list, 'ya da')} hesabını seç.`], true);
    w.buttons(w.button('Tamam', 'green', () => w.done()));
    w.onBack = () => w.done();
  });
}

async function flow(once: boolean): Promise<void> {
  let note = '';
  for (;;) {
    const a = await protectWindow(once, note);
    if (a === 'close') return;
    if (a === 'linked') return linkedWindow();
    const t = await takenWindow(a.p, a.proof);
    if (t === 'in') return location.reload(); // o hesabın ilerlemesiyle baştan açılır
    note = t === 'back' ? '' : t.note;
    if (t === 'back' && once) return;
  }
}

/** Ayarlar → Hesap satırı. */
export function openProtect(): Promise<void> {
  return alone(() => (linkedProviders().length ? linkedWindow() : shownProviders().length ? flow(false) : Promise.resolve()));
}

/** Seviye 5 sorusu şu an çıkmalı mı (menü bakar). */
export function protectDue(): boolean {
  return koruSorulur({ open: shownProviders().length > 0, linked: linkedProviders().length > 0, status: authStatus(), dropped: sessionDropped(), level: levelOf(profile().xp), asked: asked() });
}

export function askProtect(): Promise<void> {
  return alone(() => (protectDue() ? flow(true) : Promise.resolve()));
}

/** Parolası olmayan hesabın oturumu kapandı: bağlı sağlayıcıyla dönülür. false: burada gösterilecek düğme yok. */
export async function providerReturn(): Promise<boolean> {
  const list = shownProviders();
  if (!list.length) return false;
  const ok = await formWindow<boolean>('Yeniden giriş yap', { d: 520, t: 540 }, (w) => {
    w.text(['Bu cihazdaki oturumun kapandı. Hesabın ve ilerlemen duruyor.', '\n', `Bağladığın ${names(list, 'ya da')} hesabını seç.`]);
    const b = providerButtons(w as unknown as FormWindow<never>, async (p, proof) => {
      const r = await signInWith(p, proof, deviceLabel());
      if (r.ok) w.done(true);
      else w.message(r.reason === 'yok' ? `Bu ${providerName(p)} hesabına bağlı oyun hesabı yok. Bağladığın hesabı seç.` : r.message);
    });
    const close = () => !b.busy() && w.done(false);
    w.links(w.link('Vazgeç', close));
    w.onBack = close;
  });
  if (ok) location.reload();
  return true;
}
