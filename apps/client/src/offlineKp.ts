import { OFFLINE_KP, type OfflineDay, type OfflineReply, trDayNum } from '@kut/core';
import { isOffline } from './net/online';

/**
 * İnternetsiz oynanan bot oyununun KP'si (K36; docs/POSTA-PLAN.md §13). Ekran yok.
 *
 * - Oyun masası KP vermeden önce `botKp` çağırır: bağlıyken tutar aynen döner, kopukken günün toplamına yazılır.
 * - Toplamlar profil yazmasına eklenir; sunucu yalnız yeni kısmı posta kutusuna yazar (tekrar gönderim eklemez).
 * - Gün, sunucu onaylayınca silinir. Eski sunucu yanıt vermez: kayıt cihazda kalır.
 */

const KEY = 'kut-offline-kp';
/** Cihazda en çok bu kadar gün durur (sunucu zaten yalnız son günleri sayar). */
const KEEP_DAYS = 14;

/** w: sunucunun bu gün için kutuya yazdığı tutar. */
interface Day extends OfflineDay {
  w: number;
}
interface Saved {
  /** Oynayan hesap; hesap henüz açılmadıysa null (ilk açılan hesaba geçer). */
  id: string | null;
  days: Day[];
}

let account: () => string | null = () => null;
export function bindOfflineKp(fn: () => string | null) {
  account = fn;
}

function load(): Saved {
  const me = account();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    // başka hesabın birikimi bu hesaba geçmez
    if (s && Array.isArray(s.days) && (s.id === null || me === null || s.id === me)) {
      return { id: me ?? s.id ?? null, days: s.days.filter((x) => x && Number.isSafeInteger(x.d) && x.kp > 0 && x.w >= 0) };
    }
  } catch {
    /* bozuk */
  }
  return { id: me, days: [] };
}

function save(s: Saved) {
  try {
    if (s.days.length) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch {
    /* depolama yok */
  }
}

const left = (x: Day) => Math.max(0, Math.min(OFFLINE_KP.day, x.kp) - x.w);

/**
 * Bot oyununda kazanılan KP. `now`: hemen verilecek tutar; `later`: internet gelince posta kutusuna düşecek tutar
 * (günlük sınır dolduysa 0). Bağlıyken { now: kp, later: 0 }. Her kazanç için bir kez, `grant`tan önce çağrılır.
 */
export function botKp(kp: number, now = Date.now()): { now: number; later: number } {
  if (!isOffline()) return { now: kp, later: 0 };
  const n = Math.floor(kp);
  if (!(n > 0)) return { now: 0, later: 0 };
  const s = load();
  const d = trDayNum(now);
  let day = s.days.find((x) => x.d === d);
  if (!day) s.days.push((day = { d, kp: 0, w: 0 }));
  const before = left(day);
  day.kp += n;
  s.days = s.days.slice(-KEEP_DAYS);
  save(s);
  return { now: 0, later: left(day) - before };
}

/** Bekleyen ödül: internet gelince posta kutusuna düşecek toplam KP. */
export function pendingOfflineKp(): number {
  return load()
    .days.sort((a, b) => b.d - a.d)
    .slice(0, OFFLINE_KP.days)
    .reduce((n, x) => n + left(x), 0);
}

// ------------------------------------------------------------------ account.ts'in çağırdıkları

/** Profil yazmasına eklenecek gün toplamları; yoksa alan hiç gitmez. */
export function offlineDays(): OfflineDay[] | undefined {
  const { days } = load();
  return days.length ? days.map(({ d, kp }) => ({ d, kp })) : undefined;
}

/** Sunucunun yanıtı; kutuya yeni KP yazıldıysa true (kutu yeniden okunur). Eski sunucuda yanıt yoktur. */
export function applyOfflineReply(raw: unknown, sent: OfflineDay[] | undefined): boolean {
  const r = raw as OfflineReply | undefined;
  if (!sent || !r || !Array.isArray(r.days) || !Array.isArray(r.done)) return false;
  const s = load();
  // gönderim sürerken o güne yeni kazanç eklendiyse gün silinmez, sonraki yazmada gider
  s.days = s.days.filter((x) => !(r.done.includes(x.d) && x.kp <= (sent.find((y) => y.d === x.d)?.kp ?? 0)));
  for (const x of s.days) x.w = r.days.find((y) => y.d === x.d)?.kp ?? x.w;
  save(s);
  return r.added > 0;
}

/** Hesap bu cihazdan çıktı / silindi. */
export function forgetOfflineKp() {
  save({ id: null, days: [] });
}
