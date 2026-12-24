import type { AccountRecord, ApiResult } from './account';
import type { PlayerCard } from './game';
import { type PassReward, PASS_THEMES, PAID_SET_TIERS, isPaidPassItem, paidReward, passOf, passThemeOf, tierOf } from './pass';
import { isTesterRecord } from './spectate';

/**
 * Küt Pass'in ücretli yolu: sahiplik kaydı, ödül alma ve eşya denetimi (sunucu).
 *
 * İlke: ücretli eşyanın tek kaynağı hesap kaydıdır (`paidPass` → `passItems`). Cihazın gönderdiği profil ya da
 * oyuncu kartı ücretli eşya için hiçbir zaman hak doğurmaz.
 *
 * Ödeme bağlı değildir: kaydı bugün test aracı ve ilk oyuncu ödülünün bileti yazar (`ucretliVer`). UCRETLI_PASS ayarı yoksa uç, alan ve
 * denetim yoktur; her şey ayardan önceki gibi çalışır.
 */

/** acik: herkes görür · test: yalnız test oyuncuları · dur: yalnız kaydı olanlar, yeni kayıt yok. */
export type UcretliAyar = 'acik' | 'test' | 'dur';

export interface UcretliEnv {
  /** '1' açar · 'test' yalnız test oyuncularına · 'dur' yalnız sahiplerine. Başka her değer: özellik yok. */
  UCRETLI_PASS?: string;
}

export const ucretliAyarOf = (env: UcretliEnv): UcretliAyar | null => (env.UCRETLI_PASS === '1' ? 'acik' : env.UCRETLI_PASS === 'test' || env.UCRETLI_PASS === 'dur' ? env.UCRETLI_PASS : null);

export const CAP_UCRETLI = 'ucretliPass';
/** `/v1/surum` listesine: yalnız test oyuncularına açıkken yazılmaz. */
export const ucretliCaps = (a: UcretliAyar | null): string[] => (!a || a === 'test' ? [] : [CAP_UCRETLI]);

/** Kaydı ne verdi. bilet: ilk oyuncu ödülü (ilkOdul.ts). Mağaza doğrulaması bağlanınca kendi türünü ekler. */
export type UcretliKaynak = 'test' | 'bilet';

/** Bir Pass ayının ücretli yolu. */
export interface UcretliKayit {
  k: UcretliKaynak;
  at: number;
  /** Ücretli yolda alınan kademeler: ücretsiz yolun `claimed` listesinden ayrıdır. */
  al: number[];
  /** Geri alındığı an: yol kapanır, bu ayın ücretli eşyaları kalkar. */
  iade?: number;
}

/** Pass ayı ("2027-01") → kayıt. */
export type UcretliPassData = Record<string, UcretliKayit>;

/** Yol bu hesaba görünür mü. */
export const ucretliAcik = (rec: AccountRecord, a: UcretliAyar | null): boolean => !!a && (a === 'acik' || (a === 'dur' ? !!rec.paidPass : isTesterRecord(rec)));

/** O ayın geçerli kaydı (geri alınmışsa yok). */
export function ucretliKayit(rec: AccountRecord, ay: string): UcretliKayit | undefined {
  const k = rec.paidPass?.[ay];
  return k && !k.iade ? k : undefined;
}

/** İçeriği hazır, alınabilen ücretli kademeler. */
export const UCRETLI_KADEMELER: readonly number[] = Object.keys(PAID_SET_TIERS).map(Number).sort((a, b) => a - b);

export interface UcretliView {
  /** Bu ayın ücretli yolu bu hesapta mı. */
  sahip: boolean;
  claimed: number[];
  /** Alınabilen kademeler; ücretli yolun öbür kademelerinin içeriği henüz yok. */
  tiers: readonly number[];
}

/** Pass görünümüne eklenen alan; pass olmayan ayda ya da yol görünmüyorsa yok. */
export function ucretliView(rec: AccountRecord, a: UcretliAyar | null, now: number): UcretliView | undefined {
  const { m } = passOf(rec.pass, now);
  if (!ucretliAcik(rec, a) || !passThemeOf(m)) return undefined;
  const k = ucretliKayit(rec, m);
  return { sahip: !!k, claimed: k?.al ?? [], tiers: UCRETLI_KADEMELER };
}

type AlSonuc = { ok: true; rec: AccountRecord; reward: PassReward; already?: boolean } | { ok: false; status: number; error: string };

/** Ücretli yolda bir kademenin ödülünü al. Ücretsiz yolun alınmış kademelerine bakılmaz, dokunulmaz. */
export function ucretliAl(rec: AccountRecord, tier: unknown, now: number): AlSonuc {
  const p = passOf(rec.pass, now);
  const theme = passThemeOf(p.m);
  if (!theme) return { ok: false, status: 404, error: 'Bu ay pass yok.' };
  const k = ucretliKayit(rec, p.m);
  if (!k) return { ok: false, status: 403, error: 'Bu ödül ücretli yolda.' };
  if (typeof tier !== 'number' || !Number.isInteger(tier)) return { ok: false, status: 400, error: 'Geçersiz kademe.' };
  const reward = paidReward(tier, theme);
  if (!UCRETLI_KADEMELER.includes(tier) || reward.kind !== 'paid' || !reward.item) return { ok: false, status: 409, error: 'Bu kademenin ödülü henüz hazır değil.' };
  if (k.al.includes(tier)) return { ok: true, rec, reward, already: true };
  if (tierOf(p.pts) < tier) return { ok: false, status: 403, error: 'Bu kademeye daha ulaşmadın.' };
  const next: AccountRecord = {
    ...rec,
    paidPass: { ...rec.paidPass, [p.m]: { ...k, al: [...k.al, tier].sort((a, b) => a - b) } },
    passItems: [...new Set([...(rec.passItems ?? []), reward.item])],
  };
  return { ok: true, rec: next, reward };
}

/** O aya ücretli yol verir. Geçerli kayıt varsa değişmez; geri alınmış ay baştan başlar. */
export function ucretliVer(rec: AccountRecord, ay: string, k: UcretliKaynak, now: number): AccountRecord {
  return ucretliKayit(rec, ay) ? rec : { ...rec, paidPass: { ...rec.paidPass, [ay]: { k, at: now, al: [] } } };
}

/** Kayıttaki geçerli ayların kazandırdığı ücretli eşyalar. */
function kazanilan(data: UcretliPassData): Set<string> {
  const out = new Set<string>();
  for (const [ay, k] of Object.entries(data)) {
    const theme = k.iade ? null : passThemeOf(ay);
    for (const t of theme ? k.al : []) out.add(theme!.paid.set[PAID_SET_TIERS[t]]);
  }
  return out;
}

/**
 * Ayın ücretli yolunu geri alır: eşyaları kalkar. Aynı eşya başka geçerli bir ayda da kazanıldıysa kalır;
 * ücretsiz yolun ödüllerine dokunulmaz.
 */
export function ucretliGeriAl(rec: AccountRecord, ay: string, now: number): AccountRecord {
  const k = ucretliKayit(rec, ay);
  if (!k) return rec;
  const paidPass = { ...rec.paidPass, [ay]: { ...k, iade: now } };
  const kalan = kazanilan(paidPass);
  return { ...rec, paidPass, passItems: (rec.passItems ?? []).filter((id) => !isPaidPassItem(id) || kalan.has(id)) };
}

/** Test aracı (yalnız test oyuncusu): bu ayın ücretli yolunu verir ya da geri alır. */
export function ucretliTest(rec: AccountRecord, body: unknown, now: number): { rec: AccountRecord } | ApiResult {
  if (!isTesterRecord(rec)) return { status: 403, body: { error: 'Bunu yapma yetkin yok.' } };
  const { m } = passOf(rec.pass, now);
  if (!passThemeOf(m)) return { status: 404, body: { error: 'Bu ay pass yok.' } };
  const op = (body as { op?: unknown } | null)?.op;
  if (op === 'ver') return { rec: ucretliVer(rec, m, 'test', now) };
  if (op === 'geri') return { rec: ucretliGeriAl(rec, m, now) };
  return { status: 400, body: { error: 'Geçersiz istek.' } };
}

// ------------------------------------------------------------------ denetim

const HEPSI: readonly string[] = Object.values(PASS_THEMES).flatMap((t) => Object.values(t.paid.set));

/** Hesabın takabileceği ücretli eşyalar. Test oyuncusunda hepsi: test araçlarındaki "Hepsini aç" çalışmaya devam eder. */
export const ucretliSahip = (rec: AccountRecord): string[] => (isTesterRecord(rec) ? [...HEPSI] : (rec.passItems ?? []).filter(isPaidPassItem));

/** Takılı eşyanın profildeki yeri ve o türün herkeste olan parçası. */
const YERLER = { tileTheme: 'tile-klasik', feltTheme: 'felt-yesil', backTheme: 'back-cini', frame: 'frame-yok', rackTheme: 'rack-ceviz' } as const;

/**
 * Profildeki hakkı olmayan ücretli eşyayı düşürür, takılıysa ücretsiz olana çevirir. Başka hiçbir alana dokunmaz;
 * düşecek bir şey yoksa aynı nesneyi döner.
 */
export function ucretliSuz(rec: AccountRecord, profile: unknown): unknown {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return profile;
  const p = profile as Record<string, unknown>;
  const sahip = ucretliSahip(rec);
  const yasak = (id: unknown) => typeof id === 'string' && isPaidPassItem(id) && !sahip.includes(id);
  const fark: Record<string, unknown> = {};
  if (Array.isArray(p.ownedThemes) && p.ownedThemes.some(yasak)) fark.ownedThemes = p.ownedThemes.filter((id) => !yasak(id));
  for (const [yer, bos] of Object.entries(YERLER)) if (yasak(p[yer])) fark[yer] = bos;
  return Object.keys(fark).length ? { ...p, ...fark } : profile;
}

/** Masadaki oyuncu kartı: hakkı doğrulanmamış ücretli eşyanın alanı düşer. */
export function ucretliKart(card: PlayerCard | undefined, sahip: readonly string[] = []): PlayerCard | undefined {
  if (!card) return card;
  const out = { ...card };
  for (const yer of ['rack', 'frame', 'tile', 'back', 'felt'] as const) {
    const id = out[yer];
    if (id && isPaidPassItem(id) && !sahip.includes(id)) delete out[yer];
  }
  return out;
}
