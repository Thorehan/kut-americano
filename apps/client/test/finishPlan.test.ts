import { describe, expect, it } from 'vitest';
import { FINISH_BONUS, Game, asKut, decideBotAction, teamOf, type RoundResult } from '@kut/core';
import { discardNote, finishLine, flatRack, flowGroups, okeyHeldPenalty, penaltyRows, hesapYazisi, seatPoints, stripFit } from '../src/view/finishPlan';

const res = (o: Partial<RoundResult>): RoundResult => ({
  roundIndex: 0, contractName: 'x', winner: 2, finishType: 'normal', multiplier: 1, penalties: [0, 0, 0, 0], extras: [0, 0, 0, 0], deltas: [0, 0, 0, 0], ...o,
});

/** Gerçek motorla biten el (puanlar elle yazılmaz). */
function real(mode: 'solo' | 'team', ft: 'normal' | 'okey') {
  const g = new Game({ mode, seed: 7 });
  const s = g.state;
  const pool = [...s.deck, ...s.players.flatMap((p) => p.hand)].filter((t) => !t.joker);
  s.players.forEach((p, i) => (p.hand = i === 2 ? [] : pool.splice(0, 3 + i)));
  s.melds = [{ ...asKut(pool.filter((t) => t.value === 9).filter((t, k, a) => a.findIndex((x) => x.color === t.color) === k))!, id: 1, owner: 2 }];
  (g as unknown as { finishRound(w: number, f: string): unknown }).finishRound(2, ft);
  return s.history[s.history.length - 1];
}

describe('§74 puanlar gerçek hesapla (el sonu tablosuyla aynı)', () => {
  it('tekli: her koltuğun puanı motorun yazdığı', () => {
    for (const ft of ['normal', 'okey'] as const) {
      const r = real('solo', ft);
      [0, 1, 2, 3].forEach((i) => expect(seatPoints(r, i, false).own).toBe(r.deltas[i]));
      expect(seatPoints(r, 2, false).own).toBe(FINISH_BONUS * r.multiplier);
      [0, 1, 3].forEach((i) => expect(r.deltas[i]).toBe(r.penalties[i] * r.multiplier + (r.extras[i] ?? 0)));
    }
  });
  it('eşli: takım üyelerinin puanları takımın bu el puanına eşit', () => {
    const r = real('team', 'okey');
    for (const t of [0, 1]) {
      const sum = [0, 1, 2, 3].filter((i) => teamOf(i) === t).reduce((a, i) => a + seatPoints(r, i, true).own, 0);
      expect(sum).toBe(r.deltas[t]);
    }
  });
  it('hesap yazısı: bitiren "-50 ×2", ceza "37 ×2", ek ceza "+50"', () => {
    const r = res({ multiplier: 2, finishType: 'okey', penalties: [37, 0, 0, 10], extras: [0, 0, 0, 50], deltas: [74, 0, -100, 70] });
    expect(seatPoints(r, 2, false).calc).toBe(`${FINISH_BONUS} ×2`);
    expect(seatPoints(r, 0, false).calc).toBe('37 ×2');
    expect(seatPoints(r, 3, false)).toEqual({ own: 70, calc: '10 ×2 +50', extra: true });
    // "Biten el" penceresi: ek cezanın ne olduğu yazılır
    expect(['10 ×2 +50', '39 +50', '+50', '37 ×2', ''].map(hesapYazisi)).toEqual(['10 ×2 + 50 ceza', '39 + 50 ceza', '50 ceza', '37 ×2', '']);
  });
});

describe('el sonu: cezalar tür tür, elde kalanın çarpanından ayrı', () => {
  const parts = { islek: [0, 100, 0, 50], okeyTaken: [50, 50, 0, 0], okeyHeld: [0, 100, 0, 0] };
  const extras = [50, 250, 0, 50];
  it('tekli: elde kalan + cezalar = motorun yazdığı; bitirenin de cezası olabilir', () => {
    const r = res({ winner: 0, multiplier: 2, penalties: [0, 85, 126, 74], extras, extraParts: parts, deltas: [-50, 420, 252, 198] });
    expect(penaltyRows(r, 0, false)).toEqual({ hand: -100, calc: `${FINISH_BONUS} ×2`, rows: [{ name: 'Okey çaldırma', amount: 50 }] });
    expect(penaltyRows(r, 1, false)).toEqual({
      hand: 170,
      calc: '85 ×2',
      rows: [{ name: 'İşlek atma', amount: 100 }, { name: 'Okey çaldırma', amount: 50 }, { name: 'Elde okey', amount: 100 }],
    });
    expect(penaltyRows(r, 2, false)!.rows).toEqual([]);
    [0, 1, 2, 3].forEach((i) => {
      const c = penaltyRows(r, i, false)!;
      expect(c.hand + c.rows.reduce((a, x) => a + x.amount, 0)).toBe(r.deltas[i]);
    });
  });
  it('eşli: bitirenin eşinde elde kalan 0, cezası yine yazar; satırların toplamı takımın puanı', () => {
    const r = res({ winner: 0, multiplier: 2, penalties: [0, 85, 0, 74], extras: [0, 50, 50, 0], extraParts: { islek: [0, 0, 50, 0], okeyTaken: [0, 50, 0, 0], okeyHeld: [0, 0, 0, 0] }, deltas: [-50, 368] });
    expect(penaltyRows(r, 2, true)).toEqual({ hand: 0, calc: '', rows: [{ name: 'İşlek atma', amount: 50 }] });
    for (const t of [0, 1]) {
      const sum = [0, 1, 2, 3].filter((i) => teamOf(i) === t).map((i) => penaltyRows(r, i, true)!).reduce((a, c) => a + c.hand + c.rows.reduce((b, x) => b + x.amount, 0), 0);
      expect(sum).toBe(r.deltas[t]);
    }
  });
  it('çarpan yokken hesap satırı yazılmaz; döküm yoksa tablo eskisi gibi', () => {
    expect(penaltyRows(res({ penalties: [37, 0, 0, 0], extras, extraParts: parts, deltas: [87, 0, 0, 0] }), 0, false)).toMatchObject({ hand: 37, calc: '' });
    expect(penaltyRows(res({ extras }), 0, false)).toBeNull();
  });
});

describe('§74 yazılar', () => {
  it('ATTI: "+2" yerine "ve 2 taş daha"', () => {
    expect(discardNote(0)).toBe('');
    expect(discardNote(1)).toBe('');
    expect(discardNote(3)).toBe('ve 2 taş daha');
  });
  it('bitiş satırı: tür + kat', () => {
    expect(finishLine(res({ finishType: 'okey', multiplier: 2 }), 'normal')).toBe('Okeyle bitiş · ×2');
    expect(finishLine(res({ finishType: 'ciftOkey', multiplier: 4 }), 'normal')).toBe('Çift okey · ×4');
    expect(finishLine(res({ finishType: 'normal' }), 'eldenBitme')).toBe('Elden Bitme · ×1');
    expect(finishLine(res({ finishType: 'okey', multiplier: 4, ciftEli: true }), 'ciftEli')).toBe('Çift Eli · okey · ×4');
  });
});

describe('§74 ıstaka şeridi', () => {
  it('dizilim tek şeride iner: gruplar arası tek boşluk, başta/sonda boşluk yok', () => {
    expect(flatRack([[null, 1, 2, null, null, 3], [4, null], []])).toEqual([1, 2, null, 3, null, 4]);
    expect(flatRack([[null, null], [null]])).toEqual([]);
  });
  it('6 taş tam boyda, 14 taş neredeyse tam boyda, 16 taş küçülerek sığar', () => {
    expect(stripFit(6, 2, 458, 104)).toMatchObject({ scale: 0.3, gap: 10 });
    const a = stripFit(14, 0, 458, 104);
    expect(a.scale).toBeGreaterThanOrEqual(0.29);
    expect(a.width).toBeLessThanOrEqual(458);
    const b = stripFit(16, 4, 458, 104);
    expect(b.width).toBeLessThanOrEqual(458);
    expect(b.scale).toBeLessThan(0.3);
  });
  it('perler sığmayınca alt satıra geçer', () => {
    const g = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
    expect(flowGroups(g, 1000, 30, 12).lines).toBe(1);
    expect(flowGroups(g, 200, 30, 12).lines).toBe(2);
  });
});

describe('okeyHeldPenalty (N42)', () => {
  it('iki okey: +100, metin "2 okey"', () => {
    expect(okeyHeldPenalty('Çınar elinde 2 okey kaldı: +100 ceza!', 2)).toEqual({ count: 2, amount: 100, label: 'Elinde 2 okey kaldı' });
  });
  it('tek okey: +50', () => {
    expect(okeyHeldPenalty('Lale elinde okey kaldı: +50 ceza!', 1)).toEqual({ count: 1, amount: 50, label: 'Elinde okey kaldı' });
  });
  it('metin tutar vermezse eldeki okey sayısından', () => {
    expect(okeyHeldPenalty('', 2).amount).toBe(100);
    expect(okeyHeldPenalty('', 0).amount).toBe(50);
  });
  it.each(['solo', 'team'] as const)('gerçek oyunda iki okeyle biten el: duyuru, el sonu ve tablo +100 (%s)', (mode) => {
    // tohum 1: botlar 15. elde (Çift Eli) bir oyuncunun elinde iki okeyle bitiriyor (tarama: tekli + eşli)
    const g = new Game({ mode, names: ['A', 'B', 'C', 'D'], seed: 1, bots: [true, true, true, true] });
    let held: { seat: number; text: string } | null = null;
    for (let n = 0; n < 20000 && !held && g.state.phase !== 'gameOver'; n++) {
      const s = g.state;
      if (s.phase === 'roundOver') {
        g.act(0, { type: 'nextRound' });
        continue;
      }
      const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
      let r = g.act(seat, decideBotAction(g, seat));
      if (!r.ok) r = g.act(seat, s.phase === 'draw' ? { type: 'drawDeck' } : s.phase === 'claim' ? { type: 'claim', want: false } : { type: 'discard', tileId: (g.legalDiscards(seat)[0] ?? s.players[seat].hand[0]).id });
      if (r.ok) held = (r.events.find((e) => e.type === 'okeyHeld' && /2 okey/.test(e.text)) as { seat: number; text: string } | undefined) ?? null;
    }
    expect(held).not.toBeNull();
    const h = okeyHeldPenalty(held!.text, g.state.players[held!.seat].hand.filter((t) => t.joker).length);
    expect(h).toEqual({ count: 2, amount: 100, label: 'Elinde 2 okey kaldı' });
    const r = g.state.history[g.state.history.length - 1];
    expect(r.extras?.[held!.seat]).toBe(100);
    expect(seatPoints(r, held!.seat, mode === 'team').calc).toContain('+100');
  });
});
