import { describe, expect, it } from 'vitest';
import {
  FRAME_IDS,
  PASS,
  PASS_THEMES,
  PASS_YUZLERI,
  PROFIL_RESIMLERI,
  QueueGate,
  Room,
  TESTER_MARK,
  accountRequest,
  cleanAvatar,
  emptyPass,
  freeReward,
  hesapKarti,
  isPaidPassItem,
  memoryAccounts,
  passYuzleri,
  routeAccountApi,
  themeItems,
  yuzAcik,
  type Client,
  type MMClientMsg,
  type PassView,
  type ServerMsg,
} from '../src';

// Kış Masalı: KP'nin yanında gelen profil resimleri ve çerçeve; Pass resmi yalnız kazanan hesapta görünür.

const JAN = Date.UTC(2027, 0, 13, 9);
const KIS = PASS_THEMES.kis;
const EKLER = Object.entries(KIS.ekler!).map(([t, id]) => [Number(t), id] as const);
const [KAR, ATKI, KESTANE] = Object.values(PASS_YUZLERI);
const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };

async function hesap() {
  const acc = memoryAccounts();
  const call = (m: string, path: string, auth: string | null, body: unknown = null, now = JAN) => routeAccountApi(m, path, auth, body, acc.store, now);
  const r = await call('POST', '/v1/account', null);
  const { id, token } = r!.body as { id: string; token: string };
  const auth = `Bearer ${token}`;
  const koy = (o: object) => acc.map.set(id, { ...acc.map.get(id)!, ...o });
  const tester = async () => (await accountRequest(acc.store(id), 'tester', token.split('.')[1], null, JAN)).body as { yuz?: string[] };
  return { acc, id, auth, call, koy, tester };
}

describe('KP ile gelen profil resmi ve çerçeve', () => {
  it('tablo: tür kp kalır, tutar değişmez; söz, kutu ve set kademeleriyle çakışmaz', () => {
    expect(EKLER.map(([t]) => freeReward(KIS, t))).toEqual([
      { kind: 'kp', kp: 60, ek: { item: 'yuz-karbereli' } },
      { kind: 'kp', kp: 80, ek: { item: 'yuz-atkili' } },
      { kind: 'kp', kp: 300, ek: { item: 'frame-kis-orgu' } },
      { kind: 'kp', kp: 100, ek: { item: 'yuz-kestaneci' } },
    ]);
    for (const [t, id] of EKLER) {
      expect([KIS.kutu!.includes(t), t in KIS.sozler!]).toEqual([false, false]);
      expect(id in PASS_YUZLERI || (FRAME_IDS as readonly string[]).includes(id)).toBe(true);
      expect(isPaidPassItem(id)).toBe(false);
      expect(themeItems(KIS)).toContain(id);
    }
    expect(new Set(themeItems(KIS)).size).toBe(themeItems(KIS).length);
  });

  it('alınınca aynı yazmada bir kez girer; önceden alınmış kademe profil okunurken tamamlanır', async () => {
    const h = await hesap();
    h.koy({ pass: { ...emptyPass(JAN), pts: PASS.step * 25 } });
    const al = (tier: number) => h.call('POST', '/v1/pass/claim', h.auth, { lane: 'free', tier });
    for (const [t, item] of EKLER) {
      expect(await al(t)).toMatchObject({ status: 200, body: { reward: { kind: 'kp', ek: { item } } } });
      expect(await al(t)).toMatchObject({ status: 200, body: { already: true, reward: { ek: { item } } } });
    }
    expect(h.acc.map.get(h.id)!.passItems).toEqual(EKLER.map(([, id]) => id));
    expect((await h.tester()).yuz).toEqual([KAR, ATKI, KESTANE]);

    h.koy({ pass: { ...emptyPass(JAN), pts: PASS.step * 25, claimed: [1, 2, 8, 20] }, passItems: undefined });
    const oku = async (now = JAN) => ((await h.call('GET', '/v1/profile', h.auth, null, now))!.body as { pass: PassView }).pass.items;
    expect(await oku()).toEqual(['yuz-karbereli', 'emote-soba', 'frame-kis-orgu']);
    const sonra = h.acc.map.get(h.id);
    await oku();
    expect(h.acc.map.get(h.id)).toBe(sonra); // ikinci okumada yazılmaz
    h.koy({ pass: { ...emptyPass(JAN), claimed: [1] }, passItems: [] });
    expect(await oku(Date.UTC(2027, 1, 2))).toEqual([]); // geçen ay tamamlanmaz
  });
});

describe('Pass profil resminin hakkı', () => {
  it('değerler: listede, 8 karakter sınırında, herkese açık olanlarla çakışmaz', () => {
    expect(new Set(PROFIL_RESIMLERI).size).toBe(PROFIL_RESIMLERI.length);
    for (const y of [KAR, ATKI, KESTANE]) {
      expect(y.length).toBeLessThanOrEqual(8);
      expect(cleanAvatar(y)).toBe(y);
      expect([yuzAcik(y, undefined), yuzAcik(y, []), yuzAcik(y, [y])]).toEqual([undefined, undefined, y]);
    }
    expect([yuzAcik('🧕', undefined), yuzAcik(undefined, [KAR])]).toEqual(['🧕', undefined]);
    expect(passYuzleri(undefined)).toEqual([]);
    expect(passYuzleri(['yuz-atkili', 'frame-kis-orgu'])).toEqual([ATKI]);
    expect(passYuzleri([], true)).toEqual(Object.values(PASS_YUZLERI));
  });

  it('arkadaş kartı: hakkı yoksa yalnız resim düşer; kazanan ve test oyuncusu gösterir', async () => {
    const h = await hesap();
    const kart = { name: 'Ada', level: 1, badges: 0, games: 0, wins: 0 };
    const yaz = async (avatar: string) => {
      await h.call('PUT', '/v1/profile', h.auth, { profile: { name: 'Ada' }, baseRev: h.acc.map.get(h.id)!.rev, card: { ...kart, avatar } });
      return h.acc.map.get(h.id)!.card;
    };
    expect(await yaz(KAR)).toEqual(kart);
    expect((await h.tester()).yuz).toBeUndefined();
    expect((await yaz('🧕'))?.avatar).toBe('🧕');
    h.koy({ passItems: ['yuz-karbereli'] });
    expect((await yaz(KAR))?.avatar).toBe(KAR);
    expect(await yaz(ATKI)).toEqual(kart);
    h.koy({ redeemed: [TESTER_MARK] });
    expect((await yaz(ATKI))?.avatar).toBe(ATKI);
    expect(hesapKarti(h.acc.map.get(h.id)!, null)).toBeNull();
  });

  it('masa: hesap doğrulanınca görünür, oyun başladıysa da güncellenir; kayıttan dönünce durur', () => {
    const msgs: ServerMsg[] = [];
    const c: Client = { send: (m) => void msgs.push(m), close: () => {} };
    const son = () => [...msgs].reverse().find((m) => JSON.stringify(m).includes('"name":"Ali"'));
    const gorunur = () => JSON.stringify(son()).includes(KAR);
    const id = 'k'.repeat(20);
    const room = new Room('YUZP', 'solo', 'classic', T);
    room.join(c, 'Ali', { avatar: KAR, color: 1 });
    expect(gorunur()).toBe(false);
    room.markAccount(c, { id, yuz: [ATKI] });
    expect(gorunur()).toBe(false);
    room.markAccount(c, { id, yuz: [KAR] });
    expect(gorunur()).toBe(true);

    const geri = Room.restore(JSON.parse(JSON.stringify(room.snapshot())), T)!;
    geri.rejoin(c, (room as unknown as { seats: { token: string }[] }).seats[0].token);
    expect(gorunur()).toBe(true);
    geri.markAccount(c, { id });
    expect(gorunur()).toBe(false);

    geri.start();
    type G = { game: { state: { players: { avatar?: string }[] } } };
    const oyuncu = () => (geri as unknown as G).game.state.players[0].avatar;
    expect(oyuncu()).toBeUndefined();
    geri.markAccount(c, { id, yuz: [KAR] });
    expect(oyuncu()).toBe(KAR);
    expect(gorunur()).toBe(true);
    geri.dispose();
    room.dispose();
  });

  it('Maç Ara: hakkı yoksa ya da hesap okunamazsa resim düşer, oyuncu yine sıraya girer', async () => {
    const dene = async (avatar: string, facts: () => Promise<{ registered: boolean; yuz?: string[] } | null>, acc?: string) => {
      const gecen: MMClientMsg[] = [];
      let okundu = 0;
      const g = new QueueGate({ login: false, facts: () => (okundu++, facts()), alive: () => true, run: (m) => void gecen.push(m), send: () => expect.unreachable() });
      await g.receive({ t: 'queue', name: 'Ali', avatar, ...(acc ? { acc } : {}) });
      expect(gecen).toHaveLength(1);
      return [(gecen[0] as { avatar?: string }).avatar, okundu];
    };
    const sahip = async () => ({ registered: false, yuz: [KAR] });
    expect(await dene(KAR, sahip, 'k.x')).toEqual([KAR, 1]);
    expect(await dene(ATKI, sahip, 'k.x')).toEqual([undefined, 1]);
    expect(await dene(KAR, sahip)).toEqual([undefined, 0]);
    expect(await dene(KAR, () => Promise.reject(new Error('yok')), 'k.x')).toEqual([undefined, 1]);
    expect(await dene('🧕', sahip, 'k.x')).toEqual(['🧕', 0]); // herkese açık resimde hesap okunmaz
  });
});
