/**
 * Yapımcının gelen kutusu: yapımcıya mesajlar ve oyuncu bildirimleri tek listede. Sunucudan bağımsız saf mantık:
 * Worker (`destek:kutu` adlı AccountDO) ve yerel Node sunucusu aynı işlevleri kullanır.
 *
 * - `mesaj`: oyuncunun yazdığı, her biri ayrı iş. `bildirim`: bildirilen oyuncu başına tek iş; yeni bildirim aynı işe
 *   eklenir, kapalıysa yeniden açar. Kendiliğinden yaptırım yok: kararı yapımcı verir.
 * - Bildirenin kimliği yazılmaz; yalnız aynı kişinin tekrarını tanıyan özet durur, hiçbir yanıtta yer almaz.
 * - Ağ adresi ve e-posta yazılmaz. Hesap silinince mesajları, hakkındaki iş ve yaptığı bildirimler silinir; kapanan iş ve eskiyen
 *   bildirim süresi dolunca kendiliğinden silinir.
 * - İki özellik ayrı ayrı açılır (sunucu ayarı); kapalıyken uçlar yoktur (404), odadaki ileti yok sayılır.
 *
 * Uç noktalar (JSON, Authorization: Bearer id.anahtar):
 *   POST /v1/destek { tur, text, key, surum?, cihaz? } → 201 { ok }
 *   POST /v1/bildir { ref, neden }                     → { ok, message }   (ref: arkadaş ya da istek)
 *   GET  /v1/owner/kutu?tur=&durum=&sonra=             → KutuListe         (yalnız yapımcı)
 *   POST /v1/owner/kutu/durum { ref, durum }           → { ok, is }
 *   POST /v1/owner/kutu/yanit { ref, text, key }       → { ok, is }        (oyuncunun Posta kutusuna düşer)
 *   POST /v1/owner/kutu/ad { ref }                     → { ok, is }        (yalnız bildirimde)
 */
import { type AccountRecord, type AccountStore, type ApiResult, type OwnerLogEntry, addOwnerLog, secretMatches, sha256Hex } from './account';
import { KADRO_ONEK } from './kadro';
import { nameKey } from './nametext';
import { type SayiView, sayiView } from './oyunSayi';
import { POSTA, addMail, plainText } from './posta';
import { isTesterRecord } from './spectate';
import { socialOf } from './social';
import { testerShortId } from './testers';

const DAY = 86_400_000;

export const DESTEK = {
  textMax: 1000,
  /** Hesap başına günde. */
  mesajGun: 5,
  bildirGun: 20,
  /** Ağ başına saatte (yalnız bellekte sayılır). */
  ipSaat: 20,
  /** Mesaj: iş KAPANDIKTAN sonra bu kadar (kullanıcı kararı). Açık mesaj silinmez. */
  mesajMs: 90 * DAY,
  /** Veri başvurusu en geç bu sürede yanıtlanır. */
  veriMs: 30 * DAY,
  /** Bildirim ve işteki işlem: YAPILDIĞI andan bu kadar; işin açık ya da kapalı olması değiştirmez. */
  bildirimMs: 90 * DAY,
  /** Kutudaki en çok iş; dolunca önce kapalı olanlar düşer. */
  max: 2000,
  /** Bir işte en çok bildiren. */
  kisiMax: 200,
  sayfa: 20,
  sonMax: 5,
} as const;

/** `veri`: kişisel veri başvurusu (bilgi, düzeltme, silme); yapımcıya yanıt için son gün de gösterilir. */
export const DESTEK_TUR = ['hata', 'oneri', 'hesap', 'veri', 'diger'] as const;
export type DestekTur = (typeof DESTEK_TUR)[number];
export const BILDIR_NEDEN = ['ad', 'taciz', 'bekletme', 'hile', 'diger'] as const;
export type BildirNeden = (typeof BILDIR_NEDEN)[number];
export const IS_DURUM = ['yeni', 'acik', 'kapali'] as const;
export type IsDurum = (typeof IS_DURUM)[number];

export const isBildirNeden = (x: unknown): x is BildirNeden => BILDIR_NEDEN.includes(x as BildirNeden);

const kadroIsi = (is: { acct: string }): boolean => is.acct.startsWith(KADRO_ONEK);

/** Hesap kaydındaki sıklık sayacı: mesaj anahtarları ve bildirim anları (son bir gün). */
export interface DestekData {
  m?: { key: string; at: number }[];
  b?: number[];
}

// ------------------------------------------------------------------ kayıt

interface IsBase {
  ref: string;
  durum: IsDurum;
  /** Son hareket. */
  at: number;
  /** Mesajı yazanın / bildirilenin hesabı. Yapımcı dahil hiçbir yanıta yazılmaz. */
  acct: string;
  /** O andaki adı. */
  ad: string;
  /** Kapandığı an. */
  kapandi?: number;
}

export interface MesajRec extends IsBase {
  k: 'mesaj';
  tur: DestekTur;
  text: string;
  surum: string;
  cihaz: 'telefon' | 'bilgisayar';
  yanit?: { text: string; at: number };
  /** Yalnız veri başvurusunda: yanıt için son gün. */
  son?: number;
}

export interface BildirimRec extends IsBase {
  k: 'bildirim';
  /** Bildiren başına tek satır (h: tek yönlü özet), eskiden yeniye. */
  by: { h: string; neden: BildirNeden; at: number; oda?: string }[];
  islem?: { ne: 'uyari' | 'ad'; at: number }[];
}

export type IsRec = MesajRec | BildirimRec;

/** Kutunun deposu: her iş ayrı kayıt. */
export interface KutuStore {
  all(): Promise<IsRec[]>;
  get(ref: string): Promise<IsRec | null>;
  put(is: IsRec): Promise<void>;
  del(refs: string[]): Promise<void>;
}

export interface BildirimGirdi {
  from: string;
  acct: string;
  ad: string;
  neden: BildirNeden;
  oda?: string;
}

/** Eskiyen bildirim ve işlemleri düşmüş iş; tamamen süresi dolduysa null. */
function fresh(is: IsRec, now: number): IsRec | null {
  if (is.k === 'mesaj') return is.kapandi !== undefined && now - is.kapandi >= DESTEK.mesajMs ? null : is;
  const live = (x: { at: number }) => now - x.at < DESTEK.bildirimMs;
  const by = is.by.filter(live);
  if (!by.length) return null;
  const islem = is.islem?.filter(live);
  if (by.length === is.by.length && islem?.length === is.islem?.length) return is;
  const { islem: _, ...rest } = is;
  return { ...rest, by, ...(islem?.length ? { islem } : {}) };
}

/** İşin bir sonraki temizlik anı (yoksa null). */
function dueAt(is: IsRec): number | null {
  if (is.k === 'mesaj') return is.kapandi !== undefined ? is.kapandi + DESTEK.mesajMs : null;
  return Math.min(...[...is.by, ...(is.islem ?? [])].map((x) => x.at)) + DESTEK.bildirimMs;
}

/** Süresi dolanları siler; bir sonraki temizlik anını döner (yoksa null). */
export async function kutuSweep(store: KutuStore, now = Date.now()): Promise<number | null> {
  const gone: string[] = [];
  let next: number | null = null;
  for (const is of await store.all()) {
    const f = fresh(is, now);
    if (!f) {
      gone.push(is.ref);
      continue;
    }
    if (f !== is) await store.put(f);
    const d = dueAt(f);
    if (d !== null && (next === null || d < next)) next = d;
  }
  if (gone.length) await store.del(gone);
  return next;
}

/** Yeni işe yer var mı: kutu doluysa en eski kapalı iş düşer; hepsi açıksa false. */
async function room(store: KutuStore): Promise<boolean> {
  const all = await store.all();
  if (all.length < DESTEK.max) return true;
  const old = all.filter((x) => x.durum === 'kapali').sort((a, b) => a.at - b.at)[0];
  if (!old) return false;
  await store.del([old.ref]);
  return true;
}

/** Yeni mesaj. Aynı kimlik ikinci kez gelirse değişmez. Kutu doluysa false. */
export async function kutuMesaj(store: KutuStore, is: MesajRec): Promise<boolean> {
  if (await store.get(is.ref)) return true;
  if (!(await room(store))) return false;
  await store.put(is);
  return true;
}

/** Bildirim: hedefin tek işine eklenir. Aynı kişinin yenisi eskisinin yerine geçer. */
export async function kutuBildir(store: KutuStore, g: BildirimGirdi, now = Date.now()): Promise<void> {
  const ref = await refOf('bildirim', g.acct);
  const h = await bildirenOf(ref, g.from);
  const had = await store.get(ref);
  const cur = had && (fresh(had, now) as BildirimRec | null);
  if (!cur && !had && !(await room(store))) return;
  const by = [...(cur?.by ?? []).filter((x) => x.h !== h), { h, neden: g.neden, at: now, ...(g.oda ? { oda: g.oda } : {}) }].slice(-DESTEK.kisiMax);
  await store.put({ k: 'bildirim', ref, acct: g.acct, ad: g.ad, at: now, durum: cur?.durum === 'acik' ? 'acik' : 'yeni', by, ...(cur?.islem ? { islem: cur.islem } : {}) });
}

const bildirenOf = (ref: string, from: string) => refOf('bildiren', `${ref}:${from}`);

/** Hesap silindi: mesajları, hakkındaki iş ve başkaları hakkındaki bildirimleri silinir. Bildirimi kalmayan iş de gider. */
export async function kutuForget(store: KutuStore, acct: string): Promise<void> {
  const all = await store.all();
  const refs = all.filter((x) => x.acct === acct).map((x) => x.ref);
  if (refs.length) await store.del(refs);
  const others = all.flatMap((x) => (x.k === 'bildirim' && x.acct !== acct ? [x.ref] : []));
  const mine = await Promise.all(others.map(async (ref) => [ref, await bildirenOf(ref, acct)] as const));
  for (const [ref, h] of mine) {
    // özetler hesaplanırken iş değişmiş olabilir: güncel hâli okunur
    const is = await store.get(ref);
    if (is?.k !== 'bildirim' || !is.by.some((x) => x.h === h)) continue;
    const by = is.by.filter((x) => x.h !== h);
    if (by.length) await store.put({ ...is, by });
    else await store.del([ref]);
  }
}

/** İşin kimliği: tek yönlü özet (hesap kimliği okunmaz; aynı girdi aynı kimliği verir). */
async function refOf(kind: string, x: string): Promise<string> {
  return (await sha256Hex(`kut-kutu:${kind}:${x}`)).slice(0, 16);
}

export interface KutuFiltre {
  tur?: IsRec['k'];
  durum?: IsDurum;
  sonra?: string;
}

export interface KutuSayfa {
  list: IsRec[];
  sonra?: string;
  yeni: { mesaj: number; bildirim: number };
}

const orderOf = (a: IsRec, b: IsRec) => b.at - a.at || (a.ref < b.ref ? -1 : 1);

/** Bir sayfa: yeniden eskiye. Durum verilmezse kapanmamış işler. */
export async function kutuList(store: KutuStore, f: KutuFiltre, now = Date.now()): Promise<KutuSayfa> {
  const all = (await store.all()).flatMap((x) => fresh(x, now) ?? []);
  const count = (k: IsRec['k']) => all.filter((x) => x.k === k && x.durum === 'yeni').length;
  const cur = /^(\d{1,16})\.([0-9a-f]{16})$/.exec(f.sonra ?? '');
  const rows = all
    .filter((x) => (!f.tur || x.k === f.tur) && (f.durum ? x.durum === f.durum : x.durum !== 'kapali'))
    .sort(orderOf)
    .filter((x) => !cur || x.at < Number(cur[1]) || (x.at === Number(cur[1]) && x.ref > cur[2]));
  const list = rows.slice(0, DESTEK.sayfa);
  const last = list[list.length - 1];
  return { list, ...(rows.length > list.length && last ? { sonra: `${last.at}.${last.ref}` } : {}), yeni: { mesaj: count('mesaj'), bildirim: count('bildirim') } };
}

export type KutuIslem = { ne: 'durum'; durum: IsDurum } | { ne: 'yanit'; text: string } | { ne: 'ad' };

/** Yapımcının işlemini işe yazar. İş yoksa null. Sıra değişmesin diye `at` aynı kalır. */
export async function kutuIsle(store: KutuStore, ref: string, x: KutuIslem, now = Date.now()): Promise<IsRec | null> {
  const had = await store.get(ref);
  const is = had && fresh(had, now);
  if (!is) return null;
  let next: IsRec;
  if (x.ne === 'durum') {
    const { kapandi, ...rest } = is;
    next = { ...rest, durum: x.durum, ...(x.durum === 'kapali' ? { kapandi: kapandi ?? now } : {}) } as IsRec;
  } else {
    const durum = is.durum === 'yeni' ? 'acik' : is.durum;
    if (is.k === 'mesaj') next = x.ne === 'yanit' ? { ...is, durum, yanit: { text: x.text, at: now } } : is;
    else next = { ...is, durum, islem: [...(is.islem ?? []), { ne: x.ne === 'ad' ? ('ad' as const) : ('uyari' as const), at: now }].slice(-10) };
  }
  if (next !== is) await store.put(next);
  return next;
}

/** Bellekte kutu (yerel sunucu ve testler). */
export function memoryKutu(): KutuStore & { map: Map<string, IsRec> } {
  const map = new Map<string, IsRec>();
  return {
    map,
    all: async () => [...map.values()],
    get: async (ref) => map.get(ref) ?? null,
    put: async (is) => void map.set(is.ref, is),
    del: async (refs) => refs.forEach((r) => map.delete(r)),
  };
}

// ------------------------------------------------------------------ oyuncu tarafı

const err = (status: number, message: string, extra: Record<string, unknown> = {}): ApiResult => ({ status, body: { error: message, ...extra } });
const GONE = 'Hesap bulunamadı.';
const nameOf = (rec: AccountRecord) => rec.nameReg?.display ?? rec.card?.name ?? 'Misafir';
const keyOk = (k: unknown): k is string => typeof k === 'string' && /^[\w-]{6,40}$/.test(k);

function destekOf(rec: AccountRecord, now: number): Required<DestekData> {
  return { m: (rec.destek?.m ?? []).filter((x) => now - x.at < DAY), b: (rec.destek?.b ?? []).filter((t) => now - t < DAY) };
}

/** Yapımcıya mesaj. Aynı `key` ile yeniden gönderim ikinci mesaj açmaz ve haktan düşmez. */
export async function destekGonder(store: AccountStore, id: string, secret: string, body: unknown, put: (is: MesajRec) => Promise<boolean>, now = Date.now()): Promise<ApiResult> {
  const first = await store.load();
  if (!first || !(await secretMatches(first, secret, now))) return err(401, GONE);
  const b = (body ?? {}) as Record<string, unknown>;
  const text = plainText(b.text, true);
  if (!DESTEK_TUR.includes(b.tur as DestekTur)) return err(400, 'Konu seç.', { field: 'tur' });
  if (!text || [...text].length > DESTEK.textMax) return err(400, `Mesaj 1–${DESTEK.textMax} karakter olmalı.`, { field: 'text' });
  if (!keyOk(b.key)) return err(400, 'Bir şeyler ters gitti, oyunu kapatıp yeniden aç.');
  const key = b.key;
  const ref = await refOf('mesaj', `${id}:${key}`);
  // özetler hesaplanırken başka istek işlenmiş olabilir: kayıt yeniden okunur, hak gönderimden önce ayrılır
  const rec = await store.load();
  if (!rec) return err(401, GONE);
  // veri başvurusu bir haktır: hiç oynamamış hesap da gönderebilir
  if (b.tur !== 'veri' && (rec.card?.games ?? 0) < 1 && !isTesterRecord(rec)) return err(403, 'Mesaj göndermek için önce bir oyun bitir.', { reason: 'erken' });
  const d = destekOf(rec, now);
  if (!d.m.some((x) => x.key === key)) {
    if (d.m.length >= DESTEK.mesajGun) return err(429, 'Bugün çok mesaj gönderdin, yarın tekrar yazabilirsin.');
    await store.save({ ...rec, destek: { ...d, m: [...d.m, { key, at: now }] } });
  }
  const surum = typeof b.surum === 'string' ? b.surum.replace(/[^\w.+-]/g, '').slice(0, 24) : '';
  const is: MesajRec = { k: 'mesaj', ref, acct: id, ad: nameOf(rec), at: now, durum: 'yeni', tur: b.tur as DestekTur, text, surum, cihaz: b.cihaz === 'telefon' ? 'telefon' : 'bilgisayar', ...(b.tur === 'veri' ? { son: now + DESTEK.veriMs } : {}) };
  const done = await put(is).catch(() => null);
  if (!done) return err(503, 'Şu an gönderilemedi, biraz sonra yeniden dene.');
  return { status: 201, body: { ok: true } };
}

/** Bildirenin hakkı. Yalnız bildirene bağlıdır: kimi bildirdiği sonucu değiştirmez. */
export type BildirHak = 'ok' | 'bekle' | 'hesap' | 'hata';

export function bildirYanit(r: BildirHak): { ok: boolean; message: string } {
  if (r === 'ok') return { ok: true, message: 'Şikâyetin alındı.' };
  return { ok: false, message: r === 'bekle' ? 'Çok sık şikâyet ettin, biraz sonra yeniden dene.' : r === 'hesap' ? 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' : 'Şu an gönderilemedi, biraz sonra yeniden dene.' };
}

/** Bir bildirim hakkı harcar (kimliği oda ya da jeton doğrulamıştır). */
export async function bildirHak(store: AccountStore, now = Date.now()): Promise<BildirHak> {
  const rec = await store.load();
  if (!rec) return 'hesap';
  const d = destekOf(rec, now);
  if (d.b.length >= DESTEK.bildirGun) return 'bekle';
  await store.save({ ...rec, destek: { ...d, b: [...d.b, now] } });
  return 'ok';
}

/** Arkadaş ya da istek listesinden bildirme. */
export async function bildirArkadas(store: AccountStore, id: string, secret: string, body: unknown, put: (g: BildirimGirdi) => Promise<void>, now = Date.now()): Promise<ApiResult> {
  const rec = await store.load();
  if (!rec || !(await secretMatches(rec, secret, now))) return err(401, GONE);
  const b = (body ?? {}) as Record<string, unknown>;
  if (!isBildirNeden(b.neden)) return err(400, 'Neden seç.', { field: 'neden' });
  const s = socialOf(rec);
  const hit = [...s.friends, ...s.incoming, ...s.outgoing].find((x) => x.ref === b.ref);
  if (!hit) return err(404, 'Oyuncu bulunamadı.');
  const r = await bildirHak(store, now);
  const y = bildirYanit(r);
  if (!y.ok) return err(r === 'bekle' ? 429 : 503, y.message);
  try {
    await put({ from: id, acct: hit.id, ad: hit.card?.name ?? 'Misafir', neden: b.neden });
  } catch {
    return err(503, bildirYanit('hata').message);
  }
  return { status: 200, body: y };
}

export type DestekOp = 'mesaj' | 'bildir';

export function destekOpOf(method: string, path: string): DestekOp | null {
  if (method !== 'POST') return null;
  return path === '/v1/destek' ? 'mesaj' : path === '/v1/bildir' ? 'bildir' : null;
}

// ------------------------------------------------------------------ yapımcı tarafı

interface IsOrtak {
  ref: string;
  durum: IsDurum;
  at: number;
  ad: string;
  /** Adı sonradan değiştiyse bugünkü adı. */
  simdi?: string;
  short: string;
}

export interface MesajView extends IsOrtak {
  k: 'mesaj';
  tur: DestekTur;
  text: string;
  surum: string;
  cihaz: 'telefon' | 'bilgisayar';
  yanit?: { text: string; at: number };
  /** Yalnız veri başvurusunda: yanıt için son gün. */
  son?: number;
}

export interface BildirimView extends IsOrtak {
  k: 'bildirim';
  /** Kaç farklı oyuncu bildirdi. */
  kisi: number;
  nedenler: Partial<Record<BildirNeden, number>>;
  /** Son bildirimler, yeniden eskiye. */
  son: { neden: BildirNeden; at: number; oda?: string }[];
  islem?: { ne: 'uyari' | 'ad'; at: number }[];
  /** Bildirilen hesabın günlük oyun sayıları (oyunSayi.ts); ayar kapalıysa ya da sayı yoksa alan yok. */
  sayi?: SayiView;
}

export type IsView = MesajView | BildirimView;

export interface KutuListe {
  list: IsView[];
  sonra?: string;
  yeni: { mesaj: number; bildirim: number };
}

export function isView(is: IsRec, name?: string, sayi?: SayiView): IsView {
  const base: IsOrtak = { ref: is.ref, durum: is.durum, at: is.at, ad: kadroIsi(is) ? `${is.ad} (kadro)` : is.ad, short: testerShortId(is.acct), ...(name && name !== is.ad ? { simdi: name } : {}) };
  if (is.k === 'mesaj') return { ...base, k: 'mesaj', tur: is.tur, text: is.text, surum: is.surum, cihaz: is.cihaz, ...(is.yanit ? { yanit: is.yanit } : {}), ...(is.son ? { son: is.son } : {}) };
  const nedenler: BildirimView['nedenler'] = {};
  for (const x of is.by) nedenler[x.neden] = (nedenler[x.neden] ?? 0) + 1;
  const son = is.by.slice(-DESTEK.sonMax).reverse().map(({ neden, at, oda }) => ({ neden, at, ...(oda ? { oda } : {}) }));
  return { ...base, k: 'bildirim', kisi: is.by.length, nedenler, son, ...(is.islem ? { islem: is.islem } : {}), ...(sayi ? { sayi } : {}) };
}

export type OwnerKutuOp = 'list' | 'durum' | 'yanit' | 'ad';

export function ownerKutuOpOf(method: string, path: string): OwnerKutuOp | null {
  if (path === '/v1/owner/kutu') return method === 'GET' ? 'list' : null;
  const m = /^\/v1\/owner\/kutu\/(durum|yanit|ad)$/.exec(path);
  return m && method === 'POST' ? (m[1] as OwnerKutuOp) : null;
}

/** Yapımcı işlemlerinin dış dünyası: kutu ve hedef hesaplar. */
export interface OwnerKutuEnv {
  ownerIds: readonly string[];
  list(f: KutuFiltre): Promise<KutuSayfa>;
  get(ref: string): Promise<IsRec | null>;
  isle(ref: string, x: KutuIslem): Promise<IsRec | null>;
  forget(acct: string): Promise<void>;
  /** Hesabın bugünkü adı; hesap yoksa null. `sayilar`: hesap bildirilmiş, oyun sayıları da istenir (ayar açıksa gelir). */
  peek(acct: string, sayilar: boolean): Promise<{ name: string; sayi?: SayiView } | null>;
  /** Oyuncunun Posta kutusuna mesaj; hesap yoksa false. */
  mail(acct: string, item: { id: string; title: string; text: string }): Promise<boolean>;
  takeName(acct: string, key: string): Promise<'ok' | 'gone' | 'changed'>;
}

const IS_GONE = 'Bu kayıt artık yok, liste yenilendi.';
export const AD_ALINDI = { title: 'Oyun adın kaldırıldı', text: 'Oyun adın kurallara uymadığı için kaldırıldı. Yeni bir ad seçebilirsin; ilerlemen aynen duruyor.' } as const;

/** Hedef hesap tarafı: bugünkü ad; `sayilar` (ayar açık) ise oyun sayıları da. */
export async function kutuPeek(store: AccountStore, sayilar = false, now = Date.now()): Promise<{ name: string; sayi?: SayiView } | null> {
  const rec = await store.load();
  const sayi = rec && sayilar ? sayiView(rec, now) : undefined;
  return rec && { name: nameOf(rec), ...(sayi ? { sayi } : {}) };
}

/** Hedef hesap tarafı: Posta kutusuna yapımcı mesajı (aynı kimlik ikinci kez eklenmez). */
export async function kutuMail(store: AccountStore, item: { id: string; title: string; text: string }, now = Date.now()): Promise<boolean> {
  const rec = await store.load();
  if (!rec) return false;
  const next = addMail(rec, { ...item, k: 'bilgi', at: now }, now);
  if (next !== rec) await store.save(next);
  return true;
}

/** Yapımcının gelen kutusu: yetki (OWNER_IDS + oturum), işlem, kendi kaydına satır. */
export async function ownerKutu(store: AccountStore, id: string, secret: string, op: OwnerKutuOp, body: unknown, env: OwnerKutuEnv, now = Date.now()): Promise<ApiResult> {
  if (!env.ownerIds.includes(id)) return err(403, 'Bunu yapma yetkin yok.');
  const rec = await store.load();
  if (!rec || !(await secretMatches(rec, secret, now))) return err(401, GONE);
  const b = (body ?? {}) as Record<string, unknown>;
  if (op === 'list') {
    const p = await env.list({
      ...(b.tur === 'mesaj' || b.tur === 'bildirim' ? { tur: b.tur } : {}),
      ...(IS_DURUM.includes(b.durum as IsDurum) ? { durum: b.durum as IsDurum } : {}),
      ...(typeof b.sonra === 'string' ? { sonra: b.sonra } : {}),
    });
    const accts = [...new Set(p.list.map((x) => x.acct))];
    const bildirilen = new Set(p.list.flatMap((x) => (x.k === 'bildirim' ? [x.acct] : [])));
    // ulaşılamayan hesap (hata) satırı düşürmez; olmayan hesap (null) düşürür ve kutudan silinir
    const names = new Map(await Promise.all(accts.map(async (a) => [a, kadroIsi({ acct: a }) ? undefined : await env.peek(a, bildirilen.has(a)).catch(() => undefined)] as const)));
    const gone = accts.filter((a) => names.get(a) === null);
    for (const a of gone) await env.forget(a).catch(() => {});
    const yeni = { ...p.yeni };
    for (const x of p.list) if (gone.includes(x.acct) && x.durum === 'yeni') yeni[x.k] = Math.max(0, yeni[x.k] - 1);
    const reply: KutuListe = { list: p.list.filter((x) => !gone.includes(x.acct)).map((x) => isView(x, names.get(x.acct)?.name, names.get(x.acct)?.sayi)), ...(p.sonra ? { sonra: p.sonra } : {}), yeni };
    return { status: 200, body: reply };
  }
  const ref = typeof b.ref === 'string' && /^[0-9a-f]{16}$/.test(b.ref) ? b.ref : '';
  if (!ref) return err(400, 'Bir şeyler ters gitti, oyunu kapatıp yeniden aç.');
  const done = async (x: KutuIslem, log?: OwnerLogEntry['op']): Promise<ApiResult> => {
    const next = await env.isle(ref, x);
    if (!next) return err(404, IS_GONE);
    if (log) {
      const cur = (await store.load()) ?? rec;
      await store.save(addOwnerLog(cur, { at: now, op: log }));
    }
    const who = kadroIsi(next) ? null : await env.peek(next.acct, next.k === 'bildirim').catch(() => null);
    return { status: 200, body: { ok: true, is: isView(next, who?.name, who?.sayi) } };
  };
  if (op === 'durum') return IS_DURUM.includes(b.durum as IsDurum) ? done({ ne: 'durum', durum: b.durum as IsDurum }) : err(400, 'Bir şeyler ters gitti, oyunu kapatıp yeniden aç.');
  const is = await env.get(ref);
  if (!is) return err(404, IS_GONE);
  if (kadroIsi(is)) return err(400, 'Bu ad kadrodan: hesabı yok, adı panelden değiştir.');
  const lost = async (): Promise<ApiResult> => {
    await env.forget(is.acct).catch(() => {});
    return err(404, IS_GONE);
  };
  if (op === 'yanit') {
    const text = plainText(b.text, true);
    if (!text || [...text].length > POSTA.textMax) return err(400, `Metin 1–${POSTA.textMax} karakter olmalı.`, { field: 'text' });
    if (!keyOk(b.key)) return err(400, 'Bir şeyler ters gitti, oyunu kapatıp yeniden aç.');
    const title = is.k === 'mesaj' ? 'Mesajına yanıt' : 'Oyun kuralları uyarısı';
    if (!(await env.mail(is.acct, { id: `y:${ref}:${b.key}`, title, text }))) return lost();
    return done({ ne: 'yanit', text }, 'kutuYanit');
  }
  if (is.k !== 'bildirim') return err(400, 'Bu işlem yalnız şikâyette yapılır.');
  if (env.ownerIds.includes(is.acct)) return err(403, 'Yapımcı hesabına uygulanmaz.');
  const r = await env.takeName(is.acct, nameKey(is.ad)).catch(() => null);
  if (!r) return err(503, 'Şu an yapılamadı, biraz sonra yeniden dene.');
  if (r === 'gone') return lost();
  if (r === 'changed') return err(409, 'Oyuncu bu arada adını değiştirmiş.', { reason: 'degisti' });
  // ad çoktan değişti: haber mesajı yazılamasa da işlem sürer
  await env.mail(is.acct, { id: `a:${ref}:${now.toString(36)}`, ...AD_ALINDI }).catch(() => false);
  return done({ ne: 'ad' }, 'kutuAd');
}
