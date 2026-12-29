import { accountId, authStatus, movePending, movedAway, sessionDropped, signInWith, tasiBasla, tasiBekliyor, tasiBitir, tasiVazgec, tasiYarim, tasindiMi } from '../account';
import { YENI, adresTarafi, aktarmaDuyuldu, aktarmaDuyurusu, eskiAdreseDon, getirBitti, getirIstendi, girisBekliyor, hesapOzeti, iphoneSimgesi, kararVerildi, ozetVar, yeniAdresAcik, yeniAdreseGec, yereliUnut, yereliYerlestir } from '../adresTasima';
import { saglayiciAdlari } from '../koruKural';
import { connection } from '../net/connection';
import { matchQueue } from '../net/matchmaking';
import { isOffline } from '../net/online';
import { levelOf, profile, today } from '../profile';
import { loadSave } from '../savegame';
import { silIstendi } from '../silBaglanti';
import { type FormWindow, type Piece, formWindow } from './formWindow';
import { providerButtons } from './koru';
import { alone, deviceLabel, guestProgress, reloadGame } from './login';
import { fmt } from './rewards';
import { drawable, linkedProviders, providerName, shownProviders } from './saglayici';

/**
 * Oyunun adresi değişti: hesabı yeni adrese taşıma pencereleri. Kurallar ve bağlantı: ../adresTasima.ts.
 * Her pencereden bulunulan adreste oynamaya devam edilir.
 */

/** Menünün verdiği bilgiler. */
export interface AdresMenu {
  /** Ekran boşalınca true; menüden çıkıldıysa çözülmez. */
  bosalinca: () => Promise<void>;
  /** Oyuncu hâlâ bu menüde mi; çıkıp dönünce yeni menü sayılır. */
  acik: () => boolean;
  /** Sayfa oda bağlantısıyla açıldı ve oda henüz açılmadı. */
  oda: boolean;
  /** Yarım botlu oyuna döner. */
  oyunaDon: () => void;
}

const SORULDU_KEY = 'kut-tasi-soruldu';
const BOY = { d: 540, t: 580 };
const al = (t: string): Piece => ({ t, tone: 'al', b: true });
const satir = (p: { level: number; kp: number; badges: number }) => [`Seviye ${p.level}`, `${fmt(p.kp)} KP`, ...(p.badges ? [`${p.badges} rozet`] : [])];
const bende = () => satir({ level: levelOf(profile().xp), kp: profile().kp, badges: profile().badges.length });

const soruldu = (): boolean => {
  try {
    return localStorage.getItem(SORULDU_KEY) === today();
  } catch {
    return false;
  }
};
let bellekte = '';
const sorulduYaz = () => {
  bellekte = today();
  try {
    localStorage.setItem(SORULDU_KEY, bellekte);
  } catch {
    /* depolama kapalı: bellekteki geçerli */
  }
};

/** Menü açılırken bu adreste yapılacak iş; yoksa null ve menü bugünkü gibi açılır. */
export function adresIsi(): ((m: AdresMenu) => Promise<void>) | null {
  const t = adresTarafi();
  if (t === 'eski') return aktarmaDuyuldu() === false ? null : eskiAdres;
  if (t === 'yeni' && !movePending() && (tasiBekliyor() || ozetVar() || girisBekliyor() || bitenYarim)) return yeniAdres;
  return null;
}

/** Süren düğme: iş bitene dek pencere kilitli, yazısı "Bekle…". */
function isDugmesi<T>(w: FormWindow<T>, yazi: string, renk: 'green' | 'slate', is: () => Promise<void>, en = 0): HTMLButtonElement {
  const b = w.button(
    yazi,
    renk,
    () => {
      w.message('');
      w.lock(true);
      b.classList.add('sol');
      w.relabel(b, 'Bekle…');
      void is().finally(() => {
        if (!w.wrap.isConnected) return;
        w.lock(false);
        b.classList.remove('sol');
        w.relabel(b, yazi);
      });
    },
    en,
  );
  return b;
}

// ------------------------------------------------------------ eski adres

let tasindiGosterildi = false;
let oncebitir = false;

/** Şu an sorulabilir mi: süren online oyun, arama, kopuk oturum ya da internetsizken araya girilmez. */
function sorulur(): boolean {
  if (iphoneSimgesi() || movePending() || movedAway() || connection.session || matchQueue.active || isOffline()) return false;
  if (tasindiMi()) return !tasindiGosterildi;
  if (!accountId() || sessionDropped() || authStatus() === 'signedOut') return false;
  // silmek isteyen önce taşımaya yönlendirilmez
  if (silIstendi(location.search)) return false;
  if (oncebitir && loadSave()) return false;
  return getirIstendi() || !(soruldu() || bellekte === today());
}

async function eskiAdres(m: AdresMenu): Promise<void> {
  if (!(await aktarmaDuyurusu()) || !m.acik() || !sorulur()) return;
  await m.bosalinca();
  if (sorulur()) await alone(() => eskiAkis(m));
}

type Gecis = 'gonderilemedi' | 'ulasilamadi' | 'tasindi';

/** Birikenler gönderilir, kod alınır, yeni adres aynı sekmede açılır. Yalnız geçilemediyse döner. */
async function gec(): Promise<Gecis> {
  if (!(await yeniAdresAcik())) return 'ulasilamadi';
  if (!tasindiMi()) {
    const r = await tasiBasla();
    if (r.ok) await yeniAdreseGec({ aktar: r.code });
    else if (r.reason === 'kayitli') await yeniAdreseGec({ giris: '1' });
    else return r.reason === 'tasindi' ? 'tasindi' : 'gonderilemedi';
  } else await yeniAdreseGec();
  return 'ulasilamadi';
}

async function eskiAkis(m: AdresMenu) {
  getirBitti();
  let son: Gecis | 'kal' | 'bitir' = 'tasindi';
  if (!tasindiMi()) {
    son = await tasindikPenceresi(m.oda);
    while (son === 'gonderilemedi' || son === 'ulasilamadi') son = await gecilemedi(son);
  }
  if (son === 'tasindi') {
    tasindiGosterildi = true;
    // silme bağlantısı hesabın durduğu adrese gider
    if (silIstendi(location.search)) await gec();
    else await hesabinOrada();
  } else if (son === 'bitir') {
    oncebitir = true;
    m.oyunaDon();
  } else sorulduYaz();
}

function tasindikPenceresi(oda: boolean): Promise<Gecis | 'kal' | 'bitir'> {
  const bagli = linkedProviders();
  const yarim = !!loadSave();
  return formWindow('Oyunumuz taşındı', BOY, (w: FormWindow<Gecis | 'kal' | 'bitir'>) => {
    w.text(['Yeni adresimiz ', al(YENI.hostname), '\n', bagli.length ? `Orada bir kez ${saglayiciAdlari(bagli.map(providerName), 'ya da')} ile gir, hesabın aynen açılır.` : `${profile().name} hesabın aynen gelir.`]);
    w.chips(bende());
    if (yarim) w.text([al('Yarım oyunun gelmez.'), ...(oda ? [] : [' Önce onu bitir, sonra geç.'])]);
    if (oda) w.text(['Geçince arkadaşının odası orada açılır.'], true);
    const git = async () => w.done(await gec());
    w.onBack = () => w.done('kal');
    if (yarim && !oda) w.buttons(isDugmesi(w, 'Yine de geç', 'slate', git, 170), w.button('Önce oyunu bitir', 'green', () => w.done('bitir')));
    else w.buttons(w.button(oda ? 'Odaya buradan gir' : 'Şimdi değil', 'slate', () => w.done('kal'), oda ? 210 : 170), isDugmesi(w, 'Yeni adrese geç', 'green', git));
  });
}

function gecilemedi(neden: 'gonderilemedi' | 'ulasilamadi'): Promise<Gecis | 'kal'> {
  return formWindow('Şu an geçilemedi', BOY, (w: FormWindow<Gecis | 'kal'>) => {
    w.text([neden === 'ulasilamadi' ? 'Yeni adres açılamadı, hesabın burada duruyor.' : 'İlerlemen gönderilemedi, hesabın burada duruyor.', '\n', 'Oynamaya devam et, sonra yeniden deneriz.']);
    w.buttons(isDugmesi(w, 'Yeniden dene', 'slate', async () => w.done(await gec()), 170), w.button('Burada oyna', 'green', () => w.done('kal')));
    w.onBack = () => w.done('kal');
  });
}

/** Hesap bu tarayıcıdan daha önce taşındı. */
function hesabinOrada(): Promise<void> {
  return formWindow<void>('Hesabın yeni adreste', BOY, (w) => {
    w.text([`${profile().name} hesabını yeni adrese taşıdın.`, '\n', 'Oradan devam et: ', al(YENI.hostname)]);
    w.messageRow();
    w.buttons(
      w.button('Kapat', 'slate', () => w.done(), 150),
      isDugmesi(w, 'Yeni adresi aç', 'green', async () => {
        await gec();
        w.message('Yeni adres şu an açılamadı, biraz sonra yeniden dene.');
      }),
    );
    w.onBack = () => w.done();
  });
}

// ------------------------------------------------------------ yeni adres

/** Yarıda kalan aktarmanın sonucu oyuncu oyundayken geldi: menüye dönünce işlenir (account.ts artık bir iş görmez). */
let bitenYarim: 'acildi' | 'bitti' | null = null;

/** Sunucu beklenirken oyuna girilirse hiçbir şey açılmaz, iş menüye dönünce baştan ele alınır. */
async function yeniAdres(m: AdresMenu): Promise<void> {
  await m.bosalinca();
  let sonra = false;
  try {
    await alone(async () => {
      const biten = bitenYarim;
      bitenYarim = null;
      if (biten) return biten === 'acildi' ? acildi() : gecersiz();
      if (tasiBekliyor() || ozetVar()) return void (sonra = (await getirAkisi(m)) === 'sonra');
      const on = (await aktarmaDuyurusu()) || aktarmaDuyuldu() === null;
      if (!m.acik()) sonra = true;
      else if (on) await girisPenceresi();
      else yereliUnut();
    });
  } finally {
    if (!sonra) kararVerildi(); // karar verilen her çıkışta: yoksa yeni oyuncuya hesap açılmaz
  }
}

interface Tasinan {
  name: string;
  had: string[];
}

/**
 * Oyuncu bu adreste taşımadan sürüyor. Yarıda kalmış aktarmada saklı anahtar UNUTULMAZ: sunucu onu almış, eskisini
 * kapatmış olabilir; hesabın tek anahtarı odur. Sonraki açılışta kaldığı yerden sürer.
 */
function vazgec() {
  if (tasiYarim()) return;
  tasiVazgec();
  yereliUnut();
}

const acildi = () => {
  yereliYerlestir();
  reloadGame();
};

async function getirAkisi(m: AdresMenu): Promise<void | 'sonra'> {
  const bagli = linkedProviders().length > 0 || authStatus() === 'registered';
  const burada = bagli ? null : guestProgress();
  for (;;) {
    // oyuncu daha önce onayladı, yanıt yarıda kaldı: burada ezilecek ilerleme yoksa sormadan sürer
    if (tasiYarim() && !burada) {
      const b = await tasiBitir();
      if (!m.acik()) {
        bitenYarim = b.ok ? 'acildi' : b.reason === 'bitti' ? 'bitti' : null;
        return 'sonra';
      }
      if (b.ok) return acildi();
      if (b.reason === 'bitti') return gecersiz();
      if (b.status === 404 || !(await yenidenDene(b.message))) return;
      continue;
    }
    const r = await ozetiBekle(m, burada, bagli);
    if (r === 'kal') return vazgec();
    if (!m.acik()) return 'sonra';
    // yarıda kalanın bilgisi artık okunamayabilir, aynı anahtarla yine açılır
    const t = r.ok ? { name: r.name, had: satir(r) } : r.reason === 'bitti' && tasiYarim() ? { name: 'Eski hesabın', had: ['Taşımayı onayladığın hesap'] } : null;
    if (t) {
      const s = await (burada ? ikiHesap(t, burada) : onay(t, bagli));
      return s === 'bitti' ? gecersiz() : s === 'kal' ? vazgec() : acildi();
    }
    if (r.ok) return;
    if (r.reason === 'bitti') return gecersiz();
    // aktarma sunucuda kapalı: hiçbir şey gösterilmez
    if (r.status === 404 || !(await yenidenDene(r.message))) return vazgec();
  }
}

/** Yanıt bu sürede gelirse bekleme penceresi hiç açılmaz. */
const BEKLEME_MS = 200;
/** Yalnız yer tutar, görünmez. */
const YER: Tasinan = { name: 'Oyuncu 00000', had: ['Seviye 1', '100 KP'] };

/** Hesabın özeti; yanıt gecikirse yerinde bekleme penceresi durur (boyu gelecek pencereninki). 'kal': beklemedi. */
async function ozetiBekle(m: AdresMenu, burada: string[] | null, bagli: boolean): Promise<Awaited<ReturnType<typeof hesapOzeti>> | 'kal'> {
  const soz = hesapOzeti();
  const hemen = await Promise.race([soz, new Promise<null>((r) => setTimeout(() => r(null), BEKLEME_MS))]);
  if (hemen || !m.acik()) return hemen ?? soz;
  const s = await formWindow<'kal' | 'geldi'>('Hesabını getir', burada ? IKI_BOY : BOY, (w) => {
    w.bekleme([al('Hesabın getiriliyor…'), '\n', 'Birkaç saniye sürebilir.'], () => (burada ? ikiHesapIci(w, YER, burada) : onayIci(w, YER, bagli)));
    const b = w.button('Bekle…', 'green', () => {});
    b.disabled = true;
    b.classList.add('sol');
    w.buttons(w.button('Şimdi değil', 'slate', () => w.done('kal'), 170), b);
    w.onBack = () => w.done('kal');
    void soz.then(() => w.done('geldi'));
  });
  return s === 'kal' ? s : soz;
}

type Sonuc = 'acildi' | 'kal' | 'bitti';

/** Hesabı burada açan düğme. Yanıt gelmezse pencere durur; aynı düğme kaldığı yerden sürdürür. */
const acDugmesi = (w: FormWindow<Sonuc>, yazi: string) =>
  isDugmesi(w, yazi, 'green', async () => {
    const r = await tasiBitir();
    if (r.ok) w.done('acildi');
    else if (r.reason === 'bitti') w.done('bitti');
    else w.message(r.reason === 'depo' ? 'Bu tarayıcı kayıt tutmuyor. Eski adreste oynamayı sürdür.' : r.message);
  });

function onayIci<T>(w: FormWindow<T>, t: Tasinan, bagli: boolean) {
  w.text([al(t.name), ' hesabı bu adreste açılsın mı?']);
  w.chips(t.had);
  w.text([`${t.name} senin hesabın değilse devam etme.`, ...(bagli ? ['\n', 'Buradaki hesabın kapanır, ona yine girebilirsin.'] : [])], true);
}

function onay(t: Tasinan, bagli: boolean): Promise<Sonuc> {
  return formWindow<Sonuc>('Hesabını getir', BOY, (w) => {
    onayIci(w, t, bagli);
    w.messageRow();
    w.buttons(w.button('Şimdi değil', 'slate', () => w.done('kal'), 170), acDugmesi(w, 'Hesabımı aç'));
    w.onBack = () => w.done('kal');
  });
}

const IKI_BOY = { d: 600, t: 620 };

function ikiHesapIci<T>(w: FormWindow<T>, t: Tasinan, burada: string[]) {
  w.text(['Bu adreste de bir ilerlemen var. İkisi ', al('birleşmez'), '.']);
  w.cards([
    [{ t: 'Buradaki', b: true }, { t: burada.join(' · ') }, { t: 'Taşırsan bu adresten kalkar', tone: 'er' }],
    [{ t: t.name, b: true }, { t: t.had.join(' · ') }, { t: 'Taşırsan burada açılır', tone: 'ok' }],
  ]);
}

function ikiHesap(t: Tasinan, burada: string[]): Promise<Sonuc> {
  return formWindow<Sonuc>('Hangi hesap kalsın?', IKI_BOY, (w) => {
    ikiHesapIci(w, t, burada);
    w.messageRow();
    w.buttons(w.button('Buradakiyle kal', 'slate', () => w.done('kal')), acDugmesi(w, `${t.name} ile devam et`));
    w.onBack = () => w.done('kal');
  });
}

async function gecersiz(): Promise<void> {
  // sunucu kesin söyledi: kod da saklı anahtar da artık geçmez
  tasiVazgec();
  yereliUnut();
  await formWindow<void>('Bağlantı geçersiz', BOY, (w) => {
    w.text(['Bağlantının süresi doldu ya da daha önce kullanıldı.', '\n', 'Eski adrese dönüp yeniden geçebilirsin.']);
    w.buttons(w.button('Kapat', 'slate', () => w.done(), 150), w.button('Eski adrese dön', 'green', eskiAdreseDon));
    w.onBack = () => w.done();
  });
}

function yenidenDene(mesaj: string): Promise<boolean> {
  return formWindow<boolean>('Hesabını getir', BOY, (w) => {
    w.text(['Hesabın şu an açılamadı.', '\n', mesaj]);
    w.buttons(w.button('Şimdi değil', 'slate', () => w.done(false), 170), w.button('Yeniden dene', 'green', () => w.done(true)));
    w.onBack = () => w.done(false);
  });
}

/** Sunucunun listesi henüz gelmediyse çizilebilen sağlayıcılar. */
const saglayicilar = () => (shownProviders().length ? shownProviders() : drawable());
const adlari = () => saglayiciAdlari(saglayicilar().map(providerName), 'ya da');

/** Google'a / Apple'a bağlı hesap yeni adreste girişle açılır. */
async function girisPenceresi(): Promise<void> {
  if (!saglayicilar().length) return;
  const burada = guestProgress();
  const girdi = await formWindow<boolean>('Hesabını getir', BOY, (w) => {
    w.text([`Bağladığın ${adlari()} hesabını seç, hesabın burada açılsın.`]);
    const b = providerButtons(
      w,
      async (p, proof) => {
        const r = await signInWith(p, proof, deviceLabel());
        if (r.ok) w.done(true);
        else w.message(r.reason === 'yok' ? `Bu ${providerName(p)} hesabına bağlı oyun hesabı yok. Bağladığın hesabı seç.` : r.message);
      },
      { list: saglayicilar() },
    );
    if (burada) w.text(['Buradaki ilerlemen o hesaba eklenmez.'], true);
    const kapat = () => !b.busy() && w.done(false);
    w.links(w.link('Vazgeç', kapat));
    w.onBack = kapat;
  });
  if (!girdi) return yereliUnut();
  yereliYerlestir();
  kararVerildi();
  reloadGame();
}

/** İlk karşılamadaki "Hesabını getir" görünsün mü. */
export const getirSatiri = (): boolean => adresTarafi() === 'yeni' && aktarmaDuyuldu() === true;

/** Aktarma bağlantısı olmadan yeni adrese gelen eski oyuncu. */
export function hesabiniGetir(): Promise<void> {
  return alone(async () => {
    const s = await formWindow<'gir' | 'eski' | 'kapat'>('Hesabını getir', BOY, (w) => {
      w.text(['Eskiden oynadığın hesap eski adresimizde duruyor.', '\n', 'Oyunu orada aç, "Yeni adrese geç"e dokun.']);
      if (saglayicilar().length) w.text([`${adlari()} hesabına bağladıysan doğrudan gir.`], true);
      w.buttons(saglayicilar().length ? w.button(`${adlari()} ile gir`, 'slate', () => w.done('gir'), 190) : w.button('Kapat', 'slate', () => w.done('kapat'), 150), w.button('Eski adresi aç', 'green', () => w.done('eski')));
      w.onBack = () => w.done('kapat');
    });
    if (s === 'eski') eskiAdreseDon();
    else if (s === 'gir') await girisPenceresi();
  });
}
