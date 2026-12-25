import { afterEach, describe, expect, it } from 'vitest';
import { BOT_RACKS, Client, MatchPlayer, Matchmaker, MMClient, MMServerMsg, RACK_IDS, Room, ServerMsg, botRack, cleanCard, cleanRackId, isEarnedRack, viewFor } from '../src';

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
}
class FakeMM implements MMClient {
  msgs: MMServerMsg[] = [];
  send(m: MMServerMsg) {
    this.msgs.push(m);
  }
}
const T = { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 1000, roundHoldMs: 10, disconnectGraceMs: 1000 };

describe('K11 kimlik kozmetikleri (ıstaka, çerçeve)', () => {
  it('kart yalnız katalogdaki ıstaka/çerçeveyi taşır; bilinmeyen düşer, eski kart aynen', () => {
    expect(cleanCard({ level: 5, badges: 2, games: 9, wins: 3, rack: 'rack-sedef', frame: 'frame-nar' })).toEqual({ level: 5, badges: 2, games: 9, wins: 3, rack: 'rack-sedef', frame: 'frame-nar' });
    expect(cleanCard({ level: 5, badges: 2, games: 9, wins: 3, rack: 'rack-elmas', frame: '<b>' })).toEqual({ level: 5, badges: 2, games: 9, wins: 3 });
    // §72 A yeni kimlikler katalogda: kart taşır (yeni sunucu); eski sunucu bunları düşürür (Ceviz/Sade)
    expect(cleanCard({ level: 1, badges: 0, games: 0, wins: 0, rack: 'rack-usta-saray', frame: 'frame-usta-lale' })).toMatchObject({ rack: 'rack-usta-saray', frame: 'frame-usta-lale' });
    expect(cleanCard({ level: 1, badges: 0, games: 0, wins: 0, rack: 'rack-gul', frame: 'frame-gece' })).toMatchObject({ rack: 'rack-gul', frame: 'frame-gece' });
    // eski istemcinin kartı: alanlar hiç yazılmaz
    expect(Object.keys(cleanCard({ level: 1, badges: 0, games: 0, wins: 0 })!)).toEqual(['level', 'badges', 'games', 'wins']);
  });

  it('taş yüzü, taş arkası, çuha: yalnız katalogdaki kimlik geçer, biri bozuksa öbürleri kalır', () => {
    const base = { level: 5, badges: 2, games: 9, wins: 3 };
    expect(cleanCard({ ...base, tile: 'tile-gece', back: 'back-nar', felt: 'felt-mor' })).toEqual({ ...base, tile: 'tile-gece', back: 'back-nar', felt: 'felt-mor' });
    expect(cleanCard({ ...base, tile: 'back-nar', back: 7, felt: 'felt-mor' })).toEqual({ ...base, felt: 'felt-mor' });
    expect(cleanCard({ ...base, tile: 'toString', back: '<b>', felt: null })).toEqual(base);
  });

  it('bot ıstakası katalogdan; rozetle açılanlar (Altın Varak, usta ıstakaları) botlarda yok', () => {
    // yeni satılık ıstakalar botlarda yok; eskilerin listesi ve sırası aynı
    expect(BOT_RACKS).toEqual(['rack-ceviz', 'rack-mese', 'rack-kiraz', 'rack-kahvehane', 'rack-abanoz', 'rack-cini', 'rack-sedef', 'rack-bakir', 'rack-gul']);
    for (const id of ['rack-kis', 'rack-cemre', 'rack-cemre-ustun', 'rack-cemre-kardelen']) expect([cleanRackId(id), (BOT_RACKS as readonly string[]).includes(id)]).toEqual([id, false]);
    expect(BOT_RACKS).not.toContain('rack-altin');
    expect(BOT_RACKS).not.toContain('rack-usta-lale');
    expect(BOT_RACKS).not.toContain('rack-usta-saray');
    expect(BOT_RACKS).toContain('rack-gul'); // KP ile satılan yeni ıstaka botlarda olabilir
    expect(botRack(0)).toBe('rack-ceviz');
    expect(botRack(0.9999)).toBe(BOT_RACKS[BOT_RACKS.length - 1]);
    expect(botRack(1)).toBe(BOT_RACKS[BOT_RACKS.length - 1]);
  });

  it('oda: oyuncunun ıstakası ve çerçevesi herkese gider; bot koltukları ıstaka alır', () => {
    const room = new Room('ISTK', 'solo', 'classic', T);
    const a = new FakeClient();
    expect(room.join(a, 'Ayşe', { card: { level: 7, badges: 1, games: 4, wins: 2, rack: 'rack-abanoz', frame: 'frame-gul', tile: 'tile-gece', back: 'back-nar', felt: 'felt-mor' } })).toBe(0);
    room.handle(a, { t: 'start' });
    const g = room.game!;
    expect(g).not.toBeNull();
    // başka bir koltuğun görünümünde de (herkes görür)
    const v = viewFor(g.state, 2);
    expect(v.players.find((p) => p.name === 'Ayşe')!.card).toMatchObject({ rack: 'rack-abanoz', frame: 'frame-gul', tile: 'tile-gece', back: 'back-nar', felt: 'felt-mor' });
    for (const p of v.players.filter((x) => x.name !== 'Ayşe')) {
      expect(p.isBot).toBe(true);
      expect(BOT_RACKS).toContain(p.card!.rack);
      expect(p.card!.frame).toBeUndefined();
    }
    room.dispose();
  });
});

describe('maç bulma kartı odaya taşır (K11 için gerekli düzeltme)', () => {
  let mm: Matchmaker | null = null;
  afterEach(() => mm?.dispose());
  it('kuyruktaki kart (ıstaka dahil) oda kurulurken gider', async () => {
    const created: MatchPlayer[][] = [];
    mm = new Matchmaker(
      async (players) => {
        created.push(players);
        return { code: 'ABCD', tickets: players.map((_, i) => `t${i}`) };
      },
      { acceptMs: 10_000, botFillMs: 30_000, minHumans: 2, tickMs: 60_000 },
      () => 1000,
    );
    const cs = Array.from({ length: 4 }, (_, i) => {
      const c = new FakeMM();
      mm!.handle(c, { t: 'queue', name: `P${i}`, card: { level: i + 1, badges: 0, games: 0, wins: 0, rack: 'rack-kiraz' } });
      return c;
    });
    cs.forEach((c) => mm!.handle(c, { t: 'accept' }));
    await new Promise((r) => setTimeout(r, 0));
    expect(created).toHaveLength(1);
    expect(created[0].map((p) => p.card?.level)).toEqual([1, 2, 3, 4]);
    expect(created[0].every((p) => p.card?.rack === 'rack-kiraz')).toBe(true);
  });
});

it('on dört yeni ıstaka oyuncu kartında kalır; satılan ıstakadır, rozetle açılan sayılmaz', () => {
  for (const rack of ['zeytin', 'mermer', 'celik', 'telkari', 'kehribar', 'zumrut', 'yakut', 'samanyolu', 'hasir', 'kundekari', 'kilim', 'ebru', 'turkuaz', 'tombak'].map((n) => `rack-${n}`)) {
    expect(cleanCard({ level: 3, badges: 0, games: 0, wins: 0, rack })?.rack).toBe(rack);
    expect(isEarnedRack(rack)).toBe(false);
    expect(BOT_RACKS).not.toContain(rack);
  }
  expect(new Set(RACK_IDS).size).toBe(RACK_IDS.length);
});
