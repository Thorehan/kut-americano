/**
 * Ek bölme (arka ray) kilitli bölmedir: oraya taş yalnız oyuncunun eliyle girer ve çıkar. Istakayı kendiliğinden
 * düzenleyen hiçbir yol (Seri diz / Küt diz / Çift diz, Kendi dizilimim, elden bitme dizilimi, çekilen taş,
 * masaya geri dönüş) oyuncunun koyduğu taşların yerini değiştirmez. Öner bu taşları da kullanıp yere hazırlayabilir. Alttaki iki sıraya sığmadığı için oyunun
 * kendisinin raya koyduğu taş (31. ve sonrası) kilitli değildir: dizince yer varsa aşağı iner.
 *
 * Saf işlevler. slots: yuvalar · isRail: yuva ek bölmede mi · locked: oyuncunun ek bölmeye koyduğu taşlar.
 */
type Slots = readonly (number | null)[];
type IsRail = (i: number) => boolean;

/** Kilitli taşlardan hâlâ ek bölmede duranlar (atılan, işlenen, aşağı çekilen düşer). */
export function railLocked(slots: Slots, locked: ReadonlySet<number>, isRail: IsRail): Set<number> {
  return new Set(slots.filter((x, i): x is number => x !== null && isRail(i) && locked.has(x)));
}

/**
 * Oyuncu ıstakada elle taş taşıdı. Ek bölmeye taş girdiyse ya da orada yer değiştiyse bölmenin bugünkü dizilişi
 * onundur: oradaki bütün taşlar kilitlenir. Yalnız alttaki sıralar değiştiyse ya da taş aşağı alındıysa kilitliler aynı.
 */
export function railAfterMove(before: Slots, after: Slots, locked: ReadonlySet<number>, isRail: IsRail): Set<number> {
  const touched = after.some((x, i) => x !== null && isRail(i) && before[i] !== x);
  return touched ? new Set(after.filter((x, i): x is number => x !== null && isRail(i))) : railLocked(after, locked, isRail);
}

/** İlk yuva seçimi: bölmedeki son taşın ardı, yoksa aradaki ilk boşluk (oyuncunun perinin arasına girmesin). */
function freeRail(out: Slots, isRail: IsRail): number {
  let last = -1;
  out.forEach((x, i) => {
    if (x !== null && isRail(i)) last = i;
  });
  const after = out.findIndex((x, i) => i > last && x === null && isRail(i));
  return after >= 0 ? after : out.findIndex((x, i) => x === null && isRail(i));
}

/**
 * Dizme: kilitli taşlar yuvasında kalır, yalnız öbürleri dizilir.
 * packed: kilitli olmayan taşların tek başına dizilimi (aynı yuva numaraları). İki sıraya sığmayıp raya düşen
 * taşlar rayın boş yuvalarına, orası da doluysa sona eklenir.
 */
export function keepRail(slots: Slots, packed: Slots, locked: ReadonlySet<number>, isRail: IsRail): (number | null)[] {
  const out = [...packed];
  while (out.length < slots.length) out.push(null);
  const spill: number[] = [];
  out.forEach((id, i) => {
    if (!isRail(i)) return;
    if (id !== null) spill.push(id);
    const x = slots[i] ?? null;
    out[i] = x !== null && locked.has(x) ? x : null;
  });
  for (const id of spill) {
    const free = freeRail(out, isRail);
    if (free >= 0) out[free] = id;
    else out.push(id);
  }
  return out;
}

/**
 * "Kendi dizilimim": iki sıra saklanan düzene döner, ek bölmedeki kilitli taşlar şimdiki yerinde kalır. Elden çıkan
 * taşların yuvası boş kalır; saklanan düzende yeri olmayanları (sonradan gelenleri) çağıran yer yerleştirir.
 */
export function manualRack(manual: Slots, slots: Slots, locked: ReadonlySet<number>, isRail: IsRail, hand: ReadonlySet<number>): (number | null)[] {
  return keepRail(slots, manual.map((id, i) => (id !== null && hand.has(id) && !locked.has(id) && !isRail(i) ? id : null)), locked, isRail);
}

/** Masadan ayrılıp aynı ele dönünce (uygulama kapandı, sayfa yenilendi) ek bölmenin geri gelmesi için kayıt. */
export interface RailSave {
  online: boolean;
  round: number;
  /** O anki elim: başka bir oyunun kaydı bu ele uygulanmasın. */
  hand: number[];
  /** [yuva, taş] */
  tiles: [number, number][];
}

export function railSave(slots: Slots, locked: ReadonlySet<number>, isRail: IsRail, hand: readonly number[], at: { online: boolean; round: number }): RailSave | null {
  const tiles = slots.flatMap((x, i): [number, number][] => (x !== null && isRail(i) && locked.has(x) ? [[i, x]] : []));
  return tiles.length ? { ...at, hand: [...hand], tiles } : null;
}

/** Kayıt bu elin mi: aynı tür oyun, aynı el numarası ve elimin en az yarısı kayıttaki el. Değilse boş. */
export function railRestore(raw: unknown, hand: readonly number[], at: { online: boolean; round: number }, isRail: IsRail): [number, number][] {
  const s = raw as Partial<RailSave> | null;
  if (!s || typeof s !== 'object' || s.online !== at.online || s.round !== at.round || !Array.isArray(s.hand) || !Array.isArray(s.tiles)) return [];
  const same = hand.filter((x) => s.hand!.includes(x)).length;
  if (!same || same * 2 < hand.length) return [];
  const seen = new Set<number>();
  return s.tiles.filter((p): p is [number, number] => {
    if (!Array.isArray(p) || !Number.isInteger(p[0]) || p[0] < 0 || p[0] > 200 || !isRail(p[0]) || !hand.includes(p[1])) return false;
    if (seen.has(p[1]) || seen.has(-1 - p[0])) return false;
    seen.add(p[1]).add(-1 - p[0]);
    return true;
  });
}
