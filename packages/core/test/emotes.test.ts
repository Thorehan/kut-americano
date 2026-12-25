import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOT_EMOTE_MAX, Client, EMOTES, EMOTE_LIMIT, EMOTE_WINDOW_MS, EmoteLimiter, Room, ServerMsg, emoteText, isEmoteId, passIfadeleri } from '../src';

/** §54 K9: masada hazır ifadeler (sabit liste, hız sınırı, görünüm sırası, seyrek bot tepkisi). */

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {}
  emotes() {
    return this.msgs.filter((m): m is Extract<ServerMsg, { t: 'emote' }> => m.t === 'emote');
  }
}

const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };

function roomWith(n: number) {
  const room = new Room('IFAD', 'solo', 'classic', T);
  const cs = Array.from({ length: n }, () => new FakeClient());
  cs.forEach((c, i) => room.join(c, ['Ali', 'Banu', 'Cem', 'Deniz'][i]));
  return { room, cs };
}

describe('hazır ifade listesi', () => {
  it('7 emoji + 16 söz (+ Küt Pass: iki ayın sekiz tepkisi, yirmi sözü), kimlikler benzersiz', () => {
    expect(EMOTES.filter((e) => e.kind === 'emoji' && !e.pass)).toHaveLength(7);
    expect(EMOTES.filter((e) => e.kind === 'say' && !e.pass)).toHaveLength(16);
    // sözlerde klavye emojisi yok
    expect(EMOTES.filter((e) => e.kind === 'say' && /\p{Extended_Pictographic}/u.test(e.text))).toEqual([]);
    expect(EMOTES.filter((e) => e.pass).map((e) => e.id)).toEqual([
      ...['kardan', 'kartanesi', 'usuyen', 'salep', 'filiz', 'cemre', 'cicekveren', 'hapsiran'],
      ...['soba', 'elim', 'kestane', 'kartatili', 'saraybizim', 'saraya', 'buzhamle', 'cig', 'kartopu', 'kisuykusu'],
      ...['cemredustu', 'buzlar', 'elimisindi', 'baharkapida', 'cicekgibi', 'yeserdi', 'nezle', 'tomurcuk', 'leylekgetirdi', 'cicekactim'],
    ]);
    expect(new Set(EMOTES.map((e) => e.id)).size).toBe(51);
    expect(isEmoteId('think')).toBe(true);
    expect(emoteText('think')).toBe('🤔');
    expect(emoteText('congrats')).toBe('Tebrikler!');
    expect(isEmoteId('hi')).toBe(true);
    expect(isEmoteId('küfür')).toBe(false);
    expect(isEmoteId(7)).toBe(false);
  });

  it('sınırlayıcı: pencerede en çok 3, pencere kayınca yeniden izin', () => {
    const l = new EmoteLimiter();
    for (let i = 0; i < EMOTE_LIMIT; i++) expect(l.allow(0, 1000 + i)).toBe(true);
    expect(l.allow(0, 1500)).toBe(false);
    expect(l.allow(1, 1500)).toBe(true); // koltuk başına
    expect(l.waitMs(0, 1500)).toBe(1000 + EMOTE_WINDOW_MS - 1500);
    expect(l.allow(0, 1000 + EMOTE_WINDOW_MS)).toBe(true);
  });
});

describe('odada ifade (§54 K9)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('herkese alıcının görünüm sırasıyla gider; gönderen kendini 0 görür', () => {
    const { room, cs } = roomWith(3);
    room.handle(cs[1], { t: 'emote', id: 'hi' });
    expect(cs[1].emotes()).toEqual([{ t: 'emote', seat: 0, id: 'hi' }]);
    expect(cs[0].emotes()).toEqual([{ t: 'emote', seat: 1, id: 'hi' }]);
    expect(cs[2].emotes()).toEqual([{ t: 'emote', seat: 3, id: 'hi' }]);
  });

  it('listede olmayan kimlik ve serbest yazı yayılmaz', () => {
    const { room, cs } = roomWith(2);
    room.handle(cs[0], { t: 'emote', id: 'merhaba dünya' });
    room.handle(cs[0], { t: 'emote', id: undefined as unknown as string });
    expect(cs[1].emotes()).toHaveLength(0);
  });

  it('yeni söz yayılır; bilinmeyen (daha yeni) kimlik hata vermez, metni boştur', () => {
    const { room, cs } = roomWith(2);
    room.handle(cs[0], { t: 'emote', id: 'itsok' });
    expect(cs[1].emotes()).toEqual([{ t: 'emote', seat: expect.any(Number), id: 'itsok' }]);
    room.handle(cs[0], { t: 'emote', id: 'ileride-eklenen' });
    expect(cs[1].emotes()).toHaveLength(1);
    expect(cs[0].msgs.some((m) => m.t === 'error')).toBe(false);
    expect(emoteText('ileride-eklenen')).toBe(''); // istemci boş metni göstermez
  });

  it('koltuk başına 10 sn\'de 3; fazlası sessizce düşer', () => {
    const { room, cs } = roomWith(2);
    for (let i = 0; i < 5; i++) room.handle(cs[0], { t: 'emote', id: 'smile' });
    expect(cs[1].emotes()).toHaveLength(3);
    expect(cs[0].msgs.some((m) => m.t === 'error')).toBe(false);
    vi.advanceTimersByTime(EMOTE_WINDOW_MS);
    room.handle(cs[0], { t: 'emote', id: 'smile' });
    expect(cs[1].emotes()).toHaveLength(4);
  });

  it('oyun başında botlardan biri selam verir; bot başına oyunda en çok 2', () => {
    const { room, cs } = roomWith(1);
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((a) => (new Uint8Array(a!.buffer).fill(0), a));
    room.handle(cs[0], { t: 'start' });
    expect(cs[0].emotes()).toHaveLength(0);
    vi.advanceTimersByTime(3200);
    const e = cs[0].emotes();
    expect(e).toHaveLength(1);
    expect(e[0].id).toBe('hi');
    expect(e[0].seat).not.toBe(0);
    room.dispose();
    expect(BOT_EMOTE_MAX).toBe(2);
  });

  it('biri eli bitirince bitirmeyen bir bot tebrik eder; sınır dolunca susar', () => {
    const { room, cs } = roomWith(1);
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((a) => (new Uint8Array(a!.buffer).fill(0), a));
    room.handle(cs[0], { t: 'start' });
    vi.advanceTimersByTime(3200); // selam: bot 1'in 1. ifadesi
    const end = (seat: number) => (room as unknown as { broadcast(e: unknown[]): void }).broadcast([{ type: 'roundEnd', seat, text: '' }]);
    end(0);
    vi.advanceTimersByTime(2100);
    expect(cs[0].emotes().map((e) => e.id)).toEqual(['hi', 'congrats']);
    expect(cs[0].emotes()[1].seat).toBe(1);
    // bot 1 sınırda (2); bot 1 bitirince de bot 2 tebrik eder
    end(1);
    vi.advanceTimersByTime(2100);
    expect(cs[0].emotes().map((e) => [e.seat, e.id])).toEqual([[1, 'hi'], [1, 'congrats'], [2, 'congrats']]);
    room.dispose();
  });

  it('Pass ifadesi yalnız kazanmış hesapta; öbürleri herkeste, hesap olmadan da', () => {
    const { room, cs } = roomWith(3);
    const id = 'k'.repeat(20);
    for (const e of EMOTES) {
      room.handle(cs[0], { t: 'emote', id: e.id });
      vi.advanceTimersByTime(EMOTE_WINDOW_MS);
    }
    expect(cs[1].emotes().map((e) => e.id)).toEqual(EMOTES.filter((e) => !e.pass).map((e) => e.id));

    // geçmeyen ifade hız sınırından düşmez
    for (let i = 0; i < 5; i++) room.handle(cs[2], { t: 'emote', id: 'kardan' });
    room.handle(cs[2], { t: 'emote', id: 'hi' });
    expect(cs[2].emotes().at(-1)).toMatchObject({ seat: 0, id: 'hi' });

    const once = cs[1].emotes().length;
    room.markAccount(cs[0], { id, ifade: ['kardan', 'soba'] });
    room.handle(cs[0], { t: 'emote', id: 'soba' });
    room.handle(cs[0], { t: 'emote', id: 'kardan' });
    room.handle(cs[0], { t: 'emote', id: 'kartanesi' });
    expect(cs[1].emotes().slice(once).map((e) => e.id)).toEqual(['soba', 'kardan']);

    // oda kayıttan dönünce hak durur; hesap artık kazanmamışsa kalkar
    const geri = Room.restore(JSON.parse(JSON.stringify(room.snapshot())), T)!;
    const yeni = new FakeClient();
    geri.rejoin(yeni, (room as unknown as { seats: { token: string }[] }).seats[0].token);
    geri.handle(yeni, { t: 'emote', id: 'kardan' });
    expect(yeni.emotes().map((e) => e.id)).toEqual(['kardan']);
    geri.markAccount(yeni, { id });
    geri.handle(yeni, { t: 'emote', id: 'kardan' });
    expect(yeni.emotes()).toHaveLength(1);
    geri.dispose();
    room.dispose();
  });

  it('hesabın Pass ifadeleri: kazanılanlar; test oyuncusunda hepsi', () => {
    expect(passIfadeleri(undefined)).toEqual([]);
    expect(passIfadeleri(['tile-kis', 'emote-kartanesi', 'emote-hi'])).toEqual(['kartanesi']);
    expect(passIfadeleri(['emote-soba'])).toEqual(['soba']);
    expect(passIfadeleri([], true)).toEqual(EMOTES.filter((e) => e.pass).map((e) => e.id));
  });

  it('yalnız botlu oda (insan yok) ve bot koltuğu olmayan oda selam vermez', () => {
    const { room, cs } = roomWith(4);
    room.handle(cs[0], { t: 'start' });
    vi.advanceTimersByTime(5000);
    expect(cs[0].emotes()).toHaveLength(0);
    room.dispose();
  });
});
