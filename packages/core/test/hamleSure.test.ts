import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Client, type HamleSure, Room, type ServerMsg, hamleSureOku } from '../src';

/** Değerler uydurma. */
const AYAR: HamleSure = { kez: 3, sn: 20 };
const T = { scale: 1, turnMs: 45_000, claimMs: 9_000, nextRoundMs: 600_000, roundHoldMs: 0, disconnectGraceMs: 15_000, restoreGraceMs: 20_000 };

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

type Ic = { seats: ({ dolan?: number } | null)[] };

function masa(ayar: HamleSure | null) {
  const room = new Room('SURE', 'solo', 'classic', T);
  kapat.push(room);
  room.hamleSure = ayar;
  const bilet = room.prepareMatch(['A', 'B', 'C', 'D'].map((name) => ({ name })) as never, 'short', 20_000);
  const c = bilet.map(() => new C());
  c.forEach((x, i) => room.join(x, 'Oyuncu', {}, bilet[i]));
  expect(room.game).toBeTruthy();
  const s = () => room.game!.state;
  /** 0. koltuk oynama sırasına gelene dek öbürleri hemen oynar; 0'ın çekme süresi kendiliğinden dolar. */
  const sirayaGel = (cekme = true) => {
    for (let i = 0; i < 400; i++) {
      if (s().phase === 'roundOver') room.handle(c[1], { t: 'act', action: { type: 'nextRound' } } as never);
      const seat = s().phase === 'claim' ? s().claim!.queue[0] : s().current;
      if (s().phase === 'claim') room.handle(c[seat], { t: 'act', action: { type: 'claim', want: false } } as never);
      else if (seat === 0) {
        if (s().phase === 'action') return;
        if (!cekme) return;
        vi.advanceTimersByTime(T.claimMs);
      } else room.handle(c[seat], { t: 'act', action: s().phase === 'draw' ? { type: 'drawDeck' } : at(seat) } as never);
    }
    throw new Error('sıra gelmedi');
  };
  const at = (seat: number) => ({ type: 'discard', tileId: (room.game!.legalDiscards(seat).find((t) => !t.joker) ?? s().players[seat].hand[0]).id });
  const yap = (action: unknown) => room.handle(c[0], { t: 'act', action } as never);
  /** Bulunulan oynama süresinin gerçek uzunluğu (sunucunun oynadığı ana kadar). */
  const olc = () => {
    const ilk = s();
    const [el, tas] = [ilk.roundIndex, ilk.players[0].hand.length];
    let ms = 0;
    while (s().current === 0 && s().phase === 'action' && s().roundIndex === el && s().players[0].hand.length === tas && ms < 100_000) {
      vi.advanceTimersByTime(500);
      ms += 500;
    }
    return ms;
  };
  return { room, c, s, sirayaGel, at, yap, olc, dolan: () => (room as unknown as Ic).seats[0]!.dolan ?? 0 };
}

describe('üst üste süresini dolduranın hamle süresi', () => {
  it('ayar yokken hep tam, sayaç tutulmaz, istemciye ek alan gitmez', () => {
    const m = masa(null);
    for (let i = 0; i < 5; i++) {
      m.sirayaGel();
      const ilk = m.s().starter === 0 && !m.s().players[0].discards.length;
      expect(m.c[0].son().turnLeft).toBeUndefined();
      expect(m.olc()).toBe(ilk ? T.turnMs : T.turnMs - T.claimMs);
    }
    expect(m.dolan()).toBe(0);
  });

  it('sayıya ulaşınca kısalır, istemciye kalan süre bildirilir', () => {
    const m = masa(AYAR);
    for (let i = 0; i < AYAR.kez; i++) {
      m.sirayaGel();
      expect(m.olc()).toBeGreaterThanOrEqual(T.turnMs - T.claimMs);
      expect(m.dolan()).toBe(i + 1);
    }
    m.sirayaGel();
    const kisa = AYAR.sn * 1000 - T.claimMs; // çekme süresi de dolmuştu
    expect(m.c[0].son().turnLeft).toBe(kisa);
    expect(m.c[2].son().turnLeft).toBe(kisa); // rakibin halkası da doğru
    expect(m.olc()).toBe(kisa);
  });

  it('taş çekmek bir hamledir: aynı turda tam süre', () => {
    const m = masa(AYAR);
    for (let i = 0; i < AYAR.kez; i++) (m.sirayaGel(), m.olc());
    m.sirayaGel(false);
    m.yap({ type: 'drawDeck' });
    while (m.s().phase === 'claim') m.room.handle(m.c[m.s().claim!.queue[0]], { t: 'act', action: { type: 'claim', want: false } } as never);
    expect(m.dolan()).toBe(0);
    expect(m.olc()).toBe(T.turnMs);
  });

  it('kısa turda taş atınca sonraki tur tam', () => {
    const m = masa(AYAR);
    for (let i = 0; i < AYAR.kez; i++) (m.sirayaGel(), m.olc());
    m.sirayaGel();
    m.yap(m.at(0));
    expect(m.dolan()).toBe(0);
    m.sirayaGel();
    expect(m.olc()).toBeGreaterThanOrEqual(T.turnMs - T.claimMs);
  });

  it('kısa tur sürerken hamle: süren turun bitişi tam süreye uzar', () => {
    const m = masa(AYAR);
    for (let i = 0; i < AYAR.kez; i++) (m.sirayaGel(), m.olc());
    m.sirayaGel();
    vi.advanceTimersByTime(5_000);
    (m.room as unknown as { sureGeri(s: number, a: unknown): void; schedule(): void }).sureGeri(0, { type: 'lay' });
    (m.room as unknown as { schedule(): void }).schedule();
    expect(m.olc()).toBe(T.turnMs - T.claimMs - 5_000);
  });

  it('istek sorusuna "almıyorum" ve el sonu hazırı hamle sayılmaz; "istiyorum" sayılır', () => {
    const m = masa(AYAR);
    const ic = m.room as unknown as Ic & { sureGeri(s: number, a: unknown): void };
    ic.seats[0]!.dolan = 2;
    ic.sureGeri(0, { type: 'claim', want: false });
    ic.sureGeri(0, { type: 'nextRound' });
    expect(m.dolan()).toBe(2);
    ic.sureGeri(0, { type: 'claim', want: true });
    expect(m.dolan()).toBe(0);
  });

  it('kopuk oyuncunun turu sayılmaz', () => {
    const m = masa(AYAR);
    m.sirayaGel();
    m.room.disconnect(m.c[0]);
    vi.advanceTimersByTime(T.disconnectGraceMs + 1000);
    expect(m.s().current === 0 && m.s().phase === 'action').toBe(false);
    expect(m.dolan()).toBe(0);
  });

  it('normal süreden uzun ayar süreyi uzatmaz', () => {
    const m = masa({ kez: 1, sn: 300 });
    m.sirayaGel();
    m.olc();
    m.sirayaGel();
    expect(m.olc()).toBe(T.turnMs - T.claimMs);
  });
});

it('ayar okuma: eksik, fazla ya da yanlış değerde kapalı', () => {
  expect(hamleSureOku('{"kez":3,"sn":20}')).toEqual(AYAR);
  for (const x of [undefined, null, '', '1', '{', '[]', '{"kez":3}', '{"sn":20}', '{"kez":0,"sn":20}', '{"kez":3,"sn":0}', '{"kez":3,"sn":2.5}', '{"kez":3,"sn":20,"x":1}']) expect(hamleSureOku(x), String(x)).toBeNull();
});
