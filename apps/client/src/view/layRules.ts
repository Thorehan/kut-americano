import { MAX_SERI_LAY, asCift, asKut, asSeri, findContractOptions, hasCift, uniqueMeldSplit, type Contract, type Tile } from '@kut/core';

/** Bu elde çift dizilir mi: Çift Eli ya da çift isteyen özel el (§82; açtıktan sonra da çift konur). */
export function ciftHand(c: Contract): boolean {
  return c.mode === 'ciftEli' || hasCift(c);
}

/**
 * Hazırlanan grup yere inebilecek biçimde mi (kuralın tamamına bakılmaz).
 * Çift Eli açılışında yalnız çift. Özel elin açılışında 6–7'li seri, kural o boyu istiyorsa geçerlidir.
 */
export function groupOk(tiles: readonly Tile[], c: Contract, opened: boolean): boolean {
  if (ciftHand(c) && asCift(tiles)) return true;
  if (c.mode === 'ciftEli' && !opened) return false;
  const asked = !opened && !!c.custom && c.reqs.some((r) => r.kind === 'seri' && r.size === tiles.length);
  return !!(((tiles.length <= MAX_SERI_LAY || asked) && asSeri(tiles)) || asKut(tiles));
}

/** Seçilen taşlarda çift nasıl aranır: açılmamış Çift Eli yalnız çift · çift isteyen özel el karma · öteki eller yok. */
export function stagePairs(c: Contract, opened: boolean): boolean | 'karma' {
  return c.mode === 'ciftEli' ? !opened : hasCift(c) ? 'karma' : false;
}

/**
 * Birlikte bırakılan taşların perlere bölünüşü (belirsizse null: oyun tahmin etmez).
 * Özel elin açılışında taşlar tam kural kadarsa kuralın kendisi böler (6–7'li seri de ayrılır).
 */
export function splitStage(tiles: readonly Tile[], c: Contract, opened: boolean): Tile[][] | null {
  if (c.custom && !opened && tiles.length === c.reqs.reduce((n, r) => n + r.size, 0)) {
    const o = findContractOptions(tiles, c.reqs, 1)[0];
    if (o) return o;
  }
  return uniqueMeldSplit(tiles, stagePairs(c, opened));
}
