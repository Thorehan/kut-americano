import { TUM_MASALAR, type CustomContract } from '@kut/core';
import { MY_HANDS_MAX, customKey, myHands, parseHands } from './customHands';

/**
 * Adres taşırken hesapla gitmeyen, yalnız cihazda duran küçük tercihler (özel eller, ses, son seçimler, Usta'nın
 * ipuçları). Bağlantının `yerel` alanında gider; okunamazsa atılır, aktarma sürer. Hesap, KP, eşya bilgisi yoktur.
 */
export interface Paket {
  s: 1;
  eller?: CustomContract[];
  [alan: string]: unknown;
}

const EN_COK = 8000;
const BIR = ['0', '1'];
/** Alan → cihazdaki kayıt ve kabul edilen değerler. */
const ALANLAR: Record<string, { k: string; v: readonly string[] }> = {
  ses: { k: 'kut-muted', v: BIR },
  titresim: { k: 'kut-titresim', v: BIR },
  yakin: { k: 'kut-yakin-bak', v: BIR },
  nasil: { k: 'kut-seen-howto', v: BIR },
  mod: { k: 'kut-last-mode', v: ['solo', 'team'] },
  boy: { k: 'kut-last-length', v: ['short', 'full', 'special'] },
  sira: { k: 'kut-rule-order', v: ['classic', 'random'] },
  tercih: { k: 'kut-online-pref', v: ['short', 'full', 'elden', 'cift'] },
  masa: { k: 'kut-online-table', v: TUM_MASALAR.map((t) => t.id) },
  // 7. gün kutusu istendi ama sunucu henüz vermedi (parca.ts): istek yeni adreste sürer, vermeye yine sunucu karar verir
  gun: { k: 'kut-parca-gun', v: ['1'] },
};
const USTA_KEY = 'kut-usta';
const ELLER_KEY = 'kut-ozel-eller';

/** Usta'nın kaydı: yalnız bilinen alanlar. */
function ustaTemiz(raw: unknown): object | null {
  const d = raw as { kapali?: unknown; gor?: unknown; hos?: unknown } | null | undefined;
  if (!d || typeof d !== 'object') return null;
  const gor = Array.isArray(d.gor) ? d.gor.filter((x): x is string => typeof x === 'string' && x.length <= 20).slice(0, 40) : [];
  return { kapali: d.kapali === true, gor, ...(d.hos === 'davet' || d.hos === 'tamam' ? { hos: d.hos } : {}) };
}

const al = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const coz = (t: string | null): unknown => {
  try {
    return JSON.parse(t ?? 'null');
  } catch {
    return null;
  }
};

export function paketTopla(): Paket {
  const p: Paket = { s: 1 };
  const eller = myHands();
  if (eller.length) p.eller = eller;
  for (const [ad, { k, v }] of Object.entries(ALANLAR)) {
    const d = al(k);
    if (d !== null && v.includes(d)) p[ad] = d;
  }
  const usta = ustaTemiz(coz(al(USTA_KEY)));
  if (usta) p.usta = usta;
  return p;
}

/** UTF-8 JSON, base64url. Uzunsa özel eller sondan kısaltılır; yine sığmazsa boş döner. */
export function paketKodla(p: Paket): string {
  const eller = [...(p.eller ?? [])];
  for (;;) {
    const { eller: _, ...rest } = p;
    const bayt = new TextEncoder().encode(JSON.stringify(eller.length ? { ...rest, eller } : rest));
    let ham = '';
    bayt.forEach((b) => (ham += String.fromCharCode(b)));
    const kod = btoa(ham).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (kod.length <= EN_COK) return kod;
    if (!eller.length) return '';
    eller.pop();
  }
}

/** Bağlantıdan gelen paket: tanınmayan alan ve değer atılır; bozuksa null. */
export function paketCoz(kod: string | null | undefined): Paket | null {
  if (!kod || kod.length > EN_COK || !/^[A-Za-z0-9_-]+$/.test(kod)) return null;
  let d: Record<string, unknown>;
  try {
    const ham = atob(kod.replace(/-/g, '+').replace(/_/g, '/'));
    d = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(ham, (c) => c.charCodeAt(0)))) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!d || typeof d !== 'object' || d.s !== 1) return null;
  const p: Paket = { s: 1 };
  const eller = Array.isArray(d.eller) ? parseHands(JSON.stringify(d.eller)) : [];
  if (eller.length) p.eller = eller;
  for (const [ad, { v }] of Object.entries(ALANLAR)) if (typeof d[ad] === 'string' && v.includes(d[ad] as string)) p[ad] = d[ad];
  const usta = ustaTemiz(d.usta);
  if (usta) p.usta = usta;
  return p;
}

/** Hesap yeni adreste açıldıktan sonra yazılır. Buradaki özel eller korunur, gelenler eklenir. */
export function paketYaz(p: Paket) {
  try {
    for (const [ad, { k }] of Object.entries(ALANLAR)) if (typeof p[ad] === 'string') localStorage.setItem(k, p[ad] as string);
    if (p.usta) localStorage.setItem(USTA_KEY, JSON.stringify(p.usta));
    if (p.eller?.length) {
      const var_ = myHands();
      const yeni = p.eller.filter((e) => !var_.some((x) => customKey(x) === customKey(e)));
      localStorage.setItem(ELLER_KEY, JSON.stringify([...var_, ...yeni].slice(0, MY_HANDS_MAX)));
    }
  } catch {
    /* depolama kapalı ya da dolu: tercihler olmadan sürer */
  }
}
