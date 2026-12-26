import type { AccountRecord, AccountStore, ApiResult } from './account';
import { trDayNum } from './pass';
import { isTesterRecord } from './spectate';

/**
 * Günlük toplam sayaçlar: kaç kişi geldi, oynadı, döndü. Yalnız sayılar tutulur; toplamlarda hesap kimliği, ağ adresi
 * ya da cihaz bilgisi yoktur. Ayar (GUNLUK_SAYAC) yokken hiçbir şey yazılmaz, uç 404'tür.
 *
 *   GET /v1/owner/sayac → { bugun, gunler: [{ gun: '2027-01-20', yeni, gelen, … }] }  (yalnız yapımcı hesabı)
 *
 * - Gün İstanbul takvimidir. Dönüş, hesabın AÇILDIĞI günün satırına yazılır (don1: ertesi gün, don7: yedinci gün).
 * - Aynı kişi bir günde bir kez sayılsın diye hesaba yalnız son sayılan ve son oynanan gün yazılır; hesapla silinir.
 * - Test oyuncusu ve yapımcı hesapları sayılmaz.
 * - El ve öğretici bilgisi cihazın bildirdiğidir: eğilim içindir, ödüle bağlanmaz.
 */
export const SAYAC_PATH = '/v1/owner/sayac';

/** oda / katilan kişi değil olaydır: kurulan arkadaş odası, kodla katılma. */
export const SAYAC_ALANLARI = ['yeni', 'gelen', 'oynayan', 'ilkEl', 'ogretici', 'davet', 'oda', 'katilan', 'don1', 'don7'] as const;
export type SayacAlan = (typeof SAYAC_ALANLARI)[number];
/** Bir günün (gün numarası) bir sayacı bir artar. */
export type SayacArtis = [gun: number, alan: SayacAlan];
export type SayacGun = Partial<Record<SayacAlan, number>>;

/** Hesaptaki işaret. g / o: son sayılan / son oynanan gün; y: hesap sayım açıkken açıldı (dönüşü ve ilk eli sayılır). */
export interface SayacIsareti {
  g: number;
  o?: number;
  y?: 1;
}

export const sayacAcik = (env: { GUNLUK_SAYAC?: string }): boolean => env.GUNLUK_SAYAC === '1';

const el = (profile: unknown): number => {
  const n = (profile as { stats?: { roundsPlayed?: unknown } } | null)?.stats?.roundsPlayed;
  return typeof n === 'number' && n > 0 ? n : 0;
};
const ogreticili = (profile: unknown): boolean => {
  const b = (profile as { badges?: unknown } | null)?.badges;
  return Array.isArray(b) && b.includes('tutorial');
};

/** Profil yazımının öncesi ve sonrası. */
export interface ProfilYazimi {
  once: unknown;
  sonra: unknown;
}

/** Depoyu sarar: yapılan profil yazımının öncesini ve sonrasını, aynı okuma-yazmadan yakalar. */
export function yazimIzle(store: AccountStore): { store: AccountStore; yazim: () => ProfilYazimi | undefined } {
  let son: AccountRecord | null = null;
  let y: ProfilYazimi | undefined;
  return {
    store: {
      load: async () => (son = await store.load()),
      save: async (r) => {
        const once = son;
        await store.save(r);
        if (once && r.rev === once.rev + 1) y = { once: once.profile, sonra: r.profile };
        son = r;
      },
      wipe: () => store.wipe(),
    },
    yazim: () => y,
  };
}

const sayilmaz = (rec: AccountRecord, id: string, ownerIds: readonly string[]) => isTesterRecord(rec) || ownerIds.includes(id);

/** Yeni açılmış hesap: işareti yazar, artacak sayaçları döner. */
export async function sayacYeni(store: AccountStore, now = Date.now()): Promise<SayacArtis[]> {
  const rec = await store.load();
  if (!rec || rec.sayac) return [];
  const g = trDayNum(now);
  await store.save({ ...rec, sayac: { g, y: 1 } });
  return [[g, 'yeni'], [g, 'gelen']];
}

/** Hesap açıldı ya da profili yazıldı: işareti yeniler, artacak sayaçları döner. */
export async function sayacGeldi(store: AccountStore, id: string, ownerIds: readonly string[], yazim?: ProfilYazimi, now = Date.now()): Promise<SayacArtis[]> {
  const rec = await store.load();
  if (!rec || sayilmaz(rec, id, ownerIds)) return [];
  const gun = trDayNum(now);
  const onceki = rec.sayac;
  const next: SayacIsareti = { ...onceki, g: gun };
  const art: SayacArtis[] = [];
  if (onceki?.g !== gun) {
    art.push([gun, 'gelen']);
    const acilis = trDayNum(rec.createdAt);
    if (onceki?.y && gun - acilis === 1) art.push([acilis, 'don1']);
    if (onceki?.y && gun - acilis === 7) art.push([acilis, 'don7']);
  }
  if (yazim && el(yazim.sonra) > el(yazim.once)) {
    if (onceki?.o !== gun) art.push([gun, 'oynayan']);
    next.o = gun;
    if (onceki?.y && !el(yazim.once)) art.push([gun, 'ilkEl']);
  }
  if (yazim && ogreticili(yazim.sonra) && !ogreticili(yazim.once)) art.push([gun, 'ogretici']);
  // önce işaret: sayaca ulaşılamazsa sayı eksik kalır, aynı kişi iki kez sayılmaz
  if (next.g !== onceki?.g || next.o !== onceki?.o) await store.save({ ...rec, sayac: next });
  return art;
}

/** Davet kaydı başarıyla yazıldı. */
export async function sayacDavet(store: AccountStore, id: string, ownerIds: readonly string[], now = Date.now()): Promise<SayacArtis[]> {
  const rec = await store.load();
  return !rec || sayilmaz(rec, id, ownerIds) ? [] : [[trDayNum(now), 'davet']];
}

/** Toplamların deposu: gün başına bir satır. */
export interface SayacDeposu {
  get(gun: number): Promise<SayacGun | null>;
  put(gun: number, satir: SayacGun): Promise<void>;
  all(): Promise<[number, SayacGun][]>;
}

export async function sayacEkle(depo: SayacDeposu, art: readonly SayacArtis[]): Promise<void> {
  for (const gun of new Set(art.map(([g]) => g))) {
    const satir: SayacGun = { ...(await depo.get(gun)) };
    for (const [g, alan] of art) if (g === gun) satir[alan] = (satir[alan] ?? 0) + 1;
    await depo.put(gun, satir);
  }
}

const gunAdi = (gun: number) => new Date(gun * 86_400_000).toISOString().slice(0, 10);

/** Yapımcının okuduğu tablo: eskiden yeniye, her satırda bütün sayaçlar. */
export function sayacTablosu(satirlar: readonly [number, SayacGun][], now = Date.now()) {
  return {
    bugun: gunAdi(trDayNum(now)),
    gunler: [...satirlar]
      .sort((a, b) => a[0] - b[0])
      .map(([gun, s]) => ({ gun: gunAdi(gun), ...(Object.fromEntries(SAYAC_ALANLARI.map((a) => [a, s[a] ?? 0])) as Record<SayacAlan, number>) })),
  };
}

/** Yapımcı okuması: kimlik listede ve anahtar doğru olmalı. */
export async function ownerSayac(
  store: AccountStore,
  id: string,
  secret: string,
  ownerIds: readonly string[],
  matches: (rec: AccountRecord, secret: string) => Promise<boolean>,
  oku: () => Promise<[number, SayacGun][]>,
  now = Date.now(),
): Promise<ApiResult> {
  if (!ownerIds.includes(id)) return { status: 403, body: { error: 'Bunu yapma yetkin yok.' } };
  const rec = await store.load();
  if (!rec || !(await matches(rec, secret))) return { status: 401, body: { error: 'Hesap bulunamadı.' } };
  return { status: 200, body: sayacTablosu(await oku(), now) };
}
