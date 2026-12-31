/**
 * Öğreticide yapılacak hareketi gösteren el: nerede durur, ne zaman görünür, hangi hızla gider. Yalnız hesap;
 * neyin gösterileceğini tutorial.ts seçer, çizimi ui/ogreticiCiz.ts yapar. El yalnız yer değiştirir, büyüyüp küçülmez.
 */
export interface Nokta {
  x: number;
  y: number;
}
export interface Kutu extends Nokta {
  w: number;
  h: number;
}

interface Ortak {
  /** Gösterilen hareketin adı: değişince el baştan başlar. */
  ad: string;
  /** Kesik çizgili hedef yerleri (ortası ve boyu); el gizliyken de durur. */
  yuva?: Kutu[];
  /** Hedefin boyu (hazırlık şeridindeki küçük taşların yanında 1'den küçük). */
  olcek?: number;
  /** Hedefte soluk duran taşlar. */
  hayalet?: (Nokta & { k: string })[];
  /** Sıra numaraları. */
  no?: (Nokta & { n: number })[];
  /** Elin çizim katı (açık pencerenin üstündeki düğmeler için). */
  kat?: number;
  /** Hareket seçilince elin çıkmasına kadar geçen süre. */
  bekle?: number;
}
export interface Dokun extends Ortak {
  tur: 'dokun';
  yer: Nokta[];
  /** Her yere kaç kez dokunulur. */
  kez: 1 | 2;
}
export interface Surukle extends Ortak {
  tur: 'surukle';
  /** Taşınan taşların dokuları, soldan sağa; el ilkinin üstündedir. */
  tas: string[];
  den: Nokta;
  ye: Nokta;
  /** Yolun kabarıklığı: artı yukarı, eksi aşağı. */
  kavis: number;
  /** Taşların ıstakadaki yerleri: yol onların üstüne çizilmez. */
  kaynak?: Nokta[];
  /** Yolun ulaşınca biteceği alan (hedefin içinde olduğu per); yoksa hedef yuvalar. */
  varis?: Kutu;
  /** Taşlar birlikte kalksın diye önce basılı tutulur. */
  basili?: boolean;
  /** Taş bırakılınca karşılığında gelen taş (okeyi alma). */
  don?: { k: string; den: Nokta; ye: Nokta; kavis: number };
}
export type ElPlan = Dokun | Surukle;

/** Taşların el altındaki aralığı. */
export const TAS_ARA = 54;
export const EL_SURE = {
  /** Yeni harekette elin çıkışı. */
  ilk: 700,
  /** Ekrana dokunulunca kaybolan elin geri gelmesi için gereken hareketsizlik. */
  geri: 3000,
  gir: 220,
  bas: 260,
  basili: 750,
  /** Yolun hızı (birim/ms) ve en kısa, en uzun süresi. */
  hiz: 0.5,
  enAz: 900,
  enCok: 1600,
  birak: 550,
  cik: 260,
  ara: 500,
  /** Bir taştan ötekine geçiş, bir basış, basıştan sonraki durak. */
  gec: 420,
  vur: 170,
  dur: 480,
  son: 700,
} as const;

/** Yolun t'deki noktası (0 başlangıç, 1 hedef). */
export const yolda = (a: Nokta, b: Nokta, kavis: number, t: number): Nokta => {
  const mx = (a.x + b.x) / 2;
  const my = kavis >= 0 ? Math.min(a.y, b.y) - kavis : Math.max(a.y, b.y) - kavis;
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * mx + t * t * b.x, y: u * u * a.y + 2 * u * t * my + t * t * b.y };
};
const icinde = (p: Nokta, k: Kutu) => Math.abs(p.x - k.x) <= k.w / 2 && Math.abs(p.y - k.y) <= k.h / 2;

/** Yolun noktaları ve okun ucu: kaynak taşların üstü boş kalır, hedefin kenarında biter. */
export function yolNoktalari(a: Nokta, b: Nokta, kavis: number, kaynak: readonly Kutu[], varis: readonly Kutu[]): { nok: Nokta[]; uc: Nokta; aci: number } | null {
  const N = 240;
  const p = Array.from({ length: N + 1 }, (_, i) => yolda(a, b, kavis, i / N));
  let son = p.findIndex((q) => varis.some((k) => icinde(q, k)));
  if (son < 0) son = N;
  const uc = p[son];
  const nok: Nokta[] = [];
  let o: Nokta | null = null;
  for (const q of p.slice(0, son)) {
    if (kaynak.some((k) => icinde(q, k)) || Math.hypot(q.x - uc.x, q.y - uc.y) < 24 || (o && Math.hypot(q.x - o.x, q.y - o.y) < 19)) continue;
    nok.push(q);
    o = q;
  }
  const g = p[Math.max(0, son - 6)];
  return son < 6 ? null : { nok, uc, aci: Math.atan2(uc.y - g.y, uc.x - g.x) };
}
const yumusak = (t: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, t))) / 2;
const yolSuresi = (a: Nokta, b: Nokta) => Math.min(EL_SURE.enCok, Math.max(EL_SURE.enAz, Math.hypot(b.x - a.x, b.y - a.y) / EL_SURE.hiz));

export interface ElKare extends Nokta {
  /** Elin ve elindeki taşın görünürlüğü. */
  a: number;
  basik: boolean;
  /** Dokunma halkası: basıldığı ya da basılı tutulduğu an. */
  halka: boolean;
  /** Karşılığında gelen taş (yalnız okeyi almada). */
  don?: Nokta & { a: number };
}

/** Hareketin `ms` anındaki karesi; sonuna gelince baştan başlar. `duruk`: hareketi azalt (tek duran kare). */
export function elKare(p: ElPlan, ms: number, duruk = false): ElKare {
  const E = EL_SURE;
  if (p.tur === 'dokun') {
    if (duruk) return { ...p.yer[0], a: 1, basik: true, halka: true };
    const tik = p.kez * E.vur * 2;
    const bir = E.gec + tik + E.dur;
    const t = ms % (bir * p.yer.length + E.son);
    const i = Math.min(p.yer.length - 1, Math.floor(t / bir));
    const q = t - i * bir;
    const g = yumusak(q / E.gec);
    const o = p.yer[i ? i - 1 : p.yer.length - 1];
    const s = p.yer[i];
    const v = q - E.gec;
    const basik = v >= 0 && v < tik && Math.floor(v / E.vur) % 2 === 0;
    return { x: o.x + (s.x - o.x) * g, y: o.y + (s.y - o.y) * g, a: 1, basik, halka: basik };
  }
  if (duruk) return { ...yolda(p.den, p.ye, p.kavis, 0.55), a: 1, basik: true, halka: false };
  const bas = E.gir + (p.basili ? E.basili : E.bas);
  const yol = bas + yolSuresi(p.den, p.ye);
  const don = p.don ? yolSuresi(p.don.den, p.don.ye) + E.birak : 0;
  const cik = yol + E.birak;
  const t = ms % (cik + Math.max(don, E.cik) + E.ara);
  const a = t < E.gir ? t / E.gir : t > cik ? Math.max(0, 1 - (t - cik) / E.cik) : 1;
  const kare: ElKare = { ...yolda(p.den, p.ye, p.kavis, yumusak((t - bas) / (yol - bas))), a, basik: t >= E.gir && t < yol, halka: !!p.basili && t >= E.gir && t < bas };
  if (p.don && t > cik) {
    const q = t - cik;
    const n = yolda(p.don.den, p.don.ye, p.don.kavis, yumusak(q / (don - E.birak)));
    kare.don = { ...n, a: q > don ? Math.max(0, 1 - (q - don) / E.cik) : Math.min(1, q / E.gir) };
  }
  return kare;
}

/**
 * El şu an görünür mü: hareket seçildikten kısa süre sonra çıkar, oyuncu dokununca kaybolur, bir süre bir şey
 * yapılmazsa geri gelir. Parmak ekrandayken (taş sürüklenirken) hiç görünmez.
 */
export const elGorunur = (o: { basladi: number; simdi: number; bos: number; tutuyor: boolean; bekle?: number }): boolean => {
  if (o.tutuyor || o.simdi - o.basladi < (o.bekle ?? EL_SURE.ilk)) return false;
  return o.simdi - o.bos <= o.basladi || o.bos >= EL_SURE.geri;
};

/** `w` genişliğinde bir perin alandaki dolu yerlere değmeden durabileceği, ortaya en yakın yerin ortası (yoksa null). */
export function bosAralik(x0: number, x1: number, dolu: readonly (readonly [number, number])[], w: number): number | null {
  const orta = (x0 + x1) / 2;
  let en: number | null = null;
  let sol = x0;
  for (const [a, b] of [...dolu].sort((p, q) => p[0] - q[0]).concat([[x1, x1]])) {
    const son = Math.min(a, x1);
    if (son - sol >= w) {
      const x = Math.min(son - w / 2, Math.max(sol + w / 2, orta));
      if (en === null || Math.abs(x - orta) <= Math.abs(en - orta) + 1) en = x; // eşitse sağdaki: yeni per son perin sağına konur
    }
    sol = Math.max(sol, b);
  }
  return en;
}
