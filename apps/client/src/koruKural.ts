import type { GuestView } from '@kut/core';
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

/** Misafir maç hakkı uyarısı: son hak kalınca bir kez; yalnız bu cihazda kayıt yolu varsa. Hak hiç kullanılmadıysa çıkmaz. */
export function misafirUyarilir(d: { hak: GuestView | null; kayitYolu: boolean; status: AuthStatus; dropped: boolean; asked: boolean }): boolean {
  return !!d.hak && d.hak.limit > 1 && d.hak.left === 1 && d.kayitYolu && (d.status === 'off' || d.status === 'guest') && !d.dropped && !d.asked;
}

/** "Google" · "Apple ve Google" · "Apple ya da Google". */
export function saglayiciAdlari(names: string[], join: 've' | 'ya da'): string {
  return names.join(` ${join} `);
}
