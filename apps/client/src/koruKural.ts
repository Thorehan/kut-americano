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

/**
 * Sayfa bir uygulamanın içinde mi açıldı: bilinen uygulamaların tanıtım yazısı ya da Android'in uygulama içi sayfa
 * işareti ("; wv"). Google girişi orada çalışmaz. Tanınmayan uygulama için düğmenin altında yedek satır durur.
 */
export function uygulamaIci(ua: string): boolean {
  return /; wv\)|\bFB(AN|AV|_IAB)\b|Instagram|TikTok|musical_ly|BytedanceWebview|Snapchat|Twitter|LinkedInApp|Pinterest\/|WhatsApp\/|Telegram|\bLine\//i.test(ua);
}

/** "Google" · "Apple ve Google" · "Apple ya da Google". */
export function saglayiciAdlari(names: string[], join: 've' | 'ya da'): string {
  return names.join(` ${join} `);
}
