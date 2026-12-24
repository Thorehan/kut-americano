import type { AccountRecord, ApiResult } from './account';
import type { PlayerCard } from './game';
import { type PassReward, type PassTheme, PAID_ITEMS, isPaidPassItem, passOf, passThemeOf, tierOf, ucretliKademeler, ucretliOdul } from './pass';
import { isTesterRecord } from './spectate';
import { PASS_YUZLERI, PROFIL_RESIMLERI } from './yuzler';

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

export interface UcretliView {
  /** Bu ayın ücretli yolu bu hesapta mı. */
  sahip: boolean;
  claimed: number[];
  /** Alınabilen kademeler; ücretli yolun öbür kademelerinin içeriği henüz yok. */
  tiers: readonly number[];
  /** Ana ürün ve eldeki ana parçalar (1'den); hepsi toplandıysa ürün de hesaptadır. */
  ana?: { urun: string; parca: number[] };
}

/** Pass görünümüne eklenen alan; pass olmayan ayda ya da yol görünmüyorsa yok. */
export function ucretliView(rec: AccountRecord, a: UcretliAyar | null, now: number): UcretliView | undefined {
  const { m } = passOf(rec.pass, now);
  const theme = passThemeOf(m);
  if (!ucretliAcik(rec, a) || !theme) return undefined;
  const k = ucretliKayit(rec, m);
  const { ana } = theme.paid;
  return { sahip: !!k, claimed: k?.al ?? [], tiers: ucretliKademeler(theme), ...(ana ? { ana: { urun: ana.item, parca: anaParcalar(rec.paidPass, theme) } } : {}) };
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
  const odul = ucretliOdul(theme, tier);
  if (!odul) return { ok: false, status: 409, error: 'Bu kademenin ödülü henüz hazır değil.' };
  // son ana parça: ürün aynı yazmada hesaba girer
  const reward = (esya: ReadonlySet<string>): PassReward => (odul.urun && esya.has(odul.urun) ? { ...odul, tamam: true } : odul);
  if (k.al.includes(tier)) return { ok: true, rec, reward: reward(kazanilan(rec.paidPass)), already: true };
  if (tierOf(p.pts) < tier) return { ok: false, status: 403, error: 'Bu kademeye daha ulaşmadın.' };
  const paidPass = { ...rec.paidPass, [p.m]: { ...k, al: [...k.al, tier].sort((a, b) => a - b) } };
  const esya = kazanilan(paidPass);
  return { ok: true, rec: { ...rec, paidPass, passItems: [...new Set([...(rec.passItems ?? []), ...esya])] }, reward: reward(esya) };
}

/** O aya ücretli yol verir. Geçerli kayıt varsa değişmez; geri alınmış ay baştan başlar. */
export function ucretliVer(rec: AccountRecord, ay: string, k: UcretliKaynak, now: number): AccountRecord {
  return ucretliKayit(rec, ay) ? rec : { ...rec, paidPass: { ...rec.paidPass, [ay]: { k, at: now, al: [] } } };
}

/** Kayıttaki geçerli ayların alınmış ödülleri. */
function* alinanlar(data: UcretliPassData | undefined) {
  for (const [ay, k] of Object.entries(data ?? {})) {
    const theme = k.iade ? null : passThemeOf(ay);
    for (const t of theme ? k.al : []) {
      const odul = ucretliOdul(theme!, t);
      if (odul) yield { theme: theme!, odul };
    }
  }
}

/** Temanın eldeki ana parçaları: aynı temanın bütün geçerli ayları birlikte sayılır, yarım kalan parça silinmez. */
function anaParcalar(data: UcretliPassData | undefined, theme: PassTheme): number[] {
  const no = new Set<number>();
  for (const x of alinanlar(data)) if (x.theme.id === theme.id && x.odul.no) no.add(x.odul.no);
  return [...no].sort((a, b) => a - b);
}

/** Geçerli ayların kazandırdığı ücretli eşyalar; ana ürün yalnız bütün parçaları varsa. */
function kazanilan(data: UcretliPassData | undefined): Set<string> {
  const out = new Set<string>();
  const temalar = new Set<PassTheme>();
  for (const { theme, odul } of alinanlar(data)) {
    if (odul.item) out.add(odul.item);
    temalar.add(theme);
  }
  for (const t of temalar) if (t.paid.ana && anaParcalar(data, t).length === t.paid.ana.tiers.length) out.add(t.paid.ana.item);
  return out;
}

/**
 * Ayın ücretli yolunu geri alır: eşyaları ve ana parçaları kalkar. Aynı eşya başka geçerli bir ayda da kazanıldıysa kalır;
 * ücretsiz yolun ödüllerine dokunulmaz. Kaydı başka bir kaynak verdiyse hiçbir şey değişmez.
 */
export function ucretliGeriAl(rec: AccountRecord, ay: string, kaynak: UcretliKaynak, now: number): AccountRecord {
  const k = ucretliKayit(rec, ay);
  if (k?.k !== kaynak) return rec;
  const paidPass = { ...rec.paidPass, [ay]: { ...k, iade: now } };
  const kalan = kazanilan(paidPass);
  return { ...rec, paidPass, passItems: (rec.passItems ?? []).filter((id) => !isPaidPassItem(id) || kalan.has(id)) };
}

/** Test aracı (yalnız test oyuncusu): bu ayın ücretli yolunu verir ya da yalnız kendi verdiğini geri alır. */
export function ucretliTest(rec: AccountRecord, body: unknown, now: number): { rec: AccountRecord } | ApiResult {
  if (!isTesterRecord(rec)) return { status: 403, body: { error: 'Bunu yapma yetkin yok.' } };
  const { m } = passOf(rec.pass, now);
  if (!passThemeOf(m)) return { status: 404, body: { error: 'Bu ay pass yok.' } };
  const op = (body as { op?: unknown } | null)?.op;
  if (op === 'ver') return { rec: ucretliVer(rec, m, 'test', now) };
  if (op === 'geri') {
    const k = ucretliKayit(rec, m);
    if (k && k.k !== 'test') return { status: 409, body: { error: 'Bu ayın yolu test aracıyla açılmadı.' } };
    return { rec: ucretliGeriAl(rec, m, 'test', now) };
  }
  return { status: 400, body: { error: 'Geçersiz istek.' } };
}

// ------------------------------------------------------------------ denetim

/**
 * Hesabın kullanabileceği ücretli eşyalar. Test oyuncusunda hepsi: test araçlarındaki "Hepsini aç" çalışmaya devam eder.
 * Test yetkisi kalkınca yalnız kazandıkları kalır.
 */
export const ucretliSahip = (rec: AccountRecord): string[] => (isTesterRecord(rec) ? [...PAID_ITEMS] : (rec.passItems ?? []).filter(isPaidPassItem));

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
  if (yasak(Object.keys(PASS_YUZLERI).find((id) => PASS_YUZLERI[id] === p.avatar))) fark.avatar = PROFIL_RESIMLERI[0];
  return Object.keys(fark).length ? { ...p, ...fark } : profile;
}

/** Masadaki oyuncu kartı: hakkı doğrulanmamış ücretli eşyanın alanı düşer. Profil resmini `yuzAcik` (yuzler.ts) süzer. */
export function ucretliKart(card: PlayerCard | undefined, sahip: readonly string[] = []): PlayerCard | undefined {
  if (!card) return card;
  const out = { ...card };
  for (const yer of ['rack', 'frame', 'tile', 'back', 'felt'] as const) {
    const id = out[yer];
    if (id && isPaidPassItem(id) && !sahip.includes(id)) delete out[yer];
  }
  return out;
}
