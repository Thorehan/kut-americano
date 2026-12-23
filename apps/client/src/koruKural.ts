import type { AuthStatus } from './account';

/** "İlerlemeni koru" penceresi misafire bu seviyede bir kez kendiliğinden çıkar (kullanıcı kararı). */
export const KORU_SEVIYE = 5;

export interface KoruDurum {
  /** Bu cihazda gösterilebilecek bir sağlayıcı düğmesi var mı. */
  open: boolean;
  linked: boolean;
  status: AuthStatus;
  /** N40: sunucu bu cihazdaki hesabı tanımıyor. */
  dropped: boolean;
  level: number;
  asked: boolean;
}

/** Bir kez sorulacak mı: yalnız bağlı olmayan misafir, eşikte ya da üstünde, daha önce sorulmamışsa. */
export function koruSorulur(d: KoruDurum): boolean {
  return d.open && !d.linked && d.status === 'off' && !d.dropped && d.level >= KORU_SEVIYE && !d.asked;
}

/** "Google" · "Apple ve Google" · "Apple ya da Google". */
export function saglayiciAdlari(names: string[], join: 've' | 'ya da'): string {
  return names.join(` ${join} `);
}
