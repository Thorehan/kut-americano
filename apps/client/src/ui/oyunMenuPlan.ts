import { UI } from '../layout';
import type { PauseMenuRow } from '../view/pauseText';
import type { RowSpec } from './settingRows';

/** Oyun içi menünün altındaki satırlar, sırasıyla (çizim: oyunMenu.ts). */
export interface OyunMenuSatirlari {
  /** Yalnız öğreticide: hazır eli baştan kurar. */
  ogretici?: () => void;
  cik: () => void;
  /** Çevrimiçi oyunu durdurma; `row.on` değilse satır görünür ama dokunulmaz, altında nedeni yazar. */
  durdur?: { row: PauseMenuRow; run: () => void };
  /** Yalnız test oyuncusunda. */
  test?: () => void;
}

export function oyunMenuRows(k: OyunMenuSatirlari): RowSpec[] {
  const rows: RowSpec[] = [];
  if (k.ogretici) rows.push({ title: 'Öğreticiyi baştan başlat', run: k.ogretici });
  rows.push({ title: 'Maçtan Çık', danger: true, run: k.cik });
  if (k.durdur) {
    const { row, run } = k.durdur;
    rows.push(row.on ? { title: row.label, sub: row.note, run } : { title: row.label, sub: row.note, titleColor: UI.muted, subColor: UI.goldHex });
  }
  if (k.test) rows.push({ title: 'Test', run: k.test });
  return rows;
}
