import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CAP_CUSTOM,
  CUSTOM_BAD_TEXT,
  CUSTOM_BASE,
  CUSTOM_GATE_TEXT,
  CUSTOM_OLD_SEATED_TEXT,
  Client,
  CustomContract,
  GameOverResult,
  Room,
  ServerMsg,
  isCustomGame,
  newAccountCredentials,
  readRoomSnapshot,
  roomCreateRules,
} from '../src';

/** §82 Faz 2: özel eller odada (protokol, sürüm kapısı, sayılmama, kayıt). */

class FakeClient implements Client {
  msgs: ServerMsg[] = [];
  closed = false;
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close() {
    this.closed = true;
  }
  last<T extends ServerMsg['t']>(t: T) {
    return [...this.msgs].reverse().find((m) => m.t === t) as Extract<ServerMsg, { t: T }> | undefined;
  }
  lobby() {
    return this.last('lobby')!.lobby;
  }
}

const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 };
const NEW = { caps: [CAP_CUSTOM] };
const A: CustomContract = { reqs: [{ kind: 'cift', size: 2 }, { kind: 'cift', size: 2 }, { kind: 'kut', size: 3 }] };
const B: CustomContract = { reqs: [{ kind: 'seri', size: 6 }] };
const C0 = CUSTOM_BASE;
const C1 = CUSTOM_BASE + 1;

/** Kurucusu yeni istemci olan oda; `others` diğer oyuncuların caps bildirimi. */
function room(others: ({ caps?: string[] } | undefined)[] = [], code = 'OZEL') {
  const r = new Room(code, 'solo', 'classic', T);
  const host = new FakeClient();
  r.join(host, 'Ali', NEW);
  const cs = others.map((o, i) => {
    const c = new FakeClient();
    r.join(c, ['Banu', 'Cem', 'Deniz'][i], o ?? {});
    return c;
  });
  return { r, host, cs };
}
const settings = (custom: unknown, extra: object = {}) => ({ t: 'settings', mode: 'solo', ruleOrder: 'classic', custom, ...extra }) as never;

describe('§82 Faz 2: oda kurma iletisi', () => {
  it('özel el + caps: tanımlar ve 100+ numaralar kabul edilir', () => {
    const r = roomCreateRules({ custom: [A, B], rules: [0, C1, C0, 250], caps: [CAP_CUSTOM] });
    expect(r).toEqual({ customs: [A, B], rules: [0, C0, C1] });
  });
  it('geçersiz tanım ya da caps yok: hata, oda kurulmaz', () => {
    expect(roomCreateRules({ custom: [{ reqs: [{ kind: 'kut', size: 9 }] }], caps: [CAP_CUSTOM] })).toEqual({ error: CUSTOM_BAD_TEXT });
    expect(roomCreateRules({ custom: [A] })).toEqual({ error: CUSTOM_GATE_TEXT });
  });
  it('eski istemci (custom ve caps yok): bugünkü gibi; 100+ numaralar atılır', () => {
    expect(roomCreateRules({ rules: [3, 1, C0] })).toEqual({ customs: [], rules: [1, 3] });
    expect(roomCreateRules({})).toEqual({ customs: [], rules: null });
  });
});

describe('§82 Faz 2: oda ayarı ve sürüm kapısı', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('kurucu özel el ekler: lobi tanımları yankılar, seçili eller ve serbest sıra 100+ taşır', () => {
    const { r, host, cs } = room([NEW]);
    r.handle(host, settings([A, B], { rules: [C1, 2, C0] }));
    expect(host.lobby().custom).toEqual([A, B]);
    expect(cs[0].lobby().picked).toEqual([2, C0, C1]);
    r.handle(host, settings(undefined, { rules: null, order: [C0, 0, C0, C1] }));
    expect(host.lobby().order).toEqual([C0, 0, C0, C1]);
    expect(host.lobby().custom).toEqual([A, B]); // custom gelmedi: tanımlar değişmez
    expect(r.summary()?.custom).toBe(true);
    expect(r.summary()?.rules).toEqual([0]); // oda listesine 100+ konmaz (eski istemci de okur)
  });

  it('tanım sayısı azalınca eski numaralar süzülür; [] hepsini kaldırır', () => {
    const { r, host } = room();
    r.handle(host, settings([A, B], { rules: [1, C0, C1] }));
    r.handle(host, settings([A]));
    expect(host.lobby().picked).toEqual([1, C0]);
    r.handle(host, settings([], { order: [C0, 4] }));
    expect(host.lobby().custom).toBeUndefined();
    expect(host.lobby().order).toEqual([4]);
    expect(r.summary()?.custom).toBeUndefined();
  });

  it('geçersiz tanım: ayarın tamamı reddedilir, hata bildirilir', () => {
    const { r, host } = room();
    r.handle(host, settings([A]));
    r.handle(host, settings([A, { reqs: [] }], { mode: 'team' }));
    expect(host.last('error')?.message).toBe(CUSTOM_BAD_TEXT);
    expect(host.lobby().custom).toEqual([A]);
    expect(host.lobby().mode).toBe('solo');
  });

  it('eski istemcili oyuncu oturuyorken özel el eklenemez; hazır eller bugünkü gibi çalışır', () => {
    const { r, host, cs } = room([undefined]);
    r.handle(host, settings([A], { rules: [C0] }));
    expect(host.last('error')?.message).toBe(CUSTOM_OLD_SEATED_TEXT);
    expect(host.lobby().custom).toBeUndefined();
    r.handle(host, settings(undefined, { rules: [5, 1] }));
    expect(cs[0].lobby().picked).toEqual([1, 5]);
    expect(cs[0].lobby().custom).toBeUndefined();
  });

  it('özel elli odaya eski istemci katılamaz, dönemez, izleyemez; yeni istemci girer', () => {
    const { r, host } = room();
    r.handle(host, settings([A], { rules: [C0] }));
    expect(r.join(new FakeClient(), 'Eski')).toBe(CUSTOM_GATE_TEXT);
    expect(r.join(new FakeClient(), 'Eski', { caps: ['baska'] })).toBe(CUSTOM_GATE_TEXT);
    expect(r.spectate(new FakeClient())).toBe(CUSTOM_GATE_TEXT);
    expect(r.spectate(new FakeClient(), [CAP_CUSTOM])).toBeNull();
    const yeni = new FakeClient();
    expect(r.join(yeni, 'Yeni', NEW)).toBe(1);
    const tok = yeni.last('joined')!.token;
    r.disconnect(yeni);
    expect(r.rejoin(new FakeClient(), tok)).toBe(CUSTOM_GATE_TEXT);
    expect(r.rejoin(new FakeClient(), tok, [CAP_CUSTOM])).toBe(1);
    expect(r.rejoin(new FakeClient(), 'yok', [CAP_CUSTOM])).toBeNull();
  });

  it('özel el eklenince eski istemcili gizli izleyici düşer', () => {
    const { r, host } = room();
    const eski = new FakeClient();
    const yeni = new FakeClient();
    r.spectate(eski);
    r.spectate(yeni, [CAP_CUSTOM]);
    r.handle(host, settings([A]));
    expect(eski.last('error')).toEqual({ t: 'error', message: CUSTOM_GATE_TEXT, fatal: true });
    expect(r.isSpectator(eski)).toBe(false);
    expect(r.isSpectator(yeni)).toBe(true);
    expect(yeni.last('spectateLobby')?.lobby.custom).toEqual([A]);
  });

  it('eski istemci güncelleyip dönünce (caps ile) özel el eklenebilir', () => {
    const { r, host, cs } = room([undefined]);
    const tok = cs[0].last('joined')!.token;
    r.disconnect(cs[0]);
    expect(r.rejoin(new FakeClient(), tok, [CAP_CUSTOM])).toBe(1);
    r.handle(host, settings([A]));
    expect(host.lobby().custom).toEqual([A]);
  });

  it('maç odasında ayar (özel el dahil) kabul edilmez', () => {
    const r = new Room('MACX', 'solo', 'classic', T);
    const tickets = r.prepareMatch([{ name: 'Ali' }, { name: 'Banu' }], 'short', 60_000);
    const a = new FakeClient();
    r.join(a, 'Ali', NEW, tickets[0]);
    r.handle(a, settings([A], { rules: [C0] }));
    expect(r.customs).toEqual([]);
  });
});

describe('§82 Faz 2: oyun, sayılmama, kayıt', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function started(order: number[], customs: CustomContract[]) {
    const { r, host } = room([], 'OYUN');
    r.markAccount(host, { id: newAccountCredentials().id });
    r.handle(host, settings(customs, { order }));
    const got: GameOverResult[][] = [];
    r.onGameOver = (x) => got.push(x);
    r.start();
    return { r, host, got };
  }

  it('oyun özel el tanımlarıyla kurulur; görünüm tanımı taşır', () => {
    const { r, host } = started([C0, 0], [A]);
    expect(r.game).not.toBeNull();
    expect(isCustomGame(r.game!.state)).toBe(true);
    expect(r.game!.state.contractOrder).toEqual([C0, 0]);
    expect(host.last('state')!.view.customContracts).toEqual([A]);
  });

  it('özel el içeren oyun (karışık dahil) hesaplara sayılmaz; hazır elli oyun sayılır', () => {
    const end = (r: Room) => {
      r.game!.state.phase = 'gameOver';
      (r as unknown as { payOut(): void }).payOut();
    };
    const karisik = started([0, C0], [A]);
    end(karisik.r);
    expect(karisik.got).toEqual([]);
    const hazir = started([0, 1], []);
    end(hazir.r);
    expect(hazir.got.length).toBe(1);
    // tanım var ama oynanan listede yok: özel oyun değil, sayılır
    const kullanilmayan = started([2], [A]);
    expect(isCustomGame(kullanilmayan.r.game!.state)).toBe(false);
    end(kullanilmayan.r);
    expect(kullanilmayan.got.length).toBe(1);
    for (const x of [karisik, hazir, kullanilmayan]) x.r.dispose();
  });

  it('kayıt gidiş-dönüş: tanımlar, sıra ve koltuk yeteneği korunur', () => {
    const { r, host } = room([NEW], 'KYIT');
    r.handle(host, settings([A, B], { order: [C1, C0, 3] }));
    const snap = JSON.parse(JSON.stringify(r.snapshot()));
    expect(snap.customs).toEqual([A, B]);
    const back = Room.restore(snap, T)!;
    expect(back.customs).toEqual([A, B]);
    expect(back.lobbyFor(0).order).toEqual([C1, C0, 3]);
    // geri yüklenen odada da kapı çalışır; oturanlar yeni istemci sayılır
    expect(back.join(new FakeClient(), 'Eski')).toBe(CUSTOM_GATE_TEXT);
    back.rejoin(host, host.last('joined')!.token, [CAP_CUSTOM]);
    back.handle(host, settings([A]));
    expect(host.last('error')?.message).not.toBe(CUSTOM_OLD_SEATED_TEXT);
  });

  it('eski kayıt (alan yok) aynen açılır; bozuk tanımlı kayıt açılmaz', () => {
    const { r } = room([], 'ESKI');
    const snap = JSON.parse(JSON.stringify(r.snapshot()));
    expect('customs' in snap).toBe(false);
    expect(readRoomSnapshot(snap)?.customs).toBeUndefined();
    expect(Room.restore(snap, T)?.customs).toEqual([]);
    expect(readRoomSnapshot({ ...snap, customs: [{ reqs: [{ kind: 'kut', size: 7 }] }] })).toBeNull();
    // tanımsız kayıtta 100+ sıra numarası atılır
    expect(readRoomSnapshot({ ...snap, order: [C0, 2] })?.order).toEqual([2]);
  });
});
