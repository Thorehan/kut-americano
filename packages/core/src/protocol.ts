import { Action, GameEvent, GameMode, GameState, PlayerCard } from './game';
import { CustomContract, GameLength, RuleOrder } from './contracts';
import type { RackLayout } from './spectate';
import type { DealInfo } from './deal';
import type { PauseCan, PauseInfo, PauseOp, PauseVoteInfo } from './pause';
import type { GiftResult } from './gifts';
import type { MsgPart } from './mesaj';
import type { BildirNeden } from './destek';
import type { MasaId } from './match';

/** İstemci ↔ sunucu mesajları (JSON). */

export interface LobbySeat {
  name: string;
  avatar?: string;
  color?: number;
  /** Koltukta gerçek bir oyuncu var mı (yoksa bot oynar). */
  human: boolean;
  connected: boolean;
  you: boolean;
  /** "Hazırım" dedi mi (herkes hazır olunca oyun başlar). */
  ready?: boolean;
  /** Oyunun yapımcısı (§64): sunucu hesabı OWNER_IDS ile doğruladı; istemci bu alanı yazamaz. */
  owner?: boolean;
  /** Çift okey rozetinin bittiği an (yalnız sunucu yazar); geçtiyse gösterilmez. */
  ciftOkey?: number;
  /** Rozet Çift Eli'nde kazanıldı (mor çerçeve): bu an geçene kadar. */
  ciftOkeyMor?: number;
  /** Galibiyet serisi ve en yüksek seri (seri.ts; yalnız sunucu yazar, 0 ise yok). */
  seri?: number;
  enSeri?: number;
}

export interface LobbyInfo {
  code: string;
  /** Görünüm koltuğuna göre değil, gerçek koltuk sırasıyla. */
  seats: LobbySeat[];
  hostSeat: number;
  yourSeat: number;
  mode: GameMode;
  ruleOrder: RuleOrder;
  started: boolean;
  /** Maç bulmayla kurulan oda (kurucu yok, kendiliğinden başlar). */
  match?: boolean;
  /** Kurucunun seçtiği eller (kural sıra numaraları); null = tüm eller. */
  rules?: number[] | null;
  /** Herkes hazır: oyun bu kadar ms sonra başlar (geri sayım; iptal edilebilir). */
  startsIn?: number;
  // ---- Paket 3 (§28 B, D, E): yeni alanlar opsiyonel; eski istemci yok sayar.
  // `rules` eski istemciler için oynanacak listeyi taşır (serbest sırada tekrarlarıyla, Kısa'da kısa liste).
  /** Uzunluk (temel ayar): 'full' 15 el · 'short' 5 el (SHORT_ORDER). */
  length?: GameLength;
  /** Kurucunun temel ayardaki seçili elleri (null = tüm eller); `rules`'tan farklı olarak Kısa listesini ya da serbest sırayı taşımaz. */
  picked?: number[] | null;
  /** Gelişmiş el seçimi açık: serbest sıralı, tekrarlı el listesi (kural numaraları). Oyun bu sırayla oynanır. */
  order?: number[] | null;
  /** Toplam el sınırı (15; test oyuncusu kurucu 30'a kadar yükseltebilir). */
  maxRounds?: number;
  /** Kurucunun hesabı sunucuda test oyuncusu olarak doğrulandı (sınırı yükseltebilir). */
  testerHost?: boolean;
  /** Bekleyen yer değiştirme istekleri (gerçek koltuklar; left: cevap için kalan ms). */
  swaps?: LobbySwap[];
  /** Bu oyuncu için kilitli koltuklar: oradaki kişi isteğini iki kez reddetti (§28 D4). */
  locks?: number[];
  /**
   * Özel el tanımları (§82): sunucunun kabul ettikleri (yankı). rules / picked / order içindeki
   * CUSTOM_BASE + i numaraları bu dizinin i. tanımıdır. Yalnız doluyken gelir; istemci tanım yolladığı
   * halde alan gelmiyorsa sunucu özel eli bilmiyordur.
   */
  custom?: CustomContract[];
}

/** İstemci yeteneği (§82): özel elleri bilir. Yollamayan (eski) istemci özel el tanımlı odaya alınmaz. */
export const CAP_CUSTOM = 'ozelEl';
/** İstemci pot ve iadeyi fiş kimliğiyle bir kez işler (kpDefter.ts): bildirim yolda kaybolursa KP profil yanıtıyla gelir. */
export const CAP_KP_FIS = 'kpFis';

/** Okeyle bitiş ödülünü posta kutusundan alır: `state.okeyMail` gelince KP'yi kendisi eklemez. Bilmeyen istemciye posta yazılmaz. */
export const CAP_OKEY_MAIL = 'okeyPosta';

/** Oyunu durdurmayı bilir: oy ve hazır verebilir. Bilmeyen (eski) istemcinin hazırı beklenmez. */
export const CAP_PAUSE = 'durdur';

/** Hediyeleri bilir (gifts.ts): gönderir, alır, gösterir. Bilmeyen (eski) istemciye hediye iletisi gitmez, ona hediye gönderilemez. */
export const CAP_GIFT = 'hediye';
/** "Hediyeleri kapat" tercihi masaya giriş iletisiyle birlikte gelir (ikisinden biri). Eski sunucu yok sayar, `giftPref` bekler. */
export const CAP_GIFT_PREF = { acik: 'hediyeAcik', kapali: 'hediyeKapali' } as const;

/** Sunucu arkadaşlık isteğini alıcıya anında bildirir (presence.ts `friendRequest`). Yalnız sürüm yanıtında görünür; odada bildirilmez. */
export const CAP_FRIEND_LIVE = 'istekCanli';

/** Sunucu online masa kilidini denetler ve sayaçları profil yanıtında verir (masa.ts). Yalnız sürüm yanıtında görünür. */
export const CAP_TABLE_LOCK = 'masaKilidi';

/** Ek online masalar açık (match.ts `EK_MASALAR`): istemci onları yalnız bu duyurulursa gösterir. Yalnız sürüm yanıtında görünür. */
export const CAP_EK_MASA = 'ekMasa';

/**
 * Oda bağlantısının kapanış nedeni (WebSocket close reason): koltuk aynı anahtarla başka bir bağlantıya geçti (ikinci
 * sekme, başka cihaz). İstemci bunu kopma saymaz, kendiliğinden yeniden bağlanmaz. Bilmeyen istemci için sıradan kapanıştır.
 */
export const KAPANIS_TASINDI = 'replaced';

export function hasCap(caps: unknown, cap: string): boolean {
  return Array.isArray(caps) && caps.includes(cap);
}

/** Bekleyen yer değiştirme isteği: `from` koltuğundaki oyuncu `to` koltuğundakiyle yer değişmek istiyor. */
export interface LobbySwap {
  from: number;
  to: number;
  left: number;
}

/**
 * `oyunSor` yanıtı. yok: böyle bir oda ya da koltuk yok (süresi doldu, çıkılmış). lobi: oyun başlamadı.
 * bagli: koltukta şu an açık bir bağlantı var (kapanan telefon bir süre daha bağlı görünebilir).
 */
export type OyunDurumu =
  | { durum: 'yok' | 'bitti' }
  | { durum: 'lobi'; bagli: boolean }
  | { durum: 'suruyor'; bagli: boolean; el: number; toplam: number; uzunluk: GameLength; esli: boolean; masa?: MasaId };

export type ClientMsg =
  /** custom / caps (§82): özel el tanımları ve istemci yetenekleri; eski sunucu yok sayar. */
  | { t: 'create'; name: string; mode: GameMode; ruleOrder: RuleOrder; avatar?: string; color?: number; card?: PlayerCard; rules?: number[] | null; custom?: CustomContract[]; caps?: string[]; /** Giriş sistemi açıkken hesap anahtarı (kayıtlı mı denetimi; odada saklanmaz). */ acc?: string }
  /** ticket: maç bulmadan gelen oyuncunun bileti (maç odasında koltuğunu belirler). */
  | { t: 'join'; code: string; name: string; avatar?: string; color?: number; card?: PlayerCard; ticket?: string; caps?: string[]; acc?: string }
  | { t: 'rejoin'; code: string; token: string; caps?: string[] }
  /** Koltuğu almadan sorar: bu anahtarın oyunu sürüyor mu. Yanıt `oyunDurumu`; bilmeyen sunucu yanıt vermez. */
  | { t: 'oyunSor'; code: string; token: string }
  /**
   * Kurucunun oda ayarları. length / order / maxRounds yeni istemciden gelir (§28 B): order bir dizi ise
   * gelişmiş el seçimi açıktır (serbest sıra, tekrarlı); yoksa kapalıdır. maxRounds yalnız test oyuncusu
   * kurucudan kabul edilir (15–30), diğerlerinde sıra 15'te kesilir.
   */
  /** custom (§82): özel el tanımlarının tamamı ([] = hiç yok); gelmezse odadaki tanımlar değişmez. */
  | { t: 'settings'; mode: GameMode; ruleOrder: RuleOrder; rules?: number[] | null; length?: GameLength; order?: number[] | null; maxRounds?: number; custom?: CustomContract[] }
  /** Bekleme odasında boş koltuğa geç (§28 D2). */
  | { t: 'seat'; seat: number }
  /** Dolu koltuktaki oyuncudan yer iste (§28 D3; 15 sn içinde cevap gelmezse ret sayılır). */
  | { t: 'swapReq'; seat: number }
  /** Gelen yer isteğine cevap: from = isteyenin koltuğu. */
  | { t: 'swapAns'; from: number; accept: boolean }
  /** Test oyuncusu hesabını bildir (hesap anahtarı sunucuda AccountDO'da doğrulanır; şifre istenmez). */
  | { t: 'tester'; token: string }
  | { t: 'ready'; ready: boolean }
  | { t: 'start' }
  | { t: 'act'; action: Action }
  /** Istaka dizilimi (el sonunda ve yapımcı izlerken gösterilir). */
  /** step: ıstaka eklentisi (§39 A, arka ray); opsiyonel, eski sunucu yok sayar. */
  | { t: 'rack'; cols: number; slots: (number | null)[]; step?: (number | null)[] }
  /** Yalnız yapımcı: odayı izle (yapımcı hesabı ve şifre sunucuda doğrulanır). */
  | { t: 'spectate'; code: string; token: string; pass: string; caps?: string[] }
  | { t: 'leave' }
  /**
   * Dağıtma (§34, §44): dealPref yeni istemcinin bildirimi ("Taşları ben dağıtayım" ayarı). Gelmezse
   * (eski istemci) oda bu oyuncu için dağıtmayı hiç başlatmaz. dealTap: dağıtanın dokunuşu; all = kalanı
   * hemen otomatik dağıt. Eski sunucu ikisini de yok sayar.
   */
  | { t: 'dealPref'; byHand: boolean }
  | { t: 'dealTap'; all?: boolean }
  /** Hazır ifade (§54 K9): yalnız EMOTES kimlikleri; sunucu koltuk başına 10 sn'de 3 ile sınırlar. Eski sunucu yok sayar. */
  | { t: 'emote'; id: string }
  /** Oyunu durdurma: istek, oy, hazır; tester/yapımcı için durdur/başlat (yetkiye sunucu bakar). Eski sunucu yok sayar. */
  | { t: 'pause'; op: PauseOp }
  /** Hediye (CAP_GIFT): `to` gönderenin görünümünde koltuk (1..3). */
  | { t: 'gift'; to: number; id: string }
  /** "Hediyeleri kapat" ayarı (bu masa için; cihazda saklanır, masaya girince gönderilir). */
  | { t: 'giftPref'; off: boolean }
  /** Oyuncuyu bildir (destek.ts; sürüm yanıtında 'bildir' varsa). `to` gönderenin görünümünde koltuk (1..3). */
  | { t: 'report'; to: number; neden: BildirNeden }
  | { t: 'ping' };

export type ServerMsg =
  | { t: 'joined'; code: string; token: string; seat: number }
  | { t: 'lobby'; lobby: LobbyInfo }
  /** Görünüm: alıcı her zaman koltuk 0. online[] da görünüm sırasıyla. */
  /**
   * turnLeft: sırası olan bağlı insanın (sıra ya da yan taş sorusu) kalan süresi, ms. Yalnız sunucunun
   * süresi bu sıraya aitken gelir (ör. yeniden bağlanınca, geri yüklenen odada); eski istemci yok sayar.
   * nextLeft (K8 N18): el sonunda yeni elin kendiliğinden başlamasına kalan süre, ms; eski istemci yok sayar.
   * nextReady / nextGo: el sonunda sonraki ele hazır diyenler (görünüm sırasıyla) ve herkes hazır olunca 3 sn'lik
   * sayım. Hazır: act nextRound ya da ready true; vazgeçme: ready false. Eski istemci yok sayar.
   * deal: el başında dağıtma sürüyorsa durumu (koltuklar görünüm sırasıyla); yoksa dağıtma yok ya da bitti.
   * pause / pauseVote / pauseCan: oyun durmuşsa durumu, süren oylama ve bu oyuncunun hakları; yalnız CAP_PAUSE bildirene.
   * Duran oyunda turnLeft ve nextLeft gelmez. Oylama bitip pause gelmediyse istek reddedilmiştir.
   * okeyMail: yalnız oyun bitince, yalnız CAP_OKEY_MAIL bildirene: okeyle bitirdiği eller için posta kutusuna düşen KP
   * (0: ödül yok). Gelmediyse ödülü posta kutusu vermez (hesap doğrulanmamış, özel elli oyun ya da eski sunucu).
   * okeyXp: hep okeyMail ile birlikte gelir; aynı ellerin XP'si (0: yok). Kutuya düşmez, istemci oyun sonu XP'sine ekler.
   * ciftOkey: okeyMail ile gelir; bu oyunda sayılan çift okeyli el sayısı, yalnız varsa (oyuncu haftalık rozeti kazandı).
   * ciftEliOkey: okeyMail ile gelir; çift okeyli ellerden Çift Eli'nde olanları, yalnız varsa (çift okey payı 200 KP; rozet mor).
   * passPts: yalnız oyun bitince: bu oyunun hesaba yazılan Küt Pass puanı (her zaman > 0). Yazılmıyorsa alan yok (hesap
   * doğrulanmamış, özel elli oyun, o ay Pass yok ya da eski sunucu). Puanın kendisi profil yanıtındaki `pass` ile gelir.
   * passSinir / okeySinir: yalnız oyun bitince ve yalnız günlük ödül sınırı (odulSinir.ts) bu oyunun puanını / okey KP'sini
   * azalttıysa ya da sıfırladıysa; passPts ve okeyMail azalmış hâliyle gelir (puan kalmadıysa passPts yok). Eski istemci yok sayar.
   * odulYok: yalnız oyun bitince ve yalnız oyunun çoğu kopuk geçtiyse (kopukOdul.ts): oyun sonu ödülü (XP, derece KP'si, "oyunu bitir /
   * kazan" görevleri, pot) yok; okeyMail / okeyXp gelirse bağlıyken bitirdiği elin ödülüdür, verilir. Eski istemci yok sayar.
   */
  | { t: 'state'; view: GameState; events: GameEvent[]; online: boolean[]; racks?: (RackLayout | null)[]; turnLeft?: number; nextLeft?: number; nextReady?: boolean[]; nextGo?: boolean; deal?: DealInfo; pause?: PauseInfo; pauseVote?: PauseVoteInfo; pauseCan?: PauseCan; okeyMail?: number; okeyXp?: number; ciftOkey?: number; ciftEliOkey?: number; passPts?: number; passSinir?: true; okeySinir?: true; odulYok?: true }
  /** Gizli izleyici görünümü: gerçek koltuk sırası, herkesin eli ve ıstaka dizilimi açık. */
  | { t: 'spectate'; code: string; view: GameState; events: GameEvent[]; online: boolean[]; racks: (RackLayout | null)[]; pause?: PauseInfo }
  /** Gizli izleyici, oyun başlamamış (ya da bitmiş) odada: bekleme ekranı. Oyun başlayınca 'spectate' gelir. yourSeat -1. */
  | { t: 'spectateLobby'; code: string; lobby: LobbyInfo }
  /** reason 'kayit': giriş sistemi açık, hesap kayıtlı değil (istemci "hesabını tamamla" ekranını açar). */
  /** parts: `message`ın taşları ayrı parça olan biçimi (mesaj.ts); taş geçmeyen hatada ve eski sunucuda yoktur. */
  | { t: 'error'; message: string; fatal?: boolean; reason?: 'kayit'; parts?: MsgPart[] }
  /** firstHand: ilk el bitmeden çıktı (maç bozuldu; ilk seferde ceza yok). */
  | { t: 'left'; firstHand?: boolean }
  /**
   * Masa ekonomisi (yalnız online maç): fee = giriş ücreti kesildi · pot = pot kazanıldı ·
   * refund = ücret iade (maç bozuldu) · lost = kaybettin (video ile bir kısmı geri alınabilir).
   * KP cihazdaki profile işlenir.
   */
  | { t: 'economy'; kind: 'fee' | 'pot' | 'refund' | 'lost'; amount: number; table?: string; /** Pot ve iadenin fişi (yalnız CAP_KP_FIS bildirene). */ fis?: string }
  /** Maç bozuldu (biri ilk elde çıktı): oyuncular sıraya döner. */
  | ({ t: 'oyunDurumu' } & OyunDurumu)
  | { t: 'cancelled'; message: string }
  /**
   * Hazır ifade (§54 K9): seat alıcının görünüm sırasıyla (0 = kendisi; gönderen de kendi balonunu bununla
   * görür). Gizli izleyiciye gerçek koltuk sırasıyla. Eski istemci bilinmeyen mesajı yok sayar.
   */
  | { t: 'emote'; seat: number; id: string }
  /** Masadaki herkese: hediye gitti (koltuklar alıcının görünümünde). */
  | { t: 'gift'; from: number; to: number; id: string }
  /** Yalnız kazanana, oyun bittikten sonra: parça kutusu çıktı (hesapta bekler; içeriği açılınca belli olur). */
  | { t: 'kutu'; id: string }
  /** Yalnız o oyuncuya, Maç Ara oyunu bittikten sonra: kutu verilemedi (nedeni; sayı gitmez). Şans tutmadıysa gelmez. Bilmeyen istemci yok sayar. */
  | { t: 'kutuYok'; neden: 'gun' | 'dolu' }
  /** Yalnız gönderene: KP düşüldü; istemci `kp`yi düşer, `key`i profile (`giftsDone`) yazar. */
  | { t: 'giftPaid'; id: string; kp: number; key: string }
  /** Yalnız gönderene: bildirim sonucu. Koltukta kim olduğuna göre değişmez; ret yalnız gönderenle ilgilidir. */
  | { t: 'reported'; to: number; ok: boolean; message?: string }
  /** Yalnız gönderene: gönderilmedi, KP düşmedi. `to` gönderenin görünümünde. */
  | { t: 'giftNo'; id: string; to: number; reason: Exclude<GiftResult, 'ok'> }
  | { t: 'pong' };

/** Oda kodu: karışabilecek harfler (O/0, I/1) yok. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
export const CODE_LENGTH = 4;

export function normalizeCode(s: string): string {
  return s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH);
}
