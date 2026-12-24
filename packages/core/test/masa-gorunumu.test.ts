import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Client, Room, type RoomSnapshot, type ServerMsg } from '../src';

// Masanın görünümü oyun başında bir kez yazılır: arkadaş odasında kurucunun masası, Maç Ara'da masanın seviyesi.
class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  last<T extends ServerMsg['t']>(t: T) {
    return [...this.msgs].reverse().find((m) => m.t === t) as Extract<ServerMsg, { t: T }> | undefined;
  }
}
const T = { scale: 1, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 60_000, roundHoldMs: 10, disconnectGraceMs: 60_000, restoreGraceMs: 60_000 };
const rooms: Room[] = [];
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  rooms.splice(0).forEach((r) => r.dispose());
  vi.useRealTimers();
});

const kart = (felt?: string) => ({ card: { level: 1, badges: 0, games: 0, wins: 0, ...(felt ? { felt } : {}) } });
/** Arkadaş odası; ilk oyuncu kurucudur. */
function oda(...felts: (string | undefined)[]) {
  const room = new Room('MASAG', 'solo', 'classic', T);
  rooms.push(room);
  const cs = felts.map((f, i) => {
    const c = new FakeClient();
    room.join(c, `P${i}`, kart(f));
    return c;
  });
  return { room, cs };
}
const masa = (room: Room) => room.game!.state.masa;

describe('arkadaş odası', () => {
  it('kurucunun masası herkese gider; öbürlerininki sayılmaz', () => {
    const { room, cs } = oda('felt-gece', 'felt-gul');
    room.start();
    for (const c of cs) expect(c.last('state')!.view.masa).toEqual({ cuha: 'felt-gece' });
  });

  it('kurucu oyun ortasında çıkınca değişmez; yeni oyunda yeni kurucununki okunur', () => {
    const { room, cs } = oda('felt-gece', 'felt-gul');
    room.start();
    room.leave(cs[0]);
    expect(room.hostSeat).toBe(1);
    expect(masa(room)).toEqual({ cuha: 'felt-gece' });
    expect(cs[1].last('state')!.view.masa).toEqual({ cuha: 'felt-gece' });
    room.game!.state.phase = 'gameOver';
    room.handle(cs[1], { t: 'start' });
    expect(masa(room)).toEqual({ cuha: 'felt-gul' });
  });

  it('kurucunun kartında masa yoksa ya da tanınmıyorsa alan hiç yazılmaz', () => {
    for (const f of [undefined, 'felt-olmayan']) {
      const { room, cs } = oda(f, 'felt-gul');
      room.start();
      expect(room.game!.state).not.toHaveProperty('masa');
      expect(cs[1].last('state')!.view).not.toHaveProperty('masa');
    }
  });

  it('kurucunun koltuğu boşsa yazılmaz', () => {
    const { room } = oda('felt-gece', 'felt-gul');
    room.hostSeat = 2;
    room.start();
    expect(room.game!.state).not.toHaveProperty('masa');
  });

  it('kayıttan dönen odada kalır; yeniden bağlanan ve izleyici de görür', () => {
    const { room, cs } = oda('felt-gece', 'felt-gul');
    room.start();
    const jeton = cs[1].last('joined')!.token;
    room.leave(cs[0]);
    const back = Room.restore(JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot, T)!;
    rooms.push(back);
    expect(masa(back)).toEqual({ cuha: 'felt-gece' });
    const yeni = new FakeClient();
    expect(back.rejoin(yeni, jeton)).toBe(1);
    expect(yeni.last('state')!.view.masa).toEqual({ cuha: 'felt-gece' });
    const izleyici = new FakeClient();
    expect(back.spectate(izleyici)).toBeNull();
    expect(izleyici.last('spectate')!.view.masa).toEqual({ cuha: 'felt-gece' });
  });
});

describe('Maç Ara', () => {
  function mac(table?: string) {
    const room = new Room('MASAM', 'solo', 'classic', T);
    rooms.push(room);
    const biletler = room.prepareMatch([{ name: 'A', ...kart('felt-gece') }, { name: 'B', ...kart('felt-gul') }] as never, 'short', 20_000, undefined, 0, table);
    const cs = biletler.map((b, i) => {
      const c = new FakeClient();
      room.join(c, `P${i}`, kart('felt-gece'), b);
      return c;
    });
    return { room, cs };
  }

  it('masanın seviyesi yazılır, kimsenin masası yazılmaz', () => {
    const { cs } = mac('usta');
    for (const c of cs) expect(c.last('state')!.view.masa).toEqual({ seviye: 'usta' });
  });

  it('seviyesi bilinmeyen maçta alan yok', () => {
    expect(mac().room.game!.state).not.toHaveProperty('masa');
  });
});
