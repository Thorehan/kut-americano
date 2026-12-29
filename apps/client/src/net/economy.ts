import { TUM_MASALAR } from '@kut/core';
import { profile, saveProfile, videoDay } from '../profile';
import { connection } from './connection';

/**
 * Masa ekonomisi (online maç): sunucu giriş ücretini, potu ve iadeleri bildirir; KP cihazdaki
 * profile burada, uygulama genelinde işlenir. Masa ekranı geçiş sırasında açılmamış olabileceği
 * için bildirimler kuyrukta bekler ve masa ekranı bunları gösterir.
 *
 * Not: KP şimdilik cihazdadır; sunucu bakiyeyi doğrulamaz (tam koruma için KP'nin sunucuya
 * taşınması gerekir — İstişare §22).
 */

export interface EconomyNotice {
  kind: 'fee' | 'pot' | 'refund' | 'lost';
  amount: number;
  table: string;
}

const queue: EconomyNotice[] = [];
/** Video ile ücret iadesi: ücretin yarısı, en çok bu kadar KP; günde en çok bu kadar kez. */
export const REFUND_MAX = 500;
export const REFUND_DAILY = 3;

/** Son kaybedilen maçın ücreti (oyun sonunda video ile bir kısmı geri alınabilir). */
let lostFee: { amount: number; claimed: boolean } | null = null;
let started = false;

export function tableName(id: string): string {
  return TUM_MASALAR.find((t) => t.id === id)?.name ?? '';
}

export function initEconomy() {
  if (started) return;
  started = true;
  connection.on((m) => {
    if (m.t !== 'economy') return;
    const p = profile();
    const amount = Math.max(0, Math.floor(m.amount));
    if (m.kind === 'fee') p.kp = Math.max(0, p.kp - amount);
    else if (m.kind === 'pot' || m.kind === 'refund') p.kp += amount;
    else if (m.kind === 'lost') lostFee = { amount, claimed: false };
    if (m.kind === 'fee') lostFee = null;
    saveProfile();
    queue.push({ kind: m.kind, amount, table: m.table ?? '' });
  });
}

/** Gösterilmemiş bildirimleri al (masa ekranı her karede boşaltır). */
export function takeEconomyNotices(): EconomyNotice[] {
  return queue.splice(0, queue.length);
}

/** Kaybedilen maçın iade tutarı (oyun başına bir kez); günlük hak bitse de tutarı söyler. */
export function refundableFee(): number {
  return lostFee && !lostFee.claimed ? Math.min(REFUND_MAX, Math.floor(lostFee.amount / 2)) : 0;
}

/** Bugün kalan iade hakkı. Video hakkından ayrı sayılır, onunla aynı anda yenilenir. */
export function refundsLeft(): number {
  const f = profile().feeRefunds;
  return f?.day === videoDay() ? Math.max(0, REFUND_DAILY - f.count) : REFUND_DAILY;
}

export function claimHalfRefund(): number {
  const half = refundableFee();
  const left = refundsLeft();
  if (!half || !left) return 0;
  lostFee!.claimed = true;
  const p = profile();
  p.feeRefunds = { day: videoDay(), count: REFUND_DAILY - left + 1 };
  p.kp += half;
  saveProfile();
  return half;
}
