// YALNIZ YEREL workerd denemesi (günlük oyun sayıları; test-local-oyunsayi.mjs). Yayına girmez: wrangler.jsonc'nin girişi
// src/index.ts. Farkı: /__yerel/sayi uçları hesabı kayıtlı sayar, oyun sonu bildirimini elle yollar, satırı eskitir ve
// hesabın kurulu alarmını öne çeker; alarmın yaptığı iş yayındakiyle aynıdır.
import { type AccountRecord, trDayNum } from '@kut/core';
import worker, { AccountDO as Asil, type Env } from './src/index';

export { MatchmakerDO, PresenceDO, RoomDO } from './src/index';

export class AccountDO extends Asil {
  private async kayit(): Promise<[string, AccountRecord]> {
    for (const [k, v] of await this.ctx.storage.list<AccountRecord>()) if (v && typeof v === 'object' && 'secretHash' in v) return [k, v];
    throw new Error('kayıt yok');
  }
  async sayiKayitli() {
    const [k, r] = await this.kayit();
    await this.ctx.storage.put(k, { ...r, auth: { ids: [{ p: 'google', sub: 'yerel' }], sessions: [] } });
  }
  async sayiBak() {
    return { sayi: (await this.kayit())[1].oyunSayi ?? null, alarm: await this.ctx.storage.getAlarm() };
  }
  /** Satırları `gun` gün geriye alır, alarmı hemen çalıştırır. */
  async sayiEskit(gun: number) {
    const [k, r] = await this.kayit();
    const s = r.oyunSayi!;
    await this.ctx.storage.put(k, { ...r, oyunSayi: { ...s, gun: [...s.gun.map((x) => ({ ...x, g: x.g - gun })), { g: trDayNum(Date.now()) - 2, mac: 1 }] } });
    await this.ctx.storage.setAlarm(Date.now() + 200);
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/__yerel/sayi/')) return worker.fetch(req, env);
    const id = u.searchParams.get('id') ?? '';
    const h = env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id)) as unknown as DurableObjectStub<AccountDO>;
    const t = { tur: 9, dolan: 1, kopuk: 0 };
    const ne = u.pathname.slice('/__yerel/sayi/'.length);
    if (ne === 'kayitli') await h.sayiKayitli();
    if (ne === 'bitti') await h.gameDone(id, { hands: 5, place: 1, okeys: 0, sayi: { id: u.searchParams.get('mac')!, galip: true, ...t } });
    if (ne === 'cikti') await h.sayiCikis({ id: u.searchParams.get('mac')!, ilkEl: true, ...t });
    if (ne === 'eskit') await h.sayiEskit(Number(u.searchParams.get('gun')));
    if (ne === 'oku') return Response.json(await h.kutuPeek(u.searchParams.get('sayilar') === '1'));
    return Response.json(await h.sayiBak());
  },
};
