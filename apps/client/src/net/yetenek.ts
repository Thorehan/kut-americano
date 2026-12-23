import { VERSION_PATH } from '@kut/core';
import { accountApi } from '../account';

let known: readonly string[] | null = null;
let asking: Promise<readonly string[] | null> | null = null;

/** Sunucunun duyurduğu yetenekler (`/v1/surum`); öğrenilince oturum boyu saklanır, ulaşılamazsa null ve sonra yine sorulur. */
export function sunucuYetenek(): Promise<readonly string[] | null> {
  if (known) return Promise.resolve(known);
  return (asking ??= accountApi('GET', VERSION_PATH)
    .then((r) => {
      if (r?.status === 200 && Array.isArray(r.body.protokol)) known = r.body.protokol as string[];
      return known;
    })
    .finally(() => (asking = null)));
}
