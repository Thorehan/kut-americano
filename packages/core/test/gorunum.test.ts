import { describe, expect, it } from 'vitest';
import { Game, type GameEvent, type GameMode, type GameState, SEATS, decideBotAction, rotateEvents, viewFor } from '../src';

const kopya = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const bitti = (s: GameState) => s.phase === 'roundOver' || s.phase === 'gameOver';

/** Botlarla baştan sona oynatır; her durumda `bak` çağrılır. */
function oynat(mode: GameMode, bak: (g: Game, events: GameEvent[]) => void) {
  const g = new Game({ mode, seed: 51, length: 'short', bots: [true, true, true, true] });
  bak(g, []);
  for (let n = 0; n < 5000 && g.state.phase !== 'gameOver'; n++) {
    const s = g.state;
    const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
    const r = g.act(seat, s.phase === 'roundOver' ? { type: 'nextRound' } : decideBotAction(g, seat));
    if (!r.ok) throw new Error(r.error);
    bak(g, r.events);
  }
  expect(g.state.phase).toBe('gameOver');
}

/** Bir nesnedeki bütün alan yolları (dizi sırası yazılmaz). */
function yollar(x: unknown, on = '', out = new Set<string>()): Set<string> {
  if (Array.isArray(x)) x.forEach((y) => yollar(y, `${on}[]`, out));
  else if (x && typeof x === 'object')
    for (const [k, v] of Object.entries(x)) {
      out.add(`${on}.${k}`);
      yollar(v, `${on}.${k}`, out);
    }
  return out;
}

describe('görünüm yalnız izinli alanları gönderir', () => {
  for (const mode of ['solo', 'team'] as const)
    it(`${mode}: baştan sona hiçbir alan kaybolmaz, herkese açık değerler aynen gelir`, () => {
      let n = 0;
      oynat(mode, (g, events) => {
        const s = g.state;
        // her adımı karşılaştırmak yavaş: el sonları, taş istekleri ve her yedinci adım
        if (n++ % 7 && !bitti(s) && s.phase !== 'claim') return;
        for (const me of [0, 2]) {
          const v = viewFor(s, me);
          const once = kopya(s);
          once.log = [];
          expect([...yollar(kopya(v))].sort()).toEqual([...yollar(once)].sort());
          for (const k of ['mode', 'jokerCount', 'ruleOrder', 'length', 'contractOrder', 'firstRound', 'lastRound', 'roundIndex', 'phase', 'extraTile', 'sideTaken', 'laidThisTurn', 'addsThisTurn', 'finishTiles'] as const) expect(v[k]).toEqual(s[k]);
          expect(v.melds.map(({ owner: _, ...m }) => m)).toEqual(s.melds.map(({ owner: _, ...m }) => m));
          expect(v.claim?.tile).toEqual(s.claim?.tile);
          expect(v.pendingDiscard?.tile).toEqual(s.pendingDiscard?.tile);
          expect(v.deck).toHaveLength(s.deck.length);
          v.players.forEach((p, i) => {
            const { hand, seat, ...rest } = s.players[(i + me) % SEATS];
            expect(p).toEqual({ ...rest, seat: i, hand: i === 0 || bitti(s) ? hand : p.hand });
            expect(p.hand).toHaveLength(hand.length);
            expect(seat).toBe((i + me) % SEATS);
          });
          // istemcinin sorguları görünümle de aynı yanıtı verir
          const c = Game.fromState(v);
          expect(c.contract).toEqual(g.contract);
          expect([0, 1, 2, 3].map((i) => c.liveScore(i))).toEqual([0, 1, 2, 3].map((i) => g.liveScore((i + me) % SEATS)));
          expect(c.canAddToMelds(0)).toBe(g.canAddToMelds(me));
        }
        // yapımcının izlemesi: tohum, kayıt ve destenin sırası dışında her şey
        const { seed: _s, log: _l, deck: _d, ...izleyen } = viewFor(s, 0, true);
        const { seed: _s2, log: _l2, deck: _d2, ...gercek } = s;
        expect(izleyen).toEqual(gercek);
        expect(rotateEvents(events, 0)).toEqual(events);
      });
    });

  it('isteğe bağlı alanlar varsa gelir, yoksa eklenmez', () => {
    const s = new Game({ seed: 3 }).state;
    expect('masa' in viewFor(s, 1)).toBe('masa' in s);
    s.masa = { seviye: 'caylak' };
    s.customContracts = [];
    Object.assign(s.players[1], { avatar: '🙂', color: 5, owner: true, ciftOkey: 7, ciftOkeyMor: 8, card: { level: 2, badges: 0, games: 1, wins: 1 } });
    const v = viewFor(s, 1);
    expect(v.masa).toEqual(s.masa);
    expect(v.customContracts).toEqual([]);
    const { hand: _, seat: _s, ...oyuncu } = s.players[1];
    expect(v.players[0]).toMatchObject(oyuncu);
  });

  it('listede olmayan alan gitmez (durum, oyuncu, per, taş isteği, sonuç, olay)', () => {
    let sonuc = false;
    let istek = false;
    oynat('solo', (g, events) => {
      const s = kopya(g.state);
      const isaretle = (x: object | null | undefined) => x && Object.assign(x, { yeniAlan: 'YENI' });
      [s, ...s.players, ...s.melds, s.pendingDiscard, s.claim, ...s.history].forEach(isaretle);
      sonuc ||= s.history.length > 0;
      istek ||= !!s.claim;
      const olaylar = kopya(events);
      olaylar.forEach(isaretle);
      expect(JSON.stringify([viewFor(s, 1), viewFor(s, 0, true), rotateEvents(olaylar, 1)])).not.toContain('YENI');
    });
    expect([sonuc, istek]).toEqual([true, true]);
  });

  it('el sürerken görünüm, başkalarının elindeki ve destedeki taşlara bağlı değildir', () => {
    let bakilan = 0;
    oynat('solo', (g) => {
      const s = g.state;
      if (s.phase !== 'action') return;
      const me = (s.current + 1) % SEATS;
      const once = viewFor(s, me);
      // gizli taşlar kendi aralarında yer değiştirir: okeyler sırası gelene, sonra desteye
      for (const okeyElde of [true, false]) {
        const b = kopya(s);
        const gizli = [...b.players.filter((p) => p.seat !== me).flatMap((p) => p.hand), ...b.deck].sort((x, y) => (Number(y.joker) - Number(x.joker)) * (okeyElde ? 1 : -1));
        for (const seat of [s.current, ...[0, 1, 2, 3].filter((i) => i !== s.current && i !== me)]) b.players[seat].hand = gizli.splice(0, b.players[seat].hand.length);
        b.deck = gizli;
        const oyun = Game.restore(b) as unknown as { enterAction(seat: number): void };
        const { laidThisTurn, addsThisTurn } = b;
        const acti = b.players[s.current].openedThisTurn;
        oyun.enterAction(s.current);
        Object.assign(b, { laidThisTurn, addsThisTurn });
        b.players[s.current].openedThisTurn = acti;
        expect(viewFor(b, me)).toEqual(once);
        bakilan++;
      }
    });
    expect(bakilan).toBeGreaterThan(50);
  });
});
