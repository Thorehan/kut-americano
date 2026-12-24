import type { AuthResult } from './account';

/**
 * Hesap silme isteğinin ekrandaki sonucu:
 * 'silindi' · 'taninmadi' sunucu bu cihazdaki hesabı tanımıyor, hiçbir şey silinmedi · yoksa pencerede yazacak neden.
 */
export type SilSonucu = 'silindi' | 'taninmadi' | { yazi: string };

export function silSonucu(r: AuthResult): SilSonucu {
  if (r.ok) return 'silindi';
  if (r.reason === 'taninmadi') return 'taninmadi';
  if (r.status === 0) return { yazi: 'Sunucuya ulaşılamadı, hiçbir şey silinmedi.\nİnternetini kontrol edip yeniden dene.' };
  return { yazi: r.message };
}

/** account.ts'in bu işte kullanılan uçları (testte aynı modül verilir). */
export interface HesapUclari {
  sessionDropped(): boolean;
  retryDroppedSession(): Promise<'ok' | 'dropped' | 'offline'>;
  refreshAccount(): Promise<void>;
  syncState(): string;
}

/**
 * "Yeniden dene": hesap sunucuda duruyor mu, gerçekten sorulur. `retryDroppedSession` yalnız oturum düşmüşse
 * sorar; silme isteği reddedildiğinde oturum henüz düşmüş sayılmadığı için önce eşitleme yapılır.
 */
export async function hesabiYenidenSor(h: HesapUclari): Promise<'ok' | 'dropped' | 'offline'> {
  if (h.sessionDropped()) return h.retryDroppedSession();
  await h.refreshAccount();
  if (h.sessionDropped()) return 'dropped';
  return h.syncState() === 'offline' ? 'offline' : 'ok';
}
