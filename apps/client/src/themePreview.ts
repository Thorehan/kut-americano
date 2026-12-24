import type { TableId } from '@kut/core';

/**
 * §70 mağazada önizleme: masa çizimi için geçici görünüm. Profile yazılmaz; önizleme kapanınca
 * `setThemePreview(null)` ile oyuncunun kendi seçimleri aynen geri gelir.
 * Saf modül (Phaser ve depolama yok): dokular ve masa buradan okur, test edilebilir.
 */
export interface ThemeFields {
  tileTheme: string;
  feltTheme: string;
  backTheme: string;
  rackTheme: string;
  frame: string;
  /** Maç Ara masasının seviyesi: ahşap kenar buna göre çizilir (masaGorunumu.ts); yoksa bilinen kenar. */
  kenar?: TableId;
}

let over: Partial<ThemeFields> | null = null;

/** Önizlenen görünümü kur (null = önizleme yok). Verilen nesnenin kopyası tutulur. */
export function setThemePreview(o: Partial<ThemeFields> | null) {
  over = o ? { ...o } : null;
}

export function themePreviewActive(): boolean {
  return over !== null;
}

/** Oyuncunun seçimleri + (varsa) önizlenen görünüm. */
export function withThemePreview(base: ThemeFields): ThemeFields {
  const b: ThemeFields = { tileTheme: base.tileTheme, feltTheme: base.feltTheme, backTheme: base.backTheme, rackTheme: base.rackTheme, frame: base.frame };
  return over ? { ...b, ...over } : b;
}

/** Doku imzası: taş | çuha | arka | ıstaka (çerçeve doku değil, çizimde okunur). */
export function textureSig(t: ThemeFields): string {
  return `${t.tileTheme}|${t.feltTheme}|${t.backTheme}|${t.rackTheme}`;
}

/**
 * Hangi doku grubu yeniden çizilmeli. Yalnız değişen grup çizilir: açık başka sahnedeki (mağaza)
 * nesnelerin dokuları silinmesin (ıstaka önizlerken taş dokuları yerinde kalır).
 * Taş arkası taşın gövdesini taşır: taş değişince arka da yeniden çizilir.
 */
export function textureParts(prev: ThemeFields | null, next: ThemeFields) {
  const tile = !prev || prev.tileTheme !== next.tileTheme;
  return {
    tile,
    back: tile || prev!.backTheme !== next.backTheme,
    // Çaylak'ın kenarı bilinen kenardır: masa zemini boşuna yeniden çizilmez
    felt: !prev || prev.feltTheme !== next.feltTheme || (prev.kenar ?? 'caylak') !== (next.kenar ?? 'caylak'),
    rack: !prev || prev.rackTheme !== next.rackTheme,
  };
}
