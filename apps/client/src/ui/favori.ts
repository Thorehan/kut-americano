/**
 * Favori ifadeler (tepsinin en üst satırı): profilde sıralı kimlik listesi (Profile.favEmotes), en çok 5;
 * ifade ve söz karışık. Bilinmeyen ya da artık sahip olunmayan kimlik görünmez ve sınıra sayılmaz ama listede
 * kalır (sahiplik dönünce geri gelir); yer gerekince yeni favori önce onun yerini alır.
 */
export const MAX_FAVS = 5;

/** Profilden gelen değer bozuk olabilir (eski kayıt, elle değişmiş depo): yalnız yazı kimlikleri, tekrarsız. */
function clean(list: unknown): string[] {
  return Array.isArray(list) ? [...new Set(list.filter((id): id is string => typeof id === 'string'))] : [];
}

/** Tepside görünen favoriler, eklenme sırasıyla. */
export function visibleFavs(list: unknown, usable: ReadonlySet<string>): string[] {
  return clean(list)
    .filter((id) => usable.has(id))
    .slice(0, MAX_FAVS);
}

/** Favoriye ekler ya da çıkarır; görünen 5 favori doluysa liste aynı kalır ve full döner. */
export function toggleFav(list: unknown, id: string, usable: ReadonlySet<string>): { list: string[]; full: boolean } {
  const cur = clean(list);
  if (cur.includes(id)) return { list: cur.filter((x) => x !== id), full: false };
  if (!usable.has(id)) return { list: cur, full: false };
  if (visibleFavs(cur, usable).length >= MAX_FAVS) return { list: cur, full: true };
  while (cur.length >= MAX_FAVS) cur.splice(cur.findIndex((x) => !usable.has(x)), 1);
  return { list: [...cur, id], full: false };
}
