import { CONTRACTS, CUSTOM_BASE, Contract, CustomContract, FULL_ORDER, GameLength, Requirement, RuleOrder, SHORT_ORDER, SHORT_ROUNDS, SPECIAL_ORDER, hasCift, playRank, randomContractOrder, validContractIndex } from './contracts';
import { cleanCustomContracts, contractAt } from './custom';
import { LayoffLimits, LayoffPlan, layoffRefusalMsg, planLayoff } from './layoff';
import { Message, MsgPart, msg, tilePiece } from './mesaj';
import { AddPosition, MAX_SERI_LAY, Meld, MeldKind, MeldShape, addPosition, asCift, asKind, asKut, asSeri, jokerSwapIndex, withJokerSwapped, withTile, MELD_NAMES, meldKinds, meldProblem } from './melds';
import { type Rand, mulberry32, secureInt, secureRand, shuffle } from './rng';
import { Color, Tile, createTileSet, sayiLi, tileName, tilePenalty } from './tiles';
import type { MasaId } from './match';
import { BackId, FeltId, FrameId, RackId, TileId, cleanBackId, cleanFeltId, cleanFrameId, cleanRackId, cleanTileId } from './cosmetics';
import { possessive } from './nametext';

export const SEATS = 4;
export const HAND_SIZE = 14;
export const FINISH_BONUS = -50;
/** Rakibin perindeki okeyi alınan oyuncuya yazılan ceza. */
export const OKEY_SWAP_PENALTY = 50;
/** İşlek taşı (okeyin yerine geçebilecek taşı) yere atan oyuncuya yazılan ceza. */
export const ISLEK_PENALTY = 50;
/** El bittiğinde elinde okey kalan oyuncuya okey başına yazılan ek ceza (taş değeri 25'e ek). */
export const OKEY_HELD_PENALTY = 50;
/**
 * Bir sırada aynı serinin aynı ucuna en fazla bu kadar taş işlenir (İstişare §31): 3-4-5'e 6-7 olur,
 * 8 o sırada o uca işlenemez. İki uç ayrı sayılır; okey de taş sayılır; küt ve okey alma etkilenmez.
 */
export const LAYOFF_END_LIMIT = 2;

export type GameMode = 'solo' | 'team';
export type Phase = 'draw' | 'claim' | 'action' | 'roundOver' | 'gameOver';
export type FinishType = 'normal' | 'okey' | 'ciftOkey';

export const FINISH_NAMES: Record<FinishType, string> = {
  normal: 'Normal bitiş',
  okey: 'Okeyle bitiş',
  ciftOkey: 'Çift okeyle bitiş',
};
export const FINISH_MULT: Record<FinishType, number> = { normal: 1, okey: 2, ciftOkey: 4 };

/** Oyun içi profil kartında görünen özet (oyuncunun cihazından; yalnız gösterim). */
export interface PlayerCard {
  level: number;
  badges: number;
  games: number;
  wins: number;
  /** Herkesin gördüğü ıstaka (K11; yoksa Ceviz). */
  rack?: RackId;
  /** Herkesin gördüğü avatar çerçevesi (K11, §37 B5; yoksa Sade). */
  frame?: FrameId;
  /** Profilde gösterilen taş yüzü, taş arkası ve çuha. Eski istemcinin kartında ve botlarda yok. */
  tile?: TileId;
  back?: BackId;
  felt?: FeltId;
}

/** Ağdan gelen kartı temizler (geçersizse yok sayılır). */
export function cleanCard(c: unknown): PlayerCard | undefined {
  if (!c || typeof c !== 'object') return undefined;
  const o = c as Record<string, unknown>;
  const n = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
  const card: PlayerCard = { level: Math.max(1, n(o.level, 999)), badges: n(o.badges, 999), games: n(o.games, 1e6), wins: n(o.wins, 1e6) };
  // K11: yalnız katalogdaki kimlikler; bilinmeyen değer düşer (eski kartta alan hiç yok)
  const rack = cleanRackId(o.rack);
  const frame = cleanFrameId(o.frame);
  if (rack) card.rack = rack;
  if (frame) card.frame = frame;
  const tile = cleanTileId(o.tile);
  const back = cleanBackId(o.back);
  const felt = cleanFeltId(o.felt);
  if (tile) card.tile = tile;
  if (back) card.back = back;
  if (felt) card.felt = felt;
  return card;
}

export interface PlayerState {
  seat: number;
  name: string;
  isBot: boolean;
  /** Profil avatarı (emoji) ve rengi — sadece görünüm. */
  avatar?: string;
  color?: number;
  /** Profil kartı (bot ise yok). */
  card?: PlayerCard;
  /** Oyunun yapımcısı (§64): yalnız sunucu yazar (hesap OWNER_IDS ile doğrulandı). */
  owner?: boolean;
  /** Çift okey rozetinin bittiği an (yalnız sunucu yazar); geçtiyse gösterilmez. Botlarla oyunda yok. */
  ciftOkey?: number;
  /** Rozet Çift Eli'nde kazanıldı (mor çerçeve): bu an geçene kadar (yalnız sunucu yazar). */
  ciftOkeyMor?: number;
  /** Galibiyet serisi ve en yüksek seri (seri.ts; yalnız sunucu yazar, 0 ise yok). Botlarla oyunda yok. */
  seri?: number;
  enSeri?: number;
  hand: Tile[];
  /** Bu elin kuralı açıldı mı (kural kilidi). */
  opened: boolean;
  /** Kural bu sırada mı açıldı (bu sırada işleme yapılamaz). */
  openedThisTurn: boolean;
  discards: Tile[];
  /** Toplam puan. Takım modunda iki takım arkadaşında aynı (takım puanı). */
  score: number;
}

export interface PendingDiscard {
  tile: Tile;
  from: number;
  /** Çift Eli: "çifti bende" sorusuna hayır diyen; yan taş isteğinde ona tekrar sorulmaz. */
  declined?: number;
}

export interface ClaimState {
  tile: Tile;
  from: number;
  /** Sırayla sorulacak oyuncular (sıra yönüne göre en yakın önce). */
  queue: number[];
  /**
   * Çift Eli'nde "çifti bende": atılan taşın eşi elinde olan oyuncuya, sıradakinden önce
   * sorulur. Alırsa yan taş + ortadan 1 taş onundur; almazsa sıradaki normal oynar.
   */
  pair?: boolean;
}

/** Çift Eli'nde açmak için gereken en az çift sayısı. */
export const CIFT_OPEN_PAIRS = 5;

/**
 * Ortada bu kadar ya da daha az taş kalınca yan taş isteği (ve Çift Eli'nde "çifti bende") kapanır:
 * sırası gelen yandan alır ya da ortadan çeker, başka kimseye sorulmaz (İstişare §26 C1).
 */
export const CLAIM_CLOSED_AT = 5;

/** Ortadaki taş sayısına göre istek açık mı. */
export function claimsOpen(deckLength: number): boolean {
  return deckLength > CLAIM_CLOSED_AT;
}

/** El içinde yazılan cezalar, türüne göre (koltuk bazında, çarpansız). */
export interface PenaltyParts {
  /** İşlek atma cezaları. */
  islek: number[];
  /** Perindeki okeyi alınma (okey çaldırma) cezaları. */
  okeyTaken: number[];
}

export interface ExtraParts extends PenaltyParts {
  /** El sonunda elde kalan okey. Çift Eli'nde hep 0: orada `penalties` içindedir (bkz. `RoundResult.held`). */
  okeyHeld: number[];
}

export interface RoundResult {
  roundIndex: number;
  contractName: string;
  winner: number | null;
  finishType: FinishType | null;
  multiplier: number;
  /** Çift Eli miydi (çarpan ayrıca ×2). */
  ciftEli?: boolean;
  /** Özel el miydi (§82): sıralamaya, istatistiğe, rozete, göreve ve pass'e yazılmaz. Çarpanı ×1'dir. */
  custom?: boolean;
  /**
   * Çarpana giren ceza: elde kalan taşların toplamı. Çift Eli'nde elde kalan okeyin +50'si de buradadır
   * (puan = penalties × multiplier + extras; eski istemci de aynı hesabı gösterir).
   */
  penalties: number[];
  /** Çift Eli'nde `penalties` içindeki okey cezası payı (yalnız varsa; hesabı ayrı yazmak için). */
  held?: number[];
  /** Okeyi alınma / işlek atma gibi el içinde yazılan ek cezalar (koltuk bazında, çarpansız). Çift Eli dışında elde kalan okey de. */
  extras: number[];
  /**
   * `extras` toplamının dökümü (yalnız gösterim; puan hesabına girmez). Üçünün toplamı her koltukta `extras`'a eşittir.
   * Ek ceza yoksa ya da döküm bilinmiyorsa (eski kayıt, eski sunucu) alan yoktur: o zaman yalnız `extras` yazılır.
   */
  extraParts?: ExtraParts;
  /** Bu elde her koltuğa yazılan puan. */
  deltas: number[];
}

export interface GameState {
  mode: GameMode;
  seed: number;
  jokerCount: number;
  /** Kural sırası: klasik (1→15) ya da rastgele. */
  ruleOrder: RuleOrder;
  /** Oyun uzunluğu (kısa 5 el / tam 15 el). Eski kayıtlarda yok → tam. */
  length?: GameLength;
  /** Her elin kuralı (CONTRACTS indeksleri; özel el CUSTOM_BASE + customContracts dizini), roundIndex ile okunur. */
  contractOrder: number[];
  /** Özel el tanımları (§82). Eski kayıtlarda ve hazır kurallı oyunlarda yok. */
  customContracts?: CustomContract[];
  firstRound: number;
  lastRound: number;
  roundIndex: number;
  players: PlayerState[];
  deck: Tile[];
  melds: Meld[];
  starter: number;
  current: number;
  phase: Phase;
  /** Başlayanın 15. taşı — herkese gösterilir. */
  extraTile: Tile | null;
  /** Az önce atılan, sıradakinin alabileceği yan taş. */
  pendingDiscard: PendingDiscard | null;
  /** Bu tur yandan alınan taş: aynı tur yana geri atılamaz (kural, ceza değil). */
  /** Bu sırada yandan alınan taş: o taş ve aynı renk-sayıdaki eşi bu sıra yana atılamaz (N15). */
  sideTaken?: { seat: number; tileId: number; color?: Color | null; value?: number } | null;
  /** Bu sırada dizilen perler (dizildiği sırada seri 5 taştan uzatılamaz). */
  laidThisTurn?: number[];
  /**
   * Bu sırada serilere işlenen taş sayısı, per ve uç başına (anahtar "perId:start" / "perId:end").
   * Sıra başında sıfırlanır; aynı uca LAYOFF_END_LIMIT taştan fazlası işlenemez (§31). Eski kayıtlarda yok.
   */
  addsThisTurn?: Record<string, number>;
  claim: ClaimState | null;
  /** Sıra başında eldeki okey sayısı (çift okey bitişi için). */
  turnJokers: number;
  /** Bu el içinde yazılan ek cezalar (okeyi alınma, işlek atma). */
  extraPenalties: number[];
  /** extraPenalties'in türlerine göre dökümü. Eski kayıtta süren elde yoktur; sonraki elde başlar. */
  penaltyParts?: PenaltyParts;
  /** Eli bitiren son taş(lar): yana değil ortaya vurulur (çift okeyde iki okey). */
  finishTiles: Tile[];
  history: RoundResult[];
  log: GameEvent[];
  /** Online masanın görünümü. Oyun başında oda yazar, oyun bitene dek değişmez; botlarla ve internetsiz oyunda yoktur. */
  masa?: MasaGorunumu;
}

/** cuha: arkadaş odasında oyunu başlatan kurucunun masası · seviye: Maç Ara'da masanın seviyesi. */
export interface MasaGorunumu {
  cuha?: FeltId;
  seviye?: MasaId;
}

export type Action =
  | { type: 'drawDeck' }
  | { type: 'takeDiscard' }
  | { type: 'claim'; want: boolean }
  /**
   * kinds: grup başına oyuncunun seçtiği tür (okeyli per hem küt hem seri olabiliyorsa); null / yoksa olağan yorum:
   * açılışta kuralın istediği, sonra önce seri. Tür dizilince sabittir.
   * placed: gruplardaki taş sırası oyuncunun dizdiği sıradır; serinin ucundaki okey konduğu yanda kalır (bkz. asSeri).
   * Yoksa (bot, eski istemci) okey önce sona gider. Eski sunucu alanı yok sayar.
   */
  | { type: 'lay'; melds: number[][]; kinds?: (MeldKind | null)[]; placed?: boolean }
  /** at: okey serinin iki ucuna da gidebiliyorsa hangi uca (başa/sona). */
  | { type: 'addToMeld'; tileId: number; meldId: number; at?: 'start' | 'end' }
  /** Yerdeki perde okeyin tuttuğu taşı koyup okeyi almak. */
  | { type: 'swapJoker'; tileId: number; meldId: number }
  | { type: 'discard'; tileId: number }
  /** Elde sadece iki okey kaldıysa ikisini birden ortaya vurup "çift okey" ile bitmek. */
  | { type: 'finishDoubleOkey' }
  | { type: 'nextRound' };

export type GameEventType =
  | 'roundStart'
  | 'drawDeck'
  | 'takeDiscard'
  /** Sıradaki yan taşı almadı; istek sırası diğerlerine geçer, ardından ortadan çeker. */
  | 'pass'
  | 'claim'
  | 'open'
  | 'lay'
  | 'addToMeld'
  | 'swapJoker'
  | 'islek'
  | 'okeyHeld'
  | 'discard'
  | 'roundEnd'
  | 'gameEnd';

export interface GameEvent {
  type: GameEventType;
  seat: number;
  text: string;
  tile?: Tile;
  /** Olaydan etkilenen diğer oyuncu (ör. okeyi alınan). */
  target?: number;
  /** Çift Eli'nde "çifti bende" ile alındı. */
  pair?: boolean;
}

export type ActResult = { ok: true; events: GameEvent[] } | { ok: false; error: string; parts?: MsgPart[] };

/** Kural dışı hamle. Nedende taş geçiyorsa parçalı biçimi de taşınır (mesaj.ts). */
export class RuleError extends Error {
  readonly parts?: MsgPart[];
  constructor(m: string | { text: string; parts?: MsgPart[] }) {
    super(typeof m === 'string' ? m : m.text);
    if (typeof m !== 'string') this.parts = m.parts;
  }
}

/** Açılış kuralı tutmadı; elin örneği varsa taşları ayrı parça olarak da taşır. */
function contractMissed(c: Contract): { text: string; parts?: MsgPart[] } {
  const head = `Bu taşlar kuralı açmıyor: ${c.name}. `;
  const tail = ' (fazlalık taş o sırada inemez)';
  const [first, ...rest] = c.descriptionParts ?? [];
  // örnek hep yazıyla başlar ve biter: baş ve son bitişik yazıya eklenir
  const parts = typeof first === 'string' ? [head + first, ...rest.slice(0, -1), `${rest[rest.length - 1]}${tail}`] : undefined;
  return { text: `${head}${c.description}${tail}`, ...(parts ? { parts } : {}) };
}

export interface GameOptions {
  mode?: GameMode;
  names?: string[];
  bots?: boolean[];
  /** Koltuk başına avatar/renk (görünüm). */
  profiles?: { avatar?: string; color?: number; card?: PlayerCard; owner?: boolean; ciftOkey?: number; ciftOkeyMor?: number; seri?: number; enSeri?: number }[];
  seed?: number;
  /** Online oda: karma ve kural sırası kriptografik rastgelelik kullanır (`seed` yok sayılır). */
  secure?: boolean;
  jokerCount?: number;
  /** İlk oynanacak el (0 tabanlı) — deneme için ör. 9 = Elden Bitme. */
  startRound?: number;
  /** Oda kurucusunun seçtiği eller (kural sıra numaraları, bu sırayla oynanır). */
  customOrder?: number[];
  /** Sabit el sırası (tekrar edebilir; ör. 4 kez Elden Bitme). Sunucu verir, oyuncudan gelmez. */
  fixedOrder?: number[];
  /** Özel el tanımları (§82); customOrder / fixedOrder içinde CUSTOM_BASE + i ile anılır. Geçersizse hepsi yok sayılır. */
  customContracts?: CustomContract[];
  /** Son oynanacak el (0 tabanlı, dahil). */
  endRound?: number;
  /** 'random': her elin kuralı oranlarla rastgele seçilir. */
  ruleOrder?: RuleOrder;
  /** 'short': 5 el (mobilde kısa oturum) · 'full': 15 el. */
  length?: GameLength;
}

export function teamOf(seat: number): number {
  return seat % 2;
}

/** Ek cezaların dökümü; ek ceza yoksa ya da parçalar toplamı tutmuyorsa yok (yanlış döküm göstermektense hiç gösterme). */
function extraPartsOf(extras: readonly number[], parts: PenaltyParts | undefined, okeyHeld: readonly number[]): ExtraParts | null {
  if (!parts || !extras.some((x) => x)) return null;
  if (extras.some((x, i) => x !== parts.islek[i] + parts.okeyTaken[i] + okeyHeld[i])) return null;
  return { islek: parts.islek.slice(), okeyTaken: parts.okeyTaken.slice(), okeyHeld: okeyHeld.slice() };
}

/** Oyun sırasında gösterilecek puan (Game.liveScore); istemci görünüm durumunda da çalışır. */
export function liveScore(s: Pick<GameState, 'players' | 'extraPenalties' | 'phase' | 'mode'>, seat: number): number {
  const base = s.players[seat].score;
  if (s.phase === 'roundOver' || s.phase === 'gameOver' || !s.extraPenalties) return base;
  const ex = s.extraPenalties;
  const pending = s.mode === 'team' ? ex.reduce((a, v, i) => a + (teamOf(i) === teamOf(seat) ? v : 0), 0) : ex[seat];
  return base + (pending || 0);
}

/** Bu oyunda özel el var mı (§82): varsa oyun sıralamaya, KP potuna, pass'e, istatistiğe yazılmaz. */
export function isCustomGame(s: Pick<GameState, 'contractOrder'>): boolean {
  return s.contractOrder.some((i) => i >= CUSTOM_BASE);
}

/** Durumdaki bir elin kuralı (özel el dahil). Bilinmeyen numara (bozuk kayıt) ilk hazır kurala düşer. */
export function contractOf(s: Pick<GameState, 'contractOrder' | 'customContracts'>, roundIndex: number): Contract {
  return contractAt(s.contractOrder[roundIndex], s.customContracts) ?? CONTRACTS[0];
}

/** Açılış grupları kontratı sağlıyor mu? Sağlıyorsa her grubun yorumunu döndürür. İki taşlık grup çift olarak okunur. kinds: grup başına istenen tür · placed: bkz. asSeri. */
export function matchContract(groups: Tile[][], reqs: readonly Requirement[], kinds?: readonly (MeldKind | null | undefined)[], placed = false): MeldShape[] | null {
  const options = groups.map((g, i) => [asKut(g), asSeri(g, placed), asCift(g)].filter((x): x is MeldShape => x !== null && (!kinds?.[i] || kinds[i] === x.kind)));
  if (options.some((o) => o.length === 0)) return null;
  const chosen: (MeldShape | null)[] = groups.map(() => null);
  const rec = (ri: number): boolean => {
    if (ri === reqs.length) return true;
    const r = reqs[ri];
    for (let gi = 0; gi < groups.length; gi++) {
      if (chosen[gi]) continue;
      const sh = options[gi].find((o) => o.kind === r.kind && o.tiles.length === r.size);
      if (!sh) continue;
      chosen[gi] = sh;
      if (rec(ri + 1)) return true;
      chosen[gi] = null;
    }
    return false;
  };
  if (!rec(0)) return null;
  return groups.map((_, i) => chosen[i] ?? options[i][0]);
}

/**
 * Dizilecek grupların her biri için seçilebilir türler (ekran, birden çoksa oyuncuya sorar; sonuç `lay`ın `kinds`ı).
 * Açılışta yalnız kuralı sağlayan türler döner: kural tek tür istiyorsa seçenek de tektir. İlk öğe, seçilmezse alacağı
 * türdür. kinds: şimdiye dek seçilenler; birinin seçimi ötekini belirleyebilir (küt + seri isteyen kuralda iki okeyli
 * grup). Gruplar dizilemiyorsa (kural sağlanmıyor, per değil) o grubun listesi boştur.
 */
export function layKindChoices(groups: Tile[][], contract: Pick<Contract, 'mode' | 'reqs'>, opened: boolean, kinds: readonly (MeldKind | null | undefined)[] = []): MeldKind[][] {
  if (contract.mode === 'normal' && !opened) {
    if (groups.length !== contract.reqs.length) return groups.map(() => []);
    const usual = matchContract(groups, contract.reqs, kinds);
    if (!usual) return groups.map(() => []);
    return groups.map((g, i) => {
      const other = meldKinds(g).filter((k) => k !== usual[i].kind && (!kinds[i] || kinds[i] === k));
      return [usual[i].kind, ...other.filter((k) => matchContract(groups, contract.reqs, groups.map((_, n) => (n === i ? k : kinds[n]))))];
    });
  }
  if (contract.mode === 'ciftEli' && !opened) return groups.map((g) => (asCift(g) ? ['cift'] : []));
  return groups.map((g, i) => meldKinds(g, contract.mode === 'ciftEli' || hasCift(contract)).filter((k) => !kinds[i] || kinds[i] === k));
}

/**
 * Taş bu pere şimdi işlenebilirse hangi uca gider (yoksa null). İşlek olmaktan farklıdır: §21 (bu sırada
 * dizilmiş 5'li seri) ve §31 (aynı uca bu sırada 2 taş) sınırlarına uyar.
 * used: bu sırada o uca işlenmiş taş sayısı · fresh: per bu sırada mı dizildi.
 * prefer verilmezse okey dolu uçtan diğer uca kayabilir; verilirse yalnız o uç denenir.
 */
export function layOffSpot(meld: MeldShape, tile: Tile, used: (at: AddPosition) => number, fresh: boolean, prefer?: AddPosition): AddPosition | null {
  if (fresh && meld.kind === 'seri' && meld.tiles.length >= MAX_SERI_LAY) return null;
  const pos = addPosition(meld, tile, prefer);
  if (!pos) return null;
  if (meld.kind !== 'seri' || used(pos) < LAYOFF_END_LIMIT) return pos;
  if (tile.joker && !prefer) {
    const other: AddPosition = pos === 'end' ? 'start' : 'end';
    if (addPosition(meld, tile, other) === other && used(other) < LAYOFF_END_LIMIT) return other;
  }
  return null;
}

/** Aynı uca sınırı aşan işleme için hata metni (§31 K6). */
export const LAYOFF_LIMIT_ERROR = `Bu serinin bu ucuna bu sırada ${LAYOFF_END_LIMIT} taş işledin. Üçüncüyü başka pere ya da sonraki sıranda işle, ya da ayrı per diz.`;

export class Game {
  state: GameState;
  private rand: Rand;
  private nextMeldId = 1;

  /**
   * Sadece okumak için: sunucudan gelen görünümden (viewFor) bir Game kabuğu kurar.
   * contract, canAddToMelds, isIslek gibi sorgular çalışır; act() kullanılmamalıdır.
   */
  static fromState(state: GameState): Game {
    const g = Object.create(Game.prototype) as Game;
    g.state = state;
    return g;
  }

  /**
   * Kaydedilmiş bir yerel oyunu sürdürür (uygulama kapanıp açılınca). Süren el aynen devam eder
   * (deste durumda kayıtlı); sonraki ellerin dağıtımı yeni bir tohumla, online odada (`secure`)
   * kriptografik rastgelelikle yapılır.
   */
  static restore(state: GameState, secure = false): Game {
    const g = Object.create(Game.prototype) as Game;
    g.state = state;
    g.rand = secure ? secureRand : mulberry32(Math.floor(Math.random() * 2 ** 31));
    g.nextMeldId = state.melds.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    return g;
  }

  constructor(opts: GameOptions = {}) {
    // online: `seed` yalnız bot kararlarının zarıdır, dağıtımla ilgisi yoktur
    const seed = opts.secure ? secureInt(2 ** 31) : (opts.seed ?? Math.floor(Math.random() * 2 ** 31));
    this.rand = opts.secure ? secureRand : mulberry32(seed);
    const names = opts.names ?? ['Sen', 'Bot 1', 'Bot 2', 'Bot 3'];
    const bots = opts.bots ?? [false, true, true, true];
    const short = opts.length === 'short';
    const special = opts.length === 'special';
    const customs = cleanCustomContracts(opts.customContracts) ?? [];
    const fixed = opts.fixedOrder?.filter((i) => validContractIndex(i, customs.length));
    const custom = fixed?.length ? fixed : cleanContractList(opts.customOrder, customs.length);
    // Özel eller ve seçili eller her zaman sırayla oynanır (rastgele seçilmez).
    const order = custom
      ? custom
      : special
      ? SPECIAL_ORDER.slice()
      : opts.ruleOrder === 'random'
        ? randomContractOrder(this.rand, short ? SHORT_ROUNDS : CONTRACTS.length)
        : short
          ? SHORT_ORDER.slice()
          : FULL_ORDER.slice();
    const firstRound = Math.max(0, Math.min(opts.startRound ?? 0, order.length - 1));
    const lastRound = Math.max(firstRound, Math.min(opts.endRound ?? order.length - 1, order.length - 1));
    this.state = {
      mode: opts.mode ?? 'solo',
      seed,
      jokerCount: opts.jokerCount ?? 2,
      ruleOrder: special || custom ? 'classic' : (opts.ruleOrder ?? 'classic'),
      length: short ? 'short' : special ? 'special' : 'full',
      contractOrder: order,
      // yalnız gerçekten oynanan özel el varsa yazılır (hazır kurallı oyunun durumu eskisiyle aynı kalır)
      ...(order.some((i) => i >= CUSTOM_BASE) ? { customContracts: customs } : {}),
      firstRound,
      lastRound,
      roundIndex: firstRound,
      players: names.slice(0, SEATS).map((name, seat) => ({
        seat,
        name,
        isBot: bots[seat] ?? true,
        avatar: opts.profiles?.[seat]?.avatar,
        color: opts.profiles?.[seat]?.color,
        card: opts.profiles?.[seat]?.card,
        ...(opts.profiles?.[seat]?.owner ? { owner: true } : {}),
        ...(opts.profiles?.[seat]?.ciftOkey ? { ciftOkey: opts.profiles[seat].ciftOkey } : {}),
        ...(opts.profiles?.[seat]?.ciftOkey && opts.profiles[seat].ciftOkeyMor ? { ciftOkeyMor: opts.profiles[seat].ciftOkeyMor } : {}),
        ...(opts.profiles?.[seat]?.seri ? { seri: opts.profiles[seat].seri } : {}),
        ...(opts.profiles?.[seat]?.enSeri ? { enSeri: opts.profiles[seat].enSeri } : {}),
        hand: [],
        opened: false,
        openedThisTurn: false,
        discards: [],
        score: 0,
      })),
      deck: [],
      melds: [],
      starter: 0,
      current: 0,
      phase: 'action',
      extraTile: null,
      pendingDiscard: null,
      claim: null,
      turnJokers: 0,
      extraPenalties: [0, 0, 0, 0],
      finishTiles: [],
      history: [],
      log: [],
    };
    this.state.log.push(...this.startRound());
  }

  get contract(): Contract {
    return contractOf(this.state, this.state.roundIndex);
  }

  get roundNumber(): number {
    return this.state.roundIndex - this.state.firstRound + 1;
  }

  get totalRounds(): number {
    return this.state.lastRound - this.state.firstRound + 1;
  }

  act(seat: number, action: Action): ActResult {
    try {
      const events = this.apply(seat, action);
      this.state.log.push(...events);
      if (this.state.log.length > 60) this.state.log.splice(0, this.state.log.length - 60);
      return { ok: true, events };
    } catch (e) {
      if (e instanceof RuleError) return { ok: false, error: e.message, ...(e.parts ? { parts: e.parts } : {}) };
      throw e;
    }
  }

  /**
   * İşlek taş: yerdeki herhangi bir pere işlenebilen (uca eklenebilen) ya da bir
   * perdeki okeyin yerine geçebilen taş. Atan +50 ceza yer.
   * Ceza içindir, "şimdi işlenebilir mi" değildir: aynı uca bu sırada 2 taş işlendiği için o sırada
   * işlenemeyen taş da işlektir (§31 K4). Şimdi işlenebilirliği addSpot söyler.
   */
  isIslek(tile: Tile): boolean {
    // bu sırada dizilmiş dolu (5'li) seriye o sırada işlenemez: ona uyan taş işlek sayılmaz
    return !tile.joker && this.state.melds.some((m) => jokerSwapIndex(m, tile) !== null || (addPosition(m, tile) !== null && !this.freshFullSeri(m)));
  }

  /** Bu sırada dizilmiş ve 5 taşa ulaşmış seri: o sırada daha uzatılamaz. */
  freshFullSeri(m: Meld): boolean {
    return m.kind === 'seri' && m.tiles.length >= MAX_SERI_LAY && !!this.state.laidThisTurn?.includes(m.id);
  }

  /** Bu sırada bu perin bu ucuna işlenmiş taş sayısı (§31). */
  addsAt(meldId: number, at: AddPosition): number {
    const n = this.state.addsThisTurn?.[`${meldId}:${at}`];
    return typeof n === 'number' && Number.isFinite(n) ? n : 0;
  }

  /**
   * Taş bu pere şimdi (bu sırada) işlenebilirse gideceği uç, yoksa null. §21 ve §31 sınırlarına uyar;
   * botlar ve ipuçları işleme kararını bununla verir (işlek cezası için isIslek).
   */
  addSpot(m: Meld, tile: Tile, prefer?: AddPosition): AddPosition | null {
    return layOffSpot(m, tile, (at) => this.addsAt(m.id, at), !!this.state.laidThisTurn?.includes(m.id), prefer);
  }

  /** Bu perin bu sıradaki işleme sınırları (§21, §31): planLayoff / layoffRefusal için. */
  layoffLimits(m: Meld): LayoffLimits {
    return { used: { start: this.addsAt(m.id, 'start'), end: this.addsAt(m.id, 'end') }, fresh: !!this.state.laidThisTurn?.includes(m.id) };
  }

  /**
   * Oyuncunun elindeki bu taşları AYNI pere tek seferde işleme planı (N43): okey değişimi ile eklemeyi doğru
   * sırada birleştirir, seçim sırasından bağımsızdır, bu sıranın sınırlarına uyar. Per yoksa null.
   * Adımlar sırayla `swapJoker` / `addToMeld` (at ile) hamlesi olarak oynanır.
   */
  planLayoff(seat: number, tileIds: readonly number[], meldId: number): LayoffPlan<Meld> | null {
    const m = this.state.melds.find((x) => x.id === meldId);
    if (!m) return null;
    const hand = this.state.players[seat].hand;
    const ids = new Set(tileIds);
    return planLayoff(m, hand.filter((t) => ids.has(t.id)), this.layoffLimits(m));
  }

  /** Taş bu pere şimdi neden işlenemiyor (işlenebiliyorsa null); oyuncuya gösterilecek metin. */
  layoffRefusal(tile: Tile, m: Meld): string | null {
    return this.layoffRefusalMsg(tile, m)?.text ?? null;
  }

  /** Aynı neden, taşları ayrı parça olarak da verir (`parts`): ekran taş resmi çizer. */
  layoffRefusalMsg(tile: Tile, m: Meld): Message | null {
    return layoffRefusalMsg(m, tile, this.layoffLimits(m));
  }

  /**
   * Bu taş şimdi yana atılamıyorsa nedeni, atılabiliyorsa null. Son taş ortaya vurulur, ona engel yok.
   * - Yandan alınan taş ve aynı renk-sayıdaki eşi bu sıra atılamaz (N15).
   * - Okey yana atılamaz (N19); okeyle bitiş son taşla olur.
   * Elde atılabilecek başka taş kalmadıysa (ör. elde yalnız okeyler) engel kalkar: oyun kilitlenmez.
   */
  discardBlock(seat: number, tile: Tile): string | null {
    const hand = this.state.players[seat].hand;
    if (hand.length <= 1) return null;
    const why = this.discardRule(seat, tile);
    if (!why) return null;
    return hand.some((t) => !this.discardRule(seat, t)) ? why : null;
  }

  /** Yana atılabilecek taşlar (bot ve sunucunun süre dolunca attığı taş bunu kullanır). */
  legalDiscards(seat: number): Tile[] {
    return this.state.players[seat].hand.filter((t) => !this.discardBlock(seat, t));
  }

  private discardRule(seat: number, tile: Tile): string | null {
    const st = this.state.sideTaken;
    if (st && st.seat === seat) {
      const same = tile.id === st.tileId;
      const twin = !tile.joker && st.value !== undefined && tile.color === st.color && tile.value === st.value;
      if (same) return 'Yandan aldığın taşı bu sırada geri atamazsın; başka bir taş at.';
      if (twin) return 'Yandan aldığın taşın eşini bu sırada atamazsın; başka bir taş at.';
    }
    if (tile.joker) return 'Okey yana atılamaz: elindeki okeyi atmaya çalışıyorsun.';
    return null;
  }

  /**
   * Oyun sırasında gösterilecek puan: el bitmeden yazılan cezalar (işlek, okeyi alınan) dahil (N6).
   * El sonunda bu cezalar zaten puana eklendiği için yeniden eklenmez. Takım modunda takımın toplamı.
   */
  liveScore(seat: number): number {
    return liveScore(this.state, seat);
  }

  /** Bu taş yerdeki bir perde okeyin yerine geçebilir mi? */
  canSwapJoker(tile: Tile): boolean {
    return !tile.joker && this.state.melds.some((m) => jokerSwapIndex(m, tile) !== null);
  }

  /** Okeyi alınınca ceza yazılacak mı? (rakibin peri ise evet; kendi/ortağının ise hayır) */
  isOpponent(a: number, b: number): boolean {
    if (a === b) return false;
    return this.state.mode === 'solo' || teamOf(a) !== teamOf(b);
  }

  /** İşleme yapabilir mi (kural açık, açtığı sıra değil, normal el). Uç sınırı için addSpot. */
  canAddToMelds(seat: number): boolean {
    const p = this.state.players[seat];
    // Çift Eli'nde de açtıktan sonra yerdeki seri/küt perlerine işlenir
    return this.contract.mode !== 'eldenBitme' && p.opened && !p.openedThisTurn;
  }

  // ------------------------------------------------------------------

  private apply(seat: number, a: Action): GameEvent[] {
    const s = this.state;
    if (a.type === 'nextRound') {
      if (s.phase !== 'roundOver') throw new RuleError('El henüz bitmedi.');
      s.roundIndex++;
      return this.startRound();
    }
    if (s.phase === 'roundOver' || s.phase === 'gameOver') throw new RuleError('El bitti.');
    if (s.phase === 'claim') {
      if (a.type !== 'claim') throw new RuleError('Yan taş isteği bekleniyor.');
      if (s.claim!.queue[0] !== seat) throw new RuleError('İstek sırası sende değil.');
      return this.doClaim(seat, a.want);
    }
    if (a.type === 'claim') throw new RuleError('Şu an istek yapılamaz.');
    if (seat !== s.current) throw new RuleError('Sıra sende değil.');

    if (s.phase === 'draw') {
      if (a.type === 'drawDeck') return this.doDrawDeck(seat);
      if (a.type === 'takeDiscard') return this.doTakeDiscard(seat);
      throw new RuleError('Önce ortadan çek ya da yan taşı al.');
    }
    // Son taş: işlek olsa da pere işlenmez, okeyle değiştirilmez — ortaya vurulur ve el biter.
    const me = s.players[seat];
    if ((a.type === 'addToMeld' || a.type === 'swapJoker') && me.opened && me.hand.length === 1 && me.hand[0].id === a.tileId) return this.doDiscard(seat, a.tileId);
    switch (a.type) {
      case 'lay':
        return this.doLay(seat, a.melds, a.kinds, a.placed === true);
      case 'swapJoker':
        return this.doSwapJoker(seat, a.tileId, a.meldId);
      case 'addToMeld':
        return this.doAddToMeld(seat, a.tileId, a.meldId, a.at);
      case 'discard':
        return this.doDiscard(seat, a.tileId);
      case 'finishDoubleOkey':
        return this.doFinishDoubleOkey(seat);
      default:
        throw new RuleError('Taş çekme zamanı değil.');
    }
  }

  private startRound(): GameEvent[] {
    const s = this.state;
    s.deck = shuffle(createTileSet(s.jokerCount), this.rand);
    s.starter = (s.roundIndex - s.firstRound) % SEATS;
    for (const p of s.players) {
      p.hand = [];
      p.opened = false;
      p.openedThisTurn = false;
      p.discards = [];
    }
    for (let i = 0; i < HAND_SIZE; i++) for (const p of s.players) p.hand.push(s.deck.pop()!);
    const extra = s.deck.pop()!;
    s.players[s.starter].hand.push(extra);
    s.extraTile = extra;
    s.melds = [];
    s.extraPenalties = [0, 0, 0, 0];
    s.penaltyParts = { islek: [0, 0, 0, 0], okeyTaken: [0, 0, 0, 0] };
    s.finishTiles = [];
    s.pendingDiscard = null;
    s.sideTaken = null;
    s.claim = null;
    s.current = s.starter;
    this.enterAction(s.starter);
    const starter = s.players[s.starter];
    return [
      {
        type: 'roundStart',
        seat: s.starter,
        tile: extra,
        text: `El ${this.roundNumber}: ${this.contract.name}. Başlayan ${starter.name}, fazlalık taşı ${tileName(extra)}.`,
      },
    ];
  }

  private enterAction(seat: number) {
    const s = this.state;
    s.phase = 'action';
    s.players[seat].openedThisTurn = false;
    s.laidThisTurn = [];
    s.addsThisTurn = {};
    s.turnJokers = s.players[seat].hand.filter((t) => t.joker).length;
  }

  /**
   * Ortadan çekme. Sıradaki yan taşı almıyorsa önce diğerlerine sorulur (isteyen yan taş +
   * ortadaki üst taşı alır, bu yüzden ortadaki taş değişir); istek bitince sıradaki ortadan çeker.
   */
  private doDrawDeck(seat: number): GameEvent[] {
    const s = this.state;
    if (!s.deck.length) throw new RuleError('Ortada taş kalmadı.');
    const pd = s.pendingDiscard;
    s.pendingDiscard = null;
    // istek yalnız ortada 5ten fazla taş varken (son 5 taşta kapanır; §26 C1)
    if (pd && claimsOpen(s.deck.length)) {
      const queue: number[] = [];
      for (let k = 1; k < SEATS; k++) {
        const q = (seat + k) % SEATS;
        if (q !== pd.from && q !== pd.declined) queue.push(q);
      }
      if (queue.length) {
        s.claim = { tile: pd.tile, from: pd.from, queue };
        s.phase = 'claim';
        return [{ type: 'pass', seat, tile: pd.tile, text: `${s.players[seat].name} yan taşı almadı.` }];
      }
    }
    return this.drawFor(seat);
  }

  private drawFor(seat: number): GameEvent[] {
    const s = this.state;
    const p = s.players[seat];
    const tile = s.deck.pop();
    if (tile) p.hand.push(tile);
    this.enterAction(seat);
    return [{ type: 'drawDeck', seat, text: `${p.name} ortadan çekti.` }];
  }

  private takeFromDiscards(pd: PendingDiscard) {
    const pile = this.state.players[pd.from].discards;
    const idx = pile.lastIndexOf(pd.tile);
    if (idx >= 0) pile.splice(idx, 1);
  }

  private doTakeDiscard(seat: number): GameEvent[] {
    const s = this.state;
    const pd = s.pendingDiscard;
    if (!pd) throw new RuleError('Alınacak yan taş yok.');
    this.takeFromDiscards(pd);
    s.players[seat].hand.push(pd.tile);
    s.pendingDiscard = null;
    s.sideTaken = { seat, tileId: pd.tile.id, color: pd.tile.color, value: pd.tile.value };
    this.enterAction(seat);
    return [
      { type: 'takeDiscard', seat, tile: pd.tile, text: `${s.players[seat].name} yan taşı aldı (${tileName(pd.tile)}).` },
    ];
  }

  private doClaim(seat: number, want: boolean): GameEvent[] {
    const s = this.state;
    const c = s.claim!;
    if (c.pair) return this.doPairClaim(seat, want, c);
    if (!want) {
      c.queue.shift();
      if (c.queue.length === 0) {
        s.claim = null;
        return this.drawFor(s.current);
      }
      return [];
    }
    const p = s.players[seat];
    this.takeFromDiscards({ tile: c.tile, from: c.from });
    p.hand.push(c.tile);
    const extra = s.deck.pop();
    if (extra) p.hand.push(extra);
    s.claim = null;
    return [
      {
        type: 'claim',
        seat,
        tile: c.tile,
        text: `${p.name} ${possessive(s.players[c.from].name)} taşını istedi: ${tileName(c.tile)} + ortadan 1 taş.`,
      },
      ...this.drawFor(s.current),
    ];
  }

  /** "Çifti bende" cevabı: alırsa yan taş + ortadan 1 taş; almazsa sıradaki normal oynar (yan taşı alabilir). */
  private doPairClaim(seat: number, want: boolean, c: ClaimState): GameEvent[] {
    const s = this.state;
    s.claim = null;
    s.phase = 'draw';
    if (!want) {
      s.pendingDiscard = { tile: c.tile, from: c.from, declined: seat };
      return [];
    }
    const p = s.players[seat];
    this.takeFromDiscards({ tile: c.tile, from: c.from });
    p.hand.push(c.tile);
    const extra = s.deck.pop();
    if (extra) p.hand.push(extra);
    return [
      {
        type: 'claim',
        seat,
        tile: c.tile,
        pair: true,
        text: `${p.name}: "Çifti bende!" ${tileName(c.tile)} + ortadan 1 taş aldı.`,
      },
    ];
  }

  /**
   * Çift Eli: atılan taşın eşi (aynı renk ve sayı) sıradaki dışında birindeyse ona önce sorulur.
   * Taşın yalnız bir eşi olduğu için en fazla bir kişi "çifti bende" diyebilir.
   */
  private pairHolder(tile: Tile, from: number, next: number): number | null {
    const c = this.contract;
    // Çift Eli ve çift isteyen özel el (§82: Çift Eli'nin kuralları özel elde de geçerli)
    if ((c.mode !== 'ciftEli' && !hasCift(c)) || tile.joker || !claimsOpen(this.state.deck.length)) return null;
    for (let k = 1; k < SEATS; k++) {
      const q = (from + k) % SEATS;
      if (q === next) continue;
      if (this.state.players[q].hand.some((t) => !t.joker && t.color === tile.color && t.value === tile.value)) return q;
    }
    return null;
  }

  private doLay(seat: number, groups: number[][], kinds?: (MeldKind | null)[], placed = false): GameEvent[] {
    const s = this.state;
    const p = s.players[seat];
    const c = this.contract;
    if (!groups.length || groups.some((g) => g.length === 0)) throw new RuleError('Dizilecek per yok.');
    if (kinds !== undefined && (!Array.isArray(kinds) || kinds.length !== groups.length || kinds.some((k) => k != null && k !== 'kut' && k !== 'seri' && k !== 'cift'))) throw new RuleError('Geçersiz per türü.');
    /** Seçilen türe, seçim yoksa olağan sıraya göre yorum. */
    const shapeOf = (g: Tile[], i: number, cift: boolean): MeldShape => {
      const k = kinds?.[i];
      if (k && (k !== 'cift' || cift)) {
        const sh = asKind(k, g, placed);
        if (sh) return sh;
      }
      const usual = (cift ? asCift(g) : null) ?? asSeri(g, placed) ?? asKut(g);
      if (!usual) throw new RuleError(meldProblem(g, cift));
      if (k) throw new RuleError(`Bu taşlar ${MELD_NAMES[k].toLowerCase()} olarak dizilemez.`);
      return usual;
    };
    const byId = new Map(p.hand.map((t) => [t.id, t]));
    const seen = new Set<number>();
    const tileGroups = groups.map((g) =>
      g.map((id) => {
        const t = byId.get(id);
        if (!t) throw new RuleError('Bu taş elinde değil.');
        if (seen.has(id)) throw new RuleError('Bir taş iki pere konamaz.');
        seen.add(id);
        return t;
      }),
    );
    const remaining = p.hand.length - seen.size;
    // Elde dışarıda kalan tam iki okeyse sayılmaz: onlarla "çift okey" bitişi yapılabilir.
    const leftJokersOnly = remaining === 2 && p.hand.filter((t) => !seen.has(t.id)).every((t) => t.joker);
    const tooMany = remaining > 1 && !leftJokersOnly;
    // Bitiş her zaman son taşı ortaya vurarak olur: elin tamamı yere inemez, atılacak bir taş kalmalı.
    if (remaining === 0) {
      throw new RuleError(
        c.mode === 'eldenBitme'
          ? 'Elden bitmede taşların hepsi dizilmez: 1 taş ortaya vurulur (elinde atacak bir taş kalmalı).'
          : 'Elinin hepsini yere indiremezsin: bitmek için son taşı ortaya vurman gerekir. Bir taşı elinde bırak.',
      );
    }
    let shapes: MeldShape[];

    if (c.mode === 'normal') {
      if (!p.opened) {
        // Açılış sırasında yalnızca kural yere iner; fazlalık per/taş o sırada inemez.
        if (tileGroups.length !== c.reqs.length) {
          throw new RuleError(`Açılışta sadece kural (${c.name}) yere iner; diğer perlerini sonraki sıranda dizebilirsin.`);
        }
        const m = matchContract(tileGroups, c.reqs, kinds, placed);
        if (!m && kinds && matchContract(tileGroups, c.reqs)) throw new RuleError(`Seçtiğin per türleri kuralı sağlamıyor: ${c.name}.`);
        if (!m) throw new RuleError(contractMissed(c));
        shapes = m;
      } else if (p.openedThisTurn) {
        throw new RuleError('Kuralı açtığın sırada başka per dizilmez; sonraki sıranda dizebilirsin.');
      } else {
        // çift isteyen özel elde (§82) açtıktan sonra çift de dizilir (Çift Eli'ndeki gibi)
        const cift = hasCift(c);
        shapes = tileGroups.map((g, i) => shapeOf(g, i, cift));
      }
    } else if (c.mode === 'eldenBitme') {
      if (tooMany) throw new RuleError('Elden bitmede taşlar tek seferde dizilir, yalnız 1 taş ortaya vurulur.');
      shapes = tileGroups.map((g, i) => shapeOf(g, i, false));
    } else {
      // Çift Eli: tam 5 çiftle açılır; sonraki sıralarda çift, seri ya da küt dizilebilir.
      if (p.opened && p.openedThisTurn) throw new RuleError('Açtığın sırada başka per dizilmez; sonraki sıranda dizebilirsin.');
      if (!p.opened) {
        if (tileGroups.length !== CIFT_OPEN_PAIRS) throw new RuleError(`Çift Eli tam ${CIFT_OPEN_PAIRS} çiftle açılır; diğer perlerin sonraki sıranda iner.`);
        shapes = tileGroups.map((g, i) => {
          const sh = kinds?.[i] && kinds[i] !== 'cift' ? null : asCift(g);
          if (!sh) throw new RuleError('Geçersiz çift: aynı renk ve aynı sayı olmalı.');
          return sh;
        });
      } else {
        shapes = tileGroups.map((g, i) => shapeOf(g, i, true));
      }
    }

    // seri sınırı: taşlar elden düşülmeden önce kontrol. Kural açılışında boy istekle tam eşittir
    // (matchContract); özel elde istek 6–7'li seri olabilir (§82), o yüzden açılış bu sınırdan muaftır.
    const opening = c.mode === 'normal' && !p.opened;
    if (!opening && shapes.some((sh) => sh.kind === 'seri' && sh.tiles.length > MAX_SERI_LAY)) {
      throw new RuleError(`Seri en fazla ${MAX_SERI_LAY} taşla dizilir; fazlasını ayrı per yap (ör. 5'li + 3'lü) ya da sonraki sıranda işle.`);
    }
    const wasOpened = p.opened;
    p.hand = p.hand.filter((t) => !seen.has(t.id));
    for (const sh of shapes) {
      const id = this.nextMeldId++;
      s.melds.push({ ...sh, id, owner: seat });
      (s.laidThisTurn ??= []).push(id);
    }
    const pairs = shapes.filter((sh) => sh.kind === 'cift').length;
    const desc = [...(pairs ? [`${pairs} çift`] : []), ...shapes.filter((sh) => sh.kind !== 'cift').map((sh) => `${sayiLi(sh.tiles.length)} ${MELD_NAMES[sh.kind].toLowerCase()}`)].join(', ');
    const events: GameEvent[] = [];
    if (!wasOpened) {
      p.opened = true;
      p.openedThisTurn = true;
      events.push({ type: 'open', seat, text: `${p.name} kuralı açtı! (${desc})` });
    } else {
      events.push({ type: 'lay', seat, text: `${p.name} per dizdi (${desc}).` });
    }
    if (p.hand.length === 0) events.push(...this.finishRound(seat, 'normal'));
    return events;
  }

  private doSwapJoker(seat: number, tileId: number, meldId: number): GameEvent[] {
    const s = this.state;
    const p = s.players[seat];
    if (this.contract.mode === 'eldenBitme') throw new RuleError('Bu elde okey alınmaz.');
    if (!p.opened) throw new RuleError('Okeyi almak için önce kuralı açmalısın.');
    if (p.openedThisTurn) throw new RuleError('Kuralı açtığın sırada okey alınmaz; sonraki sıranda alabilirsin.');
    const tile = p.hand.find((t) => t.id === tileId);
    if (!tile) throw new RuleError('Bu taş elinde değil.');
    const idx = s.melds.findIndex((m) => m.id === meldId);
    if (idx < 0) throw new RuleError('Per bulunamadı.');
    const swapped = withJokerSwapped(s.melds[idx], tile);
    if (!swapped) throw new RuleError(msg`${tilePiece(tile)} bu perdeki okeyin yerine geçmez.`);
    // başkasının işlediği okey: alınınca perin sahibine ceza yazılmaz
    const foreign = !!s.melds[idx].foreignJokers?.includes(swapped.joker.id);
    s.melds[idx] = { ...swapped.meld, foreignJokers: s.melds[idx].foreignJokers?.filter((id) => id !== swapped.joker.id) };
    p.hand = p.hand.filter((t) => t !== tile);
    p.hand.push(swapped.joker);
    const owner = swapped.meld.owner;
    const penalize = this.isOpponent(seat, owner) && !foreign;
    if (penalize) {
      s.extraPenalties[owner] += OKEY_SWAP_PENALTY;
      if (s.penaltyParts) s.penaltyParts.okeyTaken[owner] += OKEY_SWAP_PENALTY;
    }
    const ownerName = owner === seat ? 'kendi' : possessive(s.players[owner].name);
    return [
      {
        type: 'swapJoker',
        seat,
        tile,
        target: owner,
        text: `${p.name} ${ownerName} perindeki okeyi aldı (${tileName(tile)} koydu)${penalize ? `: ${s.players[owner].name} +${OKEY_SWAP_PENALTY} ceza!` : '.'}`,
      },
    ];
  }

  private doAddToMeld(seat: number, tileId: number, meldId: number, at?: AddPosition): GameEvent[] {
    const s = this.state;
    const p = s.players[seat];
    if (this.contract.mode === 'eldenBitme') throw new RuleError('Bu elde işleme yok.');
    if (!p.opened) throw new RuleError('İşlemek için önce kuralı açmalısın.');
    if (p.openedThisTurn) throw new RuleError('Kuralı açtığın sırada işleme yapılmaz; sonraki sıranda işleyebilirsin.');
    const tile = p.hand.find((t) => t.id === tileId);
    if (!tile) throw new RuleError('Bu taş elinde değil.');
    const idx = s.melds.findIndex((m) => m.id === meldId);
    if (idx < 0) throw new RuleError('Per bulunamadı.');
    const meld = s.melds[idx];
    if (this.freshFullSeri(meld)) throw new RuleError(`Bu seriyi bu sırada dizdin: ${MAX_SERI_LAY} taştan uzatamazsın, sonraki sıranda işleyebilirsin.`);
    const prefer = at === 'start' || at === 'end' ? at : undefined;
    if (!addPosition(meld, tile, prefer)) throw new RuleError(msg`${tilePiece(tile)} bu pere işlenemez.`);
    // §31: aynı sırada aynı uca en fazla LAYOFF_END_LIMIT taş (uç seçilmediyse okey boş uca kayar)
    const pos = this.addSpot(meld, tile, prefer);
    if (!pos) throw new RuleError(LAYOFF_LIMIT_ERROR);
    const updated = withTile(meld, tile, pos);
    if (!updated) throw new RuleError(msg`${tilePiece(tile)} bu pere işlenemez.`);
    if (meld.kind === 'seri') {
      // taşın düştüğü uç: başa eklenince serinin başlangıç sayısı küçülür
      const landed: AddPosition = updated.value < meld.value ? 'start' : 'end';
      const key = `${meld.id}:${landed}`;
      const adds = (s.addsThisTurn ??= {});
      adds[key] = this.addsAt(meld.id, landed) + 1;
    }
    if (tile.joker && updated.owner !== seat) updated.foreignJokers = [...(updated.foreignJokers ?? []), tile.id];
    s.melds[idx] = updated;
    p.hand = p.hand.filter((t) => t !== tile);
    const owner = updated.owner === seat ? 'kendi' : possessive(s.players[updated.owner].name);
    const events: GameEvent[] = [
      { type: 'addToMeld', seat, tile, text: `${p.name} ${tileName(tile)} işledi (${owner} peri).` },
    ];
    if (p.hand.length === 0) events.push(...this.finishRound(seat, 'normal'));
    return events;
  }

  /** Çift okey: elde sadece iki okey kalmışsa ikisi birlikte ortaya vurulur (normal ×4, çift elinde ×8). */
  private doFinishDoubleOkey(seat: number): GameEvent[] {
    const s = this.state;
    const p = s.players[seat];
    if (!p.opened) throw new RuleError('Kuralı açmadan bitilemez.');
    if (p.hand.length !== 2 || !p.hand.every((t) => t.joker)) throw new RuleError('Çift okey için elde sadece iki okey kalmalı.');
    const tiles = p.hand.slice();
    p.hand = [];
    s.finishTiles = tiles;
    return [
      { type: 'discard', seat, tile: tiles[0], text: `${p.name} iki okeyi birden ortaya vurdu!` },
      ...this.finishRound(seat, 'ciftOkey'),
    ];
  }

  private doDiscard(seat: number, tileId: number): GameEvent[] {
    const s = this.state;
    const p = s.players[seat];
    const tile = p.hand.find((t) => t.id === tileId);
    if (!tile) throw new RuleError('Bu taş elinde değil.');
    if (p.hand.length === 1 && !p.opened) throw new RuleError('Kuralı açmadan bitilemez.');
    // Yandan alınan taş (ve eşi) ile okey yana atılamaz (son taş ortaya vurulduğu için hariç).
    const blocked = this.discardBlock(seat, tile);
    if (blocked) throw new RuleError(blocked);
    s.sideTaken = null;
    if (p.hand.length === 1) {
      // Son taş: işlek olsa da ortaya vurulur ve el biter (yana atılmaz, ceza yok).
      p.hand = [];
      s.finishTiles = [tile];
      const ft: FinishType = tile.joker ? 'okey' : 'normal';
      return [{ type: 'discard', seat, tile, text: `${p.name} son taşını ortaya vurdu (${tileName(tile)}).` }, ...this.finishRound(seat, ft)];
    }
    if (this.isIslek(tile)) {
      // İşlek atan: taşı geri alır + ortadan 1 taş çeker, +50 ceza yer, sıra sonrakine geçer.
      s.extraPenalties[seat] += ISLEK_PENALTY;
      if (s.penaltyParts) s.penaltyParts.islek[seat] += ISLEK_PENALTY;
      const extra = s.deck.pop();
      if (extra) p.hand.push(extra);
      const events: GameEvent[] = [
        {
          type: 'islek',
          seat,
          tile,
          text: `${p.name} işlek taş attı (${tileName(tile)}): taşı geri aldı${extra ? ' + ortadan 1 taş' : ''}, +${ISLEK_PENALTY} ceza!`,
        },
      ];
      s.pendingDiscard = null;
      s.current = (seat + 1) % SEATS;
      if (s.deck.length === 0) {
        events.push(...this.finishRound(null, null));
        return events;
      }
      s.phase = 'draw';
      return events;
    }
    p.hand = p.hand.filter((t) => t !== tile);
    p.discards.push(tile);
    const events: GameEvent[] = [{ type: 'discard', seat, tile, text: `${p.name} ${tileName(tile)} attı.` }];
    s.pendingDiscard = { tile, from: seat };
    s.current = (seat + 1) % SEATS;
    if (s.deck.length === 0) {
      events.push(...this.finishRound(null, null));
      return events;
    }
    s.phase = 'draw';
    const holder = this.pairHolder(tile, seat, s.current);
    if (holder !== null) {
      // çifti olan önce sorulur (sıradakinden de önce)
      s.pendingDiscard = null;
      s.claim = { tile, from: seat, queue: [holder], pair: true };
      s.phase = 'claim';
    }
    return events;
  }

  private finishRound(winner: number | null, ft: FinishType | null): GameEvent[] {
    const s = this.state;
    const c = this.contract;
    const penalties = s.players.map((p) => p.hand.reduce((sum, t) => sum + tilePenalty(t), 0));
    // Çift Eli: kimse bitiremese de ×2; elde kalan okeyin cezası çarpana girer, el içi cezalar (işlek, okeyi alınma) girmez.
    const cift = c.mode === 'ciftEli';
    const multiplier = (winner === null || !ft ? 1 : FINISH_MULT[ft]) * (cift ? 2 : 1);
    const held = [0, 0, 0, 0];
    const deltas = [0, 0, 0, 0];

    // Elinde okey kalan (cezası yazılan) her oyuncuya okey başına +50, herkese duyurulur.
    const heldEvents: GameEvent[] = [];
    s.players.forEach((p, i) => {
      const counted = winner === null || (s.mode === 'solo' ? i !== winner : teamOf(i) !== teamOf(winner));
      const jokers = p.hand.filter((t) => t.joker).length;
      if (!counted || !jokers) return;
      const amount = OKEY_HELD_PENALTY * jokers;
      held[i] = amount;
      if (cift) {
        penalties[i] += amount;
      } else s.extraPenalties[i] += amount;
      heldEvents.push({
        type: 'okeyHeld',
        seat: i,
        text: `${p.name} elinde ${jokers > 1 ? jokers + ' okey' : 'okey'} kaldı: +${amount} ceza${cift ? ` (×${multiplier})` : ''}!`,
      });
    });
    const extras = s.extraPenalties.slice();
    const extraParts = extraPartsOf(extras, s.penaltyParts, cift ? [0, 0, 0, 0] : held);
    if (s.mode === 'solo') {
      for (let i = 0; i < SEATS; i++) deltas[i] = (i === winner ? FINISH_BONUS * multiplier : penalties[i] * multiplier) + extras[i];
    } else {
      const team = [0, 0];
      for (let t = 0; t < 2; t++) {
        const pen = penalties.filter((_, i) => teamOf(i) === t).reduce((a, b) => a + b, 0);
        const ext = extras.filter((_, i) => teamOf(i) === t).reduce((a, b) => a + b, 0);
        team[t] = (winner !== null && teamOf(winner) === t ? FINISH_BONUS * multiplier : pen * multiplier) + ext;
      }
      for (let i = 0; i < SEATS; i++) deltas[i] = team[teamOf(i)];
    }
    s.players.forEach((p, i) => (p.score += deltas[i]));

    const result: RoundResult = {
      roundIndex: s.roundIndex,
      contractName: c.name,
      winner,
      finishType: ft,
      multiplier,
      ciftEli: cift,
      ...(c.custom ? { custom: true } : {}),
      penalties,
      ...(cift && held.some((x) => x) ? { held } : {}),
      extras,
      ...(extraParts ? { extraParts } : {}),
      deltas,
    };
    s.history.push(result);
    s.pendingDiscard = null;
    s.claim = null;
    const last = s.roundIndex >= s.lastRound;
    s.phase = last ? 'gameOver' : 'roundOver';

    const text =
      winner === null
        ? `Ortada taş kalmadı, el berabere bitti${cift ? ` (Çift Eli, ×${multiplier})` : ''}.`
        : `${s.players[winner].name} eli bitirdi! (${FINISH_NAMES[ft!]}${multiplier > 1 ? `, ×${multiplier}` : ''})`;
    const events: GameEvent[] = [{ type: 'roundEnd', seat: winner ?? -1, text }, ...heldEvents];
    if (last) events.push({ type: 'gameEnd', seat: -1, text: 'Oyun bitti!' });
    return events;
  }
}

/**
 * Seçili el listesini doğrular: geçerli kural numaraları, tekrarsız, tam oyunun oynanış sırasıyla (FULL_ORDER).
 * Özel eller (§82; CUSTOM_BASE + i, i < customCount) hazır ellerden sonra, tanım sırasıyla gelir.
 * customCount verilmezse özel el numaraları atılır (eski davranış). Geçersizse null.
 */
export function cleanContractList(list: unknown, customCount = 0): number[] | null {
  if (!Array.isArray(list)) return null;
  const rank = (i: number) => (i >= CUSTOM_BASE ? 1000 + i : playRank(i));
  const ok = [...new Set(list.filter((i): i is number => validContractIndex(i, customCount)))].sort((a, b) => rank(a) - rank(b));
  return ok.length ? ok : null;
}
