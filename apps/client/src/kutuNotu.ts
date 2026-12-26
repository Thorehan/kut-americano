import { parcaView } from './parca';

/** Oyun sonunda kazandığı kutuyu açmadan ayrılan oyuncuya, geldiği ekranda bir kez gösterilen satır. */
export const KUTU_NOTU = 'Kutun menüde seni bekliyor';

/**
 * Maç Ara oyunu sonunda sunucu kutu veremediyse nedeninin satırı; başka ileti ya da tanınmayan neden: null.
 * Şans tutmadıysa ve eski sunucuda ileti gelmez, hiçbir şey yazılmaz.
 */
export function kutuYokYazi(m: unknown): string | null {
  const o = m as { t?: unknown; neden?: unknown };
  if (o.t !== 'kutuYok') return null;
  return o.neden === 'dolu' ? 'Kutuların dolu · birini aç' : o.neden === 'gun' ? 'Bugünkü kutuların tamam' : null;
}

let kalan: string | null = null;

/** Masadan, kutu açılmadan çıkıldı. */
export function kutuBirakildi(id: string) {
  kalan = id;
}

/** Gösterilecek satır; bir kez verilir. Kutu bu arada açıldıysa null. */
export function kutuNotuAl(): string | null {
  const id = kalan;
  kalan = null;
  return id && parcaView()?.kutular.some((k) => k.id === id) ? KUTU_NOTU : null;
}
