import { type AccountRecord, type AccountStore, isRegistered } from './account';
import { trDayNum } from './pass';
import { isTesterRecord } from './spectate';

/**
 * Hesabın günlük oyun sayıları: yalnız Maç Ara maçlarından, yalnız sayı. Rakibin kimliği, ağ adresi, cihaz bilgisi ve el
 * içeriği yazılmaz. Hiçbir isteği geri çevirmez, hiçbir ödülü değiştirmez, oyuncuya gönderilmez; yapımcı, bildirilen
 * hesabın sayılarını gelen kutusunda görür (süren bildirimi olmayan hesabınki sunucudan da istenemez; oyuncu bildirme
 * kapalıyken hiç okunmaz). Ayar (OYUN_SAYI) yokken hiçbir şey yazılmaz ve gösterilmez.
 *
 * - Yalnız kayıtlı hesap; misafir, test oyuncusu ve yapımcı hariç. Sayılan maç, galibiyet serisinin saydığı maçtır.
 * - Gün İstanbul takvimidir. Satır SAYI_GUN gün durur: süresi dolanı hesabın alarmı siler, hesap hiç açılmasa da.
 *   Ayar sonradan kapansa da silme sürer. Hesap silinince hepsi gider.
 */
export const SAYI_ALANLARI = ['mac', 'cikti', 'ilkEl', 'tur', 'dolan', 'kopuk', 'ark', 'arkGalip'] as const;
/**
 * mac: biten maç · cikti: yarıda bırakılan · ilkEl: bunlardan ilk elde bırakılan · tur: oynanan tur · dolan: bağlıyken
 * süresi dolan tur · kopuk: bağlantı yokken sunucunun oynadığı tur · ark: arkadaş listesinden biriyle aynı masada biten
 * maç · arkGalip: bunlardan kazanılan
 */
export type SayiAlan = (typeof SAYI_ALANLARI)[number];
export type SayiGunu = { g: number } & Partial<Record<SayiAlan, number>>;

export interface OyunSayilari {
  gun: SayiGunu[];
  /** Son sayılan maçın bu hesaba özel rastgele numarası (TurSayimi.id): aynı bildirim ikinci kez gelirse sayılmaz. */
  son?: string;
}

/** Bir koltuğun süren maçtaki turları. */
export interface TurSayimi {
  /** Maç başında her koltuğa ayrı üretilen rastgele numara: aynı maçtaki hesapların kayıtlarında ortak bir değer olmaz. */
  id: string;
  tur: number;
  dolan: number;
  kopuk: number;
}

/** Oda → hesap: biten maç. */
export interface BitenSayi extends TurSayimi {
  galip: boolean;
}

/** Oda → hesap: yarıda bırakılan maç. */
export interface CikisSayi extends TurSayimi {
  ilkEl: boolean;
}

/** Yapımcının gördüğü: gün gün (yeniden eskiye) ve toplam; her satırda bütün alanlar. */
export interface SayiView {
  gunler: ({ gun: string } & Record<SayiAlan, number>)[];
  toplam: Record<SayiAlan, number>;
}

export const SAYI_GUN = 30;
const DAY = 86_400_000;
const TR = 3 * 3_600_000;

export const oyunSayiAcik = (env: { OYUN_SAYI?: string }): boolean => env.OYUN_SAYI === '1';

const duran = (gun: readonly SayiGunu[], now: number): SayiGunu[] => gun.filter((x) => trDayNum(now) - x.g < SAYI_GUN);
/** O günün satırının silineceği an. */
const silinme = (g: number): number => (g + SAYI_GUN) * DAY - TR;

/** Maçı bugünün satırına ekler. Sayılmayan hesapta ya da maç zaten sayıldıysa aynı nesne. */
export function sayiEkle(rec: AccountRecord, x: BitenSayi | CikisSayi, arkadasla: boolean, now: number): AccountRecord {
  if (!isRegistered(rec) || isTesterRecord(rec) || rec.oyunSayi?.son === x.id) return rec;
  const g = trDayNum(now);
  const gun = duran(rec.oyunSayi?.gun ?? [], now);
  const bugun: SayiGunu = { ...(gun.find((d) => d.g === g) ?? { g }) };
  const art = (alan: SayiAlan, n: number) => {
    if (n > 0) bugun[alan] = (bugun[alan] ?? 0) + n;
  };
  if ('galip' in x) {
    art('mac', 1);
    if (arkadasla) art('ark', 1);
    if (arkadasla && x.galip) art('arkGalip', 1);
  } else {
    art('cikti', 1);
    if (x.ilkEl) art('ilkEl', 1);
  }
  for (const k of ['tur', 'dolan', 'kopuk'] as const) art(k, x[k]);
  return { ...rec, oyunSayi: { gun: [...gun.filter((d) => d.g !== g), bugun], son: x.id } };
}

/** Maç yarıda bırakıldı (yalnız sunucu içinden). */
export async function sayiCikis(store: AccountStore, x: CikisSayi, now = Date.now()): Promise<void> {
  const rec = await store.load();
  const next = rec && sayiEkle(rec, x, false, now);
  if (next && next !== rec) await store.save(next);
}

/** Bir sonraki silme anı; satır yoksa null. */
export function sayiSonraki(rec: AccountRecord | null | undefined): number | null {
  const g = rec?.oyunSayi?.gun.map((x) => x.g) ?? [];
  return g.length ? silinme(Math.min(...g)) : null;
}

/** Süresi dolan satırları siler, kalan yoksa alanı da. Bir sonraki silme anını döner (yoksa null). */
export async function sayiTemizle(store: AccountStore, now = Date.now()): Promise<number | null> {
  const rec = await store.load();
  if (!rec?.oyunSayi) return null;
  const gun = duran(rec.oyunSayi.gun, now);
  if (gun.length === rec.oyunSayi.gun.length && gun.length) return sayiSonraki(rec);
  const { oyunSayi, ...rest } = rec;
  const next: AccountRecord = gun.length ? { ...rest, oyunSayi: { ...oyunSayi, gun } } : rest;
  await store.save(next);
  return sayiSonraki(next);
}

/** Yapımcıya giden sayılar; satır yoksa undefined. */
export function sayiView(rec: AccountRecord, now = Date.now()): SayiView | undefined {
  const gun = duran(rec.oyunSayi?.gun ?? [], now).sort((a, b) => b.g - a.g);
  if (!gun.length) return undefined;
  const topla = (rows: readonly SayiGunu[]) => Object.fromEntries(SAYI_ALANLARI.map((a) => [a, rows.reduce((n, r) => n + (r[a] ?? 0), 0)])) as Record<SayiAlan, number>;
  return { gunler: gun.map((r) => ({ gun: new Date(r.g * DAY).toISOString().slice(0, 10), ...topla([r]) })), toplam: topla(gun) };
}

/** Kayıttan okunan tur sayımı; bozuksa null (o oyun sayılmaz). */
export function turSayimiOku(raw: unknown, koltuk: number): TurSayimi[] | null {
  if (!Array.isArray(raw) || raw.length !== koltuk) return null;
  const say = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
  return raw.every((t) => t && typeof t.id === 'string' && t.id && say(t.tur) && say(t.dolan) && say(t.kopuk)) ? raw.map((t) => ({ id: t.id, tur: t.tur, dolan: t.dolan, kopuk: t.kopuk })) : null;
}
