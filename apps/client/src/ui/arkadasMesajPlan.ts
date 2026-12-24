import { type HazirView, hazirMesajText, isHazirMesaj } from '@kut/core';
import { isGun } from './destekPlan';

/** Arkadaşlar penceresindeki hazır mesajların kuralları (çizim: arkadasMesaj.ts). */

export type Satir = HazirView['list'][number];

/** Bir arkadaşla konuşma, eskiden yeniye. */
export const konusmaOf = (v: HazirView, ref: string): Satir[] => v.list.filter((x) => x.ref === ref && isHazirMesaj(x.m)).sort((a, b) => a.at - b.at);

/** Menüdeki düğme ve masadaki sayı: arkadaşlığı bitmiş kişinin kalan satırları sayılmaz. */
export function mesajDurumu(v: HazirView | null, refs: readonly string[]): { konusmaVar: boolean; yeni: number } {
  if (!v) return { konusmaVar: false, yeni: 0 };
  return { konusmaVar: v.list.some((x) => refs.includes(x.ref) && isHazirMesaj(x.m)), yeni: refs.reduce((n, r) => n + (v.yeni[r] ?? 0), 0) };
}

export const sayiYazi = (n: number): string => (n > 9 ? '+9' : String(n));

/** Pencere kiminle açılır: en son okunmamış mesaj, yoksa en son konuşma, yoksa listenin başı. */
export function acilisKisi(v: HazirView, refs: readonly string[]): string {
  const son = (l: Satir[]) => l.reduce<Satir | null>((a, x) => (!a || x.at >= a.at ? x : a), null)?.ref;
  const l = v.list.filter((x) => refs.includes(x.ref) && isHazirMesaj(x.m));
  return son(l.filter((x) => !x.ben && v.yeni[x.ref])) ?? son(l) ?? refs[0] ?? '';
}

/** Soldaki satırda son mesaj; konuşma yoksa null. */
export function sonMesaj(l: Satir[]): string | null {
  const x = l[l.length - 1];
  return x ? (x.ben ? 'Sen: ' : '') + hazirMesajText(x.m) : null;
}

type Uc = readonly [string, string, string];
const DAVET: Uc = ['tamam', 'geliyorum', 'sonra'];
const YANIT: Record<string, Uc> = {
  selam: ['selam', 'mac', 'aksam'],
  mac: DAVET,
  oda: DAVET,
  aksam: DAVET,
  geliyorum: ['tamam', 'bekle', 'gorusuruz'],
  bekle: ['tamam', 'sonra', 'gorusuruz'],
  sonra: ['tamam', 'aksam', 'gorusuruz'],
  tamam: ['oda', 'geliyorum', 'gorusuruz'],
  iyioyun: ['tesekkur', 'mac', 'gorusuruz'],
  tebrik: ['tesekkur', 'mac', 'gorusuruz'],
  tesekkur: ['mac', 'iyioyun', 'gorusuruz'],
  gorusuruz: ['gorusuruz', 'aksam', 'tesekkur'],
};

/** Konuşmanın altındaki üç mesaj: son gelene yanıt; son sözü ben söylediysem genel olanlar. */
export function hizliMesajlar(l: Satir[]): Uc {
  const x = l[l.length - 1];
  if (!x) return ['selam', 'mac', 'aksam'];
  if (!x.ben) return YANIT[x.m] ?? DAVET;
  return x.m === 'gorusuruz' ? ['mac', 'aksam', 'tesekkur'] : x.m === 'mac' ? ['oda', 'geliyorum', 'gorusuruz'] : x.m === 'geliyorum' ? ['mac', 'bekle', 'gorusuruz'] : ['mac', 'geliyorum', 'gorusuruz'];
}

/** İki satıra en dengeli bölünüş; tek sözcük bölünmez. */
export function ikiSatir(t: string): string {
  const k = t.split(' ');
  let en = t;
  let fark = Infinity;
  for (let i = 1; i < k.length; i++) {
    const a = k.slice(0, i).join(' ');
    const b = k.slice(i).join(' ');
    if (Math.abs(a.length - b.length) < fark) [en, fark] = [`${a}\n${b}`, Math.abs(a.length - b.length)];
  }
  return en;
}

export type Dizilen = { gun: string; y: number } | { x: Satir; saat: string; y: number };
const GUN_H = 36;
export const BALON_H = 44;
const ARA = 8;

/** Konuşmanın satırları ve yerleri: gün değişince gün adı. */
export function konusmaDiz(l: Satir[], now = Date.now()): { satirlar: Dizilen[]; boy: number } {
  const satirlar: Dizilen[] = [];
  let y = 0;
  let gun = '';
  for (const x of l) {
    const g = isGun(x.at, now);
    if (g !== gun) {
      satirlar.push({ gun: g, y: y + GUN_H / 2 });
      y += GUN_H;
      gun = g;
    }
    satirlar.push({ x, saat: new Date(x.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }), y });
    y += BALON_H + ARA;
  }
  return { satirlar, boy: y + (l.length ? ARA : 0) };
}
