/** Kalan süre yazısı: "45 sn", "4 dk 5 sn", "5 dk". Saniye yukarı yuvarlanır, 60 sn bir dakika sayılır. */
export function dkSn(ms: number): string {
  const sn = Math.max(0, Math.ceil(ms / 1000));
  const dk = Math.floor(sn / 60);
  const kalan = sn % 60;
  if (!dk) return `${kalan} sn`;
  return kalan ? `${dk} dk ${kalan} sn` : `${dk} dk`;
}
