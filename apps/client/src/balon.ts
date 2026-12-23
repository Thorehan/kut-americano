import { parcaAcik, parcaBalon } from './parca';
import { passClaimable, passState } from './pass';
import { type SeenState, type ThemeKind, THEMES, badgesDue, profile, saveProfile } from './profile';
import { claimableCount } from './progress';

/**
 * "Yeni" balonları (N8; docs/POSTA-PLAN.md bölüm 8). Sonuç: alınacak şey varsa SAYI, yalnız yeni içerik varsa 'nokta',
 * yoksa 0. Görülenler profildeki `seen`dedir (cihazlar arası). Posta balonu posta.ts'te, arkadaşlarınki net/friends'te.
 */
export type Balon = number | 'nokta';

/** Kural metni değişince bir artırılır: herkeste Kurallar balonu yanar. */
export const RULES_VERSION = 1;

const KINDS: ThemeKind[] = ['tile', 'felt', 'back', 'frame', 'rack'];

/** Mağazada bu türün bugünkü hâli: en yeni parçanın sürümü ve rozetle açılmış parça sayısı. */
function shopNow(kind: ThemeKind): [number, number] {
  const items = THEMES.filter((t) => t.kind === kind);
  const badges = profile().badges;
  return [Math.max(0, ...items.map((t) => t.added ?? 0)), items.filter((t) => t.requires && badges.includes(t.requires)).length];
}

/**
 * Görülenler. Alanı olmayan (eski ya da yeni) oyuncuda bugünkü her şey görülmüş sayılır: düğmeler birden yanmaz.
 * Başlangıç bellekteki profile konur, sıradaki olağan kayıtla yazılır (bunun için ayrı bulut yazması yok).
 */
export function seen(): SeenState {
  const p = profile();
  const s = p.seen;
  if (s && Array.isArray(s.mail) && Array.isArray(s.hide) && s.shop) return s;
  return (p.seen = {
    mail: [],
    hide: [],
    day: p.tasks.day,
    week: p.tasks.week,
    badges: p.badges.length,
    shop: Object.fromEntries(KINDS.map((k) => [k, shopNow(k)])),
    pass: passState()?.m ?? '',
    rules: RULES_VERSION,
  });
}

export function markSeen(patch: Partial<SeenState>) {
  const s = seen();
  const next = { ...s, ...patch };
  if (JSON.stringify(next) === JSON.stringify(s)) return;
  profile().seen = next;
  saveProfile();
}

export type BalonYeri = 'gorevler' | 'rozetler' | 'magaza' | 'parca' | 'pass' | 'kurallar' | ThemeKind;

const isKind = (y: BalonYeri): y is ThemeKind => (KINDS as string[]).includes(y);

export function balon(yer: BalonYeri): Balon {
  const n = yer === 'gorevler' ? claimableCount() : yer === 'rozetler' ? badgesDue().length : yer === 'pass' ? passClaimable().length : yer === 'magaza' || yer === 'parca' ? parcaBalon() : 0;
  if (n) return n;
  const s = seen();
  const p = profile();
  const dot = (v: boolean): Balon => (v ? 'nokta' : 0);
  if (isKind(yer)) {
    const [ver, open] = shopNow(yer);
    const [v0, o0] = s.shop[yer] ?? [0, 0];
    return dot(ver > v0 || open > o0);
  }
  if (yer === 'parca') return dot(parcaAcik() && !s.parca);
  if (yer === 'magaza') return dot(KINDS.some((k) => balon(k) !== 0) || balon('parca') !== 0);
  if (yer === 'gorevler') return dot((!!s.day && p.tasks.day !== s.day) || (!!s.week && p.tasks.week !== s.week));
  if (yer === 'rozetler') return dot(p.badges.length > s.badges);
  if (yer === 'pass') return dot(!!passState()?.active && passState()!.m !== s.pass);
  return dot(RULES_VERSION > s.rules);
}

/** O ekran / alt sekme açıldı: noktası söner (sayı, ödül alınınca söner). */
export function sawBalon(yer: BalonYeri) {
  const p = profile();
  if (isKind(yer)) markSeen({ shop: { ...seen().shop, [yer]: shopNow(yer) } });
  else if (yer === 'gorevler') {
    claimableCount(); // gün değiştiyse görevler önce yenilensin
    markSeen({ day: p.tasks.day, week: p.tasks.week });
  } else if (yer === 'rozetler') markSeen({ badges: p.badges.length });
  else if (yer === 'pass') markSeen({ pass: passState()?.m ?? seen().pass });
  else if (yer === 'kurallar') markSeen({ rules: RULES_VERSION });
  else if (yer === 'parca') markSeen({ parca: true });
  // 'magaza': alt sekmeler tek tek söner
}

/** Henüz görülmemiş rozetler (Rozetler ekranında işaretlemek için; sawBalon'dan ÖNCE okunur). */
export function newBadgeIds(): string[] {
  return profile().badges.slice(seen().badges);
}
