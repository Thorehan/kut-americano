import { describe, expect, it } from 'vitest';
import { Client, ClientMsg, Room, RoomSnapshot, ServerMsg } from '../src';

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
}
const T = { scale: 0.001, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 1000, roundHoldMs: 10, disconnectGraceMs: 1000 };
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('§64 R1: hesap anahtarı odaya girmez', () => {
  it('oda yalnız doğrulama sonucunu (test/yapımcı/kayıtlı ad) alır; anahtar hiçbir yayına, izleyiciye ya da kayda gitmez', async () => {
    const SECRET = 'AnahtarGizliKisim0123456789abcdef';
    const TOKEN = `hesapkimligi01.${SECRET}`;
    const room = new Room('ANHT', 'solo', 'classic', T);
    const snaps: (RoomSnapshot | null)[] = [];
    room.onPersist = (_r, s) => snaps.push(s);
    const a = new FakeClient();
    const b = new FakeClient();
    const spec = new FakeClient();
    expect(room.join(a, 'Ayşe', { card: { level: 3, badges: 0, games: 2, wins: 1 } })).toBe(0);
    expect(room.join(b, 'Kerem', {})).toBe(1);
    expect(room.spectate(spec)).toBeNull();
    // sunucu `tester` mesajını odaya iletmez; iletse bile oda bunu tanımaz, hiçbir yere yazmaz
    room.handle(a, { t: 'tester', token: TOKEN } as ClientMsg);
    // sunucunun yaptığı: anahtarı hesap nesnesinde doğrula, odaya yalnız sonucu ver
    room.markAccount(a, { tester: true, owner: true, name: 'Yapımcı Deneme' });
    await tick();
    room.handle(a, { t: 'start' });
    await tick();
    const lobbyOrState = [...a.msgs, ...b.msgs, ...spec.msgs];
    expect(lobbyOrState.some((m) => m.t === 'lobby' && m.lobby.seats[0]?.owner === true)).toBe(true);
    expect(room.game!.state.players[0]).toMatchObject({ name: 'Yapımcı Deneme', owner: true });
    expect(snaps.length).toBeGreaterThan(0);
    const all = JSON.stringify({ a: a.msgs, b: b.msgs, spec: spec.msgs, snaps, snapNow: room.snapshot(), summary: room.summary() });
    expect(all).not.toContain(SECRET);
    expect(all).not.toContain('hesapkimligi01');
    room.dispose();
  });
});
