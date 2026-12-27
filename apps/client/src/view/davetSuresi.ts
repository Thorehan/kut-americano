/** Davet şeridinin toplam görünme süresi. */
export const DAVET_SURE_MS = 10_000;
/** Ekran bu kadar boş kalmadan şerit çıkmaz: açılış pencereleri birbirinin ardından (0,9 sn arayla) gelir. */
export const DAVET_BOS_MS = 1200;

/** Süre yalnız şerit görünürken işler: pencere açıkken gizlenir, kapanınca kaldığı yerden sürer. */
export class DavetSuresi {
  private bos = 0;
  private kalan = DAVET_SURE_MS;

  adim(ms: number, pencere: boolean): 'gizli' | 'gorunur' | 'bitti' {
    if (pencere) {
      this.bos = 0;
      return 'gizli';
    }
    if (this.bos < DAVET_BOS_MS) {
      this.bos += ms;
      return 'gizli';
    }
    this.kalan -= ms;
    return this.kalan > 0 ? 'gorunur' : 'bitti';
  }
}
