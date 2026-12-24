import { trDayNum } from '@kut/core';
import { type Gain, type ThemeItem, THEMES, bindParcaHazir, grant, ownsTheme, profile, saveProfile, themeSlot } from './profile';

/**
 * Parça kutuları, istemci mantığı (K15). Ekran yok: ekranlar bu dosyadaki işlevleri çağırır.
 *
 * - Her şeyi sunucu belirler: kutunun içi açılırken çıkar, parça ve sayılar profil yanıtındaki `parca` alanıyla gelir.
 *   Alan yoksa (özellik kapalı, eski sunucu) mekanik yoktur ve hiçbir ekranda izi görünmez.
 * - KP bir kez eklenir: kimliği `grantsDone`da olan fiş yeniden işlenmez (posta ödülüyle aynı yol).
 * - Birleştirilen eşya sunucu "tamam" deyince sahipliğe girer.
 */
export const PARCA_GEREK = 7;

export type Derece = 'siradan' | 'seyrek' | 'nadir' | 'efsane';
type KutuDerece = Exclude<Derece, 'siradan'>;
export const KUTU_DERECELERI: readonly KutuDerece[] = ['seyrek', 'nadir', 'efsane'];
export type KutuKaynak = 'oyun' | 'gun' | 'hos' | 'kp' | 'pass' | 'video';

export interface Kutu {
  id: string;
  k: KutuKaynak;
}

export interface ParcaOran {
  seyrek: number;
  nadir: number;
  efsane: number;
  /** Aynı parçanın yeniden gelme olasılığı. */
  tekrar: number;
  kp: Record<KutuDerece, number>;
  /** Derece başına aynı anda toplanabilen eşya (sunucu göndermezse ekranda sayı yazılmaz). */
  acik?: Record<KutuDerece, number>;
}

export interface KutuSatis {
  fiyat: number;
  kalan: number;
  neden?: 'hafta' | 'dolu' | 'bitti';
}

export type Donusen = { id: string; esya: string; adet: number; kp?: number; gecen?: string };

export interface ParcaView {
  sahip: Record<string, number[]>;
  acik: string[];
  kutular: Kutu[];
  biten: KutuDerece[];
  gunAcik: boolean;
  /** Sıradaki 7. gün kutusunun en erken anı; yeni kutu verilmiyorsa yok. */
  gunAcilir?: number;
  /** Günün videoları: sayılan, kutu için gereken, bugünkü kutu verildi mi. Kaynak kapalıysa yok. */
  video?: { say: number; gerek: number; kutu: boolean };
  oran: ParcaOran | null;
  al: KutuSatis | null;
  donusen: Donusen[];
  /** Profile henüz işlenmemiş KP (kopya, biten derece, satın alınan eşyanın parçaları). */
  fis: { id: string; kp: number }[];
}

export type KutuSonuc =
  | { tur: 'parca'; esya: string; no: number; sayi: number; derece: KutuDerece }
  | { tur: 'kopya'; esya: string; no: number; derece: KutuDerece; kp: number; fis: string }
  | { tur: 'biten'; derece: KutuDerece; kp: number; fis: string };

type Yanit = { status: number; body: Record<string, unknown> } | null;

interface Net {
  /** Bu cihazdaki hesabın kimliği; hesap yoksa null. */
  id(): string | null;
  api(method: string, path: string, body?: unknown): Promise<Yanit>;
  /** Profili hemen buluta yazar (kutu alımı buluttaki KP'ye bakar). */
  flush(): Promise<void>;
  /** Kutunun KP borcunu öder (hediyedeki yol: aynı anahtar ikinci kez düşülmez). */
  ode(kp: number, key: string): unknown;
  /** Çekirdekteki liste: eşya → derece (listede olmayanın parçası yoktur). */
  dereceler: Readonly<Record<string, string>>;
}

let net: Net | null = null;
let view: ParcaView | null = null;
let sahibi: string | null = null;
const dinleyen = new Set<() => void>();

export function bindParca(n: Net) {
  net = n;
}

export function onParca(fn: () => void): () => void {
  dinleyen.add(fn);
  return () => void dinleyen.delete(fn);
}

const degisti = () => {
  for (const f of [...dinleyen]) f();
};

// ------------------------------------------------------------------ sunucu yanıtı

const nesne = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const sayi = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);
const yazilar = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const kutuDerece = (v: unknown): v is KutuDerece => KUTU_DERECELERI.includes(v as KutuDerece);
const KAYNAKLAR: readonly KutuKaynak[] = ['oyun', 'gun', 'hos', 'kp', 'pass', 'video'];
const esyaVar = (id: unknown): id is string => typeof id === 'string' && THEMES.some((t) => t.id === id);
const numara = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= PARCA_GEREK;

const ucDerece = (v: unknown): Record<KutuDerece, number> => {
  const o = nesne(v) ?? {};
  return { seyrek: sayi(o.seyrek), nadir: sayi(o.nadir), efsane: sayi(o.efsane) };
};

/** Bu sürümün tanımadığı eşyalar düşer (yeni sunucu, eski uygulama): ekran adı ve resmi olmayan şeyi çizmez. */
export function temizParca(raw: unknown): ParcaView | null {
  const o = nesne(raw);
  const s = nesne(o?.sahip);
  if (!o || !s || !Array.isArray(o.kutular)) return null;
  const sahip: Record<string, number[]> = {};
  for (const [id, nos] of Object.entries(s)) {
    const l = Array.isArray(nos) ? [...new Set(nos.filter(numara))].sort((a, b) => a - b) : [];
    if (l.length && esyaVar(id)) sahip[id] = l;
  }
  const kutular = o.kutular.flatMap((x): Kutu[] => {
    const k = nesne(x);
    return k && typeof k.id === 'string' ? [{ id: k.id, k: KAYNAKLAR.includes(k.k as KutuKaynak) ? (k.k as KutuKaynak) : 'oyun' }] : [];
  });
  const or = nesne(o.oran);
  const al = nesne(o.al);
  const vid = nesne(o.video);
  return {
    sahip,
    acik: yazilar(o.acik),
    kutular,
    biten: yazilar(o.biten).filter(kutuDerece),
    gunAcik: o.gunAcik === true,
    gunAcilir: typeof o.gunAcilir === 'number' ? o.gunAcilir : undefined,
    ...(vid && sayi(vid.gerek) > 0 ? { video: { say: sayi(vid.say), gerek: sayi(vid.gerek), kutu: vid.kutu === true } } : {}),
    oran: or ? { ...ucDerece(or), tekrar: sayi(or.tekrar), kp: ucDerece(or.kp), acik: nesne(or.acik) ? ucDerece(or.acik) : undefined } : null,
    al: al && sayi(al.fiyat) > 0 ? { fiyat: sayi(al.fiyat), kalan: sayi(al.kalan), neden: (['hafta', 'dolu', 'bitti'] as const).find((n) => n === al.neden) } : null,
    donusen: Array.isArray(o.donusen)
      ? o.donusen.flatMap((x): Donusen[] => {
          const d = nesne(x);
          if (!d || typeof d.id !== 'string' || !esyaVar(d.esya)) return [];
          return [{ id: d.id, esya: d.esya, adet: sayi(d.adet), kp: sayi(d.kp) || undefined, gecen: esyaVar(d.gecen) ? d.gecen : undefined }];
        })
      : [],
    fis: Array.isArray(o.fis)
      ? o.fis.flatMap((x) => {
          const f = nesne(x);
          return f && typeof f.id === 'string' && sayi(f.kp) > 0 ? [{ id: f.id, kp: sayi(f.kp) }] : [];
        })
      : [],
  };
}

/**
 * Profil yanıtındaki `parca` alanı (account.ts, her okuma ve yazmadan sonra; buluttan gelen profil yerine konduktan
 * SONRA: işlenmemiş KP burada eklenir). Alan yoksa mekanik kapanır. `haric`: KP'sini çağıranın ekleyeceği fiş.
 */
export function applyParca(raw: unknown, haric?: string) {
  const v = temizParca(raw);
  const id = net?.id() ?? null;
  // aynı yanıtta (her olağan eşitleme) açık ekranlar boşuna yeniden çizilmez
  const ayni = (id === sahibi || v === null) && JSON.stringify(v) === JSON.stringify(view);
  view = v;
  sahibi = id;
  if (v) {
    acilanlariEkle();
    for (const f of v.fis) if (f.id !== haric) fisIsle(f.id, f.kp);
  }
  if (!ayni) degisti();
  if (v) void bekleyenGun();
}

/** Bu cihazdan hesap çıktı / silindi. */
export function forgetParca() {
  view = null;
  sahibi = null;
  bekleyenGunYaz(false);
  degisti();
}

const v = (): ParcaView | null => (net && view && sahibi !== null && sahibi === net.id() ? view : null);
export const parcaView = v;

/** Mekanik açık mı? Kapalıyken hiçbir ekranda izi olmaz. */
export const parcaAcik = (): boolean => v() !== null;

/** Birleştirilmiş eşyalar sahipliğe eklenir (profil buluttan eski hâliyle dönse de). */
export function acilanlariEkle() {
  const p = profile();
  const yeni = (v()?.acik ?? []).filter((id) => esyaVar(id) && !p.ownedThemes.includes(id));
  if (!yeni.length) return;
  p.ownedThemes.push(...yeni);
  saveProfile();
}

// ------------------------------------------------------------------ ekranların okuduğu

/** Eşyanın derecesi; parçası olmayan KP'li eşya Sıradan, satılmayan (rozet, Usta, Pass, ücretsiz) eşyada etiket yok. */
export function derece(t: ThemeItem): Derece | null {
  const d = net?.dereceler[t.id];
  if (kutuDerece(d)) return d;
  return t.price > 0 && !t.requires && !t.pass && !t.usta ? 'siradan' : null;
}

/** Eldeki parça numaraları (1-7). Eşya zaten sendeyse boş. */
export function parcalar(id: string): readonly number[] {
  const s = v();
  return s && !ownsTheme(id) ? (s.sahip[id] ?? []) : [];
}

/** Yedi parça tamam, oyuncunun birleştirmesini bekliyor. */
export const birlestirilebilir = (id: string): boolean => parcalar(id).length >= PARCA_GEREK;
bindParcaHazir(birlestirilebilir);

/** Parçası olan eşyalar: birleştirilmeyi bekleyenler başta, sonra çoktan aza. */
export function toplananlar(): { esya: ThemeItem; nos: readonly number[] }[] {
  return THEMES.map((esya) => ({ esya, nos: parcalar(esya.id) }))
    .filter((x) => x.nos.length > 0)
    .sort((a, b) => b.nos.length - a.nos.length);
}

/** Balondaki sayı: açılmamış kutu + birleştirilmeyi bekleyen eşya. */
export function parcaBalon(): number {
  const s = v();
  return s ? s.kutular.length + toplananlar().filter((x) => x.nos.length >= PARCA_GEREK).length : 0;
}

// ------------------------------------------------------------------ işlemler

export type Hata = 'baglanti' | 'yok' | 'kp' | 'hafta' | 'dolu' | 'bitti' | 'eksik' | 'erken' | 'sync';
export type Islem<T> = ({ ok: true } & T) | { ok: false; neden: Hata };

const HATALAR: readonly Hata[] = ['yok', 'kp', 'hafta', 'dolu', 'bitti', 'eksik', 'erken', 'sync'];

async function iste(yol: string, govde: unknown, tekrar = true): Promise<Islem<{ body: Record<string, unknown> }>> {
  const kim = net?.id() ?? null;
  const r = net ? await net.api('POST', `/v1/parca/${yol}`, govde) : null;
  if (!r || kim === null || kim !== net!.id()) return { ok: false, neden: 'baglanti' };
  if (r.status !== 200) {
    // önceki KP'ler buluta yazılmamış: profil yazılır, istek bir kez yinelenir
    if (r.body.reason === 'sync' && tekrar) {
      await net!.flush();
      return iste(yol, govde, false);
    }
    return { ok: false, neden: HATALAR.find((h) => h === r.body.reason) ?? (r.status === 404 ? 'yok' : 'baglanti') };
  }
  const fis = nesne(r.body.sonuc)?.fis;
  applyParca(r.body.parca, typeof fis === 'string' ? fis : undefined);
  return { ok: true, body: r.body };
}

function temizSonuc(raw: unknown): KutuSonuc | null {
  const s = nesne(raw);
  if (!s || !kutuDerece(s.derece)) return null;
  const fis = typeof s.fis === 'string' ? s.fis : '';
  if (s.tur === 'biten') return { tur: 'biten', derece: s.derece, kp: sayi(s.kp), fis };
  if (!esyaVar(s.esya) || !numara(s.no)) return null;
  if (s.tur === 'kopya') return { tur: 'kopya', esya: s.esya, no: s.no, derece: s.derece, kp: sayi(s.kp), fis };
  return s.tur === 'parca' ? { tur: 'parca', esya: s.esya, no: s.no, derece: s.derece, sayi: Math.min(PARCA_GEREK, sayi(s.sayi)) } : null;
}

/** Fişin KP'si bir kez eklenir; yinelenen yanıtta (ya da posta yolu önce işlediyse) hiçbir şey olmaz. */
function fisIsle(fis: string, kp: number): Gain | null {
  const p = profile();
  if (!fis || kp <= 0 || p.grantsDone?.includes(fis)) return null;
  p.grantsDone = [...(p.grantsDone ?? []), fis].slice(-50);
  return grant(Math.floor(kp));
}

/** Kutuyu açar. Aynı kutu yeniden istenirse sunucu aynı sonucu verir. `kazanc`: bu çağrıda eklenen KP (yoksa null). */
export async function kutuAcIstegi(id: string): Promise<Islem<{ sonuc: KutuSonuc; kazanc: Gain | null }>> {
  const r = await iste('ac', { id });
  if (!r.ok) return r;
  const sonuc = temizSonuc(r.body.sonuc);
  if (!sonuc) return { ok: false, neden: 'baglanti' };
  return { ok: true, sonuc, kazanc: sonuc.tur === 'parca' ? null : fisIsle(sonuc.fis, sonuc.kp) };
}

export async function birlestirIstegi(esya: string): Promise<Islem<object>> {
  const r = await iste('birlestir', { esya });
  if (!r.ok) return r;
  const p = profile();
  if (!p.ownedThemes.includes(esya)) {
    p.ownedThemes.push(esya);
    saveProfile();
  }
  return { ok: true };
}

/** KP ile kutu. `key` bir dokunuşun anahtarıdır: yanıt gelmeyip yeniden denenirse ikinci kutu alınmaz. */
export async function kutuAl(key: string): Promise<Islem<{ kutu: string }>> {
  await net?.flush();
  const r = await iste('al', { key });
  if (!r.ok) return r;
  const b = nesne(r.body.borc);
  if (b && typeof b.key === 'string') net!.ode(sayi(b.kp), b.key);
  return typeof r.body.kutu === 'string' ? { ok: true, kutu: r.body.kutu } : { ok: false, neden: 'baglanti' };
}

/** Oyun sonunda ya da Posta'dan gelen kutu: profil okunmadan da listede dursun. */
export function kutuGeldi(id: string, k: KutuKaynak = 'oyun') {
  const s = v();
  if (!s || s.kutular.some((k) => k.id === id)) return;
  s.kutular.push({ id, k });
  degisti();
}

/** Parçası toplanırken satın alınan eşyaların bildirimi gösterildi. */
export async function donusenGoruldu(ids: string[]) {
  if (view) view.donusen = view.donusen.filter((d) => !ids.includes(d.id));
  await iste('goruldu', { ids });
}

// ------------------------------------------------------------------ 7. gün kutusu

const GUN_KEY = 'kut-parca-gun';

function bekleyenGunYaz(on: boolean) {
  try {
    if (on) localStorage.setItem(GUN_KEY, '1');
    else localStorage.removeItem(GUN_KEY);
  } catch {
    /* depolama yok */
  }
}

function bekliyorMu(): boolean {
  try {
    return localStorage.getItem(GUN_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * 7. gün `kalan` gün sonra (0: bugün): o gün kutu verilebiliyor mu? Ekran kutuyu yalnız bu doğruysa söyler. Gün sayısı
 * sunucudaki gibi İstanbul takvimiyledir. Hesabı sonradan açılan ya da saati farklı cihazda kutu daha geç açılabilir.
 */
export function gunKutusuVar(kalan: number, now = Date.now()): boolean {
  const an = v()?.gunAcilir;
  return an !== undefined && trDayNum(now) + kalan >= trDayNum(an);
}

/**
 * 7. günün ödülü alındı: kutu istenir. Bağlantı yoksa ya da sunucuya göre süre dolmadıysa istek saklanır, kutu
 * alınabilir olunca (`gunAcik`) profil okumasında yinelenir: ekranda gösterilen kutu boşa çıkmaz.
 */
export async function gunKutusu(): Promise<Islem<{ kutu: string }>> {
  if (v()?.gunAcilir === undefined) return { ok: false, neden: 'yok' };
  bekleyenGunYaz(true);
  const r = await iste('gun', {});
  if (!r.ok) {
    if (r.neden !== 'baglanti' && r.neden !== 'erken') bekleyenGunYaz(false);
    return r;
  }
  bekleyenGunYaz(false);
  return typeof r.body.kutu === 'string' ? { ok: true, kutu: r.body.kutu } : { ok: false, neden: 'baglanti' };
}

let gunSoruluyor = false;
async function bekleyenGun() {
  if (gunSoruluyor || !bekliyorMu() || !v()?.gunAcik) return;
  gunSoruluyor = true;
  try {
    await gunKutusu();
  } finally {
    gunSoruluyor = false;
  }
}

// ------------------------------------------------------------------ test araçları

export type ParcaTest =
  | { op: 'ver'; k?: KutuKaynak; derece?: KutuDerece; sonuc?: KutuSonuc['tur'] }
  | { op: 'eksik'; esya: string }
  | { op: 'sure' }
  | { op: 'sifirla' };

/**
 * Test işlemi (sunucu test yetkisini yeniden denetler). Sıfırlamada sunucunun `geri` listesi (yalnız parçayla açılmış
 * eşyalar) sahiplikten çıkarılır; satın alınanlar kalır. Alınmasaydı o eşyanın parçası bir daha gelmezdi.
 */
export async function parcaTest(t: ParcaTest): Promise<boolean> {
  const r = await iste('test', t);
  if (!r.ok) return false;
  const geri = t.op === 'sifirla' ? yazilar(r.body.geri) : [];
  if (geri.length) {
    const p = profile();
    p.ownedThemes = p.ownedThemes.filter((id) => !geri.includes(id));
    for (const x of THEMES) {
      const slot = themeSlot(x.kind);
      if (geri.includes(p[slot])) p[slot] = THEMES.find((y) => y.kind === x.kind && y.price === 0 && !y.requires && !y.pass)?.id ?? p[slot];
    }
    saveProfile();
  }
  return true;
}
