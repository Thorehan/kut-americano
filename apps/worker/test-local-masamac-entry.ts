// YALNIZ YEREL workerd denemesi (gerçek Ustabaşı ve Paşa maçı; `test-local-masamac.mjs`). Yayına girmez: wrangler.jsonc'nin
// girişi src/index.ts. Farkı iki şey:
//  - sıra süreleri birkaç ms: oyunun tamamı süre aşımıyla oynanır, bir maç saniyeler sürer;
//  - /__yerel/masa?id=…&table=…&n=…&xp=… : odanın oyun sonu bildirimi n kez, galibiyet olarak (hesabı koşula yaklaştırmak için).
import { DEFAULT_TIMING, cleanTable } from '@kut/core';
import worker, { type Env } from './src/index';

export { AccountDO, MatchmakerDO, PresenceDO, RoomDO } from './src/index';

Object.assign(DEFAULT_TIMING, { scale: 0.1, turnMs: 30, claimMs: 20, nextRoundMs: 20, roundHoldMs: 2 });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const u = new URL(req.url);
    if (u.pathname === '/__yerel/masa') {
      const id = u.searchParams.get('id') ?? '';
      const table = cleanTable(u.searchParams.get('table'));
      const xp = Number(u.searchParams.get('xp') ?? 0);
      for (let i = 0; i < Number(u.searchParams.get('n')); i++)
        await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id)).gameDone(id, { hands: 5, place: 1, okeys: 0, masa: { id: `${table}${i}`, table, win: true, xp } });
      return new Response('ok');
    }
    return worker.fetch(req, env);
  },
};
