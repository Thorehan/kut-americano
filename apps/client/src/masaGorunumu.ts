import type { MasaGorunumu, TableId } from '@kut/core';
import type { ThemeFields } from './themePreview';

/**
 * Online masanın görünümü. Oyun başında sunucu yazar (`GameState.masa`) ve oyun bitene dek değişmez:
 * - arkadaş odası: oyunu başlatan kurucunun masası herkeste görünür ("Hep kendi masamı göster" açıksa bende kendi masam);
 * - Maç Ara: herkes kendi masasını görür, ahşap kenar masanın seviyesine göredir.
 * Botlarla, öğreticide ve eski sunucuda alan yoktur: kendi masam, bilinen kenar.
 */
export interface MasaDokusu {
  /** Çuhanın kimliği; yoksa kendi seçimim. */
  cuha?: string;
  kenar?: TableId;
}

/** `cizilir`: bu sürümde o çuhanın çizimi var mı (yeni sunucu, eski uygulama: kendi masam kalır). */
export function masaDokusu(m: MasaGorunumu | undefined, hepKendi: boolean, cizilir: (id: string) => boolean): MasaDokusu | null {
  if (m?.seviye) return { kenar: m.seviye };
  return m?.cuha && !hepKendi && cizilir(m.cuha) ? { cuha: m.cuha } : null;
}

let simdi: MasaDokusu | null = null;

/** Açık masanın görünümü; masadan çıkınca null (profildeki seçim hiç değişmez). */
export function setMasaDokusu(m: MasaDokusu | null) {
  simdi = m;
}

/** Masa zemininin çizileceği görünüm. Yalnız dokular için: "benim görünümüm" diyen yerler profili okur. */
export function masaUygula(t: ThemeFields): ThemeFields {
  if (!simdi) return t;
  return { ...t, ...(simdi.cuha ? { feltTheme: simdi.cuha } : {}), ...(simdi.kenar ? { kenar: simdi.kenar } : {}) };
}
