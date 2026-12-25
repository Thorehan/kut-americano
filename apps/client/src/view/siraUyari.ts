/**
 * Eylem sırası gelmeden yapılan hamlenin uyarısı. Sıra oyuncudayken henüz taş çekilmediyse "sıranı bekle" yanıltır:
 * yapılacak iş söylenir. `cek`: sıra bende, taş çekilmedi · `yan`: soldaki taş da alınabilir.
 */
export function siraUyarisi(is: 'at' | 'isle' | 'bitir', d: { cek: boolean; yan: boolean }): string {
  if (d.cek) return d.yan ? 'Önce taş çek: ortadan çek ya da soldaki taşı al.' : 'Önce ortadan taş çek.';
  return is === 'at' ? 'Taş atmak için sıranı bekle.' : is === 'isle' ? 'İşlemek için sıranı bekle.' : 'Sıranı bekle.';
}
