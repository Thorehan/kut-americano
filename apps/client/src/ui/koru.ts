import type { AuthProvider } from '@kut/core';
import { type AuthResult, type LoginProof, authStatus, guestMatches, linkProvider, sessionDropped, signInWith } from '../account';
import { KORU_SEVIYE, koruSorulur, saglayiciAdlari } from '../koruKural';
import { levelOf, profile } from '../profile';
import { type FormWindow, formWindow } from './formWindow';
import { alone, deviceLabel, guestProgress } from './login';
import { BTN_W, drawProvider, linkedProviders, providerName, shownProviders } from './saglayici';
import { canMove, inApp, moveFlow } from './tasima';

/**
 * "İlerlemeni koru": misafir, hesabını Google'a (ileride Apple'a) isteğe bağlı bağlar (misafir maç hakkı: login.ts).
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
 * `row`: giriş pencerelerindeki yerleşim (iki düğme yan yana); `ownMessage` false: pencerenin mesaj satırı zaten var.
 * `move`: "tarayıcıda devam et" (hesap taşınabiliyorsa verilir). Uygulama içindeki sayfada düğmenin yerine geçer
 * (`minor`: pencerenin asıl düğmesi başkaysa satır olarak), öbür tarayıcılarda altındaki yedek satırdır (`spare` false: satırı pencere koyar).
 * `away`: uygulama içinde taşınacak hesap da yoksa söylenen.
 */
export function providerButtons<T>(
  w: FormWindow<T>,
  use: (p: AuthProvider, proof: LoginProof) => Promise<void>,
  { onReady = () => {}, list = shownProviders(), row = false, ownMessage = true, move, minor = false, spare = true, away = "Oyunu Chrome'da ya da Safari'de aç." }: { onReady?: () => void; list?: AuthProvider[]; row?: boolean; ownMessage?: boolean; move?: () => void; minor?: boolean; spare?: boolean; away?: string } = {},
): { busy: () => boolean } {
  if (inApp()) {
    const which = names(list, 'ya da');
    if (move && minor) w.links(w.link(`${which} için tarayıcıda devam et`, move));
    else if (move) w.buttons(w.button('Tarayıcıda devam et', 'green', move));
    if (!move || !minor) w.text([`${which} bu uygulamanın içinde açılmıyor.${move ? '' : ` ${away}`}`], true);
    if (ownMessage) w.messageRow();
    onReady();
    return { busy: () => false };
  }
  const box = document.createElement('div');
  const side = row && list.length > 1;
  box.className = side ? 'sagl yatay' : 'sagl';
  if (!side) box.style.width = `${BTN_W}px`;
  const line = document.createElement('span');
  line.style.color = '#a9d2cb';
  w.main.append(box);
  if (move && spare) {
    const p = document.createElement('p');
    p.className = 'yedek';
    p.append(`${names(list, 'ya da')} açılmıyor mu? `, w.link('Tarayıcıda devam et', move));
    w.main.append(p);
  }
  if (ownMessage) w.messageRow();
  let busy = false;
  let round = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const draw = async () => {
    const my = ++round;
    clearTimeout(timer);
    const live = () => my === round && w.wrap.isConnected;
    line.textContent = 'Hazırlanıyor…';
    const width = side ? Math.floor((w.main.clientWidth - 14 * (list.length - 1)) / list.length) : BTN_W;
    const hosts = list.map((p) => {
      const host = document.createElement('div');
      host.style.cssText = `width:${width}px;max-width:100%;color-scheme:light`; // koyu sayfada çerçeve beyaz kutu çizmesin
      return { p, host };
    });
    box.replaceChildren(line, ...hosts.map((h) => h.host));
    const done = await Promise.all(hosts.map(({ p, host }) => drawProvider(p, host, width, (proof) => live() && void take(p, proof))));
    if (!live()) return;
    const ok = done.filter((d) => d.ok);
    box.style.minHeight = ok.length ? '' : '24px'; // düğme yoksa yeri de kalmaz: uyarı küçük telefonda sığsın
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
    if (busy || w.locked) return;
    busy = true;
    w.lock(true);
    w.message('');
    line.textContent = 'Bağlanıyor…';
    box.replaceChildren(line);
    try {
      await use(p, proof);
    } finally {
      busy = false;
      w.lock(false);
    }
    if (w.wrap.isConnected) void draw();
  };
  setTimeout(() => void draw(), 0); // pencere önce ekrana gelsin
  return { busy: () => busy };
}

/** Yedek satırın kısa hâli: pencerede yer yoksa alttaki bağlantıların sırasına girer. */
export function spareLink<T>(w: FormWindow<T>, list: AuthProvider[], move: (() => void) | undefined): HTMLButtonElement[] {
  return move && list.length && !inApp() ? [w.link(`${names(list, 'ya da')} açılmıyor mu?`, move)] : [];
}

/** Bağlama denemesi: 'linked' · başka hesaba bağlı kimlik (o hesaba girilebilir) · hata metni. */
export type LinkEnd = 'linked' | Taken | { error: string };
export interface Taken {
  p: AuthProvider;
  proof: LoginProof;
}

export async function tryLink(p: AuthProvider, proof: LoginProof): Promise<LinkEnd> {
  const r: AuthResult = await linkProvider(p, proof);
  if (r.ok) return 'linked';
  if (r.reason === 'baska') return { p, proof };
  // sunucunun metni "önce onu kaldır" der; tek giriş yolu kaldırılamadığı için burada söylenmez
  return { error: r.reason === 'dolu' ? `Bu hesap başka bir ${providerName(p)} hesabına bağlı.` : r.message };
}

type Ask = 'close' | 'linked' | 'move' | Taken;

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
      w,
      async (p, proof) => {
        const r = await tryLink(p, proof);
        if (typeof r === 'object' && 'error' in r) w.message(r.error);
        else w.done(r);
      },
      { onReady: () => once && markAsked(), move: canMove() ? () => w.done('move') : undefined },
    );
    if (note) w.message(note);
    const close = () => !b.busy() && w.done('close');
    if (once) w.text(['İstediğin zaman Ayarlar → Hesap bölümünden de bağlayabilirsin.'], true);
    else w.text([had ? (guestMatches() ? 'Bağlamadan botlarla ve arkadaşlarınla oynayabilirsin.' : 'Bağlamadan da her şeyi oynayabilirsin.') : `Daha önce bağladıysan aynı ${which} hesabını seç, eski hesabın açılır.`], true);
    w.links(w.link('Şimdi değil', close));
    w.onBack = close;
  });
}

/** Seçilen kimlik başka oyun hesabına bağlı: o hesaba geçilebilir; bu cihazdaki ilerleme oraya geçmez, önceden söylenir. */
export function takenWindow(p: AuthProvider, proof: LoginProof): Promise<'back' | 'in' | { note: string }> {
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
    if (a === 'move') {
      if ((await moveFlow()) === 'moved') return;
      note = '';
      continue;
    }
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
export async function providerReturn(list = shownProviders()): Promise<boolean> {
  if (!list.length) return false;
  const ok = await formWindow<boolean>('Yeniden giriş yap', { d: 520, t: 540 }, (w) => {
    w.text(['Bu cihazdaki oturumun kapandı. Hesabın ve ilerlemen duruyor.', '\n', `Bağladığın ${names(list, 'ya da')} hesabını seç.`]);
    const b = providerButtons(
      w,
      async (p, proof) => {
        const r = await signInWith(p, proof, deviceLabel());
        if (r.ok) w.done(true);
        else w.message(r.reason === 'yok' ? `Bu ${providerName(p)} hesabına bağlı oyun hesabı yok. Bağladığın hesabı seç.` : r.message);
      },
      { list },
    );
    const close = () => !b.busy() && w.done(false);
    w.links(w.link('Vazgeç', close));
    w.onBack = close;
  });
  if (ok) location.reload();
  return true;
}
