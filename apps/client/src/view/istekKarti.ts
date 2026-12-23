import { REQUEST_QUIET_MS, type SocialView } from '@kut/core';

export type Istek = SocialView['incoming'][number];

/** Kart bu kadar durur; sonra kendiliğinden kapanır, istek Arkadaşlar > İstekler'de kalır. */
export const ISTEK_MS = 10_000;

/**
 * Gelen isteklerden hangisinin kartı çıkacak: her istek en çok bir kez. Birden çoğu birlikte geldiyse (ör. oyun
 * kapalıyken) yalnız en yenisi; maç sürerken gelenin kartı sonradan da çıkmaz. Hepsi zaten İstekler'de durur.
 *
 * İstek kişiye göre tanınır: anlık iletideki `at` ile listedeki birkaç ms ayrı olabilir. Aynı kişi geri çekip
 * yeniden gönderirse kart ancak REQUEST_QUIET_MS sonra yeniden çıkar (sunucunun sessiz süresiyle aynı).
 */
export class IstekSirasi {
  aktif: Istek | null = null;
  /** Kartın kalan süresi; yalnız kart görünürken azalır. */
  kalan = 0;
  private sira: Istek[] = [];

  /** gorulen: kişi → görülen isteğin anı. */
  constructor(private gorulen: Map<string, number> = new Map()) {}

  /** Liste yenilendi. Görülenler değiştiyse saklanacak çiftleri verir, yoksa null. */
  guncelle(gelen: readonly Istek[], macta: boolean, simdi = Date.now()): [string, number][] | null {
    const yeni = gelen.filter((r) => r.at - (this.gorulen.get(r.ref) ?? -Infinity) >= REQUEST_QUIET_MS);
    const listede = new Set(gelen.map((r) => r.ref));
    const eski = [...this.gorulen].filter(([ref, at]) => !listede.has(ref) && simdi - at >= REQUEST_QUIET_MS);
    for (const [ref] of eski) this.gorulen.delete(ref);
    for (const r of yeni) this.gorulen.set(r.ref, r.at);
    const sakla = yeni.length || eski.length ? [...this.gorulen] : null;
    if (macta) {
      this.temizle();
      return sakla;
    }
    if (yeni.length) this.sira.push(yeni.reduce((a, b) => (b.at > a.at ? b : a)));
    this.sira = this.sira.filter((r) => listede.has(r.ref));
    if (this.aktif && !listede.has(this.aktif.ref)) this.aktif = null; // kabul edildi, reddedildi ya da geri çekildi
    if (!this.aktif) this.sonraki();
    return sakla;
  }

  /** Kart `ms` daha göründü; süresi dolduysa kapanır. */
  ilerle(ms: number): void {
    if (!this.aktif) return;
    this.kalan -= ms;
    if (this.kalan <= 0) this.kapat();
  }

  /** ×, Kabul ya da süre: sıradaki varsa o gelir. */
  kapat(): void {
    this.aktif = null;
    this.sonraki();
  }

  /** Maç başladı ya da hesaptan çıkıldı: bekleyen kart kalmaz. */
  temizle(): void {
    this.aktif = null;
    this.sira = [];
  }

  private sonraki() {
    const r = this.sira.shift();
    if (!r) return;
    this.aktif = r;
    this.kalan = ISTEK_MS;
  }
}
