import type { GameEvent, GameState } from '@kut/core';

/**
 * N38: görünüm olaylardan değil DURUMDAN uzlaştırılır. Arka plandan dönüşte bağlantı yeniden kurulur ve
 * sunucu yalnız güncel durumu yollar (olay yok); o arada geçen el başı / el sonu masada hiç kurulmamış olur.
 * Bu modül masanın gösterdiği eli (ViewMark) durumla karşılaştırıp kaçırılanı söyler. Phaser'a bağlı değil.
 */
export interface ViewMark {
  /** Masanın kurduğu el (roundStart işlendi). */
  round: number;
  /** Masada sonu gösterilen el (roundEnd işlendi: ıstakalar döküldü); yoksa -1. */
  ended: number;
}

export interface Missed {
  /** Yeni el başladı ama roundStart gelmedi: başa eklenecek yapay olay. */
  start: GameEvent | null;
  /** El bitti ama roundEnd gelmedi: ıstakalar sessizce dökülür (kutlama/ses yok; el sonu penceresi zaten durumdan açılır). */
  end: boolean;
}

export const isLive = (s: Pick<GameState, 'phase'>) => s.phase === 'draw' || s.phase === 'action' || s.phase === 'claim';
export const isOver = (s: Pick<GameState, 'phase'>) => s.phase === 'roundOver' || s.phase === 'gameOver';

export function missedEvents(st: GameState, mark: ViewMark, events: readonly GameEvent[]): Missed {
  const has = (t: GameEvent['type']) => events.some((e) => e.type === t);
  const start =
    isLive(st) && mark.round >= 0 && st.roundIndex !== mark.round && !has('roundStart')
      ? { type: 'roundStart' as const, seat: st.starter, tile: st.extraTile ?? undefined, text: '' }
      : null;
  const end = isOver(st) && mark.ended !== st.roundIndex && !has('roundEnd');
  return { start, end };
}

/**
 * El başı gösterisi (dağıtma, kural kartı) artık geçersiz mi: oyun başlangıç anını geçti (biri taş attı,
 * sıra başlayandan çıktı, istek sorusu, el bitti). Dağıtma görseli ve kural kartı beklemeden kapanır.
 */
export function roundProgressed(st: GameState): boolean {
  return st.phase !== 'action' || st.current !== st.starter || st.players.some((p) => p.discards.length > 0);
}
