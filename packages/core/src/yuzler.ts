/**
 * Profil resimleri: sunucunun kabul ettiği değerler. Bugünkü 8 karakter ve onlardan önceki 16 resim (eski istemci
 * hâlâ gönderebilir); hepsi herkese açıktır. Listede olmayan değer düşer, istemci adın ilk harfini çizer.
 * İstemcideki listeyle (ui/yuzler.ts) aynı olmalı: apps/client/test/yuzler.test.ts denetler.
 */
export const PROFIL_RESIMLERI: readonly string[] = [
  '👩‍🦱', '👩', '👵', '🧕', '👦', '👨', '👴', '🧔',
  '🦊', '🐺', '🦁', '🐯', '🐻', '🐼', '🐸', '🦉', '🐙', '🦄', '🐢', '🐝', '😎', '🤠', '👑', '🎩',
];

export function cleanAvatar(v: unknown): string | undefined {
  return typeof v === 'string' && PROFIL_RESIMLERI.includes(v) ? v : undefined;
}
