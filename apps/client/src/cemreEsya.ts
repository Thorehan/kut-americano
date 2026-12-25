/**
 * Küt Pass · Cemre (Şubat) eşyaları: taş yüzleri, taş arkaları, masa çuhaları ve ıstakalar. Sade çizim dili: sakin
 * zemin, tek süs, telefonda seçilmeyen ayrıntı yok; ıstakada süs yalnız sağ uçta. Hepsi durağan.
 * Çerçeveler ui/cemreCerceve.ts'te, profil resimleri ui/cemreYuz.ts'te, ifadeler ui/cemreIfade.ts'te.
 */
import { H, W, X, Y, cizgi, cokgen, daire, gecis, halka } from './tasCizim';

type Ctx = CanvasRenderingContext2D;
type Dolgu = string | CanvasGradient;

const TAM = Math.PI * 2;

/** Yaprak: (x, y)'den a yönüne; boy, yarı en, en geniş yeri (0–1). */
const yaprak = (c: Ctx, x: number, y: number, a: number, boy: number, en: number, dolgu: string, kenar: string, orta: number) => {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(boy * orta * 0.5, -en, boy * (orta + 0.25), -en, boy, 0);
  c.bezierCurveTo(boy * (orta + 0.25), en, boy * orta * 0.5, en, 0, 0);
  c.closePath();
  c.fillStyle = dolgu;
  c.fill();
  c.strokeStyle = kenar;
  c.lineWidth = 1.2;
  c.lineJoin = 'round';
  c.stroke();
  c.restore();
};
/** Badem çiçeği: beş yaprak, tek göbek; s yarıçapa yakın boy, d ilk yaprağın yönü. */
const bademCicegi = (c: Ctx, x: number, y: number, s: number, d: number) => {
  for (const [ek, renk] of [[s * 0.07, '#b75678'], [0, '#ffe3eb']] as const)
    for (let i = 0; i < 5; i++) {
      const a = d + (i / 5) * TAM;
      c.beginPath();
      c.ellipse(x + Math.cos(a) * s * 0.56, y + Math.sin(a) * s * 0.56, s * 0.52 + ek, s * 0.42 + ek, a, 0, TAM);
      c.fillStyle = renk;
      c.fill();
    }
  daire(c, x, y, s * 0.24, '#d2557c');
};

// ───── taş yüzleri (tasCizim.ts ölçüleri)

/** Eriyen Kar: buzdan yeşile dönen halka, alt köşelerde birer filiz. */
export function eriyenTas(c: Ctx) {
  halka(c, 6, eriyen(c));
  cizgi(c, 6, '#3f8a5c', 1.4);
  for (const s of [1, -1]) {
    c.save();
    c.translate(s > 0 ? X : X + W, Y + H);
    c.scale(s, 1);
    yaprak(c, 7, -6, -1.32, 15, 4.2, '#6fbf6a', '#2f6e45', 0.6);
    yaprak(c, 7, -6, -0.24, 14, 4.2, '#6fbf6a', '#2f6e45', 0.6);
    c.restore();
  }
}
const eriyen = (c: Ctx) => {
  const g = c.createLinearGradient(0, Y, 0, Y + H);
  g.addColorStop(0, '#c9e2f4');
  g.addColorStop(0.45, '#a9d3c4');
  g.addColorStop(1, '#5fa86a');
  return g;
};
/** Badem Çiçeği: pembe halka, sol üst köşede tek çiçek. */
export function bademTas(c: Ctx) {
  halka(c, 6, gecis(c, 0, Y, 0, Y + H, '#f8cbd8', '#e08ca8'));
  cizgi(c, 6, '#b75678', 1.4);
  bademCicegi(c, X + 12, Y + 12, 12, 0.2);
}

// ───── taş arkaları (panoya kırpılmış bağlamda, ortası 52, 68)

/** Düşen Cemre: tek kor damlası. */
export function korArka(c: Ctx) {
  const damla = (k: number, y: number, renk: string) => {
    c.beginPath();
    c.moveTo(52, y - 40 * k);
    c.bezierCurveTo(56 + 2 * k, y - 18 * k, 52 + 24 * k, y - 8 * k, 52 + 24 * k, y + 10 * k);
    c.bezierCurveTo(52 + 24 * k, y + 24 * k, 52 + 13 * k, y + 32 * k, 52, y + 32 * k);
    c.bezierCurveTo(52 - 13 * k, y + 32 * k, 52 - 24 * k, y + 24 * k, 52 - 24 * k, y + 10 * k);
    c.bezierCurveTo(52 - 24 * k, y - 8 * k, 48 - 2 * k, y - 18 * k, 52, y - 40 * k);
    c.closePath();
    c.fillStyle = renk;
    c.fill();
  };
  damla(1, 70, '#e2682e');
  damla(0.6, 79, '#ffb04e');
  damla(0.28, 86, '#fff0b8');
}
/** Badem Çiçeği: tek çiçek. */
export function bademArka(c: Ctx) {
  bademCicegi(c, 52, 68, 27, -Math.PI / 2);
}
/** Yağmur: tek bulut, üç damla. */
export function yagmurArka(c: Ctx) {
  for (const [x, y] of [[35, 86], [52, 94], [69, 86]]) {
    c.beginPath();
    c.moveTo(x, y - 11);
    c.bezierCurveTo(x + 2, y - 4, x + 6.5, y, x + 6.5, y + 5);
    c.bezierCurveTo(x + 6.5, y + 14, x - 6.5, y + 14, x - 6.5, y + 5);
    c.bezierCurveTo(x - 6.5, y, x - 2, y - 4, x, y - 11);
    c.closePath();
    c.fillStyle = '#9fdcff';
    c.fill();
  }
  daire(c, 36, 58, 12, '#f2f7ff');
  daire(c, 53, 49, 16, '#f2f7ff');
  daire(c, 69, 59, 11, '#f2f7ff');
  c.fillStyle = '#f2f7ff';
  c.fillRect(36, 57, 33, 13);
}
/** Leylek: tek ayak üstünde leylek. */
export function leylekArka(c: Ctx) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = '#e4572e';
  c.lineWidth = 3.4;
  c.beginPath();
  c.moveTo(56, 82);
  c.lineTo(56, 110);
  c.moveTo(63, 80);
  c.lineTo(72, 92);
  c.lineTo(58, 97);
  c.stroke();
  cokgen(c, [[34, 37], [15, 45], [34, 44.5]], '#e4572e');
  c.beginPath();
  c.moveTo(38, 32);
  c.bezierCurveTo(48, 31, 49, 41, 45, 49);
  c.bezierCurveTo(43, 55, 47, 57, 54, 57);
  c.bezierCurveTo(70, 57, 80, 68, 86, 84);
  c.bezierCurveTo(74, 88, 60, 90, 48, 85);
  c.bezierCurveTo(35, 79, 33, 66, 37, 54);
  c.bezierCurveTo(38, 50, 38, 48, 35, 47);
  c.bezierCurveTo(28, 44, 29, 33, 38, 32);
  c.closePath();
  c.fillStyle = '#ffffff';
  c.fill();
  c.beginPath();
  c.moveTo(58, 71);
  c.bezierCurveTo(70, 69, 80, 75, 88, 88);
  c.bezierCurveTo(74, 91, 62, 86, 58, 71);
  c.closePath();
  c.fillStyle = '#23303c';
  c.fill();
  daire(c, 38, 39, 1.9, '#23303c');
}

// ───── masa çuhaları: zemin rengi FELT_STYLES'ta, burada yalnız süs (çuhaya kırpılmış bağlamda; k masanın ölçeği)

/** Çuhanın kenarından i içerideki yuvarlak köşeli yol. */
const kenarYolu = (c: Ctx, x: number, y: number, w: number, h: number, r: number, i: number) => {
  const q = Math.max(1, r - i);
  c.beginPath();
  c.moveTo(x + i + q, y + i);
  c.arcTo(x + w - i, y + i, x + w - i, y + h - i, q);
  c.arcTo(x + w - i, y + h - i, x + i, y + h - i, q);
  c.arcTo(x + i, y + h - i, x + i, y + i, q);
  c.arcTo(x + i, y + i, x + w - i, y + i, q);
  c.closePath();
};
/** Aynı yolda üst ortadan başlayan, yaklaşık `ara` aralıklı noktalar (sayısı altının katı): x, y, yolun yönü. */
const kenarNoktalari = (x: number, y: number, w: number, h: number, r: number, i: number, ara: number): [number, number, number][] => {
  const q = Math.max(1, r - i), yay = (Math.PI / 2) * q, en = w - 2 * (i + q), boy = h - 2 * (i + q);
  const cevre = 2 * (en + boy) + 4 * yay, n = 6 * Math.max(1, Math.round(cevre / ara / 6));
  // dört kenar saat yönünde: başı, yönü, uzunluğu; her birinin ardından bir köşe yayı
  const kenarlar = [[x + i + q, y + i, 0, en], [x + w - i, y + i + q, 1, boy], [x + w - i - q, y + h - i, 2, en], [x + i, y + h - i - q, 3, boy]];
  return Array.from({ length: n }, (_, j) => {
    let s = ((j / n) * cevre + en / 2) % cevre;
    for (const [bx, by, d, uz] of kenarlar) {
      const a = (d * Math.PI) / 2, cs = Math.cos(a), sn = Math.sin(a);
      if (s < uz) return [bx + cs * s, by + sn * s, a];
      s -= uz;
      if (s < yay) {
        const b = s / q; // köşe: merkez kenarın sonundan içeri doğru q
        const mx = bx + cs * uz - sn * q, my = by + sn * uz + cs * q;
        return [mx + Math.sin(a + b) * q, my - Math.cos(a + b) * q, a + b];
      }
      s -= yay;
    }
    return [x + w / 2, y + i, 0];
  });
};
/** Bahar Çayırı: kenarda eriyen kar. */
export function cayirMasa(c: Ctx, x: number, y: number, w: number, h: number, k: number) {
  const q = k * 1.4;
  const kar = (d: number, renk: string) => {
    const pay = (i: number) => (d + 5.5 * Math.sin(i * 2.3) + 3 * Math.sin(i * 5.1 + 1)) * q;
    const p: [number, number][] = [];
    const n = 14, m = 8, kose = 22 * q;
    for (let i = 0; i <= n; i++) p.push([x + kose + ((w - 2 * kose) * i) / n, y + pay(i)]);
    for (let i = 1; i < m; i++) p.push([x + w - pay(i + 20), y + kose + ((h - 2 * kose) * i) / m]);
    for (let i = n; i >= 0; i--) p.push([x + kose + ((w - 2 * kose) * i) / n, y + h - pay(i + 40)]);
    for (let i = m - 1; i > 0; i--) p.push([x + pay(i + 60), y + kose + ((h - 2 * kose) * i) / m]);
    const orta = (a: number, b: number) => [(p[a][0] + p[b][0]) / 2, (p[a][1] + p[b][1]) / 2] as const;
    c.beginPath();
    c.rect(x - 4, y - 4, w + 8, h + 8);
    c.moveTo(...orta(p.length - 1, 0));
    p.forEach(([px, py], i) => c.quadraticCurveTo(px, py, ...orta(i, (i + 1) % p.length)));
    c.closePath();
    c.fillStyle = renk;
    c.fill('evenodd');
  };
  kar(17, '#a9c6b0');
  kar(11, '#f2f8fb');
}
/** Badem Çiçeği: destenin çevresinde zeminin açık tonunda tek büyük çiçek, ince pembe kenar. */
export function bademMasa(c: Ctx, x: number, y: number, w: number, h: number, r: number, k: number) {
  const ox = x + w / 2, oy = y + h * 0.53, s = h * 0.36;
  c.fillStyle = '#6fa5ac';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * TAM;
    c.beginPath();
    c.ellipse(ox + Math.cos(a) * s * 0.6, oy + Math.sin(a) * s * 0.6, s * 0.44, s * 0.3, a, 0, TAM);
    c.fill();
  }
  kenarYolu(c, x, y, w, h, r, 4 * k);
  c.strokeStyle = '#f3bccb';
  c.lineWidth = 8 * k;
  c.stroke();
}
/**
 * Bahar Dalı: ince baklava örgüsü, düğümlerinde soluk tomurcuklar; kenar şeridinde altın dal ve badem çiçekleri.
 * `at`: atma yuvasındaki "AT" yazısının yeri; oraya kenar süsü gelmez.
 */
export function baharDaliMasa(c: Ctx, x: number, y: number, w: number, h: number, r: number, k: number, at: readonly number[] | null) {
  const cizgili = (i: number, renk: string, en: number) => {
    kenarYolu(c, x, y, w, h, r, i * k);
    c.strokeStyle = renk;
    c.lineWidth = en * k;
    c.stroke();
  };
  const filiz = (px: number, py: number, a: number, boy: number, en: number, renk: string) => {
    c.save();
    c.translate(px, py);
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(boy * 0.45 * k, -en * 2 * k, boy * k, 0);
    c.quadraticCurveTo(boy * 0.45 * k, en * 2 * k, 0, 0);
    c.closePath();
    c.fillStyle = renk;
    c.fill();
    c.restore();
  };

  // örgü: masanın ortasından iki yana, şaşırtmalı
  const A = 78 * k, B = 36 * k;
  const n = Math.ceil(w / A / 2), m = Math.ceil(h / B / 2);
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(226,246,232,0.11)';
  c.lineWidth = 1.5 * k;
  for (let j = -m; j <= m; j++)
    for (let i = -n - 1; i <= n; i++) {
      const px = x + w / 2 + (i + (j & 1 ? 0.5 : 0)) * A, py = y + h / 2 + j * B;
      c.beginPath();
      for (const s of [1, -1]) {
        c.moveTo(px + s * 9 * k, py + 4.2 * k);
        c.lineTo(px + s * (A / 2 - 9 * k), py + B - 4.2 * k);
      }
      c.stroke();
      for (const [a, boy] of [[0, 13], [-0.8, 10.5], [0.8, 10.5]]) filiz(px, py + 5 * k, a - Math.PI / 2, boy, 2.1, 'rgba(236,250,226,0.2)');
    }

  // kenar şeridi
  cizgili(9, '#173f37', 18);
  cizgili(18, '#e3bf6a', 2.2);
  cizgili(9.2, '#b8924a', 1.6);
  kenarNoktalari(x, y, w, h, r, 9.2 * k, 31 * k).forEach(([px, py, a], i) => {
    if (at && px > at[0] + 8 && px < at[0] + at[2] - 8 && py > at[1]) return;
    if (i % 6) return filiz(px, py, a + (i % 2 ? 0.62 : -0.62), 11.5, 2.3, '#e3bf6a');
    const q = 6.6 * k;
    c.beginPath();
    for (let s = 0; s < 5; s++) {
      const b = (s / 5) * TAM, bx = px + Math.cos(b) * q * 0.62, by = py + Math.sin(b) * q * 0.62;
      c.moveTo(bx + Math.cos(b) * q * 0.42, by + Math.sin(b) * q * 0.42);
      c.ellipse(bx, by, q * 0.42, q * 0.24, b, 0, TAM);
    }
    c.fillStyle = '#ffe3eb';
    c.fill();
    daire(c, px, py, q * 0.3, '#d2557c');
  });
}

// ───── ıstakalar: süs sağ uca bağlı, 198 yüksekliğe göre ölçeklenir (yerel x: tahtanın sağ kenarı 924)

type Yol = (x: number, y: number, w: number, h: number, r: number) => void;
interface Istaka {
  /** Zeminin soldan sağa renkleri. */
  zemin: [string, string, string];
  /** Rafın rengi ve üst parıltısı. */
  raf: [string, string];
  sus: (c: Ctx) => void;
  /** Alttaki şeridin dolgusu ve (varsa) üst çizgisi. */
  serit: (c: Ctx, w: number) => Dolgu;
  dudak?: string;
  /** Zeminde yumuşak ikinci ton (tepe hattı) var mı. */
  tepe?: boolean;
}

const isik = (c: Ctx, x: number, y: number, r: number, renk: string, a: number) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${renk},${a})`);
  g.addColorStop(0.5, `rgba(${renk},${a * 0.35})`);
  g.addColorStop(1, `rgba(${renk},0)`);
  daire(c, x, y, r, g);
};
const karSerit = (c: Ctx, w: number) => {
  const g = c.createLinearGradient(0, 0, w, 0);
  for (const [q, renk] of [[0, '#f3f9ff'], [0.42, '#dcecee'], [0.62, '#86bd86'], [1, '#4b9560']] as const) g.addColorStop(q, renk);
  return g;
};

/** İlk Cemre: sağ üstten düşen tek kor. */
function korSus(c: Ctx) {
  isik(c, 836, 62, 150, '255,190,120', 0.55);
  const kuyruk = (e: number, uc: number, renk: string) => {
    c.beginPath();
    c.moveTo(912 - uc, -4 + uc * 0.9);
    c.bezierCurveTo(896 - uc, 26, 876 + e, 50, 852 + e, 78 + e * 0.6);
    c.lineTo(818 - e, 44 - e * 0.6);
    c.bezierCurveTo(846, 26 - e, 876, 8, 912 - uc, -4 + uc * 0.9);
    c.closePath();
    c.fillStyle = renk;
    c.fill();
  };
  kuyruk(0, 0, 'rgba(226,104,46,0.55)');
  kuyruk(-7, 22, 'rgba(255,176,78,0.75)');
  daire(c, 836, 62, 25, '#e2682e');
  daire(c, 834, 64, 18.5, '#ffb04e');
  daire(c, 832, 66, 10, '#fff0b8');
}
/** Kardelen Vakti: üç büyük kardelen. */
function kardelenSus(c: Ctx) {
  isik(c, 838, 84, 130, '255,236,190', 0.4);
  for (const [x, b, egim, renk] of [[800, 96, -26, '#2f7a52'], [826, 128, -10, '#3a8f60'], [850, 116, 22, '#2f7a52'], [872, 92, 30, '#3a8f60'], [838, 78, 34, '#4fa873'], [812, 70, 14, '#4fa873']] as const) {
    const e = 11;
    c.beginPath();
    c.moveTo(x - e / 2, 192);
    c.quadraticCurveTo(x - e / 2 + egim * 0.2, 192 - b * 0.6, x + egim, 192 - b);
    c.quadraticCurveTo(x + e + egim * 0.35, 192 - b * 0.55, x + e / 2, 192);
    c.closePath();
    c.fillStyle = renk;
    c.fill();
  }
  c.lineCap = 'round';
  for (const [kok, tx, ty, bx, by, z] of [[822, 804, 46, 782, 54, 0.88], [858, 876, 50, 893, 58, 0.82], [840, 848, 24, 836, 32, 1.14]]) {
    c.beginPath();
    c.moveTo(kok, 192);
    c.bezierCurveTo(kok, 120, tx, ty + 30, tx, ty);
    c.quadraticCurveTo(tx, ty - 16 * z, bx, by - 8 * z);
    c.strokeStyle = '#56b07a';
    c.lineWidth = 3.4;
    c.stroke();
    for (const [o, en, renk] of [[-0.62, 10.5, '#d3e3f2'], [0.62, 10.5, '#d3e3f2'], [0, 12.5, '#ffffff']] as const) yaprak(c, bx, by - 2, Math.PI / 2 + o, 41 * z, en * z, renk, 'rgba(70,104,132,0.55)', 0.62);
    daire(c, bx, by + 27 * z, 2.6 * z, '#5fb47f');
    c.beginPath();
    c.ellipse(bx, by - 4 * z, 6.4 * z, 8 * z, 0, 0, TAM);
    c.fillStyle = '#6cc28a';
    c.fill();
  }
}
/** Badem Çiçeği: sağ üstten giren çiçekli dal. */
function dalSus(c: Ctx) {
  isik(c, 850, 46, 140, '255,226,214', 0.36);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [x0, y0, x1, y1, x2, y2, en] of [[930, 20, 850, 26, 752, 66, 8], [880, 26, 868, 74, 830, 116, 5.5], [824, 38, 800, 18, 770, 20, 4.5]])
    for (const [e, renk] of [[en, '#4a302c'], [en * 0.4, '#6d4a40']] as const) {
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(x1, y1, x2, y2);
      c.strokeStyle = renk;
      c.lineWidth = e;
      c.stroke();
    }
  for (const [x, y, a] of [[752, 66, 2.7], [770, 20, 3.3], [830, 116, 2.2]]) yaprak(c, x, y, a, 17, 6, '#f7a9c0', 'rgba(190,96,124,0.5)', 0.5);
  for (const [x, y, s, d] of [[884, 34, 27, 0.2], [818, 48, 24, 0.9], [852, 88, 22, 0.5], [784, 34, 17, 0.1]]) {
    for (let i = 0; i < 5; i++) {
      const a = d + (i / 5) * TAM;
      c.beginPath();
      c.ellipse(x + Math.cos(a) * s * 0.56, y + Math.sin(a) * s * 0.56, s * 0.54, s * 0.44, a, 0, TAM);
      c.fillStyle = '#ffdbe5';
      c.fill();
      c.strokeStyle = 'rgba(190,96,124,0.45)';
      c.lineWidth = 1.1;
      c.stroke();
    }
    daire(c, x, y, s * 0.46, '#ffeef3');
    for (let i = 0; i < 5; i++) {
      const a = d + 0.63 + (i / 5) * TAM;
      daire(c, x + Math.cos(a) * s * 0.34, y + Math.sin(a) * s * 0.34, s * 0.075, '#d2557c');
    }
    daire(c, x, y, s * 0.15, '#d2557c');
  }
}

const SERIN: Pick<Istaka, 'zemin' | 'raf' | 'serit' | 'tepe'> = { zemin: ['#3f6f93', '#437f8a', '#4b8a74'], raf: ['#17333c', 'rgba(255,255,255,0.32)'], serit: karSerit, tepe: true };
const ISTAKALAR: Readonly<Record<string, Istaka>> = {
  'rack-cemre': { zemin: ['#4d6288', '#6a6680', '#8a6a70'], raf: ['#2a2433', 'rgba(255,240,225,0.3)'], sus: korSus, serit: () => '#6b4632', dudak: '#9a6b4a' },
  'rack-cemre-ustun': { ...SERIN, sus: dalSus },
  'rack-cemre-kardelen': { ...SERIN, sus: kardelenSus },
};
export const CEMRE_ISTAKA_IDS = Object.keys(ISTAKALAR);

/** Bu ıstakanın çizimi burada mı. */
export const cemreIstaka = (id: string | undefined): boolean => Object.prototype.hasOwnProperty.call(ISTAKALAR, id ?? '');

/** Istaka tahtası (`yol` tahtanın yuvarlak köşeli sınırını açar; bkz. drawRackBoard). */
export function cemreIstakaCiz(c: Ctx, w: number, h: number, id: string, shelves: number[], yol: Yol, r: number) {
  const t = ISTAKALAR[id];
  const z = h / 198;
  const k = Math.min(1, z + 0.25);
  yol(0, 0, w, h, r);
  c.save();
  c.clip();
  c.fillStyle = gecis(c, 0, 0, w, 0, ...t.zemin);
  c.fillRect(0, 0, w, h);
  if (t.tepe) {
    c.beginPath();
    c.moveTo(0, h);
    c.lineTo(0, 150 * z);
    c.bezierCurveTo(w * 0.281, 108 * z, w * 0.563, 176 * z, w, 118 * z);
    c.lineTo(w, h);
    c.closePath();
    c.fillStyle = gecis(c, 0, 0, w, 0, '#4c7ea3', '#4d8b94', '#56977e');
    c.fill();
  }
  c.save();
  c.translate(w - 924 * z, 0);
  c.scale(z, z);
  t.sus(c);
  c.restore();
  const rh = Math.max(2, Math.round(9 * k));
  const pay = Math.max(3, 10 * k);
  for (const y of shelves) {
    c.fillStyle = t.raf[0];
    yol(pay, y, w - 2 * pay, rh, Math.min(4, rh / 2));
    c.fill();
    c.fillStyle = t.raf[1];
    c.fillRect(pay, y, w - 2 * pay, Math.max(0.8, 1.4 * k));
  }
  const sh = Math.max(2, 10 * z);
  c.fillStyle = t.serit(c, w);
  c.fillRect(0, h - sh, w, sh + 1);
  if (t.dudak) {
    c.fillStyle = t.dudak;
    c.fillRect(0, h - sh, w, Math.max(0.8, 2 * z));
  }
  c.restore();
  c.lineWidth = Math.max(1, 2 * k);
  c.strokeStyle = 'rgba(255,255,255,0.16)';
  yol(1, 1, w - 2, h - 2, r);
  c.stroke();
}
