import type { Color, MsgPart, Tile } from '@kut/core';

/**
 * Yazının içinde taş resmi: renk adı ("Siyah 7") yerine oyuncunun taktığı görünümdeki küçük taş.
 * Metinde taş `{k7}` işaretiyle taşınır; harf rengin baş harfidir (k kırmızı, s sarı, m mavi, y siyah).
 * Burada yalnız metin işleme ve satır yerleşimi var (saf hesap); çizimi ui/tasliYazi.ts.
 */
export interface RenkliTas {
  color: Color;
  value: number;
}
type Parca = string | RenkliTas;

const RENK: Record<string, Color> = { k: 'red', s: 'yellow', m: 'blue', y: 'black' };
const HARF: Record<Color, string> = { red: 'k', yellow: 's', blue: 'm', black: 'y' };
const ISARET = /\{([ksmy])(\d{1,2})\}/;

/** Taşın yazı içindeki işareti. Okey renksizdir: resim değil, yazı olarak kalır. */
export function tasIsareti(t: Omit<Tile, 'id'> & { id?: number }): string {
  return t.joker || !t.color ? 'Okey' : `{${HARF[t.color]}${t.value}}`;
}

/** Çekirdeğin parçalı ret metni (`parts`) → işaretli yazı. */
export function isaretle(parts: readonly MsgPart[]): string {
  return parts.map((p) => (typeof p === 'string' ? p : 'joker' in p ? 'Okey' : tasIsareti({ ...p, joker: false }))).join('');
}

export const tasVar = (s: string): boolean => ISARET.test(s);

function parcala(s: string): Parca[] {
  const out: Parca[] = [];
  s.split(/(\{[ksmy]\d{1,2}\})/).forEach((p) => {
    const m = ISARET.exec(p);
    if (m) out.push({ color: RENK[m[1]], value: Number(m[2]) });
    else if (p) out.push(p);
  });
  return out;
}

export type Oge = { x: number; w: number } & ({ yazi: string } | { tas: RenkliTas });
export interface Satir {
  ogeler: Oge[];
  w: number;
  tasli: boolean;
}

/** Boşluksuz bitişik duran yazı ve taşlar: satır yalnız bunların arasında kırılır ("[7]'yi" bölünmez). */
type Kume = Parca[];

/** İşaretli yazıyı `maxW` genişliğe satırlar. `olc` yazının, `tw` taşın genişliği. */
export function satirla(metin: string, olc: (s: string) => number, tw: number, maxW: number): Satir[] {
  const paragraflar: Kume[][] = [[[]]];
  const ekle = (p: Parca) => paragraflar.at(-1)!.at(-1)!.push(p);
  for (const p of parcala(metin)) {
    if (typeof p !== 'string') ekle(p);
    else
      for (const q of p.split(/(\n| +)/)) {
        if (!q) continue;
        if (q === '\n') paragraflar.push([[]]);
        else if (/^ +$/.test(q)) paragraflar.at(-1)!.push([]);
        else ekle(q);
      }
  }
  const bosluk = olc('a a') - olc('aa');
  const genislik = (k: Kume) => k.reduce((a, p) => a + (typeof p === 'string' ? olc(p) : tw), 0);
  const out: Satir[] = [];
  const kapat = (kumeler: Kume[]) => {
    const ogeler: Oge[] = [];
    let x = 0;
    let yazi = '';
    const bas = () => {
      if (!yazi) return;
      const w = olc(yazi);
      ogeler.push({ yazi, x, w });
      x += w;
      yazi = '';
    };
    kumeler.forEach((k, i) => {
      if (i) yazi += ' ';
      for (const p of k) {
        if (typeof p === 'string') yazi += p;
        else {
          bas();
          ogeler.push({ tas: p, x, w: tw });
          x += tw;
        }
      }
    });
    bas();
    out.push({ ogeler, w: x, tasli: ogeler.some((o) => 'tas' in o) });
  };
  for (const par of paragraflar) {
    let satir: Kume[] = [];
    let w = 0;
    for (const k of par) {
      if (!k.length) continue;
      const kw = genislik(k);
      if (satir.length && w + bosluk + kw > maxW) {
        kapat(satir);
        satir = [];
        w = 0;
      }
      w += (satir.length ? bosluk : 0) + kw;
      satir.push(k);
    }
    kapat(satir);
  }
  return out;
}
