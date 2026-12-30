import { clearIslek } from './oyunIzi';
import { profile, saveProfile } from './profile';

/** Oyunun çoğunu kopuk geçirene oyun sonu ödülü verilmez (sunucu `odulYok` ile bildirir). Metin kullanıcı onaylı. */
export const ODUL_YOK_METNI = 'Oyunun çoğunda bağlı değildin, bu oyundan ödül verilmedi.';

/**
 * Bitmiş oyuna geri dönen kopuk oyuncu "oyun bitti" olayını almaz: oyun burada kapanır ki sonraki oyun onu yarım
 * bırakılmış sayıp galibiyet serisini bozmasın. Kapandıysa bir şey yapmaz.
 */
export function kopukOyunuKapat(key: string) {
  const p = profile();
  if (p.openGame !== key) return;
  delete p.openGame;
  clearIslek();
  saveProfile();
}
