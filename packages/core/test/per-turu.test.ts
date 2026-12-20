import { describe, expect, it } from 'vitest';
import { Action, CONTRACTS, Contract, FULL_ORDER, Game, MeldKind, asSeri, createTileSet, jokerSlots, layKindChoices, matchContract, meldKinds, mulberry32, shuffle, viewFor } from '../src';
import { tiles } from './helpers';

// Okeyli perin türü: hem küt hem seri olabilen per (12 · okey · okey) açanın seçtiği türde dizilir ve öyle kalır.

const rule = (name: string): Contract => CONTRACTS.find((c) => c.name === name)!;
const K = "3'lü Küt";
const S = "3'lü Seri";
const KS = "3'lü Küt + 3'lü Seri";

/** Sırası 0'da, çekmiş; elde verilen taşlar. groups: elin baştan bölünüşü (kaçar taş). */
function setup(name: string, hand: string, opened = false) {
  const g = new Game({ seed: 5, startRound: FULL_ORDER.indexOf(CONTRACTS.findIndex((c) => c.name === name)) });
  expect(g.contract.name).toBe(name);
  const s = g.state;
  Object.assign(s, { current: 0, phase: 'action', pendingDiscard: null, sideTaken: null });
  const p = s.players[0];
  p.hand = tiles(hand);
  p.opened = opened;
  p.openedThisTurn = false;
  const lay = (sizes: number[], kinds?: unknown) => {
    let at = 0;
    const melds = sizes.map((n) => p.hand.slice(at, (at += n)).map((t) => t.id));
    return g.act(0, { type: 'lay', melds, ...(kinds !== undefined ? { kinds } : {}) } as Action);
  };
  return { g, s, p, lay };
}

it('meldKinds: ikisi birden yalnız tek gerçek taş + okeylerde; ilk öğe türsüz dizilince alınan tür', () => {
  expect(meldKinds(tiles('r12 J J'))).toEqual(['seri', 'kut']);
  expect(meldKinds(tiles('r12 J J J'))).toEqual(['seri', 'kut']);
  expect(meldKinds(tiles('r12 y12 J'))).toEqual(['kut']);
  expect(meldKinds(tiles('r12 r11 J'))).toEqual(['seri']);
  expect(meldKinds(tiles('r12 y11 J'))).toEqual([]);
  expect(meldKinds(tiles('r5 J'))).toEqual([]);
  expect(meldKinds(tiles('r5 J'), true)).toEqual(['cift']);
});

describe('açtıktan sonra', () => {
  const HAND = 'r12 J J y1 b4';
  it('tür verilmezse bugünkü gibi seri 11-12-13; küt seçilirse 12 küt', () => {
    const a = setup(K, HAND, true);
    expect(a.lay([3]).ok).toBe(true);
    expect(a.s.melds[0]).toMatchObject({ kind: 'seri', value: 11, color: 'red' });
    expect(jokerSlots(a.s.melds[0]).map((x) => x.value)).toEqual([11, 13]);
    for (const kinds of [['seri'], [null]]) {
      const b = setup(K, HAND, true);
      expect(b.lay([3], kinds).ok).toBe(true);
      expect(b.s.melds[0]).toMatchObject({ kind: 'seri', value: 11 });
    }
    const c = setup(K, HAND, true);
    expect(c.lay([3], ['kut']).ok).toBe(true);
    expect(c.s.melds[0]).toMatchObject({ kind: 'kut', value: 12, color: null });
  });

  it('tür sonuna kadar sabit: küte yalnız 12, seriye yalnız kırmızı 10 işlenir; görünümde ve geri yüklemede aynı', () => {
    for (const kind of ['kut', 'seri'] as const) {
      const { g, s, p, lay } = setup(K, HAND, true);
      expect(lay([3], [kind]).ok).toBe(true);
      const id = s.melds[0].id;
      expect(viewFor(s, 2).melds[0].kind).toBe(kind);
      const back = Game.restore(JSON.parse(JSON.stringify(s)));
      for (const x of [g, back]) {
        const hand = x.state.players[0].hand;
        const [y12, r10] = tiles('y12 r10');
        hand.push(y12, r10);
        const [good, bad] = kind === 'kut' ? [y12, r10] : [r10, y12];
        expect(x.act(0, { type: 'addToMeld', tileId: bad.id, meldId: id }).ok).toBe(false);
        expect(x.act(0, { type: 'addToMeld', tileId: good.id, meldId: id }).ok).toBe(true);
        expect(x.state.melds[0].kind).toBe(kind);
      }
      expect(p.hand.length).toBe(3);
    }
  });

  it('uymayan tür ve bozuk veri reddedilir; hiçbir şey değişmez', () => {
    const { g, s, p, lay } = setup(K, 'b4 b5 b6 r12 J J y1', true);
    const before = JSON.stringify(s);
    const r = lay([3], ['kut']);
    expect(r).toMatchObject({ ok: false });
    expect(JSON.stringify(r)).toContain('küt olarak dizilemez');
    for (const bad of [['cift'], ['x'], [], ['seri', 'seri'], 'seri', null, [1]]) expect(lay([3], bad).ok).toBe(false);
    expect(JSON.stringify(s)).toBe(before);
    expect(lay([3, 3], [null, 'kut']).ok).toBe(true);
    expect(s.melds.map((m) => m.kind)).toEqual(['seri', 'kut']);
    expect(p.hand).toHaveLength(1);
    expect(g.state).toBe(s);
  });
});

describe('açılış', () => {
  it('kural tek tür istiyorsa o tür; başka tür seçilirse hata', () => {
    for (const [name, want, other] of [[K, 'kut', 'seri'], [S, 'seri', 'kut']] as const) {
      expect(layKindChoices([tiles('r12 J J')], rule(name), false)).toEqual([[want]]);
      for (const kinds of [undefined, [null], [want]]) {
        const x = setup(name, 'r12 J J y1 b4');
        expect(x.lay([3], kinds).ok).toBe(true);
        expect(x.s.melds[0].kind).toBe(want);
      }
      const x = setup(name, 'r12 J J y1 b4');
      const r = x.lay([3], [other]);
      expect(r.ok).toBe(false);
      expect(JSON.stringify(r)).toContain('kuralı sağlamıyor');
      expect(x.p.opened).toBe(false);
    }
  });

  it('küt + seri kuralı: öteki grup türü belirliyorsa soru yok; iki grup da belirsizse seçim ötekini belirler', () => {
    const one = [tiles('r12 J J'), tiles('b4 b5 b6')];
    expect(layKindChoices(one, rule(KS), false)).toEqual([['kut'], ['seri']]);
    const two = [tiles('r12 J J'), tiles('b5 J J')];
    expect(layKindChoices(two, rule(KS), false)).toEqual([['kut', 'seri'], ['seri', 'kut']]);
    expect(layKindChoices(two, rule(KS), false, ['seri'])).toEqual([['seri'], ['kut']]);
    const x = setup(KS, 'r12 J J b5 J J y1');
    expect(x.lay([3, 3], ['seri', null]).ok).toBe(true);
    expect(x.s.melds.map((m) => m.kind)).toEqual(['seri', 'kut']);
    expect(setup(KS, 'r12 J J b5 J J y1').lay([3, 3], ['seri', 'seri']).ok).toBe(false);
  });

  it('kural sağlanmıyorsa ya da grup sayısı tutmuyorsa seçenek yok', () => {
    expect(layKindChoices([tiles('b4 b5 b6')], rule(K), false)).toEqual([[]]);
    expect(layKindChoices([tiles('r12 J J')], rule(KS), false)).toEqual([[]]);
  });
});

it('açtıktan sonraki ve öteki ellerdeki seçenekler', () => {
  const two = [tiles('r12 J J'), tiles('b4 b5 b6'), tiles('r1 y5 b9')];
  expect(layKindChoices(two, rule(K), true)).toEqual([['seri', 'kut'], ['seri'], []]);
  expect(layKindChoices(two, rule(K), true, ['kut'])[0]).toEqual(['kut']);
  expect(layKindChoices([tiles('r5 J')], rule('Çift Eli'), false)).toEqual([['cift']]);
  expect(layKindChoices([tiles('r12 J J'), tiles('r5 J')], rule('Çift Eli'), true)).toEqual([['seri', 'kut'], ['cift']]);
  expect(layKindChoices([tiles('r5 J')], rule(K), true)).toEqual([[]]);
});

it('Çift Eli: açılış yalnız çift; açtıktan sonra küt seçilebilir', () => {
  const hand = 'r1 r1 r2 r2 r3 r3 r4 r4 r5 r5 y9';
  expect(setup('Çift Eli', hand).lay([2, 2, 2, 2, 2], ['kut', null, null, null, null]).ok).toBe(false);
  expect(setup('Çift Eli', hand).lay([2, 2, 2, 2, 2], Array(5).fill('cift')).ok).toBe(true);
  const x = setup('Çift Eli', 'r12 J J y1 b4', true);
  expect(x.lay([3], ['kut']).ok).toBe(true);
  expect(x.s.melds[0].kind).toBe('kut');
});

it('Elden Bitme: seçilen tür uygulanır', () => {
  const x = setup('Elden Bitme', 'r12 J J b4 b5 b6 y1');
  expect(x.lay([3, 3], ['kut', null]).ok).toBe(true);
  expect(x.s.melds.map((m) => m.kind)).toEqual(['kut', 'seri']);
});

it('seçeneklerin ilki her zaman türsüz dizilişle aynı; her seçenek gerçekten dizilir (rastgele)', () => {
  const rnd = mulberry32(12);
  const J = tiles('J J J');
  let asked = 0;
  for (let i = 0; i < 400; i++) {
    const reals = shuffle(createTileSet().filter((t) => !t.joker), rnd).slice(0, 2);
    const groups = [[reals[0], ...J.slice(0, 2)], rnd() < 0.5 ? [reals[1], ...tiles('J J')] : tiles('b4 b5 b6')];
    for (const name of [KS, "İki 4'lü Küt"]) {
      const c = rule(name);
      const ch = layKindChoices(groups, c, false);
      const usual = matchContract(groups, c.reqs);
      expect(ch.map((x) => x[0])).toEqual(usual ? usual.map((m) => m.kind) : groups.map(() => undefined));
      ch.forEach((list, gi) => {
        if (list.length > 1) asked++;
        for (const k of list) expect(matchContract(groups, c.reqs, groups.map((_, n) => (n === gi ? k : null)) as (MeldKind | null)[])![gi].kind).toBe(k);
      });
    }
    expect(layKindChoices(groups, rule(K), true)[0][0]).toBe(asSeri(groups[0]) ? 'seri' : 'kut');
  }
  expect(asked).toBeGreaterThan(50);
});
