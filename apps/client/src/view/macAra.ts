import { CONTRACTS, FULL_ORDER, SHORT_ORDER, prefGameOptions, type MatchPref } from '@kut/core';
import { kaydirma } from './kurallar';

/** Online Maç penceresinin saf hesabı: türün elleri ve yana kayan masa sırası. Çizim ui/onlineMac.ts'te. */

/** Türde oynanacak eller, sırasıyla (CONTRACTS dizinleri). Odanın açıldığı ayardan gelir. */
export function turElleri(p: MatchPref): readonly number[] {
  const o = prefGameOptions(p);
  return o.fixedOrder ?? (o.length === 'short' ? SHORT_ORDER : FULL_ORDER);
}

export const elAdi = (no: number): string => CONTRACTS[no].name;

/** Tür kartı: hangi eller taşla çizilir (iki sıra) ve kaç el yazıyla kalır. `tek`: türün bütün elleri aynı kural. */
export function turKarti(p: MatchPref): { tek: string | null; satirlar: string[][]; kalan: number; son: string } {
  const eller = turElleri(p).map(elAdi);
  const son = eller[eller.length - 1];
  if (eller.every((e) => e === son)) return { tek: son, satirlar: [], kalan: 0, son };
  // kısa maçın elleri karta sığar; uzunda ilk üçü ve sıradan dışı Çift Eli
  const satirlar = eller.length <= 5 ? [eller.slice(0, 3), eller.slice(3)] : [eller.slice(0, 3), ['Çift Eli']];
  return { tek: null, satirlar, kalan: eller.length - satirlar[0].length - satirlar[1].length, son };
}

/** Bu kadar oynayan parmak kaydırıyordur; altında kalan dokunma sayılır. */
export const KAYMA_ESIK = 14;

/** Masa sırası: `x`ten başlayan `gor` genişliğindeki alanda `n` kart. Sığarsa ortalanır, sığmazsa `pay` boşlukla kayar. */
export interface Sira {
  x: number;
  gor: number;
  n: number;
  w: number;
  ara: number;
  pay: number;
}

export function siraOlcu(s: Sira): { ilk: number; icerik: number; enCok: number } {
  const top = s.n * (s.w + s.ara) - s.ara;
  const icerik = top + s.pay * 2;
  const enCok = kaydirma(s.gor, icerik, 0).enCok;
  return { ilk: enCok ? s.x + s.pay : s.x + (s.gor - top) / 2, icerik, enCok };
}

export const siraKonum = (s: Sira, konum: number): number => kaydirma(s.gor, siraOlcu(s).icerik, konum).konum;

/** Dokunulan kart; aralıkta ya da alan dışında -1. */
export function siraKarti(s: Sira, konum: number, px: number): number {
  if (px < s.x || px > s.x + s.gor) return -1;
  const d = px - siraOlcu(s).ilk + konum;
  const i = Math.floor(d / (s.w + s.ara));
  return i >= 0 && i < s.n && d - i * (s.w + s.ara) <= s.w ? i : -1;
}

/** `i`. kart (ve yanındakinin ucu) görünsün diye gereken en küçük kaydırma. */
export function siraGoster(s: Sira, konum: number, i: number): number {
  const sol = siraOlcu(s).ilk - s.x + i * (s.w + s.ara);
  const uc = s.pay + s.ara;
  return siraKonum(s, Math.min(Math.max(konum, sol + s.w + uc - s.gor), sol - uc));
}

/** Parmak kalkarken hız (birim/ms) → sıranın süzülüp duracağı yer. */
export const siraSavrul = (s: Sira, konum: number, hiz: number): number => siraKonum(s, konum + hiz * 220);
