import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONTRACTS, type Client, type GameState, Room, type ServerMsg, type Tile, adsizSoru, viewFor } from '../src';

const T = { scale: 1, turnMs: 45_000, claimMs: 9_000, nextRoundMs: 600_000, roundHoldMs: 0, disconnectGraceMs: 15_000 };
class C implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  son() {
    return (this.msgs.filter((m) => m.t === 'state') as Extract<ServerMsg, { t: 'state' }>[]).at(-1)!;
  }
}
const kapat: Room[] = [];
beforeEach(() => void vi.useFakeTimers({ now: Date.UTC(2027, 0, 13, 9) }));
afterEach(() => {
  for (const r of kapat.splice(0)) r.dispose();
  vi.useRealTimers();
});

const CE = CONTRACTS.findIndex((c) => c.mode === 'ciftEli');
const NORMAL = CONTRACTS.findIndex((c) => c.mode === 'normal');

/** Dört bağlı oyuncu. A koltuğu taşı atar, eşi `eslik` koltuğunda (A'dan kaç koltuk sonra; 0: hiç kimsede). */
function masa(acik: boolean, eslik: number, el = CE) {
  const room = new Room('ADSZ', 'solo', 'classic', T);
  kapat.push(room);
  room.adsizSoru = acik;
  const c = [0, 1, 2, 3].map(() => new C());
  c.forEach((x, i) => room.join(x, `Oyuncu ${i}`, {}));
  room.rules = [el];
  room.start();
  const s = room.game!.state;
  const A = s.current;
  const k = (n: number) => (A + n) % 4;
  // bütün taşlar: atılacak taşın eşi istenen koltuğa, öbürlerinde yok
  const tas = s.players[A].hand.find((t) => !t.joker)!;
  const es = (t: Tile) => !t.joker && t.id !== tas.id && t.color === tas.color && t.value === tas.value;
  const yerler = [s.deck, ...s.players.map((p) => p.hand)];
  const yer = yerler.find((y) => y.some(es))!;
  const hedef = eslik ? s.players[k(eslik)].hand : s.deck;
  if (yer !== hedef) {
    const i = yer.findIndex(es);
    const j = hedef.findIndex((t) => !t.joker && t.id !== tas.id);
    [yer[i], hedef[j]] = [hedef[j], yer[i]];
  }
  const yap = (n: number, action: unknown) => room.handle(c[k(n)], { t: 'act', action } as never);
  yap(0, { type: 'discard', tileId: tas.id });
  return { room, s: () => room.game!.state, tas, k, yap, gor: (n: number) => c[k(n)].son(), c: (n: number) => c[k(n)] };
}
/** Karşılaştırma için: oyuncunun gördüğü ama sorunun varlığına bağlı olabilecek alanlar. */
const iz = (m: { view: GameState; turnLeft?: number }) => ({ phase: m.view.phase, current: m.view.current, claim: m.view.claim, pd: m.view.pendingDiscard, turnLeft: m.turnLeft });

describe('"çifti bende" sorusu', () => {
  it('sorulan görür, sıradaki adsız bekler, öbürlerinin gördüğü hiç soru yokkenkiyle aynı', () => {
    for (const eslik of [2, 3]) {
      const m = masa(true, eslik);
      expect(m.s().claim).toMatchObject({ pair: true, queue: [m.k(eslik)] });
      expect(m.gor(eslik).view.claim).toMatchObject({ pair: true, queue: [0], tile: { id: m.tas.id } });
      expect(m.gor(1).view.phase).toBe('claim');
      expect(m.gor(1).view.claim).toEqual({ tile: m.tas, from: 3, queue: [] });
      const bos = masa(true, 0);
      expect(bos.s().phase).toBe('draw');
      for (const n of [0, eslik === 2 ? 3 : 2]) {
        const a = iz(m.gor(n));
        const b = iz(bos.gor(n));
        expect({ ...a, pd: { ...a.pd, tile: 0 } }).toEqual({ ...b, pd: { ...b.pd, tile: 0 } });
        expect(a.pd!.tile.id).toBe(m.tas.id);
        expect('declined' in a.pd!).toBe(false);
      }
    }
  });

  it('soru sürerken yeniden yayında da süre ve kişi görünmez; sorulanın süresi görünür', () => {
    const m = masa(true, 2);
    vi.advanceTimersByTime(2_000);
    (m.room as unknown as { broadcast(e: unknown[]): void }).broadcast([]);
    expect(m.gor(2).turnLeft).toBe(T.claimMs - 2_000);
    for (const n of [0, 1, 3]) {
      expect(m.gor(n).turnLeft).toBeUndefined();
      expect(JSON.stringify(m.gor(n).view)).not.toContain('"pair":true');
    }
  });

  it('almayınca kimse öğrenmez: sıradaki oynar, sonraki istekte kime sorulduğu da adsız', () => {
    const m = masa(true, 2);
    const once = iz(m.gor(3));
    m.yap(2, { type: 'claim', want: false });
    expect(m.s().pendingDiscard!.declined).toBe(m.k(2));
    for (const n of [0, 1, 2, 3]) expect('declined' in m.gor(n).view.pendingDiscard!).toBe(false);
    expect(iz(m.gor(3))).toEqual(once); // öbür oyuncu için hiçbir şey değişmedi
    expect(m.gor(1).view).toMatchObject({ phase: 'draw', current: 0 });
    m.yap(1, { type: 'drawDeck' });
    expect(m.s().claim!.queue).toEqual([m.k(3)]);
    expect(m.gor(3).view.claim!.queue).toEqual([0]);
    for (const n of [0, 1, 2]) expect(m.gor(n).view.claim).toEqual({ tile: m.tas, from: m.gor(n).view.claim!.from, queue: [] });
    m.yap(3, { type: 'claim', want: false });
    expect(m.gor(1).view).toMatchObject({ phase: 'action', current: 0 });
  });

  it('alınca herkes görür; kural aynı', () => {
    const m = masa(true, 3);
    m.yap(3, { type: 'claim', want: true });
    for (const n of [0, 1, 2, 3]) {
      expect(m.gor(n).events.some((e) => e.type === 'claim' && e.pair)).toBe(true);
      expect(m.gor(n).view.pendingDiscard).toBeNull();
    }
    expect(m.s().current).toBe(m.k(1));
  });

  it('öbür oyuncunun hamlesine olağan sıradaki yanıt verilir', () => {
    const yanit = (eslik: number, n: number, action: unknown) => {
      const m = masa(true, eslik);
      m.yap(n, action);
      return (m.c(n).msgs.at(-1) as { message?: string }).message;
    };
    for (const a of [{ type: 'drawDeck' }, { type: 'takeDiscard' }]) expect(yanit(2, 3, a)).toBe(yanit(0, 3, a));
  });

  it('süreler aynı: yanıt gelmezse aynı anda sıradakine geçer', () => {
    const olc = (acik: boolean) => {
      const m = masa(acik, 2);
      let ms = 0;
      while (m.s().phase === 'claim' && ms < 60_000) (vi.advanceTimersByTime(250), (ms += 250));
      return ms;
    };
    expect(olc(true)).toBe(T.claimMs);
    expect(olc(false)).toBe(T.claimMs);
  });
});

it('ayar kapalıyken herkes bugünkü gibi görür', () => {
  const m = masa(false, 2);
  for (const n of [0, 1, 3]) expect(m.gor(n).view.claim).toMatchObject({ pair: true, queue: [(2 - n + 4) % 4] });
  m.yap(2, { type: 'claim', want: false });
  expect(m.gor(0).view.pendingDiscard!.declined).toBe(2);
});

it('çift istemeyen elde görünüm değişmez', () => {
  const m = masa(true, 2, NORMAL);
  expect(m.s().phase).toBe('draw');
  m.yap(1, { type: 'drawDeck' });
  expect(m.gor(0).view.claim!.queue).toEqual([2, 3]);
});

it('soru yokken görünüm aynı nesne', () => {
  const m = masa(true, 0);
  const v = { ...viewFor(m.s(), 0), pendingDiscard: null };
  expect(adsizSoru(v)).toBe(v);
});
