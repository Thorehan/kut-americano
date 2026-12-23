import { bumpCount, type AccountRecord, type AccountStore } from './account';

/**
 * Hediyeler: online masada bir oyuncu ötekine anlık hediye gönderir. Gönderenin KP'si düşer, alıcıya KP gitmez,
 * kalıcı envanter yok, profilde görünmez (yalnız o masada sayaç; ekran). Liste ve fiyatlar kullanıcı onaylı.
 */
export interface GiftDef {
  id: string;
  name: string;
  kp: number;
}

export const GIFTS: readonly GiftDef[] = [
  { id: 'cay', name: 'Çay', kp: 20 },
  { id: 'simit', name: 'Simit', kp: 30 },
  { id: 'lokum', name: 'Lokum', kp: 40 },
  { id: 'kahve', name: 'Türk Kahvesi', kp: 50 },
  { id: 'gul', name: 'Gül', kp: 150 },
  { id: 'lale', name: 'Lale Demeti', kp: 200 },
  { id: 'ayi', name: 'Oyuncak Ayı', kp: 250 },
  { id: 'paket', name: 'Hediye Paketi', kp: 600 },
  { id: 'nazar', name: 'Nazar Boncuğu', kp: 800 },
  { id: 'altinOkey', name: 'Altın Okey', kp: 1000 },
  { id: 'semaver', name: 'Gümüş Semaver', kp: 2500 },
  { id: 'hali', name: 'Uçan Halı', kp: 4000 },
];

export function giftById(id: unknown): GiftDef | null {
  return (typeof id === 'string' && GIFTS.find((g) => g.id === id)) || null;
}

/** Gönderimin sonucu: ok (KP düşüldü) ya da ret nedeni (KP düşmedi). */
export type GiftResult = 'ok' | 'kp' | 'hesap' | 'kapali' | 'bekle' | 'hata';

/** Hesapta en çok bu kadar açık (istemcinin henüz kapatmadığı) hediye borcu. */
export const GIFT_OPEN_MAX = 200;
/** Koltuk başına sıklık tabanı (kullanıcıya görünmez): pencere içinde en çok bu kadar gönderim. */
export const GIFT_RATE = { max: 10, windowMs: 10_000 };
/** İstemcinin profilde tuttuğu son kapanmış anahtar sayısı. */
export const GIFTS_DONE_KEEP = 50;

/** Hesaptaki hediye borcu: istemci KP'yi düşüp anahtarı profile (`giftsDone`) yazınca kapanır. */
export interface GiftDebit {
  key: string;
  kp: number;
  at: number;
}

function profileKp(profile: unknown): number {
  const kp = (profile as { kp?: unknown } | null)?.kp;
  return typeof kp === 'number' && Number.isFinite(kp) ? Math.max(0, Math.floor(kp)) : 0;
}

function doneKeys(profile: unknown): Set<string> {
  const raw = (profile as { giftsDone?: unknown } | null)?.giftsDone;
  return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []);
}

/** Hediyeye kullanılabilir KP: kayıtlı profilin KP'si eksi açık borçlar. */
export function giftBalance(rec: AccountRecord): number {
  return profileKp(rec.profile) - (rec.giftDebits ?? []).reduce((n, d) => n + d.kp, 0);
}

/**
 * Hediye harcaması (AccountDO içinde, hesap başına sıralı). Aynı anahtar ikinci kez gelirse yeniden düşülmez
 * (`ok`, değişiklik yok). Bakiye yetmezse `kp`, çok açık borç varsa `hata`.
 */
export function giftSpend(rec: AccountRecord, key: string, kp: number, now: number): { rec: AccountRecord | null; result: GiftResult } {
  if (!key || key.length > 80 || !Number.isInteger(kp) || kp <= 0) return { rec: null, result: 'hata' };
  if (rec.giftDebits?.some((d) => d.key === key)) return { rec: null, result: 'ok' };
  if ((rec.giftDebits?.length ?? 0) >= GIFT_OPEN_MAX) return { rec: null, result: 'hata' };
  if (giftBalance(rec) < kp) return { rec: null, result: 'kp' };
  return { rec: bumpCount(addKpDebit(rec, key, kp, now)!, 'gifts'), result: 'ok' };
}

/** Hesaba KP borcu yazar (hediye, KP ile alınan kutu); bakiyeyi çağıran denetler. Çok açık borç varsa null. */
export function addKpDebit(rec: AccountRecord, key: string, kp: number, now: number): AccountRecord | null {
  const open = rec.giftDebits ?? [];
  return open.length >= GIFT_OPEN_MAX ? null : { ...rec, giftDebits: [...open, { key, kp, at: now }] };
}

/** Odanın hediye harcaması hesap deposunda (AccountDO / yerel sunucu): yükle, düş, yaz. Hesap yoksa `hesap`. */
export async function giftCharge(store: AccountStore, key: string, kp: number, now: number): Promise<GiftResult> {
  const rec = await store.load();
  if (!rec) return 'hesap';
  const r = giftSpend(rec, key, kp, now);
  if (r.rec) await store.save(r.rec);
  return r.result;
}

/** Profil yazılırken: profilin `giftsDone` listesindeki borçlar kapanır (istemci KP'yi düştü). */
export function closeGiftDebits(rec: AccountRecord, profile: unknown): AccountRecord {
  const open = rec.giftDebits;
  if (!open?.length) return rec;
  const done = doneKeys(profile);
  if (!done.size) return rec;
  const left = open.filter((d) => !done.has(d.key));
  if (left.length === open.length) return rec;
  const { giftDebits: _, ...rest } = rec;
  return left.length ? { ...rest, giftDebits: left } : rest;
}

/** Koltuk başına kayan pencere (oda içinde; kullanıcıya görünmez taban). */
export class GiftLimiter {
  private hits = new Map<number, number[]>();
  constructor(private max = GIFT_RATE.max, private windowMs = GIFT_RATE.windowMs) {}
  allow(seat: number, now: number): boolean {
    const list = (this.hits.get(seat) ?? []).filter((t) => now - t < this.windowMs);
    if (list.length >= this.max) {
      this.hits.set(seat, list);
      return false;
    }
    list.push(now);
    this.hits.set(seat, list);
    return true;
  }
}
