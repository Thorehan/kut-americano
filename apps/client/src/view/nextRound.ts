const HERKES = 'Herkes hazır · incelemek istersen düğmeye bas, sayım durur';

/**
 * El sonu düğmesi (online): hazır verme, bekleme ve 3-2-1. Koltuklar görünüm sırasıyla (0 = ben).
 * ready null: eski sunucu (hazır bilgisi yok), yalnız kalan süre gösterilir.
 */
export function nextRoundView(
  ready: boolean[] | null,
  go: boolean,
  online: boolean[],
  players: { name: string; isBot: boolean }[],
  leftMs: number | null,
): { label: string; tone: 'go' | 'wait' | 'amber'; info: string } {
  const sec = leftMs === null ? null : Math.max(0, Math.ceil(leftMs / 1000));
  const tail = sec === null ? '' : ` · ${sec}`;
  const hurry = sec !== null && sec <= 5;
  if (!ready) return { label: `Sonraki El${tail}`, tone: hurry ? 'amber' : 'go', info: '' };
  const humans = players.map((_, i) => i).filter((i) => !players[i].isBot && online[i]);
  if (go) return { label: `Başlıyor${tail}`, tone: 'amber', info: HERKES };
  // masada tek insan: beklenecek kimse yok
  if (humans.length <= 1) return { label: `Sonraki El${tail}`, tone: hurry ? 'amber' : 'go', info: '' };
  const yes = humans.filter((i) => ready[i]);
  const missing = humans.filter((i) => !ready[i] && i !== 0).map((i) => players[i].name);
  // son hazır benim, sunucunun sayımı daha gelmedi
  if (ready[0] && !missing.length) return { label: 'Başlıyor', tone: 'amber', info: HERKES };
  if (ready[0]) return { label: `Bekleniyor ${yes.length}/${humans.length}${tail}`, tone: 'wait', info: `Beklenen: ${missing.join(', ')} · vazgeçmek için düğmeye bas` };
  return {
    label: `Hazırım ${yes.length}/${humans.length}${tail}`,
    tone: hurry ? 'amber' : 'go',
    info: yes.length ? `Hazır: ${yes.map((i) => players[i].name).join(', ')} · ${missing.length ? 'herkes' : 'sen'} hazır olunca başlar` : '',
  };
}
