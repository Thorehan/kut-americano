import {
  Action,
  CustomContract,
  DealInfo,
  DealState,
  FinishType,
  Game,
  GameEvent,
  GameLength,
  GameMode,
  GameState,
  PauseCan,
  PauseInfo,
  PauseOp,
  PauseVoteInfo,
  RackLayout,
  RuleOrder,
  ServerMsg,
  dealAuto,
  dealDone,
  dealTail,
  dealTap,
  decideBotAction,
  newDeal,
  botRack,
} from '@kut/core';
import { HazirBasis } from './hazirBasis';
import { type TestEl, type TestYer, bitisHazirla, desteBitir, elVer, oyunBitisi } from './testArac';
import { writeSave } from './savegame';
import { Connection } from './net/connection';
import { TutorialStage, ogreticiEsli, ogreticiTuru, setupTutorialGame, tutorialBotAction } from './tutorial';
import { playerCard, profile } from './profile';
import { PreviewSpec, setupPreviewGame, CIFT_ELI_ROUND } from './preview';
import { isaretle } from './view/tasliYazi';

export type ChangeListener = (events: GameEvent[]) => void;
export type ErrorListener = (message: string) => void;

/**
 * El başı dağıtması (§34, §44), koltuklar görünüm sırasıyla (ben 0). step: tamamlanan dokunuş (0–2);
 * auto: kalanı kendiliğinden dağıtıldı; endsAt: dokunulmazsa kalanın kendiliğinden dağıtılacağı an (Date.now).
 */
export interface DealNow {
  round: number;
  dealer: number;
  starter: number;
  step: number;
  auto: boolean;
  endsAt: number;
}

/** Duran oyun; süreler bitiş anına çevrilir (Date.now). endsAt null: süresiz · goAt: 3-2-1 sonu, sayım yoksa null. */
export interface PauseNow {
  by: number;
  staff: boolean;
  endsAt: number | null;
  goAt: number | null;
  ready: boolean[];
}

/** Süren durdurma oylaması. */
export interface VoteNow {
  by: number;
  endsAt: number;
  yes: boolean[];
  no: boolean[];
  need: number;
}

/** `state` iletisinin durdurma alanları. */
export interface PauseFields {
  pause?: PauseInfo;
  pauseVote?: PauseVoteInfo;
  pauseCan?: PauseCan;
}

/** Test araçları: hızlı botların hız çarpanı ve hazırlanan hamleler arası (ms). */
const TEST_HIZ = 6;
const TEST_ARA_MS = 900;

/** Yerelde dağıtma bitince botlar bu kadar daha bekler (el başı kural sekansı; sahne ayrıca uzatır). */
const LOCAL_DEAL_HOLD = 2600;

/** Masa sahnesinin konuştuğu ortak arayüz: yerel (botlarla) ya da online. */
export interface GameController {
  readonly game: Game;
  readonly online: boolean;
  /** Online: koltuk bağlı mı (görünüm sırasıyla). Yerelde hepsi true. */
  readonly presence: boolean[];
  /** Hamle; yerelde hata hemen döner, online'da hata onError ile gelir. Nedendeki taşlar `{k7}` işaretlidir (view/tasliYazi). */
  act(action: Action): string | null;
  /** Online: el sonunda gelen ıstaka dizilimleri (görünüm sırasıyla). */
  readonly racks?: (RackLayout | null)[] | null;
  /** Online: kendi ıstaka dizilimini sunucuya bildir (el sonu ekranı ve test oyuncusu izlemesi). */
  sendRack?(r: RackLayout): void;
  onChange(fn: ChangeListener): void;
  onError(fn: ErrorListener): void;
  start(): void;
  hold(ms: number): void;
  destroy(): void;
  /** El başı dağıtması; null: yok (öğretici, önizleme, kayıttan dönüş, eski sunucu) ya da bitti. */
  readonly deal: DealNow | null;
  /** Online: sunucu dağıtmayı biliyor mu (en az bir durumda `deal` geldi). Yerelde hep true. */
  readonly dealKnown: boolean;
  /** Dağıtanın dokunuşu (yalnız dağıtan bensem geçerli); all: kalanı hemen otomatik. */
  dealTap(all?: boolean): void;
}

export interface ControllerOptions {
  mode: GameMode;
  seed?: number;
  startRound?: number;
  ruleOrder?: RuleOrder;
  /** Öğretici: hazır el, tek el, senaryolu botlar. */
  tutorial?: boolean | TutorialStage;
  /** Öğreticinin bölümü ya da ek konusu (0 tabanlı). */
  tutorialSection?: number;
  /** Bitiş ekranı önizlemesi: hazır tek el. */
  preview?: PreviewSpec;
  /** §70 mağaza önizlemesi: sabit el başı, kimse oynamaz, kaydedilmez. */
  vitrin?: boolean;
  /** Bot hızı çarpanı (1 = normal). */
  speed?: number;
  /** Kısa (5 el) / tam (15 el). */
  length?: GameLength;
  /** Özel elli yerel oyun (§82): el sırası (tekrar edebilir) ve tanımlar. */
  customOrder?: number[];
  customContracts?: CustomContract[];
  /** Kayıttan sürdürülecek oyun (kaldığın yerden devam). */
  restore?: GameState;
}

/** Yerel oyun: insanın hamlelerini motora iletir, botları gecikmeli oynatır. */
export class LocalController implements GameController {
  readonly game: Game;
  readonly online = false;
  readonly presence = [true, true, true, true];
  readonly human = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<ChangeListener>();
  private speed: number;
  private destroyed = false;
  readonly dealKnown = true;
  /** Dağıtma oynansın mı (öğretici ve önizlemede yok). */
  private dealsOn = true;
  /** Yeni oyun (kayıttan dönüşte ilk el dağıtılmaz). */
  private fresh = true;
  private dealSt: DealState | null = null;
  private dealRound = -1;
  private dealTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(opts: ControllerOptions) {
    const names = opts.mode === 'team' ? ['Sen', 'Bot 1', 'Ortak', 'Bot 3'] : ['Sen', 'Bot 1', 'Bot 2', 'Bot 3'];
    const me = profile();
    const grey = 0x4a4f57;
    // K11: botlar katalogdan rastgele ıstaka (koltuğa sabit; öğreticide hep Ceviz)
    // §70 vitrin: botların ıstakası her açılışta aynı
    let vr = 0;
    const botCard = () => (opts.tutorial ? undefined : { level: 1, badges: 0, games: 0, wins: 0, rack: botRack(opts.vitrin ? 0.1 + 0.3 * vr++ : Math.random()) });
    const profiles = [
      { avatar: me.avatar, color: me.color, card: playerCard() },
      { avatar: '🤖', color: grey, card: botCard() },
      opts.mode === 'team' ? { avatar: '🤝', color: me.color, card: botCard() } : { avatar: '🎲', color: grey, card: botCard() },
      { avatar: '👾', color: grey, card: botCard() },
    ];
    this.dealsOn = !opts.tutorial && !opts.preview && !opts.vitrin;
    this.vitrin = !!opts.vitrin;
    this.fresh = !opts.restore;
    if (opts.restore) {
      this.game = Game.restore(opts.restore);
      this.autosave = true;
    } else if (opts.tutorial) {
      const tur = ogreticiTuru(opts.tutorial);
      this.game = new Game({ mode: ogreticiEsli(tur, opts.tutorialSection) ? 'team' : 'solo', names, seed: 7, startRound: 0, endRound: 0, profiles });
      setupTutorialGame(this.game, tur, opts.tutorialSection ?? 0);
      this.tutorial = true;
    } else if (opts.vitrin) {
      // el başı (5. el, sabit dağıtım): ıstakam dolu, masa boş, sıra bende
      this.game = new Game({ mode: 'solo', names, seed: 7, startRound: 4, endRound: 4, profiles });
    } else if (opts.preview) {
      const r = opts.preview.ciftEli ? CIFT_ELI_ROUND : 0;
      this.game = new Game({ mode: 'solo', names, seed: 11, startRound: r, endRound: r, profiles });
      setupPreviewGame(this.game, opts.preview);
    } else {
      this.game = new Game({ mode: opts.mode, names, seed: opts.seed, startRound: opts.startRound, ruleOrder: opts.ruleOrder, length: opts.length, fixedOrder: opts.customOrder, customContracts: opts.customContracts, profiles });
      this.autosave = true;
      writeSave(this.game.state); // yeni oyun eski yarım oyunun yerine geçer
    }
    this.speed = opts.speed ?? 1;
  }

  /** Öğretici ve önizleme dışında her hamleden sonra kaydedilir. */
  private autosave = false;

  onChange(fn: ChangeListener) {
    this.listeners.add(fn);
  }

  onError(_fn: ErrorListener) {
    /* yerelde hatalar act() dönüşüyle gelir */
  }

  start() {
    if (this.fresh && this.dealsOn) this.beginDeal();
    this.schedule();
  }

  get deal(): DealNow | null {
    const d = this.dealSt;
    if (!d) return null;
    return { round: this.dealRound, dealer: d.dealer, starter: d.starter, step: d.step, auto: d.auto, endsAt: d.until };
  }

  /** Yeni el başladı: dağıtma kendiliğinden oynar (K23 / N31: dokunarak dağıtma kalktı). */
  private beginDeal() {
    const s = this.game.state;
    const now = Date.now();
    this.dealSt = newDeal(s.starter, false, now);
    this.dealRound = s.roundIndex;
    if (dealDone(this.dealSt)) this.holdUntil = now + dealTail(this.dealSt, now) + LOCAL_DEAL_HOLD;
  }

  dealTap(all = false) {
    const d = this.dealSt;
    if (!d || dealDone(d) || d.dealer !== this.human || this.destroyed) return;
    if (!dealTap(d, Date.now(), all)) return;
    this.afterDealStep();
  }

  /** Dağıtma ilerledi: bittiyse botlar dağıtmanın sonu + kural sekansı kadar bekler; herkese yeni durum. */
  private afterDealStep() {
    const d = this.dealSt!;
    if (this.dealTimer) clearTimeout(this.dealTimer);
    this.dealTimer = null;
    const now = Date.now();
    if (dealDone(d)) this.holdUntil = now + dealTail(d, now) + LOCAL_DEAL_HOLD;
    for (const l of this.listeners) l([]);
    this.schedule();
  }

  /** İnsan hamlesi. Hata varsa mesajı döner. */
  act(action: Action): string | null {
    // dağıtma sürerken hamle gelmez (sahne kapalı tutar); gelirse kalan hemen dağıtılır
    if (this.dealSt && !dealDone(this.dealSt) && action.type !== 'nextRound') {
      dealAuto(this.dealSt, Date.now());
      this.afterDealStep();
    }
    const r = this.game.act(this.human, action);
    if (!r.ok) return r.parts ? isaretle(r.parts) : r.error;
    this.emit(r.events);
    this.schedule();
    return null;
  }

  destroy() {
    this.destroyed = true;
    if (this.timer) clearTimeout(this.timer);
    if (this.testTimer) clearTimeout(this.testTimer);
    if (this.dealTimer) clearTimeout(this.dealTimer);
    this.listeners.clear();
  }

  private emit(events: GameEvent[]) {
    // test aracı (§50): her yeni elde dağıtan ben olayım (dağıtan, başlayanın solundaki koltuk)
    if (this.testDealerMe) {
      const rs = events.find((e) => e.type === 'roundStart');
      if (rs) this.moveStarter((this.human + 1) % 4, rs);
    }
    if (this.autosave && !this.destroyed) writeSave(this.game.state);
    // yeni el: dağıtma başlar (sahne olayları işlerken dağıtmayı görür)
    if (this.dealsOn && events.some((e) => e.type === 'roundStart')) this.beginDeal();
    for (const l of this.listeners) l(events);
  }

  /** §70 vitrin: kimse oynamaz. */
  private vitrin = false;

  private schedule() {
    if (this.timer || this.testTimer || this.destroyed || this.vitrin) return;
    // dağıtma sürüyor: kimse oynamaz; dağıtan dokunmazsa kalan kendiliğinden dağıtılır
    const d = this.dealSt;
    if (d && !dealDone(d)) {
      if (!this.dealTimer)
        this.dealTimer = setTimeout(() => {
          this.dealTimer = null;
          if (this.destroyed || !this.dealSt || dealDone(this.dealSt)) return;
          dealAuto(this.dealSt, Date.now());
          this.afterDealStep();
        }, Math.max(0, d.until - Date.now()));
      return;
    }
    const s = this.game.state;
    let seat: number | null = null;
    if (s.phase === 'claim') seat = s.claim!.queue[0];
    else if (s.phase === 'draw' || s.phase === 'action') seat = s.current;
    if (seat === null || !s.players[seat].isBot) return;
    // Tempo: hamleler okunabilsin diye ölçülü (yan taş sorusu < oynama < çekme); oyunculardan
    // "botlar çok hızlı" geri bildirimi geldi → ~%35 yavaş + insan gibi küçük oynama payı
    const base = (s.phase === 'claim' ? 900 : s.phase === 'draw' ? 1300 : 1150) + Math.random() * 300;
    const hold = Math.max(0, this.holdUntil - Date.now());
    const who = seat;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.botStep(who);
    }, hold + base / (this.testHizli ? TEST_HIZ : this.speed));
  }

  // ---------------------------------------------------------------- test araçları (§50, yalnız botlu oyun)

  /** Her yeni elde dağıtan ben olayım (açıkken). */
  testDealerMe = false;

  /** Test araçları bu oyunda çalışır mı (öğretici ve önizleme değil). */
  get testable(): boolean {
    return !this.tutorial && this.dealsOn;
  }

  /** Sonraki elin kuralı (CONTRACTS indeksi). Son eldeysek false. */
  testNextContract(ci: number): boolean {
    const s = this.game.state;
    const next = s.roundIndex + 1;
    if (!this.testable || next > s.lastRound) return false;
    s.contractOrder[next] = ci;
    if (this.autosave) writeSave(s);
    return true;
  }

  /** Elimdeki taş sayısını ortadan çekerek n'ye çıkarır (ıstaka eklentisi testi). Eklenen sayı. */
  testFillHand(n: number): number {
    const s = this.game.state;
    if (!this.testable || s.phase === 'roundOver' || s.phase === 'gameOver') return 0;
    const hand = s.players[this.human].hand;
    let added = 0;
    while (hand.length < n && s.deck.length > 1) {
      hand.push(s.deck.pop()!);
      added++;
    }
    if (added) this.emit([]);
    return added;
  }

  /** Botlar hızlı oynar (yalnız bu masa). */
  private testHizli = false;
  get testFast(): boolean {
    return this.testHizli;
  }
  set testFast(on: boolean) {
    this.testHizli = on && this.testable;
    this.yenidenKur();
  }

  /** Test aracının sıradaki hamlesi bekliyor: botlar oynamaz. */
  private testTimer: ReturnType<typeof setTimeout> | null = null;

  /** Bitiş ve el araçları şu an neden çalışmaz; null: çalışır. */
  private testEngel(): string | null {
    const s = this.game.state;
    if (!this.testable || this.destroyed) return 'Yalnız botlu oyunda çalışır';
    if (s.phase === 'roundOver' || s.phase === 'gameOver') return 'El bitti: sonraki elde dene';
    if (Date.now() < this.holdUntil) return 'El başlıyor: birazdan dene'; // dağıtma ve kural gösterimi
    if (this.testTimer) return 'Önceki test hamlesi sürüyor';
    return null;
  }

  /** Eli hemen bitirir: koltuk (0 ben) ve bitiş türü; koltuk null: ortada taş kalmadı. Dönen yazı: neden olmaz. */
  testFinishRound(seat: number | null, tur: FinishType = 'normal'): string | null {
    const engel = this.testEngel();
    if (engel) return engel;
    if (seat === null) {
      const d = desteBitir(this.game);
      return this.testOynat(d.seat, d.hamleler);
    }
    const h = bitisHazirla(this.game, seat, tur);
    return typeof h === 'string' ? h : this.testOynat(seat, h);
  }

  /** Bu eli son el yapıp oyunu bitirir; sıralamadaki yerim seçilir. Dönen yazı: neden olmaz. */
  testFinishGame(yer: TestYer): string | null {
    const engel = this.testEngel();
    if (engel) return engel;
    const b = oyunBitisi(this.game, yer);
    return typeof b === 'string' ? b : this.testOynat(b.seat, b.hamleler);
  }

  /** Elime belirli taş verir. Dönen yazı: neden olmaz. */
  testGiveHand(ne: TestEl): string | null {
    const engel = this.testEngel();
    if (engel) return engel;
    // çifti olana sorulurken eli değişirse soru boşa düşer
    if (this.game.state.claim?.pair && ne !== 'sonTas') return 'Yan taş sorusu bitince dene';
    const neden = elVer(this.game, ne);
    if (neden) return neden;
    this.emit([]);
    this.yenidenKur();
    return null;
  }

  /** Hazırlanan hamleleri aralıklarla, oyunun kendi hamlesi olarak oynatır. */
  private testOynat(seat: number, hamleler: Action[]): null {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const kalan = [...hamleler];
    const adim = () => {
      this.testTimer = null;
      if (this.destroyed) return;
      const r = this.game.act(seat, kalan.shift()!);
      if (r.ok) {
        if (kalan.length) this.testTimer = setTimeout(adim, TEST_ARA_MS);
        this.emit(r.events);
      } else console.warn('Test hamlesi reddedildi:', r.error);
      this.schedule();
    };
    this.testTimer = setTimeout(adim, TEST_ARA_MS);
    this.emit([]);
    return null;
  }

  /** Kurulu bot hamlesini şimdiki duruma göre yeniden kurar. */
  private yenidenKur() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.schedule();
  }

  /** El başında başlayanı değiştirir (fazlalık taş da ona geçer); dağıtmadan önce çağrılır. */
  private moveStarter(seat: number, rs: GameEvent) {
    const s = this.game.state;
    const old = s.starter;
    const extra = s.extraTile;
    if (old === seat || !extra) return;
    const oh = s.players[old].hand;
    const i = oh.findIndex((t) => t.id === extra.id);
    if (i < 0) return;
    oh.splice(i, 1);
    s.players[seat].hand.push(extra);
    s.starter = seat;
    s.current = seat;
    s.turnJokers = s.players[seat].hand.filter((t) => t.joker).length;
    const e = rs as { seat?: number; text?: string };
    e.seat = seat;
    if (e.text) e.text = e.text.replace(`Başlayan ${s.players[old].name}`, `Başlayan ${s.players[seat].name}`);
  }

  /** Botları kısa süre bekletir (ör. el başı duyurusu ve dağıtım animasyonu sırasında). */
  hold(ms: number) {
    const until = Date.now() + ms;
    if (until <= this.holdUntil) return;
    this.holdUntil = until;
    // kurulu bot hamlesi yeni beklemeye göre yeniden kurulur
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
      this.schedule();
    }
  }

  private holdUntil = 0;

  private tutorial = false;
  /** Öğreticide her botun en son eline aldığı taş (onu geri atar). */
  private lastGot = new Map<number, number>();

  private botStep(seat: number) {
    if (this.destroyed) return;
    const s = this.game.state;
    const action = this.tutorial ? tutorialBotAction(this.game, seat, this.lastGot) : decideBotAction(this.game, seat);
    let r = this.game.act(seat, action);
    if (!r.ok) {
      console.warn('Bot hamlesi reddedildi:', r.error, action);
      const fallback: Action =
        s.phase === 'draw'
          ? { type: 'drawDeck' }
          : s.phase === 'claim'
            ? { type: 'claim', want: false }
            : { type: 'discard', tileId: (this.game.legalDiscards(seat)[0] ?? s.players[seat].hand[0]).id };
      r = this.game.act(seat, fallback);
      if (!r.ok) {
        console.error('Bot takıldı:', r.error);
        return;
      }
    }
    if (this.tutorial && (action.type === 'drawDeck' || action.type === 'takeDiscard')) {
      const hand = s.players[seat].hand;
      this.lastGot.set(seat, hand[hand.length - 1].id);
    }
    this.emit(r.events);
    this.schedule();
  }
}

/** Test araçlarının çalışacağı oyun: yalnız botlu masa (çevrim içi, öğretici, önizleme ve vitrin değil). */
export function testOyunu(ctrl: GameController): LocalController | null {
  return ctrl instanceof LocalController && ctrl.testable ? ctrl : null;
}

/**
 * Online oyun: durum sunucudadır. Gelen görünüm (alıcı = koltuk 0) bir Game kabuğuna
 * konur; masa sahnesi yerel oyundaki gibi okur. Hamleler sunucuya gider.
 */
export class OnlineController implements GameController {
  readonly game: Game;
  readonly online = true;
  presence: boolean[];
  racks: (RackLayout | null)[] | null = null;
  /** Sunucunun bildirdiği kalan sıra süresi (ör. geri yüklenen odaya dönünce); hangi sıraya ait olduğuyla. */
  clock: { round: number; phase: string; seat: number; endsAt: number } | null = null;
  deal: DealNow | null = null;
  /** K8 N18: sunucunun yeni eli kendiliğinden başlatacağı an (el sonunda); bilinmiyorsa null. */
  nextAt: { round: number; at: number } | null = null;
  /** El sonunda hazır diyenler (görünüm sırasıyla) ve 3-2-1 sürüyor mu; eski sunucuda null. */
  nextReady: boolean[] | null = null;
  nextGo = false;
  private hazir = new HazirBasis();
  /** Duran oyun penceresindeki Hazırım / Vazgeç. */
  private durHazir = new HazirBasis();
  /** Durmanın 3-2-1'den önceki bitiş anı (sayımda sunucu yalnız sayımın süresini yollar). */
  private durBitis: number | null = null;
  dealKnown = false;
  /** Oyunu durdurma: duran oyun, süren oylama, haklarım (eski sunucuda hep null). */
  pause: PauseNow | null = null;
  vote: VoteNow | null = null;
  pauseCan: PauseCan | null = null;
  /** Oyun bitince: okey ödülünden posta kutusuna düşen KP (0: ödül yok; undefined: ödülü kutu vermiyor) ve çift okeyli el sayısı. */
  okeyMail: number | undefined;
  okeyXp: number | undefined;
  ciftOkey: number | undefined;
  /** Çift okeyli ellerin Çift Eli'nde olanları (yalnız varsa): ödül kartı ve rozet mor. */
  ciftEliOkey: number | undefined;
  /** Oyun bitince: hesaba yazılan Küt Pass puanı (yalnız gösterilir, puana eklenmez: puan profil yanıtındaki `pass` ile gelir); yazılmadıysa yok. */
  passPts: number | undefined;
  /** Oyun bitince: günlük ödül sınırı bu oyunun Pass puanını / okey KP'sini azalttı (yalnız sunucu ayarı açıkken gelir; metinler: sinirNotu.ts). */
  passSinir: true | undefined;
  okeySinir: true | undefined;
  /** Oyunun çoğu kopuk geçti: oyun sonu ödülü yok (yalnız oyun bitince; kopukSonu.ts). */
  odulYok: true | undefined;
  private listeners = new Set<ChangeListener>();
  private errorListeners = new Set<ErrorListener>();
  private unsub: () => void;

  constructor(
    private conn: Connection,
    initial: { view: GameState; online: boolean[]; turnLeft?: number; nextLeft?: number; nextReady?: boolean[]; nextGo?: boolean; deal?: DealInfo } & PauseFields,
  ) {
    this.game = Game.fromState(initial.view);
    this.presence = initial.online;
    this.setClock(initial.view, initial.turnLeft);
    if (typeof initial.nextLeft === 'number' && initial.view.phase === 'roundOver') this.nextAt = { round: initial.view.roundIndex, at: Date.now() + initial.nextLeft };
    this.nextReady = initial.nextReady ?? null;
    this.nextGo = initial.nextGo === true;
    this.setDeal(initial.view, initial.deal);
    this.setPause(initial);
    this.unsub = conn.on((m: ServerMsg) => {
      if (m.t === 'state') {
        this.game.state = m.view;
        this.presence = m.online;
        this.setClock(m.view, m.turnLeft);
        this.nextAt = typeof m.nextLeft === 'number' && m.view.phase === 'roundOver' ? { round: m.view.roundIndex, at: Date.now() + m.nextLeft } : null;
        this.nextReady = m.nextReady ?? null;
        this.nextGo = m.nextGo === true;
        if (this.nextReady) this.hazir.bildirildi(this.nextReady[0]);
        else this.hazir.sil(); // yeni el başladı
        this.setDeal(m.view, m.deal);
        this.setPause(m);
        this.okeyMail = m.okeyMail;
        this.okeyXp = m.okeyXp;
        this.ciftOkey = m.ciftOkey;
        this.ciftEliOkey = m.ciftEliOkey;
        this.passPts = m.passPts;
        this.passSinir = m.passSinir;
        this.okeySinir = m.okeySinir;
        this.odulYok = m.odulYok;
        this.racks = m.racks ?? null;
        for (const l of this.listeners) l(m.events);
      } else if (m.t === 'error') {
        this.hazirSil();
        for (const l of this.errorListeners) l(m.parts ? isaretle(m.parts) : m.message);
      }
    });
  }

  private setPause({ pause: p, pauseVote: v, pauseCan }: PauseFields) {
    const now = Date.now();
    const at = (left: number | undefined) => (typeof left === 'number' ? now + left : null);
    this.pause = p ? { by: p.by, staff: p.staff, endsAt: at(p.left), goAt: at(p.go), ready: p.ready } : null;
    if (p && !p.staff) this.durHazir.bildirildi(p.ready[0]);
    else this.durHazir.sil(); // oyun sürüyor ya da yetkili durdurdu: hazır sorulmaz
    if (!this.pause || this.pause.goAt === null) this.durBitis = this.pause?.endsAt ?? null;
    this.vote = v ? { by: v.by, endsAt: now + v.left, yes: v.yes, no: v.no, need: v.need } : null;
    this.pauseCan = pauseCan ?? null;
  }

  /** Hazırım / Vazgeç son basışımın tersini yollar; öteki işlemler olduğu gibi gider. */
  pauseOp(op: PauseOp) {
    if (op === 'ready' || op === 'unready') {
      if (!this.pause) return;
      op = this.durHazir.cevir(this.pause.ready[0]) ? 'ready' : 'unready';
    }
    this.conn.send({ t: 'pause', op });
  }
  /** Duran oyun, yanıtı beklenen basışım işlenmiş; vazgeçtiysem 3-2-1 yanıt gelmeden kalkar. */
  durdurmaDurumu(): PauseNow | null {
    const p = this.pause;
    if (!p || !this.durHazir.bekliyor) return p;
    const ben = this.durHazir.deger(p.ready[0]);
    const vazgectim = p.goAt !== null && p.ready[0] && !ben;
    return { ...p, ready: [ben, ...p.ready.slice(1)], ...(vazgectim ? { goAt: null, endsAt: this.durBitis } : {}) };
  }

  private setClock(v: GameState, left: number | undefined) {
    const seat = v.phase === 'claim' ? (v.claim?.queue[0] ?? -1) : v.current;
    this.clock = typeof left === 'number' && left >= 0 ? { round: v.roundIndex, phase: v.phase, seat, endsAt: Date.now() + left } : null;
  }

  /** Sunucunun dağıtma durumu; gelmezse dağıtma yok ya da bitti (eski sunucu hiç göndermez). */
  private setDeal(v: GameState, d: DealInfo | undefined) {
    if (d) this.dealKnown = true;
    this.deal = d ? { round: v.roundIndex, dealer: d.dealer, starter: d.starter, step: d.step, auto: d.auto, endsAt: Date.now() + d.left } : null;
  }

  dealTap(all = false) {
    this.conn.send(all ? { t: 'dealTap', all: true } : { t: 'dealTap' });
  }

  act(action: Action): string | null {
    this.conn.send({ t: 'act', action });
    return null;
  }
  /** El sonunda sonraki ele hazır ver ya da vazgeç: son basışımın tersi. */
  hazirCevir() {
    if (this.nextReady) this.setNextReady(this.hazir.cevir(this.nextReady[0]));
  }
  /** Bağlantı değişti ya da ret geldi: yanıt beklenen basış kalmaz, sunucunun bildireceği geçerli. */
  hazirSil() {
    this.hazir.sil();
    this.durHazir.sil();
  }
  /** El sonu düğmesinin durumu: yanıtı beklenen basışım hazırlara işlenmiş; sayım ve süresi yanıt gelene dek yok. */
  hazirDurumu(): { ready: boolean[] | null; go: boolean; leftMs: number | null } {
    const r = this.nextReady;
    if (r && this.hazir.bekliyor) return { ready: [this.hazir.deger(r[0]), ...r.slice(1)], go: false, leftMs: this.nextGo || !this.nextAt ? null : this.nextAt.at - Date.now() };
    return { ready: r, go: this.nextGo, leftMs: this.nextAt ? this.nextAt.at - Date.now() : null };
  }
  private setNextReady(on: boolean) {
    this.conn.send(on ? { t: 'act', action: { type: 'nextRound' } } : { t: 'ready', ready: false });
  }
  sendRack(r: RackLayout) {
    // eklenti (§39 A, arka ray) yalnız doluysa gider; eski sunucu bu alanı yok sayar
    this.conn.send({ t: 'rack', cols: r.cols, slots: r.slots, ...(r.step ? { step: r.step } : {}) });
  }
  onChange(fn: ChangeListener) {
    this.listeners.add(fn);
  }
  onError(fn: ErrorListener) {
    this.errorListeners.add(fn);
  }
  start() {
    /* sunucu yönetir */
  }
  hold(_ms: number) {
    /* botları sunucu bekletir */
  }
  destroy() {
    this.unsub();
    this.listeners.clear();
    this.errorListeners.clear();
  }
}
