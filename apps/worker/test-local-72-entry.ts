// YALNIZ YEREL workerd denemesi (§72 B Küt Pass; `test-local-72.ts acik`). Yayına girmez: wrangler.jsonc'nin
// girişi src/index.ts. Farkı iki şey:
//  - pass her ay açık (Kış Masalı), yerel Node sunucusundaki KUT_PASS_PREVIEW gibi (gerçek takvimde Aralık kapalı);
//  - /__yerel/gameDone?id=…&hands=…&place=…&okeys=… : odanın oyun sonu bildirimi (RoomDO → AccountDO.gameDone)
//    elle tetiklenir. Odanın bu bildirimi gerçek oyunla yerel Node sunucusu testinde sınanıyor (apps/server/test).
import { type OyunTuru, setPassPreview } from '@kut/core';
import worker, { type Env } from './src/index';

export { AccountDO, MatchmakerDO, PresenceDO, RoomDO } from './src/index';

setPassPreview('kis');

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const u = new URL(req.url);
    if (u.pathname === '/__yerel/gameDone') {
      const id = u.searchParams.get('id') ?? '';
      const n = (k: string) => Number(u.searchParams.get(k) ?? 0);
      const game = u.searchParams.has('hands') ? { hands: n('hands'), place: n('place'), okeys: n('okeys'), ...(u.searchParams.get('mail') ? { mail: { id: u.searchParams.get('mail')!, okeys: n('okeys'), cifts: n('cifts') }, cifts: n('cifts') } : {}), ...(u.searchParams.get('oyun') ? { odul: { id: u.searchParams.get('oyun')!, tur: u.searchParams.get('tur') as OyunTuru } } : {}) } : undefined;
      await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id)).gameDone(id, game);
      return new Response('ok');
    }
    if (u.pathname === '/__yerel/kpOyun') {
      const id = u.searchParams.get('id') ?? '';
      await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id)).kpOyun({ id: u.searchParams.get('hareket') ?? '', k: 'pot', kp: Number(u.searchParams.get('kp')), fis: 'Deneme' });
      return new Response('ok');
    }
    return worker.fetch(req, env);
  },
};
