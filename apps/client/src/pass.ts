import { PASS, PASS_THEMES, freeReward, type PassReward, type PassView } from '@kut/core';
import { profile, saveProfile, thisWeek, today, type Gain, grant } from './profile';
import { DAILY_TASKS, WEEKLY_TASKS, taskDef } from './progress';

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
}

function loadEv(): LocalEvents {
  try {
    const v = JSON.parse(localStorage.getItem(EV_KEY) ?? 'null') as LocalEvents | null;
    if (v && v.day === today() && typeof v.bot === 'number') return v;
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

/** Bot oyunundan pass puanı (el sonu / oyun sonu). Günün toplamı cihazda; sunucu sınırı uygular. */
export function passBotPoints(n: number) {
  if (n <= 0 || !view?.active) return;
  const ev = loadEv();
  ev.bot = Math.min(PASS.botDayCap, ev.bot + n);
  try {
    localStorage.setItem(EV_KEY, JSON.stringify(ev));
  } catch {
    /* depolama yok */
  }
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

/** Ayın bitmesine kalan gün (bugün dahil, en az 1). */
export function passDaysLeft(v: PassView | null = view, now = Date.now()): number {
  if (!v) return 0;
  return Math.max(1, Math.ceil((v.ends - now) / 86_400_000));
}

export function passTheme(v: PassView | null = view) {
  return v?.theme ? (PASS_THEMES[v.theme] ?? null) : null;
}

export function passRewardOf(tier: number, v: PassView | null = view): PassReward | null {
  const t = passTheme(v);
  return t ? freeReward(t, tier) : null;
}

export type ClaimOutcome = { ok: true; reward: PassReward; gain: Gain | null; already: boolean } | { ok: false; message: string };

type Api = (method: string, path: string, body?: unknown) => Promise<{ status: number; body: Record<string, unknown> } | null>;
let api: Api | null = null;
/** account.ts kendini bağlar (döngüsel içe aktarma olmasın). */
export function bindPassApi(fn: Api) {
  api = fn;
}

let claiming = false;

/** "Al": sunucu kademeyi denetler; KP ise burada eklenir (ikinci istekte `already` → eklenmez). */
export async function claimPassTier(tier: number): Promise<ClaimOutcome> {
  if (!api) return { ok: false, message: 'Bağlantı gerekli.' };
  if (claiming) return { ok: false, message: 'Bekle…' };
  claiming = true;
  try {
    const r = await api('POST', '/v1/pass/claim', { lane: 'free', tier });
    if (!r) return { ok: false, message: 'Bağlantı gerekli — internete bağlanınca al.' };
    if (r.status !== 200) return { ok: false, message: String(r.body.error ?? 'Alınamadı.') };
    const reward = r.body.reward as PassReward;
    const already = r.body.already === true;
    applyPassView(r.body.pass);
    const gain = reward.kind === 'kp' && !already ? grant(reward.kp, 0) : null;
    return { ok: true, reward, gain, already };
  } finally {
    claiming = false;
  }
}

/** Sunucudan güncel görünüm (pass ekranı açılınca). */
export async function refreshPass(): Promise<void> {
  if (!api) return;
  const r = await api('GET', '/v1/pass');
  if (r?.status === 200) applyPassView(r.body.pass);
}

// testler: görev listeleri core'daki havuzla aynı sırada mı
export const __taskIds = { daily: DAILY_TASKS.map((t) => t.id), weekly: WEEKLY_TASKS.map((t) => t.id) };
