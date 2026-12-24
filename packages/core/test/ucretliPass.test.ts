import { describe, expect, it } from 'vitest';
import {
  type AccountRecord,
  type Client,
  PASS,
  PASS_THEMES,
  PAID_SET_TIERS,
  type PassView,
  type PlayerCard,
  Room,
  type RoomSnapshot,
  type ServerMsg,
  type UcretliAyar,
  accountRequest,
  createAccount,
  emptyPass,
  freeReward,
  isPaidPassItem,
  memoryAccounts,
  newAccountCredentials,
  passOpOf,
  TESTER_MARK,
  ucretliAyarOf,
  ucretliCaps,
  ucretliGeriAl,
  ucretliVer,
} from '../src';

// Küt Pass'in ücretli yolu: sahiplik kaydı, ödül alma, ücretli eşya denetimi.
const JAN = Date.UTC(2027, 0, 13, 9);
const FEB = Date.UTC(2027, 1, 3, 9);
const JAN28 = Date.UTC(2028, 0, 5, 9);
const KIS = PASS_THEMES.kis;
const SET = KIS.paid.set;
const KADEME = Object.keys(PAID_SET_TIERS).map(Number);

async function hesap(ayar: UcretliAyar | null, ek: Partial<AccountRecord> = {}) {
  const accounts = memoryAccounts();
  const { id, secret } = newAccountCredentials();
  const store = accounts.store(id);
  await createAccount(store, id, secret, JAN);
  await store.save({ ...(await store.load())!, pass: { ...emptyPass(JAN), pts: PASS.tiers * PASS.step }, ...ek });
  const ask = async (op: Parameters<typeof accountRequest>[1], body: unknown = null, now = JAN, a = ayar) => {
    const r = await accountRequest(store, op, secret, body, now, undefined, undefined, undefined, null, a);
    return { status: r.status, body: r.body as Record<string, unknown> & { pass: PassView; profile: Record<string, unknown> } };
  };
  return { store, ask, rec: async () => (await store.load())!, al: (lane: string, tier: unknown, now = JAN, a = ayar) => ask('passClaim', { lane, tier }, now, a) };
}
const TESTER = { redeemed: [TESTER_MARK] };
/** Bu ayın yolu verilmiş hesap. */
async function sahip(ayar: UcretliAyar = 'acik') {
  const h = await hesap(ayar);
  await h.store.save(ucretliVer(await h.rec(), '2027-01', 'test', JAN));
  return h;
}

describe('ayar', () => {
  it('yalnız tanınan değerler açar; test kipi duyurulmaz', () => {
    expect([undefined, '', '0', 'evet', '1', 'test', 'dur'].map((v) => ucretliAyarOf({ UCRETLI_PASS: v }))).toEqual([null, null, null, null, 'acik', 'test', 'dur']);
    expect([null, 'test', 'acik', 'dur'].map((a) => ucretliCaps(a as UcretliAyar | null).length)).toEqual([0, 0, 1, 1]);
    expect([passOpOf('POST', '/v1/pass/test'), passOpOf('POST', '/v1/pass/test', true), passOpOf('GET', '/v1/pass/test', true)]).toEqual([null, 'passTest', null]);
  });

  it('kapalı: kaydı olan hesapta bile alan, ödül ve denetim yok', async () => {
    const h = await sahip();
    const profile = { name: 'Ada', ownedThemes: [SET.rack], rackTheme: SET.rack };
    expect((await h.ask('get', null, JAN, null)).body.pass).not.toHaveProperty('paid');
    expect(await h.al('paid', 3, JAN, null)).toMatchObject({ status: 403, body: { error: 'Pass yolu yakında.' } });
    expect((await h.ask('passTest', { op: 'ver' }, JAN, null)).status).toBe(404);
    expect((await h.ask('put', { profile, baseRev: 0 }, JAN, null)).status).toBe(200);
    expect((await h.ask('get', null, JAN, null)).body.profile).toEqual(profile);
    expect((await h.ask('tester', null, JAN, null)).body).not.toHaveProperty('ucretli');
  });

  it('test kipi yalnız test oyuncusuna; dur kipi yalnız kaydı olana görünür', async () => {
    expect((await (await hesap('test')).ask('get')).body.pass).not.toHaveProperty('paid');
    expect((await (await hesap('test', TESTER)).ask('get')).body.pass.paid).toEqual({ sahip: false, claimed: [], tiers: KADEME });
    expect((await (await hesap('dur')).ask('get')).body.pass).not.toHaveProperty('paid');
    const h = await sahip('dur');
    expect((await h.ask('get')).body.pass.paid?.sahip).toBe(true);
    expect((await h.al('paid', 3)).status).toBe(200);
  });

  it('pass olmayan ayda alan yok, ödül yok', async () => {
    const h = await sahip();
    expect((await h.ask('get', null, FEB)).body.pass).not.toHaveProperty('paid');
    expect((await h.al('paid', 3, FEB)).status).toBe(404);
  });
});

describe('ödül alma', () => {
  // Kullanıcı kararı: ücretli Pass sahibi ücretsiz yolun bütün ödüllerini de alır; iki yol birbirini kapatmaz.
  it.each([['önce ücretsiz', ['free', 'paid']], ['önce ücretli', ['paid', 'free']]])('aynı kademede iki ödül de birer kez alınır (%s)', async (_, sira) => {
    const h = await sahip();
    for (const tier of KADEME)
      for (const lane of sira) {
        const r = await h.al(lane, tier);
        expect(r.status, `${lane} ${tier}`).toBe(200);
        expect(r.body).not.toHaveProperty('already');
        expect(r.body.reward).toMatchObject(lane === 'free' ? freeReward(KIS, tier) : { kind: 'paid', item: SET[PAID_SET_TIERS[tier]] });
        expect((await h.al(lane, tier)).body.already, `${lane} ${tier} ikinci kez`).toBe(true);
      }
    const rec = await h.rec();
    expect(rec.pass?.claimed).toEqual(KADEME);
    expect(rec.paidPass?.['2027-01'].al).toEqual(KADEME);
    expect(rec.passItems).toEqual(expect.arrayContaining(Object.values(SET)));
    expect(new Set(rec.passItems).size).toBe(rec.passItems?.length);
  });

  it('kaydı olmayan alamaz; ulaşılmamış, içeriği olmayan ve geçersiz kademe hiçbir şey yazmaz', async () => {
    const yok = await hesap('acik');
    expect((await yok.al('paid', 3)).status).toBe(403);
    const h = await sahip();
    await h.store.save({ ...(await h.rec()), pass: { ...emptyPass(JAN), pts: 3 * PASS.step } });
    const once = JSON.stringify(await h.rec());
    expect((await h.al('paid', 9)).status).toBe(403);
    expect((await h.al('paid', 1)).status).toBe(409);
    for (const t of [0, 31, 3.5, '3', null, undefined]) expect([400, 409], String(t)).toContain((await h.al('paid', t)).status);
    expect(JSON.stringify(await h.rec())).toBe(once);
    expect((await h.al('paid', 3)).status).toBe(200);
  });

  it('ay dönünce yol kapanır, kazanılan eşya kalır; yeni ay yeni kayıt ister', async () => {
    const h = await sahip();
    await h.al('paid', 3);
    await h.store.save({ ...(await h.rec()), pass: { ...emptyPass(JAN28), pts: PASS.tiers * PASS.step } });
    const v = (await h.ask('get', null, JAN28)).body.pass;
    expect(v.paid).toEqual({ sahip: false, claimed: [], tiers: KADEME });
    expect(v.items).toContain(SET.tile);
    expect((await h.al('paid', 3, JAN28)).status).toBe(403);
  });
});

describe('verme ve geri alma', () => {
  it('ikinci kez verme alınanları sıfırlamaz', async () => {
    const h = await sahip();
    await h.al('paid', 3);
    const rec = await h.rec();
    expect(ucretliVer(rec, '2027-01', 'test', JAN + 1)).toBe(rec);
  });

  it('geri alma yalnız o ayın ücretli eşyalarını kaldırır; başka ayda da kazanılan kalır', async () => {
    const h = await sahip();
    await h.al('paid', 3);
    await h.al('paid', 9);
    await h.al('free', 6);
    let rec = ucretliVer(await h.rec(), '2028-01', 'test', JAN28);
    rec = { ...rec, paidPass: { ...rec.paidPass, '2028-01': { ...rec.paidPass!['2028-01'], al: [3] } } };
    const sonra = ucretliGeriAl(rec, '2027-01', JAN28);
    expect(sonra.passItems?.slice().sort()).toEqual([KIS.set.tile, SET.tile].sort());
    expect(ucretliGeriAl(sonra, '2028-01', JAN28).passItems).toEqual([KIS.set.tile]);
    expect(ucretliGeriAl(sonra, '2027-01', JAN28)).toBe(sonra);
    expect(sonra.pass).toEqual(rec.pass);
  });

  it('test aracı: yalnız test oyuncusu; verir, geri alır, yeniden verince baştan başlar', async () => {
    expect((await (await hesap('acik')).ask('passTest', { op: 'ver' })).status).toBe(403);
    expect((await (await hesap('test')).ask('passTest', { op: 'ver' })).status).toBe(404);
    const h = await hesap('test', TESTER);
    expect((await h.ask('passTest', { op: 'ver' })).body.pass.paid?.sahip).toBe(true);
    await h.al('paid', 3);
    const geri = (await h.ask('passTest', { op: 'geri' })).body.pass;
    expect([geri.paid?.sahip, geri.items]).toEqual([false, []]);
    expect((await h.al('paid', 3)).status).toBe(403);
    expect((await h.ask('passTest', { op: 'ver' })).body.pass.paid).toMatchObject({ sahip: true, claimed: [] });
    expect((await h.ask('passTest', { op: 'baska' })).status).toBe(400);
  });
});

describe('profildeki ücretli eşya', () => {
  const TAKILI = { tileTheme: SET.tile, backTheme: SET.back, rackTheme: SET.rack, feltTheme: SET.felt, frame: SET.frame };
  const sahte = { name: 'Ada', kp: 5, ownedThemes: ['felt-gece', ...Object.values(SET)], ...TAKILI };
  const temiz = { name: 'Ada', kp: 5, ownedThemes: ['felt-gece'], tileTheme: 'tile-klasik', backTheme: 'back-cini', rackTheme: 'rack-ceviz', feltTheme: 'felt-yesil', frame: 'frame-yok' };

  it('kaydı olmayanda yazarken ve okurken düşer, takılı olan ücretsize döner, başka alana dokunulmaz', async () => {
    const h = await hesap('acik');
    await h.ask('put', { profile: sahte, baseRev: 0 });
    expect((await h.rec()).profile).toEqual(temiz);
    // özellik açılmadan önce yazılmış profil de temiz okunur
    await h.store.save({ ...(await h.rec()), profile: sahte });
    expect((await h.ask('get')).body.profile).toEqual(temiz);
    expect((await h.ask('put', { profile: sahte, baseRev: -1 })).body.profile).toEqual(temiz);
  });

  it('kazanan hesapta kalır; yalnız kazanılmayan düşer; ücretsiz ay eşyasına dokunulmaz', async () => {
    const h = await sahip();
    await h.al('paid', 3);
    await h.ask('put', { profile: { ...sahte, ownedThemes: [KIS.set.rack, SET.tile, SET.back] }, baseRev: 0 });
    expect((await h.rec()).profile).toMatchObject({ ownedThemes: [KIS.set.rack, SET.tile], tileTheme: SET.tile, backTheme: 'back-cini' });
  });

  it('bozuk ya da eksik alanlı profil hata vermez; test oyuncusunun açtıkları kalır', async () => {
    const h = await hesap('acik');
    for (const profile of [{}, { ownedThemes: 'x' }, { ownedThemes: [1, null], frame: 7 }]) {
      expect((await h.ask('put', { profile, baseRev: 99 })).status).toBe(200);
      expect((await h.rec()).profile).toEqual(profile);
    }
    const t = await hesap('acik', TESTER);
    await t.ask('put', { profile: sahte, baseRev: 0 });
    expect((await t.rec()).profile).toEqual(sahte);
  });
});

describe('masadaki oyuncu kartı', () => {
  class C implements Client {
    msgs: ServerMsg[] = [];
    send(m: ServerMsg) {
      this.msgs.push(m);
    }
    close() {}
    kart(): PlayerCard | undefined {
      const m = this.msgs.filter((x) => x.t === 'state').at(-1) as Extract<ServerMsg, { t: 'state' }>;
      return m.view.players[0].card;
    }
  }
  const card = { level: 3, badges: 1, games: 5, wins: 2, rack: SET.rack, frame: SET.frame, tile: 'tile-gece', back: SET.back, felt: SET.felt };
  const T = { scale: 0.001, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };
  const kur = (denetim: boolean) => {
    const room = new Room('KART', 'solo', 'classic', T);
    room.ucretliDenetim = denetim;
    const c = new C();
    room.join(c, 'Ada', { card });
    return { room, c, id: newAccountCredentials().id };
  };

  it('denetim kapalıyken kart olduğu gibi', () => {
    const { room, c } = kur(false);
    room.start();
    expect(c.kart()).toEqual(card);
    expect(room.game!.state.masa).toEqual({ cuha: SET.felt });
    expect(room.snapshot().seats[0]).not.toHaveProperty('ucretli', expect.anything());
    room.dispose();
  });

  it('doğrulanmamış oyuncuda ücretli eşya görünmez; doğrulanınca yalnız kazandıkları görünür', () => {
    const { room, c, id } = kur(true);
    room.start();
    expect(c.kart()).toEqual({ level: 3, badges: 1, games: 5, wins: 2, tile: 'tile-gece' });
    expect(room.game!.state.masa).toBeUndefined();
    room.markAccount(c, { id, ucretli: [SET.rack] });
    expect(c.kart()).toEqual({ level: 3, badges: 1, games: 5, wins: 2, tile: 'tile-gece', rack: SET.rack });
    room.dispose();
  });

  it('kayıttan dönen odada hak durur; hakkı olmayana dönüş vermez', () => {
    const { room, c, id } = kur(true);
    room.markAccount(c, { id, ucretli: [SET.felt] });
    const snap = JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot;
    room.dispose();
    const back = Room.restore(snap, T)!;
    back.ucretliDenetim = true;
    back.start();
    const k = back.game!.state.players[0].card!;
    expect(Object.values(k).filter((x) => typeof x === 'string' && isPaidPassItem(x))).toEqual([SET.felt]);
    expect(back.game!.state.masa).toEqual({ cuha: SET.felt });
    back.dispose();
  });
});
