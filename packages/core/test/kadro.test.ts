import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameOverResult, newAccountCredentials, CAP_CUSTOM, CAP_GIFT, CAP_OKEY_MAIL, CAP_PAUSE, Client, KadroTempo, Room, RoomPlayer, RoomSnapshot, ServerMsg, dizGroups, kadroDizilimi, kadroHesabi, kadroSure, kadroTempo, createTileSet } from '../src';

/** Eşleşme kadrosu: kadro koltuğu oyunculara öbür koltuklarla aynı alanlarla gider. Süreler ve adlar örnektir. */

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  send(m: ServerMsg) {
    this.msgs.push(JSON.parse(JSON.stringify(m)));
  }
  close() {}
  last<T extends ServerMsg['t']>(t: T) {
    return this.msgs.filter((m): m is Extract<ServerMsg, { t: T }> => m.t === t).at(-1);
  }
}

const T = { scale: 1, turnMs: 4000, claimMs: 1000, nextRoundMs: 25_000, roundHoldMs: 100, disconnectGraceMs: 500, restoreGraceMs: 500 };
const HIZLI = [10, 60] as const;
const ORNEK: KadroTempo = { istek: HIZLI, yan: HIZLI, cek: HIZLI, ac: HIZLI, isle: HIZLI, ara: [5, 20], at: HIZLI, bak: HIZLI, hazir: [100, 900], cikis: [2000, 6000], hiz: [1.1, 0.8], kisi: 0.1, el: 0.1, uzun: [0.1, 1.5], an: [0.1, 1], son: 0, ust: 3000 };
const kart = { level: 3, badges: 1, games: 9, wins: 2 };
const kisi = (n: number, kadro?: number): RoomPlayer => ({ name: `Örnek ${n}`, avatar: '🦊', color: 0x336699, card: kart, ...(kadro !== undefined ? { kadro } : {}) });
const CAPS = [CAP_PAUSE, CAP_GIFT, CAP_CUSTOM, CAP_OKEY_MAIL];

const rooms: Room[] = [];
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  rooms.splice(0).forEach((r) => r.dispose());
  vi.useRealTimers();
});

function mac(players: RoomPlayer[], tempo: KadroTempo | null, table = 'caylak') {
  const room = new Room('KADR', 'solo', 'classic', T);
  rooms.push(room);
  const izleyen = new FakeClient();
  const ozet: unknown[] = [];
  room.onUpdate = () => ozet.push(room.summary());
  const biletler = room.prepareMatch(players, 'short', 20_000, undefined, 100, table, tempo);
  const cs = players.flatMap((p, i) => {
    if (p.kadro !== undefined) return [];
    const c = new FakeClient();
    room.join(c, p.name, { caps: CAPS }, biletler[i]);
    return [c];
  });
  room.spectate(izleyen, CAPS);
  return { room, cs, izleyen, ozet, biletler };
}

/** Oyunu bitene kadar yürütür: insanlar süreyle oynar, el sonunda hazır verir, arada ıstakasını bildirir. */
function bitir(room: Room, cs: FakeClient[]) {
  for (let i = 0; i < 20_000 && room.game && room.game.state.phase !== 'gameOver'; i++) {
    vi.advanceTimersByTime(250);
    const s = room.game.state;
    if (s.phase === 'roundOver') {
      for (const c of cs) {
        const seat = room.seatOf(c);
        room.handle(c, { t: 'rack', cols: 15, slots: s.players[seat].hand.map((t) => t.id) });
        room.handle(c, { t: 'ready', ready: true });
      }
    }
  }
  expect(room.game?.state.phase).toBe('gameOver');
}

/** İletilerdeki bütün alan yolları ve ikili (true/false) değerleri; dizi sırası önemsiz. */
function yollar(msgs: readonly unknown[]): Set<string> {
  const out = new Set<string>();
  const gez = (x: unknown, yol: string) => {
    if (Array.isArray(x)) x.forEach((y) => gez(y, `${yol}[]`));
    else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) gez(v, `${yol}.${k}`);
    else out.add(typeof x === 'boolean' ? `${yol}=${x}` : yol);
  };
  for (const m of msgs) gez(m, (m as { t?: string }).t ?? '');
  return out;
}

const YASAK = /"isBot":true|"human":false|"connected":false|kadro|tempo|🤖|👾|"Bot/i;

describe('eşleşme kadrosu: oyunculara giden iletiler', () => {
  it('bütün oyun boyunca kadro koltuğu öbür koltuklarla aynı alanlarla gider', () => {
    const { room, cs, izleyen, ozet, biletler } = mac([kisi(1), kisi(2, 0), kisi(3, 9), kisi(4, 6)], ORNEK);
    expect(room.game).not.toBeNull(); // kadro beklenmez, oyun hemen başlar
    bitir(room, cs);
    const [c] = cs;
    for (const m of c.msgs) expect(JSON.stringify(m)).not.toMatch(YASAK);
    expect(JSON.stringify(c.msgs)).not.toContain(biletler[1]);
    for (const m of c.msgs) if (m.t === 'state') expect(m.online).toEqual([true, true, true, true]);
    expect(c.last('state')!.view.players.map((p) => p.name).sort()).toEqual(['Örnek 1', 'Örnek 2', 'Örnek 3', 'Örnek 4']);
    expect(c.last('state')!.view.players[1].card).toEqual(kart);
    // oda listesi de öyle; yapımcının izlemesi koltuğun türünü görür
    expect(ozet.length).toBeGreaterThan(0);
    expect(JSON.stringify(ozet.filter(Boolean))).not.toMatch(YASAK);
    expect(izleyen.last('spectate')!.view.players.map((p) => p.isBot)).toEqual([false, true, true, true]);
  });

  it('dört kişilik masada görülmeyen hiçbir alan ya da değer yok', () => {
    const dolu = mac([kisi(1), kisi(2), kisi(3), kisi(4)], null);
    const kadrolu = mac([kisi(1), kisi(2, 3), kisi(3, 12), kisi(4, 15)], ORNEK);
    // el sonu ıstakası ve hazırları iki masada da görülsün
    for (const m of [dolu, kadrolu]) bitir(m.room, m.cs);
    // oyun bitince öbür oyuncular masadan ayrılır
    dolu.cs.slice(1).forEach((c) => dolu.room.handle(c, { t: 'leave' }));
    vi.advanceTimersByTime(20_000);
    const bilinen = yollar(dolu.cs[0].msgs);
    // oyunun gidişine bağlı alanlar (hangi hamle yapıldı) bu denetimin dışında
    const oyun = /^state\.(events|ciftOkey|ciftEliOkey|view\.(?!players)|view\.players\[\]\.(hand|discards|opened|openedThisTurn|ciftOkey))|^emote/;
    const fazla = [...yollar(kadrolu.cs[0].msgs)].filter((y) => !bilinen.has(y) && !oyun.test(y));
    expect(fazla).toEqual([]);
  });

  it('el sonunda ıstaka dizilimi eli tam taşır; hazırlar birlikte değil, sırayla gelir', () => {
    const { room, cs } = mac([kisi(1), kisi(2, 0), kisi(3, 1), kisi(4, 8)], ORNEK);
    const c = cs[0];
    for (let i = 0; i < 20_000 && room.game!.state.phase !== 'roundOver'; i++) vi.advanceTimersByTime(20);
    const st = c.last('state')!;
    for (const v of [1, 2, 3]) {
      const ids = st.racks![v]!.slots.filter((x) => x !== null).sort();
      expect(ids).toEqual(st.view.players[v].hand.map((t) => t.id).sort());
    }
    room.handle(c, { t: 'ready', ready: true });
    // oyuncu hazır verdi: yeni el, öbür koltuklar hazır olmadan başlamaz
    expect(room.game!.state.phase).toBe('roundOver');
    expect(c.last('state')!.nextReady![0]).toBe(true);
    expect(c.last('state')!.nextGo).toBe(false);
    const n = c.msgs.length;
    vi.advanceTimersByTime(1500);
    const sayilar = c.msgs.slice(n).flatMap((m) => (m.t === 'state' && m.nextReady ? [m.nextReady.filter(Boolean).length] : []));
    expect(sayilar).toEqual(expect.arrayContaining([2, 3, 4]));
    expect(c.last('state')!.nextGo).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(room.game!.state.phase).not.toBe('roundOver');
  });

  it('sırası gelen kadro koltuğunun kalan süresi görünür; hamle süreyi aşmaz ve yeniden bağlanmakla değişmez', () => {
    const UZUN = [60_000, 60_000] as const;
    const yavas: KadroTempo = { ...ORNEK, istek: UZUN, yan: UZUN, cek: UZUN, ac: UZUN, isle: UZUN, ara: UZUN, at: UZUN, son: 0.5 };
    const { room, cs, biletler } = mac([kisi(1), kisi(2, 0), kisi(3, 1), kisi(4, 2)], yavas);
    let bakilan = 0;
    let c = cs[0];
    for (let i = 0; i < 4000 && bakilan < 5; i++) {
      vi.advanceTimersByTime(10);
      const t = room.snapshot().timer;
      if (t?.kind !== 'bot' || room.snapshot().holdUntil > Date.now()) continue;
      const tam = room.game!.state.phase === 'action' ? T.turnMs : T.claimMs;
      expect(t.at - Date.now()).toBeLessThan(tam);
      vi.advanceTimersByTime(100);
      room.disconnect(c);
      c = new FakeClient();
      room.rejoin(c, biletler[0], CAPS);
      expect(room.snapshot().timer!.at).toBe(t.at);
      expect(c.last('state')!.turnLeft).toBeGreaterThan(0);
      expect(c.last('state')!.turnLeft).toBeLessThanOrEqual(tam);
      vi.advanceTimersByTime(t.at - Date.now() + 1);
      bakilan++;
    }
    expect(bakilan).toBe(5);
  });

  it('kayıttan dönen odada kadro sürer', () => {
    const { room } = mac([kisi(1), kisi(2, 4), kisi(3, 5), kisi(4, 6)], ORNEK);
    vi.advanceTimersByTime(3000);
    const snap = JSON.parse(JSON.stringify(room.snapshot())) as RoomSnapshot;
    const geri = Room.restore(snap, T)!;
    rooms.push(geri);
    const c = new FakeClient();
    geri.rejoin(c, snap.seats[0]!.token, CAPS);
    bitir(geri, [c]);
    expect(JSON.stringify(c.msgs)).not.toMatch(YASAK);
  });
});

describe('pot, sayaç ve maç sonu', () => {
  const HESAP = Array.from({ length: 2 }, () => newAccountCredentials().id);
  function bitmis(players: RoomPlayer[], tempo: KadroTempo | null, puanlar: number[], table = 'caylak') {
    const { room, cs } = mac(players, tempo, table);
    const oyunlar: GameOverResult[] = [];
    const kutular: string[] = [];
    room.onGameOver = (r) => oyunlar.push(...r);
    room.onKutu = async (acct) => (kutular.push(acct), null);
    cs.forEach((c, i) => room.markAccount(c, { id: HESAP[i] }));
    if (!room.game) vi.advanceTimersByTime(20_001);
    const s = room.game!.state;
    s.players.forEach((p, i) => (p.score = puanlar[i]));
    s.phase = 'gameOver';
    (room as unknown as { payOut(): void; schedule(): void }).payOut();
    (room as unknown as { schedule(): void }).schedule();
    const para = cs.map((c) => c.msgs.flatMap((m) => (m.t === 'economy' && m.kind !== 'fee' ? [[m.kind, m.amount]] : []))[0]);
    return { room, cs, para, oyunlar, kutular };
  }
  const uc = [kisi(1), kisi(2, 0), kisi(3, 9), kisi(4, 6)];

  it('kadro ücretini ödemiş sayılır: pot dört kişilik, en iyi puan alır, maç sayaca ve kutuya sayılır', () => {
    const k = bitmis(uc, ORNEK, [10, 20, 30, 40]);
    expect(k.para).toEqual([['pot', 400]]);
    expect(k.oyunlar[0].masa).toMatchObject({ table: 'caylak', win: true });
    expect(k.kutular).toEqual([HESAP[0]]);
    const y = bitmis(uc, ORNEK, [20, 10, 30, 40]);
    expect(y.para).toEqual([['lost', 100]]);
    expect(y.oyunlar[0].masa).toMatchObject({ win: false });
    expect(bitmis(uc, ORNEK, [10, 10, 30, 40]).para).toEqual([['pot', 200]]); // eşitlikte bölünür
  });

  it('iki gerçek oyuncu ve kadro: pot yine dört kişilik', () => {
    expect(bitmis([kisi(1), kisi(2), kisi(3, 9), kisi(4, 6)], ORNEK, [10, 20, 30, 40]).para).toEqual([['pot', 400], ['lost', 100]]);
  });

  it('kadro yokken eski kural: pot yalnız ücreti kesilenlerin; tek oyuncunun maçı sayılmaz', () => {
    const iki = bitmis([kisi(1), kisi(2)], null, [20, 10, 1, 1]);
    expect(iki.para).toEqual([['lost', 100], ['pot', 200]]);
    const tek = bitmis([kisi(1)], null, [40, 10, 10, 10]);
    expect(tek.para).toEqual([['pot', 100]]);
    expect(tek.oyunlar[0].masa).toBeUndefined();
    expect(tek.kutular).toEqual([]);
  });

  it('üst masada kadro oturmaz: koltuk bugünkü bot koltuğudur', () => {
    const { cs, para } = bitmis(uc, ORNEK, [40, 10, 20, 30], 'usta');
    expect(cs[0].last('state')!.view.players.map((p) => p.isBot)).toEqual([false, true, true, true]);
    expect(para).toEqual([['pot', 100]]);
  });

  it('misafirin maçı kadroyla da sayılır', () => {
    const { room, cs } = mac([{ ...kisi(1), guest: HESAP[0] }, kisi(2, 0), kisi(3, 1), kisi(4, 2)], ORNEK);
    const sayilan: string[] = [];
    room.onGuestGame = (a) => sayilan.push(...a);
    bitir(room, cs);
    expect(sayilan).toEqual([HESAP[0]]);
  });

  it('şikâyet: yanıt aynı, bildirim kadro kimliğiyle gider; oyun bitip ayrıldıktan sonra da', async () => {
    const { room, cs } = mac(uc, ORNEK);
    room.markAccount(cs[0], { id: HESAP[0] });
    const hedef: unknown[] = [];
    room.onReport = async (_f, t) => (hedef.push(t), 'ok');
    const bildir = async () => {
      room.handle(cs[0], { t: 'report', to: 1, neden: 'hile' });
      await vi.advanceTimersByTimeAsync(1);
    };
    await bildir();
    bitir(room, cs);
    vi.advanceTimersByTime(20_000);
    await bildir();
    expect(hedef).toEqual(Array(2).fill({ acct: kadroHesabi('Örnek 2'), ad: 'Örnek 2' }));
    expect(cs[0].msgs.filter((m) => m.t === 'reported').map((m) => (m as { ok: boolean }).ok)).toEqual([true, true]);
  });

  it('oyun bitince kadro farklı anlarda ayrılır, ıstakası sonuç ekranında kalır', () => {
    const { room, cs } = mac(uc, ORNEK);
    bitir(room, cs);
    const c = cs[0];
    expect(c.last('state')!.online).toEqual([true, true, true, true]);
    const n = c.msgs.length;
    vi.advanceTimersByTime(20_000);
    const kalan = c.msgs.slice(n).flatMap((m) => (m.t === 'state' ? [m.online.filter(Boolean).length] : []));
    expect(kalan).toEqual([3, 2, 1]);
    expect(c.last('state')!.racks!.slice(1).every((r) => r)).toBe(true);
    expect(c.last('state')!.view.players.map((p) => p.name)).toContain('Örnek 2');
  });
});

describe('eşleşme kadrosu yokken', () => {
  it('süre ayarı yoksa kadro koltuğu bugünkü bot koltuğudur ve kayda hiçbir alan girmez', () => {
    const { room, cs } = mac([kisi(1), kisi(2), kisi(3, 2), kisi(4, 3)], null);
    vi.advanceTimersByTime(20_001);
    const st = cs[0].last('state')!;
    expect(st.view.players.map((p) => p.isBot)).toEqual([false, false, true, true]);
    expect(st.online).toEqual([true, true, false, false]);
    expect(st.view.players[2].name).toBe('Bot Ayla');
    expect(JSON.stringify(room.snapshot())).not.toMatch(/kadro|tempo/);
  });
});

describe('eşleşme kadrosu yardımcıları', () => {
  it('bozuk süre ayarı hiç kullanılmaz', () => {
    expect(kadroTempo(ORNEK)).toEqual(ORNEK);
    for (const x of [null, 'x', {}, { ...ORNEK, cek: [5, 1] }, { ...ORNEK, at: [0, 1e9] }, { ...ORNEK, uzun: [2, 1] }, { ...ORNEK, kisi: undefined }, { ...ORNEK, ust: 0 }, { ...ORNEK, hiz: [0, 1] }, { ...ORNEK, hazir: ['1', 2] }]) expect(kadroTempo(x)).toBeNull();
  });

  it('süre aralıkta kalır; zor kararda ortalama uzar', () => {
    const say = (ag: number) => Array.from({ length: 200 }, (_, i) => kadroSure([100, 200], 1, ag, () => i / 200));
    const ort = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    for (const x of [...say(0), ...say(1)]) expect(x >= 100 && x <= 200).toBe(true);
    expect(ort(say(1))).toBeGreaterThan(ort(say(0)));
  });

  it('dizilim her el boyunda taşları bir kez taşır', () => {
    const deste = createTileSet();
    for (let n = 0; n <= 40; n++) {
      const el = Array.from({ length: n }, (_, i) => deste[(i * 17 + n) % deste.length]);
      for (const by of ['seri', 'kut', 'cift'] as const) {
        const r = kadroDizilimi(el, by);
        expect(r.slots.length).toBe(r.cols * 2);
        expect(r.slots.filter((x) => x !== null).sort()).toEqual(el.map((t) => t.id).sort());
      }
    }
    expect(dizGroups([], 'seri')).toEqual([]);
  });
});
