/**
 * N13 (K5, kullanıcı kararı "A: araya girsin"): seçili taş bloğu ıstakada bırakılan yere girer.
 * - Blok bölünmez; öndeki taş (lead) bırakılan sütuna gelir (sıranın ucunda sıraya sığacak kadar kayar).
 * - O sıradaki taşlar en az kayarak yer açar: yerinden çıkan taşlar önce sağdaki, sonra soldaki en yakın boşluklara.
 * - Sırada yer yoksa sıranın ucundaki taş(lar) öbür sıraya, aynı uca en yakın boş yuvaya geçer.
 *
 * Saf işlev: `slots` yerinde değiştirilir. Bloğun taşları çağırmadan önce `slots`'tan çıkarılmış olmalı.
 * `rows`: kullanılabilir sıraların yuva listeleri (soldan sağa); `row` bloğun bırakıldığı sıra (rows içindeki sıra no).
 */
export function insertBlock(slots: (number | null)[], rows: number[][], row: number, col: number, lead: number, block: number[]): void {
  const list = rows[row];
  const C = list.length;
  const here = block.slice(0, C);
  const extra = block.slice(C); // sıradan uzun blok (pratikte olmaz): artanı öbür sıraya
  const n = here.length;
  const at = (i: number) => slots[i] ?? null;
  const s = Math.max(0, Math.min(col - lead, C - n));
  const vals = list.map(at);

  // sıra yetmiyorsa uçtaki taşlar öbür sıraya (blok sağ yarıdaysa soldan, değilse sağdan)
  const nulls = vals.filter((v) => v === null).length;
  let need = Math.max(0, n - nulls);
  const fromLeft = s + n / 2 > C / 2;
  const overflow: number[] = [];
  for (let k = 0; need > 0 && k < C; k++) {
    const i = fromLeft ? k : C - 1 - k;
    if (vals[i] !== null) {
      overflow.push(vals[i]!);
      vals[i] = null;
      need--;
    }
  }

  const L = vals.slice(0, s);
  const W = vals.slice(s, s + n).filter((v): v is number => v !== null);
  const R = vals.slice(s + n);
  const kR = R.filter((v) => v === null).length;
  const toRight = W.slice(W.length - Math.min(kR, W.length));
  const toLeft = W.slice(0, W.length - toRight.length);
  // sağ: yerinden çıkanlar sağa itilir, en yakın boşluklar (soldan) kapanır
  const r2 = [...toRight, ...R];
  for (let i = 0; r2.length > R.length && i < r2.length; ) {
    if (r2[i] === null) r2.splice(i, 1);
    else i++;
  }
  // sol: kalanlar sola itilir, en yakın boşluklar (sağdan) kapanır
  const l2 = [...L, ...toLeft];
  for (let i = l2.length - 1; l2.length > L.length && i >= 0; i--) if (l2[i] === null) l2.splice(i, 1);
  const out = [...l2, ...here, ...r2];
  list.forEach((idx, i) => (slots[idx] = out[i] ?? null));

  // öbür sıralar: yakın sıra önce; aynı uca en yakın boş yuva
  const others = rows.map((_, r) => r).filter((r) => r !== row).sort((a, b) => Math.abs(a - row) - Math.abs(b - row) || a - b);
  const put = (id: number, leftEnd: boolean) => {
    for (const r of others) {
      const li = leftEnd ? rows[r] : [...rows[r]].reverse();
      const free = li.find((i) => at(i) === null);
      if (free !== undefined) {
        slots[free] = id;
        return;
      }
    }
    const any = slots.indexOf(null);
    if (any >= 0) slots[any] = id;
    else slots.push(id);
  };
  // soldan alınanlar öbür sıranın başına, sağdan alınanlar sonuna; aralarındaki sıra korunur
  overflow.forEach((id) => put(id, fromLeft));
  extra.forEach((id) => put(id, true));
}

/**
 * Istakada en az bir taş yer değiştirdi mi? (Yerleşim aynı kaldıysa dizme / yerleştirme sesi çalınmaz.)
 * Dizilerin sonundaki boş yuvalar sayılmaz: sütun sayısı değişince dizinin boyu da değişir.
 */
export function rackMoved(before: readonly (number | null)[], after: readonly (number | null)[]): boolean {
  for (let i = 0; i < Math.max(before.length, after.length); i++) if ((before[i] ?? null) !== (after[i] ?? null)) return true;
  return false;
}
