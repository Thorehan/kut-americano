import { describe, expect, it } from 'vitest';
import {
  BOT_RACKS,
  cleanBackId,
  cleanFeltId,
  cleanFrameId,
  cleanRackId,
  cleanTileId,
  isPaidPassItem,
  themeItems,
  PAID_SOON,
  paidReward,
  PASS,
  EMOTES,
  accountRequest,
  applyPassEvents,
  applyPassGame,
  claimPass,
  clientDayNum,
  dailyTaskIds,
  emptyPass,
  freeReward,
  gameOverResults,
  memoryAccounts,
  nextPassMonth,
  onlineGameDone,
  passMonthEnd,
  passMonthKey,
  passOf,
  passThemeOf,
  routeAccountApi,
  tierOf,
  trDayNum,
  trWeekNum,
  weeklyTaskIds,
  PASS_THEMES,
  type PassData,
  type PassView,
} from '../src';

/** 13 Ocak 2027 çarşamba, İstanbul 12:00 (pass ayı: Kış Masalı). */
const JAN = Date.UTC(2027, 0, 13, 9);
const MIN = 60_000;
const HOUR = 60 * MIN;
const KIS = PASS_THEMES.kis;

const ev = (o: Record<string, unknown>) => ({ day: '2027-1-13', ...o });

describe('Küt Pass: takvim (İstanbul saati)', () => {
  it('ay anahtarı UTC+3 ile döner; ayın sonu ertesi ayın 1i 00:00', () => {
    expect(passMonthKey(Date.UTC(2027, 0, 31, 20, 59))).toBe('2027-01');
    expect(passMonthKey(Date.UTC(2027, 0, 31, 21, 0))).toBe('2027-02');
    expect(passMonthEnd('2027-02')).toBe(Date.UTC(2027, 1, 28, 21));
    expect(passMonthKey(passMonthEnd('2027-02'))).toBe('2027-03');
  });

  it('yalnız takvimdeki aylarda pass var; sıradaki ay bulunur', () => {
    expect(passThemeOf('2027-01')?.name).toBe('Kış Masalı');
    expect(passThemeOf('2026-12')).toBeNull();
    expect(passThemeOf('2027-02')?.name).toBe('Cemre');
    expect(passThemeOf('2027-03')).toBeNull();
    expect(nextPassMonth('2026-12')).toBe('2027-01');
    expect(nextPassMonth('2027-01')).toBe('2027-02');
    expect(nextPassMonth('2027-02')).toBe('2028-01');
  });

  it('istemci gün anahtarı ayrıştırılır; bozuk anahtar reddedilir', () => {
    expect(clientDayNum('2027-1-13')).toBe(trDayNum(JAN));
    expect(clientDayNum('2027-01-13')).toBe(trDayNum(JAN));
    for (const bad of ['2027-2-30', '2027-13-1', 'x', 5, null, '2027-1-13 ']) expect(clientDayNum(bad)).toBeNull();
    // pazartesi
    expect(trWeekNum(JAN)).toBe(clientDayNum('2027-1-11'));
  });
});

describe('Küt Pass: ödül tablosu (Kararlar §72 B)', () => {
  it('ücretsiz yolda parçalar 6 · 12 · 18 · 24 · 30, sırayla 1–5', () => {
    const items = [6, 12, 18, 24, 30].map((t) => freeReward(KIS, t));
    expect(items.map((r) => (r.kind === 'item' ? [r.slot, r.piece] : null))).toEqual([
      ['tile', 1],
      ['back', 2],
      ['rack', 3],
      ['felt', 4],
      ['frame', 5],
    ]);
    expect(freeReward(KIS, 5)).toMatchObject({ kind: 'emote', emote: 'kardan' });
    expect(freeReward(KIS, 15)).toMatchObject({ kind: 'emote', emote: 'kartanesi' });
    expect(freeReward(KIS, 10)).toEqual({ kind: 'kp', kp: 300 });
    expect(freeReward(KIS, 25)).toEqual({ kind: 'kp', kp: 400 });
    expect(freeReward(KIS, 3)).toEqual({ kind: 'kp', kp: 60 });
    expect(freeReward(KIS, 21)).toEqual({ kind: 'kp', kp: 100 });
    // KP'nin yanında söz: tür 'kp' kalır, tutar değişmez; kutulu kademeyle çakışmaz
    const sozlu = Object.entries(KIS.sozler!).map(([t, id]) => [Number(t), id] as const);
    expect(sozlu.map(([t]) => freeReward(KIS, t))).toEqual([
      { kind: 'kp', kp: 60, soz: { item: 'emote-soba', emote: 'soba' } },
      { kind: 'kp', kp: 80, soz: { item: 'emote-elim', emote: 'elim' } },
      { kind: 'kp', kp: 80, soz: { item: 'emote-kestane', emote: 'kestane' } },
      { kind: 'kp', kp: 100, soz: { item: 'emote-kartatili', emote: 'kartatili' } },
    ]);
    for (const [t, id] of sozlu) {
      expect(KIS.kutu).not.toContain(t);
      expect(EMOTES.find((e) => e.id === id)).toMatchObject({ kind: 'say', pass: true });
    }
    let kp = 0;
    for (let t = 1; t <= 30; t++) {
      const r = freeReward(KIS, t);
      if (r.kind === 'kp') kp += r.kp;
    }
    expect(kp).toBe(2600); // PLAN §10.1: ≈2.600 KP
  });
});

describe('Küt Pass: puan olayları', () => {
  it('çevrimiçi oyun: el ×2 + bitir 10 + birinci 10 + okey ×5', () => {
    const p = applyPassGame(emptyPass(JAN), { hands: 5, place: 1, okeys: 1 });
    expect(p.pts).toBe(10 + 10 + 10 + 5);
    expect(p.online).toBe(35);
    expect(applyPassGame(emptyPass(JAN), { hands: 15, place: 3, okeys: 0 }).pts).toBe(40);
    // bozuk sayılar kırpılır
    expect(applyPassGame(emptyPass(JAN), { hands: 999, place: 2, okeys: 999 }).pts).toBe(20 * 2 + 10 + 20 * 5);
    // pass olmayan ayda yazılmaz
    expect(applyPassGame(emptyPass(Date.UTC(2026, 11, 8)), { hands: 5, place: 1, okeys: 0 }).pts).toBe(0);
  });

  it('bot puanı günün toplamıdır: tekrar gönderilince ikinci kez sayılmaz (idempotent)', () => {
    let p = emptyPass(JAN);
    p = applyPassEvents(p, ev({ bot: 30 }), JAN);
    expect(p.pts).toBe(30);
    p = applyPassEvents(p, ev({ bot: 30 }), JAN + 10 * MIN);
    expect(p.pts).toBe(30);
    p = applyPassEvents(p, ev({ bot: 50 }), JAN + 20 * MIN);
    expect(p.pts).toBe(50);
    // geri giden toplam bir şey silmez
    p = applyPassEvents(p, ev({ bot: 10 }), JAN + 30 * MIN);
    expect(p.pts).toBe(50);
  });

  it('H1: sunucu gününde bot puanı en çok 120; istemci günü oynatılarak aşılamaz', () => {
    let p = emptyPass(JAN);
    let t = JAN;
    for (const day of ['2027-1-12', '2027-1-13', '2027-1-14']) {
      for (let i = 0; i < 10; i++) {
        t += 10 * MIN; // 5 saat: hep aynı sunucu günü
        p = applyPassEvents(p, { day, bot: 999 }, t);
      }
    }
    expect(p.pts).toBe(PASS.botDayCap);
    // ertesi sunucu günü yeniden 120
    let q = applyPassEvents(p, { day: '2027-1-14', bot: 120 }, Date.UTC(2027, 0, 14, 12));
    q = applyPassEvents(q, { day: '2027-1-15', bot: 120 }, Date.UTC(2027, 0, 14, 23));
    expect(q.pts).toBeLessThanOrEqual(2 * PASS.botDayCap);
    expect(q.pts).toBeGreaterThan(PASS.botDayCap);
  });

  it('H2: hız sınırı — tek seferde en çok kova kadar, sonra 4 dakikada 24', () => {
    let p = emptyPass(JAN);
    p = applyPassEvents(p, ev({ bot: 120 }), JAN);
    expect(p.pts).toBe(PASS.botBurst);
    p = applyPassEvents(p, ev({ bot: 120 }), JAN + 1000);
    expect(p.pts).toBe(PASS.botBurst);
    p = applyPassEvents(p, ev({ bot: 120 }), JAN + 1000 + 4 * MIN);
    expect(p.pts).toBe(PASS.botBurst + 24);
    // yeterince beklenince günün toplamı tamamlanır (dürüst oyuncu kaybetmez)
    p = applyPassEvents(p, ev({ bot: 120 }), JAN + 2 * HOUR);
    expect(p.pts).toBe(120);
  });

  it('cihaz saati sunucudan 1 günden fazla saparsa bot ve günlük görev sayılmaz', () => {
    const p = applyPassEvents(emptyPass(JAN), { day: '2027-1-17', bot: 40, tasks: dailyTaskIds('2027-1-17') }, JAN);
    expect(p.pts).toBe(0);
  });

  it('günlük görev: yalnız o günün havuzundan, bir kez, günde en çok 3', () => {
    const pool = dailyTaskIds('2027-1-13');
    expect(pool).toHaveLength(3);
    const other = ['d-rounds3', 'd-win1', 'd-open2', 'd-meld4', 'd-add4', 'd-game1', 'd-video1'].find((x) => !pool.includes(x))!;
    let p = applyPassEvents(emptyPass(JAN), ev({ tasks: [pool[0], other, 'uydurma'] }), JAN);
    expect(p.pts).toBe(PASS.daily);
    p = applyPassEvents(p, ev({ tasks: pool }), JAN + MIN);
    expect(p.pts).toBe(3 * PASS.daily);
    p = applyPassEvents(p, ev({ tasks: pool }), JAN + 2 * MIN);
    expect(p.pts).toBe(3 * PASS.daily);
    // komşu günün görevleri aynı sunucu gününde sınırı aşamaz
    p = applyPassEvents(p, { day: '2027-1-14', tasks: dailyTaskIds('2027-1-14') }, JAN + 3 * MIN);
    expect(p.pts).toBe(3 * PASS.daily);
  });

  it('haftalık görev: haftanın havuzundan, pazartesi anahtarıyla, haftada en çok 3', () => {
    const pool = weeklyTaskIds('2027-1-11');
    let p = applyPassEvents(emptyPass(JAN), { week: '2027-1-11', weeks: pool }, JAN);
    expect(p.pts).toBe(3 * PASS.weekly);
    p = applyPassEvents(p, { week: '2027-1-11', weeks: pool }, JAN + HOUR);
    expect(p.pts).toBe(3 * PASS.weekly);
    // pazartesi olmayan anahtar ya da eski hafta sayılmaz
    expect(applyPassEvents(emptyPass(JAN), { week: '2027-1-12', weeks: weeklyTaskIds('2027-1-12') }, JAN).pts).toBe(0);
    expect(applyPassEvents(emptyPass(JAN), { week: '2026-12-28', weeks: weeklyTaskIds('2026-12-28') }, JAN).pts).toBe(0);
  });

  it('pass olmayan ayda olaylar puan yazmaz', () => {
    const dec = Date.UTC(2026, 11, 8, 9);
    expect(applyPassEvents(emptyPass(dec), { day: '2026-12-8', bot: 50 }, dec).pts).toBe(0);
  });
});

describe('Küt Pass: ay dönümü ve ödül alma', () => {
  it('ay değişince puan ve alınanlar sıfırlanır; günün sayılmış görevleri ve sınırları kalır', () => {
    const dec31 = Date.UTC(2026, 11, 31, 20);
    const p: PassData = { ...emptyPass(dec31), pts: 900, claimed: [1, 2], sBot: 100, sday: trDayNum(dec31), done: ['d:1:x'] };
    const f = passOf(p, JAN);
    expect(f).toMatchObject({ m: '2027-01', pts: 0, claimed: [], sBot: 100, done: ['d:1:x'] });
    expect(passOf(undefined, JAN)).toMatchObject({ m: '2027-01', pts: 0 });
  });

  it('pass yolunda KP ödülü yok: on kademenin içeriği yazılmaz, hiçbir kademe alınamaz', () => {
    const hepsi = Array.from({ length: PASS.tiers }, (_, i) => paidReward(i + 1));
    expect(hepsi.flatMap((r, i) => (r.kind === 'paid' && r.label === PAID_SOON ? [i + 1] : []))).toEqual([1, 4, 7, 10, 13, 16, 19, 22, 25, 28]);
    expect(hepsi.every((r) => r.kind === 'paid' && !r.label.includes('KP'))).toBe(true);
    const dolu = { ...emptyPass(Date.UTC(2027, 0, 8)), pts: PASS.tiers * PASS.step };
    for (let n = 1; n <= PASS.tiers; n++) expect(claimPass(dolu, [], 'paid', n)).toMatchObject({ ok: false, status: 403 });
  });

  it('ücretli setin adı ve eşyaları ayın temasından gelir', () => {
    const kis = PASS_THEMES.kis;
    const parcalar = [3, 9, 15, 21, 30].map((n) => paidReward(n, kis));
    expect(parcalar.map((r) => r.kind === 'paid' && r.label)).toEqual(['Kış Sarayı taşı', 'Kış Sarayı taş arkası', 'Kış Sarayı ıstakası', 'Kış Sarayı masası', 'Kış Sarayı çerçevesi']);
    expect(parcalar.map((r) => r.kind === 'paid' && [r.set, r.piece])).toEqual([1, 2, 3, 4, 5].map((n) => ['Kış Sarayı', n]));
    const bahar = { ...kis, paid: { ...kis.paid, name: 'Lale Bahçesi' } };
    expect(paidReward(3, bahar)).toMatchObject({ label: 'Lale Bahçesi taşı', set: 'Lale Bahçesi' });
    for (let n = 1; n <= PASS.tiers; n++) expect(JSON.stringify([paidReward(n), paidReward(n, kis)])).not.toMatch(/üstün /i);
    expect(paidReward(3)).toEqual({ kind: 'paid', slot: 'tile', piece: 1, label: 'Taş' });
  });

  it('ücretli eşya: her temada beş ayrı kimlik, sunucu tanır, ücretsiz yolda yok, botlara verilmez', () => {
    for (const t of Object.values(PASS_THEMES)) {
      const { tile, back, rack, felt, frame } = t.paid.set;
      expect([cleanTileId(tile), cleanBackId(back), cleanRackId(rack), cleanFeltId(felt), cleanFrameId(frame)], t.id).toEqual([tile, back, rack, felt, frame]);
      expect(t.paid.name).not.toBe(t.name);
      const ucretli = Object.values(t.paid.set);
      expect(new Set(ucretli).size).toBe(5);
      expect(ucretli.every(isPaidPassItem)).toBe(true);
      expect(themeItems(t).some(isPaidPassItem)).toBe(false);
    }
    expect(BOT_RACKS.some(isPaidPassItem)).toBe(false);
  });

  // Kullanıcı kararı: ücretli Pass sahibi ücretsiz yolun bütün ödüllerini de alır; iki yol birbirini kapatmaz.
  it('ücretli yol ücretsiz yolu kapatmaz: her kademede ücretli deneme sonrası ücretsiz ödül alınır', () => {
    let p = { ...emptyPass(JAN), pts: PASS.tiers * PASS.step };
    let items = Object.values(KIS.paid.set); // ücretli setin bütün eşyaları zaten hesapta
    for (let n = 1; n <= PASS.tiers; n++) {
      expect(claimPass(p, items, 'paid', n), `kademe ${n}`).toMatchObject({ ok: false });
      const r = claimPass(p, items, 'free', n);
      expect(r, `kademe ${n}`).toMatchObject({ ok: true, reward: freeReward(KIS, n) });
      if (!r.ok) return;
      expect(r.already, `kademe ${n}`).toBeUndefined();
      p = r.pass;
      items = r.items;
    }
    expect(p.claimed).toHaveLength(PASS.tiers);
    expect(items).toEqual(expect.arrayContaining([...themeItems(KIS), ...Object.values(KIS.paid.set)]));
  });

  it('claim: ulaşılmayan kademe 403; ulaşılan kademe bir kez; parça eşyalara yazılır', () => {
    const p = { ...emptyPass(JAN), pts: 650 };
    expect(tierOf(p.pts)).toBe(6);
    const no = claimPass(p, [], 'free', 7);
    expect(no).toMatchObject({ ok: false, status: 403 });
    const a = claimPass(p, [], 'free', 6);
    expect(a).toMatchObject({ ok: true, reward: { kind: 'item', item: 'tile-kis', piece: 1 } });
    if (!a.ok) return;
    expect(a.items).toEqual(['tile-kis']);
    const again = claimPass(a.pass, a.items, 'free', 6);
    expect(again).toMatchObject({ ok: true, already: true });
    expect(claimPass(p, [], 'paid', 3)).toMatchObject({ ok: false, status: 403 });
    for (const t of [0, 31, 2.5, '6', null]) expect(claimPass(p, [], 'free', t)).toMatchObject({ ok: false, status: 400 });
    expect(claimPass(emptyPass(Date.UTC(2026, 11, 8)), [], 'free', 1)).toMatchObject({ ok: false, status: 404 });
  });
});

describe('Küt Pass: hesap uçları', () => {
  async function setup() {
    const acc = memoryAccounts();
    const call = (m: string, p: string, auth: string | null, body: unknown = null, now = JAN) => routeAccountApi(m, p, auth, body, (id) => acc.store(id), now);
    const c = (await call('POST', '/v1/account', null))!;
    const { id, token } = c.body as { id: string; token: string };
    return { acc, call, id, auth: `Bearer ${token}` };
  }

  it('profil yanıtında pass görünümü; pass alanı profilin dışında, eski istemcinin PUTu silmez', async () => {
    const { acc, call, id, auth } = await setup();
    const rec = acc.map.get(id)!;
    acc.map.set(id, { ...rec, pass: { ...emptyPass(JAN), pts: 420 }, passItems: ['tile-kis'] });
    // eski istemci: passEvents yok, profil bütün hâlde yazılır
    const old = (await call('PUT', '/v1/profile', auth, { profile: { name: 'Eski istemci' }, baseRev: 0 }))!;
    expect(old.status).toBe(200);
    // yanıtta görünüm var (yeni hesap ilk yazımda pass'i görür); puan değişmedi
    expect((old.body as { pass: PassView }).pass.pts).toBe(420);
    expect(acc.map.get(id)!.pass!.pts).toBe(420);
    expect(acc.map.get(id)!.passItems).toEqual(['tile-kis']);
    const g = (await call('GET', '/v1/profile', auth))!;
    expect((g.body as { pass: PassView }).pass).toMatchObject({ active: true, theme: 'kis', name: 'Kış Masalı', pts: 420, tier: 4, items: ['tile-kis'] });
    const gp = (await call('GET', '/v1/pass', auth))!;
    expect((gp.body as { pass: PassView }).pass.tier).toBe(4);
    expect((await call('GET', '/v1/pass', null))!.status).toBe(401);
    // pass olmayan ay: görünüm kapalı, sıradaki ay; eşyalar yine gelir
    const dec = (await call('GET', '/v1/pass', auth, null, Date.UTC(2026, 11, 8)))!;
    expect((dec.body as { pass: PassView }).pass).toMatchObject({ active: false, next: '2027-01', items: ['tile-kis'], tier: 0 });
  });

  it('PUT olayları yazar ve görünümü döner; 409 çakışmada yazılmaz, yeniden denemede bir kez sayılır', async () => {
    const { acc, call, id, auth } = await setup();
    const p1 = (await call('PUT', '/v1/profile', auth, { profile: { a: 1 }, baseRev: 0, passEvents: ev({ bot: 30 }) }))!;
    expect(p1.status).toBe(200);
    expect((p1.body as { pass: PassView }).pass.pts).toBe(30);
    const stale = (await call('PUT', '/v1/profile', auth, { profile: { a: 2 }, baseRev: 0, passEvents: ev({ bot: 40 }) }, JAN + MIN))!;
    expect(stale.status).toBe(409);
    expect(acc.map.get(id)!.pass!.pts).toBe(30);
    const retry = (await call('PUT', '/v1/profile', auth, { profile: { a: 2 }, baseRev: 1, passEvents: ev({ bot: 40 }) }, JAN + 5 * MIN))!;
    expect((retry.body as { pass: PassView }).pass.pts).toBe(40);
    const twice = (await call('PUT', '/v1/profile', auth, { profile: { a: 2 }, baseRev: 2, passEvents: ev({ bot: 40 }) }, JAN + 9 * MIN))!;
    expect((twice.body as { pass: PassView }).pass.pts).toBe(40);
  });

  it('KP ile gelen söz: aynı yazmada bir kez; söz eklenmeden alınmış kademede profil okunurken tamamlanır', async () => {
    const { acc, call, id, auth } = await setup();
    const koy = (pass: object, passItems?: string[]) => acc.map.set(id, { ...acc.map.get(id)!, pass: { ...emptyPass(JAN), pts: PASS.step * 12, ...pass }, passItems });
    const al = (tier: number) => call('POST', '/v1/pass/claim', auth, { lane: 'free', tier });
    koy({});
    const soz = { item: 'emote-soba', emote: 'soba' };
    expect(await al(8)).toMatchObject({ status: 200, body: { reward: { kind: 'kp', kp: 60, soz }, pass: { items: ['emote-soba'] } } });
    expect(await al(8)).toMatchObject({ status: 200, body: { already: true, reward: { soz } } });
    expect(acc.map.get(id)!.passItems).toEqual(['emote-soba']);
    const tester = async () => ((await accountRequest(acc.store(id), 'tester', auth.split('.')[1], null, JAN))!.body as { ifade?: string[] }).ifade;
    expect(await tester()).toEqual(['soba']);

    // eski kayıt: 8 ve 11 söz yokken alınmış
    koy({ claimed: [6, 8, 11] }, ['tile-kis']);
    const oku = async (now = JAN) => ((await call('GET', '/v1/profile', auth, null, now))!.body as { pass: PassView }).pass.items;
    expect(await oku()).toEqual(['tile-kis', 'emote-soba', 'emote-elim']);
    const sonra = acc.map.get(id);
    expect(await oku()).toHaveLength(3);
    expect(acc.map.get(id)).toBe(sonra); // ikinci okumada yazılmaz
    // geçen ayın kademesi tamamlanmaz; hiç Pass kaydı olmayan hesapta alan oluşmaz
    koy({ claimed: [8] }, []);
    expect(await oku(Date.UTC(2027, 1, 2))).toEqual([]);
    const { pass: _, passItems: __, ...bos } = acc.map.get(id)!;
    acc.map.set(id, bos);
    await oku();
    expect(acc.map.get(id)!.passItems).toBeUndefined();
  });

  it('claim ucu: 403 ulaşılmadı, 200 parça, ikinci istek already; pass yolu 403', async () => {
    const { acc, call, id, auth } = await setup();
    const rec = acc.map.get(id)!;
    acc.map.set(id, { ...rec, pass: { ...emptyPass(JAN), pts: 700 } });
    expect((await call('POST', '/v1/pass/claim', auth, { lane: 'free', tier: 8 }))!.status).toBe(403);
    expect((await call('POST', '/v1/pass/claim', auth, { lane: 'paid', tier: 3 }))!.status).toBe(403);
    const r6 = (await call('POST', '/v1/pass/claim', auth, { lane: 'free', tier: 6 }))!;
    expect(r6).toMatchObject({ status: 200, body: { reward: { item: 'tile-kis' }, pass: { claimed: [6], items: ['tile-kis'] } } });
    const again = (await call('POST', '/v1/pass/claim', auth, { lane: 'free', tier: 6 }))!;
    expect(again).toMatchObject({ status: 200, body: { already: true } });
    const kp = (await call('POST', '/v1/pass/claim', auth, { lane: 'free', tier: 1 }))!;
    expect(kp).toMatchObject({ status: 200, body: { reward: { kind: 'kp', kp: 60 } } });
    expect(acc.map.get(id)!.passItems).toEqual(['tile-kis', 'yuz-karbereli']);
    expect(acc.map.get(id)!.pass!.claimed).toEqual([1, 6]);
    // ay dönünce kademeler yeniden alınabilir, eşyalar kalır
    const feb = (await call('GET', '/v1/pass', auth, null, Date.UTC(2027, 1, 2)))!;
    expect((feb.body as { pass: PassView }).pass).toMatchObject({ active: true, theme: 'cemre', pts: 0, claimed: [], items: ['tile-kis', 'yuz-karbereli'] });
  });
});

describe('Küt Pass: çevrimiçi oyun sonu (oda → hesap)', () => {
  it('oyun özeti: sıra en düşük puandan, okeyle bitişler, aynı hesap bir kez, hesapsız koltuk yok', () => {
    const hist = [
      { winner: 0, finishType: 'okey' },
      { winner: 1, finishType: 'normal' },
      { winner: 0, finishType: 'ciftOkey' },
      { winner: null, finishType: null },
    ] as never;
    const r = gameOverResults(hist, [50, 20, 20, 90], ['a', 'b', null, 'a']);
    expect(r).toEqual([
      { id: 'a', hands: 4, place: 3, okeys: 2, mates: ['b'] },
      { id: 'b', hands: 4, place: 1, okeys: 0, mates: ['a'] },
    ]);
  });

  it('oyun sonu davet sayacı ve pass puanı aynı yazmada', async () => {
    const acc = memoryAccounts();
    const c = (await routeAccountApi('POST', '/v1/account', null, null, (id) => acc.store(id)))!;
    const { id } = c.body as { id: string };
    let saves = 0;
    const st = acc.store(id);
    const counted = { load: st.load, wipe: st.wipe, save: async (r: Parameters<typeof st.save>[0]) => (saves++, st.save(r)) };
    const env = { peer: async () => ({ r: 'wait' as const }) };
    await onlineGameDone(counted, id, env, JAN, { hands: 5, place: 1, okeys: 0 });
    expect(saves).toBe(1);
    const rec = acc.map.get(id)!;
    expect(rec.referral?.online).toBe(1);
    expect(rec.pass?.pts).toBe(30);
    // eski çağrı (oyun özeti yok): yalnız sayaç
    await onlineGameDone(counted, id, env, JAN);
    expect(acc.map.get(id)!.pass?.pts).toBe(30);
  });
});
