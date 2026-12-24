import type { IconName } from './ui/icons';
import type { Profile } from './profile';

/**
 * Öğreticinin yolu: 5 bölüm + ek konular + kısa öğretici. Burada yalnız liste ve ilerleme hesabı var;
 * adımlar tutorial.ts'te, pencereler ui/ogreticiWin.ts'te.
 */
export type OgreticiParca = 'b1' | 'b2' | 'b3' | 'b4' | 'b5' | 'ozel' | 'okey' | 'puan' | 'esli' | 'kisa';

export interface Bolum {
  id: OgreticiParca;
  ad: string;
  /** Bölüm kartındaki iki satırlık ad. */
  kart: string;
  ic: IconName;
}

/** Sırayla oynanan bölümler (tutorial.ts'teki LONG ile aynı sırada). */
export const BOLUMLER: Bolum[] = [
  { id: 'b1', ad: 'Taşlar ve perler', kart: 'Taşlar\nve perler', ic: 'pairs' },
  { id: 'b2', ad: 'Sıra sende', kart: 'Sıra\nsende', ic: 'tileBolt' },
  { id: 'b3', ad: 'Kuralı aç', kart: 'Kuralı\naç', ic: 'lock' },
  { id: 'b4', ad: 'İşle, okeyi al', kart: 'İşle,\nokeyi al', ic: 'pairsOkey' },
  { id: 'b5', ad: 'İste ve bitir', kart: 'İste\nve bitir', ic: 'trophy' },
];

/** Ek konular (ilk üçü tutorial.ts'teki EK ile aynı sırada; okeyle bitiş kendi elidir). */
export const EK_KONULAR: { id: OgreticiParca; ad: string }[] = [
  { id: 'ozel', ad: 'Özel eller' },
  { id: 'puan', ad: 'Puan' },
  { id: 'esli', ad: 'Eşli oyun' },
  { id: 'okey', ad: 'Okeyle bitiş' },
];

type Ilerleme = Pick<Profile, 'tutorialLong' | 'tutorialParts'>;

/** 12 bölümlük eski öğreticide kaç bölüm bitince yeni parça bitmiş sayılır (ilerleme kaybolmasın). */
const ESKI: [OgreticiParca, number][] = [
  ['b1', 2],
  ['b2', 3],
  ['b3', 6],
  ['b4', 8],
  ['b5', 10],
  ['okey', 11],
  ['puan', 11],
  ['ozel', 12],
];

export function bitenler(p: Ilerleme): Set<OgreticiParca> {
  const eski = p.tutorialLong ?? 0;
  return new Set([...ESKI.filter(([, n]) => eski >= n).map(([id]) => id), ...((Array.isArray(p.tutorialParts) ? p.tutorialParts : []) as OgreticiParca[])]);
}

/** Sıradaki bitmemiş bölüm; `sonra` verilirse önce ondan sonrakine bakılır. Hepsi bittiyse null. */
export function siradaki(p: Ilerleme, sonra = -1): number | null {
  const b = bitenler(p);
  const acik = BOLUMLER.map((x, i) => (b.has(x.id) ? -1 : i)).filter((i) => i >= 0);
  return acik.find((i) => i > sonra) ?? acik[0] ?? null;
}

/** Parçayı bitmiş yazar. true: beş bölümün sonuncusu şimdi tamamlandı. */
export function parcaBitti(p: Ilerleme, id: OgreticiParca): boolean {
  const once = siradaki(p) === null;
  if (!bitenler(p).has(id)) p.tutorialParts = [...(Array.isArray(p.tutorialParts) ? p.tutorialParts : []), id];
  return !once && siradaki(p) === null;
}

/** Hiç bölüm bitirmiş mi (yeni oyuncu denetimi). */
export const ogreticiBasladi = (p: Ilerleme): boolean => !!(p.tutorialLong ?? 0) || !!p.tutorialParts?.length;

/** Test araçları: öğretici hiç oynanmamış gibi baştan başlar (eski 12 bölümlük kayıt da silinir). */
export function ogreticiSifirla(p: Ilerleme) {
  delete p.tutorialLong;
  delete p.tutorialParts;
}
