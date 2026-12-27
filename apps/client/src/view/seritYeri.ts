import { GAME_W } from '../layout';

/**
 * El sonu ve oyun sonu penceresi açıkken masa şeridinin ("Görev tamamlandı…") yeri: ekranın en altı. Masadaki yerinde
 * kalsaydı tablonun bir satırını örterdi. Pencerelerin düğmeleri en altta 666'da biter; şerit tek satırda 678–718.
 * Öbür pencerelerde ve pencere yokken null: şerit masadaki yerini arar.
 * `yolda`: el bitti, pencere birazdan açılacak; şerit doğrudan alttaki yerinde belirir, pencereyle birlikte zıplamaz.
 */
export function pencereSeridi(pencere: string, yolda = false): { x: number; y: number; fs: number; maxW: number } | null {
  if (pencere !== 'round' && pencere !== 'final' && !(yolda && pencere === 'none')) return null;
  return { x: GAME_W / 2, y: 698, fs: 22, maxW: GAME_W - 40 };
}
