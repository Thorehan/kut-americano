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
  if (k.durdur) {
    const { row, run } = k.durdur;
    rows.push(row.on ? { title: row.label, sub: row.note, run } : { title: row.label, sub: row.note, titleColor: UI.muted, subColor: UI.goldHex });
  }
  if (k.test) rows.push({ title: 'Test', run: k.test });
  rows.push({ title: k.ogretici ? 'Öğreticiden Çık' : 'Maçtan Çık', danger: true, run: k.cik });
  return rows;
}

export type CikisDurumu = { tur: 'muaf' | 'ilkEl' | 'ogretici' | 'botlu' } | { tur: 'ceza'; kp: string; dk: number };

/** Çıkış onayında, çıkınca ne olacağını söyleyen yazı. */
export function cikisBilgisi(d: CikisDurumu): string {
  switch (d.tur) {
    case 'muaf':
      return 'Test oyuncususun: çıkarsan yerine bot oynar,\nceza almazsın.';
    case 'ilkEl':
      return ['İlk el bitmeden çıkarsan maç bozulur,', 'diğer oyuncular sıraya geri döner.', 'İlk seferde ceza yok; 60 dk içinde', 'ikinci kez olursa normal çıkış cezası alırsın.'].join('\n');
    case 'ceza':
      return ['Masadan çıkarsan yerine bot oynar ve ceza alırsın:', `• ${d.kp} kesilir`, `• ${d.dk} dakika online oyuna giremezsin`, 'Art arda çıkışlarda ceza büyür (1 → 5 → 10 dk).'].join('\n');
    case 'ogretici':
      return 'Öğreticiyi istediğin zaman\nana menüden yeniden açabilirsin.';
    case 'botlu':
      return 'Bu oyundaki ilerlemen kaybolur.\n(Botlu oyunda ceza yok.)';
  }
}
