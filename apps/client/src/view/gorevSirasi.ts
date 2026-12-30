/**
 * El sonunda "Görev tamamlandı" kartlarının sırası (Phaser'a bağlı değildir; testleri: test/gorevKarti.test.ts).
 * Aynı anda tek kart görünür, tamamlanma sırasıyla. Kart yalnız sonuç penceresiyle birlikte durur: pencere kapanınca
 * kalkar; okunacak kadar görünmediyse sıranın başına döner (sonraki el sonunda ya da dönülen ekranda çıkar).
 */

/** Kart bundan kısa göründüyse gösterilmiş sayılmaz. */
export const GOREV_EN_AZ_MS = 1100;
/** Arkasında bekleyen varken kartın süresi. */
export const GOREV_SIRA_MS = 1600;
/** Tek ya da son kartın süresi. */
export const GOREV_SON_MS = 4000;

export class GorevSirasi<T> {
  constructor(
    private enAz = GOREV_EN_AZ_MS,
    private siraMs = GOREV_SIRA_MS,
    private sonMs = GOREV_SON_MS,
  ) {}

  private sira: T[] = [];
  private acik: { gorev: T; an: number } | null = null;

  ekle(gorevler: readonly T[]) {
    for (const g of gorevler) if (g !== this.acik?.gorev && !this.sira.includes(g)) this.sira.push(g);
  }

  /** Şu an görünecek kart (yoksa null). `pencere`: el ya da oyun sonu penceresi açık mı. */
  bak(an: number, pencere: boolean): T | null {
    const a = this.acik;
    if (a && !pencere) {
      this.sira = this.kalan(an);
      this.acik = null;
    } else if (a && an - a.an >= (this.sira.length ? this.siraMs : this.sonMs)) this.acik = null;
    if (!this.acik && pencere && this.sira.length) this.acik = { gorev: this.sira.shift()!, an };
    return this.acik?.gorev ?? null;
  }

  /** Oyuncunun henüz okuyamadıkları, tamamlanma sırasıyla. */
  kalan(an: number): T[] {
    const a = this.acik;
    return a && an - a.an < this.enAz ? [a.gorev, ...this.sira] : [...this.sira];
  }
}

/** Görev kartlarından sonra aynı yerde çıkan bilgi: uzun cümledir, daha uzun durur (test: test/sinirNotu.test.ts). */
export const BILGI_EN_AZ_MS = 2500;
export const BILGI_MS = 6500;
export const bilgiSirasi = () => new GorevSirasi<string>(BILGI_EN_AZ_MS, BILGI_MS, BILGI_MS);
