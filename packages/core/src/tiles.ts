export const COLORS = ['red', 'yellow', 'blue', 'black'] as const;
export type Color = (typeof COLORS)[number];

export const COLOR_NAMES: Record<Color, string> = {
  red: 'Kırmızı',
  yellow: 'Sarı',
  blue: 'Mavi',
  black: 'Siyah',
};

export const MAX_VALUE = 13;
/** Elde kalan okeyin ceza değeri (İstişare S3 varsayımı). */
export const JOKER_PENALTY = 25;

export interface Tile {
  readonly id: number;
  /** Okey (sahte okey simgeli taş) için null. */
  readonly color: Color | null;
  /** 1..13, okey için 0. */
  readonly value: number;
  readonly joker: boolean;
}

/** Standart okey takımı: 4 renk × 1-13 × 2 + okey taşları (varsayılan 2 → 106 taş). */
export function createTileSet(jokerCount = 2): Tile[] {
  const tiles: Tile[] = [];
  let id = 0;
  for (let copy = 0; copy < 2; copy++) {
    for (const color of COLORS) {
      for (let value = 1; value <= MAX_VALUE; value++) {
        tiles.push({ id: id++, color, value, joker: false });
      }
    }
  }
  for (let j = 0; j < jokerCount; j++) tiles.push({ id: id++, color: null, value: 0, joker: true });
  return tiles;
}

/** Sayıya kesme işaretiyle "-li" eki (1–13): 3'lü, 5'li, 6'lı, 9'lu. */
export function sayiLi(n: number): string {
  return `${n}'${n === 3 || n === 4 || n === 13 ? 'lü' : n === 6 ? 'lı' : n === 9 || n === 10 ? 'lu' : 'li'}`;
}

/** Sayıya "-lerden" eki (1–13): 7'lerden, 9'lardan. */
export function sayiLerden(n: number): string {
  return `${n}'${n === 6 || n === 9 || n === 10 ? 'lardan' : 'lerden'}`;
}

/** Ada "-in" eki (Ayşe'nin, Ali'nin, Umut'un); ad rakamla bitiyorsa okunuşuna göre (Kerem 07'nin, Oyuncu 34'ün). */
export function adin(ad: string): string {
  const son = /[\p{L}\d](?=[^\p{L}\d]*$)/u.exec(ad)?.[0] ?? '';
  if (/\d/.test(son)) {
    const sayi = /(\d+)[^\p{L}\d]*$/u.exec(ad)![1];
    const birler = ['ın', 'in', 'nin', 'ün', 'ün', 'in', 'nın', 'nin', 'in', 'un'];
    const onlar = ['', 'un', 'nin', 'un', 'ın', 'nin', 'ın', 'in', 'in', 'ın'];
    // sıfırla biten: 10–90 onluğun, 100 "yüz", 1000 "bin", 000 "sıfır"
    const ek = son !== '0' ? birler[+son] : /[1-9]0$/.test(sayi) ? onlar[+sayi[sayi.length - 2]] : /[1-9]00$/.test(sayi) ? 'ün' : /[1-9]0{3,5}$/.test(sayi) ? 'in' : 'ın';
    return `${ad}'${ek}`;
  }
  const kucuk = ad.toLocaleLowerCase('tr');
  const unlu = kucuk.match(/[aeıioöuüâîû]/g)?.pop() ?? 'i';
  const ek = 'aıâ'.includes(unlu) ? 'ın' : 'ouû'.includes(unlu) ? 'un' : 'öü'.includes(unlu) ? 'ün' : 'in';
  return `${ad}'${/[aeıioöuüâîû]/.test(son.toLocaleLowerCase('tr')) ? 'n' : ''}${ek}`;
}

/** Ceza puanı: 1-9 kendi sayısı, 10 ve üstü 10, okey 25. */
export function tilePenalty(t: Tile): number {
  return t.joker ? JOKER_PENALTY : Math.min(t.value, 10);
}

export function colorIndex(c: Color | null): number {
  return c ? COLORS.indexOf(c) : 99;
}

/** Renk → sayı sırası (okeyler sonda). */
export function compareByColor(a: Tile, b: Tile): number {
  if (a.joker !== b.joker) return a.joker ? 1 : -1;
  return colorIndex(a.color) - colorIndex(b.color) || a.value - b.value || a.id - b.id;
}

/** Sayı → renk sırası (okeyler sonda). */
export function compareByValue(a: Tile, b: Tile): number {
  if (a.joker !== b.joker) return a.joker ? 1 : -1;
  return a.value - b.value || colorIndex(a.color) - colorIndex(b.color) || a.id - b.id;
}

export function tileName(t: Tile): string {
  return t.joker ? 'Okey' : `${COLOR_NAMES[t.color!]} ${t.value}`;
}
