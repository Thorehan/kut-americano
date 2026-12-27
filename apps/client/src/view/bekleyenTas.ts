/**
 * Çevrim içinde bırakılan taş (atma, pere işleme, eli bitiren son taş) sunucunun yanıtı gelene dek bırakıldığı
 * yerde bekler; ıstakaya dönüp yeniden uçmaz. Hamle kesinleşmez: taş hâlâ eldedir, yalnız çizildiği yer değişir.
 * Istakaya dönüş (bugünkü gibi): hamle reddedildi, bağlantı koptu, oyun durdu, sıra taş eldeyken geçti (süre doldu,
 * işlek cezası) ya da yanıt çok gecikti.
 */

/** Yanıt bu kadar gecikirse taş ıstakaya döner (ağ sessizce gitmiş olabilir). */
export const BEKLE_MS = 3000;

export interface Yer {
  x: number;
  y: number;
}

export class BekleyenTas {
  private yerler = new Map<number, Yer>();
  private son = 0;

  /** Hamlesi yollanan taşlar bırakıldıkları yerde beklemeye başlar. */
  beklet(ids: readonly number[], birakis: ReadonlyMap<number, Yer>, now: number) {
    for (const id of ids) {
      const y = birakis.get(id);
      if (y) this.yerler.set(id, y);
    }
    this.son = now + BEKLE_MS;
  }

  yer(id: number): Yer | undefined {
    return this.yerler.get(id);
  }

  /** Bekleyen taş var mı (ids verilirse: aralarında)? */
  var(ids?: Iterable<number>): boolean {
    if (!ids) return this.yerler.size > 0;
    for (const id of ids) if (this.yerler.has(id)) return true;
    return false;
  }

  /** Her çizimden önce: sıra bende değilse ya da yanıt geciktiyse hepsi, elden çıkan taş tek başına bırakılır. */
  guncelle(siraBende: boolean, el: ReadonlySet<number>, now: number) {
    if (!siraBende || now >= this.son) return this.birak();
    for (const id of [...this.yerler.keys()]) if (!el.has(id)) this.yerler.delete(id);
  }

  birak() {
    this.yerler.clear();
  }
}
