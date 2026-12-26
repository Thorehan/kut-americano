import { FINISH_BONUS, OKEY_HELD_PENALTY, teamOf, type ContractMode, type RoundResult } from '@kut/core';

/**
 * §74 "Biten el" penceresi ve el sonu tablosu için saf yardımcılar (Phaser'sız; testli).
 */

/** Bir koltuğun bu elde yazdığı puan ve hesabı: el sonu tablosundaki hap ile pencere aynı sayıyı gösterir. */
export function seatPoints(r: RoundResult, i: number, team: boolean): { own: number; calc: string; extra: boolean } {
  const m = r.multiplier;
  const ex = r.extras?.[i] ?? 0;
  const isWinner = i === r.winner;
  const win = r.winner !== null && (team ? teamOf(i) === teamOf(r.winner) : isWinner);
  // takımda: bitiren takımda yalnız bitirenin bonusu + kendi ek cezası; karşı takım kendi el cezası × çarpan
  const own = !team ? r.deltas[i] : (win ? (isWinner ? FINISH_BONUS * m : 0) : r.penalties[i] * m) + ex;
  const base = isWinner ? `${FINISH_BONUS}` : win ? '' : `${r.penalties[i]}`;
  const calc = base ? `${base}${m > 1 && (isWinner || r.penalties[i]) ? ` ×${m}` : ''}${ex ? ` +${ex}` : ''}` : ex ? `+${ex}` : '';
  return { own, calc, extra: ex > 0 };
}

/** "Biten el" penceresinde hesabın yazısı: ek cezanın ne olduğu belli olsun ("39 +50" → "39 + 50 ceza"). */
export const hesapYazisi = (calc: string): string => calc.replace(/ ?\+(\d+)$/, (_, n, at) => `${at ? ' + ' : ''}${n} ceza`);

/**
 * El sonu tablosunun "Cezalar" sütunu: oyuncunun ek cezaları tür tür. Çarpılmazlar; `hand` (elde kalan, çarpanlı)
 * ile toplamları `seatPoints().own` eder. Döküm yoksa (ek ceza yok, eski kayıt ya da eski sunucu) null: tablo
 * sütunsuz çizilir, ek ceza eskisi gibi hesabın sonunda "+N" yazar.
 */
export function penaltyRows(r: RoundResult, i: number, team: boolean): { hand: number; calc: string; rows: { name: string; amount: number }[] } | null {
  const p = r.extraParts;
  if (!p) return null;
  const rows = [
    { name: 'İşlek atma', amount: p.islek[i] },
    { name: 'Okey çaldırma', amount: p.okeyTaken[i] },
    { name: 'Elde okey', amount: p.okeyHeld[i] },
  ].filter((x) => x.amount > 0);
  const base = i === r.winner ? FINISH_BONUS : r.penalties[i];
  const hand = seatPoints(r, i, team).own - (r.extras[i] ?? 0);
  // çarpan yoksa hesap satırı haptaki sayının aynısı olurdu
  return { hand, calc: r.multiplier > 1 && hand ? `${base} ×${r.multiplier}` : '', rows };
}

/**
 * N42: "elinde okey kaldı" duyurusu. Ceza okey başına yazılır (iki okey = +100); tutar çekirdeğin olay
 * metnindeki "+N" (çevrimiçide de gelir), yoksa eldeki okey sayısından.
 */
export function okeyHeldPenalty(text: string, handJokers: number): { count: number; amount: number; label: string } {
  const fromText = Number(/\+(\d+)/.exec(text)?.[1]);
  const amount = fromText > 0 ? fromText : OKEY_HELD_PENALTY * Math.max(1, handJokers);
  const count = Math.max(1, Math.round(amount / OKEY_HELD_PENALTY));
  return { count, amount, label: count > 1 ? `Elinde ${count} okey kaldı` : 'Elinde okey kaldı' };
}

/** Kimse bitiremedi: el sonu penceresinin açıklama satırı. Çift Eli'nde herkes elindekinin 2 katını yazar. */
export function noWinnerLine(r: RoundResult, name: string): string {
  return `${name} · kimse bitiremedi, herkes ${r.multiplier > 1 ? `elindekinin ${r.multiplier} katını` : 'elindekini'} yazar`;
}

/** El sonu tablosunun dipnotu. Çift Eli'nde elde kalan okey çarpana girer, işlek ve okey çaldırma girmez; öbür ellerde hiçbiri çarpılmaz. */
export function roundNote(r: RoundResult, team: boolean): string {
  // hep iki anlamlı satır: tek satıra sığmayan yazının son kelimesi düğmenin altında kalmasın
  const takim = 'Takım puanı: karşı takım iki elin toplamını yazar. En düşük toplam kazanır.\n';
  if (r.ciftEli)
    return team
      ? `${takim}Elde kalan her okey +50, çarpana dahil · işlek atma ve okey çaldırma +50, çarpılmaz`
      : 'En düşük toplam kazanır · elde kalan her okey +50, çarpana dahil\nİşlek atma ve okey çaldırma +50, çarpılmaz';
  return `${team ? takim : 'Puanlar ceza puanıdır. En düşük toplam kazanır\n'}İşlek atma, okey çaldırma ve elde kalan her okey +50, çarpılmaz`;
}

/** Puan tablosunda elin yanındaki "×N": kimsenin bitiremediği Çift Eli'nde de yazar. */
export function roundMult(r: RoundResult): string {
  return r.multiplier > 1 ? `×${r.multiplier}` : '';
}

/** "ATTI" sütununda en üstteki taşın altındakiler: "+2" yerine okunur yazı. */
export function discardNote(count: number): string {
  return count > 1 ? `ve ${count - 1} taş daha` : '';
}

/** ORTAYA VURDU kutusundaki bitiş satırı: tür + toplam kat. */
export function finishLine(r: RoundResult, mode: ContractMode): string {
  const short = { normal: 'normal', okey: 'okey', ciftOkey: 'çift okey' } as const;
  const long = { normal: 'Normal bitiş', okey: 'Okeyle bitiş', ciftOkey: 'Çift okey' } as const;
  const ft = r.finishType ?? 'normal';
  if (r.ciftEli || mode === 'ciftEli') return `Çift Eli · ${short[ft]} · ×${r.multiplier}`;
  if (mode === 'eldenBitme') return `Elden Bitme${ft === 'normal' ? '' : ` · ${short[ft]}`} · ×${r.multiplier}`;
  return `${long[ft]} · ×${r.multiplier}`;
}

/**
 * Istaka dizilimini tek şeride indirir: sıralar arka arkaya, boş yuvalar (arka arkaya kaç tane olursa
 * olsun) tek boşluk (null) olur; başta/sonda boşluk kalmaz. Oyuncunun dizdiği gruplar görünür kalır.
 */
export function flatRack(rows: readonly (readonly (number | null)[])[]): (number | null)[] {
  const out: (number | null)[] = [];
  rows.forEach((row) => {
    if (out.length && out[out.length - 1] !== null && row.some((x) => x !== null)) out.push(null);
    row.forEach((id) => {
      if (id === null) {
        if (out.length && out[out.length - 1] !== null) out.push(null);
      } else out.push(id);
    });
  });
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

/** Şeridin ölçüsü: taşlar `maxW`'ye sığana kadar önce boşluk, sonra taş küçülür. */
export function stripFit(tiles: number, gaps: number, maxW: number, tileW: number, scale = 0.3, min = 0.22): { scale: number; gap: number; width: number } {
  const width = (s: number, g: number) => tiles * (tileW * s + 2) - 2 + gaps * g;
  let gap = 10;
  while (gap > 3 && width(scale, gap) > maxW) gap--;
  let s = scale;
  while (s > min && width(s, gap) > maxW) s = Math.round((s - 0.005) * 1000) / 1000;
  return { scale: s, gap, width: width(s, gap) };
}

/** Grupları soldan sağa dizer, sığmayanı alt satıra geçirir (perler). Konumlar taş merkezi. */
export function flowGroups<T>(groups: readonly (readonly T[])[], maxW: number, tw: number, gap: number): { pos: { t: T; x: number; line: number; group: number }[]; lines: number } {
  const pos: { t: T; x: number; line: number; group: number }[] = [];
  let x = 0;
  let line = 0;
  groups.forEach((g, gi) => {
    const w = g.length * (tw + 2) - 2;
    if (x > 0 && x + w > maxW) {
      x = 0;
      line++;
    }
    g.forEach((t, i) => pos.push({ t, x: x + i * (tw + 2) + tw / 2, line, group: gi }));
    x += w + gap;
  });
  return { pos, lines: groups.length ? line + 1 : 0 };
}
