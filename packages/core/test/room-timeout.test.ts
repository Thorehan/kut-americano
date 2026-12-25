import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client, Game, Meld, Room, ServerMsg, Tile, asSeri, decideBotAction, timeoutAction } from '../src';
import { tiles } from './helpers';

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
}

// gerçek süreler (ölçek 1): insan 45 sn, bot hamlesi ~1 sn
const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000 };

/** Koltuk 0 çekme kararındaysa ortadan çeker; yan taş isteğini botlar cevaplar, oynama aşamasına gelinir. */
function drawIfNeeded(room: Room, a: FakeClient) {
  const s = room.game!.state;
  if (s.phase === 'draw') room.handle(a, { t: 'act', action: { type: 'drawDeck' } });
  for (let i = 0; i < 400 && s.phase === 'claim'; i++) vi.advanceTimersByTime(100);
  expect(s.current).toBe(0);
  expect(s.phase).toBe('action');
}

describe('süre aşımı: turun kalanı hemen oynanır (§29 karar 4)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** İnsan (koltuk 0) sıra kendisindeyken; hiçbir hamle yapmaz. */
  function untilMyTurn(room: Room) {
    const s = room.game!.state;
    for (let i = 0; i < 2000 && !(s.current === 0 && (s.phase === 'draw' || s.phase === 'action')); i++) vi.advanceTimersByTime(100);
    expect(s.current).toBe(0);
  }

  it('süre bir kez dolunca tek tetiklemede tur biter ve sıra sonrakine geçer', () => {
    const room = new Room('ZAMN', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    untilMyTurn(room);
    drawIfNeeded(room, a);
    const s = room.game!.state;
    const discards = s.players[0].discards.length;
    const hand = s.players[0].hand.length;
    // süre dolmadan hiçbir şey olmaz
    vi.advanceTimersByTime(T.turnMs - 200);
    expect(s.current).toBe(0);
    expect(s.players[0].discards.length).toBe(discards);
    // süre dolar (el başı beklemesi dahil en fazla 3,5 sn daha): tur tek seferde biter
    vi.advanceTimersByTime(T.roundHoldMs + 400);
    const passed = s.current !== 0 || s.phase === 'claim' || s.phase === 'roundOver';
    expect(passed).toBe(true);
    // ya bir taş attı ya da el bitti (bitirdiyse elde taş kalmaz)
    expect(s.players[0].discards.length > discards || s.phase === 'roundOver' || s.players[0].hand.length < hand).toBe(true);
    room.dispose();
  });

  it('bağlantısı kopmuş oyuncunun turu da süre dolunca tek seferde biter', () => {
    const room = new Room('ZAMN', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    untilMyTurn(room);
    room.disconnect(a);
    const s = room.game!.state;
    vi.advanceTimersByTime(T.roundHoldMs + T.disconnectGraceMs + 200);
    expect(s.current !== 0 || s.phase === 'claim' || s.phase === 'roundOver').toBe(true);
    room.dispose();
  });

  it('oynayan oyuncunun süresi her hamlede yenilenir (değişmedi)', () => {
    const room = new Room('ZAMN', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    untilMyTurn(room);
    const s = room.game!.state;
    vi.advanceTimersByTime(T.roundHoldMs);
    if (s.phase === 'draw') {
      vi.advanceTimersByTime(T.claimMs - 1000);
      room.handle(a, { t: 'act', action: { type: 'drawDeck' } });
      for (let i = 0; i < 400 && (s.phase as string) === 'claim'; i++) vi.advanceTimersByTime(100);
      expect(s.phase).toBe('action');
      // çektikten sonra yeni 45 sn: eski süre dolsa da sıra hâlâ onda
      vi.advanceTimersByTime(T.turnMs - 1000);
      expect(s.current).toBe(0);
      expect(s.phase).toBe('action');
    }
    room.dispose();
  });
});

describe('kopup dönmek süreyi sıfırlamaz (§29 karar 5)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Koltuk 0'ın sırası başlamış ve el başı beklemesi geçmiş olsun (insanlar hamle yapmaz). */
  function myTurnStarted(room: Room) {
    const s = room.game!.state;
    for (let i = 0; i < 2000 && !(s.current === 0 && (s.phase === 'draw' || s.phase === 'action')); i++) vi.advanceTimersByTime(100);
    expect(s.current).toBe(0);
    vi.advanceTimersByTime(T.roundHoldMs);
    expect(s.current).toBe(0);
  }

  it('sıra 10 sn sürmüşken kopup dönen: bitiş anı aynı, turnLeft kalan süre', () => {
    const room = new Room('KARR', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    myTurnStarted(room);
    drawIfNeeded(room, a);
    const token = (a.msgs.find((m) => m.t === 'joined') as { token: string }).token;
    const at = room.snapshot().timer!.at;
    vi.advanceTimersByTime(10_000);
    room.disconnect(a);
    vi.advanceTimersByTime(2_000); // kopukluk payı (4 sn) içinde döner
    const a2 = new FakeClient();
    room.rejoin(a2, token);
    expect(room.snapshot().timer!.at).toBe(at);
    const st = [...a2.msgs].reverse().find((m) => m.t === 'state') as { turnLeft?: number };
    expect(st.turnLeft).toBe(at - Date.now());
    expect(Math.abs(st.turnLeft! - (T.turnMs - 12_000))).toBeLessThanOrEqual(T.roundHoldMs);
    room.dispose();
  });

  it('başka koltuğun kopup dönmesi sırası olanın süresini değiştirmez', () => {
    const room = new Room('KARR', 'solo', 'classic', T);
    const a = new FakeClient();
    const b = new FakeClient();
    room.join(a, 'Ali');
    room.join(b, 'Banu');
    room.start();
    const tb = (b.msgs.find((m) => m.t === 'joined') as { token: string }).token;
    // Banu (koltuk 1) sırasını bekler; Ali'nin sırası gelene kadar Banu'nunki bot gibi oynanmasın diye
    // Banu hemen oynar
    const s = room.game!.state;
    for (let i = 0; i < 4000 && !(s.current === 0 && (s.phase === 'draw' || s.phase === 'action')); i++) {
      const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
      if (seat === 1 && s.phase !== 'roundOver') room.handle(b, { t: 'act', action: decideBotAction(room.game!, 1) });
      else vi.advanceTimersByTime(100);
    }
    expect(s.current).toBe(0);
    vi.advanceTimersByTime(T.roundHoldMs);
    if (s.phase === 'draw') room.handle(a, { t: 'act', action: { type: 'drawDeck' } });
    for (let i = 0; i < 400 && s.phase === 'claim'; i++) {
      if (s.claim!.queue[0] === 1) room.handle(b, { t: 'act', action: { type: 'claim', want: false } });
      else vi.advanceTimersByTime(100);
    }
    const at = room.snapshot().timer!.at;
    vi.advanceTimersByTime(8_000);
    room.disconnect(b);
    expect(room.snapshot().timer!.at).toBe(at);
    vi.advanceTimersByTime(1_000);
    room.rejoin(new FakeClient(), tb);
    expect(room.snapshot().timer!.at).toBe(at);
    room.dispose();
  });

  it('süre kopukken dolduysa dönen oyuncuya yeni süre verilmez: tur bir kez hemen oynanır', () => {
    const room = new Room('KARR', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    myTurnStarted(room);
    drawIfNeeded(room, a);
    const token = (a.msgs.find((m) => m.t === 'joined') as { token: string }).token;
    const s = room.game!.state;
    const at = room.snapshot().timer!.at;
    vi.advanceTimersByTime(at - Date.now() - 1_000);
    room.disconnect(a); // son 1 sn'de koptu
    vi.advanceTimersByTime(2_500); // süre kopukken doldu; kopukluk payı (4 sn) henüz bitmedi
    expect(s.current).toBe(0);
    const discards = s.players[0].discards.length;
    room.rejoin(new FakeClient(), token);
    vi.advanceTimersByTime(0);
    // dönünce süre baştan başlamadı: turun kalanı hemen ve bir kez oynandı
    expect(s.current !== 0 || s.phase === 'claim' || s.phase === 'roundOver').toBe(true);
    expect(s.players[0].discards.length).toBeLessThanOrEqual(discards + 1);
    room.dispose();
  });
});

describe('yandan al / ortadan çek kararı kısa', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** Koltuk 0'ın yandan alma kararına kadar oynatır (el başı beklemesi geçmiş). */
  function myDraw() {
    const room = new Room('CEKM', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    const s = room.game!.state;
    for (let i = 0; i < 4000 && !(s.current === 0 && s.phase === 'draw' && s.pendingDiscard && s.deck.length > 20); i++) {
      const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
      if (s.phase === 'roundOver') room.handle(a, { t: 'act', action: { type: 'nextRound' } });
      else if (seat === 0 && Date.now() >= (room as unknown as { holdUntil: number }).holdUntil) room.handle(a, { t: 'act', action: decideBotAction(room.game!, 0) });
      else vi.advanceTimersByTime(50);
    }
    expect(s.phase).toBe('draw');
    return { room, a, s };
  }

  it('süre dolunca ortadan çekilir, tur oyuncuda kalır; toplam süre 45 sn (eskiden 45 + 45)', () => {
    const { room, s } = myDraw();
    expect(room.snapshot().timer!.at - Date.now()).toBeLessThanOrEqual(T.claimMs);
    const side = s.pendingDiscard!.tile.id;
    vi.advanceTimersByTime(T.claimMs + 10);
    expect(s.phase).not.toBe('draw');
    expect(s.current).toBe(0);
    for (let i = 0; i < 400 && s.phase === 'claim'; i++) vi.advanceTimersByTime(50);
    expect(s.phase).toBe('action');
    expect(s.sideTaken?.seat === 0 && s.sideTaken.tileId === side).toBe(false);
    const left = room.snapshot().timer!.at - Date.now();
    expect(left).toBeLessThanOrEqual(T.turnMs - T.claimMs);
    expect(left).toBeGreaterThan(T.turnMs - T.claimMs - 100);
    vi.advanceTimersByTime(left + 10);
    expect(s.current !== 0 || s.phase !== 'action').toBe(true);
    room.dispose();
  });

  it('kendisi çeken oyuncu oynamak için tam 45 sn alır', () => {
    const { room, a, s } = myDraw();
    drawIfNeeded(room, a);
    expect(room.snapshot().timer!.at - Date.now()).toBeGreaterThan(T.turnMs - 150);
    expect(s.current).toBe(0);
    room.dispose();
  });
});

// Kullanıcı: "okeyse elde bulundurmaya devam etsin". Süresi dolan insan için yalnız zorunlu hamle: çek, okey olmayan taş at.
describe('süre dolunca yalnız zorunlu hamle: okey elde kalır', () => {
  /** Sıra koltuk 0'da, oynama aşaması; yerde kırmızı 5-6-7 serisi. */
  function setup(hand: string, opened = true) {
    const g = new Game({ seed: 4 });
    const s = g.state;
    s.current = 0;
    s.phase = 'action';
    s.pendingDiscard = null;
    s.claim = null;
    s.melds = [{ ...asSeri(tiles('r5 r6 r7'))!, id: 1, owner: 1 } as Meld];
    const p = s.players[0];
    p.hand = tiles(hand);
    p.opened = opened;
    return g;
  }
  const name = (g: Game, a: ReturnType<typeof timeoutAction>) => {
    if (a.type !== 'discard') return a.type;
    const t = g.state.players[0].hand.find((x) => x.id === a.tileId)!;
    return t.joker ? 'J' : `${t.color![0]}${t.value}`;
  };

  it('çekme sırasında ortadan çeker (yan taş almaz)', () => {
    const g = setup('k1 k2');
    g.state.phase = 'draw';
    g.state.pendingDiscard = { tile: tiles('b9')[0], from: 3 } as never;
    expect(timeoutAction(g, 0)).toEqual({ type: 'drawDeck' });
  });

  it('okey ve işlek taş atılmaz; eli en az bozan taş atılır', () => {
    const g = setup('J r8 k1 k2 k3 b9');
    expect(name(g, timeoutAction(g, 0))).toBe('b9');
  });

  it('açmamış oyuncu da okeyi tutar, açabilecek olsa bile per açılmaz', () => {
    const g = setup('J J r1 r2 r3 y1 y2 y3 b1 b2 b3 k9 k10 k11 k12 k13 y9 y10 y11 b6 b7 r12', false);
    const a = timeoutAction(g, 0);
    expect(a.type).toBe('discard');
    expect(name(g, a)).not.toBe('J');
  });

  it('elde okeyden başka yalnız işlek taş varsa işlek atılır (ceza), okey değil', () => {
    const g = setup('J r8 r4');
    expect(['r8', 'r4']).toContain(name(g, timeoutAction(g, 0)));
  });

  it('yandan alınan taş ve eşi atılmaz', () => {
    const g = setup('J b9 b9 k1 k2 k3 y12');
    const [, side, twin] = g.state.players[0].hand;
    g.state.sideTaken = { seat: 0, tileId: side.id, color: side.color, value: side.value };
    const a = timeoutAction(g, 0) as { tileId: number };
    expect([side.id, twin.id]).not.toContain(a.tileId);
    expect(name(g, a as never)).toBe('y12');
  });

  it('elde yalnız okey kaldıysa en az zararlı yasal hamle: iki okey çift okeyle, tek okey okeyle bitirir', () => {
    expect(timeoutAction(setup('J J'), 0)).toEqual({ type: 'finishDoubleOkey' });
    const g = setup('J');
    expect(name(g, timeoutAction(g, 0))).toBe('J');
    expect(g.act(0, timeoutAction(g, 0)).ok).toBe(true);
    expect(g.state.history[0].finishType).toBe('okey');
  });
});

describe('odada süre dolunca: per açılmaz, işlenmez, okey yere konmaz', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  // botun hemen açacağı el: iki okeyli, çok perli
  const RICH = 'J J r1 r2 r3 r4 y1 y2 y3 y4 b1 b2 b3 b4 k1 k2 k3 k4 k9 k10 k11 b12';

  function atMyAction(disconnect: boolean) {
    const room = new Room('OKEY', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    room.start();
    const s = room.game!.state;
    for (let i = 0; i < 2000 && !(s.current === 0 && (s.phase === 'draw' || s.phase === 'action')); i++) vi.advanceTimersByTime(100);
    drawIfNeeded(room, a);
    s.players[0].hand = tiles(RICH);
    const jokers = s.players[0].hand.filter((t) => t.joker).map((t) => t.id);
    expect(decideBotAction(room.game!, 0).type).toBe('lay'); // eskiden süre dolunca bot bu eli açardı
    if (disconnect) room.disconnect(a);
    return { room, s, jokers, melds: s.melds.length, logAt: s.log.length };
  }

  for (const kop of [false, true])
    it(kop ? 'kopmuş oyuncu' : 'bağlı oyuncu', () => {
      const { room, s, jokers, melds, logAt } = atMyAction(kop);
      // botlar bu sürede eli bitirebilir: el bitince dur (elde okey cezası ve yeni dağıtım bu testin konusu değil)
      for (let ms = T.turnMs + T.roundHoldMs + T.disconnectGraceMs + 500; ms > 0 && s.phase !== 'roundOver' && s.phase !== 'gameOver'; ms -= 10) vi.advanceTimersByTime(10);
      const me = s.players[0];
      expect(me.opened).toBe(false);
      expect(s.melds.filter((m) => m.owner === 0)).toHaveLength(0);
      expect(s.melds.length).toBeGreaterThanOrEqual(melds);
      const held = new Set(me.hand.map((t: Tile) => t.id));
      expect(jokers.every((id) => held.has(id))).toBe(true);
      // yalnız çek / at (kopmuşta sonraki turları da böyle geçer); sonraki oyuncu yandan almış olabilir: olay kaydına bakılır
      const mine = s.log.slice(logAt).filter((e) => e.seat === 0 && e.type !== 'okeyHeld');
      expect(mine[0].type).toBe('discard');
      expect(mine.every((e) => ['discard', 'drawDeck', 'pass'].includes(e.type))).toBe(true);
      expect(mine.every((e) => e.type !== 'discard' || !e.tile!.joker)).toBe(true);
      if (!kop) expect(me.hand).toHaveLength(21);
      room.dispose();
    });
});
