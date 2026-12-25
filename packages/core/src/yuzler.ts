/**
 * Profil resimleri: sunucunun kabul ettiği değerler. Bugünkü 8 karakter ve onlardan önceki 16 resim (eski istemci
 * hâlâ gönderebilir) herkese açıktır; Küt Pass'te kazanılanları yalnız kazanan hesap gösterir (`yuzAcik`).
 * Listede olmayan ya da hakkı doğrulanmayan değer düşer, istemci adın ilk harfini çizer.
 * İstemcideki listeyle (ui/yuzler.ts) aynı olmalı: apps/client/test/yuzler.test.ts denetler.
 */
/** Küt Pass'te kazanılan profil resimleri: eşya kimliği (`passItems`) → saklanan değer (eski sürüm bu emojiyi gösterir). */
export const PASS_YUZLERI: Readonly<Record<string, string>> = {
  'yuz-karbereli': '👧',
  'yuz-atkili': '👨‍🦰',
  'yuz-kestaneci': '🧑‍🍳',
  'yuz-kis-sultani': '👳',
  // Cemre (ücretsiz yol)
  'yuz-yagmurluk': '🧒',
  'yuz-cicekci': '👩‍🌾',
  'yuz-bahcivan': '👨‍🌾',
};

export const PROFIL_RESIMLERI: readonly string[] = [
  '👩‍🦱', '👩', '👵', '🧕', '👦', '👨', '👴', '🧔',
  '🦊', '🐺', '🦁', '🐯', '🐻', '🐼', '🐸', '🦉', '🐙', '🦄', '🐢', '🐝', '😎', '🤠', '👑', '🎩',
  ...Object.values(PASS_YUZLERI),
];

/** Listedeki değer mi; hakkına bakmaz (bkz. `yuzAcik`). */
export function cleanAvatar(v: unknown): string | undefined {
  return typeof v === 'string' && PROFIL_RESIMLERI.includes(v) ? v : undefined;
}

export const isPassYuzu = (v: unknown): v is string => typeof v === 'string' && Object.values(PASS_YUZLERI).includes(v);

/** Hesabın kazandığı Pass resimlerinin değerleri; `hepsi`: test oyuncusu. */
export function passYuzleri(items: readonly string[] | undefined, hepsi = false): string[] {
  return Object.entries(PASS_YUZLERI).flatMap(([id, yuz]) => (hepsi || items?.includes(id) ? [yuz] : []));
}

/** Başkalarına gösterilecek resim: Pass resmiyse hesabın kazandıklarında (`sahip`) bulunmalı, yoksa düşer. */
export function yuzAcik(yuz: string | undefined, sahip: readonly string[] | undefined): string | undefined {
  return isPassYuzu(yuz) && !sahip?.includes(yuz) ? undefined : yuz;
}
