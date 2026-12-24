const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** Bitiş anından önceki son gün, İstanbul takvimiyle (yaz saati yok): "14 Şubat". Phaser yok. */
export function sonGun(son: number): string {
  const d = new Date(son - 1 + 3 * 3_600_000);
  return `${d.getUTCDate()} ${AYLAR[d.getUTCMonth()]}`;
}
