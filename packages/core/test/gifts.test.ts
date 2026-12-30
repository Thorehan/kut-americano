import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAP_GIFT, CAP_GIFT_PREF, Client, GIFTS, Room, SERVER_CAPS, ServerMsg, accountRequest, createAccount, giftCharge, memoryAccounts, newAccountCredentials } from '../src';

// Hediyeler: gönderenin KP'si hesapta düşer, alıcıya KP gitmez, masaya yayınlanır; kapatma ayarı; eski istemci.
class C implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  of<T extends ServerMsg['t']>(t: T) {
    return this.msgs.filter((m): m is Extract<ServerMsg, { t: T }> => m.t === t);
  }
}
const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000 };
const tick = () => new Promise((r) => setTimeout(r, 0));

const YENI = [CAP_GIFT, CAP_GIFT_PREF.acik];

async function world(kp = 1000, caps: string[][] = [YENI, YENI, YENI]) {
  const accounts = memoryAccounts();
  const room = new Room('HEDY', 'solo', 'classic', T);
  room.onGiftCharge = (acct, key, n) => giftCharge(accounts.store(acct), key, n, Date.now());
  const cs = caps.map(() => new C());
  const accs: { id: string; secret: string }[] = [];
  for (let i = 0; i < cs.length; i++) {
    room.join(cs[i], ['Ali', 'Banu', 'Can'][i], { caps: caps[i] } as never);
    const cr = newAccountCredentials();
    await createAccount(accounts.store(cr.id), cr.id, cr.secret);
    await accountRequest(accounts.store(cr.id), 'put', cr.secret, { profile: { kp }, baseRev: 0 });
    room.markAccount(cs[i], { id: cr.id });
    accs.push(cr);
  }
  room.start();
  const prof = async (i: number) => (await accountRequest(accounts.store(accs[i].id), 'get', accs[i].secret, null)).body as { profile: { kp: number }; rev: number; giftDebits?: { key: string; kp: number }[] };
  return { room, cs, accounts, accs, prof };
}

describe('hediye listesi ve yetenek', () => {
  it('onaylı liste ve fiyatlar', () => {
    expect(GIFTS.map((g) => `${g.name} ${g.kp}`)).toEqual(['Çay 20', 'Simit 30', 'Lokum 40', 'Türk Kahvesi 50', 'Gül 150', 'Lale Demeti 200', 'Oyuncak Ayı 250', 'Hediye Paketi 600', 'Nazar Boncuğu 800', 'Altın Okey 1000', 'Gümüş Semaver 2500', 'Uçan Halı 4000']);
    expect(SERVER_CAPS).toContain('hediye');
  });
});

describe('masada hediye', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  it('gönderilir: herkese yayın, gönderene ödeme, KP hesapta borç; alıcıya KP gitmez', async () => {
    const { room, cs, prof } = await world();
    room.handle(cs[0], { t: 'gift', to: 1, id: 'gul' });
    await tick();
    expect(cs[0].of('giftPaid')).toEqual([expect.objectContaining({ id: 'gul', kp: 150 })]);
    expect(cs[0].of('gift')).toEqual([{ t: 'gift', from: 0, to: 1, id: 'gul' }]);
    expect(cs[1].of('gift')).toEqual([{ t: 'gift', from: 3, to: 0, id: 'gul' }]); // alıcının görünümünde
    expect(cs[2].of('gift')).toHaveLength(1);
    const p = await prof(0);
    expect(p.giftDebits).toEqual([{ key: cs[0].of('giftPaid')[0].key, kp: 150 }]);
    expect((await prof(1)).profile.kp).toBe(1000);
    expect((await prof(1)).giftDebits).toBeUndefined();
    room.dispose();
  });

  it('istemci düşüp anahtarı yazınca borç kapanır; bakiye yetmezse ret, KP düşmez', async () => {
    const { room, cs, accounts, accs, prof } = await world(300);
    room.handle(cs[0], { t: 'gift', to: 1, id: 'ayi' }); // 250
    await tick();
    const key = cs[0].of('giftPaid')[0].key;
    // bildirimi henüz uygulamadan ikinci: kayıtlı 300 − açık 250 = 50 < 150
    vi.setSystemTime(Date.now() + 2000);
    room.handle(cs[0], { t: 'gift', to: 2, id: 'gul' });
    await tick();
    expect(cs[0].of('giftNo')).toEqual([{ t: 'giftNo', id: 'gul', to: 2, reason: 'kp' }]);
    expect(cs[0].of('gift')).toHaveLength(1);
    const st = accounts.store(accs[0].id);
    const put = await accountRequest(st, 'put', accs[0].secret, { profile: { kp: 50, giftsDone: [key] }, baseRev: (await prof(0)).rev });
    expect(put.status).toBe(200);
    expect((await prof(0)).giftDebits).toBeUndefined();
    room.handle(cs[0], { t: 'gift', to: 2, id: 'kahve' }); // 50 = 50
    await tick();
    expect(cs[0].of('giftPaid')).toHaveLength(2);
    room.dispose();
  });

  it('"Hediyeleri kapat": gönderene kabul etmiyor, KP düşmez; açınca gider', async () => {
    const { room, cs, prof } = await world();
    room.handle(cs[1], { t: 'giftPref', off: true });
    room.handle(cs[0], { t: 'gift', to: 1, id: 'cay' });
    await tick();
    expect(cs[0].of('giftNo')).toEqual([{ t: 'giftNo', id: 'cay', to: 1, reason: 'kapali' }]);
    expect(cs[1].of('gift')).toHaveLength(0);
    expect((await prof(0)).giftDebits).toBeUndefined();
    room.handle(cs[1], { t: 'giftPref', off: false });
    room.handle(cs[0], { t: 'gift', to: 1, id: 'cay' });
    await tick();
    expect(cs[1].of('gift')).toHaveLength(1);
    room.dispose();
  });

  it('eski istemci: hediye iletisi gitmez, ona gönderilemez, kendisi gönderemez', async () => {
    const { room, cs, prof } = await world(1000, [YENI, [], YENI]);
    room.handle(cs[0], { t: 'gift', to: 1, id: 'cay' });
    room.handle(cs[1], { t: 'gift', to: 1, id: 'cay' });
    room.handle(cs[0], { t: 'gift', to: 2, id: 'simit' });
    await tick();
    expect(cs[0].of('giftNo').map((m) => m.reason)).toEqual(['kapali']);
    expect(cs[1].msgs.some((m) => String(m.t).startsWith('gift'))).toBe(false);
    expect(cs[2].of('gift')).toHaveLength(1);
    expect((await prof(1)).giftDebits).toBeUndefined();
    room.dispose();
  });

  it('bota gönderilir (koltuk 3); hesapsız koltuk gönderemez; geçersizler yok sayılır', async () => {
    const { room, cs } = await world();
    room.handle(cs[0], { t: 'gift', to: 3, id: 'lokum' });
    await tick();
    expect(cs[0].of('gift')).toEqual([{ t: 'gift', from: 0, to: 3, id: 'lokum' }]);
    const n = cs[0].msgs.length;
    for (const m of [{ to: 0, id: 'cay' }, { to: 4, id: 'cay' }, { to: 1, id: 'yok' }, { to: 1.5, id: 'cay' }]) room.handle(cs[0], { t: 'gift', ...m } as never);
    await tick();
    expect(cs[0].msgs.length).toBe(n);
    const bare = new Room('HSZZ', 'solo', 'classic', T);
    bare.onGiftCharge = async () => 'ok';
    const a = new C();
    bare.join(a, 'Ali', { caps: [CAP_GIFT] } as never);
    bare.start();
    bare.handle(a, { t: 'gift', to: 1, id: 'cay' });
    await tick();
    expect(a.of('giftNo').map((m) => m.reason)).toEqual(['hesap']);
    bare.dispose();
    room.dispose();
  });

  it('taban koruması: aynı anda tek bekleyen, 10 sn de en çok 10 (görünmez); sayı sınırı yok', async () => {
    const { room, cs } = await world(100_000);
    room.handle(cs[0], { t: 'gift', to: 1, id: 'cay' });
    room.handle(cs[0], { t: 'gift', to: 1, id: 'cay' }); // ilki beklerken
    await tick();
    expect(cs[0].of('giftNo').map((m) => m.reason)).toEqual(['bekle']);
    for (let i = 0; i < 12; i++) {
      room.handle(cs[0], { t: 'gift', to: 2, id: 'cay' });
      await tick();
    }
    expect(cs[0].of('giftPaid')).toHaveLength(10); // pencerede 10 (bekleyen sırada gelen sayılmaz)
    vi.setSystemTime(Date.now() + 11_000);
    for (let i = 0; i < 5; i++) {
      room.handle(cs[0], { t: 'gift', to: 2, id: 'cay' });
      await tick();
    }
    expect(cs[0].of('giftPaid')).toHaveLength(15);
    room.dispose();
  });

  it('aynı anahtar iki kez düşmez', async () => {
    const { accounts, accs, prof } = await world(100);
    const st = accounts.store(accs[0].id);
    expect(await giftCharge(st, 'HEDY:x', 60, Date.now())).toBe('ok');
    expect(await giftCharge(st, 'HEDY:x', 60, Date.now())).toBe('ok');
    expect((await prof(0)).giftDebits).toEqual([{ key: 'HEDY:x', kp: 60 }]);
    expect(await giftCharge(st, 'HEDY:y', 60, Date.now())).toBe('kp');
  });
});
