import { describe, expect, it } from 'vitest';
import {
  type AccountRecord,
  type Client,
  PASS,
  PASS_THEMES,
  BOT_RACKS,
  EMOTES,
  PAID_ITEMS,
  PAID_SET_TIERS,
  PARCA_ESYA,
  PASS_YUZLERI,
  PROFIL_RESIMLERI,
  cleanAvatar,
  cleanBackId,
  cleanFeltId,
  cleanFrameId,
  ifadeAcik,
  cleanRackId,
  cleanTileId,
  themeItems,
  yuzAcik,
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
  ucretliKart,
  ucretliKademeler,
  ucretliOdul,
  ucretliVer,
} from '../src';

// Küt Pass'in ücretli yolu: sahiplik kaydı, ödül alma, ücretli eşya denetimi.
const JAN = Date.UTC(2027, 0, 13, 9);
const FEB = Date.UTC(2027, 1, 3, 9);
const MART = Date.UTC(2027, 2, 3, 9);
const JAN28 = Date.UTC(2028, 0, 5, 9);
const KIS = PASS_THEMES.kis;
const SET = KIS.paid.set;
const SET_KADEME = Object.keys(PAID_SET_TIERS).map(Number);
const KADEME = ucretliKademeler(KIS);
const ANA = KIS.paid.ana!;
/** Kış Sarayı'nın bütün eşyaları (öbür ayların eşyaları PAID_ITEMS'te ayrıca durur). */
const KIS_ESYA = [...Object.values(SET), ...Object.values(KIS.paid.sozler!).map((e) => `emote-${e}`), ...Object.values(KIS.paid.esyalar!), ANA.item];
const BOS_ANA = { urun: ANA.item, parca: [] };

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
    expect((await (await hesap('test', TESTER)).ask('get')).body.pass.paid).toEqual({ sahip: false, claimed: [], tiers: KADEME, ana: BOS_ANA });
    expect((await (await hesap('dur')).ask('get')).body.pass).not.toHaveProperty('paid');
    const h = await sahip('dur');
    expect((await h.ask('get')).body.pass.paid?.sahip).toBe(true);
    expect((await h.al('paid', 3)).status).toBe(200);
  });

  it('pass olmayan ayda alan yok, ödül yok', async () => {
    const h = await sahip();
    expect((await h.ask('get', null, MART)).body.pass).not.toHaveProperty('paid');
    expect((await h.al('paid', 3, MART)).status).toBe(404);
  });

  it('Ocak yolu Şubat yolunu açmaz; Şubat kendi eşyalarını verir, Ocak eşyaları kalır', async () => {
    const CEMRE = PASS_THEMES.cemre;
    const h = await sahip();
    await h.al('paid', 3);
    expect((await h.ask('get', null, FEB)).body.pass).toMatchObject({ m: '2027-02', theme: 'cemre', claimed: [], paid: { sahip: false, claimed: [], ana: { urun: CEMRE.paid.ana!.item, parca: [] } } });
    expect((await h.al('paid', 3, FEB)).status).toBe(403);
    const rec = await h.rec();
    await h.store.save(ucretliVer({ ...rec, pass: { ...emptyPass(FEB), pts: PASS.tiers * PASS.step } }, '2027-02', 'test', FEB));
    for (const t of KADEME) expect((await h.al('paid', t, FEB)).status, `kademe ${t}`).toBe(200);
    expect((await h.rec()).passItems).toEqual(expect.arrayContaining([SET.tile, ...Object.values(CEMRE.paid.set), CEMRE.paid.ana!.item]));
    expect((await h.rec()).passItems).not.toContain(ANA.item);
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
        expect(r.body.reward).toMatchObject(lane === 'free' ? freeReward(KIS, tier) : ucretliOdul(KIS, tier)!);
        expect((await h.al(lane, tier)).body.already, `${lane} ${tier} ikinci kez`).toBe(true);
      }
    const rec = await h.rec();
    expect(rec.pass?.claimed).toEqual(KADEME);
    expect(rec.paidPass?.['2027-01'].al).toEqual(KADEME);
    expect(rec.passItems!.filter(isPaidPassItem).sort()).toEqual([...KIS_ESYA].sort());
    expect(new Set(rec.passItems).size).toBe(rec.passItems?.length);
  });

  it('kaydı olmayan alamaz; ulaşılmamış ve geçersiz kademe hiçbir şey yazmaz', async () => {
    const yok = await hesap('acik');
    expect((await yok.al('paid', 3)).status).toBe(403);
    const h = await sahip();
    await h.store.save({ ...(await h.rec()), pass: { ...emptyPass(JAN), pts: 3 * PASS.step } });
    const once = JSON.stringify(await h.rec());
    expect((await h.al('paid', 9)).status).toBe(403);
    for (const t of [0, 31, 3.5, '3', null, undefined]) expect([400, 409], String(t)).toContain((await h.al('paid', t)).status);
    expect(JSON.stringify(await h.rec())).toBe(once);
    expect((await h.al('paid', 3)).status).toBe(200);
  });

  it('ay dönünce yol kapanır, kazanılan eşya kalır; yeni ay yeni kayıt ister', async () => {
    const h = await sahip();
    await h.al('paid', 3);
    await h.store.save({ ...(await h.rec()), pass: { ...emptyPass(JAN28), pts: PASS.tiers * PASS.step } });
    const v = (await h.ask('get', null, JAN28)).body.pass;
    expect(v.paid).toEqual({ sahip: false, claimed: [], tiers: KADEME, ana: BOS_ANA });
    expect(v.items).toContain(SET.tile);
    expect((await h.al('paid', 3, JAN28)).status).toBe(403);
  });
});

describe('ödül tablosu ve ana ürün', () => {
  it('tablo: set, altı söz, on iki set dışı eşya, yedi ana parça; otuz kademe dolu, her eşya bir kez, bot ve parça kutusu dışında', () => {
    const oduller = KADEME.map((t) => ucretliOdul(KIS, t)!);
    expect(KADEME).toEqual(Array.from({ length: PASS.tiers }, (_, i) => i + 1));
    for (const t of SET_KADEME) expect(ucretliOdul(KIS, t)).toMatchObject({ tur: 'set', item: SET[PAID_SET_TIERS[t]] });
    expect(oduller.flatMap((r) => (r.no ? [r.no] : []))).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const esya = oduller.flatMap((r) => (r.item ? [r.item] : []));
    expect([...esya, ANA.item].sort()).toEqual([...KIS_ESYA].sort());
    expect(KIS_ESYA.every(isPaidPassItem)).toBe(true);
    for (const r of oduller.filter((x) => x.tur === 'soz')) expect(EMOTES.find((e) => e.id === r.emote)).toMatchObject({ kind: 'say', pass: true });
    expect([5, 6, 14, 26].map((t) => ucretliOdul(KIS, t))).toEqual([
      { kind: 'paid', tur: 'cerceve', label: 'Çerçeve', item: 'frame-kis-cam' },
      { kind: 'paid', tur: 'ifade', label: 'Ay ifadesi', item: 'emote-usuyen', emote: 'usuyen' },
      { kind: 'paid', tur: 'arka', label: 'Taş arkası', item: 'back-kis-ayaz' },
      { kind: 'paid', tur: 'masa', label: 'Masa', item: 'felt-kis-gol' },
    ]);
    const say = (tur: string) => oduller.filter((r) => r.tur === tur).map((r) => r.item!);
    expect(['yuz', 'cerceve', 'arka', 'masa', 'ifade'].map((t) => say(t).length)).toEqual([1, 6, 2, 1, 2]);
    // sunucunun kimlik listeleri hepsini tanır
    expect(say('cerceve').map(cleanFrameId)).toEqual(say('cerceve'));
    expect(say('arka').map(cleanBackId)).toEqual(say('arka'));
    expect(say('masa').map(cleanFeltId)).toEqual(say('masa'));
    for (const r of oduller.filter((x) => x.tur === 'ifade')) expect(EMOTES.find((e) => e.id === r.emote)).toMatchObject({ kind: 'emoji', pass: true });
    expect([cleanRackId(ANA.item), (BOT_RACKS as readonly string[]).includes(ANA.item)]).toEqual([ANA.item, false]);
    expect([...PAID_ITEMS].some((id) => id in PARCA_ESYA)).toBe(false);
  });

  it('ürün yalnız yedinci parçada, aynı yazmada girer; tekrar istek değiştirmez', async () => {
    const h = await sahip();
    for (const [i, t] of ANA.tiers.entries()) {
      const { body } = await h.al('paid', t);
      const son = i === 6;
      expect(body.reward).toEqual({ kind: 'paid', tur: 'ana', label: 'Ana parça', no: i + 1, urun: ANA.item, ...(son ? { tamam: true } : {}) });
      expect(body.pass.paid!.ana!.parca).toHaveLength(i + 1);
      expect(body.pass.items.includes(ANA.item)).toBe(son);
    }
    const rec = await h.rec();
    expect((await h.al('paid', 28)).body).toMatchObject({ already: true, reward: { tamam: true } });
    expect(await h.rec()).toBe(rec);
  });

  it('yarım kalan parçalar tema dönünce sürer; yolu olmayan ayda da görünür; iade ürünü ve o ayın parçalarını düşürür', async () => {
    const h = await sahip();
    for (const t of ANA.tiers.slice(0, 5)) await h.al('paid', t);
    await h.store.save({ ...(await h.rec()), pass: { ...emptyPass(JAN28), pts: PASS.tiers * PASS.step } });
    expect((await h.ask('get', null, JAN28)).body.pass.paid).toMatchObject({ sahip: false, ana: { parca: [1, 2, 3, 4, 5] } });
    await h.store.save(ucretliVer(await h.rec(), '2028-01', 'test', JAN28));
    await h.al('paid', 4, JAN28); // aynı parça iki kez sayılmaz
    await h.al('paid', 24, JAN28);
    expect((await h.rec()).passItems ?? []).not.toContain(ANA.item);
    expect((await h.al('paid', 28, JAN28)).body.pass.items).toContain(ANA.item);
    const iade = ucretliGeriAl(await h.rec(), '2027-01', 'test', JAN28);
    expect(iade.passItems).toEqual([]);
    await h.store.save(iade);
    expect((await h.ask('get', null, JAN28)).body.pass.paid!.ana!.parca).toEqual([1, 6, 7]);
  });
});

describe('verme ve geri alma', () => {
  it('geri alma yalnız kendi kaynağının kaydına dokunur; test aracı bileti kaldıramaz', async () => {
    const h = await hesap('test', TESTER);
    const rec = ucretliVer(await h.rec(), '2027-01', 'bilet', JAN);
    expect(ucretliGeriAl(rec, '2027-01', 'test', JAN)).toBe(rec);
    await h.store.save(rec);
    expect((await h.ask('passTest', { op: 'geri' })).status).toBe(409);
    expect(await h.rec()).toBe(rec);
    expect(ucretliGeriAl(rec, '2027-01', 'bilet', JAN).paidPass?.['2027-01'].iade).toBe(JAN);
  });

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
    const sonra = ucretliGeriAl(rec, '2027-01', 'test', JAN28);
    expect(sonra.passItems?.slice().sort()).toEqual([KIS.set.tile, SET.tile].sort());
    expect(ucretliGeriAl(sonra, '2028-01', 'test', JAN28).passItems).toEqual([KIS.set.tile]);
    expect(ucretliGeriAl(sonra, '2027-01', 'test', JAN28)).toBe(sonra);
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

it('her ay: otuz kademe dolu, kimlikler sunucu listelerinde, hiçbir eşya iki yerde ya da iki ayda değil', () => {
  const taninir = (id: string) => (id.startsWith('emote-') ? !!EMOTES.find((e) => e.id === id.slice(6))?.pass : id in PASS_YUZLERI || !!(cleanTileId(id) ?? cleanBackId(id) ?? cleanRackId(id) ?? cleanFeltId(id) ?? cleanFrameId(id)));
  const hepsi: string[] = [];
  for (const t of Object.values(PASS_THEMES)) {
    expect(ucretliKademeler(t), t.id).toHaveLength(PASS.tiers);
    const { sozler, esyalar, ana } = t.paid;
    // bir kademeye iki içerik yazılmamış
    const kademeler = [...Object.keys(PAID_SET_TIERS), ...Object.keys(sozler ?? {}), ...Object.keys(esyalar ?? {}), ...(ana?.tiers ?? [])].map(Number);
    expect([kademeler.length, new Set(kademeler).size], t.id).toEqual([PASS.tiers, PASS.tiers]);
    const ucretli = ucretliKademeler(t).flatMap((n) => ucretliOdul(t, n)!.item ?? []);
    // ücretsiz yolun tablosundaki her şey bir kademeden gerçekten çıkıyor
    const ucretsiz = ucretliKademeler(t).flatMap((n) => {
      const r = freeReward(t, n);
      return r.kind === 'kp' ? [r.soz?.item ?? [], r.ek?.item ?? []].flat() : (r.item ?? []);
    });
    expect([...ucretsiz].sort(), t.id).toEqual([...themeItems(t)].sort());
    expect((t.kutu ?? []).every((n) => { const r = freeReward(t, n); return r.kind === 'kp' && !r.soz && !r.ek; }), t.id).toBe(true);
    hepsi.push(...ucretsiz, ...ucretli, ana!.item);
  }
  expect(hepsi.filter((id) => !taninir(id))).toEqual([]);
  expect(new Set(hepsi).size).toBe(hepsi.length);
  expect(hepsi.filter((id) => id in PARCA_ESYA || (BOT_RACKS as readonly string[]).includes(id))).toEqual([]);
});

it('test yetkisi kalkınca yalnız kazanılmış ücretli eşya kalır', async () => {
  const h = await hesap('acik', TESTER);
  await h.ask('passTest', { op: 'ver' });
  await h.al('paid', 3);
  await h.al('paid', 2);
  await h.ask('put', { profile: { name: 'Ada', ownedThemes: ['felt-gece', ...PAID_ITEMS], rackTheme: ANA.item, tileTheme: SET.tile }, baseRev: 0 });
  await h.store.save({ ...(await h.rec()), redeemed: [], testerRevoked: { at: JAN } });
  expect((await h.ask('get')).body.profile).toEqual({ name: 'Ada', ownedThemes: ['felt-gece', SET.tile, 'emote-saraya'], rackTheme: 'rack-ceviz', tileTheme: SET.tile });
});

it('set dışı taş arkası, masa, çerçeve ve ifade: hakkı olmayanda düşer, kazananda kalır', async () => {
  const takili = { backTheme: 'back-kis-yildiz', feltTheme: 'felt-kis-gol', frame: 'frame-kis-pars' };
  const kart = { level: 1, badges: 0, games: 0, wins: 0, back: 'back-kis-yildiz', felt: 'felt-kis-gol', frame: 'frame-kis-pars' } as PlayerCard;
  const h = await sahip();
  const oku = async () => {
    await h.ask('put', { profile: { name: 'Ada', ...takili }, baseRev: (await h.rec()).rev });
    const { ucretli, ifade } = (await h.ask('tester')).body as unknown as { ucretli: string[]; ifade?: string[] };
    return [(await h.rec()).profile, ucretliKart(kart, ucretli), ifadeAcik('usuyen', ifade)];
  };
  expect(await oku()).toEqual([{ name: 'Ada', backTheme: 'back-cini', feltTheme: 'felt-yesil', frame: 'frame-yok' }, { level: 1, badges: 0, games: 0, wins: 0 }, false]);
  for (const t of [6, 10, 26, 27]) expect((await h.al('paid', t)).status).toBe(200);
  expect(await oku()).toEqual([{ name: 'Ada', ...takili }, kart, true]);
});

it('ücretli profil resmi: hakkı olmayanın profilinde, kartında ve koltuğunda düşer; 29. kademeyi alanda kalır', async () => {
  const id = KIS.paid.esyalar![29];
  const yuz = PASS_YUZLERI[id];
  expect([isPaidPassItem(id), cleanAvatar(yuz), yuzAcik(yuz, [])]).toEqual([true, yuz, undefined]);
  const h = await sahip();
  const oku = async () => {
    await h.ask('put', { profile: { name: 'Ada', avatar: yuz }, card: { name: 'Ada', level: 1, badges: 0, games: 0, wins: 0, avatar: yuz }, baseRev: (await h.rec()).rev });
    const rec = await h.rec();
    return [(rec.profile as { avatar: string }).avatar, rec.card?.avatar, (await h.ask('tester')).body.yuz];
  };
  expect(await oku()).toEqual([PROFIL_RESIMLERI[0], undefined, undefined]);
  expect((await h.al('paid', 29)).body.reward).toEqual({ kind: 'paid', tur: 'yuz', label: 'Profil resmi', item: id });
  expect(await oku()).toEqual([yuz, yuz, [yuz]]);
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
