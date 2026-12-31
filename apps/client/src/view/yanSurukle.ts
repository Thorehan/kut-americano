/**
 * Soldaki yan taşı ıstakaya sürükleyerek alma (dokunarak almanın yanında ikinci yol). Taş parmağı izler; ıstakaya
 * bırakılınca alınır, başka yere bırakılınca yerine döner. Yalnız karar burada; masa ne yapılacağını `m` ile verir.
 */
export interface YanMasa<T> {
  /** Şu an alınabilen yan taş (sıra bende değilse ya da yan taş yoksa null). */
  tas(): { id: number; img: T; x: number; y: number } | null;
  /** Sürükleme başladı: taş yerinden kalkar. */
  kaldir(img: T): void;
  tasi(img: T, x: number, y: number): void;
  /** Bırakılan yer: ıstaka yuvası ya da null. */
  yuva(x: number, y: number): number | null;
  /** Taş ıstakaya bırakıldı: hamle yapılır. */
  al(id: number, yuva: number): void;
  /** Taş yerine döner. `bosa`: ıstaka dışına bırakıldı (öğretici bunu söyler). */
  don(img: T, bosa: boolean): void;
}

export class YanSurukle<T> {
  private bas: { p: number; x: number; y: number } | null = null;
  private tut: { id: number; img: T; dx: number; dy: number } | null = null;

  constructor(
    private m: YanMasa<T>,
    /** Bu kadar kaymadan sürükleme sayılmaz (dokunma bozulmasın). */
    private esik: number,
  ) {}

  /** Taş şu an parmakta mı (masa çizimi onu yerine götürmesin). */
  get tutulan(): number | null {
    return this.tut?.id ?? null;
  }

  basti(p: number, x: number, y: number) {
    if (!this.tut) this.bas = this.m.tas() ? { p, x, y } : null;
  }

  kaydi(p: number, x: number, y: number) {
    const b = this.bas;
    if (!b || b.p !== p) return;
    if (!this.tut) {
      if (Math.hypot(x - b.x, y - b.y) <= this.esik) return;
      const t = this.m.tas();
      if (!t) return void (this.bas = null);
      this.tut = { id: t.id, img: t.img, dx: t.x - b.x, dy: t.y - b.y };
      this.m.kaldir(t.img);
    }
    this.m.tasi(this.tut.img, x + this.tut.dx, y + this.tut.dy);
  }

  birakti(p: number, x: number, y: number) {
    if (this.bas?.p !== p) return;
    const t = this.tut;
    this.bas = this.tut = null;
    if (!t) return;
    const yuva = this.m.yuva(x, y);
    if (yuva === null) this.m.don(t.img, true);
    else this.m.al(t.id, yuva);
  }

  /** Masa değişti: taş artık alınamıyorsa (süre doldu, dokunuşla alındı) sürükleme biter. */
  bak() {
    const t = this.tut;
    if (!t || this.m.tas()?.id === t.id) return;
    this.bas = this.tut = null;
    this.m.don(t.img, false);
  }
}
