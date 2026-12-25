import { type AccountRecord, type AccountStore, type ApiResult, passViewOf } from './account';
import { type AuthEnv, extKey } from './auth';
import { onlineLevelOf } from './masa';
import type { ParcaAyar } from './parca';
import { passMonthEnd, passMonthKey, passThemeOf } from './pass';
import { isTesterRecord } from './spectate';
import { type UcretliAyar, ucretliKayit, ucretliVer } from './ucretliPass';

/**
 * İlk oyuncu ödülü: program süresinde Google / Apple ile kaydolup profil seviyesi şartını sağlayan hesaba bir aylık
 * ücretli Küt Pass bileti. Oyuncu bileti istediği Pass ayında kullanır; bilet eskimez.
 *
 * ILK_ODUL ve ILK_ODUL_AYAR yoksa (ya da ücretli yol kapalıysa) uç, alan ve kayıt yoktur. Değerler panelden gelir,
 * depoya yazılmaz. Seviye, bulut yedeğindeki profilin XP'sinden sunucuda hesaplanır.
 */

export interface IlkAyar {
  /** acik: herkes · test: yalnız test oyuncuları · dur: yeni hak yok, kazanılmış hak ve bilet işler. */
  mod: 'acik' | 'test' | 'dur';
  /** Program: [bas, son) (ms). */
  bas: number;
  son: number;
  /** Kayıttan sonra şartı sağlamak için gün sayısı; yoksa süresiz. */
  gun?: number;
  /** Gereken profil seviyesi. */
  seviye: number;
  /** Hesabın en az yaşı (dakika). */
  yas: number;
  /** Hesap bağlama yolu açık mı; kapalıysa kayıt daveti gösterilmez. */
  kayit: boolean;
  /** Biletin açtığı yolun kipi. */
  ucretli: UcretliAyar;
}

export interface IlkEnv {
  ILK_ODUL?: string;
  /** JSON: { bas, son, seviye, gun?, yas? }; tarihler İstanbul günü ("YYYY-AA-GG"), son gün dahil. */
  ILK_ODUL_AYAR?: string;
}

const GUN_MS = 86_400_000;
const tamSayi = (v: unknown, az: number, cok: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= az && v <= cok;

/** İstanbul gününün başladığı an; takvimde olmayan gün için null. */
export function gunBasi(v: unknown): number | null {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null;
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(t).toISOString().slice(0, 10) === v ? t - 3 * 3_600_000 : null;
}

/** Sunucu ayarlarından program; eksik ya da bozuksa null. `kayit`: Google / Apple bağlama açık mı. */
export function ilkAyarOf(env: IlkEnv, ucretli: UcretliAyar | null, kayit: boolean): IlkAyar | null {
  const mod = env.ILK_ODUL === '1' ? 'acik' : env.ILK_ODUL === 'test' || env.ILK_ODUL === 'dur' ? env.ILK_ODUL : null;
  if (!mod || !ucretli) return null;
  try {
    const { bas: b, son: s, gun, seviye, yas } = JSON.parse(env.ILK_ODUL_AYAR ?? '') as Record<string, unknown>;
    const bas = gunBasi(b);
    const son = gunBasi(s);
    if (bas === null || son === null || son < bas || !tamSayi(seviye, 1, 100)) return null;
    if ((gun !== undefined && !tamSayi(gun, 1, 3650)) || (yas !== undefined && !tamSayi(yas, 0, 100_000))) return null;
    return { mod, bas, son: son + GUN_MS, ...(gun ? { gun } : {}), seviye, yas: yas ?? 0, kayit, ucretli };
  } catch {
    return null;
  }
}

export const CAP_ILK = 'ilkOdul';
export const ilkCaps = (a: IlkAyar | null): string[] => (!a || a.mod === 'test' || a.ucretli === 'test' ? [] : [CAP_ILK]);

export interface IlkData {
  /** Şartların sağlandığı an; bir kez yazılınca geri alınmaz. */
  hak?: number;
  /** Biletin alındığı an. */
  al?: number;
  /** Biletin kullanıldığı Pass ayı. */
  ay?: string;
}

/**
 * Ödül izinin bitişi: bilet alınırken yazılan an ya da şimdiki ayarın bitişi, hangisi geçse. Böylece program bitmeden
 * uzatılırsa eski izler de yeni bitişe kadar kalır.
 */
export const izSonu = (until: number, a: Pick<IlkAyar, 'son'> | null | undefined): number => Math.max(until, a?.son ?? 0);

/** Program bu hesaba açık mı. Durdurulunca yalnız hakkı doğmuş hesaplarda sürer. */
function ilkAcik(rec: AccountRecord, a: IlkAyar | null): a is IlkAyar {
  if (!a) return false;
  if ((a.mod === 'test' || a.ucretli === 'test') && !isTesterRecord(rec)) return false;
  return (a.mod !== 'dur' && a.ucretli !== 'dur') || !!rec.ilk?.hak;
}

const seviyeOf = (profile: unknown): number => {
  const xp = (profile as { xp?: unknown } | null)?.xp;
  return onlineLevelOf(typeof xp === 'number' && Number.isFinite(xp) ? Math.max(0, Math.min(1e9, xp)) : 0);
};

type Neden = 'kayit' | 'sure' | 'seviye';
interface Durum {
  neden?: Neden;
  /** Kayıtlı hesapta şartın son anı (süresizse yok). */
  biter?: number;
}

/** Hak henüz yazılmamışsa şartların durumu. */
function durumOf(rec: AccountRecord, a: IlkAyar, now: number): Durum {
  const kayit = Math.min(...(rec.auth?.ids ?? []).map((x) => x.at));
  if (now < a.bas) return { neden: 'sure' };
  if (!Number.isFinite(kayit)) return { neden: now < a.son ? 'kayit' : 'sure' };
  if (kayit >= a.son) return { neden: 'sure' };
  const biter = a.gun ? Math.max(kayit, a.bas) + a.gun * GUN_MS : undefined;
  if (biter !== undefined && now >= biter) return { neden: 'sure', biter };
  return { ...(seviyeOf(rec.profile) < a.seviye || now - rec.createdAt < a.yas * 60_000 ? { neden: 'seviye' as const } : {}), biter };
}

/** Şartlar sağlandıysa hakkı yazar (çağıran kaydeder); değişiklik yoksa aynı nesne. */
export function ilkHak(rec: AccountRecord, a: IlkAyar | null, now: number): AccountRecord {
  if (rec.ilk?.hak || !ilkAcik(rec, a) || durumOf(rec, a, now).neden) return rec;
  return { ...rec, ilk: { ...rec.ilk, hak: now } };
}

export type IlkView =
  | { durum: 'kayit'; son: number; seviye: { need: number; have: number } }
  | { durum: 'yol'; biter?: number; seviye: { need: number; have: number } }
  | { durum: 'al' }
  /** `ay`: şimdi açılabilecek Pass ayı (Pass olmayan ayda yok); `acik`: o ay zaten açık. */
  | { durum: 'bilet'; ay?: string; ends?: number; acik?: boolean };

export function ilkView(rec: AccountRecord, a: IlkAyar | null, now: number): IlkView | undefined {
  if (!ilkAcik(rec, a) || rec.ilk?.ay) return undefined;
  if (rec.ilk?.al) {
    const ay = passMonthKey(now);
    return passThemeOf(ay) ? { durum: 'bilet', ay, ends: passMonthEnd(ay), ...(ucretliKayit(rec, ay) ? { acik: true } : {}) } : { durum: 'bilet' };
  }
  if (rec.ilk?.hak) return { durum: 'al' };
  const d = durumOf(rec, a, now);
  const seviye = { need: a.seviye, have: seviyeOf(rec.profile) };
  if (d.neden === 'kayit') return a.kayit ? { durum: 'kayit', son: a.son, seviye } : undefined;
  if (d.neden === 'sure') return undefined;
  return { durum: 'yol', ...(d.biter !== undefined ? { biter: d.biter } : {}), seviye };
}

/** Yanıta eklenen alan; program bu hesaba kapalıysa hiç yok. */
export function ilkField(rec: AccountRecord, a: IlkAyar | null, now: number): { ilk?: IlkView } {
  const ilk = ilkView(rec, a, now);
  return ilk ? { ilk } : {};
}

export const ILK_OPS = ['al', 'kullan', 'test'] as const;
export type IlkOp = (typeof ILK_OPS)[number];
export function ilkOpOf(method: string, path: string): IlkOp | null {
  return method === 'POST' && path.startsWith('/v1/ilk/') ? (ILK_OPS.find((o) => path === `/v1/ilk/${o}`) ?? null) : null;
}

const err = (status: number, error: string, reason?: string): ApiResult => ({ status, body: { error, ...(reason ? { reason } : {}) } });
const NEDEN: Record<Neden, string> = {
  kayit: 'Önce Google ya da Apple hesabını bağla.',
  sure: 'Bu ödülün süresi doldu.',
  seviye: 'Bu ödül için gereken seviyeye daha ulaşmadın.',
};

export interface IlkCtx {
  ayar: IlkAyar | null;
  ucretli: UcretliAyar | null;
  parca: ParcaAyar | null;
  /** Kimlik dizini; giriş sistemi kapalıysa null. */
  env: Pick<AuthEnv, 'pepper' | 'exts'> | null;
}

export async function ilkRequest(
  store: AccountStore,
  selfId: string,
  secret: string,
  op: IlkOp,
  body: unknown,
  { ayar: a, ucretli, parca, env }: IlkCtx,
  auth: (rec: AccountRecord, secret: string) => Promise<boolean>,
  now = Date.now(),
): Promise<ApiResult> {
  const first = await store.load();
  if (!first || !(await auth(first, secret))) return err(401, 'Hesap bulunamadı.');
  // anahtar doğrulanırken gelen yazma ezilmesin
  let rec = await store.load();
  if (!rec) return err(401, 'Hesap bulunamadı.');
  if (!ilkAcik(rec, a)) return err(404, 'Bulunamadı.');
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;

  if (op === 'test') {
    if (!isTesterRecord(rec)) return err(403, 'Bunu yapma yetkin yok.');
    const ilk: Record<string, IlkData | undefined> = { sifirla: undefined, hak: { hak: now }, bilet: { hak: now, al: now } };
    if (typeof b.op !== 'string' || !Object.prototype.hasOwnProperty.call(ilk, b.op)) return err(400, 'Geçersiz istek.');
    rec = { ...rec, ilk: ilk[b.op] };
    await store.save(rec);
    return { status: 200, body: ilkField(rec, a, now) };
  }

  if (op === 'al') {
    const bitti = (r: AccountRecord, already = false): ApiResult => ({ status: 200, body: { ...ilkField(r, a, now), ...(already ? { already: true } : {}) } });
    if (rec.ilk?.al) return bitti(rec, true);
    const hakli = ilkHak(rec, a, now);
    if (!hakli.ilk?.hak) {
      const neden = durumOf(rec, a, now).neden ?? 'sure';
      return err(409, NEDEN[neden], neden);
    }
    const ids = rec.auth?.ids ?? [];
    if (!ids.length) return err(409, NEDEN.kayit, 'kayit');
    if (!env?.exts) return err(503, 'Ödül şu an alınamıyor, biraz sonra yeniden dene.');
    // önce kimlik, sonra hesap: arada kesilirse aynı hesap yeniden dener
    for (const x of ids) if (!(await env.exts.odul(await extKey(env.pepper, x), selfId, a.son))) return err(409, 'Bu hesapla ödül daha önce alınmış.', 'kimlik');
    // dizine sorulurken gelen yazma (oyun sonu, profil) ezilmesin
    rec = await store.load();
    if (!rec) return err(401, 'Hesap bulunamadı.');
    if (rec.ilk?.al) return bitti(rec, true);
    rec = { ...rec, ilk: { ...hakli.ilk, ...rec.ilk, al: now } };
    await store.save(rec);
    return bitti(rec);
  }

  const yanit = (r: AccountRecord, already = false): ApiResult => ({ status: 200, body: { pass: passViewOf(r, now, parca, ucretli), ...ilkField(r, a, now), ...(already ? { already: true } : {}) } });
  if (rec.ilk?.ay && rec.ilk.ay === b.ay) return yanit(rec, true);
  if (!rec.ilk?.al || rec.ilk.ay) return err(409, 'Kullanılacak biletin yok.', 'yok');
  const ay = passMonthKey(now);
  if (!passThemeOf(ay)) return err(409, 'Bu ay Küt Pass yok; biletin sonraki sezonu bekler.', 'sezon');
  if (b.ay !== ay) return err(409, 'Yeni bir ay başladı, yeniden onayla.', 'ay');
  if (ucretliKayit(rec, ay)) return err(409, 'Bu ayın ücretli yolu zaten açık, biletin duruyor.', 'acik');
  rec = { ...ucretliVer(rec, ay, 'bilet', now), ilk: { ...rec.ilk, ay } };
  await store.save(rec);
  return yanit(rec);
}
