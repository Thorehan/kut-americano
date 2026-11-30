import { Action, GameEvent, GameMode, GameState } from './game';
import { RuleOrder } from './contracts';

/** İstemci ↔ sunucu mesajları (JSON). */

export interface LobbySeat {
  name: string;
  avatar?: string;
  color?: number;
  /** Koltukta gerçek bir oyuncu var mı (yoksa bot oynar). */
  human: boolean;
  connected: boolean;
  you: boolean;
  /** "Hazırım" dedi mi (herkes hazır olunca oyun başlar). */
  ready?: boolean;
}

export interface LobbyInfo {
  code: string;
  /** Görünüm koltuğuna göre değil, gerçek koltuk sırasıyla. */
  seats: LobbySeat[];
  hostSeat: number;
  yourSeat: number;
  mode: GameMode;
  ruleOrder: RuleOrder;
  started: boolean;
  /** Maç bulmayla kurulan oda (kurucu yok, kendiliğinden başlar). */
  match?: boolean;
  /** Kurucunun seçtiği eller (kural sıra numaraları); null = tüm eller. */
  rules?: number[] | null;
  /** Herkes hazır: oyun bu kadar ms sonra başlar (geri sayım; iptal edilebilir). */
  startsIn?: number;
}

export type ClientMsg =
  | { t: 'create'; name: string; mode: GameMode; ruleOrder: RuleOrder; avatar?: string; color?: number; rules?: number[] | null }
  /** ticket: maç bulmadan gelen oyuncunun bileti (maç odasında koltuğunu belirler). */
  | { t: 'join'; code: string; name: string; avatar?: string; color?: number; ticket?: string }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'settings'; mode: GameMode; ruleOrder: RuleOrder; rules?: number[] | null }
  | { t: 'ready'; ready: boolean }
  | { t: 'start' }
  | { t: 'act'; action: Action }
  | { t: 'leave' }
  | { t: 'ping' };

export type ServerMsg =
  | { t: 'joined'; code: string; token: string; seat: number }
  | { t: 'lobby'; lobby: LobbyInfo }
  /** Görünüm: alıcı her zaman koltuk 0. online[] da görünüm sırasıyla. */
  | { t: 'state'; view: GameState; events: GameEvent[]; online: boolean[] }
  | { t: 'error'; message: string; fatal?: boolean }
  /** firstHand: ilk el bitmeden çıktı (maç bozuldu; ilk seferde ceza yok). */
  | { t: 'left'; firstHand?: boolean }
  /**
   * Masa ekonomisi (yalnız online maç): fee = giriş ücreti kesildi · pot = pot kazanıldı ·
   * refund = ücret iade (maç bozuldu) · lost = kaybettin (video ile yarısı geri alınabilir).
   * KP cihazdaki profile işlenir.
   */
  | { t: 'economy'; kind: 'fee' | 'pot' | 'refund' | 'lost'; amount: number; table?: string }
  /** Maç bozuldu (biri ilk elde çıktı): oyuncular sıraya döner. */
  | { t: 'cancelled'; message: string }
  | { t: 'pong' };

/** Oda kodu: karışabilecek harfler (O/0, I/1) yok. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
export const CODE_LENGTH = 4;

export function normalizeCode(s: string): string {
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH);
}
