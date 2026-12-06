import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client, ORDER_MAX, ORDER_MAX_TESTER, Room, RoomSnapshot, SHORT_ORDER, SWAP_REQ_MS, ServerMsg } from '../src';

/**
 * Paket 3 (§28 B, D): arkadaş odasında koltuk seçimi, yer isteği ve serbest el sırası.
 */

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  last<T extends ServerMsg['t']>(t: T) {
    return [...this.msgs].reverse().find((m) => m.t === t) as Extract<ServerMsg, { t: T }> | undefined;
  }
  lobby() {
    return this.last('lobby')!.lobby;
  }
}

const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };

/** n insanlı oda (koltuk 0..n-1). */
function roomWith(n: number, code = 'KOLT') {
  const room = new Room(code, 'solo', 'classic', T);
  const cs = Array.from({ length: n }, () => new FakeClient());
  cs.forEach((c, i) => room.join(c, ['Ali', 'Banu', 'Cem', 'Deniz'][i]));
  return { room, cs };
}

const nameAt = (room: Room, seat: number) => room.lobbyFor(-1).seats[seat].name;

describe('arkadaş odası: koltuklar (§28 D)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('boş koltuğa doğrudan geçilir; jeton, görünüm ve kurucu koltuğu kişiyle gider', () => {
    const { room, cs } = roomWith(2);
    const [a, b] = cs;
    const tokA = a.last('joined')!.token;
    expect(room.hostSeat).toBe(0);
    room.handle(a, { t: 'seat', seat: 3 });
    expect(nameAt(room, 3)).toBe('Ali');
    expect(room.seats[0]).toBeNull();
    expect(room.hostSeat).toBe(3);
    expect(a.lobby().yourSeat).toBe(3);
    expect(b.lobby().hostSeat).toBe(3);
    // jeton kişiyle gider: kopup dönen aynı (yeni) koltuğa oturur
    room.disconnect(a);
    const a2 = new FakeClient();
    expect(room.rejoin(a2, tokA)).toBe(3);
    // dolu koltuğa "seat" ile geçilmez
    room.handle(b, { t: 'seat', seat: 3 });
    expect(nameAt(room, 1)).toBe('Banu');
    expect(b.last('error')?.message).toMatch(/dolu/);
  });

  it('yer isteği kabul edilince ikisi yer değişir', () => {
    const { room, cs } = roomWith(3);
    const [a, , c] = cs;
    room.handle(a, { t: 'swapReq', seat: 2 });
    expect(c.lobby().swaps).toEqual([{ from: 0, to: 2, left: SWAP_REQ_MS }]);
    room.handle(c, { t: 'swapAns', from: 0, accept: true });
    expect(nameAt(room, 0)).toBe('Cem');
    expect(nameAt(room, 2)).toBe('Ali');
    expect(room.hostSeat).toBe(2); // kurucu (Ali) yeni koltuğunda
    expect(c.lobby().swaps).toBeUndefined();
    expect(c.lobby().yourSeat).toBe(0);
  });

  it('aynı anda bir bekleyen istek; iki ret sonrası kilitli, hedef yer değiştirince kilit kalkar', () => {
    const { room, cs } = roomWith(3);
    const [a, b, c] = cs;
    room.handle(a, { t: 'swapReq', seat: 1 });
    room.handle(a, { t: 'swapReq', seat: 2 });
    expect(a.last('error')?.message).toMatch(/Bekleyen/);
    room.handle(b, { t: 'swapAns', from: 0, accept: false });
    expect(a.lobby().locks).toBeUndefined(); // bir hak daha var
    room.handle(a, { t: 'swapReq', seat: 1 });
    room.handle(b, { t: 'swapAns', from: 0, accept: false });
    expect(a.lobby().locks).toEqual([1]);
    expect(c.lobby().locks).toBeUndefined(); // kilit yalnız isteyen için
    a.msgs = [];
    room.handle(a, { t: 'swapReq', seat: 1 });
    expect(a.last('error')?.message).toMatch(/iki kez/);
    expect(a.last('lobby')).toBeUndefined();
    // Banu boş koltuğa geçer: Ali'nin ona karşı hakları sıfırlanır
    room.handle(b, { t: 'seat', seat: 3 });
    expect(a.lobby().locks).toBeUndefined();
    room.handle(a, { t: 'swapReq', seat: 3 });
    expect(b.lobby().swaps).toEqual([expect.objectContaining({ from: 0, to: 3 })]);
  });

  it('15 sn içinde cevap gelmezse ret sayılır', () => {
    const { room, cs } = roomWith(2);
    const [a, b] = cs;
    room.handle(a, { t: 'swapReq', seat: 1 });
    vi.advanceTimersByTime(SWAP_REQ_MS - 100);
    expect(b.lobby().swaps?.length).toBe(1);
    vi.advanceTimersByTime(200);
    expect(b.lobby().swaps).toBeUndefined();
    room.handle(a, { t: 'swapReq', seat: 1 });
    vi.advanceTimersByTime(SWAP_REQ_MS + 10);
    expect(a.lobby().locks).toEqual([1]); // iki zaman aşımı = iki ret
    // süresi dolan isteğe sonradan verilen cevap yok sayılır
    room.handle(b, { t: 'swapAns', from: 0, accept: true });
    expect(nameAt(room, 0)).toBe('Ali');
  });

  it('yer değişince yalnız yer değiştiren ikisinin Hazırım\'ı düşer', () => {
    const { room, cs } = roomWith(4);
    const [a, b, c, d] = cs;
    for (const x of [a, b, c]) room.handle(x, { t: 'ready', ready: true });
    room.handle(a, { t: 'swapReq', seat: 2 });
    room.handle(c, { t: 'swapAns', from: 0, accept: true });
    const l = d.lobby();
    expect(l.seats.map((s) => [s.name, !!s.ready])).toEqual([
      ['Cem', false],
      ['Banu', true],
      ['Ali', false],
      ['Deniz', false],
    ]);
    // boş koltuğa geçen de hazırlığını kaybeder
    const r2 = roomWith(2, 'BOSK');
    r2.room.handle(r2.cs[0], { t: 'ready', ready: true });
    r2.room.handle(r2.cs[1], { t: 'ready', ready: false });
    r2.room.handle(r2.cs[0], { t: 'seat', seat: 2 });
    expect(r2.cs[1].lobby().seats[2].ready).toBe(false);
  });

  it('geri sayım sırasında yer değiştirilemez; bekleyen istek geri sayımla düşer', () => {
    const { room, cs } = roomWith(2);
    const [a, b] = cs;
    room.handle(b, { t: 'swapReq', seat: 0 });
    room.handle(a, { t: 'ready', ready: true });
    room.handle(b, { t: 'ready', ready: true });
    expect(a.lobby().startsIn).toBeDefined();
    expect(a.lobby().swaps).toBeUndefined(); // geri sayım isteği düşürdü (ret sayılmadı)
    room.handle(a, { t: 'seat', seat: 3 });
    expect(a.last('error')?.message).toMatch(/Geri sayım/);
    expect(nameAt(room, 0)).toBe('Ali');
    room.handle(b, { t: 'swapReq', seat: 0 });
    expect(a.lobby().swaps).toBeUndefined();
    expect(b.lobby().locks).toBeUndefined();
  });

  it('oyun sürerken ve maç odasında koltuk değişmez', () => {
    const { room, cs } = roomWith(2);
    room.start();
    room.handle(cs[0], { t: 'seat', seat: 3 });
    expect(room.seatOf(cs[0])).toBe(0);
    room.dispose();
  });
});

describe('arkadaş odası: uzunluk ve serbest el sırası (§28 B)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('Kısa = SHORT_ORDER (bot kısa oyunuyla aynı 5 el); eski istemciye rules olarak gider', () => {
    const { room, cs } = roomWith(1);
    room.handle(cs[0], { t: 'settings', mode: 'solo', ruleOrder: 'classic', rules: null, length: 'short' });
    const l = cs[0].lobby();
    expect(l.length).toBe('short');
    expect(l.rules).toEqual([...SHORT_ORDER]);
    expect(l.picked).toBeNull();
    room.start();
    expect(room.game!.state.contractOrder).toEqual([...SHORT_ORDER]);
    expect(room.game!.totalRounds).toBe(5);
    room.dispose();
  });

  it('seçili eller uzunluğu Tam yapar (kendi sayısıyla oynanır)', () => {
    const { room, cs } = roomWith(1);
    room.handle(cs[0], { t: 'settings', mode: 'solo', ruleOrder: 'classic', rules: [14, 0], length: 'short' });
    const l = cs[0].lobby();
    expect(l.length).toBe('full');
    expect(l.picked).toEqual([0, 14]);
  });

  it('serbest sıra tekrarlarıyla oynanır; rules da aynı listeyi taşır', () => {
    const { room, cs } = roomWith(2);
    const order = [14, 14, 13, 0, 14, 13, 14];
    room.handle(cs[1], { t: 'ready', ready: true });
    room.handle(cs[0], { t: 'settings', mode: 'team', ruleOrder: 'random', rules: null, length: 'full', order });
    const l = cs[1].lobby();
    expect(l.order).toEqual(order);
    expect(l.rules).toEqual(order);
    expect(l.ruleOrder).toBe('classic'); // gelişmişte rastgele yok
    expect(l.seats[1].ready).toBe(false); // ayar değişti: hazırlık sıfırlandı
    room.start();
    expect(room.game!.state.contractOrder).toEqual(order);
    expect(room.game!.totalRounds).toBe(order.length);
    expect(room.game!.state.mode).toBe('team');
    room.dispose();
  });

  it('eski istemcinin ayarı (order yok) gelişmişi kapatır', () => {
    const { room, cs } = roomWith(1);
    room.handle(cs[0], { t: 'settings', mode: 'solo', ruleOrder: 'classic', order: [1, 1, 1] });
    room.handle(cs[0], { t: 'settings', mode: 'team', ruleOrder: 'classic', rules: cs[0].lobby().rules });
    const l = cs[0].lobby();
    expect(l.order).toBeNull();
    expect(l.picked).toEqual([1]);
  });

  it('toplam sınır: normal kurucuda 15, test oyuncusu kurucuda 30', () => {
    const { room, cs } = roomWith(2);
    const [a, b] = cs;
    const long = Array.from({ length: 40 }, (_, i) => i % 15);
    room.handle(a, { t: 'settings', mode: 'solo', ruleOrder: 'classic', order: long, maxRounds: 30 });
    expect(a.lobby().order).toHaveLength(ORDER_MAX);
    expect(a.lobby().maxRounds).toBe(ORDER_MAX);
    expect(a.lobby().testerHost).toBeUndefined();
    // test oyuncusu olmayan biri doğrulansa da kurucu değilse sınır değişmez
    room.markTester(b);
    expect(a.lobby().testerHost).toBeUndefined();
    room.markTester(a);
    expect(b.lobby().testerHost).toBe(true);
    room.handle(a, { t: 'settings', mode: 'solo', ruleOrder: 'classic', order: long, maxRounds: 99 });
    expect(a.lobby().maxRounds).toBe(ORDER_MAX_TESTER);
    expect(a.lobby().order).toHaveLength(ORDER_MAX_TESTER);
    room.handle(a, { t: 'settings', mode: 'solo', ruleOrder: 'classic', order: long, maxRounds: 20 });
    expect(a.lobby().order).toHaveLength(20);
    // kurucu olmayan ayar gönderemez
    room.handle(b, { t: 'settings', mode: 'solo', ruleOrder: 'classic', order: [0] });
    expect(a.lobby().order).toHaveLength(20);
    room.start();
    expect(room.game!.totalRounds).toBe(20);
    room.dispose();
  });
});

describe('§45: test oyuncusu sınırı ±1 / ±5 değiştirir', () => {
  it('sınır azalır ve 1 adımla değişir; 15–30 dışına çıkmaz', () => {
    const { room, cs } = roomWith(1);
    const [a] = cs;
    room.markTester(a);
    const set = (maxRounds: number, order: number[] = [0, 1, 2]) =>
      room.handle(a, { t: 'settings', mode: 'solo', ruleOrder: 'classic', order, maxRounds });
    set(25);
    expect(a.lobby().maxRounds).toBe(25);
    set(24);
    expect(a.lobby().maxRounds).toBe(24);
    set(19);
    expect(a.lobby().maxRounds).toBe(19);
    set(20);
    expect(a.lobby().maxRounds).toBe(20);
    set(14);
    expect(a.lobby().maxRounds).toBe(ORDER_MAX);
    set(31);
    expect(a.lobby().maxRounds).toBe(ORDER_MAX_TESTER);
    // seçili el sayısının altına inen sınır seçimi kırpar (istemci buna izin vermez, sunucu yine tutarlı)
    set(16, Array.from({ length: 18 }, (_, i) => i % 15));
    expect(a.lobby().order).toHaveLength(16);
    room.dispose();
  });
});

describe('kalıcı oda: Paket 3 alanları kayıttan döner', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('uzunluk, serbest sıra, sınır, test kurucu ve kilitler JSON üzerinden korunur', () => {
    const { room, cs } = roomWith(3, 'KAYT');
    const [a, b, c] = cs;
    room.markTester(a);
    room.handle(a, { t: 'settings', mode: 'team', ruleOrder: 'classic', length: 'short', order: Array.from({ length: 22 }, (_, i) => (i * 7) % 15), maxRounds: 25 });
    room.handle(b, { t: 'swapReq', seat: 2 });
    room.handle(c, { t: 'swapAns', from: 1, accept: false });
    room.handle(b, { t: 'swapReq', seat: 2 });
    room.handle(c, { t: 'swapAns', from: 1, accept: false });
    room.handle(a, { t: 'swapReq', seat: 2 }); // bekleyen istek: geri yüklemede düşer
    const snap = room.snapshot();
    expect(snap.order).toHaveLength(22);
    expect(snap.maxRounds).toBe(25);
    expect(snap.rejects).toHaveLength(1);
    expect(snap.seats[0]?.tester).toBe(true);
    const back = Room.restore(JSON.parse(JSON.stringify(snap)), T)!;
    expect(back).not.toBeNull();
    const strip = (s: RoomSnapshot) => ({ ...s, savedAt: 0, timer: null });
    expect(strip(back.snapshot())).toEqual(strip(JSON.parse(JSON.stringify(snap))));
    // geri dönen oyuncular aynı ayarları ve kilidi görür
    const b2 = new FakeClient();
    back.rejoin(b2, b.last('joined')!.token);
    const l = b2.lobby();
    expect(l.order).toEqual(snap.order);
    expect(l.length).toBe('short');
    expect(l.maxRounds).toBe(25);
    expect(l.testerHost).toBe(true);
    expect(l.locks).toEqual([2]);
    expect(l.swaps).toBeUndefined();
    back.dispose();
    room.dispose();
  });

  it('eski (Paket 0c) kayıt: yeni alanlar varsayılanla dolar', () => {
    const { room } = roomWith(1, 'ESKI');
    const old = JSON.parse(JSON.stringify(room.snapshot()));
    delete old.order;
    delete old.maxRounds;
    delete old.rejects;
    const back = Room.restore(old, T)!;
    expect(back).not.toBeNull();
    const s = back.snapshot();
    expect(s.order).toBeNull();
    expect(s.maxRounds).toBe(ORDER_MAX);
    expect(s.rejects).toEqual([]);
    back.dispose();
    room.dispose();
  });
});
