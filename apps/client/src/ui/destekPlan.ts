import { type BildirNeden, type BildirimView, type DestekTur, type IsView, DESTEK, POSTA, nameKey } from '@kut/core';
import type { IconName } from './icons';

/** Mesaj formunun ve gelen kutusunun metinleri ve durum kuralları (çizim: destekForm.ts, gelenKutusu.ts). */

/** Gizlilik metninin adresi. Metin yayınlanmadan form açılmaz: yayınlandığı gün `GIZLILIK_YAYINDA` true olur. */
export const GIZLILIK_URL = 'https://kuralokey.com/gizlilik';
export const GIZLILIK_YAYINDA: boolean = false;

export const MESAJ_MAX = DESTEK.textMax;
export const YANIT_MAX = POSTA.textMax;
/** Gelen kutusunda bir ekrana sığan iş. */
export const EKRANDA = 4;

/** Formdaki sırayla konular; `w`: düğmenin eni. */
export const TURLER: { tur: DestekTur; ad: string; ic: IconName; w: number }[] = [
  { tur: 'hata', ad: 'Hata', ic: 'bolt', w: 134 },
  { tur: 'oneri', ad: 'Öneri', ic: 'sparkle', w: 142 },
  { tur: 'hesap', ad: 'Hesap, KP', ic: 'user', w: 186 },
  { tur: 'veri', ad: 'Kişisel veri', ic: 'lock', w: 206 },
  { tur: 'diger', ad: 'Başka', ic: 'list', w: 144 },
];
export const turOf = (t: DestekTur) => TURLER.find((x) => x.tur === t) ?? TURLER[TURLER.length - 1];

export const VERI_NOT =
  'Ne istediğini yaz; örneğin bilgi, düzeltme ya da silme. Başvurunu en geç 30 gün içinde sonuçlandırırız: kabul ederiz ya da gerekçesini yazarak reddederiz.';

export const NEDENLER: [BildirNeden, string][] = [
  ['bekletme', 'Bekletiyor'],
  ['taciz', 'Rahatsız ediyor'],
  ['ad', 'Uygunsuz ad'],
  ['hile', 'Hile yapıyor'],
  ['diger', 'Başka'],
];

/** Harf sayısı (sunucu gibi: birleşik simge tek harf). */
export const harf = (s: string) => [...s].length;
export const sayac = (s: string, max: number) => (s ? `${max - harf(s)} harf kaldı` : `En çok ${max} harf`);
export const kirp = (s: string, max: number) => (harf(s) > max ? [...s].slice(0, max).join('') : s);

/** Son denemenin sonucu. `status` 0: ulaşılamadı; yoksa düğme açık kalır. */
export interface FormHata {
  status?: number;
  message: string;
}

export interface FormHal {
  dugme: string;
  acik: boolean;
  uyari: string;
}

/** Düğme ve uyarı. Yeniden denemenin sonucu değiştirmeyeceği hatada (sınır, henüz oyun bitirmemiş) düğme kapanır. */
export function formHal(tur: DestekTur | null, text: string, hata: FormHata | null, busy: boolean): FormHal {
  if (busy) return { dugme: 'Gönderiliyor', acik: false, uyari: '' };
  const dolu = !!tur && !!text.trim();
  if (!hata) return { dugme: 'Gönder', acik: dolu, uyari: '' };
  if (hata.status === 0) return { dugme: 'Yeniden dene', acik: dolu, uyari: 'Bağlantı yok. Yazdıkların duruyor.' };
  const kalici = hata.status !== undefined && hata.status >= 400 && hata.status < 500;
  return { dugme: kalici ? 'Gönder' : 'Yeniden dene', acik: dolu && !kalici, uyari: hata.message };
}

/** Bir metnin gönderim anahtarı: aynı metin yeniden giderse anahtar aynı kalır, değişirse yeni mesaj sayılır. */
export function anahtarci(uret: () => string): (icerik: string) => string {
  let son: { icerik: string; key: string } | null = null;
  return (icerik) => (son?.icerik === icerik ? son : (son = { icerik, key: uret() })).key;
}

const gunAy = (ms: number) => new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

/** "Bugün" / "Dün" / "12 Aralık". */
export function isGun(at: number, now = Date.now()): string {
  const day = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const n = Math.round((day(now) - day(at)) / 86_400_000);
  return n <= 0 ? 'Bugün' : n === 1 ? 'Dün' : gunAy(at);
}

/** Cümle içinde: "bugün" / "dün" / "12 Aralık". */
export function isGunIc(at: number, now = Date.now()): string {
  const g = isGun(at, now);
  return g === 'Bugün' || g === 'Dün' ? g.toLocaleLowerCase('tr') : g;
}

/** Yanıt bekleyen veri başvurusunun son günü; başka işte null. */
export function sonGun(is: IsView, now = Date.now()): { text: string; gecti: boolean } | null {
  if (is.k !== 'mesaj' || !is.son || is.yanit || is.durum === 'kapali') return null;
  return now > is.son ? { text: 'Süresi geçti', gecti: true } : { text: `Son gün ${gunAy(is.son)}`, gecti: false };
}

export function enCok(is: BildirimView): string {
  let ad = '';
  let n = 0;
  for (const [k, t] of NEDENLER) if ((is.nedenler[k] ?? 0) > n) [ad, n] = [t, is.nedenler[k]!];
  return ad;
}

/** Listedeki ikinci satır. */
export function isOzet(is: IsView): string {
  if (is.k === 'mesaj') return `${turOf(is.tur).ad} · ${is.text.replace(/\s+/g, ' ')}`;
  const ne = enCok(is);
  return `${is.kisi} oyuncu bildirdi${ne ? ` · ${is.kisi > 1 ? 'en çok: ' : ''}${ne}` : ''}`;
}

/** Bildirilen ad hâlâ duruyor mu: oyuncu değiştirdiyse ya da ad kaldırıldıysa yapılacak iş yok. */
export const adDuruyor = (is: BildirimView) => !is.simdi || nameKey(is.simdi) === nameKey(is.ad);

/** "1 / 3"; sunucuda daha fazlası varsa "1 / 5+". */
export function sayfaYazi(page: number, n: number, dahaVar: boolean): string {
  return `${page + 1} / ${Math.max(1, Math.ceil(n / EKRANDA))}${dahaVar ? '+' : ''}`;
}
