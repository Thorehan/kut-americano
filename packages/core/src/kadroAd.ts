import { type EslesmeEk, type KadroUyesi } from './kadroAyar';
import { nameCandidates, nameKey } from './nametext';

/**
 * Eşleşme kadrosunun görünen adları. Ad dizini oyuncularındır: bir hesap kadrodaki adı alırsa ad onun olur, üye bundan
 * sonra kendi adından türetilen başka bir boş adla görünür. Yeni ad saklanır (üye hep aynı adla görünür) ve yalnız yeni
 * kurulan masalarda kullanılır: kurulmuş masa ile açık "maç bulundu" sorusu adın kopyasını taşır.
 */

/** Ayardaki ad → görünen adı (null: boş ad aranıyor, üye oturmaz) ve dizine son bakış. */
export type KadroAdKaydi = Record<string, { ad: string | null; bak: number }>;

/** Haber ulaşmamış olabilir: dizine en geç bu kadar sonra yeniden bakılır. */
const BAK_MS = 24 * 60 * 60_000;
/** Bir aramada en çok bu kadar üyeye bakılır (Worker'da çağrı başına alt istek sınırı). */
const BAK_EN_COK = 12;
const TUR = 3;

/** Alınmış ada benzeyen adaylar: oyunun, adı alınmış oyuncuya önerdikleri gibi. */
function adaylar(ad: string, rand: () => number): string[] {
  const kok = ad.replace(/[\s_]*\d+$/, '');
  const list = nameCandidates([...kok].length >= 3 ? kok : ad, rand);
  return list.map((x) => ({ x, z: rand() })).sort((a, b) => a.z - b.z).map((y) => y.x);
}

export class KadroAdlari {
  kayit: KadroAdKaydi = {};
  onKayit: ((k: KadroAdKaydi) => void) | null = null;
  private isler = new Map<string, Promise<void>>();

  /** `bos`: ad dizininde bu anahtar boş mu. */
  constructor(
    private ek: () => EslesmeEk | null,
    private bos: (key: string) => Promise<boolean>,
    private now: () => number = () => Date.now(),
    private rand: () => number = Math.random,
  ) {}

  /** Üyenin şimdiki adı; boş ad aranıyorsa null. */
  ad(u: KadroUyesi): string | null {
    const k = this.kayit[u.ad];
    return k ? k.ad : u.ad;
  }

  /** Adın dizinde boş olduğuna yakında bakıldı mı. */
  denetli(u: KadroUyesi): boolean {
    const k = this.kayit[u.ad];
    return !!k && k.ad !== null && this.now() - k.bak < BAK_MS;
  }

  /** Bu adla görünen üye, görünen adıyla. */
  bul(key: string): KadroUyesi | null {
    for (const u of this.ek()?.kadro ?? []) {
      const ad = this.ad(u);
      if (ad !== null && nameKey(ad) === key) return ad === u.ad ? u : { ...u, ad, asil: u.ad };
    }
    return null;
  }

  /** Bir hesap adı aldı: o adla görünen üye hemen başka ada geçer. */
  async alindi(key: string): Promise<void> {
    const u = this.ek()?.kadro.find((x) => nameKey(this.ad(x) ?? '') === key);
    if (!u) return;
    this.kayit[u.ad] = { ad: null, bak: 0 };
    this.onKayit?.(this.kayit);
    await this.isler.get(u.ad); // süren bakış eski ada bakıyordu
    await this.bak(u);
  }

  /** Arama başladı: dizine bakılmamış ya da çoktan bakılmış adlar denetlenir. */
  async denetle(): Promise<void> {
    const eksik = (this.ek()?.kadro ?? []).filter((u) => !this.denetli(u) && !this.isler.has(u.ad));
    await Promise.all(eksik.slice(0, BAK_EN_COK).map((u) => this.bak(u)));
  }

  private bak(u: KadroUyesi): Promise<void> {
    const is = this.isler.get(u.ad) ?? this.yenile(u).catch(() => {}).finally(() => this.isler.delete(u.ad)); // ulaşılamadı: sonraki aramada yine bakılır
    this.isler.set(u.ad, is);
    return is;
  }

  private async yenile(u: KadroUyesi): Promise<void> {
    const ad = this.ad(u);
    if (ad !== null) {
      const bos = await this.bos(nameKey(ad));
      if (this.ad(u) !== ad) return; // bu arada alındı: alindi() sürdürür
      if (bos) return this.yaz(u, ad);
      this.kayit[u.ad] = { ad: null, bak: 0 };
    }
    for (let i = 0; i < TUR; i++)
      for (const x of adaylar(u.ad, this.rand)) if (!this.kullanilan(nameKey(x)) && (await this.bos(nameKey(x))) && !this.kullanilan(nameKey(x))) return this.yaz(u, x);
    this.onKayit?.(this.kayit);
  }

  /** Kadrodaki bir adın aslı ya da şimdiki hâli mi. */
  private kullanilan(key: string): boolean {
    return !!this.ek()?.kadro.some((u) => nameKey(u.ad) === key || nameKey(this.ad(u) ?? '') === key);
  }

  private yaz(u: KadroUyesi, ad: string) {
    this.kayit[u.ad] = { ad, bak: this.now() };
    this.onKayit?.(this.kayit);
  }
}
