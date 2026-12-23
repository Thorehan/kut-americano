import type { AuthResult } from './account';

/**
 * Hesap silme isteğinin ekrandaki sonucu:
 * 'silindi' · 'taninmadi' sunucu bu cihazdaki hesabı tanımıyor, hiçbir şey silinmedi · yoksa pencerede yazacak neden.
 */
export type SilSonucu = 'silindi' | 'taninmadi' | { yazi: string };

export function silSonucu(r: AuthResult): SilSonucu {
  if (r.ok) return 'silindi';
  if (r.reason === 'taninmadi') return 'taninmadi';
  if (r.status === 0) return { yazi: 'Sunucuya ulaşılamadı, hiçbir şey silinmedi. İnternetini kontrol edip yeniden dene.' };
  return { yazi: r.message };
}
