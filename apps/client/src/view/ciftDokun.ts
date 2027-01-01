/**
 * Istakadaki taşa çift dokunma (yan çevirir). İlk dokunuşta taş seçilip yükselir ya da seçimi kalkıp iner; aynı yere
 * gelen ikinci dokunuş bu yüzden taşın dışında, boşlukta ya da komşu taşta kalabilir. İlk dokunuş anında taşın
 * kapladığı yer burada tutulur: süre içinde oraya gelen dokunuş da o taşındır. Sürükleme, basılı tutma ve tek
 * dokunuş bundan etkilenmez; yalnız karar burada, masa ne yapılacağını çağırdığı yerde bilir.
 */
export interface Kutu {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** İki dokunuşun kalkışları arası en çok (ms). */
export const CIFT_MS = 320;
/** Komşu taşa ya da tutamağa denk gelen ikinci dokunuş ancak ilkine bu kadar yakınsa (birim) çift sayılır: yan yana iki taşı hızlı seçmek bozulmasın. */
export const CIFT_YAKIN = 20;
/** Parmak bundan çok kayarsa dokunuş değildir (sürükleme eşiğiyle aynı). */
const KAYMA = 8;
/** Masa dokunuşunda izin verilen kayma (TableScene'deki masa dokunuşuyla aynı). */
const MASA_KAYMA = 14;

/** Basılan yerde ne var: ıstaka taşının kimliği, boşluk, ıstakanın tutamağı (inen taşın üstünden çıkar) ya da başka bir öğe (düğme, pencere). */
export type Ustte = number | 'bos' | 'tutamak' | 'baska';

export class CiftDokun {
  private ilk: { id: number; at: number; kutu: Kutu; x: number; y: number } | null = null;
  private basis: { p: number; x: number; y: number; cift: number | null; bos: boolean } | null = null;

  /** Basıldı. `true`: boşluğa gelen bu basış çiftin ikincisi olabilir, masa dokunuşu sayılmak için bırakılmayı bekler. */
  basti(p: number, x: number, y: number, now: number, ustte: Ustte): boolean {
    const i = this.ilk;
    const k = i?.kutu;
    const icinde = !!i && !!k && now - i.at < CIFT_MS && x >= k.x && x <= k.x + k.width && y >= k.y && y <= k.y + k.height;
    const uygun = icinde && (ustte === 'bos' || ustte === i.id || (ustte !== 'baska' && Math.hypot(x - i.x, y - i.y) <= CIFT_YAKIN));
    this.basis = { p, x, y, cift: uygun ? i.id : null, bos: ustte === 'bos' };
    return uygun && ustte === 'bos';
  }

  /** Şu anki basış (kaymadan kalkarsa) çiftin ikincisi mi: altındaki öğe dokunuş saymasın. */
  ikincisi(p: number, now: number): boolean {
    const b = this.basis;
    return !!b && b.p === p && b.cift !== null && this.ilk?.id === b.cift && now - this.ilk.at < CIFT_MS;
  }

  /** Sürükleme, basılı tutma ya da ikinci parmak: bu basış artık dokunuş değil. */
  vazgec() {
    this.basis = null;
  }

  /** El ya da masa değişti: yarım kalan çift unutulur. */
  temizle() {
    this.ilk = this.basis = null;
  }

  /** `id` taşına dokunuldu: dokunuş aslında hangi taşın (çiftin ikincisi komşuya denk gelmiş olabilir). */
  kime(id: number, now: number): number {
    const c = this.basis?.cift;
    return c != null && this.ilk?.id === c && now - this.ilk.at < CIFT_MS ? c : id;
  }

  /** Dokunuş işlendi (`kutu`: taşın dokunuş anındaki yeri, yükselmeden önce). Çiftin ikincisiyse `true`. */
  dokundu(id: number, now: number, kutu: Kutu): boolean {
    const cift = this.ilk?.id === id && now - this.ilk.at < CIFT_MS;
    const b = this.basis;
    this.ilk = cift ? null : { id, at: now, kutu, x: b?.x ?? kutu.x + kutu.width / 2, y: b?.y ?? kutu.y + kutu.height / 2 };
    this.basis = null;
    return cift;
  }

  /**
   * Parmak kalktı ve dokunuşu hiçbir taş almadı. Çiftin ikincisiyse taşın kimliği; değilse boşluğa basılmış ve
   * bekletilmişse basılan yer (masa dokunuşu orada işlenir); ikisi de değilse null.
   */
  birakti(p: number, x: number, y: number, now: number): number | { x: number; y: number } | null {
    const b = this.basis;
    if (!b || b.p !== p) return null;
    this.basis = null;
    if (b.cift === null) return null;
    const kaydi = Math.hypot(x - b.x, y - b.y);
    if (kaydi <= KAYMA && this.ilk?.id === b.cift && now - this.ilk.at < CIFT_MS) return b.cift;
    return b.bos && kaydi <= MASA_KAYMA ? { x: b.x, y: b.y } : null;
  }
}
