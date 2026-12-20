import { describe, expect, it } from 'vitest';
import { Action, CONTRACTS, FULL_ORDER, Game, Tile, asSeri, createTileSet, displayOrder, jokerSlots, mulberry32, shuffle, viewFor } from '../src';
import { tiles } from './helpers';

// Serinin ucundaki okey, oyuncunun koyduğu yanda kalır (okey · 9 · 10 = 8-9-10). Sıra bilgisi yoksa eskisi gibi sona gider.

const show = (m: { tiles: Tile[]; value: number } | null) => m && m.tiles.map((t, i) => (t.joker ? `J${m.value + i}` : String(t.value))).join(' ');
const placed = (spec: string) => show(asSeri(tiles(spec), true));

describe('okeyin yeri', () => {
  it.each([
    // tek okey
    ['J r9 r10', 'J8 9 10'],
    ['r9 r10 J', '9 10 J11'],
    ['J r9 r10 r11 r12', 'J8 9 10 11 12'],
    // iki okey
    ['J J r9 r10', 'J7 J8 9 10'],
    ['J r9 r10 J', 'J8 9 10 J11'],
    ['r9 r10 J J', '9 10 J11 J12'],
    ['J J r12', 'J10 J11 12'],
    ['J r12 J', 'J11 12 J13'],
    // boşluk önce dolar; artan okey konduğu yanda
    ['r5 J r7', '5 J6 7'],
    ['J r5 r7', '5 J6 7'],
    ['r5 r7 J', '5 J6 7'],
    ['J r5 J r7', 'J4 5 J6 7'],
    ['r5 J r7 J', '5 J6 7 J8'],
    ['J J r5 r7', 'J4 5 J6 7'],
    ['r5 r7 J J', '5 J6 7 J8'],
    ['J J r5 r8', '5 J6 J7 8'],
    // istenen uçta yer yok: öbür uca
    ['J r1 r2', '1 2 J3'],
    ['J J r2 r3', 'J1 2 3 J4'],
    ['r12 r13 J', 'J11 12 13'],
    ['r11 r12 J J', 'J10 11 12 J13'],
    // okey, boşluk olmayan iki taşın arasında: yan bilgisi yok, eskisi gibi sona
    ['r9 J r10', '9 10 J11'],
    ['J r9 J r10', 'J8 9 10 J11'],
    // gerçek taşların kendi sırası önemsiz
    ['J r10 r9', 'J8 9 10'],
  ])('%s → %s', (spec, want) => expect(placed(spec)).toBe(want));

  it('iki okeyin kendi sırası korunur; gösterim sırası yere inenle aynı', () => {
    const g = tiles('J r9 r10 J');
    expect(asSeri(g, true)!.tiles.map((t) => t.id)).toEqual(g.map((t) => t.id));
    expect(displayOrder(g, false, true).map((t) => t.id)).toEqual(g.map((t) => t.id));
    expect(displayOrder(g).map((t) => t.id)).toEqual([g[1].id, g[2].id, g[0].id, g[3].id]);
  });

  it('rastgele: geçerlilik sıradan bağımsız, seri doğru, sıra bilgisi yoksa taşların sırası sonucu değiştirmez', () => {
    const rnd = mulberry32(7);
    const reds = createTileSet().filter((t) => t.color === 'red');
    let n = 0;
    for (let i = 0; i < 4000; i++) {
      const g = shuffle([...shuffle(reds, rnd).slice(0, 1 + (i % 4)), ...tiles('J J').slice(0, i % 3)], rnd);
      const old = asSeri(g);
      const sh = asSeri(g, true);
      expect(!!sh).toBe(!!old);
      if (!sh || !old) continue;
      n++;
      expect(old.value).toBe(asSeri([...g].reverse())!.value);
      for (const m of [sh, old]) {
        expect(m.value).toBeGreaterThanOrEqual(1);
        expect(m.value + m.tiles.length - 1).toBeLessThanOrEqual(13);
        m.tiles.forEach((t, k) => !t.joker && expect(t.value).toBe(m.value + k));
        expect([...m.tiles].map((t) => t.id).sort()).toEqual(g.map((t) => t.id).sort());
      }
      // yere inen sıra yeniden verilirse yer değişmez (hazırlıkta yeniden çizim, yeniden gönderme)
      expect(asSeri(sh.tiles, true)!.value).toBe(sh.value);
      if (!g[0].joker) expect(sh.value).toBe(old.value);
    }
    expect(n).toBeGreaterThan(200);
  });
});

function setup(name: string, hand: string, opened: boolean) {
  const g = new Game({ seed: 5, startRound: FULL_ORDER.indexOf(CONTRACTS.findIndex((c) => c.name === name)) });
  const s = g.state;
  Object.assign(s, { current: 0, phase: 'action', pendingDiscard: null, sideTaken: null });
  const p = s.players[0];
  Object.assign(p, { hand: tiles(hand), opened, openedThisTurn: false });
  const lay = (sizes: number[], more: object = {}) => {
    let at = 0;
    return g.act(0, { type: 'lay', melds: sizes.map((n) => p.hand.slice(at, (at += n)).map((t) => t.id)), ...more } as Action);
  };
  return { g, s, p, lay };
}

describe('oyunda', () => {
  it('okey 8 yerine iner: 8 ile alınır, 11 ile alınmaz; 7 ve 11 işlenir; görünüm ve geri yükleme aynı', () => {
    const { g, s, lay } = setup("3'lü Küt", 'J r9 r10 b1 b2 b3', true);
    expect(lay([3], { placed: true }).ok).toBe(true);
    expect(show(s.melds[0])).toBe('J8 9 10');
    expect(show(viewFor(s, 2).melds[0])).toBe('J8 9 10');
    const id = s.melds[0].id;
    const raw = JSON.stringify(s);
    const on = (a: (t: Tile[]) => object, spec: string) => {
      const x = Game.restore(JSON.parse(raw));
      const add = tiles(spec);
      x.state.players[0].hand.push(...add);
      const r = x.act(0, a(add) as Action);
      return r.ok ? show(x.state.melds.find((m) => m.id === id)!) : null;
    };
    const swap = (t: Tile[]) => ({ type: 'swapJoker', tileId: t[0].id, meldId: id });
    const add = (t: Tile[]) => ({ type: 'addToMeld', tileId: t[0].id, meldId: id });
    expect(jokerSlots(s.melds[0])).toEqual([{ index: 0, value: 8, colors: ['red'] }]);
    expect(on(swap, 'r8')).toBe('8 9 10');
    expect(on(swap, 'r11')).toBeNull();
    expect(on(add, 'r7')).toBe('7 J8 9 10');
    expect(on(add, 'r11')).toBe('J8 9 10 11');
    expect(g.state).toBe(s);
  });

  it('sıra bilgisi yoksa (bot, eski istemci) ya da bozuksa eskisi gibi sona', () => {
    for (const more of [{}, { placed: false }, { placed: 1 }, { placed: 'x' }, { placed: null }]) {
      const { s, lay } = setup("3'lü Küt", 'J r9 r10 b1 b2', true);
      expect(lay([3], more).ok).toBe(true);
      expect(show(s.melds[0])).toBe('9 10 J11');
    }
  });

  it('açılışta, Elden Bitme\'de ve tür seçilince de geçerli; küt etkilenmez', () => {
    const a = setup("3'lü Küt + 3'lü Seri", 'J r5 y5 J r9 r10 b1', false);
    expect(a.lay([3, 3], { placed: true }).ok).toBe(true);
    expect(a.s.melds[0]).toMatchObject({ kind: 'kut', value: 5 });
    expect(a.s.melds[0].tiles.map((t) => t.joker)).toEqual([false, false, true]);
    expect(show(a.s.melds[1])).toBe('J8 9 10');

    const e = setup('Elden Bitme', 'J r9 r10 b4 b5 b6 y1', false);
    expect(e.lay([3, 3], { placed: true }).ok).toBe(true);
    expect(show(e.s.melds[0])).toBe('J8 9 10');

    for (const [kinds, kind, value] of [[['seri'], 'seri', 10], [['kut'], 'kut', 12], [undefined, 'seri', 10]] as const) {
      const k = setup("3'lü Küt", 'J J r12 b1 b2', true);
      expect(k.lay([3], { placed: true, ...(kinds ? { kinds } : {}) }).ok).toBe(true);
      expect(k.s.melds[0]).toMatchObject({ kind, value });
    }
  });
});
