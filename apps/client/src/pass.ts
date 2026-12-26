import { PASS, PASS_THEMES, freeReward, nextPassMonth, passMonthEnd, passMonthKey, passMonthStart, passThemeOf, type PassReward, type PassTheme, type PassView } from '@kut/core';
import { bindEkrandakiPass, profile, saveProfile, thisWeek, today, type Gain, grant } from './profile';
import { DAILY_TASKS, WEEKLY_TASKS, taskDef } from './progress';
import { applyIlk } from './ilkOdul';
import { applyParca } from './parca';

/**
 * §72 B Küt Pass (istemci). İlerleme sunucuda; burada yalnız:
 * - bot oyunlarının günlük puan toplamı (cihazda, `kut-pass-ev`) ve tamamlanan görevler → profil
 *   PUT'una `passEvents` olarak eklenir (tekrar güvenli; sunucu H1 + H2 sınırını uygular);
 * - sunucudan gelen görünümün önbelleği (menü kartı, pass ekranı);
 * - ödül alma (bağlantı gerekir) ve kazanılmış eşyaların sahipliğe eklenmesi.
 * Çevrimiçi oyunun puanını sunucu sayar; istemci eklemez.
 */

const EV_KEY = 'kut-pass-ev';
const VIEW_KEY = 'kut-pass-view';

interface LocalEvents {
  day: string;
  bot: number;
  /** Süren (ya da son biten) bot oyununun anahtarı ve kazandırdığı puan: oyun sonunda "Küt Pass +30". */
  oyun?: { k: string; n: number };
}

function loadEv(): LocalEvents {
  try {
    const v = JSON.parse(localStorage.getItem(EV_KEY) ?? 'null') as LocalEvents | null;
    if (v && v.day === today() && typeof v.bot === 'number') return v;
    if (v?.oyun) return { day: today(), bot: 0, oyun: v.oyun }; // gece yarısını geçen oyun
  } catch {
    /* bozuk */
  }
  return { day: today(), bot: 0 };
}

function loadView(): PassView | null {
  try {
    return JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null') as PassView | null;
  } catch {
    return null;
  }
}

let view: PassView | null = loadView();
const listeners = new Set<() => void>();

export function onPass(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Bot oyunundan pass puanı (el sonu / oyun sonu). Günün toplamı cihazda; sunucu sınırı uygular.
 * Dönen: bu oyunun (`oyun` anahtarı) günlük sınıra sığan toplam puanı; pass yoksa 0.
 */
export function passBotPoints(n: number, oyun = ''): number {
  if (n <= 0 || !view?.active) return 0;
  const ev = loadEv();
  const once = ev.bot;
  ev.bot = Math.min(PASS.botDayCap, ev.bot + n);
  const toplam = (ev.oyun?.k === oyun ? ev.oyun.n : 0) + ev.bot - once;
  ev.oyun = { k: oyun, n: toplam };
  try {
    localStorage.setItem(EV_KEY, JSON.stringify(ev));
  } catch {
    /* depolama yok */
  }
  return toplam;
}

/**
 * Oyun sonunda pass'in toplam puanı (gösterim). Çevrimiçi oyunun puanı (`puan`) görünüme henüz işlenmedi; bot oyununda
 * cihazda birikip sunucuya gitmemiş puan eklenir. Pass yoksa null.
 */
export function passToplam(puan: number, online: boolean): number | null {
  if (!view?.active) return null;
  return view.pts + (online ? puan : Math.max(0, loadEv().bot - (view.bot ?? 0)));
}

/** Profil PUT'una eklenen olaylar (o günün toplamı + tamamlanan görevler). Pass yoksa gönderilmez. */
export function passEvents(): Record<string, unknown> | undefined {
  if (!view?.active) return undefined;
  const p = profile();
  const done = (list: { id: string; progress: number }[]) =>
    list.filter((t) => {
      const d = taskDef(t.id);
      return !!d && t.progress >= d.target;
    }).map((t) => t.id);
  const ev = loadEv();
  return {
    day: ev.day,
    bot: ev.bot,
    tasks: p.tasks.day === today() ? done(p.tasks.daily) : [],
    week: thisWeek(),
    weeks: p.tasks.week === thisWeek() ? done(p.tasks.weekly) : [],
  };
}

/** Sunucudan gelen görünüm (GET / PUT / claim yanıtı): önbellek + eşyaları sahipliğe ekle. */
export function applyPassView(v: unknown) {
  if (!v || typeof v !== 'object' || typeof (v as PassView).m !== 'string') return;
  view = v as PassView;
  try {
    localStorage.setItem(VIEW_KEY, JSON.stringify(view));
  } catch {
    /* depolama yok */
  }
  mergePassItems();
  for (const l of listeners) l();
}

/**
 * Kazanılmış pass eşyaları sahipliğe eklenir (birleşim; başka cihazda kazanılan da gelir). Eski bir
 * istemci profili pass eşyası olmadan yazmış olsa da burada geri gelir.
 */
export function mergePassItems() {
  const items = view?.items ?? [];
  const p = profile();
  const add = items.filter((id) => !p.ownedThemes.includes(id));
  if (!add.length) return;
  p.ownedThemes.push(...add);
  saveProfile();
}

export function passState(): PassView | null {
  return view;
}

/** Alınmayı bekleyen ücretsiz kademeler. */
export function passClaimable(v: PassView | null = view): number[] {
  if (!v?.active) return [];
  const out: number[] = [];
  for (let t = 1; t <= v.tier; t++) if (!v.claimed.includes(t)) out.push(t);
  return out;
}

/** Ücretli yolda alınmayı bekleyen kademeler; `acikSay`: yol daha açılmadıysa açılınca alınacaklar. */
export function ucretliBekleyen(v: PassView | null, acikSay = false): number[] {
  if (!v?.active || !v.paid || (!v.paid.sahip && !acikSay)) return [];
  return v.paid.tiers.filter((t) => t <= v.tier && !v.paid!.claimed.includes(t));
}

/** İki yolda alınmayı bekleyen ödüller, kademe sırasıyla; iki yolda birden hazır kademe iki kez geçer. */
export const passBekleyen = (v: PassView | null): number[] => [...passClaimable(v), ...ucretliBekleyen(v)].sort((a, b) => a - b);

/** Yolda aynı anda görünen kademe; son kademe (30) sağda sabit durur, kaymaz. */
export const YOL_GORUNEN = 6;
/** Yolun en sağdaki konumu (konum: soldaki ilk görünen kademenin sırası, 0'dan). */
export const YOL_SON = PASS.tiers - 1 - YOL_GORUNEN;
export const yolKonum = (k: number) => Math.max(0, Math.min(YOL_SON, k));

/** Pass ekranı hep oyuncunun yerinde açılır: bulunduğu kademe soldan ikinci, sıradaki üçüncü sütunda. */
export const yolAcilis = (tier: number) => yolKonum(tier - 2);

/** Sıradaki kademe ve ona kalan puan; hepsi bittiyse null. */
export function passSirada(v: PassView): { tier: number; kalan: number } | null {
  if (v.tier >= PASS.tiers) return null;
  return { tier: v.tier + 1, kalan: Math.max(1, (v.tier + 1) * PASS.step - v.pts) };
}

/** Verilen konumda görünmeyen, alınmayı bekleyen kademeler (son kademe hep görünür). */
export function yolDisinda(bekleyen: readonly number[], konum: number): number[] {
  return bekleyen.filter((t) => t < PASS.tiers && (t < konum + 1 || t > konum + YOL_GORUNEN));
}

/** Ayın son 3 günü ve alınmamış ödül var: ay değişince alınmayan ödüller silinir. */
export function passUyari(v: PassView | null = view, now = Date.now()): boolean {
  return !!v?.active && v.ends > now && passDaysLeft(v, now) <= 3 && passBekleyen(v).length > 0;
}

const GOR_KEY = 'kut-pass-gor';

/** Oyuncunun ekranda en son gördüğü puan (bu ay): yol açılışta oradan bugünküne dolar. İlk açılışta 0. */
export function passGorulen(v: PassView): number {
  try {
    const g = JSON.parse(localStorage.getItem(GOR_KEY) ?? 'null') as { m?: unknown; pts?: unknown } | null;
    if (g && g.m === v.m && typeof g.pts === 'number') return Math.max(0, Math.min(v.pts, g.pts));
  } catch {
    /* bozuk */
  }
  return 0;
}

export function passGor(v: PassView) {
  try {
    localStorage.setItem(GOR_KEY, JSON.stringify({ m: v.m, pts: v.pts }));
  } catch {
    /* depolama yok */
  }
}

/** Ayın son günü, İstanbul takvimiyle (`ends` ertesi ayın 1'i 00:00). */
export const passSonGun = (v: PassView): number => new Date(v.ends + 3 * 3_600_000 - 1).getUTCDate();

/** Ayın bitmesine kalan gün (bugün dahil, en az 1). */
export function passDaysLeft(v: PassView | null = view, now = Date.now()): number {
  if (!v) return 0;
  return Math.max(1, Math.ceil((v.ends - now) / 86_400_000));
}

/**
 * Kapalı ay tanıtımı (§72 B kararı "B, kodlansın"): bu ay pass yok ve sıradaki pass bir sonraki takvim
 * ayıysa (İstanbul saati) o ay, teması ve başlamasına kalan gün (bugün dahil değil, en az 1). Daha uzaksa
 * null: "Ocak'ta başlıyor" aylarca menüde durmasın. Takvimden bakılır; hesap gerekmez.
 */
export function passTeaser(now = Date.now()): { month: string; theme: PassTheme; days: number } | null {
  const cur = passMonthKey(now);
  if (passThemeOf(cur)) return null;
  const next = nextPassMonth(cur);
  if (!next || next !== passMonthKey(passMonthEnd(cur))) return null;
  const theme = passThemeOf(next);
  if (!theme) return null;
  return { month: next, theme, days: Math.max(1, Math.ceil((passMonthStart(next) - now) / 86_400_000)) };
}

/**
 * Menü kartının türü: `pass` (açık ay, hesap var), `connect` (açık ay, hesap/görünüm yok), `teaser`
 * (kapalı ay, sıradaki pass gelecek ay), yoksa null.
 */
export function passCardKind(v: PassView | null = view, hasAccount = true, now = Date.now()): 'pass' | 'connect' | 'teaser' | null {
  if (!hasAccount || !v) return passThemeOf(passMonthKey(now)) ? 'connect' : passTeaser(now) ? 'teaser' : null;
  if (v.active) return 'pass';
  return passTeaser(now) ? 'teaser' : null;
}

export function passTheme(v: PassView | null = view) {
  return v?.theme ? (PASS_THEMES[v.theme] ?? null) : null;
}

/** Ekrandaki ayın teması: açık ayınki, takvimdeki ay ya da duyurusu çıkan gelecek ay. */
export const ekranTemasi = (now = Date.now()): PassTheme | null => passTheme() ?? passThemeOf(passMonthKey(now)) ?? passTeaser(now)?.theme ?? null;
bindEkrandakiPass(() => ekranTemasi()?.id ?? null);

export function passRewardOf(tier: number, v: PassView | null = view): PassReward | null {
  const t = passTheme(v);
  return t ? freeReward(t, tier) : null;
}

/** Bu kademede KP'nin yanında parça kutusu da var mı? Listeyi sunucu gönderir; göndermezse kutu yok. */
export const passKutulu = (tier: number, v: PassView | null = view): boolean => Array.isArray(v?.kutu) && v.kutu.includes(tier);

/** Bu ay Pass'te parça kutusu veriliyor mu? Ay değiştiyse önbellekteki geçen ayın listesi sayılmaz. */
export const passKutusuVar = (v: PassView | null = view, now = Date.now()): boolean => !!v?.active && v.m === passMonthKey(now) && !!v.kutu?.length;

/** `kutu`: kademeyle gelen, açılmayı bekleyen parça kutusunun kimliği. */
export type ClaimOutcome = { ok: true; reward: PassReward; gain: Gain | null; already: boolean; kutu?: string } | { ok: false; message: string };

type Api = (method: string, path: string, body?: unknown) => Promise<{ status: number; body: Record<string, unknown> } | null>;
let api: Api | null = null;
/** account.ts kendini bağlar (döngüsel içe aktarma olmasın). */
export function bindPassApi(fn: Api) {
  api = fn;
}

let claiming = false;

/**
 * "Al": sunucu kademeyi denetler; KP ise burada eklenir (ikinci istekte `already` → eklenmez).
 * `lane`: ücretsiz ya da ücretli yol; ücretli yolda KP yoktur.
 */
export async function claimPassTier(tier: number, lane: 'free' | 'paid' = 'free'): Promise<ClaimOutcome> {
  if (!api) return { ok: false, message: 'Bağlantı gerekli.' };
  if (claiming) return { ok: false, message: 'Bekle…' };
  claiming = true;
  try {
    const r = await api('POST', '/v1/pass/claim', { lane, tier });
    if (!r) return { ok: false, message: 'Bağlantı gerekli: internete bağlanınca al.' };
    if (r.status !== 200) return { ok: false, message: String(r.body.error ?? 'Alınamadı.') };
    const reward = r.body.reward as PassReward;
    const already = r.body.already === true;
    applyPassView(r.body.pass);
    if (r.body.parca) applyParca(r.body.parca); // kademeyle gelen kutu bekleyenlere girer
    const kutu = typeof r.body.kutu === 'string' ? r.body.kutu : undefined;
    const gain = reward.kind === 'kp' && !already ? grant(reward.kp, 0) : null;
    return { ok: true, reward, gain, already, ...(kutu ? { kutu } : {}) };
  } finally {
    claiming = false;
  }
}

/** Sunucudan güncel görünüm (pass ekranı açılınca). */
export async function refreshPass(): Promise<void> {
  if (!api) return;
  const r = await api('GET', '/v1/pass');
  if (r?.status !== 200) return;
  applyIlk(r.body.ilk);
  applyPassView(r.body.pass);
}

export type BiletSonuc = { ok: true } | { ok: false; message: string };

async function biletIste(yol: string, body: unknown): Promise<BiletSonuc> {
  const r = await api?.('POST', yol, body);
  if (!r) return { ok: false, message: 'Bağlantı gerekli: internete bağlanınca dene.' };
  if (r.status !== 200) {
    await refreshPass(); // ay değişmiş ya da bilet başka cihazda kullanılmış olabilir
    return { ok: false, message: String(r.body.error ?? 'Olmadı, biraz sonra yeniden dene.') };
  }
  applyIlk(r.body.ilk);
  applyPassView(r.body.pass);
  return { ok: true };
}

/** Hak edilen bir aylık bileti alır. */
export const biletAl = (): Promise<BiletSonuc> => biletIste('/v1/ilk/al', {});

/** Bileti kullanır: ayın ücretli yolu açılır. `ay`: oyuncunun onayladığı Pass ayı. */
export const biletKullan = (ay: string): Promise<BiletSonuc> => biletIste('/v1/ilk/kullan', { ay });

// testler: görev listeleri core'daki havuzla aynı sırada mı
export const __taskIds = { daily: DAILY_TASKS.map((t) => t.id), weekly: WEEKLY_TASKS.map((t) => t.id) };
