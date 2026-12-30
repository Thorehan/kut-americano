import { CAP_KP_FIS, TUM_MASALAR } from '@kut/core';
import { type Gain, grant, profile, saveProfile, videoDay } from '../profile';
import { connection, enableClientCap } from './connection';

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

/** Fişi işlendi sayar (KP ile aynı kayıtta yazılmalı: çağıran KP'yi hemen ekler). Daha önce işlendiyse false. */
export function fisAl(id: string): boolean {
  const p = profile();
  if (p.grantsDone?.includes(id)) return false;
  p.grantsDone = [...(p.grantsDone ?? []), id].slice(-50);
  return true;
}

/** Profil yanıtındaki açık fişler (`kpFis`; core/kpDefter.ts): cihaza ulaşmamış pot, iade ve Pass KP'si bir kez eklenir. */
export function kpFisleri(raw: unknown): { kp: number; text: string; gain: Gain }[] {
  if (!Array.isArray(raw)) return [];
  return (raw as { id?: unknown; kp?: unknown; text?: unknown }[]).flatMap((x) => {
    if (!x || typeof x.id !== 'string' || typeof x.kp !== 'number' || !Number.isFinite(x.kp) || x.kp <= 0 || !fisAl(x.id)) return [];
    const kp = Math.floor(x.kp);
    return [{ kp, text: typeof x.text === 'string' ? x.text.slice(0, 120) : 'Ödül', gain: grant(kp) }];
  });
}

/** Pass ödülünün yanıtı: fişliyse KP'nin eklenip eklenmeyeceğini `already` değil fiş söyler (ilk yanıt kaybolmuş olabilir). */
export function passYaniti(body: Record<string, unknown>): Record<string, unknown> {
  if (typeof body.fis !== 'string') return body;
  const { already: _, ...rest } = body;
  return fisAl(body.fis) ? rest : { ...rest, already: true };
}

export function initEconomy() {
  if (started) return;
  started = true;
  enableClientCap(CAP_KP_FIS);
  connection.on((m) => {
    if (m.t !== 'economy') return;
    if (m.fis && !fisAl(m.fis)) return; // KP profil yanıtıyla gelmiş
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
