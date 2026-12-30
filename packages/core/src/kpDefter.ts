import type { AccountRecord, AccountStore } from './account';
import { giftBalance } from './gifts';
import { POSTA, openReceipts } from './posta';

/**
 * Hesabın KP hareketleri. Ayar (KP_DEFTER) yokken hiçbir şey yazılmaz. Defter yalnız kayıttır: bakiye cihazdadır, buradan
 * hesaplanmaz, hiçbir isteği geri çevirmez ve oyuncuya gönderilmez.
 *
 * - Masa ücreti, pot, iade ve Pass ödülü olduğu anda; Posta, davet, parça, hediye ve kutu, cihaz profile işleyince yazılır.
 * - Fiş (`kpFis`): cihaza ulaşmamış olabilecek KP. Profil yanıtıyla gider, cihaz bir kez ekleyip kimliğini `grantsDone`a
 *   yazar, o profil buluta yazılınca kapanır. Ayar sonradan kapansa da açık fişler ödenir.
 */
export const KP_TURLERI = ['ucret', 'pot', 'iade', 'pass', 'davet', 'posta', 'parca', 'hediye', 'kutu'] as const;
export type KpTur = (typeof KP_TURLERI)[number];

export interface KpSatiri {
  /** Hareketin tek kimliği: tekrar gelen bildirim ikinci kez yazılmaz. */
  id: string;
  k: KpTur;
  /** Eksi: harcama. */
  kp: number;
  at: number;
}

export interface KpDefteri {
  /** Defter açıldığında kabul edilen bakiye. */
  bas: { kp: number; at: number };
  /** Tür başına hareket sayısı ve toplam KP. */
  top: Partial<Record<KpTur, { n: number; kp: number }>>;
  /** Son hareketler. */
  son: KpSatiri[];
}

export interface KpFisi {
  id: string;
  kp: number;
  /** Oyuncuya gösterilen neden. */
  text: string;
}

const SON = 40;
const SON_MS = 30 * 86_400_000;
/** Profildeki `grantsDone` son 50 kimliği tutar: Posta ve parça fişleriyle birlikte altında kalmalı. */
const FIS_MAX = 8;

export const kpDefterAcik = (env: { KP_DEFTER?: string }): boolean => env.KP_DEFTER === '1';

/** Hareketleri yazar; yeni hareket yoksa aynı nesne. */
export function kpYaz(rec: AccountRecord, satirlar: readonly Omit<KpSatiri, 'at'>[], now: number): AccountRecord {
  const once = rec.kpDefter;
  const gorulen = new Set(once?.son.map((x) => x.id));
  const yeni = satirlar.filter((x) => x.kp && !gorulen.has(x.id) && !!gorulen.add(x.id));
  if (!yeni.length) return rec;
  const top = { ...once?.top };
  for (const { k, kp } of yeni) top[k] = { n: (top[k]?.n ?? 0) + 1, kp: (top[k]?.kp ?? 0) + kp };
  const son = [...(once?.son ?? []).filter((x) => now - x.at < SON_MS), ...yeni.map(({ id, k, kp }) => ({ id, k, kp, at: now }))].slice(-SON);
  return { ...rec, kpDefter: { bas: once?.bas ?? { kp: Math.max(0, giftBalance(rec)), at: now }, top, son } };
}

/** Fiş açar; çok açık fiş varsa ya da kimlik zaten açıksa aynı nesne. */
export function kpFisEkle(rec: AccountRecord, fis: KpFisi): AccountRecord {
  const acik = rec.kpFis ?? [];
  return acik.length >= FIS_MAX || openReceipts(rec).length + acik.length >= POSTA.openMax || acik.some((x) => x.id === fis.id) ? rec : { ...rec, kpFis: [...acik, fis] };
}

/** Profil yazılırken: profilin `grantsDone` listesindeki fişler kapanır. Değişiklik yoksa aynı nesne. */
export function kpFisKapat(rec: AccountRecord, profile: unknown): AccountRecord {
  const raw = (profile as { grantsDone?: unknown } | null)?.grantsDone;
  const acik = rec.kpFis;
  if (!acik?.length || !Array.isArray(raw)) return rec;
  const kalan = acik.filter((x) => !raw.includes(x.id));
  if (kalan.length === acik.length) return rec;
  const { kpFis: _, ...rest } = rec;
  return kalan.length ? { ...rest, kpFis: kalan } : rest;
}

/** Profil yazımının kapattığı fiş ve borçlar: cihaz bunları KP'sine işledi. */
export function kpKapananlar(once: AccountRecord, sonra: AccountRecord): Omit<KpSatiri, 'at'>[] {
  const eksilen = <T>(a: readonly T[] | undefined, b: readonly T[] | undefined, id: (x: T) => string) => {
    const kalan = new Set(b?.map(id));
    return (a ?? []).filter((x) => !kalan.has(id(x)));
  };
  const kapanan = <T extends { id: string; kp?: number; closed?: unknown }>(a: readonly T[] | undefined, b: readonly T[] | undefined) => {
    const acik = new Set(a?.filter((x) => !x.closed).map((x) => x.id));
    return (b ?? []).filter((x) => x.closed && acik.has(x.id));
  };
  const satir = (k: KpTur, kat = 1) => (x: { id: string; kp?: number }) => ({ id: x.id, k, kp: kat * (x.kp ?? 0) });
  return [
    ...eksilen(once.referral?.grants, sonra.referral?.grants, (x) => x.id).map(satir('davet')),
    ...kapanan(once.mail?.items, sonra.mail?.items).map(satir('posta')),
    ...kapanan(once.mail?.gen, sonra.mail?.gen).map(satir('posta')),
    ...eksilen(once.parca?.fis, sonra.parca?.fis, (x) => x.id).map(satir('parca')),
    // KP ile alınan kutunun borcu `p:` ile başlar (parca.ts)
    ...eksilen(once.giftDebits, sonra.giftDebits, (x) => x.key).map((x) => satir(x.key.startsWith('p:') ? 'kutu' : 'hediye', -1)({ id: x.key, kp: x.kp })),
  ];
}

/** Odanın bildirdiği hareket. `fis`: KP ulaşmamış olabilir, fiş açılır (gösterilecek neden). */
export interface KpOyunu extends Omit<KpSatiri, 'at'> {
  fis?: string;
}

/** Oda bildirdi (yalnız sunucu içinden). Aynı kimlik ikinci kez gelirse hiçbir şey yazılmaz. */
export async function kpOyunYaz(store: AccountStore, { fis, ...x }: KpOyunu, now: number): Promise<void> {
  const rec = await store.load();
  if (!rec) return;
  const next = kpYaz(rec, [x], now);
  if (next !== rec) await store.save(fis ? kpFisEkle(next, { id: x.id, kp: x.kp, text: fis }) : next);
}

export const KP_FIS_POT = 'Bağlantın kopukken biten maçı kazandın: pot senin';
export const KP_FIS_IADE = 'Maç bozuldu: masa ücretin geri verildi';
export const KP_FIS_PASS = 'Küt Pass ödülün';
export const passFisId = (ay: string, kademe: number): string => `kp:pass:${ay}:${kademe}`;
