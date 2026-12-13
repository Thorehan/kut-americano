import { describe, expect, it } from 'vitest';
import { Game, Meld, asKut, asSeri, decideBotAction, jokerSlots, kutJokerLock, liveScore } from '../src';
import { tiles } from './helpers';

function ok(r: ReturnType<Game['act']>) {
  if (!r.ok) throw new Error(r.error);
  return r;
}

let meldId = 7000;
function meld(owner: number, spec: string, kind: 'seri' | 'kut'): Meld {
  const sh = kind === 'seri' ? asSeri(tiles(spec)) : asKut(tiles(spec));
  if (!sh) throw new Error('geçersiz per: ' + spec);
  return { ...sh, id: meldId++, owner };
}

/** Sıra koltuk 0'da, eylem evresi; kuralı açık (bu sırada açmadı). */
function setup(hand: string, melds: Meld[] = [], opened = true) {
  const g = new Game({ seed: 21, mode: 'solo' });
  const s = g.state;
  s.current = 0;
  s.phase = 'action';
  s.pendingDiscard = null;
  s.sideTaken = null;
  const p = s.players[0];
  p.hand = tiles(hand);
  p.opened = opened;
  p.openedThisTurn = false;
  s.melds = melds;
  return g;
}

describe("N16-A — iki okeyli 4'lü kütte açık mesaj (kural değişmedi)", () => {
  it('kırmızı 7 – sarı 7 – okey – okey: okey alınmaz, nedeni söylenir', () => {
    const m = meld(1, 'r7 y7 J J', 'kut');
    expect(jokerSlots(m)).toEqual([]);
    const g = setup('k7 b7 r1 y9', [m]);
    const k7 = g.state.players[0].hand[0];
    const r = g.act(0, { type: 'swapJoker', tileId: k7.id, meldId: m.id });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('iki okey var');
  });
  it('aynı taşı işlemeye çalışınca da aynı açık mesaj', () => {
    const m = meld(1, 'r7 y7 J J', 'kut');
    const g = setup('b7 r1 y9', [m]);
    const r = g.act(0, { type: 'addToMeld', tileId: g.state.players[0].hand[0].id, meldId: m.id });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('iki okey var');
  });
  it('kütte zaten olan renk ya da başka sayı: eski mesaj', () => {
    const m = meld(1, 'r7 y7 J J', 'kut');
    expect(kutJokerLock(m, tiles('r7')[0])).toBeNull();
    expect(kutJokerLock(m, tiles('k8')[0])).toBeNull();
    expect(kutJokerLock(meld(1, 'r7 y7 b7 J', 'kut'), tiles('k7')[0])).toBeNull();
  });
  it("tek okeyli 4'lü kütte okey yine alınır", () => {
    const m = meld(1, 'r7 y7 b7 J', 'kut');
    const g = setup('k7 r1', [m]);
    ok(g.act(0, { type: 'swapJoker', tileId: g.state.players[0].hand[0].id, meldId: m.id }));
  });
});

describe('N15 — yandan alınan taşın eşi de o sıra atılamaz', () => {
  function sideTake(hand: string, side: string) {
    const g = setup(hand);
    const s = g.state;
    s.phase = 'draw';
    const tile = tiles(side)[0];
    s.pendingDiscard = { tile, from: 3 };
    s.players[3].discards.push(tile);
    ok(g.act(0, { type: 'takeDiscard' }));
    return { g, s, tile };
  }
  it('mavi 13 yandan alındı: eldeki öbür mavi 13 atılamaz, başka taş atılır', () => {
    const { g, s } = sideTake('b13 r2 y9 k5', 'b13');
    const twin = s.players[0].hand[0];
    const r = g.act(0, { type: 'discard', tileId: twin.id });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('eşini');
    ok(g.act(0, { type: 'discard', tileId: s.players[0].hand.find((t) => t.value === 9)!.id }));
  });
  it('kullanıcının örneği: 13 yandan, 11-12-13 dizildi, eldeki 13 yine atılamaz', () => {
    const { g, s, tile } = sideTake('b11 b12 b13 r2 y9 k5', 'b13');
    const p = s.players[0];
    const run = [p.hand[0].id, p.hand[1].id, tile.id];
    ok(g.act(0, { type: 'lay', melds: [run] }));
    const twin = p.hand.find((t) => t.color === 'blue' && t.value === 13)!;
    expect(g.act(0, { type: 'discard', tileId: twin.id }).ok).toBe(false);
  });
  it('elde yalnız eş kaldıysa ortaya vurulup el biter (son taşa engel yok)', () => {
    const { g, s } = sideTake('b13', 'b13');
    const tile = s.players[0].hand.find((t) => t.id !== s.sideTaken!.tileId)!;
    // elde iki taş: alınan ve eşi; ikisi de engelli → engel kalkar, oyun kilitlenmez
    expect(g.legalDiscards(0).length).toBeGreaterThan(0);
    ok(g.act(0, { type: 'discard', tileId: tile.id }));
  });
  it('başka renk ya da sayı serbest', () => {
    const { g, s } = sideTake('r13 b12 y9', 'b13');
    ok(g.act(0, { type: 'discard', tileId: s.players[0].hand[0].id }));
  });
});

describe('N15 — botlar yeni kurala uyar', () => {
  it('botlar 12 tam oyunda hiçbir hamlesi reddedilmeden oynar', () => {
    let rejected = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = new Game({ seed, mode: seed % 2 ? 'solo' : 'team' });
      const s = g.state;
      for (let step = 0; step < 4000 && s.phase !== 'gameOver'; step++) {
        if (s.phase === 'roundOver') {
          ok(g.act(0, { type: 'nextRound' }));
          continue;
        }
        const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
        if (!g.act(seat, decideBotAction(g, seat)).ok) {
          rejected++;
          break;
        }
      }
    }
    expect(rejected).toBe(0);
  });
});

describe('N6 — el içinde yazılan cezalar anında görünür', () => {
  it('işlek atınca puan +50 görünür; el sonunda iki kez sayılmaz', () => {
    const m = meld(1, 'r1 r2 r3', 'seri');
    const g = setup('r4 y9 k5', [m]);
    const s = g.state;
    const before = s.players[0].score;
    ok(g.act(0, { type: 'discard', tileId: s.players[0].hand[0].id })); // r4 işlek
    expect(s.extraPenalties[0]).toBe(50);
    expect(liveScore(s, 0)).toBe(before + 50);
    expect(g.liveScore(1)).toBe(s.players[1].score);
    s.phase = 'roundOver';
    expect(liveScore(s, 0)).toBe(before);
  });
  it('takım modunda takımın toplamı', () => {
    const g = new Game({ seed: 5, mode: 'team' });
    const s = g.state;
    s.extraPenalties = [50, 0, 50, 0];
    expect(liveScore(s, 0)).toBe(s.players[0].score + 100);
    expect(liveScore(s, 2)).toBe(s.players[2].score + 100);
    expect(liveScore(s, 1)).toBe(s.players[1].score);
  });
});
