import type { SocialView } from '@kut/core';

export type Istek = SocialView['incoming'][number];

/** Kart bu kadar durur; sonra kendiliğinden kapanır, istek Arkadaşlar > İstekler'de kalır. */
export const ISTEK_MS = 10_000;

/** Aynı kişi isteğini geri çekip yeniden gönderirse anahtar değişir: kart yeniden çıkar. */
export const istekAnahtari = (r: Istek): string => `${r.ref}|${r.at}`;

/**
 * Gelen isteklerden hangisinin kartı çıkacak: her istek en çok bir kez. Birden çoğu birlikte geldiyse (ör. oyun
 * kapalıyken) yalnız en yenisi; maç sürerken gelenin kartı sonradan da çıkmaz. Hepsi zaten İstekler'de durur.
 */
export class IstekSirasi {
  aktif: Istek | null = null;
  /** Kartın kalan süresi; yalnız kart görünürken azalır. */
  kalan = 0;
  private sira: Istek[] = [];

  constructor(private gorulen: Set<string> = new Set()) {}

  /** Liste yenilendi. Görülenler değiştiyse saklanacak anahtarları verir, yoksa null. */
  guncelle(gelen: readonly Istek[], macta: boolean): string[] | null {
    const simdi = new Set(gelen.map(istekAnahtari));
    const yeni = gelen.filter((r) => !this.gorulen.has(istekAnahtari(r)));
    const degisti = yeni.length > 0 || [...this.gorulen].some((k) => !simdi.has(k));
    this.gorulen = simdi;
    if (macta) {
      this.temizle();
      return degisti ? [...simdi] : null;
    }
    if (yeni.length) this.sira.push(yeni.reduce((a, b) => (b.at > a.at ? b : a)));
    this.sira = this.sira.filter((r) => simdi.has(istekAnahtari(r)));
    if (this.aktif && !simdi.has(istekAnahtari(this.aktif))) this.aktif = null; // kabul edildi, reddedildi ya da geri çekildi
    if (!this.aktif) this.sonraki();
    return degisti ? [...simdi] : null;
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
