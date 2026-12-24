/**
 * Gizlilik bilgilendirmesinin görüldüğü kaydı (bilgilendirme; onay değildir) ve hesabın ilk kez açılmasını o ekrandan
 * sonraya bırakan kapı. Ekran ve metin sürümü: gizlilik.ts. Kapı kurulmadıkça hesap bugünkü gibi açılışta açılır.
 */
const KEY = 'kut-gizlilik';
const AN_KEY = 'kut-gizlilik-an';

interface Gorulen {
  v: number;
  /** Görülme anı (cihaz saati); bilinmiyorsa 0. */
  at: number;
}

const oku = (k: string): number => {
  try {
    return Number(localStorage.getItem(k)) || 0;
  } catch {
    return 0;
  }
};
/** Depolama yazılamazsa oturum boyu buradan. */
let son: Gorulen = { v: oku(KEY), at: oku(AN_KEY) };

function yaz() {
  try {
    localStorage.setItem(KEY, String(son.v));
    if (son.at) localStorage.setItem(AN_KEY, String(son.at));
    else localStorage.removeItem(AN_KEY);
  } catch {
    /* depolama yok */
  }
}

/** Bu cihazda ya da hesabın başka bir cihazında görülen en yeni metin sürümü (hiç: 0). */
export const gorulenGizlilik = (): number => son.v;

let kapi: (() => boolean) | null = null;
let bekleyen: { soz: Promise<void>; ac: () => void } | null = null;
let gonder: () => void = () => {};

/** Oyun açılırken, `initAccount`'tan ÖNCE bir kez. `beklenir`: ilk açılış ekranı bu oyuncuya çizilecek mi. */
export function hesapKapisi(beklenir: () => boolean) {
  kapi = beklenir;
}

/** Hesap açılabilir olunca çözülür; beklenecek bir şey yoksa null. */
export function kapidaBekle(): Promise<void> | null {
  if (!kapi?.()) {
    kapiyiAc();
    return null;
  }
  if (!bekleyen) {
    let ac = () => {};
    bekleyen = { soz: new Promise<void>((r) => (ac = r)), ac };
  }
  return bekleyen.soz;
}

export function kapiyiAc() {
  const b = bekleyen;
  bekleyen = null;
  b?.ac();
}

/** Oyuncu düğmeye bastı: cihaza yazılır, bekleyen hesap açılır, hesaba bildirilir. */
export function gizlilikGorulduYaz(v: number) {
  if (v > son.v) {
    son = { v, at: Date.now() };
    yaz();
  }
  kapiyiAc();
  gonder();
}

// ---------------------------------------------------------------- account.ts

export function bindGizlilikGonder(fn: () => void) {
  gonder = fn;
}

/** Profil yanıtındaki `gizlilik`: hesap daha yenisini görmüşse cihaz onu alır. Hesaba bildirilecek varsa istek gövdesi. */
export function gizlilikYaniti(raw: unknown, now = Date.now()): { v: number; once?: number } | null {
  const v = (raw as { v?: unknown } | null | undefined)?.v;
  if (typeof v !== 'number') return null; // özellik kapalı ya da eski sunucu
  if (v > son.v) {
    son = { v, at: 0 };
    yaz();
  }
  if (v >= son.v) return null;
  return { v: son.v, ...(son.at ? { once: Math.max(0, now - son.at) } : {}) };
}

/** Başka hesaba girildi: cihazdaki profil sıfırlanırken görüldü bilgisi kalır. */
export const gizlilikKalsin = () => void (son.v && yaz());

/** Hesap silindi ya da çıkıldı: cihaz yeni oyuncu gibi. */
export function gizlilikUnut() {
  son = { v: 0, at: 0 };
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(AN_KEY);
  } catch {
    /* depolama yok */
  }
}
