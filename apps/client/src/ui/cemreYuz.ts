import type { PathRow } from './yolCiz';

/**
 * Küt Pass · Cemre profil resimleri (yuzler.ts FACE_ROWS'a eklenir): 100 × 100 kutu, aynı kalın çizgi. Bu dosyada
 * Phaser yok (profil ve testler kullanır).
 */
const K = '#2b2118';
const goz = (y: number): PathRow[] => [
  [`M35 ${y}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z`, K],
  [`M57 ${y}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z`, K],
  [`M39 ${y - 1.3}a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0z`, '#fff'],
  [`M61 ${y - 1.3}a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0z`, '#fff'],
];
const yanak = (y: number, a = 0.7): PathRow[] => [
  [`M29.4 ${y}a4.4 2.9 0 1 0 8.8 0a4.4 2.9 0 1 0 -8.8 0z`, '#ff7d6e', '', 0, a],
  [`M61.8 ${y}a4.4 2.9 0 1 0 8.8 0a4.4 2.9 0 1 0 -8.8 0z`, '#ff7d6e', '', 0, a],
];
/** Beş yapraklı çiçek: (x, y) ortası, r yaprak uzaklığı, kalin ve gobekKalin çizgileri. */
export const papatya = (x: number, y: number, r: number, yaprak: string, gobek: string, kalin = 2.6, gobekKalin = 2.2): PathRow[] => {
  const daire = (dx: number, dy: number, q: number) => `M${(dx - q).toFixed(1)} ${dy.toFixed(1)}a${q.toFixed(1)} ${q.toFixed(1)} 0 1 0 ${(2 * q).toFixed(1)} 0a${q.toFixed(1)} ${q.toFixed(1)} 0 1 0 ${(-2 * q).toFixed(1)} 0z`;
  return [
    ...Array.from({ length: 5 }, (_, i): PathRow => {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      return [daire(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.78), yaprak, K, kalin];
    }),
    [daire(x, y, r * 0.75), gobek, K, gobekKalin],
  ];
};

/** Sıra PASS_FACES'teki gibi: Yağmurluklu, Çiçekçi, Bahçıvan. */
// prettier-ignore
export const CEMRE_YUZ_ROWS: PathRow[][] = [
  // Yağmurluklu
  [
    ['M12 106 q2 -26 27 -28 h22 q25 2 27 28z', '#ffc838', K, 3.6],
    ['M50 7 q34 2 34 44 q0 26 -14 33 q-20 8 -40 0 q-14 -7 -14 -33 q0 -42 34 -44z', '#ffc838', K, 3.6],
    ['M50 7 q-4 7 -3 14 M24 30 q5 -10 13 -14', '', '#fff0b0', 3],
    ['M28 53a22 23 0 1 0 44 0a22 23 0 1 0 -44 0z', '#d99a1e', K, 3.2],
    ['M29.5 55a20.5 21 0 1 0 41 0a20.5 21 0 1 0 -41 0z', '#ffe0bd'],
    ['M31 47 q3 -13 19 -13 q16 0 19 13 q-9 -1 -13 -6 q-8 7 -25 6z', '#6a3d1f'],
    ...goz(56), ...yanak(64.5),
    ['M43 66 h14 q-1 7.6 -7 7.6 q-6 0 -7 -7.6z', '#7c1f22', K, 3], ['M45 67.2 h10 l-.6 1.9 h-8.8z', '#fff'],
    ['M50 86 v20', '', '#b87d10', 3], ['M41.8 94a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0z', '#fff4dc', K, 2.4],
  ],
  // Çiçekçi
  [
    ['M22 50 q-4 -38 28 -38 q32 0 28 38 q3 22 -4 30 h-48 q-7 -8 -4 -30z', '#7a3f22', K, 3.6],
    ['M14 106 q2 -25 25 -27 h22 q23 2 25 27z', '#6fae7c', K, 3.6],
    ['M41 70 h18 v10 q-9 8 -18 0z', '#f0c096', K, 3.6],
    ['M27 52a23 24 0 1 0 46 0a23 24 0 1 0 -46 0z', '#f0c096', K, 3.6],
    ['M25 53 q-3 -34 25 -34 q28 0 25 34 q-5 -4 -7 -14 q-12 2 -20 -8 q-6 12 -17 11 q-3 6 -6 11z', '#7a3f22', K, 3.4],
    ...goz(54), ...yanak(62.5), ['M43 45.6 q-4 -3 -9 -.6 M57 45.6 q4 -3 9 -.6', '', '#5a2c16', 2.8],
    ['M42.5 65 q7.5 7 15 0', '', '#7c1f22', 3.2],
    ...papatya(72, 27, 5.4, '#ffffff', '#ffc845'),
    ['M57 84 h31 l-9 24 h-13z', '#f4e6c8', K, 3.2],
    ...papatya(72.5, 73, 5.4, '#ffd24a', '#d9782a'), ...papatya(61.5, 83, 5.4, '#ff9db4', '#ffd76a'), ...papatya(84, 83, 5.4, '#ffffff', '#ffc845'),
  ],
  // Bahçıvan
  [
    ['M12 106 q2 -25 27 -27 h22 q25 2 27 27z', '#e8836a', K, 3.6],
    ['M41 70 h18 v10 q-9 8 -18 0z', '#d99c6c', K, 3.6],
    ['M35 92 h30 v16 h-30z', '#3f7f9a', K, 3.2], ['M31 80 l6 14 M69 80 l-6 14', '', K, 8], ['M31 80 l6 14 M69 80 l-6 14', '', '#3f7f9a', 4.4],
    ['M21.8 56a5.2 5.2 0 1 0 10.4 0a5.2 5.2 0 1 0 -10.4 0z', '#d99c6c', K, 3.6], ['M67.8 56a5.2 5.2 0 1 0 10.4 0a5.2 5.2 0 1 0 -10.4 0z', '#d99c6c', K, 3.6],
    ['M27 55a23 24 0 1 0 46 0a23 24 0 1 0 -46 0z', '#d99c6c', K, 3.6],
    ['M29 60 q2 18 21 19 q19 -1 21 -19 q-5 5 -11 3 q-10 -4 -20 0 q-6 2 -11 -3z', '#8a5a34', K, 2.8],
    ['M30 37 q0 -25 20 -25 q20 0 20 25z', '#f2cf7a', K, 3.6],
    ['M30.5 31 q19.5 6 39 0 l.6 7 h-40.2z', '#4f9a62', K, 2.6],
    ['M50 34 q38 0 43 9 q-4 8 -43 6 q-39 2 -43 -6 q5 -9 43 -9z', '#f2cf7a', K, 3.6],
    ['M17 42.6 q33 -4 66 0', '', '#cf9f45', 2.6],
    ...goz(57), ...yanak(64, 0.55), ['M43.5 69 q6.5 6 13 0 q-1 5.4 -6.5 5.4 q-5.5 0 -6.5 -5.4z', '#fff', K, 2.4],
  ],
];
