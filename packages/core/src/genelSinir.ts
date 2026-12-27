/**
 * Genel istek sınırı: uçların kendi sayaçlarına ek, ağ başına üst sınır. Ayar (GENEL_SINIR, gizli değişken) yokken hiçbir
 * şey sayılmaz. Değerler depoya yazılmaz. Ağ adresi yalnız bellekte, pencere süresince durur; hiçbir kayda yazılmaz.
 *
 * Ayar JSON'dur; her tür [sayı, saniye]. Yazılmayan tür sınırsızdır. Tek bir değer bile bozuksa ayarın tamamı kapalıdır.
 *   istek: hesap API'si · hesap: yeni hesap açma · baglanti: oda, maç bulma ve çevrimiçi durum bağlantısı
 *   ileti: tek bağlantıdan gelen ileti
 *   izle: true → hiçbir istek geri çevrilmez, yalnız sınıra ulaşıldığı türüyle kayda düşer (değerleri seçmek için)
 */
export const SINIR_TURLERI = ['istek', 'hesap', 'baglanti', 'ileti'] as const;
export type SinirTuru = (typeof SINIR_TURLERI)[number];
export interface SinirDegeri {
  max: number;
  ms: number;
}
export type GenelSinir = Partial<Record<SinirTuru, SinirDegeri>> & { izle: boolean };

/** Ayar yoksa ya da bozuksa null. */
export function genelSinirOku(raw: string | undefined | null): GenelSinir | null {
  if (!raw) return null;
  let v: Record<string, unknown>;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const { izle = false, ...turler } = v;
  if (typeof izle !== 'boolean') return null;
  const out: GenelSinir = { izle };
  for (const [k, x] of Object.entries(turler)) {
    if (!(SINIR_TURLERI as readonly string[]).includes(k)) return null;
    if (!Array.isArray(x) || x.length !== 2 || !x.every((n) => Number.isInteger(n) && n > 0)) return null;
    out[k as SinirTuru] = { max: x[0], ms: x[1] * 1000 };
  }
  return Object.keys(turler).length ? out : null;
}

/** Adresin sayılan hâli: IPv6'da tek abonenin bütün adresleri aynı ön eki taşır. */
export function agAnahtari(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [bas, son] = ip.toLowerCase().split('::');
  const sol = bas ? bas.split(':') : [];
  const sag = son ? son.split(':') : [];
  const hepsi = son === undefined ? sol : [...sol, ...Array<string>(Math.max(0, 8 - sol.length - sag.length)).fill('0'), ...sag];
  return hepsi.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
}

/** 'gec': sınırın altında · 'ilk': bu pencerede sınırı ilk aşan · 'asti': sonrakiler. */
export type SayimSonucu = 'gec' | 'ilk' | 'asti';

/** Bellekte sabit pencereli sayaç. Pencere bitince tamamen boşalır; yer dolarsa yeni anahtar sayılmadan geçer. */
export class PencereSayaci {
  private n = new Map<string, number>();
  private son = 0;
  constructor(private yer = 20_000) {}

  say(key: string, d: SinirDegeri, now = Date.now()): SayimSonucu {
    if (now >= this.son) {
      this.n.clear();
      this.son = now + d.ms;
    }
    const k = this.n.get(key) ?? 0;
    if (!k && this.n.size >= this.yer) return 'gec';
    this.n.set(key, k + 1);
    return k < d.max ? 'gec' : k === d.max ? 'ilk' : 'asti';
  }
}
