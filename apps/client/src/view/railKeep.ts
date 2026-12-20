/**
 * Üst bölmeyi (arka ray) oyuncu kendi açtıysa dizme: raydaki taşlar yuvalarında kalır, yalnız alttakiler dizilir.
 * slots: şimdiki yuvalar · packed: alttaki taşların tek başına dizilimi (aynı yuva numaraları). İki sıraya sığmayıp
 * raya düşen taşlar rayın boş yuvalarına, orası da doluysa sona eklenir.
 */
export function keepRail(slots: readonly (number | null)[], packed: readonly (number | null)[], isRail: (i: number) => boolean): (number | null)[] {
  const out = [...packed];
  while (out.length < slots.length) out.push(null);
  const spill: number[] = [];
  out.forEach((id, i) => {
    if (!isRail(i)) return;
    if (id !== null) spill.push(id);
    out[i] = slots[i] ?? null;
  });
  for (const id of spill) {
    const free = out.findIndex((x, i) => x === null && isRail(i));
    if (free >= 0) out[free] = id;
    else out.push(id);
  }
  return out;
}
