import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client, ROOM_SNAPSHOT_VERSION, ROOM_SUMMARY_TTL_MS, Room, RoomSnapshot, ServerMsg, decideBotAction } from '../src';

/**
 * Kalıcı oda (Paket 0c): Durable Object yeniden başlayınca oda kayıttan aynen kurulur.
 * Kayıt JSON'dan geçer (depo gibi); geri yüklenen oda aynı el, aynı sıra, aynı kalan süreyle sürer.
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
}

// gerçek süreler (ölçek 1), sahte saat
const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };

/** Depoya yazıp okumak gibi: JSON'dan geçir. */
const viaJson = (s: RoomSnapshot): unknown => JSON.parse(JSON.stringify(s));

/** Karşılaştırma: kayıt anı ve zamanlayıcı hariç (zamanlayıcı ayrıca sınanır). */
function comparable(s: RoomSnapshot) {
  return { ...s, savedAt: 0, timer: null };
}

function roundTrip(room: Room): Room {
  const snap = room.snapshot();
  const back = Room.restore(viaJson(snap), T)!;
  expect(back).not.toBeNull();
  expect(back.code).toBe(room.code);
  expect(comparable(back.snapshot())).toEqual(comparable(JSON.parse(JSON.stringify(snap))));
  return back;
}

/** İki insan (0, 1) + iki bot odası, oyun başlamış. */
function twoHumans() {
  const room = new Room('KALI', 'solo', 'classic', T);
  const a = new FakeClient();
  const b = new FakeClient();
  room.join(a, 'Ali', { avatar: '👩', color: 0x123456 });
  room.join(b, 'Banu');
  room.start();
  return { room, a, b, ta: a.last('joined')!.token, tb: b.last('joined')!.token };
}

/** İnsanlar hemen (bot mantığıyla) oynar, botlar zamanlayıcıyla; koşul sağlanınca durur. */
function playUntil(room: Room, clients: FakeClient[], done: () => boolean, max = 20_000) {
  for (let i = 0; i < max && !done(); i++) {
    const s = room.game!.state;
    if (s.phase === 'gameOver') break;
    const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
    const c = clients[seat];
    if (c && s.phase !== 'roundOver' && room.seatOf(c) === seat && Date.now() >= holdEnd(room)) {
      room.handle(c, { t: 'act', action: decideBotAction(room.game!, seat) });
    } else vi.advanceTimersByTime(100);
  }
  expect(done()).toBe(true);
}

const holdEnd = (room: Room) => (room as unknown as { holdUntil: number }).holdUntil;

describe('kalıcı oda: kayıt → JSON → geri yükleme', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('lobi (ayarlar + hazır): aynen geri gelir, eski jetonla dönülür', () => {
    const room = new Room('LOBI', 'solo', 'classic', T);
    const a = new FakeClient();
    const b = new FakeClient();
    room.join(a, 'Ali', { avatar: '🧔', color: 0xff0000 });
    room.join(b, 'Banu');
    room.handle(a, { t: 'settings', mode: 'team', ruleOrder: 'classic', rules: [0, 5, 14] });
    room.handle(b, { t: 'ready', ready: true });
    room.handle(a, { t: 'rack', cols: 15, slots: [1, 2] }); // oyun yokken yok sayılır
    const back = roundTrip(room);
    room.dispose();
    expect(back.mode).toBe('team');
    expect(back.rules).toEqual([0, 5, 14]);
    expect(back.game).toBeNull();
    expect(back.connected).toBe(0);
    const s = back.snapshot();
    expect(s.ready).toEqual([1]);
    expect(s.seats[0]).toMatchObject({ name: 'Ali', avatar: '🧔', color: 0xff0000, human: true });
    // eski jetonla geri dönülür; lobi bilgisi gelir
    const a2 = new FakeClient();
    expect(back.rejoin(a2, a.last('joined')!.token)).toBe(0);
    expect(a2.last('lobby')!.lobby.seats[1].ready).toBe(true);
    expect(back.rejoin(new FakeClient(), 'yanlış')).toBeNull();
    back.dispose();
  });

  it('çekme, istek, oynama ve el sonu aşamalarında aynen geri gelir', () => {
    const { room, a, b } = twoHumans();
    const s = room.game!.state;
    const phases = ['draw', 'claim', 'action'] as const;
    for (const ph of phases) {
      playUntil(room, [a, b], () => s.phase === ph);
      const back = roundTrip(room);
      expect(back.game!.state).toEqual(JSON.parse(JSON.stringify(s)));
      back.dispose();
    }
    playUntil(room, [a, b], () => s.phase === 'roundOver');
    const back = roundTrip(room);
    expect(back.game!.state.phase).toBe('roundOver');
    expect(back.game!.state.history).toHaveLength(1);
    back.dispose();
    room.dispose();
  });

  it('hazırlanan maç odası (kimse gelmeden): biletle oturulur, herkes gelince başlar', () => {
    const room = new Room('MACX', 'solo', 'classic', T);
    const [t0, t1] = room.prepareMatch([{ name: 'A', avatar: '🦊' }, { name: 'B' }], 'short', 20_000, undefined, 500, 'esnaf');
    const back = roundTrip(room);
    room.dispose();
    expect(back.isMatch).toBe(true);
    expect(back.snapshot().matchDeadline).toBeGreaterThan(Date.now());
    const a = new FakeClient();
    const b = new FakeClient();
    expect(back.join(a, 'x', {}, 'yanlış')).toBe('Maça yetişemedin, yeniden ara.');
    expect(back.join(a, 'x', {}, t0)).toBe(0);
    expect(back.join(b, 'x', {}, t1)).toBe(1);
    expect(back.game).not.toBeNull();
    expect(back.game!.totalRounds).toBe(5);
    expect(a.msgs.some((m) => m.t === 'economy' && m.kind === 'fee' && m.amount === 500)).toBe(true);
    back.dispose();
  });

  it('hazırlanan maçın katılma süresi kayıttan sürer (en az yeniden bağlanma payı)', () => {
    const room = new Room('MACY', 'solo', 'classic', T);
    const [t0] = room.prepareMatch([{ name: 'A' }, { name: 'B' }], 'short', 60_000);
    vi.advanceTimersByTime(10_000);
    const snap = viaJson(room.snapshot());
    room.dispose();
    const back = Room.restore(snap, T)!;
    // süre 50 sn sonra dolar: A gelir, B gelmez → B'nin yerine bot
    back.join(new FakeClient(), 'A', {}, t0);
    vi.advanceTimersByTime(49_000);
    expect(back.game).toBeNull();
    vi.advanceTimersByTime(1_500);
    expect(back.game).not.toBeNull();
    expect(back.game!.state.players.map((p) => p.isBot)).toEqual([false, true, true, true]);
    back.dispose();
  });
});

describe('kalıcı oda: geri yüklenen oda sürer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('bot zamanlayıcısı çalışır ve oynar', () => {
    const { room, a, b } = twoHumans();
    const s = room.game!.state;
    playUntil(room, [a, b], () => (s.phase === 'draw' || s.phase === 'action') && s.current >= 2);
    const before = { current: s.current, phase: s.phase, deck: s.deck.length };
    const snap = viaJson(room.snapshot());
    room.dispose();
    const back = Room.restore(snap, T)!;
    const g = back.game!.state;
    expect({ current: g.current, phase: g.phase, deck: g.deck.length }).toEqual(before);
    vi.advanceTimersByTime(5_000);
    expect(g.current !== before.current || g.phase !== before.phase || g.deck.length !== before.deck).toBe(true);
    back.dispose();
  });

  it('insan eski jetonla döner ve oynar', () => {
    const { room, a, b, ta, tb } = twoHumans();
    const s = room.game!.state;
    playUntil(room, [a, b], () => s.phase === 'draw' && s.current === 0);
    const hand = s.players[0].hand.map((t) => t.id);
    const snap = viaJson(room.snapshot());
    room.dispose();
    const back = Room.restore(snap, T)!;
    const a2 = new FakeClient();
    const b2 = new FakeClient();
    expect(back.rejoin(a2, ta)).toBe(0);
    expect(back.rejoin(b2, tb)).toBe(1);
    const st = a2.last('state')!;
    expect(st.view.current).toBe(0);
    expect(st.view.players[0].hand.map((t) => t.id)).toEqual(hand);
    const g = back.game!.state;
    back.handle(a2, { t: 'act', action: { type: 'drawDeck' } });
    expect(a2.last('error')).toBeUndefined();
    expect(g.phase).not.toBe('draw');
    // yan taş başkalarına soruldu: Banu istemez, botlar cevaplar; sonra Ali ortadan çekmiş olur
    for (let i = 0; i < 200 && g.phase === 'claim'; i++) {
      if (g.claim!.queue[0] === 1) back.handle(b2, { t: 'act', action: { type: 'claim', want: false } });
      else vi.advanceTimersByTime(100);
    }
    expect(g.current).toBe(0);
    expect(g.phase).toBe('action');
    // işlek taş atılırsa kural gereği geri verilir (ceza); bu test düz atışı sınar, işlek olmayan taş seçilir.
    // Atılabilir taşlardan seçilir: dağıtım rastgele, okey (N19) ya da yandan alınanın eşi (N15) reddedilirdi (~%2 kararsızlık).
    const tile = [...back.game!.legalDiscards(0)].reverse().find((t) => !back.game!.isIslek(t))!.id;
    back.handle(a2, { t: 'act', action: { type: 'discard', tileId: tile } });
    expect(a2.last('error')).toBeUndefined();
    expect(g.players[0].discards.at(-1)?.id).toBe(tile);
    back.dispose();
  });

  it('kalan sıra süresi korunur: yeniden bağlanmak süreyi uzatmaz', () => {
    const { room, a, b, ta, tb } = twoHumans();
    const s = room.game!.state;
    // koltuk 0 sırayı aldı (b oynadıktan sonra bot 2, 3 oynar; sıra 0'a geçer)
    playUntil(room, [null as unknown as FakeClient, b], () => s.phase === 'draw' && s.current === 0);
    room.handle(a, { t: 'act', action: { type: 'drawDeck' } }); // oynama süresi (45 sn) çekince başlar
    playUntil(room, [null as unknown as FakeClient, b], () => s.phase === 'action' && s.current === 0);
    vi.advanceTimersByTime(holdEnd(room) > Date.now() ? holdEnd(room) - Date.now() : 0);
    const snap0 = room.snapshot();
    expect(snap0.timer?.kind).toBe('turn');
    const deadline = snap0.timer!.at;
    vi.advanceTimersByTime(10_000); // 10 sn düşündü
    const snap = viaJson(room.snapshot());
    room.dispose();
    vi.advanceTimersByTime(5_000); // sunucu 5 sn kapalı kaldı
    const back = Room.restore(snap, T)!;
    const a2 = new FakeClient();
    back.rejoin(a2, ta);
    back.rejoin(new FakeClient(), tb);
    expect(back.snapshot().timer?.at).toBe(deadline);
    // dönen istemciye giden durum kayıttaki kalan süreyi taşır (halka yeni 45 sn çizmez)
    expect(a2.last('state')?.turnLeft).toBe(deadline - Date.now());
    vi.advanceTimersByTime(deadline - Date.now() - 300);
    expect(back.game!.state.current).toBe(0);
    expect(back.game!.state.phase).toBe('action');
    vi.advanceTimersByTime(600);
    // süre doldu: turun kalanı oynandı
    const g = back.game!.state;
    expect(g.current !== 0 || g.phase === 'claim' || g.phase === 'roundOver').toBe(true);
    back.dispose();
    void a;
  });

  it('kalan süre yalnız o sıraya aitken gönderilir (hamleden sonra eski süre gitmez)', () => {
    const { room, a, b } = twoHumans();
    const s = room.game!.state;
    playUntil(room, [null as unknown as FakeClient, b], () => s.phase === 'draw' && s.current === 0);
    vi.advanceTimersByTime(holdEnd(room) > Date.now() ? holdEnd(room) - Date.now() : 0);
    a.msgs.length = 0;
    room.handle(a, { t: 'act', action: { type: 'drawDeck' } });
    const st = a.last('state')!;
    expect(st.turnLeft).toBeUndefined();
    room.dispose();
  });

  it('yeniden bağlanma payı: süresi geçmiş sıra en az pay kadar bekler; dönmeyenin turunu bot bitirir', () => {
    const { room, a, b } = twoHumans();
    const s = room.game!.state;
    playUntil(room, [null as unknown as FakeClient, b], () => s.phase === 'draw' && s.current === 0);
    const snap = viaJson(room.snapshot());
    room.dispose();
    vi.advanceTimersByTime(120_000); // kayıttaki süre çoktan doldu
    const back = Room.restore(snap, T)!;
    const g = back.game!.state;
    // eski kurala göre kopmuş insan 4 sn sonra bota geçerdi; pay (20 sn) boyunca sıra onda
    vi.advanceTimersByTime(19_500);
    expect(g.current).toBe(0);
    expect(g.phase).toBe('draw');
    vi.advanceTimersByTime(1_000);
    expect(g.current !== 0 || g.phase === 'claim' || g.phase === 'roundOver').toBe(true);
    back.dispose();
    void a;
  });

  it('pay içinde sırası gelen dönmemiş insan da pay bitene kadar beklenir', () => {
    const { room, a, b } = twoHumans();
    const s = room.game!.state;
    playUntil(room, [a, b], () => s.phase === 'action' && s.current === 3 && s.players[3].hand.length > 2);
    const snap = viaJson(room.snapshot());
    room.dispose();
    const back = Room.restore(snap, T)!;
    const g = back.game!.state;
    // bot 3 atar, sıra kopmuş insan 0'a geçer: 4 sn değil, pay (20 sn) dolana kadar beklenir
    for (let i = 0; i < 50 && !(g.current === 0 && g.phase === 'draw') && g.phase !== 'roundOver'; i++) vi.advanceTimersByTime(100);
    if (g.phase !== 'roundOver') {
      expect(g.current).toBe(0);
      vi.advanceTimersByTime(12_000);
      expect(g.current).toBe(0);
      expect(g.phase).toBe('draw');
    }
    back.dispose();
  });

  it('gizli izleyici (kaydedilmez) geri yüklenen odaya yeniden bağlanıp izler', () => {
    const { room, a, b } = twoHumans();
    playUntil(room, [a, b], () => room.game!.state.phase === 'action');
    const snap = viaJson(room.snapshot());
    room.dispose();
    const back = Room.restore(snap, T)!;
    const spy = new FakeClient();
    expect(back.spectate(spy)).toBeNull();
    const v = spy.last('spectate')!;
    expect(v.code).toBe('KALI');
    expect(v.view.players[0].hand).toEqual(back.game!.state.players[0].hand);
    expect(v.online).toEqual([false, false, false, false]);
    expect(back.connected).toBe(0);
    back.dispose();
  });

  it('lobi: herkes dönmeden (pay içinde) hazır geri sayımı başlamaz', () => {
    const room = new Room('LOB2', 'solo', 'classic', T);
    const a = new FakeClient();
    const b = new FakeClient();
    room.join(a, 'Ali');
    room.join(b, 'Banu');
    room.handle(b, { t: 'ready', ready: true });
    const snap = viaJson(room.snapshot());
    room.dispose();
    const back = Room.restore(snap, T)!;
    const a2 = new FakeClient();
    back.rejoin(a2, a.last('joined')!.token);
    back.handle(a2, { t: 'ready', ready: true });
    vi.advanceTimersByTime(5_000);
    expect(back.game).toBeNull(); // Banu henüz dönmedi
    const b2 = new FakeClient();
    back.rejoin(b2, b.last('joined')!.token);
    vi.advanceTimersByTime(3_100);
    expect(back.game).not.toBeNull();
    back.dispose();
  });
});

describe('kalıcı oda: geçersiz kayıt', () => {
  it('bilinmeyen sürüm, eski kayıt ve bozuk kayıt atılır; eksik isteğe bağlı alanlar hoş görülür', () => {
    const room = new Room('ESKI', 'solo', 'classic', T);
    room.join(new FakeClient(), 'Ali');
    room.start();
    const snap = room.snapshot();
    room.dispose();
    const raw = viaJson(snap) as Record<string, unknown>;
    expect(Room.restore({ ...raw, v: ROOM_SNAPSHOT_VERSION + 1 }, T)).toBeNull();
    expect(Room.restore({ ...raw, v: undefined }, T)).toBeNull();
    expect(Room.restore({ ...raw, savedAt: Date.now() - ROOM_SUMMARY_TTL_MS - 1 }, T)).toBeNull();
    expect(Room.restore({ ...raw, code: 'X' }, T)).toBeNull();
    expect(Room.restore({ ...raw, game: { phase: 'draw' } }, T)).toBeNull();
    expect(Room.restore(null, T)).toBeNull();
    expect(Room.restore('çöp', T)).toBeNull();
    // eksik alanlar (ileride eklenecekler de yok sayılır): varsayılanla kurulur
    const partial: Record<string, unknown> = { ...raw, koltukSecimi: [0, 1], takasIstegi: null };
    for (const k of ['racks', 'ready', 'charged', 'timer', 'lastActive', 'holdUntil', 'matchDeadline', 'fee', 'table', 'paidOut', 'fixedOrder', 'length']) delete partial[k];
    const back = Room.restore(partial, T);
    expect(back).not.toBeNull();
    expect(back!.game!.state).toEqual((raw as { game: unknown }).game);
    back!.dispose();
  });
});

describe('kalıcı oda: ıstaka eklentisi (§39 A)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('eklentili dizilim kayıttan aynen döner; eklentisiz eski kayıt da yüklenir', () => {
    const { room, a } = twoHumans();
    const hand = room.game!.state.players[0].hand;
    room.handle(a, { t: 'rack', cols: 15, slots: [hand[0].id, null], step: [hand[1].id] });
    const snap = viaJson(room.snapshot()) as RoomSnapshot;
    expect(snap.racks[0]).toEqual({ cols: 15, slots: [hand[0].id, null], step: [hand[1].id] });
    const back = roundTrip(room);
    expect(back.snapshot().racks[0]?.step).toEqual([hand[1].id]);
    back.dispose();
    // eski kayıt: racks'te step alanı hiç yok
    const old = { ...snap, racks: [{ cols: 15, slots: [hand[0].id, null] }, null, null, null] };
    const fromOld = Room.restore(JSON.parse(JSON.stringify(old)), T)!;
    expect(fromOld).not.toBeNull();
    expect(fromOld.snapshot().racks[0]).toEqual({ cols: 15, slots: [hand[0].id, null] });
    fromOld.dispose();
    room.dispose();
  });
});

describe('kalıcı oda: ne zaman yazılır (yazma kotası)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Oyunu sonuna kadar oynatır; yazma (kanca) sayısını, hamle ve sıra değişimi sayısını döner. */
  async function playGame(length: 'short' | 'full', hands = Infinity) {
    const room = new Room('YAZM', 'solo', 'classic', T);
    const a = new FakeClient();
    const b = new FakeClient();
    let puts = 0;
    let deletes = 0;
    let maxBytes = 0;
    room.onPersist = (_r, snap) => {
      if (snap) {
        puts++;
        maxBytes = Math.max(maxBytes, JSON.stringify(snap).length);
      } else deletes++;
    };
    room.length = length;
    room.join(a, 'Ali');
    room.join(b, 'Banu');
    await Promise.resolve();
    const lobbyPuts = puts;
    room.start();
    const g = room.game!;
    let acts = 0;
    const orig = g.act.bind(g);
    g.act = (seat, action) => {
      const r = orig(seat, action);
      if (r.ok) acts++;
      return r;
    };
    let turns = 0;
    let last = g.state.current;
    const clients = [a, b];
    for (let i = 0; i < 200_000 && g.state.phase !== 'gameOver' && g.state.history.length < hands; i++) {
      const s = g.state;
      const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
      if (s.phase === 'roundOver') {
        // yeni el, bağlı herkes hazır verince başlar
        for (const c of clients) room.handle(c, { t: 'act', action: { type: 'nextRound' } });
        await vi.advanceTimersToNextTimerAsync();
      } else if (seat < 2) {
        const wait = holdEnd(room) - Date.now();
        if (wait > 0) await vi.advanceTimersByTimeAsync(wait);
        const c = clients[seat];
        const n = c.msgs.length;
        room.handle(c, { t: 'act', action: decideBotAction(g, seat) });
        if (c.msgs.slice(n).some((m) => m.t === 'error')) {
          // bot önerisi geçmedi: sunucudaki yedek hamle gibi
          const fb = s.phase === 'draw' ? { type: 'drawDeck' as const } : s.phase === 'claim' ? { type: 'claim' as const, want: false } : { type: 'discard' as const, tileId: (g.legalDiscards(seat)[0] ?? s.players[seat].hand[0]).id };
          room.handle(c, { t: 'act', action: fb });
        }
      } else await vi.advanceTimersToNextTimerAsync();
      await Promise.resolve();
      if (s.current !== last) {
        turns++;
        last = s.current;
      }
    }
    await Promise.resolve();
    const result = { puts: puts - lobbyPuts, lobbyPuts, deletes, acts, turns, hands: g.state.history.length, maxBytes, over: g.state.phase === 'gameOver' };
    // herkes ayrılınca (oyun bitti) kayıt silinir
    room.disconnect(a);
    room.disconnect(b);
    await Promise.resolve();
    room.dispose();
    return { ...result, deletesAfter: deletes };
  }

  it('bir el: her hamlede değil, sıra değişiminde yazılır', async () => {
    const r = await playGame('short', 1);
    expect(r.hands).toBe(1);
    expect(r.acts).toBeGreaterThan(2 * r.puts);
    // sıra değişimleri + oyun başı + el sonu (+ birkaç)
    expect(r.puts).toBeLessThanOrEqual(r.turns + 3);
    expect(r.puts).toBeGreaterThanOrEqual(r.turns);
  });

  it('kısa (5 el) ve tam (15 el) oyunun yazma sayısı; oyun bitip herkes çıkınca kayıt silinir', async () => {
    const short = await playGame('short');
    const full = await playGame('full');
    console.log('[kalıcı oda] kısa oyun:', JSON.stringify(short));
    console.log('[kalıcı oda] tam oyun:', JSON.stringify(full));
    for (const r of [short, full]) {
      expect(r.over).toBe(true);
      expect(r.puts).toBeLessThanOrEqual(r.turns + 2 * r.hands + 3);
      expect(r.deletesAfter).toBe(1);
    }
    expect(short.hands).toBe(5);
    expect(full.hands).toBe(15);
  }, 120_000);
});

describe('durum sorulan oda', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('bekletilerek yüklenir: soruldukça ilerlemez, uyandırılınca kaldığı yerden sürer', () => {
    const { room, ta } = twoHumans();
    const kayit = viaJson(room.snapshot());
    room.dispose();
    const back = Room.restore(kayit, T, () => {}, Date.now(), true)!;
    const once = comparable(back.snapshot());
    expect(back.oyunDurumu(ta)).toEqual({ durum: 'suruyor', bagli: false, el: 1, toplam: 15, uzunluk: 'full', esli: false });
    vi.advanceTimersByTime(10 * 60_000);
    back.oyunDurumu(ta);
    expect(comparable(back.snapshot())).toEqual(once);
    back.uyandir();
    const c = new FakeClient();
    expect(back.rejoin(c, ta)).toBe(0);
    expect(back.oyunDurumu(ta)).toMatchObject({ durum: 'suruyor', bagli: true });
    playUntil(back, [c], () => back.game!.state.phase === 'roundOver');
    back.handle(c, { t: 'act', action: { type: 'nextRound' } });
    vi.advanceTimersByTime(10_000); // hazır sayımı
    expect(back.oyunDurumu(ta)).toMatchObject({ durum: 'suruyor', el: 2 });
    back.dispose();
  });

  it('çıkan oyuncunun eski anahtarı ve biten oyun sürüyor görünmez', () => {
    const { room, a, ta, tb } = twoHumans();
    room.leave(a);
    expect(room.oyunDurumu(ta)).toEqual({ durum: 'yok' });
    room.game!.state.phase = 'gameOver';
    expect(room.oyunDurumu(tb)).toEqual({ durum: 'bitti' });
    for (const x of ['', undefined, null, 5]) expect(room.oyunDurumu(x)).toEqual({ durum: 'yok' });
    room.dispose();
  });
});
