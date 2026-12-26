import type { LobbyInfo } from '@kut/core';

/** Yanıtı bu kadar sürede gelmeyen basış unutulur, sunucunun bildirdiği geçerli olur (ms). */
export const HAZIR_BEKLE_MS = 8000;

/**
 * "Hazırım" düğmesinin yanıtı henüz gelmemiş basışları. Düğme hemen döner; sonraki basış sunucunun son bildirdiğine
 * değil son gönderilene göre çevirir: yavaş bağlantıda hızlı "vazgeç", ikinci bir "hazır" olarak gitmez.
 */
export class HazirBasis {
  /** Gönderilip yanıtı beklenen değerler, sırasıyla. */
  private giden: boolean[] = [];
  private son = 0;

  get bekliyor(): boolean {
    if (this.giden.length && Date.now() - this.son > HAZIR_BEKLE_MS) this.sil();
    return this.giden.length > 0;
  }

  /** Yanıtsız basışın süresi doldu (bir kez true): ekran yeniden çizilmeli. */
  doldu(): boolean {
    return this.giden.length > 0 && !this.bekliyor;
  }

  /** Düğmenin göstereceği değer. */
  deger(sunucu: boolean): boolean {
    return this.bekliyor ? this.giden[this.giden.length - 1] : sunucu;
  }

  /** Basıldı: sunucuya gidecek değer. */
  cevir(sunucu: boolean): boolean {
    const v = !this.deger(sunucu);
    this.giden.push(v);
    this.son = Date.now();
    return v;
  }

  /** Sunucu durumumu bildirdi. Başkasının basışı da ileti yollar: yalnız sıradaki değer gelince o basış yanıtlanmış sayılır. */
  bildirildi(sunucu: boolean) {
    if (this.giden[0] === sunucu) this.giden.shift();
  }

  sil() {
    this.giden = [];
  }
}

/** Bekleme odası, yanıtı beklenen basışımla: hazırım son gönderdiğim, sayım yanıt gelene dek yok. */
export function hazirOda(l: LobbyInfo, h: HazirBasis): LobbyInfo {
  if (!h.bekliyor) return l;
  const seats = l.seats.map((s, i) => (i === l.yourSeat ? { ...s, ready: h.deger(!!s.ready) } : s));
  return { ...l, seats, startsIn: undefined };
}
