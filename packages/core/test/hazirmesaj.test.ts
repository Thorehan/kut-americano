import { describe, expect, it } from 'vitest';
import {
  HAZIR,
  HAZIR_MESAJLAR,
  HazirNotice,
  HazirOp,
  HazirView,
  SocialEnv,
  accountRequest,
  applyPeerOp,
  createAccount,
  friendsRequest,
  hazirOpOf,
  hazirRequest,
  memoryAccounts,
  memoryCodes,
  newAccountCredentials,
  secretMatches,
} from '../src';

const DAY = 86_400_000;
const REF = 'ortakref0001';

async function world() {
  const accounts = memoryAccounts();
  let down = false;
  const notices: { to: string; n: HazirNotice }[] = [];
  const social: SocialEnv = {
    peer: async (id, op) => {
      if (down) throw new Error('ulaşılamadı');
      return applyPeerOp(accounts.store(id), op);
    },
    codes: memoryCodes(),
  };
  const user = async (name: string) => {
    const { id, secret } = newAccountCredentials();
    const st = accounts.store(id);
    await createAccount(st, id, secret);
    await accountRequest(st, 'put', secret, { profile: { name }, baseRev: 0, card: { name, level: 1, badges: 0, games: 1, wins: 0 } });
    return { id, secret, st };
  };
  const a = await user('Ayşe');
  const b = await user('Can');
  // davetle gelen arkadaşlık: iki tarafta aynı ref
  await applyPeerOp(a.st, { k: 'refJoin', from: b.id, ref: REF, card: null });
  await applyPeerOp(b.st, { k: 'refJoin', from: a.id, ref: REF, card: null });
  type U = typeof a;
  let now = Date.now();
  let key = 0;
  const call = (u: U, op: HazirOp, body: unknown = null) =>
    hazirRequest(u.st, u.id, u.secret, op, body, { peer: social.peer, notify: (to, n) => void notices.push({ to, n }) }, secretMatches, now);
  const send = (u: U, m = 'mac', extra: object = {}) => call(u, 'gonder', { ref: REF, m, key: `anahtar-${key++}`, ...extra });
  const view = async (u: U) => (await call(u, 'list')).body as HazirView;
  const friends = (u: U, op: 'remove' | 'block') => friendsRequest(u.st, u.id, u.secret, op, { ref: REF }, social, secretMatches);
  return { a, b, call, send, view, friends, notices, tick: (ms: number) => (now += ms), setDown: (x: boolean) => (down = x) };
}

describe('hazır mesajlar', () => {
  it('liste: kimlikler tekil, metinler dolu', () => {
    expect(new Set(HAZIR_MESAJLAR.map((x) => x.id)).size).toBe(HAZIR_MESAJLAR.length);
    expect(HAZIR_MESAJLAR.every((x) => x.text.trim())).toBe(true);
  });

  it('gider: iki tarafta görünür, alıcıda okunmamış, haber alıcıya gider; kimlik istemciye gitmez', async () => {
    const w = await world();
    expect((await w.send(w.a)).status).toBe(200);
    await Promise.resolve();
    expect((await w.view(w.a)).list).toMatchObject([{ ref: REF, m: 'mac', ben: true }]);
    const v = await w.view(w.b);
    expect(v.list).toMatchObject([{ ref: REF, m: 'mac' }]);
    expect(v.list[0].ben).toBeUndefined();
    expect(v.yeni).toEqual({ [REF]: 1 });
    expect((await w.view(w.a)).yeni).toEqual({});
    expect(w.notices).toEqual([{ to: w.b.id, n: { ref: REF, m: 'mac', at: v.list[0].at } }]);
    expect(JSON.stringify([v, w.notices[0].n])).not.toContain(w.a.id);
    await w.call(w.b, 'okundu', { ref: REF, at: v.list[0].at });
    expect((await w.view(w.b)).yeni).toEqual({});
  });

  it('gösterilenden sonra gelen mesaj okunmuş sayılmaz', async () => {
    const w = await world();
    await w.send(w.a);
    const { at } = (await w.view(w.b)).list[0];
    w.tick(1000);
    await w.send(w.a, 'geliyorum');
    await w.call(w.b, 'okundu', { ref: REF, at });
    expect((await w.view(w.b)).yeni).toEqual({ [REF]: 1 });
  });

  it('listede olmayan metin, tanınmayan arkadaş ve yanlış anahtar geri çevrilir', async () => {
    const w = await world();
    expect((await w.send(w.a, 'serbest yazı')).status).toBe(400);
    expect((await w.send(w.a, 'mac', { key: 'x' })).status).toBe(400);
    expect((await w.send(w.a, 'mac', { ref: 'yok' })).status).toBe(404);
    expect((await w.call({ ...w.a, secret: 'yanlis' }, 'list')).status).toBe(401);
    expect((await w.view(w.b)).list).toEqual([]);
  });

  it('aynı anahtar ikinci mesaj göndermez; ulaşılamayan alıcıda hata, yeniden denenince bir kez gider', async () => {
    const w = await world();
    w.setDown(true);
    expect((await w.send(w.a, 'mac', { key: 'ayni-anahtar' })).status).toBe(503);
    expect((await w.view(w.a)).list).toEqual([]);
    w.setDown(false);
    for (let i = 0; i < 2; i++) expect((await w.send(w.a, 'mac', { key: 'ayni-anahtar' })).status).toBe(200);
    expect((await w.view(w.a)).list).toHaveLength(1);
    expect((await w.view(w.b)).list).toHaveLength(1);
  });

  it('hız sınırı: dakikada ve günde', async () => {
    const w = await world();
    for (let i = 0; i < HAZIR.dakika; i++) expect((await w.send(w.a)).status).toBe(200);
    expect((await w.send(w.a)).status).toBe(429);
    w.tick(60_000);
    expect((await w.send(w.a)).status).toBe(200);
  });

  it('"mesaj alma" kapalıysa gönderene söylenir ve kayda yazılmaz', async () => {
    const w = await world();
    expect((await w.call(w.b, 'ayar', { kapali: true })).status).toBe(200);
    expect(await w.send(w.a)).toMatchObject({ status: 409, body: { reason: 'kapali' } });
    expect(await w.view(w.b)).toMatchObject({ kapali: true, list: [] });
    await w.call(w.b, 'ayar', { kapali: false });
    expect((await w.send(w.a)).status).toBe(200);
  });

  it('engelleyince iki taraftaki konuşma silinir ve yeni mesaj gitmez', async () => {
    const w = await world();
    await w.send(w.a);
    await w.friends(w.b, 'block');
    expect((await w.view(w.a)).list).toEqual([]);
    expect((await w.view(w.b)).list).toEqual([]);
    expect((await w.b.st.load())!.hazir!.list).toEqual([]);
    expect((await w.send(w.a)).status).toBe(404);
  });

  it('arkadaşın hesabı silinince konuşma ve kimliği kayıttan çıkar', async () => {
    const w = await world();
    await w.send(w.a);
    expect((await w.b.st.load())!.hazir!.list).toHaveLength(1);
    await applyPeerOp(w.b.st, { k: 'deleted', from: w.a.id, ad: 'Ayşe' });
    const rec = (await w.b.st.load())!;
    expect(rec.hazir!.list).toEqual([]);
    expect(JSON.stringify(rec)).not.toContain(w.a.id);
  });

  it('alıcı arkadaşlığı bitirmiş ama gönderen henüz bilmiyorsa yanıt olağan başarıyla aynı', async () => {
    const w = await world();
    w.setDown(true); // gönderene haber ulaşmadı
    await w.friends(w.b, 'remove');
    w.setDown(false);
    const r = await w.send(w.a);
    expect(r).toMatchObject({ status: 200, body: { ok: true } });
    await Promise.resolve();
    expect(w.notices).toEqual([]);
    expect((await w.view(w.b)).list).toEqual([]);
  });

  it('30 günden eskisi ve arkadaş başına sınırı aşan en eskiler düşer', async () => {
    const w = await world();
    for (let i = 0; i < HAZIR.arkadasMax + 3; i++) {
      w.tick(10_000);
      expect((await w.send(w.a)).status).toBe(200);
    }
    expect((await w.view(w.b)).list).toHaveLength(HAZIR.arkadasMax);
    w.tick(HAZIR.keepMs + DAY);
    expect(await w.view(w.b)).toEqual({ kapali: false, list: [], yeni: {} });
  });

  it('yollar', () => {
    expect([hazirOpOf('GET', '/v1/mesaj'), hazirOpOf('POST', '/v1/mesaj'), hazirOpOf('POST', '/v1/mesaj/okundu'), hazirOpOf('POST', '/v1/mesaj/ayar'), hazirOpOf('GET', '/v1/mesaj/ayar'), hazirOpOf('DELETE', '/v1/mesaj')]).toEqual(['list', 'gonder', 'okundu', 'ayar', null, null]);
  });
});
