/**
 * Platformdan bağımsız oda mantığı: hem Node sunucusu (apps/server) hem de
 * Cloudflare Durable Object (apps/worker) aynı Room sınıfını kullanır.
 */
import { decideBotAction } from './bot';
import { GameLength, RuleOrder, roundsFor } from './contracts';
import type { MatchPlayer } from './match';
import { Action, Game, GameEvent, GameMode, PlayerCard, SEATS, cleanCard, cleanContractList } from './game';
import { ClientMsg, CODE_ALPHABET, CODE_LENGTH, LobbyInfo, ServerMsg } from './protocol';
import { rotateEvents, toView, viewFor } from './view';
import { RackLayout, RoomSummary, cleanRack, rackForHand } from './spectate';

/** Bir koltuğa bağlı istemci (WebSocket soyutlaması — testte sahte de olabilir). */
export interface Client {
  send(msg: ServerMsg): void;
  close(): void;
}

interface Seat {
  name: string;
  avatar?: string;
  color?: number;
  card?: PlayerCard;
  token: string;
  client: Client | null;
  /** Bağlantısı kopsa da koltuk bu oyuncunun (yeniden bağlanabilir). */
  human: boolean;
}

export interface RoomTiming {
  /** Bot/oto hamle gecikmeleri bu katsayıyla çarpılır (test için küçültülür). */
  scale: number;
  /** İnsan oyuncunun sırası için süre (ms) — dolarsa bot onun yerine oynar. */
  turnMs: number;
  /** Yan taş isteği sorusu süresi (ms). */
  claimMs: number;
  /** El sonu ekranından sonra otomatik sonraki ele geçiş (ms). */
  nextRoundMs: number;
  /** El başı duyurusu için botların bekleme süresi (ms). */
  roundHoldMs: number;
  /** Bağlantısı kopan oyuncunun sırası: bot devralmadan önce geri dönmesi için beklenen süre (ms). */
  disconnectGraceMs: number;
}

export const DEFAULT_TIMING: RoomTiming = {
  scale: 1,
  turnMs: 45_000,
  claimMs: 9_000,
  nextRoundMs: 25_000,
  roundHoldMs: 3_500,
  disconnectGraceMs: 15_000,
};

const BOT_NAMES = ['Bot Ayla', 'Bot Cem', 'Bot Derya', 'Bot Emre'];
/** Herkes hazır olunca oyun başlamadan önceki geri sayım. */
export const READY_COUNTDOWN_MS = 3000;

function randomBytes(n: number): Uint8Array {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

export function newToken(): string {
  return Array.from(randomBytes(16), (x) => x.toString(16).padStart(2, '0')).join('');
}

export class Room {
  readonly seats: (Seat | null)[] = [null, null, null, null];
  hostSeat = 0;
  game: Game | null = null;
  lastActive = Date.now();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private holdUntil = 0;
  /** Oyun uzunluğu (maç odaları kısa oynar). */
  length: GameLength = 'full';
  /** Maç bulmayla kurulan oda: koltuklar biletle, herkes gelince (ya da süre dolunca) başlar. */
  isMatch = false;
  /** Kurucunun seçtiği eller (null = tümü). */
  rules: number[] | null = null;
  /** Maç türünün sabit el sırası (ör. 4 kez Çift Eli). */
  private fixedOrder: number[] | null = null;
  /** Masa ekonomisi: giriş ücreti, ücreti kesilen koltuklar, pot ödendi mi. */
  private fee = 0;
  private table = '';
  private charged: number[] = [];
  private paidOut = false;
  /** "Hazırım" diyen koltuklar; bağlı herkes hazır olunca 3 sn geri sayım, sonra oyun başlar. */
  private ready = new Set<number>();
  private countdown: ReturnType<typeof setTimeout> | null = null;
  private startAt = 0;
  private matchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    readonly code: string,
    public mode: GameMode,
    public ruleOrder: RuleOrder,
    private timing: RoomTiming = DEFAULT_TIMING,
    private onEmpty: (room: Room) => void = () => {},
  ) {}

  // ---------------------------------------------------------------- koltuklar

  get humans(): number {
    return this.seats.filter((s) => s?.human).length;
  }

  get connected(): number {
    return this.seats.filter((s) => s?.client).length;
  }

  // ---------------------------------------------------------------- test oyuncusu: gizli izleme

  /** Gizli izleyiciler (test oyuncuları): oyunculara görünmez, herkesin elini görür. */
  private spectators = new Set<Client>();
  /** Oyuncuların ıstaka dizilimleri (gerçek koltuk sırası). */
  private racks: (RackLayout | null)[] = [null, null, null, null];
  /** Lobi değişti / oyun başladı / el değişti / bitti: oda listesi (test oyuncuları) için (§28 A5). */
  onUpdate: (room: Room) => void = () => {};

  /** El sürüyor mu (oyun var ve bitmedi). */
  private get playing(): boolean {
    return !!this.game && this.game.state.phase !== 'gameOver';
  }

  /**
   * Kimliği sunucuda doğrulanmış test oyuncusu izlemeye başlar. Oyun başlamamışsa bekleme ekranını
   * görür; oyun başlayınca izleme kendiliğinden masaya geçer (§28 A3).
   */
  spectate(client: Client): string | null {
    this.spectators.add(client);
    if (this.playing) this.sendSpectator(client, []);
    else this.sendSpectatorLobby(client);
    return null;
  }

  private sendSpectatorLobby(c: Client) {
    c.send({ t: 'spectateLobby', code: this.code, lobby: this.lobbyFor(-1) });
  }

  isSpectator(client: Client): boolean {
    return this.spectators.has(client);
  }

  private racksNow(): (RackLayout | null)[] {
    const g = this.game;
    return this.racks.map((r, i) => (g ? rackForHand(r, g.state.players[i].hand) : null));
  }

  private sendSpectator(c: Client, events: GameEvent[]) {
    if (!this.game) return;
    c.send({ t: 'spectate', code: this.code, view: viewFor(this.game.state, 0, true), events, online: this.online(), racks: this.racksNow() });
  }

  /**
   * Oda listesi özeti: el sürüyorsa 'playing', yoksa koltukta insan varken 'waiting' (bekleyen arkadaş
   * odası da listede görünür, §28 A1). Odada kimse yoksa null.
   */
  summary(now = Date.now()): RoomSummary | null {
    const g = this.game;
    const base = { code: this.code, mode: this.mode, match: this.isMatch, table: this.table || undefined, rules: this.rules, ruleOrder: this.ruleOrder, updatedAt: now };
    if (g && this.playing) {
      const online = this.online();
      return {
        ...base,
        status: 'playing',
        players: g.state.players.map((p, i) => ({ name: p.name, human: !!this.seats[i]?.human, online: online[i], score: p.score })),
        round: g.roundNumber,
        total: g.totalRounds,
        contract: g.contract.name,
        phase: g.state.phase,
      };
    }
    if (!this.humans) return null;
    return {
      ...base,
      status: 'waiting',
      players: this.seats.map((s) => ({ name: s?.human ? s.name : '', human: !!s?.human, online: !!s?.client, score: 0 })),
      round: 0,
      total: this.fixedOrder?.length || this.rules?.length || roundsFor(this.length),
      contract: '',
    };
  }

  /**
   * Maç odası hazırla: oyuncular sırayla koltuklara (bağlantısız) oturur; biletleri döner.
   * Herkes biletle bağlanınca oyun başlar; `joinMs` içinde gelmeyenin yerine bot oynar.
   */
  prepareMatch(players: MatchPlayer[], length: GameLength, joinMs: number, fixedOrder?: number[], fee = 0, table = ''): string[] {
    this.isMatch = true;
    this.fee = fee;
    this.table = table;
    this.length = length;
    this.fixedOrder = fixedOrder ?? null;
    const tickets = players.map(() => newToken());
    players.slice(0, SEATS).forEach((p, i) => {
      this.seats[i] = { name: cleanName(p.name, i), token: tickets[i], client: null, human: true, ...cleanLook(p) };
    });
    this.hostSeat = 0;
    this.matchTimer = setTimeout(() => this.startMatch(), joinMs * this.timing.scale);
    return tickets;
  }

  /** Maç odasını başlat: gelmeyen oyuncuların koltuğu bota geçer. */
  private startMatch() {
    if (this.matchTimer) clearTimeout(this.matchTimer);
    this.matchTimer = null;
    if (this.game) return;
    this.seats.forEach((s, i) => {
      if (s && !s.client) this.seats[i] = null;
    });
    if (!this.seats.some((s) => s?.client)) return this.onEmpty(this);
    this.start();
    // giriş ücreti yalnız masaya gelenlerden (gelmeyenin yerine bot oynar, ücret alınmaz)
    if (this.fee > 0) {
      this.charged = this.seats.map((s, i) => (s?.human && s.client ? i : -1)).filter((i) => i >= 0);
      for (const i of this.charged) this.seats[i]!.client!.send({ t: 'economy', kind: 'fee', amount: this.fee, table: this.table });
    }
  }

  /** Lobiye katıl: ilk boş koltuğa oturur (maç odasında bilete göre). */
  join(client: Client, name: string, look: { avatar?: unknown; color?: unknown; card?: unknown } = {}, ticket?: string): number | string {
    if (this.isMatch) {
      const seat = this.seats.findIndex((s) => !!ticket && s?.token === ticket);
      if (seat < 0) return this.game ? 'Bu maç başladı.' : 'Geçersiz maç bileti.';
      const s = this.seats[seat]!;
      if (s.client && s.client !== client) s.client.close();
      s.client = client;
      client.send({ t: 'joined', code: this.code, token: s.token, seat });
      this.touch();
      if (this.game) {
        this.broadcastPresence();
        this.schedule();
      } else {
        this.broadcastLobby();
        if (this.seats.every((x) => !x || x.client)) this.startMatch();
      }
      return seat;
    }
    if (this.game) return 'Bu odada oyun başladı.';
    const seat = this.seats.findIndex((s) => s === null);
    if (seat < 0) return 'Oda dolu.';
    const token = newToken();
    this.seats[seat] = { name: cleanName(name, seat), token, client, human: true, ...cleanLook(look) };
    if (this.humans === 1) this.hostSeat = seat;
    client.send({ t: 'joined', code: this.code, token, seat });
    this.touch();
    this.broadcastLobby();
    return seat;
  }

  rejoin(client: Client, token: string): number | null {
    const seat = this.seats.findIndex((s) => s?.token === token);
    if (seat < 0) return null;
    const s = this.seats[seat]!;
    if (s.client && s.client !== client) s.client.close();
    s.client = client;
    client.send({ t: 'joined', code: this.code, token, seat });
    this.touch();
    this.broadcastLobby();
    if (this.game) {
      this.broadcastPresence();
      this.schedule(); // geri dönen oyuncunun sırasıysa normal süre başlar
    }
    return seat;
  }

  /** Bağlantı koptu: koltuk korunur, sırası gelirse bot oynar. */
  disconnect(client: Client) {
    if (this.spectators.delete(client)) return;
    const seat = this.seatOf(client);
    if (seat < 0) return;
    this.seats[seat]!.client = null;
    this.broadcastLobby();
    if (this.game) {
      this.broadcastPresence();
      this.schedule();
    }
    if (this.connected === 0) this.onEmpty(this);
  }

  /** Bilerek ayrıldı: lobide koltuk boşalır, oyunda bot devralır. */
  leave(client: Client) {
    const seat = this.seatOf(client);
    if (seat < 0) return;
    // Maç odası, ilk el bitmeden çıkış: maç bozulur, diğerleri sıraya döner (C6)
    if (this.isMatch && this.game && this.game.state.history.length === 0 && this.game.state.phase !== 'roundOver') {
      // maç bozuldu: herkesin giriş ücreti iade (çıkan dahil — bağlantısı kesilmeden önce)
      if (this.fee > 0) for (const i of this.charged) this.seats[i]?.client?.send({ t: 'economy', kind: 'refund', amount: this.fee, table: this.table });
      this.charged = [];
      client.send({ t: 'left', firstHand: true });
      this.seats[seat]!.client = null;
      for (const other of this.seats) other?.client?.send({ t: 'cancelled', message: 'Bir oyuncu ilk elde çıktı — maç bozuldu, sıraya dönüyorsun.' });
      this.seats.forEach((x) => x && (x.client = null));
      this.dispose();
      this.game = null;
      this.onEmpty(this);
      return;
    }
    client.send({ t: 'left' });
    if (this.game) {
      const s = this.seats[seat]!;
      s.client = null;
      s.human = false;
      s.token = newToken();
      this.game.state.players[seat].isBot = true;
      this.broadcastPresence();
      this.schedule();
    } else {
      this.seats[seat] = null;
      this.ready.delete(seat);
    }
    if (seat === this.hostSeat) {
      const next = this.seats.findIndex((s) => s?.human && s.client);
      if (next >= 0) this.hostSeat = next;
    }
    this.broadcastLobby();
    if (this.connected === 0) this.onEmpty(this);
  }

  seatOf(client: Client): number {
    return this.seats.findIndex((s) => s?.client === client);
  }

  // ---------------------------------------------------------------- mesajlar

  handle(client: Client, msg: ClientMsg) {
    const seat = this.seatOf(client);
    if (seat < 0) return;
    this.touch();
    switch (msg.t) {
      case 'settings':
        if (seat !== this.hostSeat || (this.game && this.game.state.phase !== 'gameOver') || this.isMatch) return;
        this.mode = msg.mode === 'team' ? 'team' : 'solo';
        if (msg.rules !== undefined) this.rules = cleanContractList(msg.rules);
        // seçili eller sırayla oynanır
        this.ruleOrder = !this.rules && msg.ruleOrder === 'random' ? 'random' : 'classic';
        // ayar değişti: herkes yeniden onaylasın
        this.ready.clear();
        this.broadcastLobby();
        return;
      case 'ready': {
        if (this.isMatch || (this.game && this.game.state.phase !== 'gameOver')) return;
        if (msg.ready) this.ready.add(seat);
        else this.ready.delete(seat);
        this.broadcastLobby(); // geri sayımı başlatır ya da iptal eder
        return;
      }
      case 'start':
        if (this.isMatch) return;
        // Kurucu bağlı değilse odadaki herhangi biri başlatabilir.
        if (seat !== this.hostSeat && this.seats[this.hostSeat]?.client) {
          return client.send({ t: 'error', message: 'Oyunu sadece odayı kuran başlatabilir.' });
        }
        if (this.game && this.game.state.phase !== 'gameOver') return;
        this.start();
        return;
      case 'act':
        this.act(seat, msg.action, client);
        return;
      case 'rack': {
        if (!this.game) return;
        this.racks[seat] = cleanRack(msg, this.game.state.players[seat].hand);
        for (const c of this.spectators) this.sendSpectator(c, []);
        return;
      }
      case 'leave':
        this.leave(client);
        return;
    }
  }

  start() {
    let b = 0;
    const names = this.seats.map((s) => (s?.human ? s.name : BOT_NAMES[b++ % BOT_NAMES.length]));
    const bots = this.seats.map((s) => !s?.human);
    const profiles = this.seats.map((s, i) => (s?.human ? { avatar: s.avatar, color: s.color, card: s.card } : { avatar: BOT_AVATARS[i % BOT_AVATARS.length], color: 0x4a4f57 }));
    this.game = new Game({ mode: this.mode, ruleOrder: this.ruleOrder, length: this.length, customOrder: this.rules ?? undefined, fixedOrder: this.fixedOrder ?? undefined, names, bots, profiles });
    this.holdUntil = Date.now() + this.timing.roundHoldMs * this.timing.scale;
    this.broadcastLobby();
    this.broadcast(this.game.state.log.slice(-1));
    this.schedule();
  }

  /**
   * Oyun bitti: pot (ücreti kesilen oyuncuların girişleri) bu oyuncular arasında en düşük puanı
   * alanındır (botlar pot kazanmaz; eşitlikte bölünür). Diğerlerine "kaybettin" bildirilir.
   */
  private payOut() {
    const g = this.game;
    if (this.paidOut || !g || g.state.phase !== 'gameOver' || this.fee <= 0 || !this.charged.length) return;
    this.paidOut = true;
    const pot = this.fee * this.charged.length;
    const score = (i: number) => g.state.players[i].score;
    const best = Math.min(...this.charged.map(score));
    const winners = this.charged.filter((i) => score(i) === best);
    const share = Math.floor(pot / winners.length);
    for (const i of this.charged) {
      const c = this.seats[i]?.client;
      if (winners.includes(i)) c?.send({ t: 'economy', kind: 'pot', amount: share, table: this.table });
      else c?.send({ t: 'economy', kind: 'lost', amount: this.fee, table: this.table });
    }
  }

  private act(seat: number, action: Action, client: Client | null) {
    const g = this.game;
    if (!g) return;
    const r = g.act(seat, action);
    if (!r.ok) {
      client?.send({ t: 'error', message: r.error });
      return;
    }
    if (r.events.some((e) => e.type === 'roundStart')) this.holdUntil = Date.now() + this.timing.roundHoldMs * this.timing.scale;
    this.broadcast(r.events);
    this.payOut();
    this.schedule();
  }

  // ---------------------------------------------------------------- sıra / botlar

  /** Sıradaki kimse, onun için zamanlayıcı kurar: bot hemen (gecikmeli), insan süre dolunca. */
  private schedule() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const g = this.game;
    if (!g) return;
    const s = g.state;
    const sc = this.timing.scale;

    if (s.phase === 'gameOver') return;
    if (s.phase === 'roundOver') {
      this.timer = setTimeout(() => this.act(0, { type: 'nextRound' }, null), this.timing.nextRoundMs * sc);
      return;
    }
    const seat = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
    const human = this.seats[seat]?.human && this.seats[seat]?.client;
    const away = this.seats[seat]?.human && !this.seats[seat]?.client;
    const hold = Math.max(0, this.holdUntil - Date.now());
    let delay: number;
    if (human) {
      delay = hold + (s.phase === 'claim' ? this.timing.claimMs : this.timing.turnMs) * sc;
    } else if (away) {
      // kısa kopmalarda (sayfa yenileme, tünel) hemen bot oynamasın
      delay = hold + (s.phase === 'claim' ? this.timing.claimMs : this.timing.disconnectGraceMs) * sc;
    } else {
      delay = hold + (s.phase === 'claim' ? 650 : s.phase === 'draw' ? 950 : 850) * sc;
    }
    this.timer = setTimeout(() => this.autoPlay(seat), delay);
  }

  /** Bot hamlesi ya da süresi dolan insan için otomatik hamle. */
  private autoPlay(seat: number) {
    this.timer = null;
    const g = this.game;
    if (!g) return;
    const s = g.state;
    const now = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
    if (now !== seat || s.phase === 'roundOver' || s.phase === 'gameOver') return this.schedule();
    const human = !!this.seats[seat]?.human;
    // Süresi dolan insan (bağlı ya da kopmuş): turun kalanı hemen, tek seferde oynanır (§29 karar 4,
    // kullanıcı: "Turun kalanını hemen oynasın"); süre yeniden kurulmaz. İstek sorusunda "hayır".
    if (human && s.phase !== 'claim') return this.playOutTurn(seat);
    const action: Action = human && s.phase === 'claim' ? { type: 'claim', want: false } : decideBotAction(g, seat);
    const r = g.act(seat, action);
    if (!r.ok) {
      const fallback: Action =
        s.phase === 'draw'
          ? { type: 'drawDeck' }
          : s.phase === 'claim'
            ? { type: 'claim', want: false }
            : { type: 'discard', tileId: s.players[seat].hand[0].id };
      const r2 = g.act(seat, fallback);
      if (!r2.ok) return;
      this.broadcast(r2.events);
      this.payOut();
    } else {
      if (r.events.some((e) => e.type === 'roundStart')) this.holdUntil = Date.now() + this.timing.roundHoldMs * this.timing.scale;
      this.broadcast(r.events);
      this.payOut();
    }
    this.schedule();
  }

  /**
   * Süresi dolan insanın turunu bitirir: sıra ondayken (çekme / oynama) bot mantığıyla hamle hamle
   * oynar, her hamlenin olayları ayrı yayınlanır (istemciler sırayla canlandırır). Sıra başkasına
   * geçince (atış, istek sırası, el sonu) durur ve bir sonraki için zamanlayıcı kurulur.
   */
  private playOutTurn(seat: number) {
    const g = this.game;
    if (!g) return;
    const s = g.state;
    for (let step = 0; step < 40; step++) {
      if ((s.phase !== 'draw' && s.phase !== 'action') || s.current !== seat) break;
      let r = g.act(seat, decideBotAction(g, seat));
      if (!r.ok) {
        const fallback: Action = s.phase === 'draw' ? { type: 'drawDeck' } : { type: 'discard', tileId: s.players[seat].hand[0].id };
        r = g.act(seat, fallback);
        if (!r.ok) break;
      }
      if (r.events.some((e) => e.type === 'roundStart')) this.holdUntil = Date.now() + this.timing.roundHoldMs * this.timing.scale;
      this.broadcast(r.events);
      this.payOut();
    }
    this.schedule();
  }

  // ---------------------------------------------------------------- yayın

  private online(): boolean[] {
    return this.seats.map((s) => !!s?.client);
  }

  private sendState(seat: number, events: GameEvent[]) {
    const s = this.seats[seat];
    if (!s?.client || !this.game) return;
    const online = this.online();
    const ph = this.game.state.phase;
    // el bitince herkesin dizilimi de açılır (sonuç ekranında "ıstakayı gör")
    const racks = ph === 'roundOver' || ph === 'gameOver' ? this.racksNow() : undefined;
    s.client.send({
      t: 'state',
      view: viewFor(this.game.state, seat),
      events: rotateEvents(events, seat),
      online: online.map((_, v) => online[(v + seat) % SEATS]),
      racks: racks?.map((_, v) => racks[(v + seat) % SEATS]),
    });
  }

  private broadcast(events: GameEvent[]) {
    for (let seat = 0; seat < SEATS; seat++) this.sendState(seat, events);
    for (const c of this.spectators) this.sendSpectator(c, events);
    if (events.some((e) => e.type === 'roundStart' || e.type === 'roundEnd' || e.type === 'gameEnd')) this.onUpdate(this);
  }

  private broadcastPresence() {
    this.broadcast([]);
  }

  lobbyFor(seat: number): LobbyInfo {
    return {
      code: this.code,
      seats: this.seats.map((s, i) => ({
        name: s?.human ? s.name : '',
        avatar: s?.human ? s.avatar : undefined,
        color: s?.human ? s.color : undefined,
        human: !!s?.human,
        connected: !!s?.client,
        you: i === seat,
        ready: this.ready.has(i),
      })),
      hostSeat: this.hostSeat,
      yourSeat: seat,
      mode: this.mode,
      ruleOrder: this.ruleOrder,
      started: !!this.game && this.game.state.phase !== 'gameOver',
      match: this.isMatch || undefined,
      rules: this.rules,
      startsIn: this.startAt ? Math.max(0, this.startAt - Date.now()) : undefined,
    };
  }

  private broadcastLobby() {
    this.checkCountdown();
    this.seats.forEach((s, i) => s?.client?.send({ t: 'lobby', lobby: this.lobbyFor(i) }));
    // gizli izleyiciler oyun yokken bekleme ekranını görür; oda listesi de güncellenir (§28 A3, A5)
    if (!this.playing) for (const c of this.spectators) this.sendSpectatorLobby(c);
    this.onUpdate(this);
  }

  /** Bağlı herkes hazır mı (en az bir insan). */
  private allReady(): boolean {
    const humans = this.seats.map((s, i) => (s?.human && s.client ? i : -1)).filter((i) => i >= 0);
    return humans.length > 0 && humans.every((i) => this.ready.has(i));
  }

  /**
   * Herkes hazırsa 3 sn geri sayım başlar; bu sürede biri hazırlığını geri alırsa, odaya biri
   * girer/çıkarsa ya da kurucu ayar değiştirirse geri sayım iptal olur.
   */
  private checkCountdown() {
    if (this.isMatch || (this.game && this.game.state.phase !== 'gameOver')) return this.cancelCountdown();
    if (!this.allReady()) return this.cancelCountdown();
    if (this.countdown) return;
    const ms = READY_COUNTDOWN_MS * this.timing.scale;
    this.startAt = Date.now() + ms;
    this.countdown = setTimeout(() => {
      this.countdown = null;
      this.startAt = 0;
      if (!this.allReady()) return this.broadcastLobby();
      this.ready.clear();
      this.start();
    }, ms);
  }

  private cancelCountdown() {
    if (this.countdown) clearTimeout(this.countdown);
    this.countdown = null;
    this.startAt = 0;
  }

  private touch() {
    this.lastActive = Date.now();
  }

  dispose() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.matchTimer) clearTimeout(this.matchTimer);
    this.matchTimer = null;
    this.cancelCountdown();
  }

  /** Görünüm koltuğunu gerçek koltuğa çevirir (istemci her zaman kendini 0 görür). */
  static actualSeat(view: number, me: number): number {
    return view < 0 ? view : (view + me) % SEATS;
  }
}

const BOT_AVATARS = ['🤖', '👾', '🎲', '🎮'];

function cleanLook(look: { avatar?: unknown; color?: unknown; card?: unknown }): { avatar?: string; color?: number; card?: PlayerCard } {
  const avatar = typeof look.avatar === 'string' && look.avatar.length <= 8 && !/[<>]/.test(look.avatar) ? look.avatar : undefined;
  const color = typeof look.color === 'number' && Number.isInteger(look.color) && look.color >= 0 && look.color <= 0xffffff ? look.color : undefined;
  return { avatar, color, card: cleanCard(look.card) };
}

function cleanName(name: string, seat: number): string {
  const n = String(name ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .trim()
    .slice(0, 16);
  return n || `Oyuncu ${seat + 1}`;
}

export function makeCode(exists: (c: string) => boolean): string {
  for (let tries = 0; tries < 1000; tries++) {
    const bytes = randomBytes(CODE_LENGTH);
    let c = '';
    for (let i = 0; i < CODE_LENGTH; i++) c += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    if (!exists(c)) return c;
  }
  throw new Error('Oda kodu üretilemedi');
}

export { toView };
