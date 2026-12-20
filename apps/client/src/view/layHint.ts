/** Hazırlanan perler henüz yere inemiyorken durum şeridinde yazan yapılacak iş (inebiliyorsa "Yere Koy"a bas). */
export function layWaitText(o: {
  opened: boolean;
  /** Çift Eli açılışında gereken çift sayısı; başka ellerde yok. */
  pairs?: number;
  /** Açılış kuralının istediği per sayısı. */
  need: number;
  /** Hazırlanan her grup kendi başına uygun mu. */
  ok: readonly boolean[];
  rule: string;
}): string {
  const fix = 'taş ekle ya da "Geri Al"';
  if (o.opened) return `Per tamam değil · ${fix}`;
  const n = o.ok.length;
  if (o.ok.every(Boolean)) {
    if (o.pairs !== undefined) return n < o.pairs ? `${n}/${o.pairs} çift hazır · ${o.pairs} çiftle açılır` : `Tam ${o.pairs} çiftle açılır · fazlasını geri al`;
    if (n < o.need) return `${n}/${o.need} per hazır · kalanını da ekle`;
  }
  return `Kural tamam değil (${o.rule}) · ${fix}`;
}
