/**
 * Ana menü bildirim yığını: sıra kuralları (Phaser'sız, sınanabilir). Çizim notice.ts'te.
 * - en eski üstte, yeni gelen beklemeden altına eklenir; en çok STACK_MAX kart;
 * - yer yoksa yenisi sırada bekler: en eski en az `minMs` görününce erken söner, yenisi alta girer
 *   (art arda gelenlerde iki erken sönme arasında STACK_GAP_MS geçer: kayma okunur kalsın);
 * - her kartın kendi süresi var; aynı bildirim yinelenirse yeni kart açılmaz, süresi uzar.
 */
export const STACK_MAX = 3;
/** Kartlar arası boşluk (dünya px). */
export const STACK_SPACE = 4;
/** Art arda iki erken sönme arasındaki en kısa süre. */
export const STACK_GAP_MS = 350;

export interface StackEntry<T> {
  key: string;
  /** Ekranda kalacağı süre. */
  ms: number;
  h: number;
  data: T;
  shownAt: number;
  until: number;
}

export class NoticeStack<T> {
  /** Görünenler, üstten alta (en eski üstte). */
  shown: StackEntry<T>[] = [];
  queue: StackEntry<T>[] = [];
  private lastEarly = -Infinity;

  constructor(
    private readonly minMs: number,
    /** Yığının en çok kaplayacağı yükseklik; aşacaksa üçten az kart görünür. */
    private readonly maxH: number,
  ) {}

  /** Aynı bildirim zaten görünüyorsa süresi uzar ve o kayıt döner; sıradaysa 'queued'; yeniyse null. */
  repeat(key: string, ms: number, now: number): StackEntry<T> | 'queued' | null {
    const e = this.shown.find((x) => x.key === key);
    if (e) {
      e.until = Math.max(e.until, now + ms);
      return e;
    }
    return this.queue.some((x) => x.key === key) ? 'queued' : null;
  }

  add(key: string, ms: number, h: number, data: T) {
    this.queue.push({ key, ms, h, data, shownAt: 0, until: 0 });
  }

  /** Görünen ya da bekleyen bir kartı çıkar (dokunma, devralma). */
  remove(match: (e: StackEntry<T>) => boolean): StackEntry<T> | null {
    for (const list of [this.shown, this.queue]) {
      const i = list.findIndex(match);
      if (i >= 0) return list.splice(i, 1)[0];
    }
    return null;
  }

  /** Şimdi çıkması ve girmesi gerekenler. */
  step(now: number): { out: StackEntry<T>[]; in: StackEntry<T>[] } {
    const out = this.shown.filter((e) => e.until <= now);
    this.shown = this.shown.filter((e) => e.until > now);
    const enter: StackEntry<T>[] = [];
    while (this.queue.length) {
      if (!this.fits(this.queue[0])) {
        if (now < this.earlyAt()) break;
        out.push(this.shown.shift()!);
        this.lastEarly = now;
        continue;
      }
      const e = this.queue.shift()!;
      e.shownAt = now;
      e.until = now + e.ms;
      this.shown.push(e);
      enter.push(e);
    }
    return { out, in: enter };
  }

  /** Bir sonraki `step` ne zaman gerekli (yoksa null). */
  nextAt(): number | null {
    const t = this.shown.map((e) => e.until);
    if (this.queue.length) t.push(this.earlyAt());
    return t.length ? Math.min(...t) : null;
  }

  /** Her görünen kartın üst kenarı (yığının tepesine göre). */
  tops(): number[] {
    let y = 0;
    return this.shown.map((e) => {
      const top = y;
      y += e.h + STACK_SPACE;
      return top;
    });
  }

  private earlyAt(): number {
    return this.shown.length ? Math.max(this.shown[0].shownAt + this.minMs, this.lastEarly + STACK_GAP_MS) : -Infinity;
  }

  private fits(e: StackEntry<T>): boolean {
    if (!this.shown.length) return true;
    return this.shown.length < STACK_MAX && this.shown.reduce((h, x) => h + x.h + STACK_SPACE, 0) + e.h <= this.maxH;
  }
}
