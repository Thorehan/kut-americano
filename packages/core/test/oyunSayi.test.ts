import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type AccountRecord,
  type BitenSayi,
  type CikisSayi,
  type Client,
  type GameOverResult,
  Room,
  SAYI_ALANLARI,
  SAYI_GUN,
  type ServerMsg,
  TESTER_MARK,
  createAccount,
  isView,
  type KutuListe,
  kutuBildir,
  kutuList,
  kutuMesaj,
  kutuPeek,
  memoryKutu,
  ownerKutu,
  memoryAccounts,
  newAccountCredentials,
  onlineGameDone,
  oyunSayiAcik,
  sayiCikis,
  sayiEkle,
  sayiSonraki,
  sayiTemizle,
  sayiView,
} from '../src';

const OCAK = Date.UTC(2027, 0, 13, 9);
const GUN = 86_400_000;
const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 0, disconnectGraceMs: 15_000, restoreGraceMs: 20_000 };
class C implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
}
const kapat: Room[] = [];
beforeEach(() => void vi.useFakeTimers({ now: OCAK }));
afterEach(() => {
  for (const r of kapat.splice(0)) r.dispose();
  vi.useRealTimers();
});
const bekle = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
const kayitli = { ids: [{ p: 'google', sub: 'x' }], sessions: [] } as never;
type Ic = { broadcast(e: unknown[]): void; payOut(): void; sayim: { id: string; tur: number; dolan: number; kopuk: number }[] | null };
const ic = (r: Room) => r as unknown as Ic;

/** Dört kayıtlı hesap, ücretli Maç Ara masası. */
async function mac(acik = true) {
  const acc = memoryAccounts();
  const room = new Room('SAYI', 'solo', 'classic', T);
  kapat.push(room);
  const sonuc: GameOverResult[] = [];
  const cikis: [string, CikisSayi][] = [];
  if (acik)
    room.onSayi = (a, x) => {
      cikis.push([a, x]);
      void sayiCikis(acc.store(a), x);
    };
  room.onGameOver = (rs) => {
    for (const { id, ...g } of rs) {
      sonuc.push({ id, ...g });
      void onlineGameDone(acc.store(id), id, { peer: async () => null } as never, Date.now(), g);
    }
  };
  const bilet = room.prepareMatch(['A', 'B', 'C', 'D'].map((name) => ({ name })) as never, 'short', 20_000, undefined, 100, 'caylak');
  const ids: string[] = [];
  const c = bilet.map(() => new C());
  for (const [i, x] of c.entries()) {
    const { id, secret } = newAccountCredentials();
    await createAccount(acc.store(id), id, secret, OCAK);
    await acc.store(id).save({ ...(await acc.store(id).load())!, auth: kayitli });
    ids.push(id);
    room.join(x, 'Oyuncu', {}, bilet[i]);
    room.markAccount(x, { id });
  }
  const rec = async (i: number) => (await acc.store(ids[i]).load())!;
  const yaz = async (i: number, ek: Partial<AccountRecord>) => acc.store(ids[i]).save({ ...(await rec(i)), ...ek });
  return { room, c, ids, bilet, sonuc, cikis, rec, yaz, acc };
}
async function bitir(room: Room, puan = [0, 10, 20, 30]) {
  const s = room.game!.state;
  const z = [0, 0, 0, 0];
  s.history = [0, 1].map((roundIndex) => ({ roundIndex, contractName: 'x', winner: roundIndex, finishType: 'normal' as const, multiplier: 1, penalties: z, extras: z, deltas: z }));
  s.players.forEach((p, i) => (p.score = puan[i]));
  s.phase = 'gameOver';
  ic(room).broadcast([]);
  ic(room).payOut();
  await bekle();
}
const say = (r: AccountRecord) => sayiView(r, Date.now())?.toplam;
const SIFIR = Object.fromEntries(SAYI_ALANLARI.map((a) => [a, 0]));

describe('Maç Ara maçından hesaba', () => {
  it('biten maç: tur sayıları, arkadaşla aynı masa ve galibiyet; yalnız sayı yazılır', async () => {
    const d = await mac();
    await d.yaz(0, { social: { friends: [{ id: d.ids[2] }] } as never });
    await d.yaz(3, { social: { friends: [{ id: d.ids[0] }] } as never });
    ic(d.room).sayim![0] = { ...ic(d.room).sayim![0], tur: 12, dolan: 3, kopuk: 2 };
    await bitir(d.room);
    expect(say(await d.rec(0))).toEqual({ ...SIFIR, mac: 1, tur: 12, dolan: 3, kopuk: 2, ark: 1, arkGalip: 1 });
    expect(say(await d.rec(1))).toEqual({ ...SIFIR, mac: 1 });
    expect(say(await d.rec(3))).toEqual({ ...SIFIR, mac: 1, ark: 1 });
    // kayıtta gün numarası, sayılar ve maçın rastgele kimliğinden başka bir şey yok
    const ham = (await d.rec(0)).oyunSayi!;
    expect(Object.keys(ham).sort()).toEqual(['gun', 'son']);
    expect(ham.gun.every((g) => Object.values(g).every((v) => typeof v === 'number'))).toBe(true);
    for (const id of d.ids) expect(JSON.stringify(ham)).not.toContain(id);
  });

  it('kayıtlar yan yana konunca aynı maç anlaşılmaz; yeniden gelen bildirim yine bir kez sayılır', async () => {
    const d = await mac();
    // biten maç, odanın kayıttan dönmesinden sonra da aynı numarayla bildirilir
    const geri = Room.restore(JSON.parse(JSON.stringify(d.room.snapshot())), T, () => {})!;
    kapat.push(geri);
    expect(ic(geri).sayim!.map((t) => t.id)).toEqual(ic(d.room).sayim!.map((t) => t.id));
    await bitir(d.room);
    const kayit = await Promise.all([0, 1, 2, 3].map(async (i) => d.rec(i)));
    const no = kayit.map((r) => r.oyunSayi!.son!);
    expect(new Set(no).size).toBe(4);
    // numara hesabın başka hiçbir alanında ve öbür hesaplarda geçmez
    no.forEach((n, i) => kayit.forEach((r, j) => expect(JSON.stringify(r).split(n)).toHaveLength(i === j ? 2 : 1)));
    for (const { id, ...g } of d.sonuc) await onlineGameDone(d.acc.store(id), id, { peer: async () => null } as never, Date.now(), g);
    for (const i of [0, 1, 2, 3]) expect(say(await d.rec(i))!.mac).toBe(1);
  });

  it('gerçek turlar: süresi dolan ve kopukken oynanan', async () => {
    const d = await mac();
    const ilk = d.room.game!.state.current;
    const iki = (ilk + 1) % 4;
    d.room.disconnect(d.c[iki]);
    for (let i = 0; i < 400 && !ic(d.room).sayim![iki].tur; i++) vi.advanceTimersByTime(500);
    expect(ic(d.room).sayim![ilk]).toMatchObject({ tur: 1, dolan: 1, kopuk: 0 });
    expect(ic(d.room).sayim![iki]).toMatchObject({ tur: 1, dolan: 0, kopuk: 1 });
    // sunucu yeniden başlasa da sürer
    const geri = Room.restore(JSON.parse(JSON.stringify(d.room.snapshot())), T, () => {})!;
    kapat.push(geri);
    expect(ic(geri).sayim).toEqual(ic(d.room).sayim);
  });

  it('ilk elde ve sonra çıkış; aynı bildirim ikinci kez sayılmaz', async () => {
    const d = await mac();
    d.room.leave(d.c[1]);
    await bekle();
    expect(d.cikis).toHaveLength(1);
    expect(say(await d.rec(1))).toEqual({ ...SIFIR, cikti: 1, ilkEl: 1 });
    await sayiCikis(d.acc.store(d.ids[1]), d.cikis[0][1]);
    expect(say(await d.rec(1))!.cikti).toBe(1);
    for (const i of [0, 2, 3]) expect((await d.rec(i)).oyunSayi).toBeUndefined(); // bozulan maç öbürlerine yazılmaz

    const e = await mac();
    const z = [0, 0, 0, 0];
    e.room.game!.state.history = [{ roundIndex: 0, contractName: 'x', winner: 0, finishType: 'normal', multiplier: 1, penalties: z, extras: z, deltas: z }];
    e.room.leave(e.c[2]);
    await bekle();
    expect(say(await e.rec(2))).toEqual({ ...SIFIR, cikti: 1 });
    await bitir(e.room);
    expect(say(await e.rec(2))).toEqual({ ...SIFIR, cikti: 1 }); // çıkanın maçı ayrıca "biten" olmaz
    expect(say(await e.rec(0))!.mac).toBe(1);
  });

  it('ayar kapalıyken hiçbir şey tutulmaz; sürerken açılırsa o maç sayılmaz', async () => {
    expect([undefined, '', '0', 'true', '1'].map((x) => oyunSayiAcik({ OYUN_SAYI: x }))).toEqual([false, false, false, false, true]);
    const d = await mac(false);
    expect('sayim' in d.room.snapshot()!).toBe(false);
    d.room.onSayi = (a, x) => void d.cikis.push([a, x]);
    await bitir(d.room);
    expect(d.sonuc.some((r) => 'sayi' in r)).toBe(false);
    for (const i of [0, 1, 2, 3]) expect('oyunSayi' in (await d.rec(i))).toBe(false);
  });

  it('misafir, test oyuncusu ve yapımcı sayılmaz; arkadaş odası sayılmaz', async () => {
    const d = await mac();
    await d.yaz(0, { auth: undefined });
    d.room.markAccount(d.c[1], { tester: true });
    d.room.markAccount(d.c[2], { owner: true });
    await bitir(d.room);
    expect(await Promise.all([0, 1, 2, 3].map(async (i) => !!(await d.rec(i)).oyunSayi))).toEqual([false, false, false, true]);
    const x: BitenSayi = { id: 'a', galip: true, tur: 1, dolan: 0, kopuk: 0 };
    const t = { ...(await d.rec(1)), redeemed: [TESTER_MARK] };
    expect(sayiEkle(t, x, false, OCAK)).toBe(t);

    const room = new Room('ODAA', 'solo', 'classic', T);
    kapat.push(room);
    room.onSayi = () => {
      throw new Error('çağrılmamalı');
    };
    const c = [0, 1, 2, 3].map(() => new C());
    c.forEach((y, i) => (room.join(y, `Oyuncu ${i}`, {}), room.markAccount(y, { id: d.ids[i] })));
    room.start();
    expect(ic(room).sayim).toBeNull();
    room.leave(c[1]);
  });
});

describe('saklama: 30 gün', () => {
  const x = (id: string): BitenSayi => ({ id, galip: false, tur: 5, dolan: 0, kopuk: 0 });
  it('süresi dolan satır, hesap hiç açılmasa da alarm anında silinir; sonuncusuyla alan da gider', async () => {
    const d = await mac();
    const st = d.acc.store(d.ids[0]);
    await st.save(sayiEkle(await d.rec(0), x('1'), false, OCAK));
    await st.save(sayiEkle(await d.rec(0), x('2'), false, OCAK + 5 * GUN));
    const ilk = sayiSonraki(await d.rec(0))!;
    expect(ilk - OCAK).toBeGreaterThan((SAYI_GUN - 1) * GUN);
    expect(ilk - OCAK).toBeLessThanOrEqual(SAYI_GUN * GUN);
    expect(await sayiTemizle(st, ilk - 1)).toBe(ilk); // erken çalışan alarm silmez
    expect((await d.rec(0)).oyunSayi!.gun).toHaveLength(2);
    const iki = (await sayiTemizle(st, ilk))!;
    expect((await d.rec(0)).oyunSayi!.gun).toHaveLength(1);
    expect(iki).toBe(ilk + 5 * GUN);
    expect(await sayiTemizle(st, iki)).toBeNull();
    expect('oyunSayi' in (await d.rec(0))).toBe(false);
    expect((await d.rec(0)).auth).toBeTruthy();
  });

  it('süresi dolan gün silinmeden önce de gösterilmez', async () => {
    const d = await mac();
    const r = sayiEkle(await d.rec(0), x('1'), false, OCAK);
    expect(sayiView(r, sayiSonraki(r)! - 1)!.gunler).toHaveLength(1);
    expect(sayiView(r, sayiSonraki(r)!)).toBeUndefined();
  });
});

it('yapımcı: bildirilen hesabın sayıları yalnız ayar açıkken, yalnız bildirimde', async () => {
  const d = await mac();
  await bitir(d.room);
  const st = d.acc.store(d.ids[0]);
  expect(await kutuPeek(st)).not.toHaveProperty('sayi');
  const p = (await kutuPeek(st, true))!;
  expect(p.sayi!.gunler).toEqual([{ gun: '2027-01-13', ...SIFIR, mac: 1 }]);
  const ortak = { ref: 'a'.repeat(16), acct: d.ids[0], ad: 'A', at: OCAK, durum: 'yeni' as const };
  const b = isView({ ...ortak, k: 'bildirim', by: [{ h: 'x', neden: 'hile', at: OCAK }] }, 'A', p.sayi);
  expect(b).toHaveProperty('sayi', p.sayi);
  expect(isView({ ...ortak, k: 'mesaj', tur: 'hata', text: 'x', surum: '', cihaz: 'telefon' }, 'A', p.sayi)).not.toHaveProperty('sayi');
});

it('yapımcı: yalnız bildirilen hesabın sayıları hesaptan istenir; mesaj yazanınki istenmez', async () => {
  const d = await mac();
  await bitir(d.room);
  const kutu = memoryKutu();
  const sahip = newAccountCredentials();
  await createAccount(d.acc.store(sahip.id), sahip.id, sahip.secret, OCAK);
  await kutuBildir(kutu, { from: d.ids[3], acct: d.ids[0], ad: 'A', neden: 'hile' }, OCAK);
  await kutuMesaj(kutu, { k: 'mesaj', ref: 'b'.repeat(16), acct: d.ids[1], ad: 'B', at: OCAK, durum: 'yeni', tur: 'hata', text: 'x', surum: '', cihaz: 'telefon' });
  const istek: [string, boolean][] = [];
  const r = await ownerKutu(d.acc.store(sahip.id), sahip.id, sahip.secret, 'list', null, {
    ownerIds: [sahip.id],
    list: (f) => kutuList(kutu, f),
    get: kutu.get,
    isle: async () => null,
    forget: async () => {},
    peek: (a, s) => (istek.push([a, s]), kutuPeek(d.acc.store(a), s)),
    mail: async () => false,
    takeName: async () => 'gone',
  });
  expect(new Map(istek)).toEqual(new Map([[d.ids[0], true], [d.ids[1], false]]));
  const { list } = r.body as KutuListe;
  expect(list.map((x) => [x.k, 'sayi' in x]).sort()).toEqual([['bildirim', true], ['mesaj', false]]);
});
