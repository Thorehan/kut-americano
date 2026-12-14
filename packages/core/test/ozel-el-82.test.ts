import { describe, expect, it } from 'vitest';
import {
  CONTRACTS,
  CUSTOM_BASE,
  CustomContract,
  FULL_ORDER,
  Game,
  Requirement,
  canOpenContract,
  ciftCandidates,
  cleanContractList,
  cleanCustomContracts,
  cleanOrder,
  contractAt,
  customDifficulty,
  customLabel,
  customLevel,
  customName,
  customShortName,
  decideBotAction,
  findContractOptions,
  isCustomGame,
  matchContract,
  maxPairs,
  uniqueMeldSplit,
  validateCustomContract,
  viewFor,
} from '../src';
import { tiles } from './helpers';

const K = (n: number): Requirement => ({ kind: 'kut', size: n });
const S = (n: number): Requirement => ({ kind: 'seri', size: n });
const C = (): Requirement => ({ kind: 'cift', size: 2 });
const def = (...reqs: Requirement[]): CustomContract => ({ reqs });

function ok(r: ReturnType<Game['act']>) {
  if (!r.ok) throw new Error(r.error);
  return r;
}

/** Tek özel elli oyun; sıra koltuk 0'da (atma aşaması). */
function setup(d: CustomContract, seed = 7) {
  const g = new Game({ seed, customContracts: [d], customOrder: [CUSTOM_BASE] });
  const s = g.state;
  s.current = 0;
  s.phase = 'action';
  s.pendingDiscard = null;
  s.claim = null;
  return g;
}

const ids = (hand: { id: number }[], ...groups: number[][]) => groups.map((g) => g.map((i) => hand[i].id));

describe('§82 özel el: tanım doğrulama', () => {
  it('geçerli tanım düzgün biçime gelir (aynı tür + boy yan yana, ilk görülme sırası)', () => {
    const r = validateCustomContract(def(C(), K(3), C(), K(3)));
    expect(r.ok && r.def.reqs).toEqual([C(), C(), K(3), K(3)]);
  });

  it('geçersiz tanımlar nedenle reddedilir', () => {
    const code = (raw: unknown) => {
      const r = validateCustomContract(raw);
      return r.ok ? 'ok' : r.code;
    };
    expect(code(null)).toBe('bicim');
    expect(code({ reqs: 'x' })).toBe('bicim');
    expect(code({ reqs: [] })).toBe('bos');
    expect(code({ reqs: [{ kind: 'per', size: 3 }] })).toBe('tur');
    expect(code(def(K(2)))).toBe('boy');
    expect(code(def(K(5)))).toBe('boy');
    expect(code(def(S(2)))).toBe('boy');
    expect(code(def(S(8)))).toBe('boy');
    expect(code({ reqs: [{ kind: 'cift', size: 3 }] })).toBe('boy');
    expect(code({ reqs: [{ kind: 'kut', size: 3.5 }] })).toBe('boy');
    // 15 taş: Üç 4'lü Küt + 3'lü Seri
    expect(code(def(K(4), K(4), K(4), S(3)))).toBe('tas');
    // 5 satır
    expect(code(def(C(), K(3), S(3), K(4), S(4)))).toBe('satir');
    // tam 14 taş ve 4 satır geçerli
    expect(code(def(C(), K(3), S(5), K(4)))).toBe('ok');
    expect(code(def(S(7), S(7)))).toBe('ok');
    expect(code(def(C(), C(), C(), C(), C(), C(), C()))).toBe('ok');
    expect(code({ reqs: Array.from({ length: 8 }, C) })).toBe('tas');
  });

  it('15 taşlık tanımın metni sayıyı söyler', () => {
    const r = validateCustomContract(def(K(4), K(4), K(4), S(3)));
    expect(!r.ok && r.text).toContain('Açılış 15 taş');
  });

  it('liste: biri geçersizse hepsi reddedilir (dizinler kaymasın); en çok 15 tanım', () => {
    expect(cleanCustomContracts(undefined)).toEqual([]);
    expect(cleanCustomContracts([def(K(3)), def(K(9))])).toBeNull();
    expect(cleanCustomContracts(Array.from({ length: 16 }, () => def(K(3))))).toBeNull();
    expect(cleanCustomContracts([def(C(), K(3))])).toEqual([def(C(), K(3))]);
  });
});

describe('§82 özel el: ad üretimi', () => {
  it('tam ad', () => {
    expect(customName(def(C(), C(), K(3), K(3)))).toBe("2 Çift + İki 3'lü Küt");
    expect(customName(def(K(4), K(4), K(4)))).toBe("Üç 4'lü Küt");
    expect(customName(def(K(3), K(3), K(3), K(3)))).toBe("Dört 3'lü Küt");
    expect(customName(def(S(6)))).toBe("6'lı Seri");
    expect(customName(def(S(7), S(5)))).toBe("7'li Seri + 5'li Seri");
    expect(customName(def(C(), K(4)))).toBe("1 Çift + 4'lü Küt");
  });

  it('kısa ad ve uzun adda kısa biçime geçiş', () => {
    expect(customShortName(def(C(), C(), K(3), K(3)))).toBe('2Ç + 2×3K');
    const uzun = def(C(), C(), K(4), S(5), S(3));
    expect(customName(uzun)).toBe("2 Çift + 4'lü Küt + 5'li Seri + 3'lü Seri");
    expect(customShortName(uzun)).toBe('2Ç + 4K + 5S + 3S');
    expect(customLabel(uzun)).toBe('2Ç + 4K + 5S + 3S');
    expect(customLabel(def(C(), C(), K(3), K(3)))).toBe("2 Çift + İki 3'lü Küt");
  });

  it('contractAt: 0–14 hazır kural aynen, 100+i özel el', () => {
    expect(contractAt(0)).toBe(CONTRACTS[0]);
    expect(contractAt(14)).toBe(CONTRACTS[14]);
    const c = contractAt(CUSTOM_BASE, [def(C(), K(3))])!;
    expect(c.custom).toBe(true);
    expect(c.mode).toBe('normal');
    expect(c.name).toBe("1 Çift + 3'lü Küt");
    expect(c.short).toBe('1Ç + 3K');
    expect(contractAt(CUSTOM_BASE + 1, [def(K(3))])).toBeUndefined();
    expect(contractAt(CUSTOM_BASE)).toBeUndefined();
  });
});

describe('§82 uyumluluk: 15 kural ve eski davranış', () => {
  it('CONTRACTS dizin sırası değişmedi', () => {
    expect(CONTRACTS.map((c) => c.name)).toEqual([
      "3'lü Küt",
      "3'lü Seri",
      "3'lü Küt + 3'lü Seri",
      "4'lü Küt",
      "4'lü Seri",
      "4'lü Küt + 3'lü Seri",
      "4'lü Seri + 3'lü Küt",
      "4'lü Küt + 4'lü Seri",
      "İki 4'lü Küt",
      "İki 4'lü Seri",
      "5'li Seri",
      "5'li Seri + 3'lü Küt",
      "5'li Seri + 4'lü Küt",
      'Elden Bitme',
      'Çift Eli',
    ]);
    expect(CONTRACTS.some((c) => c.custom || c.reqs.some((r) => r.kind === 'cift'))).toBe(false);
  });

  it('özel el sayısı verilmezse 100+ numaralar atılır (eski sunucu/oda davranışı)', () => {
    expect(cleanContractList([0, 100, 3])).toEqual([0, 3]);
    expect(cleanOrder([100, 2, 2])).toEqual([2, 2]);
    expect(cleanContractList([100])).toBeNull();
  });

  it('özel el sayısı verilince: hazır eller tam oyun sırasıyla, özel eller arkadan tanım sırasıyla', () => {
    expect(cleanContractList([101, 14, 100, 0, 102, 100], 2)).toEqual([0, 14, 100, 101]);
    expect(cleanOrder([101, 0, 101, 105], 15, 2)).toEqual([101, 0, 101]);
  });

  it('hazır kurallı oyunun durumunda customContracts alanı yok; özel el tanımı geçersizse oyun hazır kurallarla kurulur', () => {
    const g = new Game({ seed: 3 });
    expect('customContracts' in g.state).toBe(false);
    expect(isCustomGame(g.state)).toBe(false);
    expect(g.state.contractOrder).toEqual(FULL_ORDER);
    const bad = new Game({ seed: 3, customContracts: [{ reqs: [K(9)] }], customOrder: [CUSTOM_BASE] });
    expect(bad.state.contractOrder).toEqual(FULL_ORDER);
    expect(isCustomGame(bad.state)).toBe(false);
  });

  it('customContracts alanı olmayan eski kayıt aynen sürer', () => {
    const g = new Game({ seed: 5 });
    const saved = JSON.parse(JSON.stringify(g.state));
    const r = Game.restore(saved);
    expect(r.contract).toBe(CONTRACTS[saved.contractOrder[saved.roundIndex]]);
  });

  it('özel elli oyun: karışık sıra, kayıttan dönüş ve görünüm tanımı taşır', () => {
    const d = def(C(), C(), K(3));
    const g = new Game({ seed: 5, customContracts: [d], customOrder: [CUSTOM_BASE, 0] });
    expect(g.state.contractOrder).toEqual([0, CUSTOM_BASE]);
    expect(isCustomGame(g.state)).toBe(true);
    expect(g.totalRounds).toBe(2);
    g.state.roundIndex = 1;
    expect(g.contract.name).toBe("2 Çift + 3'lü Küt");
    const r = Game.restore(JSON.parse(JSON.stringify(g.state)));
    expect(r.contract.name).toBe("2 Çift + 3'lü Küt");
    expect(Game.fromState(viewFor(g.state, 2)).contract.name).toBe("2 Çift + 3'lü Küt");
  });
});

describe('§82 özel el: açma denetimi', () => {
  it('matchContract çift + küt + seri karmasını tanır; boy tam eşit olmalı', () => {
    const h = tiles('r5 r5 y9 J b7 k7 r7 b1 b2 b3 b4');
    const reqs = [C(), C(), K(3), S(4)];
    expect(matchContract([h.slice(0, 2), h.slice(2, 4), h.slice(4, 7), h.slice(7, 11)], reqs)?.map((m) => m.kind)).toEqual(['cift', 'cift', 'kut', 'seri']);
    // sıra serbest
    expect(matchContract([h.slice(7, 11), h.slice(4, 7), h.slice(2, 4), h.slice(0, 2)], reqs)).not.toBeNull();
    // 3'lü seri 4'lü isteği karşılamaz
    expect(matchContract([h.slice(0, 2), h.slice(2, 4), h.slice(4, 7), h.slice(7, 10)], reqs)).toBeNull();
    // farklı renkten iki taş çift değildir
    expect(matchContract([[h[0], h[2]], h.slice(4, 7)], [C(), K(3)])).toBeNull();
  });

  it('karma özel el tek hamlede açılır; eksik ya da fazla perle açılmaz', () => {
    const g = setup(def(C(), C(), K(3), K(3)));
    const p = g.state.players[0];
    p.hand = tiles('r5 r5 y9 y9 b7 k7 r7 b2 y2 k2 r11 r12 r13 k1');
    const full = ids(p.hand, [0, 1], [2, 3], [4, 5, 6], [7, 8, 9]);
    expect(g.act(0, { type: 'lay', melds: full.slice(0, 3) }).ok).toBe(false);
    expect(g.act(0, { type: 'lay', melds: [...full, ids(p.hand, [10, 11, 12])[0]] }).ok).toBe(false);
    ok(g.act(0, { type: 'lay', melds: full }));
    expect(p.opened).toBe(true);
    expect(p.hand).toHaveLength(4);
    expect(g.state.melds.map((m) => m.kind).sort()).toEqual(['cift', 'cift', 'kut', 'kut']);
    // açtığı sırada başka per dizilmez
    expect(g.act(0, { type: 'lay', melds: ids(p.hand, [0, 1, 2]) }).ok).toBe(false);
  });

  it("6'lı ve 7'li seri yalnız açılışta ve yalnız istenen boyda iner; sonra seri en çok 5", () => {
    const g = setup(def(S(7)));
    const p = g.state.players[0];
    p.hand = tiles('r1 r2 r3 r4 r5 r6 r7 r8 b1 b2 b3 b4 b5 b6 k9');
    // 8'li olmaz, 6'lı olmaz
    expect(g.act(0, { type: 'lay', melds: ids(p.hand, [0, 1, 2, 3, 4, 5, 6, 7]) }).ok).toBe(false);
    expect(g.act(0, { type: 'lay', melds: ids(p.hand, [0, 1, 2, 3, 4, 5]) }).ok).toBe(false);
    ok(g.act(0, { type: 'lay', melds: ids(p.hand, [0, 1, 2, 3, 4, 5, 6]) }));
    expect(g.state.melds[0].tiles).toHaveLength(7);
    // sonraki sırada 6'lı seri dizilemez (5 sınırı), 5'li dizilir
    p.openedThisTurn = false;
    g.state.laidThisTurn = [];
    const b = p.hand.filter((t) => t.color === 'blue').map((t) => t.id);
    expect(g.act(0, { type: 'lay', melds: [b] }).ok).toBe(false);
    ok(g.act(0, { type: 'lay', melds: [b.slice(0, 5)] }));
    // yerdeki 7'li seriye sonraki sırada işlenir
    const r8 = p.hand.find((t) => t.color === 'red' && t.value === 8)!;
    ok(g.act(0, { type: 'addToMeld', tileId: r8.id, meldId: g.state.melds[0].id }));
    expect(g.state.melds[0].tiles).toHaveLength(8);
  });

  it('hazır kurallı elde açılışta 2 taşlık grup kuralı sağlamaz', () => {
    const g = new Game({ seed: 4, customOrder: [0] });
    g.state.current = 0;
    g.state.phase = 'action';
    const p = g.state.players[0];
    p.hand = tiles('r5 r5 y9 b7 k7 r7 b2 y2 k2 r11 r12 r13 k1 k3');
    expect(g.act(0, { type: 'lay', melds: ids(p.hand, [0, 1]) }).ok).toBe(false);
    ok(g.act(0, { type: 'lay', melds: ids(p.hand, [3, 4, 5]) }));
    p.openedThisTurn = false;
    // hazır kuralda açtıktan sonra da çift dizilmez
    expect(g.act(0, { type: 'lay', melds: ids(p.hand, [0, 1]) }).ok).toBe(false);
  });
});

describe("§82 özel el: açtıktan sonra (Çift Eli'ndeki gibi)", () => {
  it('çift isteyen özel elde sonraki sırada yeni çift dizilir; çifte taş işlenmez; küte işlenir', () => {
    const g = setup(def(C(), K(3)));
    const p = g.state.players[0];
    p.hand = tiles('r5 r5 b7 k7 r7 y9 y9 y7 r5 k1 k2');
    ok(g.act(0, { type: 'lay', melds: ids(p.hand, [0, 1], [2, 3, 4]) }));
    p.openedThisTurn = false;
    g.state.laidThisTurn = [];
    const y9 = p.hand.filter((t) => t.value === 9).map((t) => t.id);
    ok(g.act(0, { type: 'lay', melds: [y9] }));
    expect(g.state.melds.filter((m) => m.kind === 'cift')).toHaveLength(2);
    const cift = g.state.melds.find((m) => m.kind === 'cift' && m.value === 5)!;
    const r5 = p.hand.find((t) => t.value === 5)!;
    expect(g.act(0, { type: 'addToMeld', tileId: r5.id, meldId: cift.id }).ok).toBe(false);
    const kut = g.state.melds.find((m) => m.kind === 'kut')!;
    const y7 = p.hand.find((t) => t.value === 7)!;
    ok(g.act(0, { type: 'addToMeld', tileId: y7.id, meldId: kut.id }));
  });

  it('çift isteği olmayan özel elde açtıktan sonra çift dizilmez', () => {
    const g = setup(def(K(3), K(3)));
    const p = g.state.players[0];
    p.hand = tiles('b7 k7 r7 b2 y2 k2 y9 y9 k1 k3');
    ok(g.act(0, { type: 'lay', melds: ids(p.hand, [0, 1, 2], [3, 4, 5]) }));
    p.openedThisTurn = false;
    expect(g.act(0, { type: 'lay', melds: ids(p.hand, [0, 1]) }).ok).toBe(false);
  });

  it('çiftteki okey eş taşla alınır (rakibe ceza)', () => {
    const g = setup(def(C(), K(3)));
    const s = g.state;
    s.players[1].hand = tiles('r5 J b7 k7 r7 k1 k2');
    s.current = 1;
    ok(g.act(1, { type: 'lay', melds: ids(s.players[1].hand, [0, 1], [2, 3, 4]) }));
    s.current = 0;
    s.phase = 'action';
    const p = s.players[0];
    p.opened = true;
    p.hand = tiles('r5 k9 k10');
    const cift = s.melds.find((m) => m.kind === 'cift')!;
    ok(g.act(0, { type: 'swapJoker', tileId: p.hand[0].id, meldId: cift.id }));
    expect(p.hand.some((t) => t.joker)).toBe(true);
    expect(s.extraPenalties[1]).toBe(50);
  });
});

describe('§82 özel el: "çifti bende"', () => {
  function discardWithTwin(d: CustomContract) {
    const g = setup(d);
    const s = g.state;
    s.melds = [];
    s.players[0].hand = tiles('r5 k9 b2');
    for (const q of [1, 2, 3]) s.players[q].hand = s.players[q].hand.filter((t) => !(t.color === 'red' && t.value === 5));
    s.players[2].hand.push(...tiles('r5'));
    ok(g.act(0, { type: 'discard', tileId: s.players[0].hand[0].id }));
    return g;
  }

  it('çift isteyen özel elde açık: eşi olan oyuncuya sıradakinden önce sorulur', () => {
    const g = discardWithTwin(def(C(), K(3)));
    const s = g.state;
    expect(s.phase).toBe('claim');
    expect(s.claim?.pair).toBe(true);
    expect(s.claim?.queue).toEqual([2]);
    const before = s.players[2].hand.length;
    ok(g.act(2, { type: 'claim', want: true }));
    expect(s.players[2].hand.length).toBe(before + 2);
    expect(s.phase).toBe('draw');
    expect(s.current).toBe(1);
  });

  it('çift isteği olmayan özel elde kapalı', () => {
    const g = discardWithTwin(def(K(3), S(3)));
    expect(g.state.phase).toBe('draw');
    expect(g.state.claim).toBeNull();
  });
});

describe('§82 özel el: puanlama', () => {
  it('çiftli özel elde ×2 yok: normal bitiş ×1, okeyle bitiş ×2; el sonucu "custom" işaretli', () => {
    for (const [last, mult] of [
      ['k1', 1],
      ['J', 2],
    ] as const) {
      const g = setup(def(C(), K(3)));
      const s = g.state;
      const p = s.players[0];
      p.opened = true;
      p.hand = tiles(last);
      for (const q of [1, 2, 3]) s.players[q].hand = tiles('r3 r4');
      ok(g.act(0, { type: 'discard', tileId: p.hand[0].id }));
      const r = s.history[0];
      expect(r.multiplier).toBe(mult);
      expect(r.custom).toBe(true);
      expect(r.ciftEli).toBe(false);
      expect(r.contractName).toBe("1 Çift + 3'lü Küt");
      expect(r.deltas).toEqual([-50 * mult, 7 * mult, 7 * mult, 7 * mult]);
    }
  });

  it('hazır kuralın el sonucunda custom alanı yok', () => {
    const g = new Game({ seed: 4, customOrder: [0] });
    const s = g.state;
    s.current = 0;
    s.phase = 'action';
    s.players[0].opened = true;
    s.players[0].hand = tiles('k1');
    ok(g.act(0, { type: 'discard', tileId: s.players[0].hand[0].id }));
    expect('custom' in s.history[0]).toBe(false);
  });
});

describe('§82 çözücü ve bölücü', () => {
  it('maxPairs: okey tek taşı tamamlar, artan iki okey çift olur', () => {
    expect(maxPairs(tiles('r5 r5 y9 k1'))).toBe(1);
    expect(maxPairs(tiles('r5 r5 y9 k1 J'))).toBe(2);
    expect(maxPairs(tiles('r5 r5 J J'))).toBe(2);
    expect(maxPairs(tiles('r5 J J'))).toBe(1);
  });

  it('ciftCandidates: gerçek çift önce, sonra taş + okey', () => {
    const c = ciftCandidates(tiles('r5 r5 y9 J'));
    expect(c[0].every((t) => !t.joker && t.value === 5)).toBe(true);
    expect(c.filter((x) => x.some((t) => t.joker))).toHaveLength(2);
    expect(ciftCandidates(tiles('r5 y9 J'), 0)).toHaveLength(0);
  });

  it('canOpenContract: çift küt için gereken taşı tüketmez', () => {
    // b7'ler çift olursa küt bozulur; doğru çözüm r5 çifti + 7'li küt
    expect(canOpenContract(tiles('b7 b7 k7 r7 r5 r5'), [C(), K(3)])).toBe(true);
    // küt bir b7'yi alır, kalan tek b7 çift olmaz
    expect(canOpenContract(tiles('b7 b7 k7 r7 r5 y5'), [C(), K(3)])).toBe(false);
    expect(canOpenContract(tiles('b7 b7 k7 r7 y7 r5'), [C(), K(3)])).toBe(true);
    expect(canOpenContract(tiles('b7 k7 r7 r5 y5'), [C(), K(3)])).toBe(false);
    expect(canOpenContract(tiles('r1 r1 y2 y2 b3 b3 k4 k4 r5 J'), [C(), C(), C(), C(), C()])).toBe(true);
    expect(canOpenContract(tiles('r1 r1 y2 y2 b3 b3 k4 k4 r5 y6'), [C(), C(), C(), C(), C()])).toBe(false);
    expect(canOpenContract(tiles('r1 r2 r3 r4 r5 r6 J'), [S(7)])).toBe(true);
    expect(canOpenContract(tiles('r1 r2 r3 r4 r5 r6'), [S(7)])).toBe(false);
  });

  it('findContractOptions: sonuç istek sırasıyla döner ve oyunda açılır', () => {
    const hand = tiles('r5 r5 y9 y9 b7 k7 r7 b2 y2 k2 r11 r12 r13 k1');
    const reqs = [C(), K(3), C(), K(3)];
    const opts = findContractOptions(hand, reqs);
    expect(opts.length).toBeGreaterThan(0);
    expect(opts[0].map((m) => m.length)).toEqual([2, 3, 2, 3]);
    expect(matchContract(opts[0], reqs)).not.toBeNull();
    // aynı çiftlerin yer değiştirmesi ayrı seçenek değildir
    expect(opts).toHaveLength(1);
  });

  it("uniqueMeldSplit 'karma': çift + küt birlikte bölünür; eski kipler aynı", () => {
    const h = tiles('r5 r5 b7 k7 r7');
    expect(uniqueMeldSplit(h, 'karma')?.map((g) => g.length).sort()).toEqual([2, 3]);
    expect(uniqueMeldSplit(h)).toBeNull();
    expect(uniqueMeldSplit(tiles('r5 r5 y9 y9'), true)).toHaveLength(2);
    // karma kipte çift mi per mi belli değilse bölmez (oyun tahmin etmez)
    expect(uniqueMeldSplit(tiles('r5 r5 J J b7 k7 r7'), 'karma')).toBeNull();
  });
});

describe('§82 bot özel eli oynar', () => {
  it('çiftli karma eli açar ve açtıktan sonra elindeki çifti dizer', () => {
    const g = setup(def(C(), C(), K(3)));
    const p = g.state.players[0];
    p.hand = tiles('r5 r5 y9 y9 b7 k7 r7 b2 b2 k1 k12 r13 y4 y1');
    const a = decideBotAction(g, 0);
    expect(a.type).toBe('lay');
    ok(g.act(0, a));
    expect(p.opened).toBe(true);
    p.openedThisTurn = false;
    g.state.laidThisTurn = [];
    const b = decideBotAction(g, 0);
    expect(b.type).toBe('lay');
    ok(g.act(0, b));
    expect(g.state.melds.filter((m) => m.kind === 'cift')).toHaveLength(3);
  });

  it('dört botla özel elli oyunlar hatasız biter (karma, uzun seri, yalnız çift)', () => {
    const defs = [def(C(), C(), K(3), K(3)), def(S(6)), def(C(), C(), C(), S(3)), def(K(3), S(3), S(3)), def(C(), C(), C(), C())];
    for (let seed = 1; seed <= 6; seed++) {
      const g = new Game({ seed, bots: [true, true, true, true], customContracts: defs, customOrder: defs.map((_, i) => CUSTOM_BASE + i) });
      let steps = 0;
      while (g.state.phase !== 'gameOver') {
        if (++steps > 20000) throw new Error('oyun bitmedi');
        const s = g.state;
        const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
        const r = g.act(seat, s.phase === 'roundOver' ? { type: 'nextRound' } : decideBotAction(g, seat));
        if (!r.ok) throw new Error(`seed ${seed}: ${r.error}`);
      }
      expect(g.state.history).toHaveLength(defs.length);
      expect(g.state.history.every((h) => h.custom === true && h.multiplier <= 4)).toBe(true);
    }
  });
});

describe('§82 zorluk kestirimi', () => {
  it('eşikler: ≥60 Kolay · 25–60 Orta · 8–25 Zor · <8 Çok zor', () => {
    expect([60, 59.9, 25, 24.9, 8, 7.9].map(customLevel)).toEqual(['kolay', 'orta', 'orta', 'zor', 'zor', 'cokZor']);
  });

  it('tohumlu ve deterministik: aynı tanım aynı sonucu verir', () => {
    const reqs = [C(), C(), K(3), K(3)];
    const a = customDifficulty(reqs, { samples: 200 });
    const b = customDifficulty(reqs, { samples: 200 });
    expect(a).toEqual(b);
    expect(customDifficulty(reqs, { samples: 200, seed: 1 })).toEqual(customDifficulty(reqs, { samples: 200, seed: 1 }));
  });

  it('bilinen ellerin sırası ve etiketi (20 000 dağıtımlık ölçümle uyumlu)', () => {
    const d = (reqs: Requirement[]) => customDifficulty(reqs, { samples: 600, seed: 12345 });
    const kolay = d([K(3)]);
    const orta = d([C(), C(), C(), S(3)]);
    const zor = d([S(7)]);
    const cokZor = d([K(4), K(4), K(4)]);
    expect(kolay.level).toBe('kolay');
    expect(kolay.percent).toBeGreaterThan(95);
    expect(orta.level).toBe('orta');
    expect(zor.level).toBe('zor');
    expect(cokZor.level).toBe('cokZor');
    expect(kolay.dealtPercent).toBeGreaterThan(55);
    expect(kolay.dealtPercent).toBeLessThanOrEqual(kolay.percent);
    expect(cokZor.label).toBe('Çok zor');
  });
});

describe('§82 hazır elle aynı tanım (istişare kararı 6)', () => {
  it('hazır kuralla aynı istekler: geçerli, sameAs o kuralın numarası (sıra önemsiz)', () => {
    const a = validateCustomContract(def(S(3), K(4)));
    expect(a.ok).toBe(true);
    if (a.ok) expect(CONTRACTS[a.sameAs!].name).toBe("4'lü Küt + 3'lü Seri");
    const b = validateCustomContract(def(K(4), K(4)));
    if (b.ok) expect(CONTRACTS[b.sameAs!].name).toBe("İki 4'lü Küt");
    for (let i = 0; i < CONTRACTS.length; i++) {
      if (CONTRACTS[i].mode !== 'normal') continue;
      const r = validateCustomContract({ reqs: CONTRACTS[i].reqs });
      expect(r.ok && r.sameAs).toBe(i);
    }
  });
  it('hazır kuralda olmayan tanımda sameAs yok; 5 çift Çift Eli sayılmaz', () => {
    const a = validateCustomContract(def(C(), C(), K(3), K(3)));
    expect(a.ok && 'sameAs' in a).toBe(false);
    const b = validateCustomContract(def(C(), C(), C(), C(), C()));
    expect(b.ok && 'sameAs' in b).toBe(false);
    const c = validateCustomContract(def(K(3), K(3)));
    expect(c.ok && 'sameAs' in c).toBe(false);
  });
});
