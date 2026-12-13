import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client, DEAL_MS, DealInfo, Room, ServerMsg, dealTail, dealTap, newDeal } from '../src';

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  /** Son durum mesajındaki dağıtma bilgisi. */
  get deal(): DealInfo | undefined {
    for (let i = this.msgs.length - 1; i >= 0; i--) {
      const m = this.msgs[i];
      if (m.t === 'state') return m.deal;
    }
    return undefined;
  }
  get states() {
    return this.msgs.filter((m) => m.t === 'state');
  }
}

const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000 };
const PREP = DEAL_MS.prep;

/** Koltuk 3'teki insan ilk elin dağıtanı (başlayan koltuk 0, bot). */
function dealerRoom(pref: boolean | null = true) {
  const room = new Room('DAGT', 'solo', 'classic', T);
  const a = new FakeClient();
  room.join(a, 'Ali');
  room.handle(a, { t: 'seat', seat: 3 });
  if (pref !== null) room.handle(a, { t: 'dealPref', byHand: pref });
  room.start();
  return { room, a };
}

describe('dağıtma durum makinesi (§34, §44)', () => {
  it('iki dokunuş: hazırlıktan önce dokunuş düşer, sonra 1. ve 2. adım', () => {
    const d = newDeal(1, true, 0);
    expect(d.dealer).toBe(0);
    expect(d.until).toBe(PREP + DEAL_MS.ready);
    expect(dealTap(d, PREP - 1)).toBe(false);
    expect(dealTap(d, PREP)).toBe(true);
    expect(d.step).toBe(1);
    expect(d.until).toBe(PREP + DEAL_MS.step1 + DEAL_MS.gap);
    // çok sık dokunuş düşer
    expect(dealTap(d, PREP + 10)).toBe(false);
    expect(dealTap(d, PREP + 200)).toBe(true);
    expect(d.step).toBe(2);
    expect(d.auto).toBe(false);
    // 2. adım 1. adımın animasyonu bitince oynar
    expect(dealTail(d, PREP + 200)).toBe(DEAL_MS.step1 - 200 + DEAL_MS.step2 + DEAL_MS.rest);
    expect(dealTap(d, PREP + 400)).toBe(false);
  });

  it('dokunarak dağıtmayan için hemen otomatik; hazırlık da beklenir', () => {
    const d = newDeal(2, false, 0);
    expect(d.step).toBe(2);
    expect(d.auto).toBe(true);
    expect(d.autoFrom).toBe(0);
    expect(dealTail(d, 0)).toBe(PREP + DEAL_MS.auto + DEAL_MS.rest);
  });
});

describe('odada dağıtma', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('eski istemci (dealPref yok): dağıtma yok, eskisi gibi', () => {
    const { room, a } = dealerRoom(null);
    expect(a.states.every((m) => m.t === 'state' && m.deal === undefined)).toBe(true);
    // bot başlayan el başı beklemesinden sonra oynar
    const s = room.game!.state;
    vi.advanceTimersByTime(T.roundHoldMs + 6000);
    expect(s.players[0].discards.length > 0 || s.current !== 0).toBe(true);
    room.dispose();
  });

  it('dağıtan dokunana dek kimse oynamaz; iki dokunuşla dağıtılır', () => {
    const { room, a } = dealerRoom();
    const s = room.game!.state;
    // görünüm: alıcı koltuk 0 (dağıtan), başlayan sağında (görünümde 1)
    expect(a.deal).toMatchObject({ dealer: 0, starter: 1, step: 0, auto: false });
    vi.advanceTimersByTime(PREP + 4000);
    expect(s.players[0].discards.length).toBe(0);
    room.handle(a, { t: 'dealTap' });
    expect(a.deal).toMatchObject({ step: 1, auto: false });
    vi.advanceTimersByTime(500);
    room.handle(a, { t: 'dealTap' });
    expect(a.deal).toMatchObject({ step: 2, auto: false });
    // dağıtmanın sonu + el başı beklemesi boyunca bot yine beklemede
    vi.advanceTimersByTime(T.roundHoldMs);
    expect(s.players[0].discards.length).toBe(0);
    vi.advanceTimersByTime(DEAL_MS.step1 + DEAL_MS.step2 + DEAL_MS.rest + 6000);
    expect(s.players[0].discards.length > 0 || s.current !== 0).toBe(true);
    room.dispose();
  });

  it('dağıtan olmayanın dokunuşu yok sayılır', () => {
    const { room, a } = dealerRoom();
    const b = new FakeClient();
    // oyun başladı: ikinci insan yok; koltuk 0 bottur. Dağıtan olmayan koltuktan gelen dokunuş = yabancı istemci
    room.handle(b, { t: 'dealTap' });
    vi.advanceTimersByTime(PREP);
    room.handle(b, { t: 'dealTap' });
    expect(a.deal).toMatchObject({ step: 0 });
    room.dispose();
  });

  it('dokunmazsa hazır + 5 sn sonra kendiliğinden dağıtılır', () => {
    const { room, a } = dealerRoom();
    vi.advanceTimersByTime(PREP + DEAL_MS.ready - 10);
    expect(a.deal).toMatchObject({ step: 0 });
    vi.advanceTimersByTime(20);
    expect(a.deal).toMatchObject({ step: 2, auto: true });
    room.dispose();
  });

  it('1. dokunuştan sonra beklerse kalan (2. adım) kendiliğinden', () => {
    const { room, a } = dealerRoom();
    vi.advanceTimersByTime(PREP);
    room.handle(a, { t: 'dealTap' });
    vi.advanceTimersByTime(DEAL_MS.step1 + DEAL_MS.gap + 10);
    expect(a.deal).toMatchObject({ step: 2, auto: true });
    room.dispose();
  });

  it('ayarı kapalı dağıtan için hemen otomatik; dealTap all da kalanı dağıtır', () => {
    const off = dealerRoom(false);
    expect(off.a.deal).toMatchObject({ step: 2, auto: true });
    off.room.dispose();
    const on = dealerRoom();
    on.room.handle(on.a, { t: 'dealTap', all: true });
    expect(on.a.deal).toMatchObject({ step: 2, auto: true });
    on.room.dispose();
  });

  it('dağıtan bot ise dağıtma hemen otomatik', () => {
    const room = new Room('DAGB', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali'); // koltuk 0 başlar, dağıtan koltuk 3 (bot)
    room.handle(a, { t: 'dealPref', byHand: true });
    room.start();
    expect(a.deal).toMatchObject({ dealer: 3, starter: 0, step: 2, auto: true });
    room.dispose();
  });

  it('dağıtanın bağlantısı koparsa kalan kendiliğinden', () => {
    const { room, a } = dealerRoom();
    const b = new FakeClient();
    room.disconnect(a);
    expect(room.game!.state.players[0].discards.length).toBe(0);
    // yeniden bağlanan dağıtmayı bitmiş görür
    room.rejoin(b, room.snapshot().seats[3]!.token);
    room.handle(b, { t: 'dealPref', byHand: true });
    room.handle(b, { t: 'dealTap' });
    expect(b.deal === undefined || (b.deal.step === 2 && b.deal.auto)).toBe(true);
    room.dispose();
  });

  it('dağıtma sürerken gelen hamle dağıtmayı bitirir ve geçerli olur', () => {
    const room = new Room('DAGH', 'solo', 'classic', T);
    const dealer = new FakeClient();
    const old = new FakeClient();
    room.join(old, 'Eski'); // koltuk 0: başlayan, eski istemci
    room.join(dealer, 'Dağıtan'); // koltuk 1
    room.handle(dealer, { t: 'seat', seat: 3 });
    room.handle(dealer, { t: 'dealPref', byHand: true });
    room.start();
    expect(dealer.deal).toMatchObject({ step: 0 });
    // dağıtım rastgele: ilk taş okey olabilir (N19 reddeder); atılabilir taş seçilir
    const tile = room.game!.legalDiscards(0)[0].id;
    room.handle(old, { t: 'act', action: { type: 'discard', tileId: tile } });
    expect(room.game!.state.players[0].discards.length).toBe(1);
    expect(dealer.states.some((m) => m.t === 'state' && m.deal?.step === 2 && m.deal.auto)).toBe(true);
    room.dispose();
  });

  it('dağıtma kayda yazılmaz; geri yüklenen oda dağıtmayı atlar', () => {
    const { room } = dealerRoom();
    const snap = JSON.parse(JSON.stringify(room.snapshot()));
    expect(JSON.stringify(snap)).not.toContain('"deal"');
    expect(snap.timer).toBeNull();
    const back = Room.restore(snap, T)!;
    const c = new FakeClient();
    back.rejoin(c, snap.seats[3].token);
    expect(c.deal).toBeUndefined();
    room.dispose();
    back.dispose();
  });
});
