/**
 * Platformdan bağımsız oda mantığı: hem Node sunucusu (apps/server) hem de
 * Cloudflare Durable Object (apps/worker) aynı Room sınıfını kullanır.
 */
import { decideBotAction, timeoutAction } from './bot';
import { CustomContract, GameLength, ORDER_MAX, ORDER_MAX_TESTER, RuleOrder, SHORT_ORDER, cleanOrder, hasCift, isCustomIndex, roundsFor } from './contracts';
import { cleanCustomContracts } from './custom';
import { cleanTable, type MasaId, type RoomPlayer } from './match';
import type { HamleSure } from './hamleSure';
import { type BitenSayi, type CikisSayi, type TurSayimi, turSayimiOku } from './oyunSayi';
import { KOPUK_KAPSAM, type KopukOdul, type KopukTur, kopukGecti, kopukTurOku } from './kopukOdul';
import { type SeriOyunu, type SeriView, type SeriYarim, seriAlan } from './seri';
import { onlineGameXp, type MasaGame } from './masa';
import { Action, Game, GameEvent, GameMode, GameState, MasaGorunumu, PlayerCard, RoundResult, SEATS, cleanCard, cleanContractList, isCustomGame, teamOf } from './game';
import { DEFAULT_NAME_RE, NAME_MAX, NAME_MAX_TESTER, isBadName, isReservedName, nameKey } from './nametext';
import { CAP_CUSTOM, CAP_GIFT, CAP_GIFT_PREF, CAP_KP_FIS, CAP_OKEY_MAIL, CAP_PAUSE, ClientMsg, CODE_ALPHABET, CODE_LENGTH, LobbyInfo, LobbySwap, OyunDurumu, ServerMsg, hasCap } from './protocol';
import { rotateEvents, toView, adsizSoru, viewFor } from './view';
import { ROOM_SUMMARY_TTL_MS, RackLayout, RoomSummary, cleanRack, rackForHand } from './spectate';
import { DealState, dealAuto, dealDone, dealInfoFor, dealTail, dealTap, newDeal } from './deal';
import { PAUSE_MAX_MS, PAUSE_REFRESH_MS, PAUSE_ROUND_MAX, PAUSE_STAFF_GONE_MS, PAUSE_STAFF_MAX_MS, PAUSE_TEAM_MAX, PAUSE_VOTE_MS, PauseCan, PauseInfo, PauseSnapshot, PauseVoteInfo, PauseWhy, pauseNeed } from './pause';
import { BOT_EMOTE_MAX, EmoteLimiter, ifadeAcik } from './emotes';
import { cleanAvatar, yuzAcik } from './yuzler';
import { botRack, cleanFeltId } from './cosmetics';
import { isAccountId } from './account';
import { type KadroTempo, kadroDizilimi, kadroGorunumu, kadroHesabi, kadroSure, kadroTempo } from './kadro';
import { KADRO_MASALARI } from './kadroAyar';
import { KadroRitmi, hamleParcala, hamleTuru, hamleZorlugu } from './kadroZaman';
import type { OkeyMail } from './posta';
import { KP_FIS_IADE, KP_FIS_POT, type KpOyunu } from './kpDefter';
import { type OdulKalan, type OdulOyunu, type OyunTuru, odulKes } from './odulSinir';
import { passGamePoints, passMonthKey, passThemeOf } from './pass';
import { ciftOkeyEnd, ciftOkeyOn, okeyReward } from './ciftOkey';
import type { KutuOyun, KutuYok } from './parca';
import { ucretliKart } from './ucretliPass';
import { secureRand } from './rng';
import { GiftLimiter, GiftResult, giftById } from './gifts';
import { type BildirHak, type BildirNeden, bildirYanit, isBildirNeden } from './destek';

/** Bir koltuğa bağlı istemci (WebSocket soyutlaması — testte sahte de olabilir). */
export interface Client {
  send(msg: ServerMsg): void;
  /** Koltuk başka bağlantıya geçti: soket KAPANIS_TASINDI nedeniyle kapatılır. */
  close(): void;
}

/** Günlük sayaç (sayac.ts): oda kuruldu / odaya kodla girildi. */
export type OdaGirisi = 'oda' | 'katilan';

interface Seat {
  name: string;
  avatar?: string;
  color?: number;
  card?: PlayerCard;
  token: string;
  client: Client | null;
  /** Üst üste süresi dolan turları (hamleSure.ts). Kayda yazılmaz: sunucu yeniden başlarsa süre tam olur. */
  dolan?: number;
  /** Bağlantısı kopsa da koltuk bu oyuncunun (yeniden bağlanabilir). */
  human: boolean;
  /** Hesabı sunucuda test oyuncusu olarak doğrulandı (kurucuysa toplam el sınırını yükseltebilir, §28 B3). */
  tester?: boolean;
  /** Hesabı sunucuda oyunun yapımcısı olarak doğrulandı (§64; OWNER_IDS). */
  owner?: boolean;
  /** Sunucunun doğruladığı hesap kimliği (§61 Faz B: oyun sonu online oyun sayacı). İstemciye gitmez. */
  acct?: string;
  /** Maçı hakkından sayılacak misafir hesabı (misafir.ts); sayılınca silinir. İstemciye gitmez. */
  guest?: string;
  /** Arkadaş odasına nasıl geldi; hesap doğrulanınca bir kez bildirilir (onGiris) ve silinir. Kayda yazılmaz. */
  giris?: OdaGirisi;
  /**
   * Dağıtma tercihi (§34): true = taşları kendisi dağıtır, false = otomatik. undefined: istemci dağıtmayı
   * bilmiyor (eski istemci). Kayda yazılmaz; yeniden bağlanan istemci yeniden bildirir.
   */
  deal?: boolean;
  /** İstemcisi özel elleri biliyor (§82; `caps` içinde CAP_CUSTOM). Bilmeyen oturuyorsa odaya özel el eklenemez. */
  ozelEl?: boolean;
  /** İstemcisi okeyle bitiş ödülünü posta kutusundan alıyor (CAP_OKEY_MAIL). */
  okeyPosta?: boolean;
  /** Çift okey rozetinin bittiği an (hesap doğrulandı ya da bu odada kazanıldı). */
  ciftOkey?: number;
  /** Rozet Çift Eli'nde kazanıldı (mor): o rozetin bittiği an. */
  ciftOkeyMor?: number;
  /** Doğrulanmış hesabın galibiyet serisi (seri.ts). */
  seri?: SeriView;
  /** Doğrulanmış hesabın ücretli eşyaları (`ucretliDenetim` açıkken; kart buna göre süzülür). */
  ucretli?: string[];
  /** Doğrulanmış hesabın kazandığı Pass ifadeleri (emotes.ts). */
  ifade?: string[];
  /** Doğrulanmış hesabın kazandığı Pass profil resimleri (yuzler.ts); `avatar` buna göre gösterilir. */
  yuz?: string[];
  /** İstemcisi oyunu durdurmayı biliyor (CAP_PAUSE). Kayda yazılmaz; yeniden bağlanan yeniden bildirir. */
  durdur?: boolean;
  /** İstemcisi hediyeleri biliyor (CAP_GIFT). Kayda yazılmaz; yeniden bağlanan yeniden bildirir. */
  hediye?: boolean;
  /** İstemcisi pot ve iadeyi fişle işliyor (CAP_KP_FIS). Kayda yazılmaz; yeniden bağlanan yeniden bildirir. */
  kpFis?: boolean;
  /** "Hediyeleri kapat" (CAP_GIFT_PREF, giftPref). Kayda yazılmaz; istemci masaya her girişte bildirir. undefined: henüz bildirmedi, hediye teslim edilmez. */
  giftOff?: boolean;
  /** Eşleşme kadrosundan oturan koltuğun tarzı (kadro.ts). İstemciye gitmez. */
  kadro?: number;
}

/**
 * Biletle gelip koltuğu bulunamayan oyuncu: maça geç kaldı (koltuğu bota geçti ya da maç odası kapandı). Oda var mı, oyun
 * başladı mı, bilet hiç geçerli oldu mu ayrılmaz: hepsinde aynı yazı.
 */
export const MATCH_LATE_TEXT = 'Maça yetişemedin, yeniden ara.';

/** Giriş iletisindeki hediye tercihi; eski istemci bildirmez (undefined). */
const giftOffOf = (caps: unknown): boolean | undefined => (hasCap(caps, CAP_GIFT_PREF.kapali) ? true : hasCap(caps, CAP_GIFT_PREF.acik) ? false : undefined);

/** Bağlanılmak istenen oda yok. */
export const noRoomText = (ticket: unknown): string => (typeof ticket === 'string' && ticket ? MATCH_LATE_TEXT : 'Böyle bir oda yok. Kodu kontrol et.');

/** §82: özel el tanımlı odaya özel eli bilmeyen (eski) istemci alınmaz. */
export const CUSTOM_GATE_TEXT = 'Bu odada özel el var: oyunu güncelle.';
export const CUSTOM_OLD_SEATED_TEXT = 'Odadaki bir oyuncunun sürümü eski: özel el eklenemez.';
export const CUSTOM_BAD_TEXT = 'Özel el tanımı geçersiz.';

/**
 * Oda kurma iletisinin el ayarları (§82): iki sunucu da bunu kullanır. Özel el tanımı geçersizse ya da
 * istemci özel eli bilmiyorsa (caps) hata metni; oda kurulmaz.
 */
export function roomCreateRules(msg: { rules?: unknown; custom?: unknown; caps?: unknown }): { error: string } | { customs: CustomContract[]; rules: number[] | null } {
  const customs = cleanCustomContracts(msg.custom);
  if (!customs) return { error: CUSTOM_BAD_TEXT };
  if (customs.length && !hasCap(msg.caps, CAP_CUSTOM)) return { error: CUSTOM_GATE_TEXT };
  return { customs, rules: cleanContractList(msg.rules, customs.length) };
}

export interface RoomTiming {
  /** Bot/oto hamle gecikmeleri bu katsayıyla çarpılır (test için küçültülür). */
  scale: number;
  /** İnsan oyuncunun taşını çektikten sonraki oynama süresi (ms) — dolarsa bot onun yerine oynar. */
  turnMs: number;
  /** Yan taş kararının süresi (ms): istek sorusu ve sırası gelenin yandan alma / ortadan çekme kararı. */
  claimMs: number;
  /** El sonu ekranından sonra otomatik sonraki ele geçiş (ms). */
  nextRoundMs: number;
  /** El başı duyurusu için botların bekleme süresi (ms). */
  roundHoldMs: number;
  /** Bağlantısı kopan oyuncunun sırası: bot devralmadan önce geri dönmesi için beklenen süre (ms). */
  disconnectGraceMs: number;
  /**
   * Kayıttan geri yüklenen odada (sunucu yeniden başladı) oyunculara yeniden bağlanma payı (ms):
   * bu süre içinde bağlı olmayan insan "kopmuş" sayılmaz, bot onun yerine oynamaz. Yoksa RESTORE_GRACE_MS.
   */
  restoreGraceMs?: number;
}

export const DEFAULT_TIMING: RoomTiming = {
  scale: 1,
  turnMs: 45_000,
  claimMs: 9_000,
  nextRoundMs: 25_000,
  roundHoldMs: 3_500,
  disconnectGraceMs: 15_000,
};

/** Oyun durmuşken gelen hamlenin cevabı. */
export const PAUSED_TEXT = 'Oyun durduruldu.';
/** Durdurma isteği kabul edilmeyince gelen yanıt. */
const PAUSE_WHY_TEXT: Record<Exclude<PauseWhy, 'durdu'>, string> = {
  tekli: 'Durdurma oylaması yalnız eşli oyunda var.',
  oylama: 'Zaten bir durdurma oylaması var.',
  hak: 'Takımının bu oyunda durdurma hakkı kalmadı.',
  el: 'Bu elde oyun bir kez durduruldu; yeni elde yeniden isteyebilirsin.',
};

const BOT_NAMES = ['Bot Ayla', 'Bot Cem', 'Bot Derya', 'Bot Emre'];
/** Herkes hazır olunca oyun başlamadan önceki geri sayım. */
export const READY_COUNTDOWN_MS = 3000;
/** Geri yüklenen odada yeniden bağlanma payı (bkz. RoomTiming.restoreGraceMs). */
export const RESTORE_GRACE_MS = 20_000;
/** Yer değiştirme isteğinin cevap süresi; dolarsa ret sayılır (§28 D3). */
export const SWAP_REQ_MS = 15_000;
/** Aynı kişiye bu kadar ret sonrası istek düğmesi kilitlenir (§28 D4). */
export const SWAP_MAX_REJECTS = 2;

// ---------------------------------------------------------------- kalıcı oda (Paket 0c)

/** Kalıcı oda kaydının biçim sürümü. Bilinmeyen sürümdeki kayıt güvenle atılır (oda yok sayılır). */
export const ROOM_SNAPSHOT_VERSION = 1;

/** Kaydedilen koltuk: bağlantı (client) kaydedilmez, oyuncu jetonuyla geri döner. */
export interface SeatSnapshot {
  name: string;
  token: string;
  human: boolean;
  avatar?: string;
  color?: number;
  card?: PlayerCard;
  /** Test oyuncusu (hesap doğrulandı). */
  tester?: boolean;
  /** Oyunun yapımcısı (hesap doğrulandı, §64). */
  owner?: boolean;
  /** Doğrulanmış hesap kimliği (§61 Faz B). */
  acct?: string;
  /** Maçı henüz sayılmamış misafir hesabı. */
  guest?: string;
  /** Eşleşme kadrosu koltuğunun tarzı (yalnız varsa). */
  kadro?: number;
  /** İstemcisi özel elleri biliyor (§82; eski kayıtlarda yok). */
  ozelEl?: boolean;
  /** İstemcisi okey ödülünü posta kutusundan alıyor. */
  okeyPosta?: boolean;
  /** Çift okey rozetinin bittiği an. */
  ciftOkey?: number;
  /** Mor (Çift Eli'nde kazanılan) rozetin bittiği an. */
  ciftOkeyMor?: number;
  /** Doğrulanmış hesabın galibiyet serisi (seri.ts). */
  seri?: SeriView;
  /** Doğrulanmış hesabın ücretli eşyaları (ucretliPass.ts). */
  ucretli?: string[];
  /** Doğrulanmış hesabın kazandığı Pass ifadeleri (emotes.ts). */
  ifade?: string[];
  /** Doğrulanmış hesabın kazandığı Pass profil resimleri (yuzler.ts); `avatar` buna göre gösterilir. */
  yuz?: string[];
}

/** Yer değiştirme retleri: `from` jetonlu oyuncu `to` jetonluya `n` kez reddedildi (§28 D4). */
export interface SwapRejectSnapshot {
  from: string;
  to: string;
  n: number;
}

/** Kurulu zamanlayıcının türü: insan sırası · istek sorusu · kopmuş insan · bot hamlesi · sonraki el. */
export type TimerKind = 'turn' | 'claim' | 'away' | 'bot' | 'nextRound';
const TIMER_KINDS: TimerKind[] = ['turn', 'claim', 'away', 'bot', 'nextRound'];

/**
 * Odanın kalıcı kaydı (Durable Object deposunda tek anahtar). Sunucu yeniden başlayınca (her
 * yayında) oda bu kayıttan aynen kurulur: aynı el, aynı sıra, aynı kalan süre.
 * Yükleyici eksik alanlara karşı hoşgörülüdür: sonraki sürümler (Paket 3: koltuk seçimi, yer
 * değiştirme isteği, serbest el sırası) yeni alan ekleyebilir; eksik alan varsayılanla dolar.
 * Zamanlar mutlaktır (Date.now() ms).
 */
export interface RoomSnapshot {
  v: number;
  savedAt: number;
  code: string;
  seats: (SeatSnapshot | null)[];
  hostSeat: number;
  mode: GameMode;
  ruleOrder: RuleOrder;
  length: GameLength;
  isMatch: boolean;
  /** Seçili eller (temel ayar; tekil, tam oyun sırasıyla). */
  rules: number[] | null;
  fixedOrder: number[] | null;
  /** Paket 3: gelişmiş el seçimi (serbest sıra, tekrarlı); null = kapalı. Eski kayıtta yok → null. */
  order: number[] | null;
  /** Paket 3: toplam el sınırı (15; test oyuncusu kurucu 30'a kadar). Eski kayıtta yok → 15. */
  maxRounds: number;
  /** §82: özel el tanımları; yalnız doluyken yazılır (eski kayıtta yok → boş). */
  customs?: CustomContract[];
  /**
   * Paket 3: yer değiştirme retleri (kilitler). Eski kayıtta yok → boş. Bekleyen yer istekleri
   * kaydedilmez: geri yüklemede düşer (ret sayılmaz), isteyen yeniden ister.
   */
  rejects: SwapRejectSnapshot[];
  fee: number;
  table: string;
  /** Eşleşme kadrosunun süreleri (yalnız odada kadro koltuğu varsa). */
  tempo?: KadroTempo;
  charged: number[];
  /** KP hareketlerinin kimlik kökü (defter açıkken). */
  kpNo?: string;
  paidOut: boolean;
  /** Bu oyunun sonu hesaplara sayıldı (§61 Faz B; eski kayıtlarda yok). */
  counted?: boolean;
  /** Biten oyunda posta kutusuna yazılan okey ödülü, koltuk başına; -1: o koltuğun ödülü kutudan değil (yalnız varsa). */
  okeyMail?: number[];
  /** Biten oyunda hesaba yazılan Küt Pass puanı, koltuk başına; 0: yazılmadı (yalnız varsa). */
  passPts?: number[];
  /** Kopuk oyuncunun yerine botun okeyle bitirdiği eller (oyun geçmişindeki sıra; yalnız varsa). */
  awayWins?: number[];
  /** Maç Ara oyununun kimliği (seri.ts; yalnız maç odasında). */
  seriNo?: string;
  /** Koltuk başına tamamlanan ve kopukken tamamlanan turlar (kopukOdul.ts; yalnız ayar açıkken başlayan oyunda). */
  turlar?: KopukTur[];
  /** Koltuk başına tur sayıları (oyunSayi.ts; yalnız ayar açıkken başlayan oyunda). */
  sayim?: TurSayimi[];
  ready: number[];
  racks: (RackLayout | null)[];
  game: GameState | null;
  /** Kurulu zamanlayıcı: kimin için, ne zaman dolar (seat -1: sonraki el). */
  timer: { kind: TimerKind; seat: number; at: number } | null;
  holdUntil: number;
  /** Hazırlanan maç odasında katılma süresinin dolduğu an (0: yok). */
  matchDeadline: number;
  lastActive: number;
  /** Oyun durmuşsa durumu; takımların bu oyunda kullandığı istek hakları; oylamayla durulan son el ve sayısı (yalnız doluyken yazılır). */
  pause?: PauseSnapshot;
  pauseUsed?: number[];
  pauseRound?: { round: number; n: number };
}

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
  /** El başı dağıtması (§34, §44); null: yok ya da bitti. Kayda yazılmaz (geri yüklenen oda dağıtmayı atlar). */
  private deal: DealState | null = null;
  /** Oyun uzunluğu (maç odaları kısa oynar). */
  length: GameLength = 'full';
  /** Maç bulmayla kurulan oda: koltuklar biletle, herkes gelince (ya da süre dolunca) başlar. */
  isMatch = false;
  /** Kurucunun seçtiği eller (null = tümü). */
  rules: number[] | null = null;
  /** Özel el tanımları (§82); boş = yok. rules / order içindeki CUSTOM_BASE + i bu dizinin i. tanımıdır. */
  customs: CustomContract[] = [];
  /** Özel eli bilmeyen (eski istemcili) gizli izleyiciler: odaya özel el eklenince düşürülür. */
  private oldSpectators = new Set<Client>();
  /** Maç türünün sabit el sırası (ör. 4 kez Çift Eli). */
  private fixedOrder: number[] | null = null;
  /** Gelişmiş el seçimi (§28 B2): serbest sıralı, tekrarlı el listesi; null = kapalı (temel ayarlar geçerli). */
  private order: number[] | null = null;
  /** Toplam el sınırı (§28 B3): 15; yalnız test oyuncusu kurucu 30'a kadar yükseltebilir. */
  private maxRounds = ORDER_MAX;
  /** Bekleyen yer değiştirme istekleri (jetonla: koltuk değişse de kişiye bağlı); until = mutlak bitiş anı. */
  private swapReqs: { from: string; to: string; until: number }[] = [];
  private swapTimer: ReturnType<typeof setTimeout> | null = null;
  /** Ret sayısı: `isteyenJeton>hedefJeton` → n. SWAP_MAX_REJECTS'e ulaşınca o kişiye istek kilitlenir. */
  private swapRejects = new Map<string, number>();
  /** Masa ekonomisi: giriş ücreti, ücreti kesilen koltuklar, pot ödendi mi. */
  private fee = 0;
  private table = '';
  private charged: number[] = [];
  private paidOut = false;
  /** Bu oyunun sonu hesaplara bildirildi (§61 Faz B; bir oyunda bir kez). */
  private counted = false;
  /** Sayılan oyunun okey ödülü, koltuk başına KP (0: ödül yok · -1: kutudan verilmiyor). */
  private okeyMail: number[] = [];
  /** Sayılan oyunun Küt Pass puanı, koltuk başına (0: yazılmadı). */
  private passPts: number[] = [];
  /** Kopuk oyuncunun yerine botun okeyle bitirdiği eller (`history` sırası): okey ödülü verilmez. */
  private awayWins: number[] = [];
  /** Oyunun çoğunu kopuk geçirene ödül verilmez (kopukOdul.ts). Yoksa (ayar kapalı) kural da sayaç da yok. */
  kopukOdul: KopukOdul | null = null;
  /** Üst üste süresini dolduranın süresi kısalır (hamleSure.ts). Yoksa (ayar kapalı) süre hep aynı. */
  hamleSure: HamleSure | null = null;
  /** Çiftli elde yan taş sorusunun kime gittiği öbür oyunculara bildirilmez (view.ts adsizSoru). Yoksa herkes görür. */
  adsizSoru = false;
  /** Oyun ayar açıkken baştan sayıldıysa koltuk başına turlar; yoksa null ve kural o oyunda çalışmaz. */
  private turlar: KopukTur[] | null = null;
  /** Maç Ara oyunu yarıda kaldı (seri.ts): oyuncu çıktı ya da masada bağlı kimse kalmadı. */
  onSeri: ((acct: string, x: SeriYarim) => void) | null = null;
  /** Oyuncu Maç Ara maçını yarıda bıraktı (oyunSayi.ts). Yoksa (ayar kapalı) hiçbir oyun sayısı tutulmaz. */
  onSayi: ((acct: string, x: CikisSayi) => void) | null = null;
  /** Oyun ayar açıkken baştan sayıldıysa koltuk başına turlar; yoksa null ve o oyun hesaba yazılmaz. */
  private sayim: TurSayimi[] | null = null;
  /** Oyunun hesaplardaki kimliği: kayıttan dönen odada da aynıdır. */
  private seriNo = '';
  private askida = false;
  /**
   * §61 Faz B: online oyun bitti — koltuğu insan olan, hesabı sunucuda doğrulanmış oyuncuların kimlikleri
   * (davet ödülü sayacı) ve §72 B pass puanı için oyun özeti. Worker'da AccountDO'ya, yerel sunucuda
   * bellekteki hesaba gider.
   */
  onGameOver: ((results: GameOverResult[]) => void) | null = null;
  /**
   * Günlük ödül sınırı (odulSinir.ts): hesabın bugün kalan hakkı. Oyun sonunda gösterilen sayı hesaba yazılanla aynı
   * olsun diye son elde sorulur; asıl sınırı hesap uygular. Yoksa (ayar kapalı) sınır yok.
   */
  onOdulKalan: ((acct: string) => Promise<OdulKalan | null>) | null = null;
  private odulKalan = new Map<string, OdulKalan>();
  private odulSoruldu = false;
  /** KP hareketi (kpDefter.ts): masa ücreti, pot, iade. Yoksa (ayar kapalı) bildirilmez. */
  onKp: ((acct: string, x: KpOyunu) => void) | null = null;
  /** Hareket kimliklerinin maça özel kökü: kayıttan dönen odada da aynıdır. */
  private kpNo = '';
  private kpUcret = new Set<number>();
  /** Misafirlerin bu maçı haklarından sayılır (misafir.ts); `game`: maçın tekil kimliği. */
  onGuestGame: ((accts: string[], game: string) => void) | null = null;
  /** Arkadaş odası kuruldu ya da birine katılındı (hesap doğrulandı; test oyuncusu ve yapımcı hariç). Günlük sayaç. */
  onGiris: ((tur: OdaGirisi) => void) | null = null;
  /**
   * Hediye harcaması: hesabın KP'sinden `kp` düşülür (AccountDO; anahtar tekil, iki kez düşmez). Yoksa (sunucu
   * hesap bilmiyor) hediye gönderilemez.
   */
  onGiftCharge: ((acct: string, key: string, kp: number) => Promise<GiftResult>) | null = null;
  /**
   * Bildirme (destek.ts): `from` bildirenin hesabı; `target` koltuğun doğrulanmış hesabı, yoksa null. Yanıt yalnız
   * bildirene bağlıdır. Yoksa (özellik kapalı) ileti yok sayılır.
   */
  onReport: ((from: string, target: { acct: string; ad: string } | null, neden: BildirNeden, oda: string) => Promise<BildirHak>) | null = null;
  /**
   * Parça kutusu (parca.ts): biten oyun hesaba bildirilir, kutu çıktıysa kimliği, verilemediyse nedeni döner ve yalnız o oyuncuya gider.
   * Yoksa (özellik kapalı) hiçbir şey yapılmaz.
   */
  onKutu: ((acct: string, oyun: KutuOyun) => Promise<string | { yok: KutuYok } | null>) | null = null;
  /** Ücretli Pass eşyası denetlensin mi (sunucu kabı, UCRETLI_PASS açıkken kurar). */
  ucretliDenetim = false;
  private reportBusy = new Set<number>();
  private giftLimit = new GiftLimiter();
  private giftBusy = new Set<number>();
  /** Hediyeyi bilen gizli izleyiciler (CAP_GIFT); öbürlerine hediye iletisi gitmez. */
  private giftSpectators = new Set<Client>();
  /** "Hazırım" diyen koltuklar; bağlı herkes hazır olunca 3 sn geri sayım, sonra oyun başlar. */
  private ready = new Set<number>();
  private countdown: ReturnType<typeof setTimeout> | null = null;
  private startAt = 0;
  private matchTimer: ReturnType<typeof setTimeout> | null = null;
  /** Kurulu zamanlayıcının dolacağı an, türü ve koltuğu (kayda yazılır). */
  private deadline = 0;
  private timerKind: TimerKind | null = null;
  private timerSeat = -1;
  /** Kurulu zamanlayıcının ait olduğu sıra (turnKey); hamleden sonra yeni sıra kurulana dek eskisini gösterir. */
  private timerKey = '';
  private matchDeadline = 0;
  /** Geri yüklemeden sonra bu ana kadar bağlı olmayan insan "kopmuş" sayılmaz. */
  private graceUntil = 0;
  private graceTimer: ReturnType<typeof setTimeout> | null = null;
  /** Geri yüklenen sıranın kayıttaki bitiş anı: yeniden bağlanan oyuncunun süresi baştan başlamaz. */
  private pinned: { key: string; at: number } | null = null;
  /**
   * İnsanın bu sırası için hakkı olan bitiş anı (§29 karar 5): sıra başında bir kez kurulur. Kopup dönmek
   * ya da başka birinin kopup dönmesi bunu değiştirmez; yeni sıra (koltuk ya da aşama değişimi) yeniler.
   */
  private turnClock: { key: string; at: number } | null = null;
  /** Çekme süresini dolduran koltuk (taşı kendiliğinden çekildi): aynı turda yeni tam süre almaz. */
  private lateDraw = -1;
  /** K8 N18: el sonunda yeni elin kendiliğinden başlayacağı an (el başına bir kez kurulur). */
  private nextClock: { round: number; at: number } | null = null;
  /** El sonunda sonraki ele hazır diyen koltuklar; bağlı herkes hazır olunca geri sayım (goAt), sonra yeni el. */
  private roundReady = new Set<number>();
  /** Hazır geri sayımının bittiği an (0: sayım yok). */
  private goAt = 0;
  /**
   * Oyun durdu. at: donan sürelerin başlangıcı · from: üst sınırın başlangıcı · goneAt: masada tester/yapımcı
   * kalmadığı an · readyAt / goAt: herkesin hazırıyla / tester'ın başlatmasıyla oyunun süreceği an (0: yok) ·
   * savedAt: kaydın son yenilendiği an.
   */
  private pause: { by: number; staff: boolean; at: number; from: number; goneAt: number; ready: Set<number>; readyAt: number; goAt: number; savedAt: number } | null = null;
  /** Süren durdurma oylaması. Kayda yazılmaz: sunucu yeniden başlarsa düşer, isteyenin hakkı yanmaz. */
  private vote: { by: number; until: number; yes: Set<number>; no: Set<number> } | null = null;
  private voteTimer: ReturnType<typeof setTimeout> | null = null;
  /** Bu oyunda her takımın kullandığı istek hakları; oylamayla durulan son el (roundIndex) ve o eldeki sayı. */
  private pauseUsed: number[] = [];
  private pauseRound: { round: number; n: number } | null = null;
  /** Maç ilk elde bozuldu: oda bitti (kayıt silinir). */
  private cancelled = false;
  /** Hazır ifadeler (§54 K9): koltuk başına hız sınırı, botların bu oyundaki ifade sayısı, bekleyen bot ifadeleri. Kayda yazılmaz. */
  private emoteLimit = new EmoteLimiter();
  private botEmotes = new Map<number, number>();
  private emoteTimers: ReturnType<typeof setTimeout>[] = [];
  /** Eşleşme kadrosunun süreleri; null: odada kadro koltuğu yok. */
  private tempo: KadroTempo | null = null;
  /** Kadro koltuğunun şu anki hamlesini yapacağı an: hamle başına bir kez kurulur. */
  private kadroClock: { key: string; at: number } | null = null;
  /** Son otomatik hamlenin sırası: aynı turda ikinci hamle daha çabuk gelir. */
  private kadroSon = '';
  /** Koltuğun tempo durumu. Kayda yazılmaz: geri yüklenen odada el çarpanı yeniden seçilir. */
  private ritimler: (KadroRitmi | undefined)[] = [];
  /** Bu oyunda kadro oturmuş koltuklar (oyun bitince ayrılanlar da). */
  private kadroOturan = new Set<number>();
  /** Kadro koltuğunun kararlaştırılmış, henüz oynanmamış hamleleri (`key` sırasında). */
  private kadroPlan: { key: string; hamleler: Action[] } | null = null;
  /** El sonunda kadro koltuklarının hazır vereceği anlar (yalnız `round` elinin sonunda). */
  private kadroHazir: { round: number; timers: ReturnType<typeof setTimeout>[] } | null = null;

  /**
   * Kalıcılık kancası (Cloudflare RoomDO deposa yazar; Node sunucusu kullanmaz). snap null: kaydı sil.
   * Yazma kotası yüzünden her hamlede değil yalnız şu anlarda çağrılır: sıra başka koltuğa geçince,
   * el bitince / oyun bitince / sonraki elde, oyun başlarken, her lobi değişikliğinde ve maç
   * hazırlanınca. Aynı tikteki tetiklemeler tek yazmada birleşir; değişmeyen kayıt yeniden yazılmaz.
   * En kötü kayıp: sırası olan oyuncunun bu turda (sıra ona geçtiğinden beri) yaptığı hamleler —
   * geri yüklenince tur başından yeniden oynanır (deste sırası kayıtta, aynı taş yine çekilir).
   */
  onPersist: ((room: Room, snap: RoomSnapshot | null) => void) | null = null;
  private persistQueued = false;
  /** Son yazılan kaydın karşılaştırma gövdesi ('' = depoda kayıt yok). */
  private persistedBody = '';
  /** Son kayıt noktası (el / sıradaki koltuk / el sonu); değişince kaydedilir. */
  private checkpointKey = '';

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

  // ---------------------------------------------------------------- yapımcı: izleme

  /** İzleyiciler (yalnız yapımcı; yetkiyi sunucu denetler): oyunculara görünmez, herkesin elini görür. */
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
   * Kimliği sunucuda doğrulanmış yapımcı izlemeye başlar. Oyun başlamamışsa bekleme ekranını
   * görür; oyun başlayınca izleme kendiliğinden masaya geçer (§28 A3).
   */
  spectate(client: Client, caps?: unknown): string | null {
    const knows = hasCap(caps, CAP_CUSTOM);
    if (this.customs.length && !knows) return CUSTOM_GATE_TEXT;
    this.spectators.add(client);
    if (knows) this.oldSpectators.delete(client);
    else this.oldSpectators.add(client);
    if (hasCap(caps, CAP_GIFT)) this.giftSpectators.add(client);
    else this.giftSpectators.delete(client);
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
    c.send({ t: 'spectate', code: this.code, view: viewFor(this.game.state, 0, true), events, online: this.online(), racks: this.racksNow(), ...(this.pause ? { pause: this.pauseInfo(0) } : {}) });
  }

  /**
   * Oda listesi özeti: el sürüyorsa 'playing', yoksa koltukta insan varken 'waiting' (bekleyen arkadaş
   * odası da listede görünür, §28 A1). Odada kimse yoksa null.
   */
  summary(now = Date.now()): RoomSummary | null {
    const g = this.game;
    // §82: oda listesini eski istemci de okur; özel el numaraları (100+) listeye konmaz, yalnız işaret gider
    const list = this.order ? [...this.order] : this.rules;
    const custom = this.customs.length ? { custom: true as const } : {};
    const base = { code: this.code, mode: this.mode, match: this.isMatch, table: this.table || undefined, rules: list && this.customs.length ? list.filter((i) => !isCustomIndex(i)) : list, ruleOrder: this.order ? ('classic' as const) : this.ruleOrder, ...custom, updatedAt: now };
    if (g && this.playing) {
      const online = this.onlineOut();
      const kadro = this.kadroMu();
      return {
        ...base,
        status: 'playing',
        players: g.state.players.map((p, i) => ({ name: p.name, human: !!this.seats[i]?.human || kadro[i], online: online[i], score: p.score })),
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
      players: this.lobbyFor(0).seats.map((s) => ({ name: s.name, human: s.human, online: s.connected, score: 0 })),
      round: 0,
      total: this.fixedOrder?.length || this.order?.length || this.rules?.length || roundsFor(this.length),
      contract: '',
    };
  }

  /**
   * Maç odası hazırla: oyuncular sırayla koltuklara (bağlantısız) oturur; biletleri döner.
   * Herkes biletle bağlanınca oyun başlar; `joinMs` içinde gelmeyenin yerine bot oynar.
   */
  prepareMatch(players: RoomPlayer[], length: GameLength, joinMs: number, fixedOrder?: number[], fee = 0, table = '', tempo: KadroTempo | null = null): string[] {
    if (!KADRO_MASALARI.includes(table as MasaId)) tempo = null;
    this.isMatch = true;
    this.fee = fee;
    this.table = table;
    this.length = length;
    this.fixedOrder = fixedOrder ?? null;
    const tickets = players.map(() => newToken());
    players.slice(0, SEATS).forEach((p, i) => {
      this.seats[i] = { name: cleanName(p.name, i), token: tickets[i], client: null, human: true, ...cleanLook(p), guest: p.guest };
      if (tempo && p.kadro !== undefined) this.seats[i] = { ...this.seats[i]!, human: false, guest: undefined, kadro: p.kadro, seri: p.seri };
    });
    if (this.seats.some((s) => s?.kadro !== undefined)) this.tempo = tempo;
    this.hostSeat = 0;
    const ms = joinMs * this.timing.scale;
    this.matchDeadline = Date.now() + ms;
    this.matchTimer = setTimeout(() => this.startMatch(), ms);
    this.requestPersist();
    return tickets;
  }

  /** Maç odasını başlat: gelmeyen oyuncuların koltuğu bota geçer. */
  private startMatch() {
    if (this.matchTimer) clearTimeout(this.matchTimer);
    this.matchTimer = null;
    this.matchDeadline = 0;
    if (this.game) return;
    this.seats.forEach((s, i) => {
      if (s && !s.client && s.kadro === undefined) this.seats[i] = null;
    });
    if (!this.seats.some((s) => s?.client)) {
      this.requestPersist(); // kimse gelmedi: kayıt silinir
      return this.onEmpty(this);
    }
    this.start();
    // giriş ücreti yalnız masaya gelenlerden (gelmeyenin yerine bot oynar, ücret alınmaz)
    if (this.fee > 0) {
      this.charged = this.seats.map((s, i) => (s?.human && s.client ? i : -1)).filter((i) => i >= 0);
      if (this.onKp) this.kpNo = newToken();
      for (const i of this.charged) {
        this.seats[i]!.client!.send({ t: 'economy', kind: 'fee', amount: this.fee, table: this.table });
        this.ucretYaz(i);
      }
    }
  }

  /** Hareketi hesaba bildirir; hesap doğrulanmamışsa ya da defter kapalıysa null, yoksa hareketin kimliği. */
  private kpBildir(seat: number, k: 'ucret' | 'pot' | 'iade', kp: number, fis?: string): string | null {
    const acct = this.seats[seat]?.acct;
    if (!acct || !this.kpNo || !this.onKp) return null;
    const id = `kp:${k}:${this.kpNo}:${seat}`;
    try {
      this.onKp(acct, { id, k, kp, ...(fis ? { fis } : {}) });
    } catch {
      return null; // defter oyunu etkilemez
    }
    return id;
  }

  /** Pot ve iade. Fişi bilmeyen bağlı istemciye fiş açılmaz (KP'yi bildirimle ekler); bağlı olmayana KP fişle ulaşır. */
  private kpGonder(seat: number, kind: 'pot' | 'refund', amount: number) {
    const s = this.seats[seat];
    const fisli = !s?.client || !!s.kpFis;
    // maçtan çıkanın koltuğu bottadır: ona yazılmaz
    const id = s?.human ? this.kpBildir(seat, kind === 'pot' ? 'pot' : 'iade', amount, fisli ? (kind === 'pot' ? KP_FIS_POT : KP_FIS_IADE) : undefined) : null;
    s?.client?.send({ t: 'economy', kind, amount, table: this.table, ...(id && fisli ? { fis: id } : {}) });
  }

  /** Kesilen ücret; hesap sonradan doğrulanırsa o anda yazılır. */
  private ucretYaz(seat: number) {
    if (!this.charged.includes(seat) || !this.seats[seat]?.acct || this.kpUcret.has(seat)) return;
    this.kpUcret.add(seat);
    this.kpBildir(seat, 'ucret', -this.fee);
  }

  /** Lobiye katıl: ilk boş koltuğa oturur (maç odasında bilete göre). */
  join(client: Client, name: string, look: { avatar?: unknown; color?: unknown; card?: unknown; caps?: unknown } = {}, ticket?: string): number | string {
    const ozelEl = hasCap(look.caps, CAP_CUSTOM);
    if (this.isMatch) {
      const seat = this.seats.findIndex((s) => !!ticket && s?.token === ticket);
      if (seat < 0) return ticket ? MATCH_LATE_TEXT : this.game ? 'Bu maç başladı.' : 'Geçersiz maç bileti.';
      const s = this.seats[seat]!;
      if (s.client && s.client !== client) s.client.close();
      s.client = client;
      s.durdur = hasCap(look.caps, CAP_PAUSE);
      s.okeyPosta = hasCap(look.caps, CAP_OKEY_MAIL) || undefined;
      s.hediye = hasCap(look.caps, CAP_GIFT) || undefined;
      s.kpFis = hasCap(look.caps, CAP_KP_FIS) || undefined;
      s.giftOff = giftOffOf(look.caps);
      client.send({ t: 'joined', code: this.code, token: s.token, seat });
      this.touch();
      if (this.game) {
        this.schedule();
        this.broadcastPresence();
      } else {
        this.broadcastLobby();
        if (this.seats.every((x) => !x || x.client || x.kadro !== undefined)) this.startMatch();
      }
      return seat;
    }
    if (this.game) return 'Bu odada oyun başladı.';
    if (this.customs.length && !ozelEl) return CUSTOM_GATE_TEXT;
    const seat = this.seats.findIndex((s) => s === null);
    if (seat < 0) return 'Oda dolu.';
    const token = newToken();
    this.seats[seat] = { name: cleanName(name, seat), token, client, human: true, ...cleanLook(look), ...(ozelEl ? { ozelEl } : {}), durdur: hasCap(look.caps, CAP_PAUSE), okeyPosta: hasCap(look.caps, CAP_OKEY_MAIL) || undefined, hediye: hasCap(look.caps, CAP_GIFT) || undefined, kpFis: hasCap(look.caps, CAP_KP_FIS) || undefined, giftOff: giftOffOf(look.caps) };
    if (this.humans === 1) this.hostSeat = seat;
    this.seats[seat]!.giris = this.humans === 1 ? 'oda' : 'katilan';
    client.send({ t: 'joined', code: this.code, token, seat });
    this.touch();
    this.broadcastLobby();
    return seat;
  }

  /**
   * caps: yeniden bağlanan istemcinin yetenekleri (§82). Özel el tanımlı odaya özel eli bilmeyen istemci
   * dönemez (CUSTOM_GATE_TEXT); tanım yokken koltuğun yeteneği gelen bildirime göre güncellenir.
   */
  rejoin(client: Client, token: string, caps?: unknown): number | string | null {
    const seat = this.seats.findIndex((s) => s?.token === token);
    if (seat < 0) return null;
    const s = this.seats[seat]!;
    const ozelEl = hasCap(caps, CAP_CUSTOM);
    if (this.customs.length && !ozelEl) return CUSTOM_GATE_TEXT;
    if (!this.isMatch) s.ozelEl = ozelEl || undefined;
    if (s.client && s.client !== client) s.client.close();
    s.client = client;
    s.okeyPosta = hasCap(caps, CAP_OKEY_MAIL) || undefined;
    s.durdur = hasCap(caps, CAP_PAUSE);
    s.hediye = hasCap(caps, CAP_GIFT) || undefined;
    s.kpFis = hasCap(caps, CAP_KP_FIS) || undefined;
    s.giftOff = giftOffOf(caps);
    client.send({ t: 'joined', code: this.code, token, seat });
    this.touch();
    this.broadcastLobby();
    if (this.game) {
      this.schedule(); // geri dönen oyuncunun sırasıysa normal süre başlar (geri yüklenen sırada kayıttaki an)
      this.broadcastPresence(); // giden durum kalan süreyi taşır
    }
    return seat;
  }

  /** Bağlantı koptu: koltuk korunur, sırası gelirse bot oynar. */
  disconnect(client: Client) {
    this.oldSpectators.delete(client);
    this.giftSpectators.delete(client);
    if (this.spectators.delete(client)) return;
    const seat = this.seatOf(client);
    if (seat < 0) return;
    this.seats[seat]!.client = null;
    // bağlantısı kopanın yer istekleri düşer (ret sayılmaz)
    if (!this.playing) this.dropSwaps([this.seats[seat]!.token]);
    this.broadcastLobby();
    if (this.game) {
      this.broadcastPresence();
      this.schedule();
    }
    if (this.connected === 0) {
      this.seriAski();
      this.onEmpty(this);
    }
  }

  /** Bilerek ayrıldı: lobide koltuk boşalır, oyunda bot devralır. */
  leave(client: Client) {
    const seat = this.seatOf(client);
    if (seat < 0) return;
    // Maç odası, ilk el bitmeden çıkış: maç bozulur, diğerleri sıraya döner (C6)
    if (this.isMatch && this.game && this.game.state.history.length === 0 && this.game.state.phase !== 'roundOver') {
      this.cikisSay(seat, true);
      this.seriBildir(seat); // yalnız çıkanın serisi biter, öbürlerininki değişmez
      // maç bozuldu: herkesin giriş ücreti iade (çıkan dahil — bağlantısı kesilmeden önce)
      if (this.fee > 0) for (const i of this.charged) this.kpGonder(i, 'refund', this.fee);
      this.charged = [];
      client.send({ t: 'left', firstHand: true });
      this.seats[seat]!.client = null;
      for (const other of this.seats) other?.client?.send({ t: 'cancelled', message: 'Bir oyuncu ilk elde çıktı: maç bozuldu, sıraya dönüyorsun.' });
      this.seats.forEach((x) => x && (x.client = null));
      this.dispose();
      this.pause = null;
      this.game = null;
      this.cancelled = true;
      this.requestPersist(); // oda bitti: kayıt silinir
      this.onEmpty(this);
      return;
    }
    client.send({ t: 'left' });
    if (this.game) {
      const s = this.seats[seat]!;
      this.cikisSay(seat, this.game.state.history.length === 0);
      this.seriBildir(seat);
      s.client = null;
      s.human = false;
      s.token = newToken();
      this.game.state.players[seat].isBot = true;
      this.broadcastPresence();
      this.schedule();
    } else {
      this.dropSwaps([this.seats[seat]!.token]);
      this.seats[seat] = null;
      this.ready.delete(seat);
    }
    if (seat === this.hostSeat) {
      const next = this.seats.findIndex((s) => s?.human && s.client);
      if (next >= 0) this.hostSeat = next;
    }
    this.broadcastLobby();
    // oyunda çıkanın jetonu değişti: eski jetonla geri dönülemesin (kayıt da güncellenir)
    this.requestPersist();
    if (this.connected === 0) {
      this.seriAski();
      this.onEmpty(this);
    }
  }

  /** Süren Maç Ara oyunu bu koltuğun hesabı için yarıda kaldı: çıktı (`until` yok) ya da oyun askıda. */
  private seriBildir(seat: number, until?: number) {
    const s = this.seats[seat];
    if (!this.onSeri || !s?.human || !s.acct || this.game?.state.phase === 'gameOver' || !this.masaSayilir(seat)) return;
    try {
      this.onSeri(s.acct, { id: this.seriKimlik(), ...(until ? { until } : {}) });
    } catch {
      /* sayaç oyunu etkilemez */
    }
  }

  /** Bu koltuğun maçı hesabın oyun sayılarına girer mi: test oyuncusu ve yapımcı girmez. */
  private sayimOf(seat: number): TurSayimi | undefined {
    const s = this.seats[seat];
    return this.onSayi && s?.human && s.acct && !s.tester && !s.owner && this.masaSayilir(seat) ? this.sayim?.[seat] : undefined;
  }

  /** Oyuncu süren maçtan çıktı: hesabın oyun sayıları. */
  private cikisSay(seat: number, ilkEl: boolean) {
    const t = this.sayimOf(seat);
    if (!t || this.game?.state.phase === 'gameOver') return;
    try {
      this.onSayi!(this.seats[seat]!.acct!, { id: this.seriKimlik(), ilkEl, ...t });
    } catch {
      /* sayaç oyunu etkilemez */
    }
  }

  /** Masada bağlı kimse kalmadı: oyun bitmeyebilir. Oyun başına bir kez yazılır; oyun biterse sonucu geçerlidir. */
  private seriAski() {
    if (this.askida || !this.isMatch || !this.game) return;
    this.askida = true;
    this.seats.forEach((_, i) => this.seriBildir(i, Date.now() + ROOM_SUMMARY_TTL_MS));
  }

  private seriKimlik(): string {
    if (!this.seriNo) {
      this.seriNo = newToken();
      this.requestPersist();
    }
    return this.seriNo;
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
        const onceki = this.settingsKey();
        // §82: özel el tanımları önce doğrulanır; geçersizse ya da eski istemcili oyuncu oturuyorsa ayarın TAMAMI reddedilir
        if (msg.custom !== undefined) {
          const customs = cleanCustomContracts(msg.custom);
          if (!customs) return client.send({ t: 'error', message: CUSTOM_BAD_TEXT });
          if (customs.length && this.seats.some((s) => s?.human && !s.ozelEl)) return client.send({ t: 'error', message: CUSTOM_OLD_SEATED_TEXT });
          // özel eli bilmeyen gizli izleyici odadan düşer (tanımı çizemez)
          if (customs.length) {
            for (const c of this.oldSpectators) {
              this.spectators.delete(c);
              c.send({ t: 'error', message: CUSTOM_GATE_TEXT, fatal: true });
            }
            this.oldSpectators.clear();
          }
          this.customs = customs;
        }
        this.mode = msg.mode === 'team' ? 'team' : 'solo';
        if (msg.rules !== undefined) this.rules = cleanContractList(msg.rules, this.customs.length);
        // tanım sayısı azaldıysa eski numaralar geçersiz kalır: seçili eller yeniden süzülür
        else if (msg.custom !== undefined && this.rules) this.rules = cleanContractList(this.rules, this.customs.length);
        if (msg.length === 'short' || msg.length === 'full') this.length = msg.length;
        // seçili eller kendi sayısıyla oynanır: uzunluk (Tam/Kısa) yalnız "tüm eller"de geçerli
        if (this.rules) this.length = 'full';
        // seçili eller sırayla oynanır
        this.ruleOrder = !this.rules && msg.ruleOrder === 'random' ? 'random' : 'classic';
        // toplam sınır: yalnız test oyuncusu kurucu 15'in üstüne çıkarabilir (§28 B3)
        this.maxRounds = this.seats[seat]?.tester ? clampInt(msg.maxRounds ?? this.maxRounds, ORDER_MAX, ORDER_MAX_TESTER) : ORDER_MAX;
        // gelişmiş el seçimi: order dizi ise açık (serbest sıra, tekrarlı), değilse kapalı (eski istemci dahil)
        this.order = Array.isArray(msg.order) ? cleanOrder(msg.order, this.maxRounds, this.customs.length) : null;
        // aynı ayar yeniden geldi, düşecek hazır da yok: yalnız gönderene yanıt
        if (!this.ready.size && this.settingsKey() === onceki) return client.send({ t: 'lobby', lobby: this.lobbyFor(seat) });
        // ayar değişti: herkes yeniden onaylasın
        this.ready.clear();
        this.broadcastLobby();
        return;
      case 'seat':
        this.moveTo(client, seat, msg.seat);
        return;
      case 'swapReq':
        this.requestSwap(client, seat, msg.seat);
        return;
      case 'swapAns':
        this.answerSwap(client, seat, msg.from, msg.accept === true);
        return;
      case 'ready': {
        if (this.pause) return client.send({ t: 'error', message: PAUSED_TEXT });
        if (this.game?.state.phase === 'roundOver') return this.setRoundReady(seat, msg.ready === true);
        if (this.isMatch || (this.game && this.game.state.phase !== 'gameOver')) return;
        const ayni = this.ready.has(seat) === !!msg.ready;
        const sayim = this.startAt;
        if (msg.ready) this.ready.add(seat);
        else this.ready.delete(seat);
        this.checkCountdown(); // geri sayımı başlatır ya da iptal eder
        if (!ayni || this.startAt !== sayim) this.broadcastLobby();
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
        if (this.pause) return client.send({ t: 'error', message: PAUSED_TEXT });
        // sonraki el tek kişinin basmasıyla başlamaz: basmak "hazırım" demektir
        if (msg.action?.type === 'nextRound' && this.game?.state.phase === 'roundOver') return this.setRoundReady(seat, true);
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
      case 'dealPref': {
        // K23 (N31): dokunarak dağıtma kalktı; bildirim yalnız "bu istemci dağıtmayı oynatır" demektir.
        // Eski istemci byHand: true gönderse de dağıtma kendiliğinden olur.
        const s = this.seats[seat];
        if (s) s.deal = false;
        const d = this.deal;
        if (d && !dealDone(d) && d.dealer === seat) this.finishDeal(true);
        return;
      }
      case 'pause':
        this.onPause(client, seat, msg.op);
        return;
      case 'emote':
        this.emote(seat, msg.id);
        return;
      case 'gift':
        this.gift(seat, msg.to, msg.id);
        return;
      case 'report':
        this.report(seat, msg.to, msg.neden);
        return;
      case 'giftPref': {
        const s = this.seats[seat];
        if (s) s.giftOff = msg.off === true;
        return;
      }
      case 'dealTap': {
        const d = this.deal;
        if (!d || dealDone(d) || d.dealer !== seat) return;
        if (!dealTap(d, Date.now(), msg.all === true)) return;
        if (dealDone(d)) this.finishDeal(false);
        else {
          this.broadcast([]);
          this.schedule();
        }
        return;
      }
    }
  }

  /** Kurucunun ayarlarının özeti: aynı ayar yeniden geldi mi. */
  private settingsKey(): string {
    return JSON.stringify([this.customs, this.mode, this.rules, this.length, this.ruleOrder, this.maxRounds, this.order]);
  }

  // ---------------------------------------------------------------- koltuk seçimi / yer kapma (§28 D)

  /**
   * Sunucu bu bağlantının hesabını test oyuncusu olarak doğruladı (`tester` mesajı, AccountDO).
   * Kurucuysa toplam el sınırını 30'a kadar yükseltebilir (§28 B3). Bayrak koltukla (kişiyle) gider.
   */
  markTester(client: Client) {
    this.markAccount(client, { tester: true });
  }

  /**
   * Sunucu bu bağlantının hesabını doğruladı (§64 R1; `tester` mesajındaki hesap anahtarıyla): test oyuncusu,
   * oyunun yapımcısı (OWNER_IDS) ve kayıtlı oyun adı. Bayraklar yalnız buradan gelir; istemcinin gönderdiği ad
   * kayıtlı adla ezilir. Oyun sürüyorsa oyuncu adı/işareti oyunda da güncellenir.
   */
  markAccount(client: Client, facts: { tester?: boolean; owner?: boolean; name?: string | null; id?: string; ciftOkey?: number; ciftOkeyMor?: number; ucretli?: string[]; ifade?: string[]; yuz?: string[]; seri?: SeriView }) {
    const seat = this.seatOf(client);
    const s = seat >= 0 ? this.seats[seat] : null;
    if (!s) return;
    // §61 Faz B: hesap kimliği yalnız sayaç için (yayına / istemciye gitmez; değişince kayda yazılır)
    if (facts.id && isAccountId(facts.id) && s.acct !== facts.id) {
      s.acct = facts.id;
      this.requestPersist();
      this.ucretYaz(seat);
    }
    if (facts.id && s.giris) {
      if (!facts.tester && !facts.owner) this.onGiris?.(s.giris);
      s.giris = undefined;
    }
    if (facts.id) s.ifade = facts.ifade?.length ? facts.ifade : undefined; // masada görünmez, yayın gerekmez
    let changed = false;
    if (facts.id) {
      const once = yuzAcik(s.avatar, s.yuz);
      s.yuz = facts.yuz?.length ? facts.yuz : undefined;
      if (yuzAcik(s.avatar, s.yuz) !== once) changed = true;
    }
    if (this.ucretliDenetim && facts.id) {
      const once = JSON.stringify(this.kartOf(s));
      s.ucretli = facts.ucretli?.length ? facts.ucretli : undefined;
      if (JSON.stringify(this.kartOf(s)) !== once) changed = true;
    }
    if (facts.tester && !s.tester) changed = s.tester = true;
    if (facts.owner && !s.owner) changed = s.owner = true;
    if ((facts.ciftOkey ?? 0) > (s.ciftOkey ?? 0)) {
      s.ciftOkey = facts.ciftOkey;
      changed = true;
    }
    if ((facts.ciftOkeyMor ?? 0) > (s.ciftOkeyMor ?? 0)) {
      s.ciftOkeyMor = facts.ciftOkeyMor;
      changed = true;
    }
    if (facts.id && facts.seri && (facts.seri.simdi !== (s.seri?.simdi ?? 0) || facts.seri.en !== (s.seri?.en ?? 0))) {
      s.seri = facts.seri;
      changed = true;
    }
    const name = facts.name ? cleanName(facts.name, seat, true) : null;
    if (name && name !== s.name) {
      s.name = name;
      changed = true;
    }
    if (!changed) return;
    const p = this.playing ? this.game?.state.players[seat] : undefined;
    if (p) {
      p.name = s.name;
      p.avatar = yuzAcik(s.avatar, s.yuz);
      if (this.ucretliDenetim) p.card = this.kartOf(s);
      if (s.owner) p.owner = true;
      if (s.ciftOkey) p.ciftOkey = s.ciftOkey;
      if (s.ciftOkeyMor) p.ciftOkeyMor = s.ciftOkeyMor;
      delete p.seri;
      delete p.enSeri;
      Object.assign(p, seriAlan(s.seri));
      if (this.pause) this.schedule(); // tester geri geldi: bekleme durur
      this.broadcast([]);
    } else if (!this.playing) this.broadcastLobby();
  }

  /** Koltuğun masada görünen kartı: ücretli eşya denetleniyorsa hakkı doğrulanmamış olan düşer. */
  private kartOf(s: Seat): PlayerCard | undefined {
    return this.ucretliDenetim ? ucretliKart(s.card, s.ucretli) : s.card;
  }

  /** Koltuk değişikliği şu an yapılabilir mi (bekleme odası, maç değil, geri sayım yok — §28 D5). */
  private seatsOpen(client: Client): boolean {
    if (this.isMatch || this.playing) return false;
    if (this.countdown) {
      client.send({ t: 'error', message: 'Geri sayım sırasında yer değiştirilemez.' });
      return false;
    }
    return true;
  }

  /** Boş koltuğa geç (§28 D2): istek gerekmez. Dolu koltuk için yer isteği gerekir. */
  private moveTo(client: Client, seat: number, to: unknown) {
    if (!seatIdx(to) || to === seat || !this.seatsOpen(client)) return;
    if (this.seats[to]?.human) return client.send({ t: 'error', message: 'Bu koltuk dolu; yer isteyebilirsin.' });
    const s = this.seats[seat]!;
    this.seats[to] = s; // oyun sonundan kalan bot koltuğu (insan değil) da boş sayılır
    this.seats[seat] = null;
    if (this.hostSeat === seat) this.hostSeat = to;
    [this.racks[seat], this.racks[to]] = [this.racks[to], this.racks[seat]];
    this.seatsChanged([seat, to], [s.token]);
  }

  /** Dolu koltuktaki oyuncudan yer iste (§28 D3–D4). Boşalmışsa doğrudan geçer. */
  private requestSwap(client: Client, seat: number, to: unknown) {
    if (!seatIdx(to) || to === seat || !this.seatsOpen(client)) return;
    const target = this.seats[to];
    if (!target?.human) return this.moveTo(client, seat, to);
    const me = this.seats[seat]!;
    if (this.swapRejectCount(me.token, target.token) >= SWAP_MAX_REJECTS) return client.send({ t: 'error', message: 'Bu oyuncu isteğini iki kez reddetti.' });
    if (this.swapReqs.some((r) => r.from === me.token)) return client.send({ t: 'error', message: 'Bekleyen bir isteğin var.' });
    if (!target.client) return client.send({ t: 'error', message: 'Bu oyuncunun bağlantısı yok.' });
    this.swapReqs.push({ from: me.token, to: target.token, until: Date.now() + SWAP_REQ_MS * this.timing.scale });
    this.armSwapTimer();
    this.broadcastLobby();
  }

  /** Gelen yer isteğine cevap (§28 D3): kabulde ikisi yer değişir; ret sayılır (iki ret = kilit). */
  private answerSwap(client: Client, seat: number, from: unknown, accept: boolean) {
    if (!seatIdx(from) || this.isMatch || this.playing) return;
    const me = this.seats[seat]!;
    const asker = this.seats[from];
    const i = this.swapReqs.findIndex((r) => r.to === me.token && r.from === asker?.token);
    if (i < 0 || !asker) return;
    if (accept && this.countdown) return void client.send({ t: 'error', message: 'Geri sayım sırasında yer değiştirilemez.' });
    this.swapReqs.splice(i, 1);
    if (!accept) {
      this.addSwapReject(asker.token, me.token);
      this.armSwapTimer();
      this.broadcastLobby();
      return;
    }
    this.seats[from] = me;
    this.seats[seat] = asker;
    if (this.hostSeat === seat) this.hostSeat = from;
    else if (this.hostSeat === from) this.hostSeat = seat;
    [this.racks[seat], this.racks[from]] = [this.racks[from], this.racks[seat]];
    this.seatsChanged([seat, from], [me.token, asker.token]);
  }

  /**
   * Koltuk değişti: yalnız yer değiştirenlerin "Hazırım"ı düşer (geri sayım varsa iptal, §28 D5);
   * yer değiştirenlerin bekleyen istekleri düşer, onlara karşı retler (kilitler) sıfırlanır (§28 D4).
   */
  private seatsChanged(seats: number[], movers: string[]) {
    for (const i of seats) this.ready.delete(i);
    this.dropSwaps(movers);
    for (const k of [...this.swapRejects.keys()]) if (movers.includes(k.slice(k.indexOf('>') + 1))) this.swapRejects.delete(k);
    this.broadcastLobby();
  }

  /** Bekleyen istekleri düşürür (ret sayılmaz): verilen jetonları içerenler ya da (boşsa) hepsi. */
  private dropSwaps(tokens?: string[]) {
    const before = this.swapReqs.length;
    this.swapReqs = tokens ? this.swapReqs.filter((r) => !tokens.includes(r.from) && !tokens.includes(r.to)) : [];
    if (this.swapReqs.length !== before || !this.swapReqs.length) this.armSwapTimer();
  }

  private swapRejectCount(from: string, to: string): number {
    return this.swapRejects.get(`${from}>${to}`) ?? 0;
  }

  private addSwapReject(from: string, to: string) {
    this.swapRejects.set(`${from}>${to}`, this.swapRejectCount(from, to) + 1);
  }

  /** En yakın istek bitişine tek zamanlayıcı kurar; dolan istek ret sayılır. */
  private armSwapTimer() {
    if (this.swapTimer) clearTimeout(this.swapTimer);
    this.swapTimer = null;
    if (!this.swapReqs.length) return;
    const next = Math.min(...this.swapReqs.map((r) => r.until));
    this.swapTimer = setTimeout(() => {
      this.swapTimer = null;
      const now = Date.now();
      const gone = this.swapReqs.filter((r) => r.until <= now);
      this.swapReqs = this.swapReqs.filter((r) => r.until > now);
      for (const r of gone) this.addSwapReject(r.from, r.to);
      this.armSwapTimer();
      if (gone.length) this.broadcastLobby();
    }, Math.max(0, next - Date.now()));
  }

  /** Oyunculara ve eski istemcilere gösterilen oynanacak liste: serbest sıra · seçili eller · Kısa'da kısa liste. */
  private playList(): number[] | null {
    if (this.order) return [...this.order];
    if (this.rules) return this.rules;
    return this.length === 'short' && this.ruleOrder === 'classic' ? [...SHORT_ORDER] : null;
  }

  /** Bu oyunda masanın görünümü: Maç Ara'da masa seviyesi, arkadaş odasında o andaki kurucunun masası; yoksa null. */
  private masaGorunumu(): MasaGorunumu | null {
    if (this.isMatch) return this.table ? { seviye: cleanTable(this.table) } : null; // tanımadığı masada istemci sade kenar çizer
    const host = this.seats[this.hostSeat];
    const cuha = host?.human ? cleanFeltId(this.kartOf(host)?.felt) : undefined;
    return cuha ? { cuha } : null;
  }

  start() {
    let b = 0;
    const names = this.seats.map((s) => (s?.human || s?.kadro !== undefined ? s.name : BOT_NAMES[b++ % BOT_NAMES.length]));
    const bots = this.seats.map((s) => !s?.human);
    // K11: bot koltuğu katalogdan rastgele ıstaka alır (koltuğa sabit; kart yalnız ıstakayı taşır)
    const profiles = this.seats.map((s, i) =>
      s && (s.human || s.kadro !== undefined)
        ? { avatar: yuzAcik(s.avatar, s.yuz), color: s.color, card: this.kartOf(s), owner: s.owner, ciftOkey: ciftOkeyOn(s.ciftOkey), ciftOkeyMor: ciftOkeyOn(s.ciftOkeyMor), ...seriAlan(s.seri) }
        : { avatar: BOT_AVATARS[i % BOT_AVATARS.length], color: 0x4a4f57, card: { level: 1, badges: 0, games: 0, wins: 0, rack: botRack(secureRand()) } },
    );
    // gelişmiş el seçimi (serbest sıra, tekrarlı) Game fixedOrder ile oynanır; seçili eller customOrder ile (§28 B4)
    const fixedOrder = this.fixedOrder ?? this.order ?? undefined;
    const length = this.order && !this.fixedOrder ? 'full' : this.length;
    this.dropSwaps();
    this.game = new Game({ secure: true, mode: this.mode, ruleOrder: this.ruleOrder, length, customOrder: this.rules ?? undefined, fixedOrder, names, bots, profiles, customContracts: this.customs.length ? this.customs : undefined });
    const masa = this.masaGorunumu();
    if (masa) this.game.state.masa = masa;
    this.counted = false;
    this.okeyMail = [];
    this.passPts = [];
    this.odulKalan.clear();
    this.odulSoruldu = false;
    this.awayWins = [];
    this.seriNo = this.isMatch ? newToken() : '';
    this.askida = false;
    for (const s of this.seats) if (s?.dolan) s.dolan = 0;
    this.turlar = this.kopukOdul ? this.seats.map(() => ({ top: 0, kopuk: 0 })) : null;
    this.sayim = this.onSayi && this.isMatch ? this.seats.map(() => ({ tur: 0, dolan: 0, kopuk: 0 })) : null;
    this.checkpointKey = '';
    this.pinned = null;
    this.turnClock = null;
    this.lateDraw = -1;
    this.kadroClock = null;
    this.kadroSon = '';
    this.kadroPlan = null;
    this.ritimler = [];
    this.kadroOturan.clear();
    this.clearKadroHazir();
    this.pause = null;
    this.endVote();
    this.pauseUsed = [];
    this.pauseRound = null;
    this.roundStarted();
    this.broadcastLobby();
    this.broadcast(this.game.state.log.slice(-1));
    this.schedule();
    // §54 K9: online odadaki botlardan biri oyun başında selam verir (seyrek; bot başına oyunda en çok 2)
    this.botEmotes.clear();
    const botSeats = this.seats.map((s, i) => (s?.human ? -1 : i)).filter((i) => i >= 0);
    if (botSeats.length && this.humans > 0) {
      const seat = botSeats[Math.floor(secureRand() * botSeats.length)];
      if (!this.tempo) this.botEmote(seat, 'hi', 1800 + secureRand() * 1200);
      else if (secureRand() < 0.5) this.botEmote(seat, 'hi', 1800 + kadroSure(this.tempo.hazir, 1, 0.5, secureRand));
    }
  }

  // ---------------------------------------------------------------- hazır ifadeler (§54 K9)

  /** Oyuncunun ifadesi: yalnız listedeki ve oyuncuya açık kimlik, koltuk başına 10 sn'de 3 (fazlası sessizce düşer). */
  private emote(seat: number, id: unknown) {
    if (!ifadeAcik(id, this.seats[seat]?.ifade)) return;
    if (!this.emoteLimit.allow(seat, Date.now())) return;
    this.sendEmote(seat, id);
  }

  /**
   * Hediye (gifts.ts): gönderenin KP'si hesapta düşülür, alıcıya KP gitmez, masadaki herkese yayınlanır.
   * rel: gönderenin görünümünde alıcı koltuğu (1..3). Ret nedenleri yalnız gönderene, KP düşmeden.
   * Taban koruması (görünmez): koltuk başına tek bekleyen gönderim ve kayan pencere.
   */
  private gift(seat: number, rel: unknown, id: unknown) {
    const def = giftById(id);
    const s = this.seats[seat];
    if (!def || !this.game || !s?.human || !s.hediye || typeof rel !== 'number' || !Number.isInteger(rel) || rel < 1 || rel >= SEATS) return;
    const to = (seat + rel) % SEATS;
    // bot koltuğu (seats[to] boş, oyunda bot): hep kabul eder
    const r = this.seats[to];
    if (!r && !this.game.state.players[to]) return;
    const no = (reason: Exclude<GiftResult, 'ok'>) => this.seats[seat]?.client?.send({ t: 'giftNo', id: def.id, to: rel, reason });
    if (r?.human && (!r.hediye || r.giftOff)) return no('kapali');
    if (r?.human && r.giftOff === undefined) return no('bekle');
    if (this.giftBusy.has(seat) || !this.giftLimit.allow(seat, Date.now())) return no('bekle');
    const charge = this.onGiftCharge;
    if (!s.acct || !charge) return no('hesap');
    const key = `${this.code}:${newToken().slice(0, 16)}`;
    const game = this.game;
    this.giftBusy.add(seat);
    void charge(s.acct, key, def.kp)
      .catch((): GiftResult => 'hata')
      .then((res) => {
        this.giftBusy.delete(seat);
        // kişi aynı (koltuk nesnesi aynı); bağlantısı koptuysa ödeme bildirimi profil okunurken gelir (açık borç)
        if (this.seats[seat] !== s) return;
        if (res !== 'ok') return no(res);
        s.client?.send({ t: 'giftPaid', id: def.id, kp: def.kp, key });
        if (this.game === game) this.sendGift(seat, to, def.id);
      });
  }

  /** Bildirme: oyundan çıkan oyuncunun koltuğu da bildirilebilir (hesap kaydı koltukta kalır). */
  private report(seat: number, rel: unknown, neden: unknown) {
    const send = this.onReport;
    const s = this.seats[seat];
    if (!send || !this.game || !s?.human || !isBildirNeden(neden) || typeof rel !== 'number' || !Number.isInteger(rel) || rel < 1 || rel >= SEATS) return;
    const reply = (r: BildirHak) => this.seats[seat] === s && s.client?.send({ t: 'reported', to: rel, ...bildirYanit(r) });
    if (!s.acct) return void reply('hesap');
    if (this.reportBusy.has(seat)) return void reply('bekle');
    const r = this.seats[(seat + rel) % SEATS];
    const kadro = !!r && !r.human && !r.acct && (r.kadro !== undefined || this.kadroOturan.has((seat + rel) % SEATS));
    const target = kadro ? { acct: kadroHesabi(r.name), ad: r.name } : r?.acct && r.acct !== s.acct ? { acct: r.acct, ad: r.name } : null;
    this.reportBusy.add(seat);
    void send(s.acct, target, neden, this.code)
      .catch((): BildirHak => 'hata')
      .then((res) => {
        this.reportBusy.delete(seat);
        reply(res);
      });
  }

  private sendGift(from: number, to: number, id: string) {
    this.seats.forEach((s, i) => s?.hediye && s.client?.send({ t: 'gift', from: (from - i + SEATS) % SEATS, to: (to - i + SEATS) % SEATS, id }));
    for (const c of this.spectators) if (this.giftSpectators.has(c)) c.send({ t: 'gift', from, to, id });
  }

  /** Herkese (gönderen dahil) alıcının görünüm sırasıyla; gizli izleyiciye gerçek sırayla. */
  private sendEmote(seat: number, id: string) {
    this.seats.forEach((s, i) => s?.client?.send({ t: 'emote', seat: (seat - i + SEATS) % SEATS, id }));
    for (const c of this.spectators) c.send({ t: 'emote', seat, id });
  }

  /** Bot ifadesi biraz gecikmeyle; koltuk hâlâ botsa ve bu oyunda sınırı dolmadıysa. */
  private botEmote(seat: number, id: string, delayMs: number) {
    const n = this.botEmotes.get(seat) ?? 0;
    if (n >= BOT_EMOTE_MAX) return;
    this.botEmotes.set(seat, n + 1);
    const game = this.game;
    const t = setTimeout(() => {
      this.emoteTimers = this.emoteTimers.filter((x) => x !== t);
      if (!game || this.game !== game || this.seats[seat]?.human) return;
      this.sendEmote(seat, id);
    }, delayMs * this.timing.scale);
    this.emoteTimers.push(t);
  }

  /** Biri eli bitirdi: bitirmeyen botlardan biri ara sıra (yarı yarıya) tebrik eder. */
  private botCongrats(winner: number) {
    if (this.humans === 0 || secureRand() >= 0.5) return;
    const bots = this.seats
      .map((s, i) => (s?.human || i === winner || (this.botEmotes.get(i) ?? 0) >= BOT_EMOTE_MAX ? -1 : i))
      .filter((i) => i >= 0);
    if (bots.length) this.botEmote(bots[Math.floor(secureRand() * bots.length)], 'congrats', 1200 + secureRand() * 800);
  }

  /**
   * Oyun bitti: pot (ücreti kesilen oyuncuların girişleri) bu oyuncular arasında en düşük puanı
   * alanındır (botlar pot kazanmaz; eşitlikte bölünür). Diğerlerine "kaybettin" bildirilir. Eşleşme kadrosu da ücretini
   * ödemiş sayılır: pota katılır ve potu alabilir.
   */
  private payOut() {
    this.countGame();
    const g = this.game;
    if (this.paidOut || !g || g.state.phase !== 'gameOver' || this.fee <= 0 || !this.charged.length) return;
    this.paidOut = true;
    const pot = this.fee * this.potOrtaklari().length;
    const winners = this.potWinners(g);
    const share = Math.floor(pot / Math.max(1, winners.length));
    for (const i of this.charged) {
      if (winners.includes(i)) this.kpGonder(i, 'pot', share);
      // "kaybettin" bildirimi ücretin bir kısmını geri alma hakkı da açar
      else if (!KOPUK_KAPSAM.pot || !this.kopukKaldi(i)) this.seats[i]?.client?.send({ t: 'economy', kind: 'lost', amount: this.fee, table: this.table });
    }
  }

  /** İlk el bitti: masadaki misafirlerin maçı sayılır (bir kez; başka gerçek oyuncu yoksa sayılmaz). */
  private countGuests(g: Game) {
    if (!this.isMatch || !g.state.history.length || !this.seats.some((s) => s?.guest)) return;
    const accts = this.seats.flatMap((s) => (s?.guest ? [s.guest] : []));
    for (const s of this.seats) if (s) s.guest = undefined;
    this.requestPersist();
    if (this.seats.filter((s) => s?.human).length + this.kadroKoltuklari().length < 2) return;
    try {
      this.onGuestGame?.([...new Set(accts)], newToken());
    } catch {
      /* sayaç oyunu etkilemez */
    }
  }

  /** Potta payı olan koltuklar: ücreti kesilenler ve oyunun başından beri oturan kadro. */
  private potOrtaklari(): number[] {
    return [...this.charged, ...this.kadroKoltuklari()];
  }

  /** Potu alan koltuklar: pottaki en düşük puan (eşitlikte hepsi). Oyunun çoğunu kopuk geçiren alamaz; kimse kalmazsa boş. */
  private potWinners(g: Game): number[] {
    const score = (i: number) => g.state.players[i].score;
    const pot = this.potOrtaklari().filter((i) => !KOPUK_KAPSAM.pot || !this.kopukKaldi(i));
    const best = Math.min(...pot.map(score));
    return pot.filter((i) => score(i) === best);
  }

  /**
   * Koltuğun online masa sayacına yazılacak özeti (masa.ts). Yalnız eşleşmeyle kurulmuş masanın ilk oyunu ve
   * masaya başka bir oyuncu da oturduysa; yoksa undefined.
   */
  private masaGame(g: Game, seat: number, place: number): MasaGame | undefined {
    if (!this.table || !this.masaSayilir(seat) || (KOPUK_KAPSAM.masa && this.kopukKaldi(seat))) return undefined;
    const { okeys, cifts, eli } = this.ownOkeys(seat);
    const hands = g.state.history.length;
    const won = g.state.history.filter((r) => r.winner === seat).length;
    return { id: newToken(), table: cleanTable(this.table), win: this.potWinners(g).includes(seat), xp: onlineGameXp({ hands, won, place, okeyXp: okeyReward(okeys, cifts, eli).xp }) };
  }

  /** Eşleşmeyle kurulmuş masanın ilk oyunu ve masaya başka hesaplı bir gerçek oyuncu ya da eşleşme kadrosu da oturdu. */
  private masaSayilir(seat: number): boolean {
    if (!this.isMatch || this.paidOut || !this.charged.includes(seat)) return false;
    const acct = this.seats[seat]?.acct;
    return this.kadroKoltuklari().length > 0 || this.charged.some((j) => j !== seat && this.seats[j]?.acct !== acct);
  }

  /**
   * Parça kutusu için biten oyun: Maç Ara oyununda oturan her hesap; başka odada yalnız sunucunun test oyuncusu olarak
   * doğruladığı koltuk (öbürleri için hesaba hiç gidilmez). Aynı hesap iki koltuktaysa bir kez.
   */
  private kutular(g: Game) {
    const sor = this.onKutu;
    if (!sor) return;
    const ozelEl = isCustomGame(g.state);
    this.seats.forEach((s, i) => {
      const acct = s?.human ? s.acct : undefined;
      if (!acct || this.seats.findIndex((x) => x?.human && x.acct === acct) !== i) return;
      if (KOPUK_KAPSAM.kutu && this.kopukKaldi(i)) return;
      const mac = !ozelEl && this.masaSayilir(i);
      if (!mac && (this.isMatch || !s!.tester)) return;
      const score = g.state.players[i].score;
      const place = 1 + g.state.players.filter((p) => p.score < score).length;
      sor(acct, { id: newToken(), place, hands: g.state.history.length, ...(mac ? {} : { ozel: true as const }) })
        .then((r) => {
          if (r) this.seats.find((x) => x?.human && x.acct === acct)?.client?.send(typeof r === 'string' ? { t: 'kutu', id: r } : { t: 'kutuYok', neden: r.yok });
        })
        .catch(() => {});
    });
  }

  /** §61 Faz B: oyun bittiğinde (bir kez) koltuğu insan olan doğrulanmış hesaplar bildirilir. */
  private countGame() {
    const g = this.game;
    if (this.counted || !g || g.state.phase !== 'gameOver') return;
    this.okeyMail = this.okeyMailNow();
    this.passPts = this.passPtsNow();
    this.counted = true;
    this.requestPersist();
    this.kutular(g);
    // §82: özel el içeren oyun (karışık dahil, TAMAMI) hesaplara sayılmaz
    if (isCustomGame(g.state)) return;
    const results = this.results(g);
    this.seats.forEach((s, i) => {
      const r = s?.human && s.acct ? results.find((x) => x.id === s.acct && !x.mail && !x.cifts) : undefined;
      if (!r || this.seats.findIndex((x) => x?.human && x.acct === s!.acct) !== i) return;
      const masa = this.masaGame(g, i, r.place);
      if (masa) r.masa = masa;
      if (this.kopukKaldi(i)) r.kopuk = true;
      if (this.table && this.masaSayilir(i)) r.seri = { id: this.seriKimlik(), win: !r.kopuk && this.potWinners(g).includes(i) };
      const sayim = this.sayimOf(i);
      if (sayim) r.sayi = { id: this.seriKimlik(), galip: this.potWinners(g).includes(i), ...sayim };
      if (this.onOdulKalan) r.odul = { id: newToken(), tur: this.oyunTuru(i) };
      const { okeys, cifts, eli } = this.ownOkeys(i);
      if (this.okeyMail[i] > 0) r.mail = { id: `o:${newToken()}`, okeys, cifts, ...(eli ? { eli } : {}) };
      if (!cifts) return;
      // çift okey rozeti: hesaba yazılır, masada hemen görünür; Çift Eli'nde kazanıldıysa mor (ikisi de olduysa mor)
      r.cifts = cifts;
      const end = ciftOkeyEnd(Date.now());
      s!.ciftOkey = g.state.players[i].ciftOkey = end;
      if (eli) {
        r.mor = true;
        s!.ciftOkeyMor = g.state.players[i].ciftOkeyMor = end;
      }
    });
    if (results.length) {
      try {
        this.onGameOver?.(results);
      } catch {
        /* sayaç oyunu etkilemez */
      }
    }
  }

  /** Biten oyunun hesaplara gidecek özeti: koltuğu insan olan doğrulanmış hesaplar, her hesap bir kez. */
  private results(g: Game): GameOverResult[] {
    return gameOverResults(
      g.state.history,
      g.state.players.map((p) => p.score),
      this.seats.map((s) => (s?.human && s.acct ? s.acct : null)),
    );
  }

  /**
   * Koltuk başına hesaba yazılacak Küt Pass puanı: hesaba giden özetten, hesabın kullandığı işlevle. 0: yazılmaz
   * (hesap doğrulanmamış, özel elli oyun, o ay Pass yok ya da aynı hesabın ikinci koltuğu).
   */
  private passPtsNow(): number[] {
    if (this.counted) return this.passPts;
    return this.passHam().map((n, i) => (n ? this.odulKesik(i, n, 0).pass : 0));
  }

  /** Koltuk başına Pass puanı, günlük sınırdan önce. */
  private passHam(): number[] {
    const g = this.game;
    if (!g || g.state.phase !== 'gameOver' || isCustomGame(g.state) || !passThemeOf(passMonthKey(Date.now()))) return [];
    const results = this.results(g);
    return this.seats.map((s, i) => {
      if (KOPUK_KAPSAM.pass && this.kopukKaldi(i)) return 0;
      const r = s?.human && s.acct ? results.find((x) => x.id === s.acct) : undefined;
      return r && this.seats.findIndex((x) => x?.human && x.acct === r.id) === i ? passGamePoints(r) : 0;
    });
  }

  /** Oyunun ödül sınırındaki türü. Çıkan ya da kopan oyuncunun hesabı da masada oturmuş sayılır. */
  private oyunTuru(seat: number): OyunTuru {
    if (this.masaSayilir(seat)) return 'mac';
    const acct = this.seats[seat]?.acct;
    return this.seats.some((s) => s?.acct && s.acct !== acct) ? 'oda' : 'bot';
  }

  private odulKesik(seat: number, pass: number, okey: number) {
    if (!this.onOdulKalan) return { pass, okey };
    return odulKes(this.oyunTuru(seat), pass, okey, this.odulKalan.get(this.seats[seat]?.acct ?? ''), Date.now());
  }

  /** Son el başlayınca (ya da oda son elde kayıttan dönünce) hesapların kalan hakkı bir kez sorulur. */
  private odulSor() {
    const s = this.game?.state;
    const sor = this.onOdulKalan;
    if (!sor || !s || this.odulSoruldu || s.phase === 'gameOver' || s.roundIndex !== s.lastRound || isCustomGame(s)) return;
    this.odulSoruldu = true;
    const accts = this.seats.flatMap((x, i) => (x?.human && x.acct && this.oyunTuru(i) !== 'mac' ? [x.acct] : []));
    for (const acct of new Set(accts))
      sor(acct)
        .then((k) => k && this.game?.state === s && this.odulKalan.set(acct, k))
        .catch(() => {});
  }

  /** Günlük sınır bu oyunun ödülünü azalttı mı (yalnız sayılmış oyunda, yalnız ayar açıkken). */
  private sinirAlanlari(seat: number): { passSinir?: true; okeySinir?: true } {
    if (!this.onOdulKalan || !this.counted) return {};
    const okey = this.okeyMail[seat] ?? -1;
    const { okeys, cifts, eli } = this.ownOkeys(seat);
    return {
      ...((this.passHam()[seat] ?? 0) > (this.passPts[seat] ?? 0) ? { passSinir: true } : {}),
      ...(okey >= 0 && okeyReward(okeys, cifts, eli).kp > okey ? { okeySinir: true } : {}),
    };
  }

  /** Bu koltuktaki oyuncu oyunun çoğunu kopuk mu geçirdi (yalnız ayar açıkken başlamış oyunda). */
  private kopukKaldi(seat: number): boolean {
    return !!this.kopukOdul && !!this.seats[seat]?.human && kopukGecti(this.turlar?.[seat], this.kopukOdul);
  }

  /** Koltuk bir turunu tamamladıysa sayılır; bağlı değilken sunucunun bitirdiği tur kopuktur. Yayından önce çağrılır. */
  private turSay(seat: number, events: readonly GameEvent[]) {
    const t = this.turlar?.[seat];
    const n = this.sayim?.[seat];
    const s = this.seats[seat];
    if ((!t && !n) || !s?.human || !events.some((e) => (e.type === 'discard' || e.type === 'roundEnd') && e.seat === seat)) return;
    if (t) {
      t.top++;
      if (!s.client) t.kopuk++;
    }
    if (n) {
      n.tur++;
      if (!s.client) n.kopuk++;
    }
  }

  /** Oyun sonu durumunda Küt Pass puanı; yazılmadıysa alan yok. */
  private passField(seat: number): { passPts?: number } {
    const passPts = this.passPtsNow()[seat] ?? 0;
    return passPts > 0 ? { passPts } : {};
  }

  /**
   * Koltuk başına posta kutusuna düşecek okey ödülü (KP). Hesabı doğrulanmamış ya da ödülü kutudan almayı bilmeyen
   * istemci -1'dir (KP'sini eskisi gibi kendisi ekler); aynı hesap iki koltuktaysa bir kez. Oyuncu kopukken yerine
   * botun bitirdiği el sayılmaz.
   */
  private okeyMailNow(): number[] {
    if (this.counted) return this.okeyMail;
    const g = this.game;
    if (!g || g.state.phase !== 'gameOver' || isCustomGame(g.state)) return [];
    const accts = this.seats.map((s) => (s?.human && s.acct ? s.acct : null));
    return this.seats.map((s, i) => {
      if (!s?.okeyPosta || !accts[i] || accts.indexOf(accts[i]) !== i) return -1;
      const { okeys, cifts, eli } = this.ownOkeys(i);
      return this.odulKesik(i, 0, okeyReward(okeys, cifts, eli).kp).okey;
    });
  }

  /** Oyun sonu durumunda okey ödülünün alanları; ödülden posta kutusu sorumlu değilse hiçbiri gelmez. */
  private okeyFields(seat: number): { okeyMail?: number; okeyXp?: number; ciftOkey?: number; ciftEliOkey?: number } {
    const okeyMail = this.okeyMailNow()[seat] ?? -1;
    if (okeyMail < 0) return {};
    const { okeys, cifts, eli } = this.ownOkeys(seat);
    return { okeyMail, okeyXp: okeyReward(okeys, cifts, eli).xp, ...(cifts ? { ciftOkey: cifts } : {}), ...(eli ? { ciftEliOkey: eli } : {}) };
  }

  /** Koltuğun kendi okeyle bitirdiği eller (kopukken yerine botun bitirdikleri hariç); cifts okeys'e, eli cifts'e dahil. */
  private ownOkeys(seat: number): { okeys: number; cifts: number; eli: number } {
    const own = this.game!.state.history.filter((_, n) => !this.awayWins.includes(n));
    const cift = own.filter((r) => r.winner === seat && r.finishType === 'ciftOkey');
    return { okeys: okeyWins(own, seat), cifts: cift.length, eli: cift.filter((r) => r.ciftEli).length };
  }

  /** Bağlı insan koltukları. */
  private connectedHumans(): number[] {
    return this.seats.map((s, i) => (s?.human && s.client ? i : -1)).filter((i) => i >= 0);
  }

  /** El sonunda bağlı herkes sonraki ele hazır mı (geri yüklenen odada dönüş payı bitmeden eksikler beklenir). */
  private allRoundReady(): boolean {
    if (Date.now() < this.graceUntil && this.seats.some((s) => s?.human && !s.client)) return false;
    const h = this.connectedHumans();
    return h.length > 0 && h.every((i) => this.roundReady.has(i)) && this.kadroKoltuklari().every((i) => this.roundReady.has(i));
  }

  // ---------------------------------------------------------------- eşleşme kadrosu (kadro.ts)

  /** Koltukta kadrodan oturan var mı (gerçek koltuk sırası). */
  private kadroMu(): boolean[] {
    return this.seats.map((s) => !!s && !s.human && s.kadro !== undefined);
  }

  private kadroKoltuklari(): number[] {
    return this.kadroMu().flatMap((x, i) => (x ? [i] : []));
  }

  private ritim(seat: number): KadroRitmi {
    const s = this.seats[seat]!;
    return (this.ritimler[seat] ??= new KadroRitmi(this.tempo!, s.kadro!, s.name, secureRand));
  }

  /** Kadro koltuğunun sıradaki hamlesi; art arda dizilecek perler teker teker çıkar. */
  private kadroHamlesi(seat: number, oyna: boolean): Action {
    const g = this.game!;
    const key = this.turnKey();
    if (this.kadroPlan?.key !== key || !this.kadroPlan.hamleler.length) this.kadroPlan = { key, hamleler: hamleParcala(g, seat, decideBotAction(g, seat, this.seats[seat]!.kadro)) };
    const h = this.kadroPlan.hamleler;
    return oyna ? h.shift()! : h[0];
  }

  /**
   * Kadro koltuğunun şu anki hamlesine kalan süre (ms). Hamle başına bir kez belirlenir: birinin bağlanıp kopması
   * yeniden kurdurmaz. Oyuncu süresini hiçbir zaman aşmaz.
   */
  private kadroGecikme(seat: number, now: number, hold: number): number {
    const g = this.game!;
    const sc = this.timing.scale;
    const key = this.turnKey();
    if (this.kadroClock?.key !== key) {
      const a = this.kadroHamlesi(seat, false);
      const faz = this.phaseMs(seat);
      const gecen = Math.max(0, faz - (this.turnClock!.at - now - hold) / sc);
      const per = a.type === 'lay' ? a.melds.length : 1;
      const ms = this.ritim(seat).hamle(hamleTuru(g, seat, a, this.kadroSon === key), hamleZorlugu(g, seat, a), g.state.roundIndex, faz, gecen, this.kadroSon !== key, per);
      this.kadroClock = { key, at: now + hold + ms * sc };
    }
    return Math.max(0, this.kadroClock.at - now);
  }

  private clearKadroHazir() {
    for (const t of this.kadroHazir?.timers ?? []) clearTimeout(t);
    this.kadroHazir = null;
  }

  /** El sonu: kadro koltukları, öbür oyuncular gibi, kısa bir süre sonra hazır verir. */
  private armKadroHazir() {
    const round = this.game!.state.roundIndex;
    if (!this.tempo || this.kadroHazir?.round === round) return;
    this.clearKadroHazir();
    const sc = this.timing.scale;
    const ver = (seat: number, ms: number): ReturnType<typeof setTimeout> =>
      setTimeout(() => {
        const s = this.game?.state;
        if (s?.phase !== 'roundOver' || s.roundIndex !== round) return;
        // duran oyunda kimse hazır veremez: oyun sürünce
        if (this.pause) return void this.kadroHazir?.timers.push(ver(seat, 1000 * sc));
        this.setRoundReady(seat, true);
      }, ms);
    this.kadroHazir = { round, timers: this.kadroKoltuklari().map((i) => ver(i, this.ritim(i).hazir(round) * sc)) };
  }

  /** Oyun bitti: kadro koltukları, öbür oyuncular gibi, bir süre sonra masadan ayrılır. */
  private armKadroCikis() {
    const game = this.game;
    if (!this.tempo || this.kadroHazir) return;
    const timers = this.kadroKoltuklari().map((i) =>
      setTimeout(() => {
        if (this.game !== game) return;
        this.racks[i] = this.racksOut()[i];
        this.seats[i]!.kadro = undefined;
        this.kadroOturan.add(i);
        this.broadcastPresence();
        this.broadcastLobby();
      }, this.ritim(i).cikis() * this.timing.scale),
    );
    this.kadroHazir = { round: -1, timers };
  }

  /** Oyunculara giden ıstakalar: kadro koltuğunun dizilimi elinden kurulur. */
  private racksOut(): (RackLayout | null)[] {
    const g = this.game!;
    const kadro = this.kadroMu();
    const c = g.contract;
    return this.racksNow().map((r, i) => {
      if (!kadro[i]) return r;
      const by = c.mode === 'ciftEli' ? 'cift' : this.seats[i]!.kadro! & 1 ? 'kut' : 'seri';
      return kadroDizilimi(g.state.players[i].hand, by, c.reqs);
    });
  }

  /** Yeni el süreyle kendiliğinden başlar mı: yalnız maçta ya da masada bağlı kimse yokken. */
  private nextAuto(): boolean {
    return this.isMatch || this.connectedHumans().length === 0;
  }

  /** Oyuncu el sonunda hazır verdi ya da geri aldı. Masada tek insan varsa beklenecek kimse yok: hemen geçer. */
  private setRoundReady(seat: number, on: boolean) {
    const ayni = this.roundReady.has(seat) === on;
    if (on) this.roundReady.add(seat);
    else this.roundReady.delete(seat);
    if (on && this.seats.filter((s) => s?.human).length === 1 && !this.kadroKoltuklari().length) return this.act(seat, { type: 'nextRound' }, null);
    this.schedule(); // sayım değiştiyse kendisi yayınlar
    if (!ayni) this.broadcast([]);
  }

  private act(seat: number, action: Action, client: Client | null) {
    const g = this.game;
    if (!g) return;
    // dağıtma sürerken gelen hamle (dağıtmayı bilmeyen eski istemci): kalanı hemen dağıtılır, hamle geçerli
    if (action.type !== 'nextRound' && this.deal && !dealDone(this.deal)) this.finishDeal(true);
    // gördüğü durumda sıra başkasında: yanıt da ona göre
    if (this.soruGizli() && g.state.claim?.pair && seat !== g.state.current && seat !== this.turnSeat()) {
      client?.send({ t: 'error', message: 'Sıra sende değil.' });
      return;
    }
    const r = g.act(seat, action);
    if (!r.ok) {
      client?.send({ t: 'error', message: r.error, ...(r.parts ? { parts: r.parts } : {}) });
      return;
    }
    this.pinned = null;
    this.sureGeri(seat, action);
    this.turSay(seat, r.events);
    if (r.events.some((e) => e.type === 'roundStart')) this.roundStarted();
    this.broadcast(r.events);
    this.payOut();
    this.schedule();
  }

  // ---------------------------------------------------------------- sıra / botlar

  /**
   * Yeni el başladı: dağıtmayı bilen bir istemci masadaysa dağıtma başlar (§34). Dağıtan bağlı bir insan
   * ve ayarı açıksa dokunarak dağıtır, değilse hemen otomatik. Kimse bilmiyorsa eskisi gibi yalnız bekleme.
   */
  private roundStarted() {
    const now = Date.now();
    const sc = this.timing.scale;
    const s = this.game!.state;
    const knows = this.seats.some((x) => x?.human && x.client && x.deal !== undefined);
    if (!knows) {
      this.deal = null;
      this.holdUntil = now + this.timing.roundHoldMs * sc;
      return;
    }
    // K23 (N31): dağıtma her elde kendiliğinden (dokunarak dağıtma kalktı)
    this.deal = newDeal(s.starter, false, now, sc);
    if (dealDone(this.deal)) this.holdUntil = now + dealTail(this.deal, now) + this.timing.roundHoldMs * sc;
  }

  /**
   * Dağıtma bitti (auto: kalan kendiliğinden). Oyun, dağıtmanın ekrandaki sonu ve el başı duyurusu
   * kadar bekler; sonra ilk sıra başlar. Herkese yeni dağıtma durumu gider.
   */
  private finishDeal(auto: boolean) {
    const d = this.deal;
    if (!d) return;
    const now = Date.now();
    if (auto) dealAuto(d, now);
    this.holdUntil = now + dealTail(d, now) + this.timing.roundHoldMs * this.timing.scale;
    this.broadcast([]);
    this.schedule();
  }

  /** Sıradaki kimse, onun için zamanlayıcı kurar: bot hemen (gecikmeli), insan süre dolunca. */
  private schedule() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.timerKind = null;
    const g = this.game;
    if (!g) return;
    this.countGuests(g);
    const s = g.state;
    const sc = this.timing.scale;
    if (this.pause) return this.runPause();
    if (this.vote && this.checkVote()) return;
    this.checkpoint();
    // el sonu bitti: hazırlar ve süre sonraki el sonuna (ya da odanın sonraki oyununa) taşınmaz
    if (s.phase !== 'roundOver') {
      this.roundReady.clear();
      this.goAt = 0;
      this.nextClock = null;
      this.clearKadroHazir();
    }

    if (s.phase === 'gameOver') return this.armKadroCikis();
    if (s.phase === 'roundOver' || s.current !== this.lateDraw) this.lateDraw = -1;
    const now = Date.now();
    // dağıtma sürüyor: kimse oynamaz; dağıtan dokunmazsa (ya da bağlantısı koparsa) kalan kendiliğinden dağıtılır
    const d = this.deal;
    if (d && !dealDone(d)) {
      const dealer = this.seats[d.dealer];
      if (!dealer?.human || !dealer.client || !dealer.deal) return this.finishDeal(true);
      this.timerSeat = d.dealer;
      this.deadline = d.until;
      this.timer = setTimeout(() => {
        this.timer = null;
        this.finishDeal(true);
      }, Math.max(0, d.until - now));
      return;
    }
    let delay: number;
    let kind: TimerKind;
    const seat = this.turnSeat();
    if (s.phase === 'roundOver') {
      kind = 'nextRound';
      this.armKadroHazir();
      // kayıttan dönen odada süre kayıttaki andan sürer
      if (this.pinned?.key === this.turnKey()) this.nextClock = { round: s.roundIndex, at: this.pinned.at };
      this.pinned = null;
      const had = this.goAt;
      // bağlı herkes hazır: 3-2-1; biri vazgeçer ya da biri geri dönerse sayım iptal
      if (!this.allRoundReady()) this.goAt = 0;
      else if (!this.goAt) this.goAt = now + READY_COUNTDOWN_MS * sc;
      // K8 N18: maçta yeni elin başlama anı el sonunda bir kez kurulur; birinin bağlanıp kopması süreyi baştan başlatmaz
      if (!this.nextAuto()) this.nextClock = null;
      else if (this.nextClock?.round !== s.roundIndex) this.nextClock = { round: s.roundIndex, at: now + this.timing.nextRoundMs * sc };
      const at = Math.min(this.goAt || Infinity, this.nextClock?.at ?? Infinity);
      // kurulan odada herkes hazır olana kadar beklenir (isteyen eli inceler)
      if (at !== Infinity) {
        this.timerKind = kind;
        this.timerSeat = seat;
        this.timerKey = '';
        this.deadline = at;
        this.timer = setTimeout(() => this.act(0, { type: 'nextRound' }, null), Math.max(0, at - now));
      }
      if (had !== this.goAt) this.broadcast([]);
      return;
    } else {
      const human = this.seats[seat]?.human && this.seats[seat]?.client;
      const away = this.seats[seat]?.human && !this.seats[seat]?.client;
      const hold = Math.max(0, this.holdUntil - now);
      if (human) {
        kind = s.phase === 'claim' ? 'claim' : 'turn';
        delay = hold + this.phaseMs(seat) * sc;
      } else if (away) {
        // kısa kopmalarda (sayfa yenileme, tünel) hemen bot oynamasın; sunucu yeniden başladıysa
        // herkesin yeniden bağlanması için pay bitene kadar da beklenir
        kind = 'away';
        delay = hold + Math.max((s.phase === 'claim' ? this.timing.claimMs : this.timing.disconnectGraceMs) * sc, this.graceUntil - now);
      } else {
        kind = 'bot';
        delay = hold + (s.phase === 'claim' ? 650 : s.phase === 'draw' ? 950 : 850) * sc;
      }
    }
    // insan sırası: bitiş anı sıra başında bir kez kurulur; kopup dönmek süreyi baştan başlatmaz (§29 karar 5)
    const key = this.turnKey();
    const humanTurn = !!this.seats[seat]?.human;
    const kadroTurn = !!this.tempo && !humanTurn && this.seats[seat]?.kadro !== undefined;
    if ((humanTurn || kadroTurn) && this.turnClock?.key !== key) {
      const hold = Math.max(0, this.holdUntil - now);
      this.turnClock = { key, at: now + hold + this.phaseMs(seat) * sc };
    }
    if (humanTurn && (kind === 'turn' || kind === 'claim')) delay = Math.max(0, this.turnClock!.at - now);
    if (kadroTurn) delay = this.kadroGecikme(seat, now, Math.max(0, this.holdUntil - now));
    // geri yüklenen sıra: kayıttaki bitiş anı geçerli (yeniden bağlanmak süreyi uzatmaz)
    const pin = this.pinned;
    if (pin) {
      if (pin.key === key) {
        delay = Math.max(0, pin.at - now);
        if (humanTurn && (kind === 'turn' || kind === 'claim')) this.turnClock = { key, at: pin.at };
        if (kadroTurn) this.kadroClock = { key, at: pin.at };
      } else this.pinned = null;
    }
    this.timerKind = kind;
    this.timerSeat = seat;
    this.timerKey = this.turnKey();
    this.deadline = now + delay;
    this.timer = setTimeout(() => this.autoPlay(seat), delay);
  }

  // ---------------------------------------------------------------- oyunu durdurma

  private isStaff(seat: number): boolean {
    const s = this.seats[seat];
    return !!s?.human && (s.tester === true || s.owner === true);
  }

  private onPause(client: Client, seat: number, op: unknown) {
    const p = this.pause;
    const v = this.vote;
    const err = (message: string) => client.send({ t: 'error', message });
    if (!this.playing) return;
    let ayni = false;
    switch (op) {
      case 'stop':
      case 'go':
        if (!this.isStaff(seat)) return err('Oyunu durdurup başlatma yetkin yok.');
        if (op === 'stop') return this.pauseGame(seat, true);
        if (!p || p.goAt) return;
        p.goAt = Date.now() + READY_COUNTDOWN_MS * this.timing.scale;
        break;
      case 'ready':
      case 'unready':
        if (!p || p.staff) return;
        ayni = p.ready.has(seat) === (op === 'ready');
        if (op === 'ready') p.ready.add(seat);
        else p.ready.delete(seat);
        break;
      case 'ask': {
        const why = this.pauseWhy(seat);
        if (why === 'durdu') return;
        if (why) return err(PAUSE_WHY_TEXT[why]);
        this.vote = { by: seat, until: Date.now() + PAUSE_VOTE_MS * this.timing.scale, yes: new Set([seat]), no: new Set() };
        this.voteTimer = setTimeout(() => {
          this.rejectVote();
          this.broadcast([]);
        }, PAUSE_VOTE_MS * this.timing.scale);
        break;
      }
      case 'yes':
      case 'no':
        if (!v || seat === v.by) return;
        ayni = v[op].has(seat);
        v.yes.delete(seat);
        v.no.delete(seat);
        v[op].add(seat);
        break;
      default:
        return;
    }
    if (p) this.schedule();
    else if (this.checkVote()) return;
    if (!ayni) this.broadcast([]);
  }

  private endVote() {
    if (this.voteTimer) clearTimeout(this.voteTimer);
    this.voteTimer = null;
    this.vote = null;
  }

  /** İstek kabul edilmedi (ret, süre doldu, isteyen çıktı): isteyen takımın hakkı kullanılmış sayılır, elin durma hakkı değil. */
  private rejectVote() {
    if (!this.vote) return;
    this.useAsk(this.vote.by);
    this.endVote();
    this.requestPersist();
  }

  private useAsk(seat: number) {
    const t = teamOf(seat);
    this.pauseUsed[t] = (this.pauseUsed[t] ?? 0) + 1;
  }

  /** Takımın kalan istek hakkı (süren isteği düşülmüş). */
  private teamAsks(seat: number): number {
    const t = teamOf(seat);
    return Math.max(0, PAUSE_TEAM_MAX - (this.pauseUsed[t] ?? 0) - (this.vote && teamOf(this.vote.by) === t ? 1 : 0));
  }

  /** Bu elde oylamayla durma hakkı kalmadı (el sonu ekranı biten ele aittir). */
  private roundPaused(): boolean {
    return this.pauseRound?.round === this.game!.state.roundIndex && this.pauseRound.n >= PAUSE_ROUND_MAX;
  }

  /** Bu oyuncu neden durdurma isteyemez; isteyebiliyorsa undefined. */
  private pauseWhy(seat: number): PauseWhy | undefined {
    if (this.game!.state.mode !== 'team') return 'tekli';
    if (this.pause) return 'durdu';
    if (this.vote) return 'oylama';
    if (!this.teamAsks(seat)) return 'hak';
    return this.roundPaused() ? 'el' : undefined;
  }

  /** Oylamanın son hali: yeterli onay varsa oyun durur (true); olanaksızlaştıysa oylama biter. Kopan oyuncu sayılmaz. */
  private checkVote(): boolean {
    const v = this.vote;
    if (!v) return false;
    if (!this.playing) {
      this.endVote();
      return false;
    }
    const h = this.connectedHumans();
    const need = pauseNeed(h.length);
    if (!this.seats[v.by]?.human || h.filter((i) => !v.no.has(i)).length < need) {
      this.rejectVote();
      this.broadcast([]);
      return false;
    }
    if (h.filter((i) => v.yes.has(i)).length < need) return false;
    this.useAsk(v.by);
    const round = this.game!.state.roundIndex;
    this.pauseRound = { round, n: (this.pauseRound?.round === round ? this.pauseRound.n : 0) + 1 };
    this.pauseGame(v.by, false);
    return true;
  }

  /**
   * Oyunu durdurur: kurulu süreler olduğu yerde donar (unpause aradaki süre kadar kaydırır). Oyun zaten durmuşsa
   * tester/yapımcı devralır: süre sınırı ve sayım kalkar.
   */
  private pauseGame(by: number, staff: boolean) {
    const now = Date.now();
    const p = this.pause;
    this.endVote();
    if (p) Object.assign(p, { by, staff, from: now, goneAt: 0, readyAt: 0, goAt: 0 });
    else {
      this.pause = { by, staff, at: now, from: now, goneAt: 0, ready: new Set(), readyAt: 0, goAt: 0, savedAt: now };
      this.deal = null; // kalan bekleme holdUntil'de; sürünce dağıtma yeniden oynatılmaz
      this.goAt = 0;
    }
    this.schedule();
    this.requestPersist();
    this.broadcast([]);
  }

  /** Duran oyunun kendiliğinden süreceği an (3-2-1 dahil); yoksa Infinity. */
  private pauseEnd(): number {
    const p = this.pause!;
    const sc = this.timing.scale;
    const limit = p.staff ? PAUSE_STAFF_MAX_MS : PAUSE_MAX_MS;
    return Math.min(
      p.goAt || Infinity,
      p.readyAt || Infinity,
      limit === null ? Infinity : p.from + limit * sc,
      p.goneAt ? p.goneAt + (PAUSE_STAFF_GONE_MS + READY_COUNTDOWN_MS) * sc : Infinity,
    );
  }

  /** Duran oyunun zamanlayıcısı: herkes hazırsa ya da süre dolduysa 3-2-1, sonra oyun sürer. Bağlanma değişince yeniden kurulur. */
  private runPause() {
    const p = this.pause!;
    const now = Date.now();
    const sc = this.timing.scale;
    const count = READY_COUNTDOWN_MS * sc;
    const before = `${p.goneAt > 0}|${p.readyAt > 0}`;
    const h = this.connectedHumans();
    if (!p.staff || h.some((i) => this.isStaff(i))) p.goneAt = 0;
    else if (!p.goneAt) p.goneAt = now;
    // eski istemci hazır veremez: beklenmez; geri yüklenen odada dönüş payı bitmeden eksikler beklenir
    const waiting = now < this.graceUntil && this.seats.some((s) => s?.human && !s.client);
    const able = h.filter((i) => this.seats[i]!.durdur);
    if (p.staff || waiting || !able.length || !able.every((i) => p.ready.has(i))) p.readyAt = 0;
    else if (!p.readyAt) p.readyAt = now + count;
    const end = this.pauseEnd();
    if (end <= now) return this.unpause();
    const refresh = p.savedAt + PAUSE_REFRESH_MS * sc;
    if (refresh <= now) {
      p.savedAt = now;
      this.persistedBody = ''; // gövde değişmese de kayıt anı yenilensin
      this.requestPersist();
      this.onUpdate(this);
    }
    const next = Math.min(end - count > now ? end - count : end, p.savedAt + PAUSE_REFRESH_MS * sc, waiting ? this.graceUntil : Infinity);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.schedule();
      if (this.pause) this.broadcast([]); // 3-2-1 başladı
    }, next - now);
    if (before !== `${p.goneAt > 0}|${p.readyAt > 0}`) this.broadcast([]);
  }

  /** Oyun kaldığı yerden sürer: donan bütün bitiş anları durma süresi kadar ileri gider. */
  private unpause() {
    const p = this.pause!;
    const d = Date.now() - p.at;
    this.pause = null;
    this.holdUntil += d;
    if (this.turnClock) this.turnClock.at += d;
    if (this.kadroClock) this.kadroClock.at += d;
    if (this.nextClock) this.nextClock.at += d;
    if (this.pinned) this.pinned.at += d;
    this.requestPersist();
    this.schedule();
    this.broadcast([]);
  }

  private pauseInfo(seat: number): PauseInfo | undefined {
    const p = this.pause;
    if (!p) return undefined;
    const now = Date.now();
    const left = Math.max(0, this.pauseEnd() - now);
    const kadro = this.kadroMu();
    const turn = this.turnClock && this.turnClock.key === this.turnKey() ? Math.max(0, this.turnClock.at - p.at) : undefined;
    return {
      by: (p.by - seat + SEATS) % SEATS,
      staff: p.staff,
      ...(left !== Infinity ? { left } : {}),
      ...(left <= READY_COUNTDOWN_MS * this.timing.scale ? { go: left } : {}),
      ready: this.seats.map((_, v) => p.ready.has((v + seat) % SEATS) || kadro[(v + seat) % SEATS]),
      ...(turn !== undefined ? { turn } : {}),
    };
  }

  private voteInfo(seat: number): PauseVoteInfo | undefined {
    const v = this.vote;
    if (!v) return undefined;
    const rot = (set: Set<number>) => this.seats.map((_, i) => set.has((i + seat) % SEATS));
    return { by: (v.by - seat + SEATS) % SEATS, left: Math.max(0, v.until - Date.now()), yes: rot(v.yes), no: rot(v.no), need: pauseNeed(this.connectedHumans().length) };
  }

  private pauseCan(seat: number): PauseCan {
    const why = this.pauseWhy(seat);
    return { stop: this.isStaff(seat), ask: !why, ...(why ? { why } : {}), team: why === 'tekli' ? 0 : this.teamAsks(seat), round: this.roundPaused() };
  }

  /** Durdurma alanları: yalnız durdurmayı bilen istemciye, oyun sürerken. */
  private pauseFields(seat: number) {
    if (!this.seats[seat]?.durdur || !this.playing) return {};
    const pause = this.pauseInfo(seat);
    const pauseVote = this.voteInfo(seat);
    return { ...(pause ? { pause } : {}), ...(pauseVote ? { pauseVote } : {}), pauseCan: this.pauseCan(seat) };
  }

  /** İnsanın süresi: yan taş kararları (istek sorusu, yandan al / ortadan çek) kısa, oynama uzun. */
  private phaseMs(seat: number): number {
    const t = this.timing;
    if (this.game!.state.phase !== 'action') return t.claimMs;
    if (this.kisa(seat)) {
      const ms = Math.min(t.turnMs, this.hamleSure!.sn * 1000);
      return this.lateDraw === seat ? Math.max(Math.min(t.claimMs, ms), ms - t.claimMs) : ms;
    }
    return this.lateDraw === seat ? Math.max(t.claimMs, t.turnMs - t.claimMs) : t.turnMs;
  }

  private kisa(seat: number): boolean {
    return !!this.hamleSure && (this.seats[seat]?.dolan ?? 0) >= this.hamleSure.kez;
  }

  /** Oyuncu kendisi oynadı: tam süre geri gelir, süren turun bitişi de o kadar ileri gider. Yayından önce çağrılır. */
  private sureGeri(seat: number, action: Action) {
    const s = this.seats[seat];
    // istek sorusunun süresi dolunca istemci "almıyorum" yollar: hamle sayılmaz
    if (!s?.dolan || action.type === 'nextRound' || (action.type === 'claim' && !action.want)) return;
    const once = this.phaseMs(seat);
    s.dolan = 0;
    const key = this.turnKey();
    if (this.turnClock?.key !== key) return;
    const d = (this.phaseMs(seat) - once) * this.timing.scale;
    this.turnClock.at += d;
    if (this.timerKey === key) this.deadline += d;
  }

  /** Kısalan sıranın süresi: istemci tam süre saymasın diye zamanlayıcı kurulmadan da bildirilir. */
  private kisaKalan(): number | undefined {
    const g = this.game;
    const seat = this.turnSeat();
    if (!g || g.state.phase !== 'action' || this.pause || !this.kisa(seat) || !this.seats[seat]?.client || (this.deal && !dealDone(this.deal))) return undefined;
    const now = Date.now();
    return Math.max(0, this.turnClock?.key === this.turnKey() ? this.turnClock.at - now : Math.max(0, this.holdUntil - now) + this.phaseMs(seat) * this.timing.scale);
  }

  /** Bu elde yan taş sorusunun kime gittiği gizli mi: yalnız eşi olana önce sorulan eller. */
  private soruGizli(): boolean {
    const c = this.game?.contract;
    return this.adsizSoru && !!c && (c.mode === 'ciftEli' || hasCift(c));
  }

  /** Sırası olan koltuk (istek sorusunda sorulan; el sonunda -1). */
  private turnSeat(): number {
    const s = this.game?.state;
    if (!s || s.phase === 'roundOver' || s.phase === 'gameOver') return -1;
    return s.phase === 'claim' ? s.claim!.queue[0] : s.current;
  }

  private turnKey(): string {
    const s = this.game!.state;
    return `${s.roundIndex}|${s.phase}|${this.turnSeat()}`;
  }

  /** Kayıt noktası: sıra başka koltuğa geçti, el bitti / oyun bitti ya da yeni el başladı. */
  private checkpoint() {
    const s = this.game!.state;
    const key = `${s.roundIndex}|${s.current}|${s.phase === 'roundOver' || s.phase === 'gameOver' ? s.phase : ''}`;
    if (key === this.checkpointKey) return;
    this.checkpointKey = key;
    this.requestPersist();
  }

  /** Bot hamlesi ya da süresi dolan insan için otomatik hamle. */
  private autoPlay(seat: number) {
    this.timer = null;
    this.timerKind = null;
    this.pinned = null;
    const g = this.game;
    if (!g) return;
    const s = g.state;
    const now = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
    if (now !== seat || s.phase === 'roundOver' || s.phase === 'gameOver') return this.schedule();
    this.kadroClock = null;
    this.kadroSon = this.turnKey();
    const human = !!this.seats[seat]?.human;
    // Yan taşı mı alacak, ortadan mı çekecek: kısa süre dolunca ortadan çekilir, turu kalan süreyle kendisi oynar
    if (human && s.phase === 'draw' && this.seats[seat]?.client) {
      const r = g.act(seat, { type: 'drawDeck' });
      if (r.ok) {
        this.lateDraw = seat;
        this.broadcast(r.events);
        this.payOut();
        return this.schedule();
      }
    }
    // Süresi dolan insan (bağlı ya da kopmuş): turun kalanı hemen, tek seferde oynanır (§29 karar 4); süre
    // yeniden kurulmaz. İstek sorusunda "hayır". Yalnız zorunlu hamle: çek ve okey olmayan bir taş at (timeoutAction;
    // kullanıcı: "okeyse elde bulundurmaya devam etsin"). Per açılmaz, işlenmez, okey alınmaz.
    if (human && s.phase !== 'claim') {
      const o = this.seats[seat]!;
      if (o.client && this.sayim) this.sayim[seat].dolan++;
      if (this.hamleSure && o.client) o.dolan = (o.dolan ?? 0) + 1;
      return this.playOutTurn(seat);
    }
    const action: Action = human && s.phase === 'claim' ? { type: 'claim', want: false } : this.tempo && this.seats[seat]?.kadro !== undefined ? this.kadroHamlesi(seat, true) : decideBotAction(g, seat);
    const r = g.act(seat, action);
    if (!r.ok) {
      this.kadroPlan = null;
      const fallback: Action =
        s.phase === 'draw'
          ? { type: 'drawDeck' }
          : s.phase === 'claim'
            ? { type: 'claim', want: false }
            : { type: 'discard', tileId: (g.legalDiscards(seat)[0] ?? s.players[seat].hand[0]).id };
      const r2 = g.act(seat, fallback);
      if (!r2.ok) return;
      this.noteAway(seat, r2.events);
      this.broadcast(r2.events);
      this.payOut();
    } else {
      this.noteAway(seat, r.events);
      if (r.events.some((e) => e.type === 'roundStart')) this.roundStarted();
      this.broadcast(r.events);
      this.payOut();
    }
    this.schedule();
  }

  /** Bu hamleyi kopuk oyuncunun yerine bot yaptı ve eli bitirdi: okeyle bitişin ödülü verilmez. */
  private noteAway(seat: number, events: readonly GameEvent[]) {
    this.turSay(seat, events);
    const s = this.seats[seat];
    if (s?.human && !s.client && events.some((e) => e.type === 'roundEnd')) this.awayWins.push(this.game!.state.history.length - 1);
  }

  /**
   * Süresi dolan insanın turunu bitirir: sıra ondayken (çekme / oynama) yalnız zorunlu hamleleri (çek, at)
   * oynar, her hamlenin olayları ayrı yayınlanır (istemciler sırayla canlandırır). Sıra başkasına
   * geçince (atış, istek sırası, el sonu) durur ve bir sonraki için zamanlayıcı kurulur.
   */
  private playOutTurn(seat: number) {
    const g = this.game;
    if (!g) return;
    const s = g.state;
    for (let step = 0; step < 40; step++) {
      if ((s.phase !== 'draw' && s.phase !== 'action') || s.current !== seat) break;
      let r = g.act(seat, timeoutAction(g, seat));
      if (!r.ok) {
        const fallback: Action = s.phase === 'draw' ? { type: 'drawDeck' } : { type: 'discard', tileId: (g.legalDiscards(seat)[0] ?? s.players[seat].hand[0]).id };
        r = g.act(seat, fallback);
        if (!r.ok) break;
      }
      this.noteAway(seat, r.events);
      if (r.events.some((e) => e.type === 'roundStart')) this.roundStarted();
      this.broadcast(r.events);
      this.payOut();
    }
    this.schedule();
  }

  // ---------------------------------------------------------------- yayın

  private online(): boolean[] {
    return this.seats.map((s) => !!s?.client);
  }

  /** Oyunculara giden bağlılık bilgisi. */
  private onlineOut(): boolean[] {
    const kadro = this.kadroMu();
    return this.online().map((x, i) => x || kadro[i]);
  }

  private sendState(seat: number, events: GameEvent[]) {
    const s = this.seats[seat];
    if (!s?.client || !this.game) return;
    const online = this.onlineOut();
    const ph = this.game.state.phase;
    // el bitince herkesin dizilimi de açılır (sonuç ekranında "ıstakayı gör")
    const racks = ph === 'roundOver' || ph === 'gameOver' ? this.racksOut() : undefined;
    s.client.send({
      t: 'state',
      view: kadroGorunumu(this.soruGizli() ? adsizSoru(viewFor(this.game.state, seat)) : viewFor(this.game.state, seat), this.kadroMu(), seat),
      events: rotateEvents(events, seat),
      online: online.map((_, v) => online[(v + seat) % SEATS]),
      racks: racks?.map((_, v) => racks[(v + seat) % SEATS]),
      turnLeft: this.soruGizli() && ph === 'claim' && this.turnSeat() !== seat ? undefined : this.turnLeftMs(),
      nextLeft: this.nextLeftMs(),
      ...(ph === 'roundOver' ? { nextReady: this.seats.map((_, v) => this.roundReady.has((v + seat) % SEATS)), nextGo: this.goAt > 0 } : {}),
      deal: this.dealInfo(seat),
      ...(ph === 'gameOver' && s.okeyPosta ? this.okeyFields(seat) : {}),
      ...(ph === 'gameOver' ? { ...this.passField(seat), ...this.sinirAlanlari(seat), ...(this.kopukKaldi(seat) && !isCustomGame(this.game.state) ? { odulYok: true as const } : {}) } : {}),
      ...this.pauseFields(seat),
    });
  }

  /**
   * Dağıtma durumu: sürerken ve bittikten sonra ekrandaki sonu boyunca (bu arada bağlanan da görsün diye
   * değil; oyuncunun son adımı canlandırabilmesi için bitiş anı dahil). El başı beklemesi bitince gönderilmez.
   */
  private dealInfo(seat: number) {
    const d = this.deal;
    const s = this.game?.state;
    if (!d || !s || s.phase === 'roundOver' || s.phase === 'gameOver') return undefined;
    const now = Date.now();
    if (dealDone(d) && now >= this.holdUntil) return undefined;
    return dealInfoFor(d, seat, now);
  }

  /**
   * K8 N18: el sonunda yeni elin kendiliğinden başlamasına kalan süre. Durum, zamanlayıcı kurulmadan önce
   * gönderilir (el biter → yayın → schedule); o anda tam süre bildirilir.
   */
  private nextLeftMs(): number | undefined {
    if (this.pause || this.game?.state.phase !== 'roundOver') return undefined;
    if (this.timerKind === 'nextRound') return Math.max(0, this.deadline - Date.now());
    if (!this.nextAuto()) return undefined;
    const round = this.game.state.roundIndex;
    return this.nextClock?.round === round ? Math.max(0, this.nextClock.at - Date.now()) : this.timing.nextRoundMs * this.timing.scale;
  }

  /** Sıradaki bağlı insanın kalan süresi; zamanlayıcı henüz bu sıra için kurulmadıysa yok. */
  private turnLeftMs(): number | undefined {
    if (this.timerKind === 'bot' && this.kadroMu()[this.timerSeat] && this.game && this.timerKey === this.turnKey() && this.turnClock?.key === this.timerKey)
      return Math.max(0, this.turnClock.at - Date.now());
    if (this.timerKind !== 'turn' && this.timerKind !== 'claim') return this.kisaKalan();
    if (!this.game || this.timerKey !== this.turnKey()) return this.kisaKalan();
    return Math.max(0, this.deadline - Date.now());
  }

  private broadcast(events: GameEvent[]) {
    this.countGame(); // biten oyunda yeni rozet aynı yayınla görünsün
    this.odulSor();
    for (const e of events) if (e.type === 'roundEnd' && e.seat >= 0) this.botCongrats(e.seat);
    for (let seat = 0; seat < SEATS; seat++) this.sendState(seat, events);
    for (const c of this.spectators) this.sendSpectator(c, events);
    if (events.some((e) => e.type === 'roundStart' || e.type === 'roundEnd' || e.type === 'gameEnd')) this.onUpdate(this);
  }

  private broadcastPresence() {
    this.broadcast([]);
  }

  lobbyFor(seat: number): LobbyInfo {
    const now = Date.now();
    const tokenSeat = (tok: string) => this.seats.findIndex((s) => s?.token === tok);
    const swaps: LobbySwap[] = this.swapReqs
      .map((r) => ({ from: tokenSeat(r.from), to: tokenSeat(r.to), left: Math.max(0, r.until - now) }))
      .filter((r) => r.from >= 0 && r.to >= 0);
    const mine = seat >= 0 ? this.seats[seat]?.token : undefined;
    const locks = mine ? this.seats.map((s, i) => (s?.human && this.swapRejectCount(mine, s.token) >= SWAP_MAX_REJECTS ? i : -1)).filter((i) => i >= 0) : [];
    const kadro = this.kadroMu();
    return {
      code: this.code,
      seats: this.seats.map((s, i) => ({
        name: s && (s.human || kadro[i]) ? s.name : '',
        avatar: s && (s.human || kadro[i]) ? yuzAcik(s.avatar, s.yuz) : undefined,
        color: s?.human || kadro[i] ? s?.color : undefined,
        human: !!s?.human || (seat >= 0 && kadro[i]),
        connected: !!s?.client || (seat >= 0 && kadro[i]),
        you: i === seat,
        ready: this.ready.has(i),
        ...(s?.human && s.owner ? { owner: true } : {}),
        ...(s?.human && ciftOkeyOn(s.ciftOkey) ? { ciftOkey: s.ciftOkey, ...(ciftOkeyOn(s.ciftOkeyMor) ? { ciftOkeyMor: s.ciftOkeyMor } : {}) } : {}),
        ...(s?.human || kadro[i] ? seriAlan(s?.seri) : {}),
      })),
      hostSeat: this.hostSeat,
      yourSeat: seat,
      mode: this.mode,
      ruleOrder: this.order ? 'classic' : this.ruleOrder,
      started: !!this.game && this.game.state.phase !== 'gameOver',
      match: this.isMatch || undefined,
      // eski istemciler için oynanacak liste (serbest sırada tekrarlarıyla)
      rules: this.playList(),
      startsIn: this.startAt ? Math.max(0, this.startAt - now) : undefined,
      length: this.length === 'short' ? 'short' : 'full',
      picked: this.rules,
      order: this.order,
      maxRounds: this.maxRounds,
      testerHost: !!this.seats[this.hostSeat]?.tester || undefined,
      swaps: swaps.length ? swaps : undefined,
      locks: locks.length ? locks : undefined,
      ...(this.customs.length ? { custom: this.customs } : {}),
    };
  }

  private broadcastLobby() {
    this.checkCountdown();
    this.seats.forEach((s, i) => s?.client?.send({ t: 'lobby', lobby: this.lobbyFor(i) }));
    // gizli izleyiciler oyun yokken bekleme ekranını görür; oda listesi de güncellenir (§28 A3, A5)
    if (!this.playing) for (const c of this.spectators) this.sendSpectatorLobby(c);
    this.onUpdate(this);
    // lobi değişikliği kaydedilir (oyun sürerken bağlanma/kopma kaydı değiştirmez; çıkışı leave yazar)
    if (!this.playing) this.requestPersist();
  }

  /** Bağlı herkes hazır mı (en az bir insan). */
  private allReady(): boolean {
    // geri yüklenen lobide herkes yeniden bağlanmadan (ya da pay dolmadan) geri sayım başlamaz
    if (Date.now() < this.graceUntil && this.seats.some((s) => s?.human && !s.client)) return false;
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
    // geri sayımda yer değiştirilemez: bekleyen istekler düşer (ret sayılmaz, §28 D5)
    this.dropSwaps();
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
    this.timerKind = null;
    if (this.matchTimer) clearTimeout(this.matchTimer);
    this.matchTimer = null;
    if (this.graceTimer) clearTimeout(this.graceTimer);
    this.graceTimer = null;
    if (this.swapTimer) clearTimeout(this.swapTimer);
    this.swapTimer = null;
    for (const t of this.emoteTimers) clearTimeout(t);
    this.emoteTimers = [];
    this.clearKadroHazir();
    this.endVote();
    this.cancelCountdown();
  }

  // ---------------------------------------------------------------- kalıcı oda (Paket 0c)

  /**
   * Oda bitti mi (kayıt silinir): maç bozuldu · lobide kimse oturmuyor · oyunda hiç insan kalmadı
   * (hepsi çıktı, jetonlar geçersiz) · oyun bitti ve kimse bağlı değil.
   */
  get finished(): boolean {
    if (this.cancelled) return true;
    if (!this.game) return this.humans === 0;
    if (this.humans === 0) return true;
    return this.game.state.phase === 'gameOver' && this.connected === 0;
  }

  /** Kaydı (aynı tikteki tetiklemeleri birleştirerek) bir sonraki mikro görevde yazar. */
  private requestPersist() {
    if (!this.onPersist || this.persistQueued) return;
    this.persistQueued = true;
    queueMicrotask(() => {
      this.persistQueued = false;
      this.flushPersist();
    });
  }

  private flushPersist() {
    const hook = this.onPersist;
    if (!hook) return;
    if (this.finished) {
      if (this.persistedBody) {
        this.persistedBody = '';
        hook(this, null);
      }
      return;
    }
    const snap = this.snapshot();
    const body = snapshotBody(snap);
    if (body === this.persistedBody) return; // değişmedi: yazma yok
    this.persistedBody = body;
    hook(this, snap);
  }

  /** Odanın kalıcı kaydı (JSON'a çevrilebilir; bağlantılar ve izleyiciler hariç). */
  snapshot(now = Date.now()): RoomSnapshot {
    return {
      v: ROOM_SNAPSHOT_VERSION,
      savedAt: now,
      code: this.code,
      seats: this.seats.map((s) => (s ? { name: s.name, token: s.token, human: s.human, avatar: s.avatar, color: s.color, card: s.card, tester: s.tester || undefined, owner: s.owner || undefined, acct: s.acct || undefined, guest: s.guest, ozelEl: s.ozelEl || undefined, okeyPosta: s.okeyPosta || undefined, ciftOkey: s.ciftOkey, ciftOkeyMor: s.ciftOkeyMor || undefined, seri: s.seri, ucretli: s.ucretli, ifade: s.ifade, yuz: s.yuz, kadro: s.kadro } : null)),
      hostSeat: this.hostSeat,
      mode: this.mode,
      ruleOrder: this.ruleOrder,
      length: this.length,
      isMatch: this.isMatch,
      rules: this.rules ? [...this.rules] : null,
      fixedOrder: this.fixedOrder ? [...this.fixedOrder] : null,
      order: this.order ? [...this.order] : null,
      maxRounds: this.maxRounds,
      ...(this.customs.length ? { customs: this.customs.map((c) => ({ reqs: c.reqs.map((r) => ({ ...r })) })) } : {}),
      rejects: this.rejectsSnapshot(),
      fee: this.fee,
      table: this.table,
      ...(this.tempo ? { tempo: this.tempo } : {}),
      charged: [...this.charged],
      ...(this.kpNo ? { kpNo: this.kpNo } : {}),
      paidOut: this.paidOut,
      counted: this.counted || undefined,
      okeyMail: this.okeyMail.some((n) => n >= 0) ? this.okeyMail : undefined,
      passPts: this.passPts.some((n) => n > 0) ? this.passPts : undefined,
      awayWins: this.awayWins.length ? [...this.awayWins] : undefined,
      ...(this.seriNo ? { seriNo: this.seriNo } : {}),
      ...(this.turlar ? { turlar: this.turlar.map((t) => ({ ...t })) } : {}),
      ...(this.sayim ? { sayim: this.sayim.map((t) => ({ ...t })) } : {}),
      ready: [...this.ready].sort((a, b) => a - b),
      racks: this.racks.map((r) => (r ? { cols: r.cols, slots: [...r.slots], ...(r.step ? { step: [...r.step] } : {}) } : null)),
      game: this.game ? (JSON.parse(JSON.stringify(this.game.state)) as GameState) : null,
      timer: this.timer && this.timerKind ? { kind: this.timerKind, seat: this.timerSeat, at: this.deadline } : null,
      holdUntil: this.holdUntil,
      matchDeadline: this.matchTimer ? this.matchDeadline : 0,
      lastActive: this.lastActive,
      ...(this.pause ? { pause: this.pauseSnapshot() } : {}),
      ...(this.pauseUsed.some((n) => n > 0) ? { pauseUsed: [0, 1].map((t) => this.pauseUsed[t] ?? 0) } : {}),
      ...(this.pauseRound ? { pauseRound: { ...this.pauseRound } } : {}),
    };
  }

  private pauseSnapshot(): PauseSnapshot {
    const { by, staff, at, from, goneAt, ready } = this.pause!;
    const turnAt = this.turnClock && this.turnClock.key === this.turnKey() ? this.turnClock.at : 0;
    return { by, staff, at, from, goneAt, ready: [...ready].sort((a, b) => a - b), turnAt, nextAt: this.nextClock?.at ?? 0 };
  }

  /** Retler (yalnız odada oturan iki kişi arasındakiler; ayrılanlarınki kayda geçmez). */
  private rejectsSnapshot(): SwapRejectSnapshot[] {
    const seated = new Set(this.seats.map((s) => s?.token).filter((t): t is string => !!t));
    return [...this.swapRejects]
      .map(([k, n]) => ({ from: k.slice(0, k.indexOf('>')), to: k.slice(k.indexOf('>') + 1), n }))
      .filter((r) => seated.has(r.from) && seated.has(r.to))
      .sort((a, b) => (a.from + a.to < b.from + b.to ? -1 : 1));
  }

  /**
   * Kayıttan odayı kurar. Bilinmeyen sürüm, bozuk kayıt ya da ROOM_SUMMARY_TTL_MS'ten eski kayıt
   * için null (oda yok sayılır). Zamanlayıcılar kayıttaki mutlak anlardan yeniden kurulur: kalan
   * süre yeniden başlatmadan öncekiyle aynıdır. Bu anda hiçbir oyuncu bağlı değildir; insanlar
   * yeniden bağlanma payı (restoreGraceMs) boyunca "kopmuş" sayılmaz, süresi zaten dolmuş sıra da
   * en az bu pay kadar bekler. Botlar ve sonraki el zamanlayıcısı kaldığı yerden sürer.
   */
  /** `beklet`: süreler işlemez, bot oynamaz; `uyandir` çağrılınca başlar (yalnız durum sorulan oda uyurken ilerlemesin). */
  static restore(raw: unknown, timing: RoomTiming = DEFAULT_TIMING, onEmpty: (room: Room) => void = () => {}, now = Date.now(), beklet = false): Room | null {
    const snap = readRoomSnapshot(raw, now);
    if (!snap) return null;
    const room = new Room(snap.code, snap.mode, snap.ruleOrder, timing, onEmpty);
    snap.seats.forEach((s, i) => (room.seats[i] = s ? { ...s, client: null } : null));
    room.hostSeat = snap.hostSeat;
    room.length = snap.length;
    room.isMatch = snap.isMatch;
    room.rules = snap.rules;
    room.fixedOrder = snap.fixedOrder;
    room.order = snap.order;
    room.maxRounds = snap.maxRounds;
    room.customs = snap.customs ?? [];
    for (const r of snap.rejects) room.swapRejects.set(`${r.from}>${r.to}`, r.n);
    room.fee = snap.fee;
    room.table = snap.table;
    room.tempo = snap.tempo ?? null;
    room.charged = snap.charged;
    room.kpNo = snap.kpNo ?? '';
    room.paidOut = snap.paidOut;
    room.counted = snap.counted === true;
    room.okeyMail = snap.okeyMail ?? [];
    room.passPts = snap.passPts ?? [];
    room.awayWins = snap.awayWins ?? [];
    room.turlar = snap.turlar ?? null;
    room.sayim = snap.sayim ?? null;
    room.seriNo = snap.seriNo ?? '';
    room.ready = new Set(snap.ready);
    room.racks = snap.racks;
    room.lastActive = snap.lastActive;
    room.holdUntil = snap.holdUntil;
    room.game = snap.game ? Game.restore(snap.game, true) : null;
    room.pauseUsed = snap.pauseUsed ?? [];
    room.pauseRound = snap.pauseRound ?? null;
    if (beklet) room.uyku = snap;
    else room.resume(snap, now);
    return room;
  }

  /** Bekletilerek yüklenen oda: ilk gerçek iletide kaldığı yerden sürer. */
  uyandir(now = Date.now()) {
    const snap = this.uyku;
    this.uyku = null;
    if (snap) this.resume(snap, now);
  }
  private uyku: RoomSnapshot | null = null;

  /** Bu anahtarın oyunu sürüyor mu. Odanın hiçbir durumunu değiştirmez. */
  oyunDurumu(token: unknown): OyunDurumu {
    const s = typeof token === 'string' && token ? this.seats.find((x) => x?.human && x.token === token) : null;
    if (!s) return { durum: 'yok' };
    const g = this.game?.state;
    if (this.cancelled || g?.phase === 'gameOver') return { durum: 'bitti' };
    const bagli = !!s.client;
    if (!g) return { durum: 'lobi', bagli };
    return { durum: 'suruyor', bagli, el: g.roundIndex - g.firstRound + 1, toplam: g.lastRound - g.firstRound + 1, uzunluk: g.length ?? 'full', esli: g.mode === 'team', ...(g.masa?.seviye ? { masa: g.masa.seviye } : {}) };
  }

  private resume(snap: RoomSnapshot, now: number) {
    const grace = (this.timing.restoreGraceMs ?? RESTORE_GRACE_MS) * this.timing.scale;
    this.graceUntil = now + grace;
    if (this.isMatch && !this.game) {
      // hazırlanan maç: katılma süresi kayıttaki andan sürer (en az yeniden bağlanma payı kadar)
      const at = Math.max(snap.matchDeadline, now + grace);
      this.matchDeadline = at;
      this.matchTimer = setTimeout(() => this.startMatch(), at - now);
    }
    if (this.playing) {
      const t = snap.timer;
      const seat = this.turnSeat();
      if (t && t.seat === seat) {
        const human = seat >= 0 && !!this.seats[seat]?.human;
        this.pinned = { key: this.turnKey(), at: human ? Math.max(t.at, now + grace) : Math.max(t.at, now) };
      }
      const s = this.game!.state;
      this.checkpointKey = `${s.roundIndex}|${s.current}|${s.phase === 'roundOver' ? s.phase : ''}`;
      const p = snap.pause;
      if (p) {
        this.pause = { by: p.by, staff: p.staff, at: p.at, from: p.from, goneAt: p.goneAt, ready: new Set(p.ready), readyAt: 0, goAt: 0, savedAt: snap.savedAt };
        if (p.turnAt) this.turnClock = { key: this.turnKey(), at: p.turnAt };
        if (p.nextAt) this.nextClock = { round: s.roundIndex, at: p.nextAt };
      }
      this.schedule();
    } else if (!this.isMatch) {
      // lobi: pay dolunca hazır olanlarla geri sayım yeniden değerlendirilir
      this.graceTimer = setTimeout(() => {
        this.graceTimer = null;
        if (!this.playing) this.broadcastLobby();
      }, grace);
    }
    this.persistedBody = snapshotBody(this.snapshot(now));
  }

  /** Görünüm koltuğunu gerçek koltuğa çevirir (istemci her zaman kendini 0 görür). */
  static actualSeat(view: number, me: number): number {
    return view < 0 ? view : (view + me) % SEATS;
  }
}

const BOT_AVATARS = ['🤖', '👾', '🎲', '🎮'];

/** Karşılaştırma gövdesi: zaman damgaları ve zamanlayıcı hariç (yalnız bunlar değiştiyse yeniden yazılmaz). */
function snapshotBody(s: RoomSnapshot): string {
  return JSON.stringify({ ...s, savedAt: 0, lastActive: 0, timer: null, holdUntil: 0 });
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x: unknown, d = 0): number => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const seatIdx = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < SEATS;
/** Tamsayıya yuvarlar ve [lo, hi] aralığına sıkıştırır (sayı değilse lo). */
const clampInt = (x: unknown, lo: number, hi: number): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : lo);
const intList = (x: unknown): number[] | null => (Array.isArray(x) ? x.filter((i): i is number => Number.isInteger(i)) : null);
const orderList = (x: unknown): number[] | null => {
  const l = intList(x);
  return l?.length ? l : null;
};

/**
 * Kaydı doğrular ve eksik alanları varsayılanla doldurur. Geçersiz: sürüm bilinmiyor, kod/zaman yok,
 * kayıt ROOM_SUMMARY_TTL_MS'ten eski ya da oyun durumu bozuk. Bilinmeyen ek alanlar yok sayılır.
 */
export function readRoomSnapshot(raw: unknown, now = Date.now()): RoomSnapshot | null {
  if (!isObj(raw) || raw.v !== ROOM_SNAPSHOT_VERSION) return null;
  const savedAt = num(raw.savedAt, NaN);
  if (!Number.isFinite(savedAt) || now - savedAt > ROOM_SUMMARY_TTL_MS) return null;
  if (typeof raw.code !== 'string' || raw.code.length !== CODE_LENGTH) return null;
  const tempo = kadroTempo(raw.tempo);
  const seatsRaw = Array.isArray(raw.seats) ? raw.seats : [];
  const seats: (SeatSnapshot | null)[] = Array.from({ length: SEATS }, (_, i) => {
    const s = seatsRaw[i];
    if (!isObj(s) || typeof s.token !== 'string' || !s.token) return null;
    return { name: typeof s.name === 'string' ? s.name : `Oyuncu ${i + 1}`, token: s.token, human: s.human !== false, ...cleanLook(s), tester: s.tester === true || undefined, owner: s.owner === true || undefined, acct: typeof s.acct === 'string' && isAccountId(s.acct) ? s.acct : undefined, guest: typeof s.guest === 'string' && isAccountId(s.guest) ? s.guest : undefined, ozelEl: s.ozelEl === true || undefined, okeyPosta: s.okeyPosta === true || undefined, ciftOkey: num(s.ciftOkey) || undefined, ciftOkeyMor: num(s.ciftOkeyMor) || undefined, seri: isObj(s.seri) ? { simdi: Math.max(0, num(s.seri.simdi)), en: Math.max(0, num(s.seri.en)) } : undefined, ucretli: Array.isArray(s.ucretli) ? s.ucretli.filter((x): x is string => typeof x === 'string') : undefined, ifade: Array.isArray(s.ifade) ? s.ifade.filter((x): x is string => typeof x === 'string') : undefined, yuz: Array.isArray(s.yuz) ? s.yuz.filter((x): x is string => typeof x === 'string') : undefined, ...(tempo && s.human === false && Number.isInteger(s.kadro) ? { kadro: s.kadro as number } : {}) };
  });
  let game: GameState | null = null;
  if (raw.game != null) {
    const g = raw.game as Partial<GameState>;
    const ok =
      isObj(g) &&
      Array.isArray(g.players) &&
      g.players.length === SEATS &&
      g.players.every((p) => isObj(p) && Array.isArray(p.hand) && Array.isArray(p.discards)) &&
      Array.isArray(g.deck) &&
      Array.isArray(g.melds) &&
      Array.isArray(g.contractOrder) &&
      Array.isArray(g.history) &&
      typeof g.phase === 'string' &&
      seatIdx(g.current) &&
      (g.phase !== 'claim' || (isObj(g.claim) && Array.isArray(g.claim.queue) && seatIdx(g.claim.queue[0])));
    if (!ok) return null;
    game = { ...g, log: Array.isArray(g.log) ? g.log : [] } as GameState;
  }
  const racksRaw = Array.isArray(raw.racks) ? raw.racks : [];
  const racks = Array.from({ length: SEATS }, (_, i) => {
    const r = racksRaw[i];
    if (!isObj(r) || typeof r.cols !== 'number' || !Array.isArray(r.slots)) return null;
    const id = (x: unknown) => (typeof x === 'number' ? x : null);
    // ıstaka eklentisi (§39 A) sonradan geldi: eski kayıtlarda yok
    const step = Array.isArray(r.step) ? r.step.map(id) : null;
    const lay: RackLayout = { cols: r.cols, slots: r.slots.map(id) };
    if (step?.some((x) => x !== null)) lay.step = step;
    return lay;
  });
  const t = raw.timer;
  const timer = isObj(t) && TIMER_KINDS.includes(t.kind as TimerKind) && Number.isInteger(t.seat) && typeof t.at === 'number' ? { kind: t.kind as TimerKind, seat: t.seat as number, at: t.at } : null;
  const lengths: GameLength[] = ['short', 'full', 'special'];
  // §82: bozuk özel el tanımı sessizce atılmaz (el numaraları dizine bağlı) → kayıt geçersiz
  const customs = cleanCustomContracts(raw.customs);
  if (!customs) return null;
  return {
    v: ROOM_SNAPSHOT_VERSION,
    savedAt,
    code: raw.code,
    seats,
    hostSeat: seatIdx(raw.hostSeat) ? raw.hostSeat : 0,
    mode: raw.mode === 'team' ? 'team' : 'solo',
    ruleOrder: raw.ruleOrder === 'random' ? 'random' : 'classic',
    length: lengths.includes(raw.length as GameLength) ? (raw.length as GameLength) : 'full',
    isMatch: raw.isMatch === true,
    rules: orderList(raw.rules),
    fixedOrder: orderList(raw.fixedOrder),
    order: cleanOrder(raw.order, ORDER_MAX_TESTER, customs.length),
    ...(customs.length ? { customs } : {}),
    maxRounds: clampInt(num(raw.maxRounds, ORDER_MAX), ORDER_MAX, ORDER_MAX_TESTER),
    rejects: (Array.isArray(raw.rejects) ? raw.rejects : [])
      .filter((r): r is Record<string, unknown> => isObj(r) && typeof r.from === 'string' && typeof r.to === 'string' && Number.isInteger(r.n) && (r.n as number) > 0)
      .map((r) => ({ from: r.from as string, to: r.to as string, n: r.n as number })),
    fee: Math.max(0, num(raw.fee)),
    table: typeof raw.table === 'string' ? raw.table : '',
    ...(tempo ? { tempo } : {}),
    charged: (intList(raw.charged) ?? []).filter(seatIdx),
    ...(typeof raw.kpNo === 'string' && raw.kpNo ? { kpNo: raw.kpNo } : {}),
    paidOut: raw.paidOut === true,
    counted: raw.counted === true || undefined,
    okeyMail: Array.isArray(raw.okeyMail) ? raw.okeyMail.slice(0, SEATS).map((n) => num(n, -1)) : undefined,
    passPts: Array.isArray(raw.passPts) ? raw.passPts.slice(0, SEATS).map((n) => Math.max(0, num(n))) : undefined,
    awayWins: intList(raw.awayWins) ?? undefined,
    turlar: kopukTurOku(raw.turlar, SEATS) ?? undefined,
    sayim: turSayimiOku(raw.sayim, SEATS) ?? undefined,
    ...(typeof raw.seriNo === 'string' && raw.seriNo ? { seriNo: raw.seriNo } : {}),
    ready: (intList(raw.ready) ?? []).filter(seatIdx),
    racks,
    game,
    timer,
    holdUntil: num(raw.holdUntil),
    matchDeadline: num(raw.matchDeadline),
    lastActive: num(raw.lastActive, savedAt),
    ...(game ? readPause(raw, savedAt) : {}),
  };
}

/** Kayıttaki durdurma alanları; bozuk durma kaydı yok sayılır (oyun sürer). */
function readPause(raw: Record<string, unknown>, savedAt: number): Pick<RoomSnapshot, 'pause' | 'pauseUsed' | 'pauseRound'> {
  const p = raw.pause;
  const used = intList(raw.pauseUsed)?.slice(0, 2);
  const pr = raw.pauseRound;
  const at = isObj(p) ? num(p.at) : 0;
  return {
    ...(isObj(p) && seatIdx(p.by) && at > 0 ? { pause: { by: p.by, staff: p.staff === true, at: Math.min(at, savedAt), from: num(p.from, at), goneAt: num(p.goneAt), ready: (intList(p.ready) ?? []).filter(seatIdx), turnAt: num(p.turnAt), nextAt: num(p.nextAt) } } : {}),
    ...(used?.length ? { pauseUsed: used } : {}),
    ...(isObj(pr) && num(pr.n) > 0 ? { pauseRound: { round: num(pr.round, -1), n: num(pr.n) } } : {}),
  };
}

function cleanLook(look: { avatar?: unknown; color?: unknown; card?: unknown }): { avatar?: string; color?: number; card?: PlayerCard } {
  const avatar = cleanAvatar(look.avatar);
  const color = typeof look.color === 'number' && Number.isInteger(look.color) && look.color >= 0 && look.color <= 0xffffff ? look.color : undefined;
  return { avatar, color, card: cleanCard(look.card) };
}

/**
 * Koltuk adı. `verified`: sunucunun hesaptan okuduğu kayıtlı ad (§64 R1). Doğrulanmamış (istemcinin
 * gönderdiği) ad ayrılmış ya da uygunsuzsa "Oyuncu N" olur: değiştirilmiş istemci odada yapımcı ya da
 * yönetici adıyla görünemez. Sunucunun verdiği varsayılan ad ("Oyuncu 48213") olduğu gibi kalır.
 */
function cleanName(name: string, seat: number, verified = false): string {
  const n = String(name ?? '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .trim()
    // K8 N11: hesaptan okunan (doğrulanmış) ad test oyuncusunda 32 olabilir; istemcinin gönderdiği ad 16
    .slice(0, verified ? NAME_MAX_TESTER : NAME_MAX);
  if (!n) return `Oyuncu ${seat + 1}`;
  if (!verified && !DEFAULT_NAME_RE.test(nameKey(n)) && (isReservedName(n) || isBadName(n))) return `Oyuncu ${seat + 1}`;
  return n;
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

/** Koltuğun okeyle (ya da çift okeyle) bitirdiği el sayısı. */
const okeyWins = (history: readonly RoundResult[], seat: number): number => history.filter((r) => r.winner === seat && (r.finishType === 'okey' || r.finishType === 'ciftOkey')).length;

/** §61 Faz B + §72 B: oyun sonunda hesaba giden özet (davet sayacı + pass puanı). */
export interface GameOverResult {
  id: string;
  hands: number;
  /** 1 = birinci (en düşük puan; eşitlikte ikisi de birinci). */
  place: number;
  /** Okeyle (ya da çift okeyle) bitirdiği el sayısı. */
  okeys: number;
  /** Okeyle bitiş ödülü posta kutusuna yazılacaksa mesajın kimliği (aynı bildirim iki kez gelirse ikinci kez sayılmaz). */
  mail?: OkeyMail;
  /** Kendi çift okeyle bitirdiği el sayısı (yalnız varsa): hesaba haftalık rozet yazılır. */
  cifts?: number;
  /** Bunlardan biri Çift Eli'ndeydi: rozet mor. */
  mor?: boolean;
  /** Eşleşmeli masa oyunu: online XP ve masa galibiyeti (yalnız sunucu içinde). */
  masa?: MasaGame;
  /** Görünen galibiyet serisine etkisi; masa sayacının saydığı oyunlarda (yalnız sunucu içinde). */
  seri?: SeriOyunu;
  /** Günlük oyun sayılarına eklenecekler (oyunSayi.ts; yalnız sunucu içinde, ayar açıkken). */
  sayi?: BitenSayi;
  /** Günlük ödül sınırı açıksa oyunun kimliği ve türü (yalnız sunucu içinde). */
  odul?: OdulOyunu;
  /** Masadaki öbür doğrulanmış hesaplar (yalnız sunucu içinde: arkadaşla biten oyun sayacı; oyunculara gitmez). */
  mates?: string[];
  /** Oyunun çoğunu kopuk geçirdi: KOPUK_KAPSAM'daki ödüller yazılmaz (yalnız sunucu içinde). */
  kopuk?: true;
}

/**
 * Koltuktaki doğrulanmış hesaplar için oyun özeti; aynı hesap iki koltukta oturduysa bir kez.
 * `accounts[i]`: i. koltuğun hesabı (insan ve doğrulanmış değilse null).
 */
export function gameOverResults(history: readonly RoundResult[], scores: readonly number[], accounts: readonly (string | null)[]): GameOverResult[] {
  const out: GameOverResult[] = [];
  accounts.forEach((id, seat) => {
    if (!id || out.some((r) => r.id === id) || seat >= scores.length) return;
    const place = 1 + scores.filter((x) => x < scores[seat]).length;
    out.push({ id, hands: history.length, place, okeys: okeyWins(history, seat) });
  });
  for (const r of out) r.mates = out.filter((x) => x.id !== r.id).map((x) => x.id);
  return out;
}
