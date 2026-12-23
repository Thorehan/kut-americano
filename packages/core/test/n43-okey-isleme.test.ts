import { describe, expect, it } from 'vitest';
import {
  Action,
  CONTRACTS,
  COLORS,
  Game,
  LAYOFF_END_LIMIT,
  LayoffPlan,
  Meld,
  MeldShape,
  PLAN_END_LIMIT,
  Tile,
  asCift,
  asKut,
  asSeri,
  decideBotAction,
  layoffRefusal,
  mulberry32,
  planLayoff,
  tileName,
  withJokerSwapped,
  withTile,
} from '../src';
import { tiles } from './helpers';

/**
 * N43: okeyli pere birden çok taşı birlikte işleme. Kullanıcının örneği: bot "mavi 12 – siyah 12 – okey"
 * açtı; oyuncu kırmızı 12 ile sarı 12'yi birlikte işlemek istedi, "bir taş bu pere uymadı" dendi.
 * Doğrusu: biri eklenir (küt 4'lü olur), öbürü okeyin yerine geçer, okey ele gelir.
 */

let meldId = 4300;
function meld(owner: number, spec: string, kind: 'seri' | 'kut' | 'cift'): Meld {
  const ts = tiles(spec);
  const sh = kind === 'seri' ? asSeri(ts) : kind === 'kut' ? asKut(ts) : asCift(ts);
  if (!sh) throw new Error('geçersiz per: ' + spec);
  return { ...sh, id: meldId++, owner };
}

/** Sıra bende (koltuk 0), kuralım açık ve bu sırada açmadım. */
function setup(opts: { mode?: 'solo' | 'team'; hand: string; melds: Meld[]; opened?: boolean; contract?: number }) {
  const g = new Game({ seed: 43, mode: opts.mode ?? 'solo', ...(opts.contract !== undefined ? { fixedOrder: [opts.contract] } : {}) });
  const s = g.state;
  const p = s.players[0];
  p.hand = tiles(opts.hand);
  p.opened = opts.opened ?? true;
  p.openedThisTurn = false;
  s.melds = opts.melds;
  return g;
}

const names = (ts: readonly Tile[]) => ts.map(tileName).join(' · ');
const show = (m: MeldShape) => names(m.tiles);

/** Planı gerçek hamlelerle oynar (istemcinin yaptığı gibi); ilk hata metnini döndürür. */
function play(g: Game, plan: LayoffPlan<Meld>, id: number): string | null {
  for (const st of plan.steps) {
    const a: Action = st.kind === 'swap' ? { type: 'swapJoker', tileId: st.tile.id, meldId: id } : { type: 'addToMeld', tileId: st.tile.id, meldId: id, at: st.at };
    const r = g.act(0, a);
    if (!r.ok) return r.error;
  }
  return null;
}

/** Düzeltmeden ÖNCEKİ istemci sıralaması (TableScene.groupAddOrder): önce bütün okey değişimleri, sonra eklemeler. */
function oldOrder(found: MeldShape, ts: Tile[]): { order: Tile[]; rest: Tile[] } {
  let m = found;
  let rest = [...ts];
  const order: Tile[] = [];
  if (ts.length > 1) {
    for (const t of ts) {
      const sw = withJokerSwapped(m, t);
      if (!sw) continue;
      m = sw.meld;
      order.push(t);
      rest = rest.filter((x) => x !== t);
    }
  }
  let progress = true;
  while (rest.length && progress) {
    progress = false;
    for (const t of rest) {
      const next = withTile(m, t);
      if (next) {
        m = next;
        order.push(t);
        rest = rest.filter((x) => x !== t);
        progress = true;
        break;
      }
    }
  }
  return { order, rest };
}

/** Hepsi tek seferde işlenir mi: plan + gerçek oyun; son per ve eldeki okey sayısı. */
function whole(handSpec: string, m: Meld, pick?: string) {
  const g = setup({ hand: handSpec + ' k1 k1', melds: [m] }); // iki fazla taş: son taş kuralı devreye girmesin
  const hand = g.state.players[0].hand;
  const want = pick ? hand.filter((t) => pick.split(' ').includes(code(t))) : hand.slice(0, hand.length - 2);
  const plan = g.planLayoff(0, want.map((t) => t.id), m.id)!;
  const err = play(g, plan, m.id);
  const after = g.state.melds.find((x) => x.id === m.id)!;
  return { plan, err, after, hand: g.state.players[0].hand, g };
}
const code = (t: Tile) => (t.joker ? 'J' : { red: 'r', yellow: 'y', blue: 'b', black: 'k' }[t.color!] + t.value);

describe('N43 kök neden: kullanıcının örneği', () => {
  it('ÖNCE: eski sıralama (önce değişim, sonra ekleme) bir taşı dışarıda bırakıyordu', () => {
    const m = meld(1, 'b12 k12 J', 'kut');
    const [r12, y12] = tiles('r12 y12');
    for (const sel of [[r12, y12], [y12, r12]]) {
      const old = oldOrder(m, sel);
      expect(old.order).toHaveLength(1);
      expect(old.rest).toHaveLength(1); // → "1 taş bu pere uymadı, elinde kaldı."
    }
  });

  it('SONRA: kırmızı 12 + sarı 12 birlikte işlenir; küt dört renk olur, okey ele gelir', () => {
    const m = meld(1, 'b12 k12 J', 'kut');
    const { plan, err, after, hand } = whole('r12 y12', m);
    expect(plan.rest).toEqual([]);
    expect(plan.steps.map((s) => s.kind)).toEqual(['add', 'swap']);
    expect(err).toBeNull();
    expect(after.tiles.map(code).sort()).toEqual(['b12', 'k12', 'r12', 'y12']);
    expect(hand.filter((t) => t.joker)).toHaveLength(1);
    expect(plan.jokers).toHaveLength(1);
  });

  it('plan ile uç sınırı sabiti aynı (§31)', () => {
    expect(PLAN_END_LIMIT).toBe(LAYOFF_END_LIMIT);
  });
});

describe('N43 küt', () => {
  it("okeyli 3'lü küt + 1 taş: eklenir (okey alınmaz: hangi rengin yerinde belli değil)", () => {
    const { plan, after, hand } = whole('r12', meld(1, 'b12 k12 J', 'kut'));
    expect(plan.steps.map((s) => s.kind)).toEqual(['add']);
    expect(after.tiles).toHaveLength(4);
    expect(hand.some((t) => t.joker)).toBe(false);
  });
  it("okeyli 4'lü küt + eksik renk: okeyin yerine geçer", () => {
    const { plan, after, hand } = whole('k7', meld(1, 'r7 y7 b7 J', 'kut'));
    expect(plan.steps.map((s) => s.kind)).toEqual(['swap']);
    expect(after.tiles.every((t) => !t.joker)).toBe(true);
    expect(hand.filter((t) => t.joker)).toHaveLength(1);
  });
  it("iki okeyli 4'lü küt: bir taşla bir okey, iki taşla iki okey alınır", () => {
    const one = whole('b7', meld(1, 'r7 y7 J J', 'kut'));
    expect(one.plan.steps.map((s) => s.kind)).toEqual(['swap']);
    expect(one.hand.filter((t) => t.joker)).toHaveLength(1);
    const two = whole('b7 k7', meld(1, 'r7 y7 J J', 'kut'));
    expect(two.plan.rest).toEqual([]);
    expect(two.err).toBeNull();
    expect(two.hand.filter((t) => t.joker)).toHaveLength(2);
    expect(two.after.tiles.map(code).sort()).toEqual(['b7', 'k7', 'r7', 'y7']);
  });
  it("iki okeyli 3'lü küt (kırmızı 7 – okey – okey) + üç renk: biri eklenir, ikisi okeyleri alır", () => {
    const r = whole('y7 b7 k7', meld(1, 'r7 J J', 'kut'));
    expect(r.plan.rest).toEqual([]);
    expect(r.err).toBeNull();
    expect(r.plan.steps.map((s) => s.kind)).toEqual(['add', 'swap', 'swap']);
    expect(r.hand.filter((t) => t.joker)).toHaveLength(2);
  });
  it('yanlış sayı, kütte olan renk ve aynı taşın ikincisi reddedilir; uyanlar yine işlenir', () => {
    const m = meld(1, 'b12 k12 J', 'kut');
    const r = whole('r12 y12 b12 r11 r12', m);
    expect(r.err).toBeNull();
    expect(r.plan.rest.map(code).sort()).toEqual(['b12', 'r11', 'r12']);
    expect(r.after.tiles.map(code).sort()).toEqual(['b12', 'k12', 'r12', 'y12']);
  });
  it('dolu (okeysiz) küte hiçbir şey işlenmez', () => {
    const r = whole('r5 J', meld(1, 'r5 y5 b5 k5', 'kut'));
    expect(r.plan.steps).toEqual([]);
    expect(r.plan.rest).toHaveLength(2);
  });
  it("3'lü küte eldeki okey de eklenebilir; okey + doğru renk birlikte: renk eklenir, okey kalır (küt dolar)", () => {
    const r = whole('k9 J', meld(1, 'r9 y9 b9', 'kut'));
    expect(r.plan.steps.map((s) => `${s.kind}:${code(s.tile)}`)).toEqual(['add:k9']);
    expect(r.plan.rest.map(code)).toEqual(['J']); // okey eklenip aynı planda geri alınmaz
    const only = whole('J', meld(1, 'r9 y9 b9', 'kut'));
    expect(only.plan.steps).toHaveLength(1);
    expect(only.after.tiles).toHaveLength(4);
  });
});

describe('N43 seri', () => {
  it('okey sonda: 2-3-okey + 4 ve 5 → 4 okeyin yerine, 5 uca (N22)', () => {
    const r = whole('r4 r5', meld(1, 'r2 r3 J', 'seri'));
    expect(r.err).toBeNull();
    expect(r.plan.rest).toEqual([]);
    expect(r.after.tiles.map(code)).toEqual(['r2', 'r3', 'r4', 'r5']);
    expect(r.hand.filter((t) => t.joker)).toHaveLength(1);
  });
  it('okey başta: okey-12-13 + 10 ve 11 → 11 okeyin yerine, 10 başa', () => {
    const m = meld(1, 'J k12 k13', 'seri');
    expect(m.value).toBe(11); // okey 11'in yerinde (sona sığmaz)
    const r = whole('k10 k11', m);
    expect(r.err).toBeNull();
    expect(r.plan.steps.map((s) => `${s.kind}:${code(s.tile)}`).sort()).toEqual(['add:k10', 'swap:k11']);
    expect(r.after.tiles.map(code)).toEqual(['k10', 'k11', 'k12', 'k13']);
    expect(r.hand.filter((t) => t.joker)).toHaveLength(1);
  });
  it('okey sonda sayılır: 6-7-okey(8) + 4 ve 5 başa eklenir, okey yerinde kalır', () => {
    const r = whole('b4 b5', meld(1, 'b6 b7 J', 'seri'));
    expect(r.err).toBeNull();
    expect(r.after.tiles.map(code)).toEqual(['b4', 'b5', 'b6', 'b7', 'J']);
    expect(r.hand.some((t) => t.joker)).toBe(false);
  });
  it('okey ortada: 5-okey-7 + 6 → okeyin yerine', () => {
    const r = whole('y6', meld(1, 'y5 J y7', 'seri'));
    expect(r.plan.steps.map((s) => s.kind)).toEqual(['swap']);
    expect(r.after.tiles.map(code)).toEqual(['y5', 'y6', 'y7']);
  });
  it('değişim + iki ucu birden uzatma: 5-okey-7 + 4, 6, 8', () => {
    const r = whole('k4 k6 k8', meld(1, 'k5 J k7', 'seri'));
    expect(r.err).toBeNull();
    expect(r.plan.rest).toEqual([]);
    expect(r.after.tiles.map(code)).toEqual(['k4', 'k5', 'k6', 'k7', 'k8']);
  });
  it('alınan okey aynı seçimdeyse... yalnız seçilen taşlar işlenir; alınan okey elde kalır', () => {
    const r = whole('r4 r5 r6', meld(1, 'r2 r3 J', 'seri'));
    expect(r.err).toBeNull();
    expect(r.after.tiles.map(code)).toEqual(['r2', 'r3', 'r4', 'r5', 'r6']);
    expect(r.hand.filter((t) => t.joker)).toHaveLength(1);
  });
  it('iki okeyli seri: 3-okey-okey-6 + 4 ve 5 → iki okey de alınır', () => {
    const r = whole('b4 b5', meld(1, 'b3 J J b6', 'seri'));
    expect(r.err).toBeNull();
    expect(r.after.tiles.map(code)).toEqual(['b3', 'b4', 'b5', 'b6']);
    expect(r.hand.filter((t) => t.joker)).toHaveLength(2);
  });
  it("1'in altı ve 13'ün üstü yok", () => {
    const low = whole('r13 J', meld(1, 'r1 r2 r3', 'seri'), 'r13');
    expect(low.plan.steps).toEqual([]);
    const high = meld(1, 'y11 y12 y13', 'seri');
    expect(planLayoff(high, tiles('y1')).steps).toEqual([]);
    // 12-13-okey olmaz; okey 11'in yerindedir (11-12-13): sarı 11 okeyi alır, sarı 10 başa eklenir
    const j = whole('y10 y11', meld(1, 'J y12 y13', 'seri'));
    expect(j.err).toBeNull();
    expect(j.after.tiles.map(code)).toEqual(['y10', 'y11', 'y12', 'y13']);
  });
  it('yanlış renk ve bitişik olmayan sayı reddedilir', () => {
    const r = whole('b4 r6 r4', meld(1, 'r2 r3 J', 'seri'));
    expect(r.plan.rest.map(code).sort()).toEqual(['b4', 'r6']);
    expect(r.after.tiles.map(code)).toEqual(['r2', 'r3', 'r4']);
  });
  it('§31 sınırı: aynı uca bu sırada en çok 2 taş; okey değişimi sınıra sayılmaz', () => {
    const r = whole('r5 r6 r7 r8', meld(1, 'r2 r3 J', 'seri'), 'r5 r6 r7 r8'.replace('r8', 'r8'));
    // r4 yok: okey yerinde kalır; uca 5, 6 işlenir, 7 ve 8 kalır
    expect(r.err).toBeNull();
    expect(r.plan.steps).toHaveLength(2);
    expect(r.plan.rest.map(code).sort()).toEqual(['r7', 'r8']);
    const s = whole('r4 r5 r6 r7', meld(1, 'r2 r3 J', 'seri'));
    // 4 okeyi alır (sayılmaz), 5 ve 6 uca; 7 üçüncü olurdu
    expect(s.err).toBeNull();
    expect(s.plan.rest.map(code)).toEqual(['r7']);
    expect(s.after.tiles.map(code)).toEqual(['r2', 'r3', 'r4', 'r5', 'r6']);
  });
  it('§21: bu sırada dizilmiş dolu seriye eklenmez ama okeyi alınır', () => {
    const m = meld(0, 'r2 r3 J r5 r6', 'seri');
    const g = setup({ hand: 'r4 r7 k1 k1', melds: [m] });
    g.state.laidThisTurn = [m.id];
    const hand = g.state.players[0].hand;
    const plan = g.planLayoff(0, [hand[0].id, hand[1].id], m.id)!;
    expect(plan.steps.map((s) => `${s.kind}:${code(s.tile)}`)).toEqual(['swap:r4']);
    expect(play(g, plan, m.id)).toBeNull();
  });
  it('eldeki okey seride boş uca gider; uç seçimi adımda taşınır', () => {
    const r = whole('J', meld(1, 'b11 b12 b13', 'seri'));
    expect(r.plan.steps).toEqual([{ tile: expect.objectContaining({ joker: true }), kind: 'add', at: 'start' }]);
    expect(r.err).toBeNull();
    expect(r.after.value).toBe(10);
  });
});

describe('N43 seçim sırasından bağımsızlık', () => {
  const cases: [string, 'kut' | 'seri', string][] = [
    ['b12 k12 J', 'kut', 'r12 y12'],
    ['r7 J J', 'kut', 'y7 b7 k7'],
    ['r2 r3 J', 'seri', 'r4 r5 r1'],
    ['k5 J k7', 'seri', 'k4 k6 k8 k3'],
    ['b3 J J b6', 'seri', 'b4 b5 b7 b2'],
  ];
  const perms = <T,>(a: T[]): T[][] => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  for (const [spec, kind, hand] of cases) {
    it(`${spec} + ${hand}: her sırada aynı sonuç, hepsi işlenir`, () => {
      const m = meld(1, spec, kind);
      const ts = tiles(hand);
      const results = perms(ts).map((p) => {
        const plan = planLayoff(m, p);
        return `${plan.rest.length}|${show(plan.meld)}|${plan.jokers.length}`;
      });
      expect(new Set(results).size).toBe(1);
      expect(results[0].startsWith('0|')).toBe(true);
    });
  }
});

describe('N43 oyun kuralları', () => {
  it('kuralı açmamış oyuncu işleyemez, okey alamaz', () => {
    const m = meld(1, 'b12 k12 J', 'kut');
    const g = setup({ hand: 'r12 y12 k1 k1', melds: [m], opened: false });
    const hand = g.state.players[0].hand;
    const plan = g.planLayoff(0, [hand[0].id, hand[1].id], m.id)!;
    expect(play(g, plan, m.id)).toMatch(/önce kuralı açmalısın/);
    expect(g.state.melds[0].tiles).toHaveLength(3);
    expect(g.canAddToMelds(0)).toBe(false);
  });
  it('kuralı bu sırada açan da işleyemez', () => {
    const m = meld(1, 'b12 k12 J', 'kut');
    const g = setup({ hand: 'r12 y12 k1 k1', melds: [m] });
    g.state.players[0].openedThisTurn = true;
    const hand = g.state.players[0].hand;
    expect(play(g, g.planLayoff(0, [hand[0].id, hand[1].id], m.id)!, m.id)).toMatch(/Kuralı açtığın sırada/);
  });
  it('rakibin perinden okey alınınca sahibine ceza; eşli masada ortağın perinden alınınca ceza yok', () => {
    const solo = whole('r12 y12', meld(1, 'b12 k12 J', 'kut'));
    expect(solo.g.state.extraPenalties[1]).toBeGreaterThan(0);
    const m = meld(2, 'b12 k12 J', 'kut'); // koltuk 2 = ortak
    const g = setup({ mode: 'team', hand: 'r12 y12 k1 k1', melds: [m] });
    const hand = g.state.players[0].hand;
    const plan = g.planLayoff(0, [hand[0].id, hand[1].id], m.id)!;
    expect(play(g, plan, m.id)).toBeNull();
    expect(g.state.melds[0].tiles.every((t) => !t.joker)).toBe(true);
    expect(g.state.extraPenalties).toEqual([0, 0, 0, 0]);
    expect(g.state.players[0].hand.filter((t) => t.joker)).toHaveLength(1);
  });
  it('alınan okey aynı sırada başka pere işlenebilir ya da elde kalır', () => {
    const a = meld(1, 'b12 k12 J', 'kut');
    const b = meld(3, 'r4 r5 r6', 'seri');
    const g = setup({ hand: 'r12 y12 k1 k1', melds: [a, b] });
    const hand = g.state.players[0].hand;
    expect(play(g, g.planLayoff(0, [hand[0].id, hand[1].id], a.id)!, a.id)).toBeNull();
    const joker = g.state.players[0].hand.find((t) => t.joker)!;
    const plan = g.planLayoff(0, [joker.id], b.id)!;
    expect(plan.steps).toHaveLength(1);
    expect(play(g, plan, b.id)).toBeNull();
    expect(g.state.melds.find((x) => x.id === b.id)!.tiles).toHaveLength(4);
    expect(g.state.players[0].hand.some((t) => t.joker)).toBe(false);
  });
  it('elde olmayan taş plana girmez; olmayan per için plan yok', () => {
    const m = meld(1, 'b12 k12 J', 'kut');
    const g = setup({ hand: 'r12 k1 k1', melds: [m] });
    expect(g.planLayoff(0, [999_999], m.id)!.steps).toEqual([]);
    expect(g.planLayoff(0, [g.state.players[0].hand[0].id], 123456)).toBeNull();
  });
  it('Elden Bitme elinde işleme ve okey alma yok', () => {
    const m = meld(1, 'b12 k12 J', 'kut');
    const g = setup({ hand: 'r12 y12 k1 k1', melds: [m], contract: CONTRACTS.findIndex((c) => c.mode === 'eldenBitme') });
    const hand = g.state.players[0].hand;
    expect(play(g, g.planLayoff(0, [hand[0].id, hand[1].id], m.id)!, m.id)).toMatch(/Bu elde/);
  });
});

describe('N43 Çift Eli perleri', () => {
  const CIFT = CONTRACTS.findIndex((c) => c.mode === 'ciftEli');
  it('okeyli çift: okeyin yerine yalnız aynı taş geçer; çifte taş eklenmez', () => {
    const m = meld(1, 'r5 J', 'cift');
    const g = setup({ hand: 'r5 r6 b5 k1 k1', melds: [m], contract: CIFT });
    const hand = g.state.players[0].hand;
    const plan = g.planLayoff(0, hand.slice(0, 3).map((t) => t.id), m.id)!;
    expect(plan.steps.map((s) => `${s.kind}:${code(s.tile)}`)).toEqual(['swap:r5']);
    expect(plan.rest.map(code).sort()).toEqual(['b5', 'r6']);
    expect(play(g, plan, m.id)).toBeNull();
    expect(g.state.players[0].hand.filter((t) => t.joker)).toHaveLength(1);
  });
  it('iki okeyli çift: okey alınamaz', () => {
    const m = meld(1, 'J J', 'cift');
    expect(planLayoff(m, tiles('r5 b9')).steps).toEqual([]);
  });
  it("Çift Eli'nde yerdeki okeyli küte iki taş birlikte işlenir", () => {
    const m = meld(1, 'b12 k12 J', 'kut');
    const g = setup({ hand: 'r12 y12 k1 k1', melds: [m], contract: CIFT });
    const hand = g.state.players[0].hand;
    const plan = g.planLayoff(0, [hand[0].id, hand[1].id], m.id)!;
    expect(play(g, plan, m.id)).toBeNull();
    expect(g.state.melds[0].tiles.map(code).sort()).toEqual(['b12', 'k12', 'r12', 'y12']);
  });
});

describe('N43 botlar aynı kurallarla oynar', () => {
  it('bot kırmızı 12 ve sarı 12 ile aynı küte iki hamlede işler ve okeyi alır', () => {
    const m = meld(1, 'b12 k12 J', 'kut');
    const g = setup({ hand: 'r12 y12 k1 b3', melds: [m] });
    const kinds: string[] = [];
    for (let i = 0; i < 4; i++) {
      const a = decideBotAction(g, 0);
      if (a.type !== 'addToMeld' && a.type !== 'swapJoker') break;
      kinds.push(a.type);
      const r = g.act(0, a);
      expect(r.ok).toBe(true);
    }
    expect(kinds.slice().sort()).toEqual(['addToMeld', 'swapJoker']);
    expect(kinds[0]).toBe('addToMeld');
    expect(g.state.melds[0].tiles.map(code).sort()).toEqual(['b12', 'k12', 'r12', 'y12']);
    expect(g.state.players[0].hand.filter((t) => t.joker)).toHaveLength(1);
  });
});

describe('N43 ret nedeni metinleri', () => {
  const R = (spec: string, kind: 'kut' | 'seri' | 'cift', tile: string) => layoffRefusal(meld(1, spec, kind), tiles(tile)[0]);
  it('küt', () => {
    expect(R('b12 k12 J', 'kut', 'r11')).toBe("Kırmızı 11 bu küte girmez: küt 12'lerden oluşuyor.");
    expect(R('b9 k9 J', 'kut', 'r11')).toBe("Kırmızı 11 bu küte girmez: küt 9'lardan oluşuyor.");
    expect(R('b12 k12 J', 'kut', 'b12')).toBe('Mavi 12 bu küte girmez: kütte mavi 12 zaten var.');
    expect(R('r5 y5 b5 k5', 'kut', 'J')).toBe('Okey bu küte girmez: küt dolu (4 taş).');
    expect(R('r5 y5 b5 J', 'kut', 'r5')).toBe('Kırmızı 5 bu küte girmez: kütte kırmızı 5 zaten var.');
    expect(R('b12 k12 J', 'kut', 'r12')).toBeNull();
    expect(R('r5 y5 b5 J', 'kut', 'k5')).toBeNull();
  });
  it('seri', () => {
    expect(R('r2 r3 J', 'seri', 'b4')).toBe('Mavi 4 bu seriye girmez: seri kırmızı; bu seriye kırmızı 1 ya da kırmızı 5 ya da kırmızı 4 (okeyin yerine) işlenir.');
    expect(R('r2 r3 r4', 'seri', 'r7')).toBe('Kırmızı 7 bu seriye girmez: bu seriye kırmızı 1 ya da kırmızı 5 işlenir.');
    expect(R('y11 y12 y13', 'seri', 'y1')).toBe('Sarı 1 bu seriye girmez: bu seriye sarı 10 işlenir.');
    expect(R('r2 r3 J', 'seri', 'r4')).toBeNull();
    expect(layoffRefusal(meld(1, 'r2 r3 r4', 'seri'), tiles('r5')[0], { used: { start: 0, end: 2 } })).toBe('Kırmızı 5 şimdi işlenmez: bu serinin bu ucuna bu sırada 2 taş işledin.');
    expect(layoffRefusal(meld(1, 'r2 r3 r4 r5 r6', 'seri'), tiles('r7')[0], { fresh: true })).toBe('Kırmızı 7 şimdi işlenmez: bu seriyi bu sırada dizdin, 5 taştan uzatamazsın.');
  });
  it('çift', () => {
    expect(R('r5 J', 'cift', 'r6')).toBe('Kırmızı 6 bu çifte işlenmez: çifte taş eklenmez; okeyin yerine yalnız kırmızı 5 geçer.');
    expect(R('r5 J', 'cift', 'r5')).toBeNull();
  });
  it('planın dışında bıraktığı her taşın bir nedeni vardır (tek başına da uymuyorsa)', () => {
    const m = meld(1, 'b12 k12 J', 'kut');
    const plan = planLayoff(m, tiles('r12 y12 b12 r11'));
    for (const t of plan.rest) expect(layoffRefusal(m, t)).toBeTruthy();
  });
});

describe('N43 rastgele üretimli: geçerli per + rastgele taşlar', () => {
  const rnd = mulberry32(4343);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  const C = { red: 'r', yellow: 'y', blue: 'b', black: 'k' } as const;

  /** Rastgele geçerli küt ya da seri (0-2 okeyli). */
  function randomMeld(): Meld {
    for (;;) {
      const jokers = Math.floor(rnd() * 3);
      let spec: string[];
      let kind: 'kut' | 'seri';
      if (rnd() < 0.5) {
        kind = 'kut';
        const v = 1 + Math.floor(rnd() * 13);
        const size = rnd() < 0.5 ? 3 : 4;
        const cols = [...COLORS].sort(() => rnd() - 0.5).slice(0, size);
        spec = cols.map((c) => C[c] + v);
      } else {
        kind = 'seri';
        const len = 3 + Math.floor(rnd() * 4);
        const start = 1 + Math.floor(rnd() * (14 - len));
        const c = pick(COLORS);
        spec = Array.from({ length: len }, (_, i) => C[c] + (start + i));
      }
      const idx = spec.map((_, i) => i).sort(() => rnd() - 0.5).slice(0, Math.min(jokers, spec.length - 1));
      for (const i of idx) spec[i] = 'J';
      try {
        return meld(1, spec.join(' '), kind);
      } catch {
        /* okey yerleşimi geçersiz oldu: yeniden dene */
      }
    }
  }

  /** Perin çevresinden (uyan ve uymayan) rastgele 1-5 taş. */
  function randomTiles(m: Meld): Tile[] {
    const n = 1 + Math.floor(rnd() * 5);
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.12) out.push('J');
      else if (m.kind === 'kut') out.push(C[pick(COLORS)] + (rnd() < 0.85 ? m.value : 1 + Math.floor(rnd() * 13)));
      else {
        const c = rnd() < 0.85 ? m.color! : pick(COLORS);
        const v = Math.max(1, Math.min(13, m.value - 2 + Math.floor(rnd() * (m.tiles.length + 4))));
        out.push(C[c] + v);
      }
    }
    return tiles(out.join(' '));
  }

  /** Küçük girdide bütün sıraları ve seçimleri deneyen saf kaba kuvvet: en çok kaç taş yerleşir. */
  function bruteMax(m: MeldShape, left: Tile[], used = { start: 0, end: 0 }, own: number[] = []): number {
    let best = 0;
    for (let i = 0; i < left.length; i++) {
      const t = left[i];
      const others = left.filter((_, j) => j !== i);
      const sw = withJokerSwapped(m, t);
      // elden eklenen okey aynı planda geri alınmaz
      if (sw && !own.includes(sw.joker.id)) best = Math.max(best, 1 + bruteMax(sw.meld, others, used, own));
      for (const prefer of ['start', 'end'] as const) {
        const next = withTile(m, t, t.joker ? prefer : undefined);
        if (!next) continue;
        const at = m.kind === 'seri' ? (next.value < m.value ? 'start' : 'end') : 'end';
        if (m.kind === 'seri' && used[at] >= LAYOFF_END_LIMIT) continue;
        best = Math.max(best, 1 + bruteMax(next, others, m.kind === 'seri' ? { ...used, [at]: used[at] + 1 } : used, t.joker ? [...own, t.id] : own));
      }
    }
    return best;
  }

  it('600 rastgele durum: plan gerçek oyunda aynen oynanır, taş sayısı korunur, sonuç per geçerlidir, en çok taşı yerleştirir', () => {
    let withSwap = 0;
    let multi = 0;
    for (let n = 0; n < 600; n++) {
      const m = randomMeld();
      const ts = randomTiles(m);
      const g = setup({ hand: 'k1 k1', melds: [m] });
      const hand = g.state.players[0].hand;
      hand.unshift(...ts);
      const before = hand.length + m.tiles.length;
      const plan = g.planLayoff(0, ts.map((t) => t.id), m.id)!;
      const fwd = planLayoff(m, ts, g.layoffLimits(m));
      const rev = planLayoff(m, [...ts].reverse(), g.layoffLimits(m));
      const label = `#${n} per [${show(m)}] + [${names(ts)}]`;
      // 1) plan gerçek hamlelerle hatasız oynanır
      expect(play(g, plan, m.id), label).toBeNull();
      const after = g.state.melds.find((x) => x.id === m.id)!;
      const now = g.state.players[0].hand;
      // 2) taş korunumu: el + per toplamı ve taş kimlikleri aynı
      expect(now.length + after.tiles.length, label).toBe(before);
      expect([...now, ...after.tiles].map((t) => t.id).sort(), label).toEqual([...hand, ...m.tiles].map((t) => t.id).sort());
      // 3) sonuç per geçerli ve planın söylediğiyle aynı
      const valid = after.kind === 'kut' ? asKut(after.tiles) : asSeri(after.tiles);
      expect(valid, label).not.toBeNull();
      expect(after.tiles.map((t) => t.id), label).toEqual(plan.meld.tiles.map((t) => t.id));
      // 4) yerleşen + kalan = seçilen; kalanlar elde, ele gelen okey sayısı doğru
      expect(plan.steps.length + plan.rest.length, label).toBe(ts.length);
      for (const t of plan.rest) expect(now.some((x) => x.id === t.id), label).toBe(true);
      expect(now.filter((t) => t.joker).length, label).toBe(plan.rest.filter((t) => t.joker).length + plan.jokers.length);
      // 5) en iyi: kaba kuvvetin bulduğu en çok taş sayısına eşit
      expect(plan.steps.length, label).toBe(bruteMax(m, ts));
      // 6) seçim sırası sonucu değiştirmez
      expect(`${rev.rest.length}|${show(rev.meld)}|${rev.jokers.length}`, label).toBe(`${fwd.rest.length}|${show(fwd.meld)}|${fwd.jokers.length}`);
      if (plan.jokers.length) withSwap++;
      if (plan.steps.length > 1) multi++;
    }
    // üretim gerçekten ilgili durumları kapsıyor
    expect(withSwap).toBeGreaterThan(60);
    expect(multi).toBeGreaterThan(150);
  });
});
