import type { PauseCan, PauseOp, PauseWhy } from '@kut/core';

/**
 * Online oyunu durdurma: ekranda yazan her şeyin karar yeri (saf). Sayılar sunucudan gelir, burada sabit sayı yok.
 * Koltuklar görünüm sırasıyla (0 = ben).
 */

/** Kalan süre "4:32". */
export function clockText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface PauseMenuRow {
  label: string;
  note: string;
  on: boolean;
  op: PauseOp;
}

/** İstek neden kapalı (satır görünür, düğme sönük). */
const WHY: Partial<Record<PauseWhy, string>> = {
  oylama: 'Durdurma oylaması sürüyor',
  hak: 'Takımının durdurma hakkı bitti',
  el: 'Bu elde oyun zaten durduruldu',
};

/** MENÜ'deki satır; null: satır yok (eski sunucu, teklide oyuncu, oyun zaten durmuş). */
export function pauseMenuRow(can: PauseCan | null, o: { paused: boolean; humans: number }): PauseMenuRow | null {
  if (!can || o.paused) return null;
  if (can.stop) return { label: 'Durdur', note: 'Hemen durur · oylama yok, süre sınırı yok', on: true, op: 'stop' };
  if (can.why === 'tekli') return null;
  const row = (note: string, on = false): PauseMenuRow => ({ label: 'Oyunu Durdur', note, on, op: 'ask' });
  if (can.ask) return row(`${o.humans > 1 ? 'Masadakilere sorulur' : 'Oyun hemen durur'} · takımının ${can.team} hakkı var`, true);
  return row((can.why && WHY[can.why]) || 'Şu an durdurulamaz');
}

/** Duran oyunun penceresi. */
export interface PauseWindow {
  title: string;
  who: string;
  /** Büyük rakam (kalan süre ya da 3-2-1). */
  big: string;
  note: string;
  faces: boolean;
  buttons: { label: string; op: PauseOp; tone: 'go' | 'back' | 'start' | 'stop' }[];
}

export function pauseWindow(
  p: { by: number; staff: boolean; left: number | null; go: number | null; ready: boolean[] },
  o: { names: string[]; humans: number[]; stop: boolean },
): PauseWindow {
  const name = o.names[p.by] ?? '';
  const me = p.by === 0;
  const alone = o.humans.length <= 1;
  const ready = o.humans.filter((i) => p.ready[i]).length;
  const all = !p.staff && ready > 0 && ready === o.humans.length;
  const stop = { label: 'Durdur', op: 'stop', tone: 'stop' } as const;
  if (p.go !== null)
    return {
      title: 'OYUN BAŞLIYOR',
      who: all && !alone ? 'Herkes hazır' : 'Oyun kaldığı yerden sürecek',
      big: `${Math.max(1, Math.ceil(p.go / 1000))}`,
      note: '',
      faces: !p.staff && !alone,
      // sayım yalnız herkesin hazırıyla başladıysa vazgeçince durur
      buttons: [...(all ? [{ label: 'Vazgeç', op: 'unready', tone: 'back' } as const] : []), ...(o.stop ? [stop] : [])],
    };
  if (p.staff)
    return {
      title: 'OYUN DURDU',
      who: me ? 'Sen durdurdun' : `${name} durdurdu`,
      big: '',
      // süre yalnız durduran masada kalmadıysa gelir
      note:
        p.left !== null
          ? `Durduran masada değil\nDönmezse ${clockText(p.left)} sonra başlar`
          : o.stop
            ? 'Süre sınırı yok\nSen başlatınca 3-2-1 ile sürer'
            : `${name} başlatınca\noyun kaldığı yerden sürer`,
      faces: false,
      buttons: o.stop ? [{ label: 'Başlat', op: 'go', tone: 'go' }] : [],
    };
  return {
    title: 'OYUN DURDU',
    who: alone ? 'Sen durdurdun' : `${me ? 'Sen istedin' : `${name} istedi`} · masa kabul etti`,
    big: p.left !== null ? clockText(p.left) : '',
    note: alone ? 'Süre dolunca kendiliğinden başlar' : `${ready}/${o.humans.length} hazır · herkes hazır olunca hemen başlar`,
    faces: !alone,
    buttons: [
      p.ready[0] ? { label: 'Vazgeç', op: 'unready', tone: 'back' } : { label: 'Hazırım', op: 'ready', tone: 'go' },
      ...(o.stop ? ([{ label: 'Başlat', op: 'go', tone: 'start' }, { label: 'Süresiz dur', op: 'stop', tone: 'stop' }] as const) : []),
    ],
  };
}

/** Oylama şeridinin tek satırlık hâli: oyumu verdim ya da isteyen benim; null: soru ve düğmeler görünür. */
export function voteLine(v: { by: number; yes: boolean[]; no: boolean[] }): string | null {
  if (v.by === 0) return 'Durdurma isteğin';
  return v.yes[0] ? 'Kabul ettin' : v.no[0] ? 'Reddettin' : null;
}
