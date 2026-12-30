import type { PlayerCard, RackId, RoundResult } from '@kut/core';
import { CIFT_OKEY, CONTRACTS, DEFAULT_RACK, OKEY_KP, OKEY_XP, cleanBackId, cleanFeltId, cleanFrameId, cleanRackId, cleanTileId, okeyReward } from '@kut/core';
import type { BadgeIcon } from './ui/badgeIcons';
import { sureliSon } from './net/sureli';
import { FACES } from './ui/yuzler';
/**
 * Oyuncu profili: isim, avatar, Küt Puanı (KP), XP/seviye, istatistikler, rozetler,
 * temalar, günlük ödül ve video sınırları. Şimdilik cihazda (localStorage) saklanır.
 * KP bugün oynayarak kazanılır; ileride satın da alınabilecek (21 Aralık 2026 kararı, ödeme henüz bağlı değil).
 * Ekran metinlerine "KP satılmaz" anlamına gelen cümle yazılmaz. KP gerçek paraya çevrilmez.
 */

/** Küt Puanı kısaltması (simge emoji değil, çizilmiş "coin" dokusu — her cihazda aynı görünür). */
export const KP = 'KP';

export interface Stats {
  gamesPlayed: number;
  gamesWon: number;
  roundsPlayed: number;
  roundsWon: number;
  okeyFinishes: number;
  jokersTaken: number;
  islekPenalties: number;
  onlineGames: number;
  /** Online oyunlarda birincilik. */
  onlineWins: number;
  bestScore: number | null;
  ciftOkeyFinishes: number;
  eldenBitmeWins: number;
  ciftEliWins: number;
  teamWins: number;
  tasksDone: number;
  themesBought: number;
  /** Süren seri: üst üste birinci bitirilen oyun (Seri Galip). Yarım bırakılan / terk edilen oyun sıfırlar. */
  winStreak: number;
  /** Hiç işlek cezası almadan bitirilen oyun (Temiz Masa). */
  cleanGames: number;
  /** Kural bazında: oynanan el, kuralı açtığın el, bitirdiğin el (anahtar: kural adı). */
  perContract: Record<string, ContractStat>;
}

export interface ContractStat {
  played: number;
  opened: number;
  won: number;
}

/** Bir görevin bugünkü / bu haftaki ilerlemesi. */
export interface TaskProgress {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface Profile {
  name: string;
  avatar: string;
  color: number;
  kp: number;
  xp: number;
  stats: Stats;
  badges: string[];
  /** Kazanıldı ama ödülü (KP) Rozetler sekmesinden henüz alınmadı. Listede olmayan rozetin ödülü verilmiş sayılır. */
  badgesDue?: string[];
  /**
   * Yeni rozetlerin (badgeSet 3) bekleyen ödülleri, ayrı listede: eski istemci "Ödülü al"da tanımadığı
   * kimlikleri badgesDue'dan atıyor; bu alana dokunmaz (bilinmeyen alanları olduğu gibi saklar).
   */
  badgesDue3?: string[];
  /** Yeni rozet düzeni uygulandı mı (3). Yalnız ekler; badgeVersion 2'de kalır, eski kimlikler silinmez. */
  badgeSet?: number;
  /** Başlamış ama bitmemiş oyunun anahtarı (Seri Galip): başka bir oyun başlarsa önceki yarım kalmıştır. */
  openGame?: string;
  ownedThemes: string[];
  tileTheme: string;
  feltTheme: string;
  /** Taş arkası deseni ve avatar çerçevesi (kozmetik). */
  backTheme: string;
  frame: string;
  /** Istaka görünümü (K11; herkes görür). */
  rackTheme: string;
  /** Günlük (her gün) ve haftalık (pazartesi) görevler. */
  tasks: { day: string; daily: TaskProgress[]; week: string; weekly: TaskProgress[] };
  daily: { last: string; streak: number };
  videos: { day: string; count: number };
  /** Bugün video ile alınan ücret iadeleri (net/economy.ts); günü video sayacınınki (videoDay). */
  feeRefunds?: { day: string; count: number };
  /** Online maçtan çıkış cezaları: art arda çıkışlarda ceza büyür, 24 saat temiz kalınca sıfırlanır. */
  leaves: { count: number; last: number; lockUntil: number; firstHandAt?: number; selfTest?: boolean };
  /** İsim: ilk belirleme ücretsiz; sonraki değişiklikler video ister (1, 2, en fazla 3). */
  nameSet: boolean;
  nameChanges: number;
  /** Test oyuncusu (hediye kodu ile): profilde işaret; maçtan çıkış vb. cezaları almaz. */
  tester?: boolean;
  /** Rozet düzeninin sürümü (2: seviyeli rozetler birleştirildi). */
  badgeVersion?: number;
  /** Çay parası en son hangi gün verildi. */
  teaDay?: string;
  /** Test oyuncusu 100.000 KP'sini aldı mı (bir kez). */
  testerKp?: boolean;
  /** Test araçları (§50): ceza muafiyeti kapalı (test oyuncusu normal oyuncu gibi cezalanır). */
  testerPenalties?: boolean;
  /** Okey deneyimi (ilk açılışta sorulur; Ayarlar'dan değişir): uzun ya da kısa öğretici (§26 A1). */
  experience?: Experience;
  /** 12 bölümlük eski öğreticide tamamlanan bölüm sayısı: yalnız okunur, yeni bölümlere çevrilir (ogretici.ts). */
  tutorialLong?: number;
  /** Öğreticinin bitirilen parçaları (ogretici.ts OgreticiParca). */
  tutorialParts?: string[];
  /** Animasyonları azalt (Ayarlar). Seçilmediyse cihazın "hareketi azalt" tercihi geçerli. */
  reduceMotion?: boolean;
  /** Eski "Taşları ben dağıtayım" ayarı (§34 C7). K23 (N31) ile kalktı: kayıtlı değer okunmaz, zararsız. */
  dealByHand?: boolean;
  /** Masada hazır ifadeler (Ayarlar, §54 K9). Seçilmediyse açık; kapalıysa düğme gizli, gelenler görünmez. */
  showEmotes?: boolean;
  /** "Hediyeler: Kapalı" (Ayarlar): masada ona hediye gönderilemez. Seçilmediyse alır. */
  giftsOff?: boolean;
  /** "Hep kendi masamı göster" (Ayarlar): arkadaş odasında kurucunun masası yerine kendi masam. Seçilmediyse kapalı. */
  kendiMasam?: boolean;
  /** Ödemesi işlenmiş son hediyelerin anahtarları (aynı hediye iki kez düşülmesin). */
  giftsDone?: string[];
  /** İfade tepsisinin favori satırı: ifade kimlikleri, sıralı, en çok 5 (bkz. ui/favori.ts). */
  favEmotes?: string[];
  /** §61 Faz B: uygulanmış sunucu ödülleri (davet ödülü; aynı ödül iki kez verilmesin, cihazlar arası). */
  grantsDone?: string[];
  /** N8 / N23: görülen yeniliklerin ve okunan mesajların işaretleri (bkz. balon.ts, posta.ts). */
  seen?: SeenState;
  /** §72 A: kutlaması gösterilmiş usta parçaları ve setleri (bir kez, cihazlar arası). */
  ustaShown?: string[];
}

export interface SeenState {
  /** Okunan ve listeden kaldırılan mesajlar. */
  mail: string[];
  hide: string[];
  /** Görevler en son hangi gün / hafta görüldü. */
  day: string;
  week: string;
  /** Görülen rozet sayısı (yeni rozet listenin sonuna eklenir). */
  badges: number;
  /** Mağaza alt sekmesi: [görülen en yeni sürüm, rozetle açılmış parça sayısı]. */
  shop: Partial<Record<ThemeKind, [number, number]>>;
  pass: string;
  rules: number;
  /** Parça kutusu ilk açıldığında bir kez yanan nokta görüldü (K15). */
  parca?: true;
}

export type Experience = 'new' | 'okey' | 'kut';
export const EXPERIENCE_LABELS: Record<Experience, string> = { new: 'Tamamen yeniyim', okey: 'Okey biliyorum', kut: 'Küt biliyorum' };

export const AVATAR_COLORS = [0x3b8fe6, 0xd9534f, 0x8e5bd6, 0xe0962a, 0x2e9a5c, 0x1fb5b0, 0xe05d9a, 0x5b6b7a];

export type ThemeKind = 'tile' | 'felt' | 'back' | 'frame' | 'rack';

export interface ThemeItem {
  id: string;
  kind: ThemeKind;
  name: string;
  price: number;
  /** Yalnız bu rozeti kazanınca açılır (KP ile satılmaz). */
  requires?: string;
  /** §72 usta parçası: kademeli rozetin 3 (Altın) · 4 (Zümrüt) · 5 (Elmas) kademesiyle açılır; satılmaz. */
  usta?: 3 | 4 | 5;
  /** §72 B: Küt Pass'te kazanılır (ay teması kimliği); satılmaz. */
  pass?: string;
  /** Yalnız ücretli Pass yolunda kazanılır (`pass` ile birlikte); mağazada yalnız sahibine görünür. */
  ucretli?: true;
  /** Yalnız sunucunun bildirdiği günlerde satılır (net/sureli.ts); satışta değilken mağazada yalnız sahibine görünür. */
  sureli?: true;
  /** Yeni eklenen parçanın sürümü (1, 2, 3…): öncekinden büyük yazılır, alt sekmede "yeni" noktası yanar. */
  added?: number;
}

export const THEMES: ThemeItem[] = [
  { id: 'tile-klasik', kind: 'tile', name: 'Klasik', price: 0 },
  { id: 'tile-gece', kind: 'tile', name: 'Gece', price: 3000 },
  { id: 'tile-mermer', kind: 'tile', name: 'Mermer', price: 4500 },
  { id: 'tile-altin', kind: 'tile', name: 'Altın', price: 10000 },
  { id: 'tile-gul', kind: 'tile', name: 'Gül', price: 3500 },
  { id: 'tile-cini', kind: 'tile', name: 'Çini', price: 6500 },
  { id: 'tile-lale', kind: 'tile', name: 'Lale', price: 4000 },
  { id: 'tile-saray', kind: 'tile', name: 'Saray', price: 9500 },
  { id: 'tile-buz', kind: 'tile', name: 'Buz', price: 7000 },
  { id: 'tile-kahve', kind: 'tile', name: 'Türk Kahvesi', price: 8000 },
  { id: 'tile-zumrut', kind: 'tile', name: 'Zümrüt', price: 8500 },
  { id: 'tile-yakut', kind: 'tile', name: 'Yakut', price: 0, requires: 'champion_1' },
  { id: 'felt-yesil', kind: 'felt', name: 'Yeşil Çuha', price: 0 },
  { id: 'felt-lacivert', kind: 'felt', name: 'Lacivert', price: 2500 },
  { id: 'felt-bordo', kind: 'felt', name: 'Bordo', price: 2500 },
  { id: 'felt-mor', kind: 'felt', name: 'Mor', price: 2500 },
  { id: 'felt-turkuaz', kind: 'felt', name: 'Turkuaz', price: 2750 },
  { id: 'felt-kahve', kind: 'felt', name: 'Kahve', price: 5500 },
  { id: 'felt-gul', kind: 'felt', name: 'Gül Kurusu', price: 5500 },
  { id: 'felt-gece', kind: 'felt', name: 'Gece', price: 6000 },
  { id: 'felt-altin', kind: 'felt', name: 'Altın Çuha', price: 0, requires: 'okeyMaster_1' },
  { id: 'back-cini', kind: 'back', name: 'Çini', price: 0 },
  { id: 'back-lacivert', kind: 'back', name: 'İznik Mavisi', price: 2000 },
  { id: 'back-nar', kind: 'back', name: 'Nar', price: 2000 },
  { id: 'back-altin', kind: 'back', name: 'Altın Yıldız', price: 6000 },
  { id: 'back-turkuaz', kind: 'back', name: 'Turkuaz', price: 2500 },
  { id: 'back-mor', kind: 'back', name: 'Menekşe', price: 2750 },
  { id: 'back-gul', kind: 'back', name: 'Gül', price: 5000 },
  { id: 'back-gece', kind: 'back', name: 'Gece Yıldızı', price: 5500 },
  { id: 'back-sultan', kind: 'back', name: 'Sultan', price: 0, requires: 'closer_2' },
  { id: 'frame-yok', kind: 'frame', name: 'Sade', price: 0 },
  { id: 'frame-cini', kind: 'frame', name: 'Çini Halka', price: 2000 },
  { id: 'frame-lale', kind: 'frame', name: 'Lale', price: 2750 },
  { id: 'frame-altin', kind: 'frame', name: 'Altın Yıldız', price: 5500 },
  { id: 'frame-gumus', kind: 'frame', name: 'Gümüş Halka', price: 2250 },
  { id: 'frame-zumrut', kind: 'frame', name: 'Zümrüt', price: 2750 },
  { id: 'frame-nar', kind: 'frame', name: 'Nar', price: 3500 },
  { id: 'frame-gul', kind: 'frame', name: 'Gül', price: 4500 },
  { id: 'frame-tac', kind: 'frame', name: 'Taç', price: 0, requires: 'champion_3' },
  // K11 ıstakalar (herkes görür; core RACK_IDS ile aynı kimlikler)
  { id: 'rack-ceviz', kind: 'rack', name: 'Ceviz', price: 0 },
  { id: 'rack-mese', kind: 'rack', name: 'Meşe', price: 2500 },
  { id: 'rack-kiraz', kind: 'rack', name: 'Kiraz', price: 3000 },
  { id: 'rack-kahvehane', kind: 'rack', name: 'Kahvehane', price: 3500 },
  { id: 'rack-abanoz', kind: 'rack', name: 'Abanoz', price: 6500 },
  { id: 'rack-cini', kind: 'rack', name: 'Çini Kakma', price: 7500 },
  { id: 'rack-sedef', kind: 'rack', name: 'Sedef Kakma', price: 8500 },
  { id: 'rack-bakir', kind: 'rack', name: 'Dövme Bakır', price: 9500 },
  { id: 'rack-altin', kind: 'rack', name: 'Altın Varak', price: 0, requires: 'champion_2' },
  // §72 A usta setleri: kademeli rozetle açılır, satılmaz (kimlikler kalıcı; ıstaka ve çerçeve core'da da var)
  { id: 'tile-usta-lale', kind: 'tile', name: 'Lale Taşı', price: 0, requires: 'okeyMaster_3', usta: 3 },
  { id: 'back-usta-lale', kind: 'back', name: 'Çifte Lale', price: 0, requires: 'ciftEliT_3', usta: 3 },
  { id: 'frame-usta-lale', kind: 'frame', name: 'Lale Halkası', price: 0, requires: 'eldenT_3', usta: 3 },
  { id: 'felt-usta-lale', kind: 'felt', name: 'Lale Bahçesi', price: 0, requires: 'champion_4', usta: 4 },
  { id: 'rack-usta-lale', kind: 'rack', name: 'Lale Kakma', price: 0, requires: 'tasks_4', usta: 4 },
  { id: 'back-usta-saray', kind: 'back', name: 'Saray Mührü', price: 0, requires: 'okeyMaster_4', usta: 4 },
  { id: 'frame-usta-saray', kind: 'frame', name: 'Saray Hilali', price: 0, requires: 'onlineChamp_4', usta: 4 },
  { id: 'tile-usta-saray', kind: 'tile', name: 'Usta Sedef', price: 0, requires: 'champion_5', usta: 5 },
  { id: 'felt-usta-saray', kind: 'felt', name: 'Saray Halısı', price: 0, requires: 'thief_5', usta: 5 },
  { id: 'rack-usta-saray', kind: 'rack', name: 'Padişah Sedefi', price: 0, requires: 'veteran_5', usta: 5 },
  // §72 A KP setlerini tamamlayan üç yeni parça
  { id: 'rack-gul', kind: 'rack', name: 'Gül Ağacı', price: 4000 },
  { id: 'frame-gece', kind: 'frame', name: 'Yıldızlı Gece', price: 3500 },
  { id: 'tile-nar', kind: 'tile', name: 'Nar', price: 4000 },
  // §72 B Küt Pass · Kış Masalı (ücretsiz yol 6 · 12 · 18 · 24 · 30; satılmaz; çizimler taslak)
  { id: 'tile-kis', kind: 'tile', name: 'Kar Taşı', price: 0, pass: 'kis' },
  { id: 'back-kis', kind: 'back', name: 'Kar Tanesi', price: 0, pass: 'kis' },
  { id: 'rack-kis', kind: 'rack', name: 'Kızak', price: 0, pass: 'kis' },
  { id: 'felt-kis', kind: 'felt', name: 'Kış Gecesi', price: 0, pass: 'kis' },
  { id: 'frame-kis', kind: 'frame', name: 'Kış Halkası', price: 0, pass: 'kis' },
  // set dışı: ücretsiz yolda 20. kademede KP'nin yanında
  { id: 'frame-kis-orgu', kind: 'frame', name: 'Kar Örgüsü', price: 0, pass: 'kis' },
  // ücretli yol: Kış Sarayı (3 · 9 · 15 · 21 · 30) ve yedi ana parçanın ürünü
  { id: 'tile-kis-ustun', kind: 'tile', name: 'Kış Sarayı Taşı', price: 0, pass: 'kis', ucretli: true },
  { id: 'back-kis-ustun', kind: 'back', name: 'Kış Sarayı Arkası', price: 0, pass: 'kis', ucretli: true },
  { id: 'rack-kis-ustun', kind: 'rack', name: 'Kış Sarayı Istakası', price: 0, pass: 'kis', ucretli: true },
  { id: 'felt-kis-ustun', kind: 'felt', name: 'Kış Sarayı Masası', price: 0, pass: 'kis', ucretli: true },
  { id: 'frame-kis-ustun', kind: 'frame', name: 'Kış Sarayı Çerçevesi', price: 0, pass: 'kis', ucretli: true },
  // set dışı, yalnız ücretli yolda: çerçeveler (ui/kisCerceve.ts), taş arkaları ve masa (kisEsya.ts)
  { id: 'frame-kis-cam', kind: 'frame', name: 'Çam Dalı', price: 0, pass: 'kis', ucretli: true },
  { id: 'frame-kis-pars', kind: 'frame', name: 'Kar Parsı', price: 0, pass: 'kis', ucretli: true },
  { id: 'frame-kis-isik', kind: 'frame', name: 'Kuzey Işığı', price: 0, pass: 'kis', ucretli: true },
  { id: 'frame-kis-fener', kind: 'frame', name: 'Kış Feneri', price: 0, pass: 'kis', ucretli: true },
  { id: 'frame-kis-atesbuz', kind: 'frame', name: 'Ateş ve Buz', price: 0, pass: 'kis', ucretli: true },
  { id: 'frame-kis-kanat', kind: 'frame', name: 'Buz Kanadı', price: 0, pass: 'kis', ucretli: true },
  { id: 'back-kis-ayaz', kind: 'back', name: 'Ayaz', price: 0, pass: 'kis', ucretli: true },
  { id: 'back-kis-yildiz', kind: 'back', name: 'Kutup Yıldızı', price: 0, pass: 'kis', ucretli: true },
  { id: 'felt-kis-gol', kind: 'felt', name: 'Donmuş Göl', price: 0, pass: 'kis', ucretli: true },
  { id: 'rack-kis-gol', kind: 'rack', name: 'Gece Gölü', price: 0, pass: 'kis', ucretli: true },
  // Küt Pass · Cemre: ücretsiz yol, ardından ücretli yol (Badem Çiçeği takımı, set dışı eşyalar, ana ürün); cemreEsya.ts, ui/cemreCerceve.ts
  { id: 'tile-cemre', kind: 'tile', name: 'Eriyen Kar', price: 0, pass: 'cemre' },
  { id: 'back-cemre', kind: 'back', name: 'Düşen Cemre', price: 0, pass: 'cemre' },
  { id: 'rack-cemre', kind: 'rack', name: 'İlk Cemre', price: 0, pass: 'cemre' },
  { id: 'felt-cemre', kind: 'felt', name: 'Bahar Çayırı', price: 0, pass: 'cemre' },
  { id: 'frame-cemre', kind: 'frame', name: 'Cemre Halkası', price: 0, pass: 'cemre' },
  { id: 'frame-cemre-filiz', kind: 'frame', name: 'Filiz', price: 0, pass: 'cemre' },
  { id: 'tile-cemre-ustun', kind: 'tile', name: 'Badem Çiçeği Taşı', price: 0, pass: 'cemre', ucretli: true },
  { id: 'back-cemre-ustun', kind: 'back', name: 'Badem Çiçeği Arkası', price: 0, pass: 'cemre', ucretli: true },
  { id: 'rack-cemre-ustun', kind: 'rack', name: 'Badem Çiçeği Istakası', price: 0, pass: 'cemre', ucretli: true },
  { id: 'felt-cemre-ustun', kind: 'felt', name: 'Badem Çiçeği Masası', price: 0, pass: 'cemre', ucretli: true },
  { id: 'frame-cemre-ustun', kind: 'frame', name: 'Badem Çiçeği Çerçevesi', price: 0, pass: 'cemre', ucretli: true },
  { id: 'frame-cemre-cig', kind: 'frame', name: 'Çiğ Damlası', price: 0, pass: 'cemre', ucretli: true },
  { id: 'frame-cemre-kelebek', kind: 'frame', name: 'Kelebek', price: 0, pass: 'cemre', ucretli: true },
  { id: 'frame-cemre-kardelen', kind: 'frame', name: 'Kardelen', price: 0, pass: 'cemre', ucretli: true },
  { id: 'frame-cemre-kirlangic', kind: 'frame', name: 'Kırlangıç', price: 0, pass: 'cemre', ucretli: true },
  { id: 'frame-cemre-gokkusagi', kind: 'frame', name: 'Gökkuşağı', price: 0, pass: 'cemre', ucretli: true },
  { id: 'frame-cemre-nergis', kind: 'frame', name: 'Nergis', price: 0, pass: 'cemre', ucretli: true },
  { id: 'frame-cemre-uckor', kind: 'frame', name: 'Üç Cemre', price: 0, pass: 'cemre', ucretli: true },
  { id: 'back-cemre-yagmur', kind: 'back', name: 'Yağmur', price: 0, pass: 'cemre', ucretli: true },
  { id: 'back-cemre-leylek', kind: 'back', name: 'Leylek', price: 0, pass: 'cemre', ucretli: true },
  { id: 'felt-cemre-dere', kind: 'felt', name: 'Bahar Dalı', price: 0, pass: 'cemre', ucretli: true },
  { id: 'rack-cemre-kardelen', kind: 'rack', name: 'Kardelen Vakti', price: 0, pass: 'cemre', ucretli: true },
  // kısa süreli satılan göl ıstakaları (çizimleri golIstaka.ts'te; satış günleri sunucudan)
  { id: 'rack-gol-kiyisi', kind: 'rack', name: 'Göl Kıyısı', price: 28000, sureli: true, added: 2 },
  { id: 'rack-sabah-buzu', kind: 'rack', name: 'Sabah Buzu', price: 22000, sureli: true, added: 3 },
  // on dört yeni ıstaka, ucuzdan pahalıya (çizimleri istakaCizim.ts ve rackLux.ts'te; core RACK_IDS ile aynı kimlikler)
  { id: 'rack-zeytin', kind: 'rack', name: 'Zeytin Kökü', price: 12000, added: 1 },
  { id: 'rack-hasir', kind: 'rack', name: 'Hasır Örgü', price: 12000, added: 1 },
  { id: 'rack-mermer', kind: 'rack', name: 'Kara Mermer', price: 18000, added: 1 },
  { id: 'rack-kundekari', kind: 'rack', name: 'Kündekâri', price: 18000, added: 1 },
  { id: 'rack-celik', kind: 'rack', name: 'Su Deseni Çelik', price: 22000, added: 1 },
  { id: 'rack-kilim', kind: 'rack', name: 'Kilim', price: 22000, added: 1 },
  { id: 'rack-telkari', kind: 'rack', name: 'Gümüş Telkâri', price: 28000, added: 1 },
  { id: 'rack-ebru', kind: 'rack', name: 'Ebru', price: 28000, added: 1 },
  { id: 'rack-kehribar', kind: 'rack', name: 'Kehribar', price: 36000, added: 1 },
  { id: 'rack-turkuaz', kind: 'rack', name: 'Turkuaz Koy', price: 36000, added: 1 },
  { id: 'rack-zumrut', kind: 'rack', name: 'Zümrüt Mine', price: 50000, added: 1 },
  { id: 'rack-tombak', kind: 'rack', name: 'Tombak', price: 50000, added: 1 },
  { id: 'rack-yakut', kind: 'rack', name: 'Yakut Hazine', price: 65000, added: 1 },
  { id: 'rack-samanyolu', kind: 'rack', name: 'Samanyolu', price: 80000, added: 1 },
  // yeni ıstakaların eşi olan taşlar ve taş arkaları, ucuzdan pahalıya (core TILE_IDS / BACK_IDS ile aynı kimlikler)
  { id: 'tile-kundekari', kind: 'tile', name: 'Kündekâri', price: 12000, added: 1 },
  { id: 'tile-telkari', kind: 'tile', name: 'Telkâri', price: 18000, added: 1 },
  { id: 'tile-firuze', kind: 'tile', name: 'Firuze', price: 22000, added: 1 },
  { id: 'tile-kehribar', kind: 'tile', name: 'Kehribar', price: 22000, added: 1 },
  { id: 'tile-samanyolu', kind: 'tile', name: 'Samanyolu', price: 36000, added: 1 },
  { id: 'back-kundekari', kind: 'back', name: 'Kündekâri', price: 7000, added: 1 },
  { id: 'back-kilim', kind: 'back', name: 'Kilim', price: 7500, added: 1 },
  { id: 'back-telkari', kind: 'back', name: 'Telkâri', price: 8000, added: 1 },
  { id: 'back-ebru', kind: 'back', name: 'Ebru', price: 8500, added: 1 },
  { id: 'back-koy', kind: 'back', name: 'Turkuaz Koy', price: 9500, added: 1 },
  { id: 'back-samanyolu', kind: 'back', name: 'Samanyolu', price: 18000, added: 1 },
];

/** §72 A set: aynı temada beş türden birer parça (taş, masa, taş arkası, çerçeve, ıstaka). */
export interface ThemeSet {
  id: string;
  name: string;
  /** usta: rozetle açılır, satılmaz · kp: kalan parçalar set indirimiyle KP'ye satılır */
  type: 'usta' | 'kp' | 'pass';
  items: string[];
  /** Usta setini tamamlayınca kazanılan set rozeti (BADGES kimliği). */
  badge?: string;
}

/** §72 A set indirimi: kalan (sahip olunmayan) parçaların tek tek toplamından; 50'ye yuvarlanır. */
export const SET_DISCOUNT = 0.25;

export const SETS: ThemeSet[] = [
  { id: 'set-lale', name: 'Lale Devri', type: 'usta', badge: 'setLale', items: ['tile-usta-lale', 'felt-usta-lale', 'back-usta-lale', 'frame-usta-lale', 'rack-usta-lale'] },
  { id: 'set-saray', name: 'Saray', type: 'usta', badge: 'setSaray', items: ['tile-usta-saray', 'felt-usta-saray', 'back-usta-saray', 'frame-usta-saray', 'rack-usta-saray'] },
  { id: 'set-gul', name: 'Gül', type: 'kp', items: ['tile-gul', 'felt-gul', 'back-gul', 'frame-gul', 'rack-gul'] },
  { id: 'set-gece', name: 'Gece', type: 'kp', items: ['tile-gece', 'felt-gece', 'back-gece', 'frame-gece', 'rack-abanoz'] },
  { id: 'set-cini', name: 'Çini', type: 'kp', items: ['tile-cini', 'felt-turkuaz', 'back-cini', 'frame-cini', 'rack-cini'] },
  { id: 'set-nar', name: 'Nar', type: 'kp', items: ['tile-nar', 'felt-bordo', 'back-nar', 'frame-nar', 'rack-kiraz'] },
  // §72 B: Küt Pass ay seti (parça parça kazanılır, satılmaz)
  { id: 'set-kis', name: 'Kış Masalı', type: 'pass', items: ['tile-kis', 'felt-kis', 'back-kis', 'frame-kis', 'rack-kis'] },
  { id: 'set-cemre', name: 'Cemre', type: 'pass', items: ['tile-cemre', 'felt-cemre', 'back-cemre', 'frame-cemre', 'rack-cemre'] },
];

/** Istaka adı (ör. "Abanoz"); bilinmeyen ya da yoksa Ceviz. */
export function rackName(id: string | undefined): string {
  return THEMES.find((t) => t.kind === 'rack' && t.id === id)?.name ?? 'Ceviz';
}

/** Temanın adı (ör. "Türk Kahvesi"); bilinmeyen kimlikte o türün ücretsiz varsayılanı. */
export function themeName(kind: ThemeKind, id: string): string {
  return (THEMES.find((t) => t.kind === kind && t.id === id) ?? THEMES.find((t) => t.kind === kind && !t.price && !t.requires))!.name;
}

/** Profilde temanın tutulduğu alan. */
export function themeSlot(kind: ThemeKind): 'tileTheme' | 'feltTheme' | 'backTheme' | 'frame' | 'rackTheme' {
  return kind === 'tile' ? 'tileTheme' : kind === 'felt' ? 'feltTheme' : kind === 'back' ? 'backTheme' : kind === 'rack' ? 'rackTheme' : 'frame';
}

export interface Badge {
  id: string;
  name: string;
  desc: string;
  /** Çizim ikon (§26 G5; emoji değil). */
  icon: BadgeIcon;
  reward: number;
  /** Kademeli rozetlerde 1 bronz · 2 gümüş · 3 altın. */
  tier?: 1 | 2 | 3 | 4 | 5;
  /** 3: yeni rozet düzeniyle gelen rozet (bekleyen ödülü badgesDue3'te). */
  set?: 3;
}

/** Kademeli (tekrarlayan) rozet: aynı başarının bronz → gümüş → altın kademeleri. */
export interface TieredBadge {
  id: string;
  name: string;
  icon: BadgeIcon;
  stat?: Exclude<keyof Stats, 'bestScore' | 'perContract'>;
  /** İstatistik dışından okunan değer (seviye, giriş serisi, kural başına el). */
  value?: (p: Profile) => number;
  /** Karttaki ilerleme (yoksa değer / sonraki eşik). */
  progress?: (p: Profile, next: number) => { cur: number; goal: number };
  /** Seviye eşikleri (3–5 seviye) ve ödülleri. */
  counts: number[];
  rewards: number[];
  desc: (n: number) => string;
  /** 3: yeni rozet düzeni (kimlikler "id-1" biçiminde; eski "_rakam" temizliğine girmez). */
  set?: 3;
}

/** Kademe rozetinin kimliği: eski düzende "thief_2", yeni düzende "levelT-2". */
export function tierId(def: TieredBadge, i: number): string {
  return `${def.id}${def.set === 3 ? '-' : '_'}${i}`;
}

/** Kimlik bu kademeli rozetin bir seviyesi mi. */
export function isTierOf(def: TieredBadge, id: string): boolean {
  const pre = `${def.id}${def.set === 3 ? '-' : '_'}`;
  return id.startsWith(pre) && /^\d$/.test(id.slice(pre.length));
}

/** Kademeli rozetin şu anki değeri. */
export function tierValue(def: TieredBadge, p: Profile): number {
  return def.value ? def.value(p) : ((def.stat ? p.stats[def.stat] : 0) as number);
}

/** Her kuralda en az n el bitirilmiş mi: kuralların en az bitirileninin el sayısı. */
const rulesMin = (p: Profile) => Math.min(...CONTRACTS.map((c) => p.stats.perContract[c.name]?.won ?? 0));

/** Sunucunun saydığı rozet sayıları (Can Dost, Davetçi, Cömert). rozetKaynak bağlar; bağlanmadıysa 0. */
export type ServerCountKey = 'friendGames' | 'invites' | 'gifts';
let serverCount: (k: ServerCountKey) => number = () => 0;
export function bindServerCounts(fn: (k: ServerCountKey) => number) {
  serverCount = fn;
}

/** Seviye adları: Bronz → Gümüş → Altın → Zümrüt → Elmas. */
export const TIER_NAMES = ['Bronz', 'Gümüş', 'Altın', 'Zümrüt', 'Elmas'] as const;

/**
 * Seviyeli (tekrarlanan) rozetler. Aynı şeyi sayan eski ayrı rozetler (Okey Avcısı, Okey Kartalı,
 * Okey Avcıbaşı…) tek rozetin seviyeleri oldu.
 */
export const TIERED_BADGES: TieredBadge[] = [
  { id: 'thief', name: 'Okey Avcısı', icon: 'eagle', stat: 'jokersTaken', counts: [1, 5, 15, 40, 100], rewards: [200, 400, 800, 1500, 3000], desc: (n) => (n === 1 ? 'Rakibin okeyini al' : `Rakiplerden ${n} okey al`) },
  { id: 'okeyMaster', name: 'Okeyci', icon: 'joker', stat: 'okeyFinishes', counts: [1, 5, 25, 60, 150], rewards: [200, 400, 800, 1500, 3000], desc: (n) => (n === 1 ? 'Okeyle bit' : `${n} kez okeyle bit`) },
  { id: 'closer', name: 'Bitirici', icon: 'checkCircle', stat: 'roundsWon', counts: [1, 10, 50, 150, 400], rewards: [100, 300, 800, 1500, 3000], desc: (n) => (n === 1 ? 'Bir eli bitir' : `${n} el bitir`) },
  { id: 'champion', name: 'Şampiyon', icon: 'trophy', stat: 'gamesWon', counts: [1, 10, 25, 60, 150], rewards: [300, 600, 1000, 2000, 4000], desc: (n) => (n === 1 ? 'Bir oyunu birinci bitir' : `${n} oyunu birinci bitir`) },
  { id: 'veteran', name: 'Müdavim', icon: 'tea', stat: 'gamesPlayed', counts: [10, 50, 100, 250, 500], rewards: [300, 800, 1200, 2000, 3500], desc: (n) => `${n} oyun bitir` },
  { id: 'onlineChamp', name: 'Online Galibi', icon: 'globeStar', stat: 'onlineWins', counts: [1, 5, 25, 60, 150], rewards: [300, 600, 1200, 2000, 4000], desc: (n) => `Online ${n} oyunu birinci bitir` },
  { id: 'tasks', name: 'Görev Adamı', icon: 'clipboard', stat: 'tasksDone', counts: [10, 30, 100, 250], rewards: [400, 800, 1500, 3000], desc: (n) => `${n} görev tamamla` },
  { id: 'eldenT', name: 'Tek Hamle', icon: 'bolt', stat: 'eldenBitmeWins', counts: [1, 5, 20], rewards: [400, 900, 2000], desc: (n) => (n === 1 ? "Elden Bitme'yi sen bitir" : `${n} kez Elden Bitme'yi sen bitir`) },
  { id: 'ciftEliT', name: 'Çiftçi', icon: 'pairs', stat: 'ciftEliWins', counts: [1, 5, 20], rewards: [400, 900, 2000], desc: (n) => (n === 1 ? "Çift Eli'ni sen bitir" : `${n} kez Çift Eli'ni sen bitir`) },
  { id: 'ciftOkeyT', name: 'Çifte Kavrulmuş', icon: 'joker2', stat: 'ciftOkeyFinishes', counts: [1, 3, 10], rewards: [500, 1200, 3000], desc: (n) => (n === 1 ? 'Çift okeyle bit' : `${n} kez çift okeyle bit`) },
  // yeni rozet düzeni (badgeSet 3): eski tek rozetler kendi kademesinin I. seviyesi oldu (LEGACY_TIER)
  { id: 'levelT', set: 3, name: 'Yükselen', icon: 'star', value: (p) => levelOf(p.xp), counts: [5, 10, 50, 100, 150], rewards: [300, 800, 3000, 5000, 8000], desc: (n) => `${n}. seviyeye ulaş` },
  { id: 'winStreak', set: 3, name: 'Seri Galip', icon: 'flame', stat: 'winStreak', counts: [2, 3, 5], rewards: [300, 800, 2500], desc: (n) => `Üst üste ${n} oyunu birinci bitir` },
  {
    id: 'rulesT',
    set: 3,
    name: 'Kural Hocası',
    icon: 'book',
    value: rulesMin,
    progress: (p, next) => ({ cur: CONTRACTS.filter((c) => (p.stats.perContract[c.name]?.won ?? 0) >= next).length, goal: CONTRACTS.length }),
    counts: [1, 5, 15, 40],
    rewards: [1000, 1500, 2500, 4000],
    desc: (n) => (n === 1 ? 'Her kuralda en az bir el bitir' : `${CONTRACTS.length} kuralın her birinde ${n} el bitir`),
  },
  { id: 'teamT', set: 3, name: 'Ortaklık', icon: 'teamStar', stat: 'teamWins', counts: [1, 10, 50], rewards: [300, 800, 2000], desc: (n) => (n === 1 ? 'Eşli bir oyun kazan' : `${n} eşli oyun kazan`) },
  {
    id: 'cleanT',
    set: 3,
    name: 'Temiz Masa',
    icon: 'shield',
    stat: 'cleanGames',
    counts: [1, 5, 25, 100],
    rewards: [300, 500, 1000, 2500],
    desc: (n) => (n === 1 ? 'Bir oyunu hiç işlek cezası almadan bitir' : `${n} oyunu işlek cezası almadan bitir`),
  },
  { id: 'loginT', set: 3, name: 'Sadık Oyuncu', icon: 'calendar', value: (p) => p.daily.streak, counts: [7, 30, 100], rewards: [500, 1500, 4000], desc: (n) => `${n} gün üst üste giriş yap` },
  { id: 'collectorT', set: 3, name: 'Koleksiyoncu', icon: 'shop', stat: 'themesBought', counts: [1, 5, 15, 30], rewards: [200, 400, 1000, 2500], desc: (n) => (n === 1 ? 'Mağazadan bir görünüm aç' : `Mağazadan ${n} görünüm aç`) },
  // sunucu sayaçlı (sayaç doğrudan okunur, profile yazılmaz; sayı 0 görünse de kazanılan kademe kalır)
  { id: 'friendT', set: 3, name: 'Can Dost', icon: 'team', value: () => serverCount('friendGames'), counts: [1, 10, 50], rewards: [200, 600, 1500], desc: (n) => (n === 1 ? 'Bir arkadaşınla online oyun bitir' : `Arkadaşlarınla ${n} online oyun bitir`) },
  { id: 'inviteT', set: 3, name: 'Davetçi', icon: 'personPlus', value: () => serverCount('invites'), counts: [1, 5, 20], rewards: [200, 500, 1500], desc: (n) => (n === 1 ? 'Davetinle bir oyuncu gelsin' : `Davetinle ${n} oyuncu gelsin`) },
  { id: 'giftT', set: 3, name: 'Cömert', icon: 'gift', value: () => serverCount('gifts'), counts: [10, 50, 200], rewards: [100, 400, 1500], desc: (n) => `Masada ${n} hediye gönder` },
];

/** Sunucu sayaçlı kademeler: kartları en sonda (1. aşamanın kartlarından sonra). */
export const SERVER_TIERS = ['friendT', 'inviteT', 'giftT'];

/**
 * Eski tek rozet → yeni kademenin seviyesi (ödülleri aynı). İkisi birlikte tutulur: eski istemci eski kimliği
 * görüp rozeti yeniden vermez; yeni istemci eskisini görünce kademeyi ödenmiş sayar.
 */
export const LEGACY_TIER: Record<string, string> = {
  level5: 'levelT-1',
  level10: 'levelT-2',
  allRules: 'rulesT-1',
  teamWin: 'teamT-1',
  cleanGame: 'cleanT-1',
  streak7: 'loginT-1',
  collector: 'collectorT-1',
};
const LEGACY_OF: Record<string, string> = Object.fromEntries(Object.entries(LEGACY_TIER).map(([a, b]) => [b, a]));

/** Seviyeli rozetlerin her seviyesi ayrı bir rozet kaydıdır (id: "thief_2" gibi); ekranda tek kart. */
function tierBadges(): Badge[] {
  return TIERED_BADGES.flatMap((t) =>
    t.counts.map((n, i) => ({
      id: tierId(t, i + 1),
      name: `${t.name} · ${TIER_NAMES[i]}`,
      desc: t.desc(n),
      icon: t.icon,
      reward: t.rewards[i],
      tier: (i + 1) as 1 | 2 | 3 | 4 | 5,
      ...(t.set ? { set: t.set } : {}),
    })),
  );
}

/** Seviyeli rozetlere katılan eski tek rozetler (profillerden temizlenir). */
const MERGED_BADGES = ['firstWin', 'roundWin', 'okeyFinish', 'jokerThief', 'jokerThief5', 'games10', 'games50', 'wins10', 'tasks10', 'ciftOkey', 'eldenBitme', 'ciftEli'];

/**
 * Rozet birleştirmesi (bir kez): eski tek rozetler kaldırılır; seviyeler istatistiğe göre
 * sessizce açılır — daha önce ödülü alınmış başarılar için KP ikinci kez verilmez.
 */
function migrateBadges(p: Profile) {
  migrateSet3(p);
  if (p.badgeVersion === 2) return;
  const valid = new Set<string>();
  const v2 = TIERED_BADGES.filter((t) => !t.set);
  // yalnız eski düzenin seviye kimlikleri temizlenir (yeni düzenin kimliklerine dokunulmaz)
  p.badges = p.badges.filter((id) => !MERGED_BADGES.includes(id) && !v2.some((t) => isTierOf(t, id)));
  for (const t of v2) {
    const v = tierValue(t, p);
    t.counts.forEach((n, i) => {
      if (v >= n) valid.add(`${t.id}_${i + 1}`);
    });
  }
  p.badges.push(...valid);
  p.badgeVersion = 2;
}

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/**
 * Eski tek rozet ↔ yeni kademe eşlemesi (her açılışta; başka cihazdaki eski istemci de yazmış olabilir).
 * Eskisi varsa kademe ödenmiş sayılır; eskinin bekleyen ödülü kademenin bekleyen ödülü olur (tutar aynı).
 */
function linkLegacy(p: Profile) {
  const due = list(p.badgesDue);
  const due3 = list(p.badgesDue3);
  for (const [old, neu] of Object.entries(LEGACY_TIER)) {
    if (p.badges.includes(old) && !p.badges.includes(neu)) p.badges.push(neu);
    if (p.badges.includes(neu) && !p.badges.includes(old)) p.badges.push(old);
    if (due.includes(old) && !due3.includes(neu)) due3.push(neu);
  }
  if (due.some((id) => id in LEGACY_TIER)) p.badgesDue = due.filter((id) => !(id in LEGACY_TIER));
  if (due3.length) p.badgesDue3 = due3;
}

/**
 * Yeni rozet düzeni (badgeSet 3): eski kimlikler silinmez, yalnız eklenir. Oyuncunun zaten geçtiği yeni
 * kademeler ödülü bekleyen rozet olur ("Ödülü al" ile bir kez); eski tek rozetin ödülü ikinci kez verilmez.
 */
function migrateSet3(p: Profile) {
  linkLegacy(p);
  if ((p.badgeSet ?? 0) >= 3) return;
  if (p.badges.includes('cleanGame')) p.stats.cleanGames = Math.max(p.stats.cleanGames ?? 0, 1);
  const due3 = list(p.badgesDue3);
  for (const id of qualifiedBadges(p)) {
    const b = BADGES.find((x) => x.id === id);
    if (!b?.set || p.badges.includes(id)) continue;
    p.badges.push(id);
    if (b.reward > 0) due3.push(id);
  }
  p.badgesDue3 = due3;
  p.badgeSet = 3;
  linkLegacy(p); // yeni verilen kademelerin eski eş kimlikleri de yazılır (eski istemci yeniden vermesin)
}

/** Sayaçla (profilden) ölçülen rozetlerden şu an hak edilenler: kademeler ve mağaza seti. */
export function qualifiedBadges(p: Profile): string[] {
  return [
    ...TIERED_BADGES.flatMap((t) => {
      const v = tierValue(t, p);
      return t.counts.flatMap((n, i) => (v >= n ? [tierId(t, i + 1)] : []));
    }),
    ...(SETS.some((st) => st.type === 'kp' && st.items.every((id) => p.ownedThemes.includes(id))) ? ['shopSet'] : []),
  ];
}

export const BADGES: Badge[] = [
  { id: 'tutorial', name: 'İlk Adım', desc: 'Öğreticiyi bitir', icon: 'cap', reward: 300 },
  { id: 'online', name: 'Masada', desc: 'Bir online oyunu bitir', icon: 'globe', reward: 200 },
  { id: 'video', name: 'Destekçi', desc: 'Bir ödüllü video izle', icon: 'video', reward: 100 },
  { id: 'shortWin', name: 'Çabuk El', desc: 'Kısa oyunu birinci bitir', icon: 'stopwatch', reward: 200 },
  // zor rozetler
  { id: 'ciftEliOkey', name: 'Çift Eli Ustası', desc: "Çift Eli'nde okeyle bit", icon: 'pairsOkey', reward: 800 },
  { id: 'eldenOkey', name: 'Tek Hamlede Okey', desc: "Elden Bitme'yi okeyle bit", icon: 'tileBolt', reward: 800 },
  { id: 'hatTrick', name: 'Üçleme', desc: 'Bir oyunda 3 el bitir', icon: 'target', reward: 600 },
  { id: 'specialWin', name: 'Özel Eller Ustası', desc: 'Özel Eller oyununu birinci bitir', icon: 'sparkle', reward: 600 },
  { id: 'legend', name: 'Efsane', desc: "Çift Eli'nde çift okeyle bit", icon: 'crown', reward: 2000 },
  // §72 A set rozetleri: usta setinin beş parçası açılınca (KP ödülü yok; ödül setin kendisi)
  { id: 'setLale', name: 'Lale Devri Ustası', desc: 'Lale Devri setinin beş eşyasını aç', icon: 'stars', reward: 0 },
  { id: 'setSaray', name: 'Saray Ustası', desc: 'Saray setinin beş eşyasını aç', icon: 'crown', reward: 0 },
  // yeni rozet düzeni (badgeSet 3): tek rozetler (kartları listenin sonunda)
  { id: 'shopSet', set: 3, name: 'Set Sahibi', desc: 'Mağazadaki bir seti tamamla', icon: 'fiveSet', reward: 500 },
  { id: 'firstFriend', set: 3, name: 'İlk Arkadaş', desc: 'İlk arkadaşını ekle', icon: 'user', reward: 100 },
  { id: 'passMonth', set: 3, name: 'Ay Yolcusu', desc: 'Bir Küt Pass ayında 30. kademeye ulaş', icon: 'ticket', reward: 1000 },
  // seviyeli rozetler (bronz → gümüş → altın → zümrüt → elmas)
  ...tierBadges(),
];

export const DAILY_REWARDS = [100, 150, 200, 250, 300, 400, 500];
/** Günün videoları sırayla biraz daha fazla verir (aşırıya kaçmadan); son videodan sonra ödül yok. */
export const VIDEO_REWARDS = [100, 120, 150, 180, 220];
export const VIDEO_REWARD = VIDEO_REWARDS[0];
export const VIDEO_DAILY_LIMIT = VIDEO_REWARDS.length;
/** Okeyle (ya da çift okeyle) bitirilen her el için, oyun sonunda verilir. Düz biten elin KP'si yok. */
export const ROUND_WIN_OKEY_KP = OKEY_KP;
export const ROUND_WIN_XP = 40;
export const ROUND_LOSS_XP = 10;
export const PLACE_KP = [300, 150, 75, 25];
export const PLACE_XP = [100, 50, 25, 10];

/**
 * Oyun bitince verilecek toplam ödül. El arasında KP/XP verilmez; eller oyunun geçmişinden sayılır,
 * bu yüzden kayıttan dönülen oyunda da doğru çıkar. Özel eller (§82) sayılmaz.
 */
export function gameReward(history: (Pick<RoundResult, 'winner' | 'finishType' | 'custom'> & { ciftEli?: boolean })[], place: number, seat = 0): { kp: number; okeys: number; cifts: number; okeyKp: number; xp: number } {
  const rounds = history.filter((h) => !h.custom);
  const won = rounds.filter((h) => h.winner === seat);
  const okeys = won.filter((h) => h.finishType === 'okey' || h.finishType === 'ciftOkey').length;
  return {
    kp: PLACE_KP[place] ?? 0,
    okeys,
    cifts: won.filter((h) => h.finishType === 'ciftOkey').length,
    okeyKp: okeys * ROUND_WIN_OKEY_KP,
    xp: (PLACE_XP[place] ?? 0) + won.length * ROUND_WIN_XP + (rounds.length - won.length) * ROUND_LOSS_XP,
  };
}

/** Oyun sonu ödül kartı (yalnız okey ödülünü kazanana): adetler ve adetle katlanmış toplam. Rozet kaç çift okey olursa olsun 1. */
export interface OkeyCard {
  tek: number;
  cift: number;
  kp: number;
  xp: number;
  /** Haftalık çift okey rozeti kazanıldı (yalnız online; botlarla oyunda rozet yok). */
  rozet: boolean;
  /** KP posta kutusundan alınır (online); değilse hesaba eklendi. */
  posta: boolean;
  /**
   * Çift okeylerin Çift Eli'nde olanları (yalnız varsa): kart mor + altın açılır, tek başınaysa KP taşında "Çift Eli 2 kat" etiketi, rozet
   * mor çerçeveli. Online'da sayı sunucudan (`ciftEliOkey`); ek ödül `kp` toplamının içindedir.
   */
  ciftEli?: number;
  /** Günlük sınır okey KP'sini azalttı ya da sıfırladı (yalnız online, yalnız sunucu ayarı açıkken). */
  sinir?: true;
}

export type EndReward = ReturnType<typeof gameReward> & {
  /** Posta kutusuna düşen okey KP'si: hemen eklenmez, kutudan alınır. */
  mailKp: number;
  /** XP'nin okey payı (xp'ye dahil). */
  okeyXp: number;
  card: OkeyCard | null;
};

/**
 * Okeyle bitiş ödülünün yolu. Online'da sunucu `okeyMail` gönderdiyse (0 dahil) ödülden posta kutusu sorumludur, KP burada
 * verilmez; göndermediyse (eski sunucu, tanınmamış hesap) okey KP'si hemen verilir. Botlarla oyunda yalnız `botOkey` hesabına.
 */
export function endReward(
  history: Parameters<typeof gameReward>[0],
  place: number,
  o: { online: boolean; okeyMail?: number; okeyXp?: number; ciftOkey?: number; ciftEliOkey?: number; okeySinir?: boolean; odulYok?: boolean; botOkey: boolean },
): EndReward {
  const ham = gameReward(history, place);
  // oyunun çoğu kopuk geçti: derece KP'si ve XP yok; bağlıyken okeyle bitirilen elin ödülü (okeyMail/okeyXp) aşağıda durur
  const r = o.odulYok ? { ...ham, kp: 0, okeyKp: 0, xp: 0 } : ham;
  if (o.online) {
    if (o.okeyMail === undefined) return { ...r, mailKp: 0, okeyXp: 0, card: null };
    // sayıları sunucu verir (kopukken botun bitirdiği el sayılmaz): XP'den tek okeyli el sayısı çıkar
    const cift = Math.max(0, o.ciftOkey ?? 0);
    const ox = Math.max(0, o.okeyXp ?? 0);
    const tek = Math.max(0, Math.round((ox - cift * CIFT_OKEY.xp) / OKEY_XP));
    const eli = Math.min(cift, Math.max(0, o.ciftEliOkey ?? 0));
    const card = o.okeyMail > 0 || ox > 0 ? { tek, cift, kp: o.okeyMail, xp: ox, rozet: cift > 0, posta: true, ...(eli ? { ciftEli: eli } : {}), ...(o.okeySinir ? { sinir: true as const } : {}) } : null;
    return { ...r, okeyKp: 0, mailKp: o.okeyMail, okeyXp: ox, xp: r.xp + ox, card };
  }
  if (!o.botOkey) return { ...r, okeyKp: 0, mailKp: 0, okeyXp: 0, card: null };
  const eli = history.filter((h) => h.winner === 0 && h.finishType === 'ciftOkey' && h.ciftEli && !h.custom).length;
  const k = okeyReward(r.okeys, r.cifts, eli);
  const card = r.okeys ? { tek: r.okeys - r.cifts, cift: r.cifts, kp: k.kp, xp: k.xp, rozet: false, posta: false, ...(eli ? { ciftEli: eli } : {}) } : null;
  return { ...r, okeyKp: k.kp, mailKp: 0, okeyXp: k.xp, xp: r.xp + k.xp, card };
}

/**
 * İnternetsiz bot oyununun ödülü: KP hesaba değil posta kutusuna gider. `later`: günlük sınıra sığan tutar (offlineKp.ts
 * `botKp`); önce derece KP'sini, kalanı okey ödülünü karşılar. XP aynı kalır, hemen verilir.
 */
export function mailedReward(r: EndReward, later: number): EndReward {
  const kp = Math.min(r.kp, later);
  const okeyKp = Math.min(r.okeyKp, later - kp);
  return { ...r, kp, okeyKp, card: r.card && { ...r.card, kp: okeyKp, posta: true } };
}

/** Oyun sonu şeridindeki okey satırı; ödül yoksa boş. `dar`: satırda seviye ödülü de var, en uzun hâli de kesilmeden sığsın. */
export function okeyRewardLine(r: Pick<EndReward, 'okeys' | 'okeyKp' | 'mailKp'>, kp: string, dar = false): string {
  const f = (n: number) => n.toLocaleString('tr-TR');
  if (r.mailKp) return `Okeyle bitiş: ${f(r.mailKp)} ${kp} ${dar ? 'postada' : 'posta kutunda'}`;
  if (!r.okeyKp) return '';
  return r.okeyKp === r.okeys * OKEY_KP ? `Okeyle bitiş ${r.okeys} × ${OKEY_KP} ${kp}` : `Okeyle bitiş: ${f(r.okeyKp)} ${kp}`;
}

const KEY = 'kut-profile';

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Haftanın anahtarı: o haftanın pazartesi günü (görevler pazartesi yenilenir). */
export function thisWeek(): string {
  const d = new Date();
  const back = (d.getDay() + 6) % 7; // pazartesi = 0
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
  return `${m.getFullYear()}-${m.getMonth() + 1}-${m.getDate()}`;
}

export function yesterday(): string {
  const d = new Date(Date.now() - 86_400_000);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function defaults(): Profile {
  let name = 'Oyuncu';
  try {
    name = localStorage.getItem('kut-name') || `Oyuncu ${10000 + Math.floor(Math.random() * 90000)}`;
  } catch {
    /* depolama yok */
  }
  return {
    name,
    avatar: FACES[Math.floor(Math.random() * FACES.length)],
    color: AVATAR_COLORS[0],
    kp: 0,
    xp: 0,
    stats: {
      gamesPlayed: 0,
      gamesWon: 0,
      roundsPlayed: 0,
      roundsWon: 0,
      okeyFinishes: 0,
      jokersTaken: 0,
      islekPenalties: 0,
      onlineGames: 0,
      onlineWins: 0,
      bestScore: null,
      ciftOkeyFinishes: 0,
      eldenBitmeWins: 0,
      ciftEliWins: 0,
      teamWins: 0,
      tasksDone: 0,
      themesBought: 0,
      winStreak: 0,
      cleanGames: 0,
      perContract: {},
    },
    badges: [],
    ownedThemes: ['tile-klasik', 'felt-yesil', 'back-cini', 'frame-yok', 'rack-ceviz'],
    tileTheme: 'tile-klasik',
    feltTheme: 'felt-yesil',
    backTheme: 'back-cini',
    frame: 'frame-yok',
    rackTheme: 'rack-ceviz',
    tasks: { day: '', daily: [], week: '', weekly: [] },
    daily: { last: '', streak: 0 },
    videos: { day: '', count: 0 },
    leaves: { count: 0, last: 0, lockUntil: 0 },
    nameSet: false,
    nameChanges: 0,
  };
}

/** Sıradaki isim değişikliği kaç video ister (ilk belirleme 0; sonra 1, 2, 3, 3…). */
export function nameChangeCost(): number {
  const p = profile();
  if (p.tester) return 0; // test oyuncusu isim değiştirmeyi sınırsız ve ücretsiz yapar
  return p.nameSet ? Math.min(3, p.nameChanges + 1) : 0;
}

let cache: Profile | null = null;
type Listener = (p: Profile) => void;
const listeners = new Set<Listener>();

/** Kayıtlı (eski sürümden de olabilir) profili, eksik alanları varsayılanlarla tamamlayarak açar. */
function hydrate(p: Partial<Profile>): Profile {
  const base = defaults();
  return {
    ...base,
    ...p,
    stats: { ...base.stats, ...p.stats, perContract: { ...p.stats?.perContract } },
    daily: { ...base.daily, ...p.daily },
    videos: { ...base.videos, ...p.videos },
    leaves: { ...base.leaves, ...p.leaves },
    tasks: { ...base.tasks, ...p.tasks },
    // eski kayıtlarda yeni ücretsiz kozmetikler yok
    ownedThemes: [...new Set([...base.ownedThemes, ...(p.ownedThemes ?? [])])],
  };
}

export function profile(): Profile {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      cache = hydrate(JSON.parse(raw) as Partial<Profile>);
      migrateBadges(cache);
      syncUsta(cache);
    }
  } catch {
    /* bozuk kayıt: varsayılan */
  }
  if (!cache) {
    cache = defaults();
    cache.badgeVersion = 2;
    cache.badgeSet = 3;
  }
  return cache;
}

/**
 * Buluttaki profili cihaza al (başka cihazda daha yeni sürüm yazılmışsa). Aynı nesne
 * güncellenir ki ekrandaki başvurular eskimesin. Dinleyiciler çağrılmaz (geri gönderilmesin).
 */
export function adoptProfile(data: unknown) {
  if (!data || typeof data !== 'object') return;
  const next = hydrate(data as Partial<Profile>);
  const p = profile();
  for (const k of Object.keys(p)) delete (p as unknown as Record<string, unknown>)[k];
  Object.assign(p, next);
  migrateBadges(p);
  syncUsta(p);
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    localStorage.setItem('kut-name', p.name);
  } catch {
    /* depolama yok */
  }
}

/** Hesap silindi: cihazdaki profil ve ilerleme sıfırlanır (yeni oyuncu gibi). */
export function resetProfile() {
  cache = null;
  try {
    for (const k of [KEY, 'kut-name', 'kut-save', 'kut-islek', 'kut-tutorial-done', 'kut-seen-howto', 'kut-usta', 'kut-ek-bolme', 'kut-koru-soruldu', 'kut-gunluk-kapandi', 'kut-misafir-uyari', 'kut-gizlilik']) localStorage.removeItem(k);
  } catch {
    /* depolama yok */
  }
}

export function saveProfile() {
  const p = profile();
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    localStorage.setItem('kut-name', p.name); // lobi ve eski kod yolu için
  } catch {
    /* depolama yok */
  }
  for (const l of listeners) l(p);
}

export function onProfile(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ------------------------------------------------------------------ seviye

/** Seviye n için gereken toplam XP: 100·(n-1)·n/2 → 0, 100, 300, 600, 1000… */
export function xpForLevel(n: number): number {
  return (100 * (n - 1) * n) / 2;
}

export function levelOf(xp: number): number {
  let n = 1;
  while (xpForLevel(n + 1) <= xp) n++;
  return n;
}

export interface Gain {
  kp: number;
  xp: number;
  levelUp?: number;
  badges: Badge[];
}

/** KP/XP ekle; seviye atlarsa seviye ödülünü de verir. */
export function grant(kp: number, xp = 0): Gain {
  const p = profile();
  const before = levelOf(p.xp);
  p.kp += kp;
  p.xp += xp;
  const after = levelOf(p.xp);
  const g: Gain = { kp, xp, badges: [] };
  if (after > before) {
    let bonus = 0;
    for (let l = before + 1; l <= after; l++) bonus += 100 * l;
    p.kp += bonus;
    g.kp += bonus;
    g.levelUp = after;
  }
  saveProfile();
  return g;
}

export function spend(kp: number): boolean {
  const p = profile();
  if (p.kp < kp) return false;
  p.kp -= kp;
  saveProfile();
  return true;
}

/** Rozeti ver (daha önce yoksa). Ödülü beklemeye yazılır: Rozetler sekmesindeki "Ödülü al" ile alınır (claimBadges). */
export function award(id: string): Badge | null {
  const p = profile();
  if (p.badges.includes(id)) return null;
  const b = BADGES.find((x) => x.id === id);
  if (!b) return null;
  p.badges.push(id);
  // eski istemci aynı başarıyı eski kimlikle yeniden vermesin
  const old = LEGACY_OF[id];
  if (old && !p.badges.includes(old)) p.badges.push(old);
  if (b.reward > 0) {
    if (b.set === 3) p.badgesDue3 = [...list(p.badgesDue3).filter((x) => x !== id), id];
    else p.badgesDue = [...list(p.badgesDue).filter((x) => x !== id), id];
  }
  syncUsta(p);
  saveProfile();
  return b;
}

/** Ödülü alınmayı bekleyen rozetler (bozuk ya da tekrarlı kayıt sayılmaz). */
export function badgesDue(p: Profile = profile()): string[] {
  const all = [...list(p.badgesDue), ...list(p.badgesDue3)];
  return BADGES.filter((b) => b.reward > 0 && all.includes(b.id) && p.badges.includes(b.id)).map((b) => b.id);
}

/** "Ödülü al": bekleyenlerden istenenlerin KP'si eklenir ve bekleyenden düşer (aynı kayıtta). Bekleyen yoksa null. */
export function claimBadges(ids: readonly string[]): Gain | null {
  const p = profile();
  const due = badgesDue(p);
  const take = due.filter((id) => ids.includes(id));
  if (!take.length) return null;
  p.badgesDue = list(p.badgesDue).filter((id) => due.includes(id) && !take.includes(id));
  // yeni listede bu istemcinin tanımadığı (daha yeni sürümün) kimlikler kalır
  const known = new Set(BADGES.map((b) => b.id));
  p.badgesDue3 = list(p.badgesDue3).filter((id) => (known.has(id) ? due.includes(id) && !take.includes(id) : true));
  return grant(BADGES.reduce((n, b) => n + (take.includes(b.id) ? b.reward : 0), 0));
}

// ------------------------------------------------------------------ günlük ödül / video

export function dailyAvailable(): { amount: number; day: number } | null {
  const p = profile();
  if (p.daily.last === today()) return null;
  const streak = p.daily.last === yesterday() ? p.daily.streak + 1 : 1;
  const day = ((streak - 1) % DAILY_REWARDS.length) + 1;
  return { amount: DAILY_REWARDS[day - 1], day };
}

export function claimDaily(multiplier = 1): Gain | null {
  const d = dailyAvailable();
  if (!d) return null;
  const p = profile();
  p.daily = { last: today(), streak: p.daily.last === yesterday() ? p.daily.streak + 1 : 1 };
  return grant(d.amount * multiplier);
}

/** Video sayacının günü: İstanbul takvimi. Kutuyu sayan sunucuyla aynı anda yenilensin diye cihaz saatine bakmaz. */
export function videoDay(now = Date.now()): string {
  const d = new Date(now + 3 * 3_600_000);
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
}

export function videosLeft(): number {
  const p = profile();
  return p.videos.day === videoDay() ? Math.max(0, VIDEO_DAILY_LIMIT - p.videos.count) : VIDEO_DAILY_LIMIT;
}

/** Bugün izlenen ödüllü video sayısı. */
export function videosWatched(): number {
  return VIDEO_DAILY_LIMIT - videosLeft();
}

/** Sıradaki videonun ödülü (0 = bugünkü ödüller bitti). */
export function nextVideoReward(): number {
  return videosLeft() > 0 ? VIDEO_REWARDS[videosWatched()] : 0;
}

export function countVideo() {
  const p = profile();
  const gun = videoDay();
  if (p.videos.day !== gun) p.videos = { day: gun, count: 0 };
  p.videos.count++;
  saveProfile();
}

// ------------------------------------------------------------------ maçtan çıkış cezası

/** Art arda çıkışlarda: 1., 2., 3.+ çıkış. KP kesintisi ve online kilidi (dakika). */
export const LEAVE_KP = [100, 250, 500];
export const LEAVE_LOCK_MIN = [1, 5, 10];
/** Bu kadar süre maç terk etmeyen oyuncunun ceza basamağı sıfırlanır. */
const LEAVE_RESET_MS = 24 * 3_600_000;

function leaveStep(): number {
  const l = profile().leaves;
  const count = Date.now() - l.last > LEAVE_RESET_MS ? 0 : l.count;
  return Math.min(count, LEAVE_KP.length - 1);
}

/** Şimdi çıkarsa alacağı ceza (onay sorusunda gösterilir). */
export function leavePenalty(): { kp: number; min: number } {
  if (penaltyExempt()) return { kp: 0, min: 0 };
  const i = leaveStep();
  return { kp: Math.min(LEAVE_KP[i], profile().kp), min: LEAVE_LOCK_MIN[i] };
}

/** Online maçı terk etti: KP kesilir (sıfırın altına inmez), online oyun bir süre kilitlenir. */
export function recordLeave(): { kp: number; min: number } {
  const pen = leavePenalty();
  if (penaltyExempt()) return pen; // test oyuncusu (muafiyet açıkken) cezalanmaz
  const p = profile();
  const i = leaveStep();
  p.kp -= pen.kp;
  p.leaves = { count: i + 1, last: Date.now(), lockUntil: Date.now() + pen.min * 60_000 };
  saveProfile();
  return pen;
}

/** İlk elden cezasız çıkış hakkı bu süre temiz kalınca yenilenir (C6). */
export const FIRST_HAND_WINDOW_MS = 60 * 60_000;

/** Maç odasında ilk el bitmeden çıkış cezasız mı? (son 60 dk içinde böyle bir çıkış yoksa evet) */
export function firstHandLeaveFree(): boolean {
  const at = profile().leaves.firstHandAt ?? 0;
  return Date.now() - at > FIRST_HAND_WINDOW_MS;
}

/** İlk elden çıkış: ilk seferde ceza yok (maç bozulur); 60 dk içinde ikincisinde normal ceza. */
export function recordFirstHandLeave(): { kp: number; min: number } | null {
  if (penaltyExempt()) return null; // test oyuncusu (muafiyet açıkken) cezalanmaz
  const free = firstHandLeaveFree();
  const pen = free ? null : recordLeave();
  profile().leaves.firstHandAt = Date.now();
  saveProfile();
  return pen;
}

/** Online kilidinin kalan süresi (ms); 0 = serbest. */
export function onlineLockLeft(): number {
  const l = profile().leaves;
  // test oyuncusu kilitlenmez; kendine test aracıyla verdiği ceza muafiyetten bağımsız işler (§50)
  if (penaltyExempt() && !l.selfTest) return 0;
  return Math.max(0, l.lockUntil - Date.now());
}

/** Test oyuncusu ceza muafiyeti (§50): varsayılan açık; test araçlarından kapatılabilir. */
export function penaltyExempt(): boolean {
  const p = profile();
  return !!p.tester && !p.testerPenalties;
}

/**
 * Test aracı (§50): kendine çıkış cezası. step 0/1/2: gerçek basamaklar (KP kesilir, kilit 1/5/10 dk);
 * sec verilirse yalnız o kadar saniyelik kilit (KP kesilmez). Muafiyetten bağımsız işler.
 */
export function testSelfPenalty(step: number | null, sec = 0): { kp: number; min: number; sec: number } {
  const p = profile();
  const now = Date.now();
  if (step === null) {
    p.leaves = { ...p.leaves, lockUntil: now + sec * 1000, selfTest: true };
    saveProfile();
    return { kp: 0, min: 0, sec };
  }
  const i = Math.max(0, Math.min(step, LEAVE_KP.length - 1));
  const kp = Math.min(LEAVE_KP[i], p.kp);
  p.kp -= kp;
  p.leaves = { ...p.leaves, count: i + 1, last: now, lockUntil: now + LEAVE_LOCK_MIN[i] * 60_000, selfTest: true };
  saveProfile();
  return { kp, min: LEAVE_LOCK_MIN[i], sec: 0 };
}

// ------------------------------------------------------------------ temalar

/** Ekrandaki Küt Pass ayının teması: açık ay ya da duyurusu çıkan gelecek ay (pass.ts bağlar). */
let ekrandakiPass: () => string | null = () => null;
export function bindEkrandakiPass(f: () => string | null) {
  ekrandakiPass = f;
}

/** Pass eşyası mağazada görünür mü: ilk tema hep, sonrakiler yalnız kendi ayında ve sahibine (ay gelmeden içerik ele verilmez). */
const passGorunur = (t: ThemeItem, p: Profile) => !t.pass || t.pass === 'kis' || t.pass === ekrandakiPass() || p.ownedThemes.includes(t.id);

/** Mağazadaki setler: ayı gelmemiş Pass seti, parçası olmayana görünmez. */
export const magazaSetleri = (p: Profile = profile()): ThemeSet[] => SETS.filter((st) => st.type !== 'pass' || st.items.some((id) => passGorunur(THEMES.find((t) => t.id === id)!, p)));

/**
 * Mağazada bu türün eşyaları, gösterim sırasıyla: satıştaki süreliler başta, sonra katalog sırası. Satışta olmayan
 * süreli eşya, ücretli Pass eşyası ve ayı gelmemiş Pass eşyası yalnız sahibine görünür.
 */
export function magazaTemalari(kind: ThemeKind, p: Profile = profile()): ThemeItem[] {
  const satista = (t: ThemeItem) => !!t.sureli && sureliSon(t.id) !== null;
  const hepsi = THEMES.filter((t) => t.kind === kind && ((!t.ucretli && !t.sureli && passGorunur(t, p)) || satista(t) || p.ownedThemes.includes(t.id)));
  return [...hepsi.filter(satista), ...hepsi.filter((t) => !satista(t))];
}

/** Yedi parçası tamam eşya KP ile alınmaz, birleştirilir (K15; parca.ts bağlar, özellik kapalıyken hep false). */
let parcaHazir: (id: string) => boolean = () => false;
export function bindParcaHazir(f: (id: string) => boolean) {
  parcaHazir = f;
}

export function buyTheme(id: string): 'ok' | 'owned' | 'poor' | 'locked' {
  const p = profile();
  const t = THEMES.find((x) => x.id === id);
  if (!t) return 'poor';
  if (p.ownedThemes.includes(id)) return 'owned';
  if (t.requires && !p.badges.includes(t.requires)) return 'locked';
  if (t.pass) return 'locked'; // §72 B: yalnız pass'te kazanılır
  if (t.sureli && sureliSon(id) === null) return 'locked'; // satış günü değil
  if (parcaHazir(id)) return 'locked';
  if (!spend(t.price)) return 'poor';
  p.ownedThemes.push(id);
  p.stats.themesBought++;
  equipTheme(id);
  return 'ok';
}

export function equipTheme(id: string) {
  const p = profile();
  const t = THEMES.find((x) => x.id === id);
  if (!t || !p.ownedThemes.includes(id)) return;
  p[themeSlot(t.kind)] = id;
  saveProfile();
}

// ------------------------------------------------------------------ §72 A usta parçaları ve setler

/** Parça sende mi: alınmış, başlangıçta verilen ya da (rozet ödülünde) rozeti kazanılmış. */
export function ownsTheme(id: string, p: Profile = profile()): boolean {
  if (p.ownedThemes.includes(id)) return true;
  const t = THEMES.find((x) => x.id === id);
  return !!t && !!t.requires && p.badges.includes(t.requires);
}

/**
 * Kazanılmış kademelerin usta parçalarını sahipliğe ekler, beşi açılan usta setinin rozetini verir.
 * Rozet kazanılınca (award) ve profil açılınca çağrılır: güncellemeden önce kazanılmış kademeler de
 * ilk açılışta parçalarını alır. KP ve var olan sahiplikler değişmez. Yeni eklenen var mı döner.
 */
export function syncUsta(p: Profile): boolean {
  let changed = false;
  for (const t of THEMES) {
    if (!t.usta || !t.requires || !p.badges.includes(t.requires) || p.ownedThemes.includes(t.id)) continue;
    p.ownedThemes.push(t.id);
    changed = true;
  }
  for (const st of SETS) {
    if (st.type !== 'usta' || !st.badge || p.badges.includes(st.badge)) continue;
    if (st.items.every((id) => p.ownedThemes.includes(id))) {
      p.badges.push(st.badge);
      changed = true;
    }
  }
  return changed;
}

/** Kutlaması bekleyen usta parçaları ve tamamlanan usta setleri (menüde bir kez, toplu gösterilir). */
export function ustaPending(p: Profile = profile()): { items: ThemeItem[]; sets: ThemeSet[] } {
  const shown = new Set(p.ustaShown ?? []);
  return {
    items: THEMES.filter((t) => t.usta && p.ownedThemes.includes(t.id) && !shown.has(t.id)),
    sets: SETS.filter((st) => st.type === 'usta' && st.badge && p.badges.includes(st.badge) && !shown.has(st.id)),
  };
}

/** Kutlama gösterildi: bir daha gösterilmez. */
export function markUstaShown(ids: string[]) {
  const p = profile();
  p.ustaShown = [...new Set([...(p.ustaShown ?? []), ...ids])];
  saveProfile();
}

/** Parçanın ait olduğu set (yoksa undefined). */
export function setOf(id: string): ThemeSet | undefined {
  return SETS.find((st) => st.items.includes(id));
}

/** KP seti: kalan parçaların tek tek toplamı ve indirimli set fiyatı (50'ye yuvarlı). */
export function setPrice(st: ThemeSet, p: Profile = profile()): { full: number; set: number; left: ThemeItem[] } {
  const left = st.items.map((id) => THEMES.find((t) => t.id === id)!).filter((t) => !ownsTheme(t.id, p) && !parcaHazir(t.id));
  const full = left.reduce((a, t) => a + t.price, 0);
  return { full, set: Math.round((full * (1 - SET_DISCOUNT)) / 50) * 50, left };
}

/**
 * KP setini al: kalan parçalar tek seferde, indirimli fiyatla. Usta seti satılmaz. KP yetmezse hiçbir şey
 * değişmez. İkinci dokunuş (ya da çift dokunuş) kalan parça kalmadığı için 'owned' döner, iki kez ödenmez.
 */
export function buySet(id: string): 'ok' | 'owned' | 'poor' | 'locked' {
  const p = profile();
  const st = SETS.find((x) => x.id === id);
  if (!st || st.type !== 'kp') return 'locked';
  const pr = setPrice(st, p);
  if (!pr.left.length) return 'owned';
  if (p.kp < pr.set) return 'poor';
  p.kp -= pr.set;
  for (const t of pr.left) p.ownedThemes.push(t.id);
  p.stats.themesBought += pr.left.length;
  saveProfile();
  return 'ok';
}

/** "Seti tak": sahip olunan parçaların hepsi takılır; eksik türde bugünkü parça kalır. Takılan sayı döner. */
export function wearSet(id: string): number {
  const p = profile();
  const st = SETS.find((x) => x.id === id);
  if (!st) return 0;
  let n = 0;
  for (const tid of st.items) {
    const t = THEMES.find((x) => x.id === tid);
    if (!t || !ownsTheme(tid, p)) continue;
    p[themeSlot(t.kind)] = tid;
    n++;
  }
  saveProfile();
  return n;
}

/**
 * Beş parçası takılı ve rozeti kazanılmış usta seti ya da §72 B beşi de kazanılmış pass seti (set ışıltısı;
 * şimdilik yalnız kendi cihazında).
 */
export function wornUstaSet(p: Profile = profile()): ThemeSet | undefined {
  return SETS.find(
    (st) => ((st.type === 'usta' && !!st.badge && p.badges.includes(st.badge)) || (st.type === 'pass' && st.items.every((id) => p.ownedThemes.includes(id)))) && st.items.every((id) => {
      const t = THEMES.find((x) => x.id === id);
      return !!t && p[themeSlot(t.kind)] === id;
    }),
  );
}

// ------------------------------------------------------------------ rozet ilerlemesi

/** Tek (kademesiz) rozetlerin ilerlemesi: şu an / hedef (ölçülemeyenler null). */
export function badgeProgress(id: string): { cur: number; goal: number } | null {
  const p = profile();
  const s = p.stats;
  const map: Record<string, [number, number]> = {
    online: [s.onlineGames, 1],
    shopSet: [Math.max(0, ...SETS.filter((st) => st.type === 'kp').map((st) => st.items.filter((id) => p.ownedThemes.includes(id)).length)), 5],
    // §72 A set rozetleri: açılan usta parçası sayısı
    ...Object.fromEntries(SETS.filter((st) => st.badge).map((st) => [st.badge!, [st.items.filter((id) => p.ownedThemes.includes(id)).length, st.items.length]])),
  };
  const v = map[id];
  return v ? { cur: Math.min(v[0], v[1]), goal: v[1] } : null;
}

/** Rozet ekranındaki bir kart: tek rozet ya da kademeli rozetin tamamı (bronz/gümüş/altın tek kartta). */
export type BadgeCard = { kind: 'single'; badge: Badge } | { kind: 'tier'; def: TieredBadge };

/**
 * Kart sırası: var olan kartlar yerinde kalır (eski tek rozetin yerinde artık kendi kademeli kartı; Kıdemli
 * Yükselen'e katıldı), yeni rozetler sona eklenir.
 */
const CARD_ORDER = ['tutorial', 'online', 'video', 'teamT', 'shortWin', 'cleanT', 'rulesT', 'loginT', 'levelT', 'collectorT'];

export function badgeCards(): BadgeCard[] {
  const single = (badge: Badge): BadgeCard => ({ kind: 'single', badge });
  const tier = (def: TieredBadge): BadgeCard => ({ kind: 'tier', def });
  const byId = (id: string): BadgeCard | null => {
    const t = TIERED_BADGES.find((d) => d.id === id);
    if (t) return tier(t);
    const b = BADGES.find((x) => x.id === id && !x.tier);
    return b ? single(b) : null;
  };
  const head = CARD_ORDER.map(byId).filter((x): x is BadgeCard => !!x);
  const used = new Set([...CARD_ORDER, ...SERVER_TIERS]);
  return [
    ...head,
    ...BADGES.filter((b) => !b.tier && !b.set && !used.has(b.id)).map(single),
    ...TIERED_BADGES.filter((d) => !d.set && !used.has(d.id)).map(tier),
    // yeni rozetler (sona)
    ...TIERED_BADGES.filter((d) => d.set && !used.has(d.id)).map(tier),
    ...BADGES.filter((b) => !b.tier && b.set && !used.has(b.id)).map(single),
    ...SERVER_TIERS.map(byId).filter((x): x is BadgeCard => !!x),
  ];
}

/** Kazanılmış rozet sayısı (eski tek rozetlerin eş kimlikleri iki kez sayılmaz). */
export function badgeCount(p: Profile = profile()): number {
  const ids = new Set(BADGES.map((b) => b.id));
  return new Set(p.badges.filter((id) => ids.has(id))).size;
}

/** Kademeli rozette kazanılan en yüksek kademe (0 = hiçbiri) ve istatistik değeri. */
export function tierState(def: TieredBadge): { tier: number; value: number } {
  const p = profile();
  let tier = 0;
  for (let i = 1; i <= def.counts.length; i++) if (p.badges.includes(tierId(def, i))) tier = i;
  return { tier, value: tierValue(def, p) };
}

// ------------------------------------------------------------------ çay parası

/** KP bu sınırın altına düşen oyuncuya günde bir kez destek verilir (Çaylak masasına dönebilsin). */
export const TEA_MONEY = 200;
export const TEA_THRESHOLD = 100;

/** Çay parası: KP 100'ün altındaysa günde bir kez +200 KP. Verilen miktarı döner (0 = yok). */
export function claimTeaMoney(): number {
  const p = profile();
  if (p.kp >= TEA_THRESHOLD || p.teaDay === today()) return 0;
  p.teaDay = today();
  p.kp += TEA_MONEY;
  saveProfile();
  return TEA_MONEY;
}

/** Oyun içi profil kartı: masadaki diğer oyunculara görünen özet. */
export function playerCard(): PlayerCard {
  const p = profile();
  // K11: ıstaka ve çerçeve; oyuncu penceresi için taş, taş arkası ve örtü de masadaki herkese gider (sunucu katalog dışını düşürür)
  return {
    level: levelOf(p.xp),
    badges: badgeCount(p),
    games: p.stats.gamesPlayed,
    wins: p.stats.gamesWon,
    rack: (cleanRackId(p.rackTheme) ?? DEFAULT_RACK) as RackId,
    frame: cleanFrameId(p.frame),
    tile: cleanTileId(p.tileTheme),
    back: cleanBackId(p.backTheme),
    felt: cleanFeltId(p.feltTheme),
  };
}

export const TESTER_KP = 100_000;

/** Test oyuncusuna bir kez 100.000 KP (masaları ve mağazayı rahat denesin). Verilen miktar. */
export function grantTesterKp(): number {
  const p = profile();
  if (!p.tester || p.testerKp) return 0;
  p.testerKp = true;
  p.kp += TESTER_KP;
  saveProfile();
  return TESTER_KP;
}
