import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Client,
  Game,
  LAYOFF_END_LIMIT,
  LAYOFF_LIMIT_ERROR,
  Meld,
  Room,
  ServerMsg,
  asKut,
  asSeri,
  canFinishThisTurn,
  decideBotAction,
  findMeldPlans,
} from '../src';
import { tiles } from './helpers';

/**
 * İstişare §31: aynı sırada aynı serinin aynı ucuna en fazla 2 taş işlenir. İki uç ayrı sayılır,
 * başka perler serbest, okey taş sayılır, okey alma sayılmaz; sınır yüzünden işlenemeyen taş yine işlektir.
 */

function ok(r: ReturnType<Game['act']>) {
  if (!r.ok) throw new Error(r.error);
  return r;
}

let meldId = 700;
function meld(owner: number, spec: string, kind: 'seri' | 'kut' = 'seri'): Meld {
  const sh = kind === 'seri' ? asSeri(tiles(spec)) : asKut(tiles(spec));
  if (!sh) throw new Error('geçersiz per: ' + spec);
  return { ...sh, id: meldId++, owner };
}

/** Sıra bende (koltuk 0), kuralım açık ve bu sırada açmadım. */
function setup(hand: string, melds: Meld[]) {
  const g = new Game({ seed: 21 });
  const s = g.state;
  expect(g.contract.mode).toBe('normal');
  const p = s.players[0];
  p.hand = tiles(hand);
  p.opened = true;
  p.openedThisTurn = false;
  s.melds = melds;
  s.current = 0;
  s.phase = 'action';
  return g;
}

const tile = (g: Game, spec: string, seat = 0) => {
  const color = { r: 'red', y: 'yellow', b: 'blue', k: 'black' }[spec[0]];
  const t = g.state.players[seat].hand.find((x) => (spec === 'J' ? x.joker : !x.joker && x.color === color && x.value === Number(spec.slice(1))));
  if (!t) throw new Error('elde yok: ' + spec);
  return t;
};
const add = (g: Game, spec: string, m: Meld, at?: 'start' | 'end') => g.act(0, { type: 'addToMeld', tileId: tile(g, spec).id, meldId: m.id, at });
const values = (g: Game, m: Meld) => g.state.melds.find((x) => x.id === m.id)!.tiles.map((t) => (t.joker ? 'J' : t.value));

/** Sıra `to` koltuğunun oynama evresine gelene kadar herkes çeker ve atar (isteklere hayır). */
function passAround(g: Game, to = 0) {
  const s = g.state;
  for (let i = 0; i < 200; i++) {
    if (s.phase === 'claim') {
      ok(g.act(s.claim!.queue[0], { type: 'claim', want: false }));
      continue;
    }
    if (s.current === to && s.phase === 'action') return;
    if (s.phase === 'draw') {
      ok(g.act(s.current, { type: 'drawDeck' }));
      continue;
    }
    const seat = s.current;
    const hand = s.players[seat].hand;
    const t = hand.find((x) => !x.joker && x.id !== s.sideTaken?.tileId) ?? hand[0];
    ok(g.act(seat, { type: 'discard', tileId: t.id }));
  }
  throw new Error('sıra dönmedi');
}

describe('aynı tur aynı ucuna en fazla 2 taş (§31)', () => {
  it('3-4-5 serisine aynı sırada 6 ve 7 işlenir, 8 reddedilir', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 r7 r8 k1 b9', [a]);
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    const r = add(g, 'r8', a);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe(LAYOFF_LIMIT_ERROR);
    expect(values(g, a)).toEqual([3, 4, 5, 6, 7]);
    expect(g.state.players[0].hand).toHaveLength(3);
    expect(LAYOFF_END_LIMIT).toBe(2);
    // sayaç kaydı: per + uç
    expect(g.state.addsThisTurn).toEqual({ [`${a.id}:end`]: 2 });
  });

  it('iki uç ayrı sayılır: sola 2 + sağa 2 aynı sırada olur', () => {
    const a = meld(2, 'r5 r6 r7');
    const g = setup('r4 r3 r8 r9 k1', [a]);
    ok(add(g, 'r4', a));
    ok(add(g, 'r8', a));
    ok(add(g, 'r3', a));
    ok(add(g, 'r9', a));
    expect(values(g, a)).toEqual([3, 4, 5, 6, 7, 8, 9]);
    expect(g.state.addsThisTurn).toEqual({ [`${a.id}:start`]: 2, [`${a.id}:end`]: 2 });
  });

  it('kullanıcının örneği: soldan 1, sağdan 6-7 olur; sağa 8 olmaz', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r2 r6 r7 r8 k1', [a]);
    ok(add(g, 'r2', a));
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    expect(add(g, 'r8', a).ok).toBe(false);
  });

  it('başka perlere işleme serbest (toplam sınır yok)', () => {
    const a = meld(1, 'r3 r4 r5');
    const b = meld(3, 'b3 b4 b5');
    const k = meld(2, 'y9 b9 k9', 'kut');
    const g = setup('r6 r7 b6 b7 b2 b1 r9 k1', [a, b, k]);
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    ok(add(g, 'b6', b));
    ok(add(g, 'b7', b));
    ok(add(g, 'b2', b));
    ok(add(g, 'b1', b));
    // küt etkilenmez
    ok(add(g, 'r9', k));
    expect(values(g, b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(g.state.melds.find((m) => m.id === k.id)!.tiles).toHaveLength(4);
  });

  it('sonraki sırada aynı uca yine işlenir (sayaç sıra başında sıfırlanır)', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 r7 r8 k1 b11 y13', [a]);
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    expect(add(g, 'r8', a).ok).toBe(false);
    ok(g.act(0, { type: 'discard', tileId: tile(g, 'y13').id }));
    passAround(g, 1);
    expect(g.state.addsThisTurn).toEqual({});
    passAround(g, 0);
    ok(add(g, 'r8', a));
    expect(values(g, a)).toEqual([3, 4, 5, 6, 7, 8]);
  });

  it('o sırada dizilen seriye de uygulanır (§21 ile birlikte)', () => {
    const g = setup('r3 r4 r5 r1 r2 k1 b9', []);
    const s = g.state;
    ok(g.act(0, { type: 'lay', melds: [[tile(g, 'r3').id, tile(g, 'r4').id, tile(g, 'r5').id]] }));
    const a = s.melds[0];
    ok(add(g, 'r2', a));
    ok(add(g, 'r1', a));
    expect(values(g, a)).toEqual([1, 2, 3, 4, 5]);
  });

  it('okey de taş sayılır', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 J r8 k1 b9', [a]);
    ok(add(g, 'r6', a));
    ok(add(g, 'J', a, 'end'));
    expect(values(g, a)).toEqual([3, 4, 5, 6, 'J']);
    expect(add(g, 'r8', a).ok).toBe(false);
  });

  it('uç seçilmeden işlenen okey, dolu uçtan boş uca gider; dolu uç seçilirse reddedilir', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 r7 J J k1 b9', [a]);
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    const jk = g.state.players[0].hand.filter((t) => t.joker);
    const r = g.act(0, { type: 'addToMeld', tileId: jk[0].id, meldId: a.id, at: 'end' });
    expect(r.ok).toBe(false);
    ok(g.act(0, { type: 'addToMeld', tileId: jk[0].id, meldId: a.id }));
    expect(values(g, a)).toEqual(['J', 3, 4, 5, 6, 7]);
    expect(g.state.addsThisTurn).toEqual({ [`${a.id}:end`]: 2, [`${a.id}:start`]: 1 });
  });

  it('okey alma (swapJoker) sayılmaz', () => {
    const a = meld(1, 'r3 r4 J'); // okey 5'in yerinde, sağ uçta
    const g = setup('r5 r6 r7 r8 k1 b9', [a]);
    ok(g.act(0, { type: 'swapJoker', tileId: tile(g, 'r5').id, meldId: a.id }));
    expect(values(g, a)).toEqual([3, 4, 5]);
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    expect(add(g, 'r8', a).ok).toBe(false);
  });

  it('sınır yüzünden işlenemeyen 8 yine işlektir: atılırsa +50 ve taş geri gelir', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 r7 r8 k1 b9', [a]);
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    const r8 = tile(g, 'r8');
    const m = g.state.melds[0];
    expect(g.isIslek(r8)).toBe(true);
    expect(g.addSpot(m, r8)).toBeNull();
    const r = ok(g.act(0, { type: 'discard', tileId: r8.id }));
    expect(r.events[0].type).toBe('islek');
    expect(g.state.extraPenalties[0]).toBe(50);
    expect(g.state.players[0].hand.some((t) => t.id === r8.id)).toBe(true);
    expect(g.state.current).toBe(1);
  });

  it('son taş olarak ortaya vurulursa ceza yok, el biter', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 r7 r8', [a]);
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    // son taşı pere işlemeye çalışmak da ortaya vurma sayılır
    const r = ok(add(g, 'r8', a));
    expect(r.events.some((e) => e.type === 'roundEnd')).toBe(true);
    expect(g.state.history.at(-1)!.winner).toBe(0);
    expect(g.state.extraPenalties[0]).toBe(0);
    expect(values(g, a)).toEqual([3, 4, 5, 6, 7]);
  });
});

describe('botlar ve Öner sınırı aşmaz', () => {
  it('bot aynı uca 3. taşı işlemez, işlek 8i de atmaz', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 r7 r8 k1 b11', [a]);
    g.state.players[0].isBot = true;
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    const r8 = tile(g, 'r8');
    for (let i = 0; i < 10 && g.state.current === 0; i++) {
      const act = decideBotAction(g, 0);
      expect(act.type === 'addToMeld' && act.tileId === r8.id).toBe(false);
      ok(g.act(0, act));
    }
    expect(g.state.current).toBe(1);
    expect(g.state.players[0].hand.some((t) => t.id === r8.id)).toBe(true);
    expect(g.state.extraPenalties[0]).toBe(0);
  });

  it('şimdi işlenebilir mi (addSpot): okey için dolu uç değil boş uç', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 r7 J k1 b11', [a]);
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    const m = g.state.melds[0];
    expect(g.addSpot(m, tile(g, 'J'))).toBe('start');
    expect(g.addSpot(m, tile(g, 'J'), 'end')).toBeNull();
  });

  it('bitiş hesabı (canFinishThisTurn) sınırı bilir', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 r7 r8 k1', [a]);
    ok(add(g, 'r6', a));
    ok(add(g, 'r7', a));
    // r8 bu sırada işlenemez: elde r8 + k1 kalır, bitilemez
    expect(canFinishThisTurn(g, 0)).toBe(false);
    // aynı el, sınır dolmamışken (yeni sıra): r8 işlenir, k1 ortaya vurulur
    g.state.addsThisTurn = {};
    expect(canFinishThisTurn(g, 0)).toBe(true);
  });

  it('bitiş hesabı uçta kalan yer kadar işleme sayar', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 r7 k1', [a]);
    expect(canFinishThisTurn(g, 0)).toBe(true); // 6 ve 7 işlenir, k1 vurulur
    g.state.addsThisTurn = { [`${a.id}:end`]: 1 };
    expect(canFinishThisTurn(g, 0)).toBe(false); // yalnız 1 yer kaldı
  });

  it('Öner yalnız elden per önerir (işleme planlamaz)', () => {
    const plans = findMeldPlans(tiles('r6 r7 r8 k1 b9'), 0, 3)!;
    for (const p of plans) for (const m of p.melds) expect(m.length).toBeGreaterThanOrEqual(3);
    expect(plans[0].melds.map((m) => m.map((t) => t.value))).toEqual([[6, 7, 8]]);
  });

  it('botlu oyunlarda hiçbir işleme reddedilmez ve hiçbir uç 2yi geçmez', () => {
    let adds = 0;
    let maxEnd = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const g = new Game({ seed: seed * 977, length: 'short', bots: [true, true, true, true] });
      const s = g.state;
      let steps = 0;
      while (s.phase !== 'gameOver') {
        if (++steps > 40000) throw new Error('sonsuz döngü');
        if (s.phase === 'roundOver') {
          g.act(0, { type: 'nextRound' });
          continue;
        }
        const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
        const act = decideBotAction(g, seat);
        const r = g.act(seat, act);
        if (!r.ok) throw new Error(`${act.type}: ${r.error}`);
        if (act.type === 'addToMeld') adds++;
        for (const n of Object.values(s.addsThisTurn ?? {})) maxEnd = Math.max(maxEnd, n);
      }
    }
    expect(adds).toBeGreaterThan(0);
    expect(maxEnd).toBeLessThanOrEqual(LAYOFF_END_LIMIT);
  });
});

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
}

describe('kalıcı oda kaydı', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('kayıttan geri yüklenen odada sayaç korunur', () => {
    const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };
    const room = new Room('SINR', 'solo', 'classic', T);
    room.join(new FakeClient(), 'Ali');
    room.start();
    const g = room.game!;
    const s = g.state;
    const seat = s.current;
    const a = meld((seat + 1) % 4, 'r3 r4 r5');
    const p = s.players[seat];
    p.hand = tiles('r6 r7 r8 k1 b9');
    p.opened = true;
    p.openedThisTurn = false;
    s.melds = [a];
    s.phase = 'action';
    s.addsThisTurn = {};
    const by = (spec: string) => p.hand.find((t) => !t.joker && t.color === 'red' && t.value === Number(spec.slice(1)))!;
    ok(g.act(seat, { type: 'addToMeld', tileId: by('r6').id, meldId: a.id }));
    ok(g.act(seat, { type: 'addToMeld', tileId: by('r7').id, meldId: a.id }));

    const back = Room.restore(JSON.parse(JSON.stringify(room.snapshot())), T)!;
    expect(back).not.toBeNull();
    const g2 = back.game!;
    expect(g2.state.addsThisTurn).toEqual({ [`${a.id}:end`]: 2 });
    const r8 = g2.state.players[seat].hand.find((t) => !t.joker && t.color === 'red' && t.value === 8)!;
    const r = g2.act(seat, { type: 'addToMeld', tileId: r8.id, meldId: a.id });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe(LAYOFF_LIMIT_ERROR);
  });

  it('sayacı olmayan eski kayıt da çalışır (alan isteğe bağlı)', () => {
    const a = meld(1, 'r3 r4 r5');
    const g = setup('r6 r7 r8 k1 b9', [a]);
    const old = JSON.parse(JSON.stringify(g.state));
    delete old.addsThisTurn;
    const g2 = Game.restore(old);
    const hand = g2.state.players[0].hand;
    for (const v of [6, 7]) ok(g2.act(0, { type: 'addToMeld', tileId: hand.find((t) => t.value === v && t.color === 'red')!.id, meldId: a.id }));
    expect(g2.act(0, { type: 'addToMeld', tileId: hand.find((t) => t.value === 8)!.id, meldId: a.id }).ok).toBe(false);
  });
});
