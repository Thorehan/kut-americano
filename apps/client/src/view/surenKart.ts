import { FULL_ORDER, type MatchPref, SHORT_ORDER } from '@kut/core';
import type { SurenYanit } from '../net/connection';
import type { SurenKayit } from '../net/surenOyun';

/** Maç Ara türlerinin ekrandaki adı. */
export const TUR_ADI: Record<MatchPref, string> = {
  short: 'Kısa Maç',
  full: 'Tam Maç',
  elden: 'Sadece Elden Bitme',
  cift: 'Sadece Çift Eli',
};

/** Süren oyundan bilinenler; bilinmeyen alan boştur ve yazılmaz. */
export interface SurenBilgi {
  /** Maç Ara oyunu (değilse arkadaş odası). */
  mac: boolean;
  tur?: MatchPref;
  /** Masanın adı. */
  masa?: string;
  /** Yalnız sunucu o an söylediyse: oyun oyuncu yokken de ilerler. */
  el?: number;
  toplam?: number;
}

/** Maçın adı: "Kısa Maç · Çaylak"; tür de masa da bilinmiyorsa "Online maç". */
export function surenAdi(b: SurenBilgi): string {
  if (!b.mac) return 'Arkadaş odası';
  return [b.tur && TUR_ADI[b.tur], b.masa].filter(Boolean).join(' · ') || 'Online maç';
}

/** Kartın ve pencerenin bilgi satırı: "Kısa Maç · Çaylak · El 3 / 5". */
export function surenSatiri(b: SurenBilgi): string {
  return b.el && b.toplam ? `${surenAdi(b)} · El ${b.el} / ${b.toplam}` : surenAdi(b);
}

/**
 * Kayıttan ekrana. Kısa ve Tam Maç el sayısından anlaşılır; "Sadece Elden Bitme" ile "Sadece Çift Eli" kayıtta
 * birbirinden ayrılmaz: türleri yazılmaz. `elTaze` değilse el de yazılmaz.
 */
export function kayitBilgisi(k: SurenKayit, masaAdi: (id: string) => string, elTaze: boolean): SurenBilgi {
  const tur = k.uzunluk === 'short' && k.toplam === SHORT_ORDER.length ? 'short' : k.uzunluk === 'full' && k.toplam === FULL_ORDER.length ? 'full' : undefined;
  return { mac: !!k.mac, tur, masa: (k.masa && masaAdi(k.masa)) || undefined, ...(elTaze ? { el: k.el, toplam: k.toplam } : {}) };
}

/** Sunucunun söylediği el bu süre sonra yazılmaz: oyun oyuncu yokken de ilerler. */
export const EL_TAZE_MS = 120_000;

export interface KartDurumu {
  kayit: SurenKayit | null;
  /** Bu kayıt için sunucunun son yanıtı; henüz sorulmadıysa yok. */
  yanit?: SurenYanit['durum'];
  baska: boolean;
  offline: boolean;
}

/** Kartın hâli; null: kart yok. Oyunun başladığı bilinmiyorsa (yalnız odada beklendi) kart çıkmaz. */
export function kartHali({ kayit, yanit, baska, offline }: KartDurumu): KartHali | null {
  if (!kayit || yanit === 'lobi' || yanit === 'bitti' || yanit === 'yok') return null;
  if (!kayit.uzunluk && yanit !== 'suruyor') return null;
  if (offline) return 'netyok';
  if (baska) return 'baska';
  return yanit ? 'don' : null;
}

/** Yeni maça girmek süren oyuna dönüşü kapatır mı. Oyun başka sekmede açıksa orada sürer: sorulmaz. */
export function yeniMacSorulur(d: Omit<KartDurumu, 'offline'>): boolean {
  return !!d.kayit?.uzunluk && !d.baska && d.yanit !== 'lobi' && d.yanit !== 'bitti' && d.yanit !== 'yok';
}

export type KartHali = 'don' | 'baska' | 'netyok';

/** Kartta yazanlar. */
export function kartMetni(hal: KartHali, b: SurenBilgi): { baslik: string; alt: string; dugme: string } {
  if (hal === 'netyok') return { baslik: 'Süren oyunun var', alt: 'İnternet gelince dönebilirsin', dugme: 'Oyuna Dön' };
  if (hal === 'baska') return { baslik: 'Başka sekmede açık', alt: surenSatiri(b), dugme: 'Buraya Al' };
  return { baslik: 'Süren oyunun var', alt: surenSatiri(b), dugme: 'Oyuna Dön' };
}
