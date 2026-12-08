// YALNIZ YEREL workerd denemesi (§61 Faz B; `test-local-61b.mjs`). Yayına girmez: wrangler.jsonc'nin
// girişi src/index.ts. Farkı iki şey:
//  - davet edenin "hesap en az 7 günlük" şartı 0 (yerelde saat ilerletilemez);
//  - /__yerel/gameDone?id=… : odanın oyun sonu bildirimi (RoomDO → AccountDO.gameDone) elle tetiklenir.
//    Odanın bu bildirimi gerçek oyunla yerel Node sunucusu testinde sınanıyor (apps/server/test).
import { REFERRAL } from '@kut/core';
import worker, { type Env } from './src/index';

export { AccountDO, MatchmakerDO, PresenceDO, RoomDO } from './src/index';

(REFERRAL as { inviterMinAgeMs: number }).inviterMinAgeMs = 0;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const u = new URL(req.url);
    if (u.pathname === '/__yerel/gameDone') {
      const id = u.searchParams.get('id') ?? '';
      await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id)).gameDone(id);
      return new Response('ok');
    }
    return worker.fetch(req, env);
  },
};
