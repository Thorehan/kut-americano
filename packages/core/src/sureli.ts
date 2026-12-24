import { gunBasi } from './ilkOdul';

/**
 * Mağazada süreli satılan eşyalar: şu an hangisinin satışta olduğunu sunucu söyler, telefonun saatine bakılmaz.
 * Tarihler SURELI_SATIS ayarındadır (depoya yazılmaz). Ayar yoksa profil yanıtında alan yoktur ve hiçbiri satılmaz.
 * Alınmış eşya süre bitince de oyuncuda kalır; fiyat ve satın alma öbür KP eşyaları gibi istemcidedir.
 */

/** Yalnız süreli satılanlar: botlara ve parça kutusu havuzuna girmez. */
export const SURELI_ESYA: readonly string[] = ['rack-gol-kiyisi', 'rack-sabah-buzu'];

export interface SureliEnv {
  /** JSON: [{ id, bas, son }]; tarihler İstanbul günü ("YYYY-AA-GG"), son gün dahil. */
  SURELI_SATIS?: string;
}

export interface SureliSatis {
  id: string;
  /** Satış [bas, son) (ms). */
  bas: number;
  son: number;
}

const GUN_MS = 86_400_000;

/** Ayardaki satışlar; ayar yoksa null. Bozuk satır atlanır, okunamayan ayar boş listedir (hiçbir şey satılmaz). */
export function sureliAyarOf(env: SureliEnv): SureliSatis[] | null {
  if (!env.SURELI_SATIS) return null;
  try {
    const liste = JSON.parse(env.SURELI_SATIS) as unknown;
    return (Array.isArray(liste) ? liste : []).flatMap((x: { id?: unknown; bas?: unknown; son?: unknown } | null) => {
      const bas = gunBasi(x?.bas);
      const son = gunBasi(x?.son);
      return typeof x?.id === 'string' && SURELI_ESYA.includes(x.id) && bas !== null && son !== null && son >= bas ? [{ id: x.id, bas, son: son + GUN_MS }] : [];
    });
  } catch {
    return [];
  }
}

/** `/v1/surum` listesine: ayar girilmişse geçerli satır sayısı ("sureliSatis:2"); kimlik ve tarih yazılmaz. */
export const sureliCaps = (ayar: readonly SureliSatis[] | null): string[] => (ayar ? [`sureliSatis:${ayar.length}`] : []);

export interface SureliView {
  id: string;
  /** Satışın bittiği an (son günün gece yarısı, İstanbul). */
  son: number;
  /** Bitişe kalan süre (ms): istemci telefonun saatine değil buna güvenir. */
  kalan: number;
}

/** Profil yanıtına eklenen alan: yalnız şu an satışta olanlar. */
export function sureliField(ayar: readonly SureliSatis[] | null, now: number): { sureli?: SureliView[] } {
  if (!ayar) return {};
  const acik = new Map<string, SureliView>();
  for (const { id, bas, son } of ayar) if (now >= bas && now < son && son > (acik.get(id)?.son ?? 0)) acik.set(id, { id, son, kalan: son - now });
  return { sureli: [...acik.values()] };
}
