import * as core from '@kut/core';
import { accountApi, accountId } from './account';
import { connection } from './net/connection';
import { payGift } from './net/hediye';
import { bindParca, kutuGeldi } from './parca';
import { flushProfile } from './posta';

/**
 * Parça kutularını hesaba ve odaya bağlar; uygulama açılışında bir kez. Mekanik, profil yanıtında `parca` alanı
 * gelene kadar kapalıdır. Yanıtı `applyParca`ya account.ts verir.
 */
export function initParca() {
  bindParca({
    id: accountId,
    api: accountApi,
    flush: flushProfile,
    ode: payGift,
    // çekirdekteki liste gelene kadar boş (bütün eşyalar parçasız sayılır)
    dereceler: (core as { PARCA_ESYA?: Readonly<Record<string, string>> }).PARCA_ESYA ?? {},
  });
  connection.on((m) => {
    const k = oyunKutusu(m);
    if (k) kutuGeldi(k);
  });
}

/** Oyun sonunda yalnız bu oyuncuya gelen kutu iletisi: kutunun kimliği, değilse null. */
export function oyunKutusu(m: unknown): string | null {
  const o = m as { t?: unknown; id?: unknown };
  return o.t === 'kutu' && typeof o.id === 'string' ? o.id : null;
}
