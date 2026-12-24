import type { SureliView } from '@kut/core';

/**
 * Mağazada şu an süreli satılanlar (profil yanıtındaki `sureli`). Yalnız bellekte durur: internet yokken ve
 * sunucu bildirmeden önce hiçbiri satışta değildir. Bitiş, telefonun saatiyle değil geçen süreyle ölçülür.
 */
let liste: { id: string; son: number; bitis: number }[] = [];

export function applySureli(raw: unknown, simdi = performance.now()) {
  liste = (Array.isArray(raw) ? (raw as (Partial<SureliView> | null)[]) : []).flatMap((x) =>
    x && typeof x.id === 'string' && typeof x.son === 'number' && typeof x.kalan === 'number' ? [{ id: x.id, son: x.son, bitis: simdi + x.kalan }] : [],
  );
}

/** Satıştaysa bitiş anı (`son`; son gün için İstanbul takvimi kullanılır), değilse null. */
export function sureliSon(id: string, simdi = performance.now()): number | null {
  const x = liste.find((s) => s.id === id);
  return x && simdi < x.bitis ? x.son : null;
}
