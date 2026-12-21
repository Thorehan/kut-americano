import { describe, expect, it } from 'vitest';
import { Client, Room, ServerMsg, cleanRack, testerPassOk, isTesterRecord, normalizeTesterPass, TESTER_MARK } from '../src';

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

const T = { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 60_000, roundHoldMs: 10, disconnectGraceMs: 1000 };

function started() {
  const room = new Room('SPEC', 'solo', 'classic', T);
  const [ta, tb] = room.prepareMatch([{ name: 'A' }, { name: 'B' }], 'short', 20_000);
  const a = new FakeClient();
  const b = new FakeClient();
  room.join(a, 'A', {}, ta);
  room.join(b, 'B', {}, tb);
  return { room, a, b };
}

describe('test oyuncusu: gizli izleme', () => {
  it('şifre: istemci kendi başına doğrulayamaz (sunucuya bağlı değilse kapalı); büyük/küçük harf ve boşluk normalize edilir', async () => {
    expect(await testerPassOk('')).toBe(false);
    expect(await testerPassOk('yanlis')).toBe(false);
    expect(normalizeTesterPass('  ABÇ1 ')).toBe('abç1');
  });

  it('test kodu kullanmış hesap test oyuncusudur', () => {
    expect(isTesterRecord({ redeemed: [TESTER_MARK] })).toBe(true);
    expect(isTesterRecord({ redeemed: ['0'.repeat(64)] })).toBe(false);
    expect(isTesterRecord({ redeemed: [] })).toBe(false);
    expect(isTesterRecord(null)).toBe(false);
  });

  it('izleyici herkesin elini ve dizilimini görür; oyunculara görünmez', () => {
    const { room, a, b } = started();
    const g = room.game!;
    const hand = g.state.players[0].hand;
    room.handle(a, { t: 'rack', cols: 15, slots: [hand[1].id, null, hand[0].id, 99999] });
    const spy = new FakeClient();
    expect(room.spectate(spy)).toBeNull();
    const v = spy.last('spectate')!;
    expect(v.view.players.every((p) => p.hand.every((t) => t.id >= 0))).toBe(true);
    expect(v.racks[0]).toEqual({ cols: 15, slots: [hand[1].id, null, hand[0].id, null] });
    // oyuncuların görünümünde başkasının eli gizli, dizilim el bitmeden gönderilmez
    const st = b.last('state')!;
    expect(st.view.players[1].hand.every((t) => t.id < 0)).toBe(true);
    expect(st.racks).toBeUndefined();
    // koltuklarda izleyici yok
    expect(room.connected).toBe(2);
    room.disconnect(spy);
    expect(room.connected).toBe(2);
    expect(room.summary()?.players.map((p) => p.human)).toEqual([true, true, false, false]);
    room.dispose();
  });

  it('ıstaka eklentisi (§39 A): dizilimle gelir, süzülür; eski biçim (eklentisiz) aynen çalışır', () => {
    const { room, a } = started();
    const hand = room.game!.state.players[0].hand;
    // yeni istemci: ıstaka sıraları + eklenti; elde olmayan ve tekrar eden taş boş yuva olur
    room.handle(a, { t: 'rack', cols: 15, slots: [hand[0].id, null], step: [null, hand[1].id, hand[0].id, 99999] });
    const spy = new FakeClient();
    room.spectate(spy);
    expect(spy.last('spectate')!.racks[0]).toEqual({ cols: 15, slots: [hand[0].id, null], step: [null, hand[1].id, null, null] });
    // boş eklenti yazılmaz; eski istemci (step yok) eskisi gibi
    room.handle(a, { t: 'rack', cols: 15, slots: [hand[2].id], step: [null, null] });
    expect('step' in spy.last('spectate')!.racks[0]!).toBe(false);
    room.handle(a, { t: 'rack', cols: 15, slots: [hand[3].id] });
    expect(spy.last('spectate')!.racks[0]).toEqual({ cols: 15, slots: [hand[3].id] });
    // bozuk eklenti yalnız eklentiyi düşürür
    expect(cleanRack({ cols: 15, slots: [hand[0].id], step: 'x' }, hand)).toEqual({ cols: 15, slots: [hand[0].id] });
    expect(cleanRack({ cols: 15, slots: [hand[0].id], step: new Array(41).fill(null) }, hand)).toEqual({ cols: 15, slots: [hand[0].id] });
    room.dispose();
  });

  it('bekleyen arkadaş odası listede görünür; lobi değişince oda listesi güncellenir (§28 A1, A5)', () => {
    const room = new Room('BEKL', 'solo', 'classic', T);
    const updates: string[] = [];
    room.onUpdate = (r) => updates.push(r.summary()?.status ?? 'yok');
    expect(room.summary()).toBeNull(); // kimse yok
    const a = new FakeClient();
    room.join(a, 'Ali');
    let sm = room.summary()!;
    expect(sm.status).toBe('waiting');
    expect(sm.match).toBe(false);
    expect(sm.players.map((p) => p.name)).toEqual(['Ali', '', '', '']);
    expect(sm.total).toBe(15);
    expect(sm.round).toBe(0);
    expect(updates).toEqual(['waiting']);
    room.handle(a, { t: 'settings', mode: 'team', ruleOrder: 'classic', rules: [0, 14] });
    sm = room.summary()!;
    expect(sm.total).toBe(2);
    expect(sm.rules).toEqual([0, 14]);
    expect(sm.mode).toBe('team');
    room.handle(a, { t: 'start' });
    expect(room.summary()!.status).toBe('playing');
    expect(room.summary()!.round).toBe(1);
    expect(updates.at(-1)).toBe('playing');
    room.dispose();
  });

  it('izleyici bekleyen odada bekleme ekranını görür, oyun başlayınca masaya geçer (§28 A3)', () => {
    const room = new Room('BEKL', 'solo', 'classic', T);
    const a = new FakeClient();
    room.join(a, 'Ali');
    const spy = new FakeClient();
    expect(room.spectate(spy)).toBeNull();
    let lob = spy.last('spectateLobby')!;
    expect(lob.lobby.yourSeat).toBe(-1);
    expect(lob.lobby.seats.map((x) => x.name)).toEqual(['Ali', '', '', '']);
    expect(lob.lobby.seats.some((x) => x.you)).toBe(false);
    // biri gelince izleyici de görür; koltuklarda izleyici yok
    const b = new FakeClient();
    room.join(b, 'Banu');
    lob = spy.last('spectateLobby')!;
    expect(lob.lobby.seats.map((x) => x.name)).toEqual(['Ali', 'Banu', '', '']);
    expect(room.connected).toBe(2);
    expect(spy.last('spectate')).toBeUndefined();
    room.handle(a, { t: 'start' });
    const v = spy.last('spectate')!;
    expect(v.view.players[0].name).toBe('Ali');
    expect(v.view.players.every((p) => p.hand.every((t) => t.id >= 0))).toBe(true);
    // oyun sürerken lobi mesajı izleyiciye gitmez
    const n = spy.msgs.filter((m) => m.t === 'spectateLobby').length;
    room.disconnect(b);
    expect(spy.msgs.filter((m) => m.t === 'spectateLobby').length).toBe(n);
    room.dispose();
  });

  it('dizilim yalnız eldeki taşları kabul eder', () => {
    const hand = [{ id: 5, color: 'red' as const, value: 1, joker: false }];
    expect(cleanRack({ cols: 15, slots: [5, 5, 7] }, hand)).toEqual({ cols: 15, slots: [5, null, null] });
    expect(cleanRack({ cols: 3, slots: [] }, hand)).toBeNull();
    expect(cleanRack({ cols: 15, slots: new Array(31).fill(null) }, hand)).toBeNull();
  });
});
