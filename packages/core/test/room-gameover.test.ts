import { describe, expect, it } from 'vitest';
import { Client, Room, RoomSnapshot, ServerMsg, newAccountCredentials } from '../src';

/** §61 Faz B: oda oyun sonunu bir kez, yalnız doğrulanmış insan koltuklarının hesaplarıyla bildirir. */

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
}

const T = { scale: 0.001, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };

function setup() {
  const room = new Room('SAYI', 'solo', 'classic', T);
  const a = new FakeClient();
  const b = new FakeClient();
  const c = new FakeClient();
  room.join(a, 'Ali');
  room.join(b, 'Banu');
  room.join(c, 'Cem');
  const ida = newAccountCredentials().id;
  const idb = newAccountCredentials().id;
  room.markAccount(a, { id: ida, name: 'Ali' });
  room.markAccount(b, { id: idb });
  // Cem'in hesabı doğrulanmadı (eski istemci ya da hesapsız): sayılmaz
  const calls: string[][] = [];
  room.onGameOver = (rs) => calls.push(rs.map((r) => r.id));
  return { room, a, b, c, ida, idb, calls };
}

/** Oyunu bitmiş say (uzun oyunu oynatmadan): sonu hamle yolundaki gibi tetiklenir. */
function endGame(room: Room) {
  room.game!.state.phase = 'gameOver';
  (room as unknown as { payOut(): void }).payOut();
}

describe('oda oyun sonu sayacı (§61 Faz B)', () => {
  it('oyun bitince doğrulanmış insan hesapları bir kez bildirilir; yeni oyunda yeniden', () => {
    const { room, ida, idb, calls } = setup();
    room.start();
    expect(calls).toEqual([]);
    endGame(room);
    endGame(room);
    expect(calls).toEqual([[ida, idb]]);
    room.start();
    endGame(room);
    expect(calls.length).toBe(2);
    room.dispose();
  });

  it('hesap kimliği kayda geçer, geri yüklenir; istemciye giden hiçbir mesajda yok', () => {
    const { room, a, b, c, ida, idb, calls } = setup();
    room.start();
    const snap = JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot;
    expect(snap.seats.map((s) => s?.acct)).toEqual([ida, idb, undefined, undefined]);
    const back = Room.restore(snap, T)!;
    const again: string[][] = [];
    back.onGameOver = (rs) => again.push(rs.map((r) => r.id));
    endGame(back);
    expect(again).toEqual([[ida, idb]]);
    // sayıldıktan sonraki kayıt da "sayıldı" der (yeniden başlatmada ikinci kez sayılmaz)
    const after = Room.restore(JSON.parse(JSON.stringify(back.snapshot())), T)!;
    after.onGameOver = (rs) => again.push(rs.map((r) => r.id));
    endGame(after);
    expect(again.length).toBe(1);
    const out = JSON.stringify([a.msgs, b.msgs, c.msgs, room.summary()]);
    expect(out).not.toContain(ida);
    expect(out).not.toContain(idb);
    expect(calls).toEqual([]);
    for (const r of [room, back, after]) r.dispose();
  });

  it('geçersiz kimlik yok sayılır', () => {
    const { room, c, calls } = setup();
    room.markAccount(c, { id: 'not-an-account' });
    room.start();
    endGame(room);
    expect(calls[0].length).toBe(2);
    room.dispose();
  });
});
