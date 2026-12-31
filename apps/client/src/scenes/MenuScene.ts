import Phaser from 'phaser';
import { CONTRACTS, CUSTOM_BASE, type CustomContract, contractOf, FULL_ORDER, SHORT_ORDER, GameLength, GameMode, GameState, RuleOrder, SPECIAL_ORDER, normalizeCode, roundsFor } from '@kut/core';
import { checkGrants, claimReferral, onGrants, takeGrants, checkOwnerOnce, deleteAccountWith, isOwnerAccount, nameLostFlag, onNameState, onOwnerState, onSessionDropped, onTesterState, ownerNewTesters, redeemCode, requestPersistentStorage, sessionDropped, authStatus, canPlayOnline, guestMatches, loginName, movePending, movedAway, onAuthState, nickRight, testerConfirmed, onOnlineProgress } from '../account';
import { ownerSeal } from '../ui/ownerMark';
import { seriIsareti } from '../ui/seriIsareti';
import { galibiyetSerisi, onGalibiyetSerisi } from '../account';
import type { OnlineController } from '../controller';
import { connection } from '../net/connection';
import { QueueEvent, matchQueue } from '../net/matchmaking';
import { NAME_MAX_TESTER, ekMasaMi, tableFee } from '@kut/core';
import type { MasaId, MatchPref, MatchSeat } from '@kut/core';
import { donulecekMasa, masaKilidi, masalar, masalariOgren } from '../masalar';
import { TEKRAR_KEY, type Tekrar } from '../tekrarAra';
import { tableName } from '../net/economy';
import { kilitPenceresi, yeniMasa, yeniMasaPenceresi } from '../ui/masaKilidi';
import { dkSn } from '../sureYazi';
import { onlineMacCiz, type OnlineMacPenceresi, type Secim } from '../ui/onlineMac';
import { TUR_ADI } from '../view/surenKart';
import { turElleri } from '../view/macAra';

/** Online maç türleri (ad · ikon · tahmini süre, §53). */
const PREF_INFO: Record<MatchPref, { name: string; ic: IconName; time: string }> = {
  short: { name: TUR_ADI.short, ic: 'bolt', time: '~15 dk' },
  full: { name: TUR_ADI.full, ic: 'star', time: '~50 dk' },
  elden: { name: TUR_ADI.elden, ic: 'tilesCheck', time: '~12 dk' },
  cift: { name: TUR_ADI.cift, ic: 'tilesPair', time: '~12 dk' },
};
import { createTextures } from '../textures';
import { kuralListesi } from '../ui/kurallar';
import { Button } from '../ui/Button';
import { fitName, fitText, header, onTap, panel, popIn, popOut, pressable, star8, txt } from '../ui/text';
import { sheetIn, sheetOut } from '../ui/backdrop';
import { TimedStrip } from '../ui/timedStrip';
import { infoBadge, showHandsInfo } from '../ui/handsInfo';
import { IconName, icon } from '../ui/icons';
import { GAME_H, GAME_W, RENDER_SCALE, UI } from '../layout';
import { haptic, sfx } from '../sfx';
import { EXPERIENCE_LABELS, Experience, KP, ThemeItem, magazaTemalari, VIDEO_DAILY_LIMIT, equipTheme, claimTeaMoney, grantTesterKp, playerCard, grant, today, levelOf, nextVideoReward, onlineLockLeft, profile, saveProfile, videosLeft, videosWatched, xpForLevel } from '../profile';
import { banner, fmt, gunlukAcilacak, gunlukKendiliginden, holdBanners, showBadge, showGain } from '../ui/rewards';
import { hasUstaCelebration, showUstaCelebration } from '../ui/usta';
import { showReferralStrip, type DavetBilgi } from '../ui/referral';
import { playRewardedVideo } from '../ui/videoAd';
import { formBack } from '../ui/formWindow';
import { adresIsi, getirSatiri, hesabiniGetir } from '../ui/adresTasima';
import { promptOpen, promptText } from '../ui/htmlPrompt';
import { type SettingsWindow, openSettings } from '../ui/settings';
import { openDestekForm } from '../ui/destekForm';
import { openGelenKutusu } from '../ui/gelenKutusu';
import { moveArrived } from '../ui/tasima';
import { accountAsked, deleteWithPassword, firstGate, firstGateDue, firstNick, guestGate, guestProgress, guestWarnDue, loginBusy, requireAccount } from '../ui/login';
import { silAdimi, silIstendi, silsizAdres } from '../silBaglanti';
import { linkedProviders } from '../ui/saglayici';
import { askProtect, openProtect, protectDue } from '../ui/koru';
import { showTesterTools, unlockTesterTools } from '../ui/tester';
import { davetleGeldi, karsilamaBekliyor, karsilamaBitti, ogreticiBitti, yeniOyuncu } from '../ustaIpucu';
import { ustaGeri, ustaIpucu, ustaKarsilama } from '../ui/anlatici';
import { ustaBust } from '../ui/ustaCiz';
import { DUR, EASE, HAPTIC, applyMotion, decorative, dur, fadeDur, yumusakAc } from '../ui/tokens';
import { siradaki } from '../ogretici';
import { type TutorialStage, ogreticiMasasi } from '../tutorial';
import { ogreticiHarita } from '../ui/ogreticiWin';
import { menuUyarisiVar, showNotice, stackNotices } from '../ui/notice';
import { HANDS_MAX, customHandsOn, customKey } from '../customHands';
import { openCustomList } from '../ui/customList';
import { estimateMinutes } from '../ui/roomRules';
import { clearSave, loadSave } from '../savegame';
import { PROFILE_TAB } from './ProfileScene';
import { checkBadges } from '../progress';
import { type Balon, balon, sawBalon } from '../balon';
import { onPosta, postaBalon } from '../posta';
import { isOffline, onOfflineChange } from '../net/online';
import { NET_GRI, NET_SOLUK, netYok, wifiYok } from '../ui/internetsiz';
import { balonCiz, zarfCiz } from '../ui/balonCiz';
import { GIZLILIK_YAYINDA, siradakiGizlilik } from '../gizlilik';
import { gizlilikPenceresi } from '../ui/gizlilikWin';
import { parcaGeri } from '../ui/parcaGeri';
import { kutuKarti } from '../ui/kutuKart';
import { donusenBildir, parcaPenceresi } from '../ui/parcaWin';
import { onParca } from '../parca';
import { gorevNotlariAl } from '../gorevNotu';
import { kutuNotuAl } from '../kutuNotu';
import { videoYazi, videoYol, videoYoluCiz } from '../ui/videoYolu';
import { openPosta } from '../ui/postaWin';
import { cilaIcGolge, cilaYuva } from '../ui/cila';
import { SERIT, SERIT_ORTA, seritYerlesim } from '../view/altSerit';
import { avatar, kpCounter, menuBackdrop } from '../ui/hud';
import { holdKp, releaseKp } from '../ui/kpFly';
import { openFriends } from '../ui/friends';
import { mesajlarDugmesi } from '../ui/mesajDugme';
import { DavetIzle } from '../ui/davetIzle';
import { SurenIzle, yeniMactanOnce } from '../ui/surenKart';
import { showNameLost } from '../ui/nameLost';
import { faceTexture } from '../ui/yuzCiz';
import { isOldFace } from '../ui/yuzler';
import { needsFacePick, showFacePick } from '../ui/yuzSec';
import { showSessionDropped } from '../ui/sessionDropped';
import { showSilinemedi } from '../ui/silinemedi';
import { silSonucu } from '../silSonuc';
import { friendsBadge, onFriends, refreshFriends, setWhere } from '../net/friends';
import type { PreviewSpec } from '../preview';
import { onPass } from '../pass';
import { kpAlGorunur } from '../paketler';
import { passGeri, passMenuCard, showPass } from '../ui/pass';
import { canInstall, onInstallChange, promptInstall } from '../pwa/install';
import { VERSION_LABEL, applyUpdate, checkUpdate, consumeJustUpdated, consumeResumeAfterUpdate, onUpdate, updatePending } from '../update';

/** §70 vitrin: masanın mağaza penceresinde nerede, nasıl çizileceği (dünya birimi, 1280×720). */
export interface Vitrin {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Değişen yerin altın çizgisi (masa koordinatı: x, y, w, h). */
  hl?: [number, number, number, number];
  /** Oyuncu kartı açık (çerçeve). */
  card?: boolean;
  /**
   * Yakın görünüm bu dikdörtgende, gerçek boyutta (oyundaki taş boyu): 'rack' = ıstaka üstünde birkaç taş
   * (taşlar, ıstaka), 'back' = deste ve bekleyen kapalı taşlar (taş arkası).
   */
  near?: { x: number; y: number; w: number; h: number; kind: 'rack' | 'back' };
}

export interface TableData {
  mode: GameMode;
  /** Online oyunda sunucuya bağlı kontrolcü. */
  online?: OnlineController;
  /** Öğretici: true/'basic' kısa · 'okey' okeyle bitiş eli · 'long' bölümler · 'ek' ek konular. */
  tutorial?: boolean | TutorialStage;
  /** Öğreticide oynanacak bölüm ya da ek konu (0 tabanlı). */
  tutorialSection?: number;
  /** Bitiş ekranı önizlemesi (?onizleme). */
  preview?: PreviewSpec;
  /** §70 mağaza önizlemesi: örnek masa, açık mağazanın penceresinde çizilir (dokunuş, bot, ses, kayıt yok). */
  vitrin?: Vitrin;
  ruleOrder?: RuleOrder;
  /** Kısa (5 el) / tam (15 el). */
  length?: GameLength;
  /** Özel elli yerel oyun (§82). */
  customOrder?: number[];
  customContracts?: CustomContract[];
  /** Kayıttan devam edilecek yerel oyun. */
  resume?: GameState;
  /** Maç bulmayla kurulan online maç (ilk elden çıkış kuralı için). */
  match?: boolean;
  seed?: number;
  startRound?: number;
  /** Online: el başı bu anda görüldü (Date.now); sunucu ilk sıranın süresini el başı beklemesinden sonra başlatır. */
  roundStartAt?: number;
}

/** URL parametreleri (deneme için): ?el=10 → 10. elden başla, ?seed=42 → sabit dağıtım, ?mod=rastgele */
function urlOptions(): Partial<TableData> {
  const q = new URLSearchParams(location.search);
  const el = Number(q.get('el'));
  const seed = Number(q.get('seed'));
  return {
    startRound: el >= 1 && el <= CONTRACTS.length ? el - 1 : undefined,
    seed: Number.isFinite(seed) && seed > 0 ? seed : undefined,
  };
}

function urlRuleOrder(): RuleOrder | null {
  const m = new URLSearchParams(location.search).get('mod');
  return m === 'random' || m === 'rastgele' ? 'random' : m === 'klasik' || m === 'classic' ? 'classic' : null;
}

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Sahibin "yeni test oyuncusu" haberinin son gösterildiği gün (K10). */
const OWNER_NEWS_KEY = 'kut-sahip-haber';
/**
 * Haber kartının yeri (merkez y): ONLINE OYNA alt yazısı (y 460–480) ile alt çubuk (üst kenarı 600)
 * arasındaki boş bant, iki yan kartın arasında. Logoya ve menü öğelerine binmez (§52).
 */
const OWNER_NEWS_Y = 542;
/** Posta zarfının yeri. */
const POSTA = { x: 989, y: 149 };

function save(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* depolama yok */
  }
}

/** Menüdeki sürüm yazısı: derlemeye gömülü kimlikten (§36 A1). */
const VERSION = VERSION_LABEL;
/** Botlu oyunda oyuncunun kendi kurduğu eller (§82): "Özel Eller" uzunluğuyla karışmasın diye odadakinden ayrı ad. */
const OWN_HANDS_NAME = 'Kendi ellerim';

/** Güncelleme kartı: üst çubukta KP hapı ile video düğmesi arasındaki boşluk (§36 B3, GORSEL). */
const UPDATE_CARD = { x: 546, y: 8, w: 460, h: 72 };

/** K34: × (Sonra) yükleme kartını bu kadar gizler. */
const INSTALL_SNOOZE_MS = 7 * 24 * 3600 * 1000;
function installSnoozed(): boolean {
  const t = Number(load('kut-install-later') ?? 0);
  return t > 0 && Date.now() - t < INSTALL_SNOOZE_MS;
}
function snoozeInstall() {
  save('kut-install-later', String(Date.now()));
}

/** Ana ekran: telefon için büyük dokunma alanları, tek bakışta oyun seçimi. */
/** N40: kalıcı depolama isteği oturumda bir kez. */
let persistAsked = false;
/**
 * K-Ü-T logosunun "küt" diye inişi yalnız uygulama açılışındaki ilk menüde ve online oyundan dönüşte (masa,
 * online oyundan çıkarken kayda 'logoKut' yazar). Öbür dönüşlerde (rozetler, profil, mağaza, botlu oyun…) logo
 * zıplamadan, sessiz ve kısa bir oturmayla yerine gelir. Sayfa yenilenince açılış sayılır.
 */
let logoPlayed = false;

/**
 * Menü düğmelerinin girişi (ms; `ac` uygulama açılışındaki ilk menü, `don` her dönüş, online oyundan dönüş dahil).
 * Dönüşte logo beklenmez: düğmeler ilk karede görünür ve birlikte kısa bir kaymayla oturur (en geç 40 + 200 ms).
 * Açılışta logo inerken gelirler. Kayma sabit yönlü ve taşmasız (Cubic.easeOut).
 */
const GIRIS = {
  ac: { sub: 160, play: 120, card: 150, step: 30, dock: 200, ms: 240 },
  don: { sub: 0, play: 0, card: 0, step: 20, dock: 0, ms: 200 },
} as const;

export class MenuScene extends Phaser.Scene {
  /** Bu menünün giriş zamanları (açılış ya da dönüş). */
  private giris: (typeof GIRIS)[keyof typeof GIRIS] = GIRIS.ac;
  private ruleOrder: RuleOrder = 'classic';
  /** Botlarla oynanacak özel eller (§82; sırayla, tekrar edebilir). Boşsa uzunluk seçimi geçerli. */
  private ownHands: CustomContract[] = [];
  private lastMode: GameMode = 'solo';
  private segClassic: Button | null = null;
  private segRandom: Button | null = null;
  private segHint: Phaser.GameObjects.Text | null = null;
  private quickSub!: Phaser.GameObjects.Text;
  private overlay: Phaser.GameObjects.Container | null = null;
  /** Online tür seçiminin üstündeki bilgi penceresi (§53); seçim penceresiyle birlikte kapanır. */
  private prefInfo: Phaser.GameObjects.Container | null = null;
  /** Bilgi penceresini kapatır ve alttaki seçim penceresini geri getirir. */
  private prefInfoClose: (() => void) | null = null;

  constructor() {
    super('menu');
  }

  create(data?: { openPass?: boolean }) {
    this.openPassOnStart = !!data?.openPass;
    this.cameras.main.setZoom(RENDER_SCALE).centerOn(GAME_W / 2, GAME_H / 2);
    applyMotion(this); // "Animasyonları azalt" (§26 G6)
    // K31: masa zemini menüde çizilmez (ilk açılış); menü kurulduktan sonra boşta çizilir, masaya geçiş gecikmesin
    createTextures(this, { tableBg: false });
    this.time.delayedCall(1800, () => createTextures(this));
    sfx.loadEmoteVoices(); // K22 emote ön sesleri: tarayıcı boştayken iner (K31 ilk açılış bütçesine girmez)
    holdBanners(this, promptOpen); // oyun sonunda pencere açıkken gösterilemeyen rozet şeritleri burada iner
    menuBackdrop(this, true); // çini deseni çok yavaş kayar (§26 G2)
    this.input.on('pointerdown', () => sfx.unlock());
    this.overlay = null;
    this.clearSheetRefs();
    this.gunlukSirada = false;

    this.ownHands = [];
    this.ruleOrder = urlRuleOrder() ?? (load('kut-rule-order') === 'random' ? 'random' : 'classic');
    this.lastMode = load('kut-last-mode') === 'team' ? 'team' : 'solo';
    const len = load('kut-last-length');
    this.lastLength = len === 'short' || len === 'special' ? len : 'full';
    // Rastgele yalnız kısa modda (C4)
    if (this.lastLength !== 'short') this.ruleOrder = 'classic';

    // Giriş tek zamanlamada (GIRIS): açılışta logo inerken, dönüşte hemen
    this.giris = logoPlayed ? GIRIS.don : GIRIS.ac;
    if (logoPlayed) yumusakAc(this); // masadan, lobiden, profilden dönüş (ilk açılışın kendi girişi var)
    stackNotices(this, () => this.modalOpen() || !!this.suren?.kart?.active); // süren oyun kartını örtmesinler; bildirimler üst üste yığılır (yalnız ana menü)
    const top = this.grab(() => this.buildTopBar());
    this.buildHero();
    const play = this.grab(() => this.buildPlayArea());
    this.buildSideCards();
    this.buildPassCard();
    this.buildPosta();
    this.buildKutu();
    const dock = this.grab(() => this.buildDock());
    this.enter(top, 0, -16);
    this.enter(play, this.giris.play, 16);
    this.enter(dock, this.giris.dock, 20);
    this.buildShine();
    txt(this, GAME_W - 14, 708, VERSION, 13, 'rgba(255,255,255,0.3)', 800).setOrigin(1, 1);
    this.watchUpdate(); // güncelleme kartı (§36 B3); menüye her dönüşte sürüme bakılır
    this.watchInstall(); // K34 "Uygulamayı yükle": aynı yerde, güncelleme kartı yokken
    this.watchFriends(); // §54 K8: sekme rozeti, çağrı kartı
    // Posta'nın logoya göre karşısı (alt şerit artık yan kartların hizasına uzanıyor); konuşma yoksa ya da özellik kapalıysa çizilmez
    this.netPaint.push(mesajlarDugmesi(this, GAME_W - POSTA.x, POSTA.y, () => netYok(this) || this.openFriendsWin()));
    // internetsiz görünüm (K36): ilk hâlini her parça kurulurken boyar; açılış animasyonu sürerken değiştiyse sonunda düzelir
    this.events.once('shutdown', onOfflineChange(() => this.paintNet()));
    this.time.delayedCall(2500, () => this.paintNet());

    this.renderOrder();

    // gizlilik bilgilendirmesi: yeni oyuncuda davet bağlantısı dahil her şeyden önce
    if (siradakiGizlilik() === 'ilk') gizlilikPenceresi(this, 'ilk', () => this.acilis());
    else this.acilis();
  }

  /** Menü kurulduktan sonra: ceza kartı, davet, süren oyuna dönüş; kalan pencereler `acilisPencereleri`nde. */
  private acilis() {
    const pen = this.registry.get('leavePenalty') as { kp: number; min: number; text?: string } | undefined;
    if (pen) {
      this.registry.remove('leavePenalty');
      // §46: ceza kartı gösterilir, sonra ONLINE OYNA'nın üstünde şerit sayaca dönüşür
      this.lockCardDue = true;
      this.time.delayedCall(450, () => {
        this.lockCardDue = false;
        const text = pen.text ?? `Maçtan çıkış cezası · ${pen.min} dk online oyun yok`;
        const amount = pen.kp ? `−${pen.kp} ${KP}` : '';
        if (onlineLockLeft() > 0) this.showLockStrip({ kind: 'penalty', text, amount });
        else showNotice(this, 'penalty', text, amount ? { amount } : {});
      });
    }

    const macNotu = this.registry.get('macNotu') as string | undefined;
    if (macNotu) {
      this.registry.remove('macNotu');
      this.time.delayedCall(450, () => showNotice(this, 'warn', macNotu)); // bulunan maça girilemedi
    }

    // Davet linki (?oda=ABCD) ya da yarım kalan online oda → lobiye git
    const invite = normalizeCode(new URLSearchParams(location.search).get('oda') ?? '');
    if (invite.length === 4 && !this.registry.get('inviteUsed')) {
      const git = () => {
        this.registry.set('inviteUsed', true);
        davetleGeldi(); // Usta'nın karşılaması menüye ilk dönüşte
        this.time.delayedCall(250, () => this.scene.start('lobby', { join: invite, baglanti: true }));
      };
      if (this.adres) void this.adres.then(() => this.sys.isActive() && git());
      else git();
      return;
    }
    if (connection.session) {
      this.time.delayedCall(250, () => this.scene.start('lobby', {}));
      return;
    }
    // güncellemeden sonra (§36 B4): botlu oyunun el sonundan gelindiyse kayıtlı oyun sormadan sürer
    if (consumeResumeAfterUpdate()) {
      const sv = loadSave();
      if (sv) {
        this.registry.set('resumeOffered', true);
        this.time.delayedCall(250, () => this.resume(sv.state));
        return;
      }
    }
    // eskiden oynayana bir kez, metin değişince yine bir kez: yalnız menüde, süren oyuna dönerken araya girmez
    const gizlilik = siradakiGizlilik();
    if (gizlilik) gizlilikPenceresi(this, gizlilik, () => this.acilisPencereleri());
    else this.acilisPencereleri();
  }

  /** Oyunun adresi değişince hesabı taşıma işi; bu adreste iş yoksa null. */
  private adres: Promise<void> | null = null;

  private adresBak(): Promise<void> | null {
    const is = adresIsi();
    if (!is) return null;
    // sahne nesnesi hep aynı: menüden çıkıp dönen için eski işin süreni geçersizdir, yeni menü kendi işini başlatır
    let burada = true;
    this.events.once('shutdown', () => (burada = false));
    return is({
      acik: () => burada,
      bosalinca: () => new Promise((r) => this.whenFree(300, r)),
      oda: normalizeCode(new URLSearchParams(location.search).get('oda') ?? '').length === 4 && !this.registry.get('inviteUsed'),
      oyunaDon: () => {
        const s = loadSave();
        if (!s) return;
        this.registry.set('resumeOffered', true);
        this.resume(s.state);
      },
    }).then(() => (burada ? undefined : new Promise<void>(() => {})));
  }

  /** Açılış bildirimleri HTML penceresinin arkasında kaybolmaz: pencere kapanınca çıkar. */
  private pencereBitince(ms: number, fn: () => void) {
    this.time.delayedCall(ms, () => (promptOpen() ? this.pencereBitince(100, fn) : fn()));
  }

  private acilisPencereleri() {
    // "Güncellendi ✓" (§36 B6): kartın yerinde, üst çubuğun boşluğunda kısa bildirim
    if (consumeJustUpdated()) {
      this.pencereBitince(500, () => showNotice(this, 'success', 'Güncellendi'));
    }
    this.pencereBitince(600, () => {
      const not = kutuNotuAl();
      if (not) showNotice(this, 'info', not);
      // yarıda bırakılan elde tamamlanan görevler
      gorevNotlariAl().forEach((t) => showNotice(this, 'success', t));
    });
    checkBadges().forEach((b, i) => this.time.delayedCall(1200 + i * 2600, () => showBadge(this, b)));
    this.ustaMenu();
    // test oyuncusu: bir kez 100.000 KP — yalnız sunucu hesabı doğruladıktan sonra (§64 R2; yerel işaret yetmez)
    const giveTesterKp = () => {
      if (!testerConfirmed() || !this.sys.isActive()) return;
      const tkp = grantTesterKp();
      if (tkp) {
        this.refreshVideo();
        this.pencereBitince(700, () => showNotice(this, 'success', `Test oyuncusu: +${tkp.toLocaleString('tr')} ${KP}`));
      }
    };
    giveTesterKp();
    const offTester = onTesterState(giveTesterKp);
    this.events.once('shutdown', offTester);
    // çay parası: KP 100'ün altına düştüyse günde bir kez destek (Çaylak masasına dönebilsin)
    const tea = claimTeaMoney();
    if (tea) {
      holdKp(this, tea); // jetonlar uçana dek balon eski sayıda bekler (K38)
      // açılıştaki pencereler (günlük ödül, devam et, nasıl oynanır) kapanınca göster — üst üste binmesin
      const showTea = () => {
        const modalOpen = this.children.list.some((o) => o instanceof Phaser.GameObjects.Container && o.active && o.depth >= 1000 && o.depth < 9500 && !o.getData('notice'));
        if (modalOpen || promptOpen() || this.gunlukSirada) return void this.time.delayedCall(400, showTea);
        releaseKp(this, tea);
        showGain(this, { kp: tea, xp: 0, badges: [] });
        showNotice(this, 'success', `Çay parası! KP'n azalmıştı: +${tea} ${KP} (günde bir kez)`);
        this.refreshVideo();
      };
      this.time.delayedCall(1500, showTea);
    }
    // K10: sahip hesabıysa yeni test oyuncusu haberi (günde bir kez, yalnız yeni varsa; yetki sunucuda)
    void checkOwnerOnce().then((r) => {
      const fresh = ownerNewTesters(r);
      if (!r || !fresh.length || load(OWNER_NEWS_KEY) === today() || !this.sys.isActive()) return;
      this.whenFree(1800, () => {
        if (load(OWNER_NEWS_KEY) === today()) return;
        save(OWNER_NEWS_KEY, today());
        const names = fresh.slice(0, 3).map((t) => t.name).join(', ') + (fresh.length > 3 ? ` +${fresh.length - 3}` : '');
        showNotice(this, 'info', `Yeni test oyuncusu: ${names} · toplam ${r.testers.length}`, { y: OWNER_NEWS_Y });
      });
    });
    // §72 A: açılan usta parçaları ve tamamlanan usta setleri — toplu kutlama, bir kez; yalnız menüde
    // (oyun ortasında asla). Açılıştaki diğer pencereler açıksa onlar kapanınca gelir.
    if (hasUstaCelebration()) this.whenFree(1100, () => hasUstaCelebration() && showUstaCelebration(this, () => this.repaintFrame()));
    this.watchTables();
    const gift = this.registry.get('giftResult') as { label: string; tester?: boolean; kp?: number } | undefined;
    if (gift) {
      this.registry.remove('giftResult');
      if (gift.kp && !gift.tester) holdKp(this, gift.kp);
      this.time.delayedCall(300, () => this.showGiftResult(gift));
      return;
    }

    // K13: eski profil resmi olana bir kez yeni resmini seçtir; yarım oyun ve günlük ödül önce, üst üste binmez
    if (isOldFace(profile().avatar)) {
      this.whenFree(1500, () => {
        if (this.cameras.main.fadeEffect.isRunning) return; // masaya geçiliyor: sonraki menüde
        if (needsFacePick()) showFacePick(this, () => this.repaintFace());
        else this.repaintFace();
      });
    }
    if (movePending()) void moveArrived(() => this.sys.isActive()); // "tarayıcıda devam et" bağlantısı: öbür açılış pencereleri bunu bekler
    else this.silBaglantisi(); // sitedeki hesap silme sayfasından gelindiyse
    this.watchLogin(); // giriş sistemi (kapalıyken hiçbir şey çıkmaz)
    this.watchGuest(); // misafirin son online maç hakkı (sunucu ayarı kapalıyken hiçbir şey çıkmaz)
    this.watchProtect(); // Seviye 5'te misafire bir kez "ilerlemeni koru" (kapalıyken hiçbir şey çıkmaz)
    const saved = loadSave();
    if (saved && !this.registry.get('resumeOffered')) {
      // uygulama açılışında bir kez: yarım kalan oyun → devam et / sonra (sonra günlük ödül)
      this.registry.set('resumeOffered', true);
      this.whenFree(700, () => this.showResume(saved.state, saved.at, false, () => this.whenFree(0, () => this.gunlukAc())));
    } else if (karsilamaBekliyor()) this.whenFree(900, () => this.karsila());
    else if (load('kut-seen-howto') !== '1' && !ogreticiBitti()) this.whenFree(900, () => this.showHowTo());
    else this.whenFree(900, () => this.gunlukAc());
  }

  /** Usta'nın menü balonu: açılış pencereleri (0,9–1,5 sn'de gelir) kapanıp ekran bir süre boş kalınca. */
  private ustaMenu() {
    this.time.delayedCall(900, () => ustaIpucu(this, 'menu', { sakin: 1400, mesgul: () => this.gunlukSirada || this.tekrarAraniyor() }));
  }

  /** İlk açılış: Usta karşılar. Öğretici seçimi bugünkü pencereyle; "Oyuna geç" deneyim sorusunu açılışta bir daha sormaz. */
  private karsila(goster = false) {
    // `goster`: test aracı eski hesapta da açar, karşılama kaydına dokunmaz
    if (!goster && !karsilamaBekliyor()) return; // o arada eski hesabıyla girdi
    ustaKarsilama(this, {
      ogret: () => this.showExperience(),
      gec: () => {
        if (!goster) karsilamaBitti();
        ustaIpucu(this, 'menu');
      },
      ...(getirSatiri() ? { getir: () => void hesabiniGetir() } : {}),
    });
  }

  /**
   * Açılıştaki sıradaki pencere (yarım oyun, deneyim, nasıl oynanır, günlük ödül): oyuncu o arada
   * kendisi bir pencere açtıysa (Ayarlar, test araçları, hediye kodu…) üstüne açılmaz, o kapanınca açılır.
   */
  private whenFree(delay: number, fn: () => void) {
    this.time.delayedCall(delay, () => (this.modalOpen() || this.gunlukSirada || this.tekrarAraniyor() ? this.whenFree(250, fn) : fn()));
  }

  /** Bu menüye maç sonundaki "Yeniden ara" ile gelindi. */
  private tekrarGeldi = false;

  /** "Yeniden ara" araması sürüyor: açılış pencereleri "Maç Bulundu" kartını örtmesin diye arama bitene dek bekler. */
  private tekrarAraniyor(): boolean {
    return this.tekrarGeldi && matchQueue.active;
  }

  /** Günlük ödül uyarının sönmesini bekliyor: öbür açılış pencereleri önüne geçmez. */
  private gunlukSirada = false;

  /**
   * Günlük ödül penceresi. Menüde uyarı ya da ceza kartı varsa önce o okunur: pencere, kart sönünce (ya da dokunup
   * kapatılınca) açılır. Oyuncu bu arada pencere açtıysa ya da maç arıyorsa araya girilmez, o bitince açılır.
   */
  private gunlukAc(bekledi = false) {
    this.gunlukSirada = gunlukAcilacak() && menuUyarisiVar(this);
    if (this.gunlukSirada || (bekledi && (this.modalOpen() || matchQueue.active))) {
      this.time.delayedCall(250, () => this.gunlukAc(true));
      return;
    }
    gunlukKendiliginden(this, () => this.refreshVideo());
  }

  /** Ekranı karartan bir pencere açık mı (kapanmakta olan sayılmaz). */
  private modalOpen(): boolean {
    if (promptOpen() || loginBusy()) return true;
    return this.children.list.some((o) => {
      if (!(o instanceof Phaser.GameObjects.Container) || !o.active || o.getData('closing')) return false;
      const dim = o.list[0];
      return dim instanceof Phaser.GameObjects.Rectangle && dim.width >= GAME_W && dim.height >= GAME_H && !!dim.input?.enabled;
    });
  }

  /** `build` sırasında sahneye eklenen nesneler (açılış zamanlaması için). */
  private grab(build: () => void): Phaser.GameObjects.GameObject[] {
    const n = this.children.list.length;
    build();
    return this.children.list.slice(n);
  }

  /**
   * Nesneler `dy` kadar öteden kayarak yerine gelir; açılışta solarak, dönüşte ilk kareden görünür (yarı yol, solma yok).
   * Animasyonlar azaltılmışsa hemen yerinde.
   */
  private enter(objs: Phaser.GameObjects.GameObject[], delay: number, dy: number) {
    if (!decorative()) return;
    for (const o of objs) {
      const go = o as Phaser.GameObjects.GameObject & { alpha?: number; y?: number; setAlpha?: (a: number) => unknown };
      if (typeof go.alpha !== 'number' || typeof go.y !== 'number' || !go.setAlpha) continue;
      const a = go.alpha;
      const y = go.y;
      const don = this.giris === GIRIS.don;
      if (!don) go.setAlpha(0);
      go.y = y + (don ? dy / 2 : dy);
      this.tweens.add({ targets: go, ...(don ? {} : { alpha: a }), y, duration: this.giris.ms, delay, ease: 'Cubic.easeOut' });
    }
  }

  /**
   * "Online Oyna"nın yüzünden 6 sn'de bir geçen çapraz ışık (700 ms; boşta iken, §26 G2).
   * Bant ve maskesi her karede butonun o anki konumuna, ölçeğine ve basılı haline göre yerleşir:
   * açılışta buton 16 px aşağıdan gelirken bir kez ölçülen maske ışığı dudağa ve altına kaydırıyordu.
   */
  private buildShine() {
    if (!decorative()) return;
    const b = this.onlineBtn;
    const S = RENDER_SCALE;
    const key = 'shine-band';
    if (!this.textures.exists(key)) {
      const bw = 70;
      const bh = 180;
      const tex = this.textures.createCanvas(key, bw * S, bh * S);
      if (!tex) return;
      const ctx = tex.getContext();
      const gr = ctx.createLinearGradient(0, 0, bw * S, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.42)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, bw * S, bh * S);
      tex.refresh();
    }
    const band = this.add.image(0, 0, key).setAngle(20).setAlpha(0);
    const m = this.make.graphics({}, false);
    band.setMask(m.createGeometryMask());
    this.events.once('shutdown', () => m.destroy());
    const run = { dx: 0, on: false }; // bandın yüz merkezine göre yatay yeri (ölçeksiz); geçiş sürüyor mu
    const place = () => {
      const f = b.faceRect(); // yalnız yüz (alt dudak hariç), basılıyken çökmüş
      const s = b.scaleX;
      m.clear();
      m.fillStyle(0xffffff, 1);
      m.fillRoundedRect(b.x + f.x * s, b.y + f.y * s, f.w * s, f.h * s, f.r * s);
      band.setPosition(b.x + run.dx * s, b.y + (f.y + f.h / 2) * s).setScale(s / S);
      band.setAlpha(run.on && b.visible ? b.alpha : 0); // buton solukken ışık da soluk
    };
    const sweep = () => {
      if (!band.active || !b.active || matchQueue.active || onlineLockLeft() > 0 || isOffline() || this.overlay) return;
      const half = b.faceRect().w / 2 + 80;
      run.dx = -half;
      run.on = true;
      place();
      this.tweens.add({
        targets: run,
        dx: half,
        duration: 700,
        ease: EASE.inOut,
        onUpdate: place,
        onComplete: () => {
          run.on = false;
          place();
        },
      });
    };
    this.time.delayedCall(1400, sweep);
    this.time.addEvent({ delay: 6000, loop: true, callback: sweep });
  }

  // ------------------------------------------------------------ üst çubuk

  private kpText!: Phaser.GameObjects.Text;
  /** Kurallar düğmesindeki "yeni" noktası; kurallar açılınca söner. */
  private rulesDot: Phaser.GameObjects.Container | null = null;
  /** Profil çipindeki ad (kayıtta oyun adı seçilince yerinde yenilenir). */
  private paintName: () => void = () => {};
  private setKp: (v: number) => void = () => {};
  private videoBtn!: Button;
  private videoBadge!: Phaser.GameObjects.Container;
  private videoBadgeT!: Phaser.GameObjects.Text;

  /** Üst çubuktaki profil resmi (yeni resim seçilince yerinde değişir). */
  private topFace: Phaser.GameObjects.Text | Phaser.GameObjects.Image | null = null;

  /** Profil çipindeki çerçevenin çizimi: set menüden takılınca (kutlama) yeni çerçeve hemen görünür. */
  private topFrame: Phaser.GameObjects.Graphics | null = null;

  private repaintFrame() {
    if (!this.topFrame?.active) return;
    const p = profile();
    avatar(this, this.topFrame.clear(), 50, 44, 22, p.color, p.avatar, p.frame).destroy(); // yüz yerinde kalır, yalnız çerçeve
  }

  private repaintFace() {
    const key = faceTexture(this, profile().avatar, 22);
    if (key && this.topFace?.active && this.topFace instanceof Phaser.GameObjects.Image) this.topFace.setTexture(key);
  }

  private buildTopBar() {
    const p = profile();
    const lvl = levelOf(p.xp);
    // profil çipi → profil ekranı (avatar + seviye yıldızı + isim + XP çubuğu)
    const g = this.add.graphics();
    panel(g, 16, 14, 292, 60, 30, UI.panel, 0.92, UI.stroke, 1);
    const av = this.add.graphics();
    this.topFrame = av;
    this.topFace = avatar(this, av, 50, 44, 22, p.color, p.avatar, p.frame);
    // §64: yapımcı mührü avatarın sol üstünde (sunucu doğruladıysa; yanıt gelince görünür/kaybolur)
    const seal = ownerSeal(this, 31, 27, 10).setVisible(isOwnerAccount());
    const offOwner = onOwnerState(() => {
      if (seal.active) seal.setVisible(isOwnerAccount());
    });
    this.events.once('shutdown', offOwner);
    // galibiyet serisi: avatarın sağ üstünde, addan önce biter (sunucunun sayısı; yanıt gelince yenilenir)
    let seri = seriIsareti(this, 87, 27, 9, galibiyetSerisi()?.simdi, 'sag');
    const seriYeri = this.add.container(0, 0, seri ? [seri] : []);
    const offSeri = onGalibiyetSerisi(() => {
      if (!seriYeri.active) return;
      seri?.destroy();
      seri = seriIsareti(this, 87, 27, 9, galibiyetSerisi()?.simdi, 'sag');
      if (seri) seriYeri.add(seri);
    });
    this.events.once('shutdown', offSeri);
    // seviye: safran çini yıldızı
    const st = this.add.graphics();
    st.fillStyle(0x06191b, 1);
    const uc = lvl >= 100; // üç hane: yıldız biraz büyük ve dolgun, sayı içinde kalsın
    star8(st, 72, 64, uc ? 16 : 15, uc ? 0.84 : 0.7);
    st.fillStyle(UI.gold, 1);
    star8(st, 72, 64, uc ? 13.5 : 12.5, uc ? 0.84 : 0.7);
    txt(this, 72, 65, String(lvl), uc ? 13 : 14, '#5a3300', 900).setOrigin(0.5);
    const nameT = txt(this, 92, 21, p.name, 20, '#fff', 900).setShadow(0, 2, 'rgba(0,0,0,0.35)', 0, true, false);
    // §60: uzun ad kutuda kalır (TEST rozeti varsa onun solunda): önce küçülür, sonra "…"
    this.paintName = () => nameT.active && fitText(nameT, profile().name, p.tester ? 154 : 198, 20, 15);
    this.paintName();
    if (p.tester) {
      // test oyuncusu işareti
      const tx = Math.min(92 + nameT.width + 8, 254);
      const tg = this.add.graphics();
      tg.fillStyle(0x06191b, 1);
      tg.fillRoundedRect(tx - 1, 21, 50, 22, 11);
      tg.fillStyle(0x8a55ec, 1);
      tg.fillRoundedRect(tx, 22, 48, 20, 10);
      txt(this, tx + 24, 32, 'TEST', 13, '#ffffff', 900).setOrigin(0.5);
    }
    const frac = (p.xp - xpForLevel(lvl)) / (xpForLevel(lvl + 1) - xpForLevel(lvl));
    const xb = this.add.graphics();
    xb.fillStyle(0x06191b, 0.85);
    xb.fillRoundedRect(92, 50, 198, 12, 6);
    xb.fillStyle(0x5fe08a, 1);
    xb.fillRoundedRect(94, 52, Math.max(8, 194 * frac), 8, 4);
    xb.fillStyle(0xffffff, 0.35);
    xb.fillRoundedRect(96, 53, Math.max(4, 190 * frac), 3, 2);
    // basınca koyulaşır, parmak kalkınca açılır, kayarsa iptal (diğer düğmelerle aynı kural)
    pressable(this.add.zone(162, 44, 292, 60).setInteractive({ useHandCursor: true }), () => this.scene.start('profile', { tab: PROFILE_TAB.profil }), 30);

    // Küt Puanı: koyu hap + jeton; "KP Al" açıkken yeşil "+" (mağaza)
    const kg = this.add.graphics();
    kg.fillStyle(0x06191b, 0.9);
    kg.fillRoundedRect(328, 22, 206, 44, 22);
    kg.lineStyle(2, UI.gold, 0.55);
    kg.strokeRoundedRect(328, 22, 206, 44, 22);
    cilaIcGolge(kg, 330, 24, 202, 40, 20);
    const coin = this.add.image(340, 44, 'coin').setScale(0.66);
    this.kpText = txt(this, 370, 44, fmt(p.kp), 25, '#ffffff', 900).setOrigin(0, 0.5).setStroke('#06191b', 4);
    this.setKp = kpCounter(this, this.kpText, coin, p.kp, kpAlGorunur() ? 117 : 148); // KP sayarak artar (§26 G2) · §60: "+"nın 6 px solunda, "+" yoksa hapın iç kenarında biter
    pressable(this.add.zone(431, 44, 206, 44).setInteractive({ useHandCursor: true }), () => this.scene.start('profile', { tab: PROFILE_TAB.magaza }), 22);
    if (kpAlGorunur()) new Button(this, 514, 44, 42, 42, '', () => this.scene.start('profile', { tab: PROFILE_TAB.magaza, shopKind: 'kpal' }), UI.green).setIcon(icon('plus'), 22);

    // ücretsiz KP (ödüllü video) + ayarlar
    this.videoBtn = new Button(this, 1100, 40, 176, 52, '', () => this.watchVideo(), UI.amber, 18).setIcon(icon('video'), 28);
    // günün video ilerlemesi: izlenenler dolu nokta
    this.videoBadge = this.add.container(1100, 78).setDepth(5);
    this.videoBadgeT = txt(this, 0, 0, '', 1, '#fff', 900).setVisible(false);
    new Button(this, 1236, 44, 56, 56, '', () => this.showSettings(), UI.slate).setIcon(icon('gear'), 32);
    this.refreshVideo();
  }

  // ------------------------------------------------------------ güncelleme kartı (§36 B3)

  private updateCard: Phaser.GameObjects.Container | null = null;
  /** "Sonra" (×): kart bu menü ziyaretinde kapalı; menüye bir sonraki dönüşte yeniden çıkar. */
  private updateDismissed = false;

  /** Menü açılışı: bekleyen güncelleme varsa kart; yoksa sürüme bakılır, bulununca kart belirir. */
  private watchUpdate() {
    this.updateCard = null;
    this.updateDismissed = false;
    const off = onUpdate(() => this.showUpdateCard(true));
    this.events.once('shutdown', off);
    if (updatePending()) this.showUpdateCard(false);
    void checkUpdate();
  }

  /** "Yeni sürüm hazır" + Güncelle + × (Sonra). Kartın gövdesi de Güncelle'dir (telefonda geniş hedef). */
  private showUpdateCard(animate: boolean) {
    if (this.updateCard?.active || this.updateDismissed) return;
    this.hideInstallCard(); // güncelleme önce gelir: yükleme kartı aynı yeri bırakır
    const { x, y, w, h } = UPDATE_CARD;
    const cy = y + h / 2;
    const c = this.add.container(0, 0).setDepth(6);
    this.updateCard = c;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3);
    g.fillRoundedRect(x, y + 5, w, h, 20);
    g.fillStyle(0x0b3a3c, 1);
    g.fillRoundedRect(x, y, w, h, 20);
    g.lineStyle(3, UI.gold, 1);
    g.strokeRoundedRect(x, y, w, h, 20);
    g.fillStyle(UI.gold, 1);
    g.fillCircle(x + 32, cy, 19);
    c.add(g);
    c.add(this.add.image(x + 32, cy, icon('sparkle')).setScale(28 / 96).setTint(0x06191b));
    c.add(txt(this, x + 60, cy, 'Yeni sürüm hazır', 24, UI.cream, 900).setOrigin(0, 0.5));
    // Güncelle (116 geniş) ×'in dokunma alanının hemen solunda biter: görünen düğme = dokunma alanı
    const bw = 116;
    const closeLeft = x + w + 6 - 84; // × alanı video düğmesinin başladığı yerde (kartın 6 px dışı) biter
    const bx = closeLeft - 4 - bw / 2;
    // gövde (yıldız + yazı) → Güncelle; düğmenin solunda kalan bütün kart
    const body = this.add.zone(x, 0, bx - bw / 2 - x, y + h + 12).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(body, () => this.startUpdate());
    c.add(body);
    // × (Sonra): görselden büyük dokunma alanı, 84×96 dünya px ≈ 44 CSS px (telefonda); Güncelle'nin
    // görünen hiçbir pikseline binmez, video düğmesine de taşmaz.
    const xx = x + w - 24;
    const close = this.add.zone(closeLeft, 4, 84, 96).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(close, () => {
      sfx.select();
      haptic(HAPTIC.light);
      this.updateDismissed = true;
      this.hideUpdateCard();
      this.syncInstallCard();
    });
    c.add(close);
    c.add(this.add.image(xx, cy, icon('close')).setScale(0.46).setAlpha(0.85));
    c.add(new Button(this, bx, cy, bw, 54, 'Güncelle', () => this.startUpdate(), UI.green, 21).setHitSize(bw, 88));
    if (animate && decorative()) {
      c.setAlpha(0).setY(-16);
      this.tweens.add({ targets: c, alpha: 1, y: 0, duration: DUR.slow, ease: EASE.out });
    }
  }

  // ------------------------------------------------------------ "Uygulamayı yükle" kartı (K34)

  private installCard: Phaser.GameObjects.Container | null = null;

  /**
   * Tarayıcı kurulum istemi hazırsa (canInstall: Chrome / Edge; iOS'ta ve yerel uygulamada hiç) güncelleme kartının
   * yerinde, aynı görünümde kart. Kurulunca / istem kullanılınca kalkar. × (Sonra) 7 gün göstermez.
   */
  private watchInstall() {
    this.installCard = null;
    const off = onInstallChange(() => this.syncInstallCard());
    this.events.once('shutdown', off);
    this.syncInstallCard();
  }

  private syncInstallCard() {
    const want = canInstall() && !this.updateCard?.active && !installSnoozed();
    if (want && !this.installCard?.active) this.showInstallCard();
    else if (!want) this.hideInstallCard();
  }

  private showInstallCard() {
    const { x, y, w, h } = UPDATE_CARD;
    const cy = y + h / 2;
    const c = this.add.container(0, 0).setDepth(6);
    this.installCard = c;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3);
    g.fillRoundedRect(x, y + 5, w, h, 20);
    g.fillStyle(0x0b3a3c, 1);
    g.fillRoundedRect(x, y, w, h, 20);
    g.lineStyle(3, UI.gold, 1);
    g.strokeRoundedRect(x, y, w, h, 20);
    g.fillStyle(UI.gold, 1);
    g.fillCircle(x + 32, cy, 19);
    c.add(g);
    c.add(this.add.image(x + 32, cy + 1, icon('download')).setScale(24 / 96).setTint(0x06191b));
    // Yükle + × güncelleme kartıyla aynı ölçüde ve yerde (dokunma alanları aynı)
    const bw = 116;
    const closeLeft = x + w + 6 - 84;
    const bx = closeLeft - 4 - bw / 2;
    const textL = x + 60;
    const textMax = bx - bw / 2 - 10 - textL;
    // güncelleme kartıyla aynı dil: tek satır ad + yeşil eylem ("Yeni sürüm hazır" · Güncelle)
    const title = txt(this, textL, cy, 'Küt uygulaması', 24, UI.cream, 900).setOrigin(0, 0.5);
    while (title.width > textMax && Number.parseFloat(String(title.style.fontSize)) > 18) title.setFontSize(Number.parseFloat(String(title.style.fontSize)) - 1);
    c.add(title);
    const install = () => {
      haptic(HAPTIC.light);
      // istem tek kullanımlık: kart hemen kalkar (onInstallChange), kabul / ret sonrası yeniden çıkmaz
      void promptInstall().then((r) => {
        if (r === 'accepted') showNotice(this, 'success', 'Yükleniyor… Simgesi masaüstünde / ana ekranda olacak.');
      });
    };
    // dokunma alanları en küçük telefonda (640×360, 1 birim = 0,5 CSS px) ≥ 48 CSS px: ≥ 96 birim (görünüm aynı)
    const body = this.add.zone(x, 0, bx - bw / 2 - x, 100).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(body, install);
    c.add(body);
    // × alanı 96×100: video düğmesine taşmaz; Yükle'nin sağ kenarındaki 8 birimin (yuvarlak köşe) üstüne biner
    const closeW = 96;
    const close = this.add.zone(x + w + 6 - closeW, 0, closeW, 100).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(close, () => {
      sfx.select();
      haptic(HAPTIC.light);
      snoozeInstall();
      this.hideInstallCard();
    });
    c.add(close);
    c.add(this.add.image(x + w - 24, cy, icon('close')).setScale(0.46).setAlpha(0.85));
    const yukle = new Button(this, bx, cy, bw, 54, 'Yükle', install, UI.green, 21);
    // Yükle'nin dokunma alanı: sol kenarından × alanının başladığı yere dek (108 birim), 104 yüksek
    const yukleHit = yukle.input?.hitArea as Phaser.Geom.Rectangle | undefined;
    yukleHit?.setTo(0, (54 - 104) / 2, x + w + 6 - closeW - (bx - bw / 2), 104);
    c.add(yukle);
    if (decorative()) {
      c.setAlpha(0).setY(-16);
      this.tweens.add({ targets: c, alpha: 1, y: 0, duration: DUR.slow, ease: EASE.out });
    }
  }

  private hideInstallCard() {
    const c = this.installCard;
    this.installCard = null;
    if (!c?.active) return;
    c.each((o: Phaser.GameObjects.GameObject) => o.disableInteractive());
    this.tweens.add({ targets: c, alpha: 0, y: -12, duration: dur(DUR.base), ease: EASE.out, onComplete: () => c.destroy() });
  }

  private hideUpdateCard() {
    const c = this.updateCard;
    this.updateCard = null;
    if (!c?.active) return;
    c.each((o: Phaser.GameObjects.GameObject) => o.disableInteractive());
    this.tweens.add({ targets: c, alpha: 0, y: -12, duration: dur(DUR.base), ease: EASE.out, onComplete: () => c.destroy() });
  }

  /** Güncelle: kayıtlar zaten yazılı (menüde süren oyun yok); maç araması bırakılır, sayfa yeni sürümle açılır. */
  private startUpdate(resume = false) {
    haptic(HAPTIC.light);
    if (matchQueue.active) matchQueue.stop();
    this.input.enabled = false; // yeniden yükleme sürerken ikinci basış olmasın
    applyUpdate({ resume });
  }

  /** Güncelleme bekliyorsa yeni oyun / oda / arama yerine önce güncellenir (§36 B5); true: güncelleniyor. */
  private updateFirst(): boolean {
    if (!updatePending()) return false;
    this.startUpdate();
    return true;
  }

  private refreshVideo() {
    if (this.kutuKart) this.paintKutu(); // günün videosu kartta da yazar
    const next = nextVideoReward();
    const off = isOffline();
    this.videoBtn.setLabel(next > 0 ? videoYazi(`+${next}`) : 'Yarın').setColor(off ? NET_GRI : UI.amber).setAlpha(off ? NET_SOLUK : next > 0 ? 1 : 0.55);
    this.videoBadge.setAlpha(off ? 0.5 : 1);
    // ilerleme noktaları
    this.videoBadge.removeAll(true);
    const yol = videoYol();
    if (yol) {
      // düğme ile Küt Pass kartının arası 48 birim: kutu ışığıyla birlikte ikisine de 4 birim uzak durur, dokunma alanı son jetonları da kapsar
      videoYoluCiz(this, this.videoBadge, 4, 12, yol, { ara: 30, jeton: 24, kutu: 60, isik: 3, dokun: { w: 164, h: 46, dx: -42 }, derinlik: 2600 });
      this.videoSayac(yol.say, 100, 12);
      this.setKp(profile().kp);
      return;
    }
    const done = videosWatched();
    const pg = this.add.graphics();
    for (let i = 0; i < VIDEO_DAILY_LIMIT; i++) {
      const x = (i - (VIDEO_DAILY_LIMIT - 1) / 2) * 16;
      pg.fillStyle(0x06191b, 1);
      pg.fillCircle(x, 0, 6.5);
      pg.fillStyle(i < done ? UI.gold : 0x2a4d51, 1);
      pg.fillCircle(x, 0, 5);
    }
    this.videoBadge.add(pg);
    this.videoSayac(done, 46, 0);
    this.setKp(profile().kp);
  }

  /** Günün video sayacı ("3/5"): zincirin sağ ucunda; (x, y) rozet kabına göre sol-orta. */
  private videoSayac(say: number, x: number, y: number) {
    const n = Math.max(0, Math.min(VIDEO_DAILY_LIMIT, say));
    this.videoBadge.add(txt(this, x, y, `${n}/${VIDEO_DAILY_LIMIT}`, 14, n >= VIDEO_DAILY_LIMIT ? UI.greenHex : UI.cream, 900).setOrigin(0, 0.5).setStroke('#06191b', 4));
  }

  /** Android geri tuşu: açık pencere (ayarlar, kurallar) kapanır; yoksa uygulama arka plana alınır. */
  onBack(): boolean {
    if (formBack()) return true;
    if (parcaGeri(this)) return true;
    if (ustaGeri(this)) return true;
    if (this.surenSoru?.()) return true;
    if (passGeri(this)) return true;
    if (this.prefInfo?.active) {
      if (this.prefInfoClose) this.prefInfoClose();
      else popOut(this, this.prefInfo);
      this.prefInfo = null;
      return true;
    }
    if (this.settingsTop?.active && !this.settingsTop.getData('closing')) {
      popOut(this, this.settingsTop);
      this.settingsTop = null;
      return true;
    }
    if (this.friendsWin?.geri()) return true;
    if (this.settings && this.overlay === this.settings.c && this.overlay.active && this.settings.back()) return true; // alt sayfadan kutulara
    if (this.picker?.geri()) return true; // Online Maç: masalardan türlere
    if (!this.overlay) return false;
    popOut(this, this.overlay);
    this.overlay = null;
    this.clearSheetRefs();
    return true;
  }

  // ------------------------------------------------------------ ayarlar

  /** Ayarlar: aç/kapa kutuları, Hesap, Yardım, Hakkında (ui/settings.ts); buradaki pencereler ve akışlar bağlanır. */
  private showSettings() {
    this.overlay?.destroy();
    this.settings = openSettings(this, {
      giftCode: () => void this.enterGiftCode(),
      friendPrivacy: () => {
        this.settings?.close();
        this.openFriendsWin('add');
      },
      deleteAccount: () => this.confirmDeleteAccount(),
      signIn: () => void requireAccount(this),
      protect: () => void openProtect(),
      // N40: düşmüş oturumun uyarısı yeniden açılır
      droppedInfo: () => {
        if (this.droppedC?.active) return;
        this.settingsTop = this.droppedC = showSessionDropped(this, () => (this.droppedC = null));
      },
      howTo: () => this.showHowTo(),
      tutorial: () => this.showTutorialChoice(),
      experience: () => this.showExperience(true),
      tips: () => this.ustaMenu(),
      testTools: () => void this.openTestTools(),
      yapimciyaYaz: () => openDestekForm(this, () => this.confirmDeleteAccount()),
      gelenKutusu: (onYeni) => openGelenKutusu(this, onYeni),
      closed: () => (this.overlay = null),
    });
    this.overlay = this.settings.c;
  }
  private settings: SettingsWindow | null = null;
  /** Ayarlar'ın üstünde açılan pencere (hesap silme, deneyim, düşen oturum): geri tuşu önce onu kapatır. */
  private settingsTop: Phaser.GameObjects.Container | null = null;

  private async openTestTools() {
    if ((await unlockTesterTools(this)) !== 'ok') return;
    showTesterTools(this, () => this.refreshVideo(), {
      // kendine ceza (§50): menü yeniden açılır, kart gerçek akışla şeride dönüşür (§46)
      onPenalty: (pen) => {
        this.registry.set('leavePenalty', pen);
        this.scene.restart();
      },
      openExperience: () => this.showExperience(true),
      showWelcome: () => {
        this.settings?.close();
        this.karsila(true);
      },
    });
  }

  /** Hediye kodu gir: sunucu doğrular, ödül profile işlenir (test oyuncusu, KP…). */
  private async enterGiftCode() {
    const v = await promptText({ title: 'HEDİYE KODU', note: 'Sana verilen kodu yaz (büyük/küçük harf fark etmez).', placeholder: 'KUT-XXXX-XXXX', maxLength: 32, upper: true, okLabel: 'Kullan' });
    if (!v) return;
    const r = await redeemCode(v);
    if (!r.ok) {
      sfx.error();
      showNotice(this, 'warn', r.message);
      return;
    }
    const p = profile();
    if (r.reward.tester) {
      p.tester = true;
      // test oyuncusu olunca mevcut çıkış cezası ve ceza basamağı da kalkar
      p.leaves = { count: 0, last: 0, lockUntil: 0 };
    }
    // daha önce kullanılmış kod: yalnız kalıcı işaret (test oyuncusu) geri yüklenir, KP tekrar verilmez
    if (r.reward.kp && !r.already) p.kp += r.reward.kp;
    saveProfile();
    sfx.win();
    // menü yeniden çizilir (profil çipinde işaret), sonuç açılışta gösterilir
    if (r.mail) this.registry.set('giftMail', r.mail);
    this.registry.set('giftResult', r.already ? { ...r.reward, kp: 0, label: `${r.reward.label} (zaten kullanılmış, geri yüklendi)` } : r.reward);
    this.scene.restart();
  }

  /** Kod sonucu: test oyuncusu penceresi ya da kısa bildirim. */
  private showGiftResult(reward: { label: string; tester?: boolean; kp?: number }) {
    const mail = this.registry.get('giftMail') as string | undefined;
    this.registry.remove('giftMail');
    if (mail && !reward.tester) return this.showGiftInMail(reward.label, mail);
    if (mail) this.time.delayedCall(400, () => showNotice(this, 'success', 'Kodun KP hediyesi posta kutunda'));
    if (!reward.tester) {
      if (reward.kp) {
        releaseKp(this, reward.kp);
        showGain(this, { kp: reward.kp, xp: 0, badges: [] });
      }
      showNotice(this, 'success', `Kod kullanıldı: ${reward.label}`);
      return;
    }
    const c = this.add.container(0, 0).setDepth(1200);
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
    const W = 600;
    const H = 360;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 22, UI.panel, 0.99, UI.gold, 1);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'TEST OYUNCUSU'));
    c.add(this.add.image(GAME_W / 2, y0 + 92, icon('star')).setScale(0.7).setTint(0xffc845));
    c.add(
      txt(
        this,
        GAME_W / 2,
        y0 + 142,
        'Teşekkürler! Artık test oyuncususun.\nProfilinde "TEST" işareti görünür.\nMaçtan çıkma gibi durumlarda ceza almazsın;\nhataları ve fikirlerini bize iletmeyi unutma.',
        17,
        UI.cream,
        800,
        { align: 'center', lineSpacing: 6 },
      ).setOrigin(0.5, 0),
    );
    c.add(new Button(this, GAME_W / 2, y0 + H - 53, 220, 58, 'Harika!', () => popOut(this, c), UI.green, 20).setIcon(icon('check'), 24));
    popIn(this, c);
  }

  /** KP'li kod: hediye posta kutusuna düştü (N23); oradan "Al" ile alınır. */
  private showGiftInMail(label: string, mail: string) {
    const c = this.add.container(0, 0).setDepth(1200);
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
    const W = 600;
    const H = 320;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 22, UI.panel, 0.99, UI.gold, 1);
    c.add([g, header(this, GAME_W / 2, y0, 'KOD KULLANILDI'), zarfCiz(this, GAME_W / 2, y0 + 82, 70)]);
    c.add(txt(this, GAME_W / 2, y0 + 126, 'Hediyen posta kutunda', 24, '#ffffff', 900).setOrigin(0.5, 0));
    c.add(txt(this, GAME_W / 2, y0 + 166, label, 18, UI.goldHex, 900, { align: 'center', wordWrap: { width: W - 64 } }).setOrigin(0.5, 0));
    c.add(new Button(this, GAME_W / 2 - 140, y0 + H - 61, 256, 58, 'Sonra', () => popOut(this, c), UI.slate, 19));
    c.add(new Button(this, GAME_W / 2 + 140, y0 + H - 61, 256, 58, 'Posta kutusunu aç', () => popOut(this, c, () => this.openMail(mail)), UI.green, 19));
    popIn(this, c);
  }

  /** `?hesap=sil`: silme penceresi öbür açılış pencerelerinden önce, bir kez açılır; onay adımları aynıdır. */
  private silBaglantisi() {
    if (!silIstendi(location.search) || this.registry.get('silBaglantisi')) return;
    this.registry.set('silBaglantisi', true);
    const temizle = () => history.replaceState(history.state, '', silsizAdres(location.href));
    this.whenFree(300, () => {
      const adim = silAdimi(authStatus(), linkedProviders().length > 0, !!guestProgress());
      if (adim !== 'giris') {
        temizle();
        if (adim === 'onay') this.confirmDeleteAccount();
        else this.silinecekYok();
        return;
      }
      // giriş yapılırsa oyun yeniden yüklenir ve bağlantı bu kez onaya gelir; vazgeçilirse bağlantı biter
      if (!movedAway()) showNotice(this, 'info', 'Hesabı silmek için önce yeniden giriş yap');
      void requireAccount(this).then(() => authStatus() === 'signedOut' && temizle());
    });
  }

  /** Silme bağlantısı hiç oynanmamış bir tarayıcıda açıldı: silinmiş sanılmasın diye söylenir. */
  private silinecekYok() {
    const c = this.add.container(0, 0).setDepth(1100);
    this.settingsTop = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.65).setOrigin(0).setInteractive());
    const W = 680;
    const H = 330;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 22, UI.panel, 0.99, UI.stroke, 1);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'HESABI SİL', UI.red));
    c.add(
      txt(this, GAME_W / 2, y0 + 62, 'Burada oynanmış bir oyun görünmüyor.\nHesabını silmek için oyunu oynadığın\ntelefonda ya da tarayıcıda aç:\nAyarlar, Hesap, Hesabı sil.', 22, UI.cream, 800, {
        align: 'center',
        lineSpacing: 6,
      }).setOrigin(0.5, 0),
    );
    const kapat = () => popOut(this, c);
    c.add(
      new Button(this, GAME_W / 2 - 150, y0 + H - 56, 270, 64, 'Buradakini sil', () => {
        kapat();
        this.confirmDeleteAccount();
      }, UI.slate, 21),
    );
    c.add(new Button(this, GAME_W / 2 + 150, y0 + H - 56, 270, 64, 'Tamam', kapat, UI.green, 22));
    popIn(this, c);
  }

  /** Hesabı silme onayı: geri alınamaz, ne silineceği açıkça yazar. */
  private confirmDeleteAccount() {
    // oturumu kapanmış hesap silinemez: önce giriş
    if (authStatus() === 'signedOut') {
      if (!movedAway()) showNotice(this, 'info', 'Hesabı silmek için önce yeniden giriş yap');
      void requireAccount(this);
      return;
    }
    const c = this.add.container(0, 0).setDepth(1100);
    this.settingsTop = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.65).setOrigin(0).setInteractive());
    const W = 600;
    const H = 330;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 22, UI.panel, 0.99, UI.red, 1);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'HESABI SİL?', UI.red));
    c.add(
      txt(
        this,
        GAME_W / 2,
        y0 + 60,
        'Hesabın ve bulut yedeğin kalıcı olarak silinir.\nBu cihazdaki ilerlemen de (Küt Puanı, seviye, rozetler,\naçtığın görünümler, görevler) sıfırlanır.\n' + (GIZLILIK_YAYINDA ? 'Bize yazdığın mesajlar da silinir.\n' : '') + 'Bu işlem geri alınamaz.',
        17,
        UI.cream,
        800,
        { align: 'center', lineSpacing: 6 },
      ).setOrigin(0.5, 0),
    );
    const status = txt(this, GAME_W / 2, y0 + H - 114, '', 15, UI.redHex, 800, { align: 'center', wordWrap: { width: W - 64 } }).setOrigin(0.5);
    c.add(status);
    let working = false;
    // sunucu hesabı tanımadı: bu pencerenin yerine nedeni ve yolları yazan pencere gelir
    const silinemedi = () => {
      if (!this.scene.isActive()) return;
      popOut(this, c);
      this.settingsTop = showSilinemedi(this, () => this.confirmDeleteAccount());
    };
    c.add(
      new Button(this, GAME_W / 2 - 130, y0 + H - 54, 236, 58, 'Kalıcı Olarak Sil', async () => {
        if (working) return;
        // kayıtlı hesap: ad yerine parola (sunucu denetler). Yalnız Google ile kaydolanın parolası yok: ad yazılır
        if (authStatus() === 'registered' && loginName()) {
          working = true;
          const son = await deleteWithPassword();
          working = false;
          if (son === 'silindi') location.reload();
          else if (son === 'taninmadi') silinemedi();
          return;
        }
        // ikinci onay: oyuncu adını aynen yazmadan silinmez
        const name = profile().name;
        const typed = await promptText({
          title: 'SON ONAY',
          note: `Emin misin? Silmek için adını aynen yaz: ${name}`,
          placeholder: name,
          maxLength: NAME_MAX_TESTER,
          okLabel: 'Hesabı Sil',
          danger: true,
        });
        if (typed === null) return;
        if (typed.trim() !== name) {
          status.setColor(UI.redHex).setText('Ad eşleşmedi, hiçbir şey silinmedi.');
          return;
        }
        working = true;
        status.setColor(UI.muted).setText('Siliniyor…');
        const son = silSonucu(await deleteAccountWith());
        if (son === 'silindi') {
          // yeni oyuncu gibi baştan başla
          location.reload();
          return;
        }
        working = false;
        if (son === 'taninmadi') return silinemedi();
        if (!c.active) return; // beklerken vazgeçildi
        status.setColor(UI.redHex).setText(son.yazi);
      }, UI.red, 17),
    );
    c.add(new Button(this, GAME_W / 2 + 130, y0 + H - 54, 200, 58, 'Vazgeç', () => popOut(this, c), UI.slate, 18));
    popIn(this, c);
  }

  private async watchVideo() {
    if (netYok(this)) return;
    const amount = nextVideoReward();
    if (amount <= 0) {
      sfx.error();
      showNotice(this, 'info', 'Bugünkü video ödülleri bitti · yarın yenilenir');
      return;
    }
    const ok = await playRewardedVideo(this, `+${amount} ${KP}`);
    if (ok) showGain(this, grant(amount));
    this.refreshVideo();
    if (ok && videosLeft() > 0) showNotice(this, 'info', `Sıradaki video: +${nextVideoReward()} ${KP}`);
    else if (ok) showNotice(this, 'success', 'Günün son video ödülünü aldın · yarın yenilenir');
  }

  // ------------------------------------------------------------ başlık

  private buildHero() {
    // Logo: K-Ü-T basılı üç büyük okey taşı; arkada yan yatmış bir okey. Sırayla masaya "küt" diye iner.
    const cy = 148;
    const joker = this.add.image(GAME_W / 2 + 142, cy - 4, 'tile-joker').setScale(0.5).setAngle(16).setAlpha(0);
    this.tweens.add({ targets: joker, alpha: 1, angle: 20, duration: dur(400), delay: dur(480), ease: EASE.spring });
    const shadow = this.add.graphics();
    shadow.fillStyle(0x000000, 0.28);
    shadow.fillEllipse(GAME_W / 2, cy + 64, 300, 26);
    const full = !logoPlayed || !!this.registry.get('logoKut');
    logoPlayed = true;
    this.registry.remove('logoKut');
    if (!full) {
      // dönüş: okey yerinde, harfler birlikte hafifçe büyüyüp 6 px aşağıdan oturur (0,26 sn, ses yok, saydamlık yok)
      this.tweens.killTweensOf(joker);
      joker.setAlpha(1).setAngle(20);
    }
    ['logo-K', 'logo-Ü', 'logo-T'].forEach((k, i) => {
      const restY = cy + Math.abs(i - 1) * 6;
      const img = this.add
        .image(GAME_W / 2 + (i - 1) * 84, decorative() && full ? -120 : restY, k)
        .setScale(0.74)
        .setAngle((i - 1) * 5);
      if (!decorative()) return;
      if (!full) {
        img.setScale(0.74 * 0.95).setY(restY + 6);
        this.tweens.add({ targets: img, y: restY, scale: 0.74, duration: 260, ease: 'Cubic.easeOut' });
        this.tweens.add({ targets: img, y: '+=3', duration: 1800 + i * 150, delay: 600, yoyo: true, repeat: -1, ease: EASE.inOut });
        return;
      }
      this.tweens.add({
        targets: img,
        y: restY,
        duration: 380,
        delay: 120 + i * 110,
        ease: 'Bounce.easeOut',
        onStart: () => this.time.delayedCall(230, () => sfx.tok()),
      });
      this.tweens.add({ targets: img, y: '+=3', duration: 1800 + i * 150, delay: 1100, yoyo: true, repeat: -1, ease: EASE.inOut });
    });
    // alt başlık: küçük turkuaz şerit
    const sub = this.add.container(GAME_W / 2, 236);
    const sg = this.add.graphics();
    sg.fillStyle(0x06191b, 0.9);
    sg.fillRoundedRect(-118, -17, 236, 34, 17);
    sg.lineStyle(2, UI.stroke, 0.8);
    sg.strokeRoundedRect(-118, -17, 236, 34, 17);
    sg.fillStyle(UI.gold, 1);
    star8(sg, -100, 0, 5);
    star8(sg, 100, 0, 5);
    sub.add([sg, txt(this, 0, 1, 'KURAL OKEY', 17, UI.cream, 900, { letterSpacing: 5 } as Phaser.Types.GameObjects.Text.TextStyle).setOrigin(0.5)]);
    this.enter([sub], this.giris.sub, 10);
  }

  // ------------------------------------------------------------ oyna: mod + kural sırası + büyük buton

  private segSolo: Button | null = null;
  private segTeam: Button | null = null;
  private segShort: Button | null = null;
  private segFull: Button | null = null;
  private segSpecial: Button | null = null;
  private lastLength: GameLength = 'full';
  private hintInfo: Button | null = null;

  /**
   * Ana ekranın ortası: büyük "Botlarla Oyna" butonu + son seçimlerin özeti. Seçenekler
   * (tekli/takım · uzunluk · kural sırası) butona basınca açılan alt sayfada (C3).
   * Faz 4'te ortaya online maç bulma butonu gelecek; bu buton onun yanına geçer.
   */
  private buildPlayArea() {
    // ortada online maç bulma (C1); botlarla oyun hemen altında (C3)
    // birincil: online (büyük) · ikincil: botlarla (küçük, altında; seçenekleri alt sayfada)
    this.onlineLookKey = '';
    this.netFaded = false;
    this.lockStrip = null;
    this.lockCardDue = false;
    // şerit açılışın grab/enter'ına girmesin: oyna alanıyla birlikte, kendi solmasıyla gelir
    this.stripHold = true;
    this.time.delayedCall(decorative() ? this.giris.play + this.giris.ms : 0, () => {
      this.stripHold = false;
      this.renderOnline();
    });
    // sahne yeniden açıldı: önceki aramanın efekt başvuruları bırakılır
    this.onlinePulse = null;
    this.searchOn = false;
    this.searchFx = [];
    this.searchState = null;
    this.onlineBtn = new Button(this, GAME_W / 2, 336, 400, 96, 'ONLINE OYNA', () => this.onlineTap(), UI.green, 34).setIcon(icon('globe'), 40);
    this.onlineSub = txt(this, GAME_W / 2, 278, '', 16, UI.cream, 900).setOrigin(0.5);
    this.botsBtn = new Button(this, GAME_W / 2, 428, 240, 50, 'Botlarla Oyna', () => this.botsTap(), UI.blue, 18).setIcon(icon('play'), 20);
    this.quickSub = txt(this, GAME_W / 2, 460, '', 15, UI.muted, 800).setOrigin(0.5, 0);
    // internetsiz görünüm (K36): düğmenin üstündeki satır ve KP'nin nereye gittiği; bağlantı varken gizli
    const line = txt(this, 0, 271, 'İnternet yok · botlarla oynayabilirsin', 17, UI.goldHex, 900).setOrigin(0, 0.5).setStroke('#06191b', 4);
    line.setX(GAME_W / 2 - (line.width + 32) / 2 + 32);
    this.netLine = [line, wifiYok(this, line.x - 20, 270, 0.62)];
    this.netKp = txt(this, GAME_W / 2, 484, 'KP ödülün internet gelince posta kutuna düşer', 15, UI.cream, 800).setOrigin(0.5, 0);
    for (const o of [...this.netLine, this.netKp]) o.setVisible(false);
    this.unsubQueue?.();
    this.unsubQueue = matchQueue.on((e) => this.onQueueEvent(e));
    this.events.once('shutdown', () => {
      this.unsubQueue?.();
      this.unsubQueue = null;
    });
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.renderOnline() });
    this.renderOnline();
    // maç sonunda "Yeniden ara"ya basıldıysa: aynı tür ve masayla arama başlar
    const tekrar = this.registry.get(TEKRAR_KEY) as Tekrar | undefined;
    this.tekrarGeldi = !!tekrar;
    if (tekrar) {
      this.registry.remove(TEKRAR_KEY);
      this.whenFree(400, () => this.onlineTap(tekrar));
    }
    // ilk elde biri çıkıp maç bozulduysa: otomatik sıraya dön
    if (this.registry.get('requeue')) {
      this.registry.remove('requeue');
      this.time.delayedCall(400, async () => {
        // maç bozuldu: son seçilen türle doğrudan sıraya dön (pencere açılmaz)
        const tbl = await donulecekMasa(load('kut-online-table'), () => profile().kp);
        if (!this.sys.isActive()) return;
        if (matchQueue.active || onlineLockLeft() > 0) return this.renderOnline();
        const p = profile();
        const pref = (load('kut-online-pref') as MatchPref) || 'short';
        matchQueue.join({ name: p.name, avatar: p.avatar, color: p.color, card: playerCard() }, PREF_INFO[pref] ? pref : 'short', tbl);
        this.renderOnline();
      });
    }
  }

  // ------------------------------------------------------------ online maç bulma

  private onlineBtn!: Button;
  private onlineSub!: Phaser.GameObjects.Text;
  private botsBtn!: Button;
  private netLine: (Phaser.GameObjects.Text | Phaser.GameObjects.Graphics)[] = [];
  private netKp!: Phaser.GameObjects.Text;
  /** İnternet isteyen öbür düğmelerin (Arkadaşla kartı, Arkadaşlar sekmesi) soluk / bugünkü görünümü. */
  private netPaint: ((off: boolean) => void)[] = [];
  /** ONLINE OYNA şu an soluk mu (saydamlık yalnız değişince yazılır: açılış animasyonu bölünmesin). */
  private netFaded = false;

  /** İnternet gitti / geldi: her şey yerinde kalır, internet isteyenler solar ya da eski hâline döner. */
  private paintNet() {
    const off = isOffline();
    this.netPaint.forEach((f) => f(off));
    this.refreshVideo();
    this.renderOnline();
  }
  /** Çıkış cezası sayacı: ONLINE OYNA'nın üstünde şerit (§46 A). */
  private lockStrip: TimedStrip | null = null;
  /** Ceza kartı birazdan gelecek (menüye maçtan dönüldü): şerit kartın dönüşümüyle gelsin, ayrıca açılmasın. */
  private lockCardDue = false;
  /** Menü açılışı sürüyor: şerit oyna alanıyla birlikte gelsin. */
  private stripHold = false;
  private unsubQueue: (() => void) | null = null;
  private waiting = 0;
  private onlinePulse: Phaser.Tweens.Tween | null = null;
  /** Arama ışıltısı çizili mi ("Animasyon: az" kipinde döngü olmadığı için tween'den ayrı tutulur). */
  private searchOn = false;
  private matchBox: Phaser.GameObjects.Container | null = null;
  /** Parmak basılıyken gelen maç güncellemesi: kalkınca çizilir. */
  private matchBekle: Phaser.Time.TimerEvent | null = null;

  /**
   * Giriş sistemi açıksa çevrimiçi işten önce hesap ister; hazır olunca `go` sürer. Kapalıyken (bugün) ve kayıtlı
   * oyuncuda hiçbir şey yapmaz: false döner, çağıran yoluna devam eder.
   */
  private askAccount(go: () => void): boolean {
    if (canPlayOnline()) return false;
    void requireAccount(this).then((ok) => {
      if (!this.sys.isActive()) return;
      this.paintName();
      if (ok) go();
    });
    return true;
  }

  /** Açılış penceresi (hoş geldin / hesabını tamamla): bu cihazda bir kez, öbür açılış pencereleriyle sırayla. */
  private watchLogin() {
    const nickDue = () => nickRight() === 'needed' && !this.registry.get('nickAsked');
    const ask = () => {
      this.paintName();
      if (!(firstGateDue() || nickDue()) || this.gateQueued) return;
      this.gateQueued = true;
      this.whenFree(500, () => {
        this.gateQueued = false;
        if (firstGateDue()) {
          this.accountShown = true; // misafir uyarısı hemen ardından çıkmasın
          return void firstGate(this).then(() => this.sys.isActive() && this.paintName());
        }
        if (!nickDue()) return;
        this.registry.set('nickAsked', true);
        void firstNick().then(() => this.sys.isActive() && this.paintName());
      });
    };
    this.gateQueued = false;
    ask();
    const off = onAuthState(() => this.sys.isActive() && ask());
    this.events.once('shutdown', off);
  }
  private gateQueued = false;

  /** Bu menü dönüşünde hesap penceresi (açılış, misafir uyarısı ya da Seviye 5) çıktı: ikincisi sonraki dönüşe kalır. */
  private accountShown = false;

  /** Misafirin son online maç hakkı kaldı: menüde bir kez. */
  private watchGuest() {
    this.accountShown = false;
    let queued = false;
    const ask = () => {
      if (queued || this.accountShown || !guestWarnDue()) return;
      queued = true;
      this.whenFree(1200, () => {
        queued = false;
        if (this.cameras.main.fadeEffect.isRunning || matchQueue.active) return void this.time.delayedCall(3000, ask);
        if (this.accountShown || !guestWarnDue()) return;
        this.accountShown = true;
        void guestGate(this, 'warn').then(() => this.sys.isActive() && this.paintName());
      });
    };
    ask();
    const off = onAuthState(() => this.sys.isActive() && ask());
    this.events.once('shutdown', off);
  }

  /** Misafir hakkı bitti: kayıt penceresi; botlar ve arkadaş odası oradan da açılır. */
  private guestOver() {
    void guestGate(this, 'over').then((r) => {
      if (!this.sys.isActive()) return;
      this.paintName();
      if (r === 'ok') this.onlineTap();
      else if (r === 'friends') this.friendsTap();
      else if (r === 'bots') this.botsTap();
    });
  }

  /** Misafire bir kez "ilerlemeni koru": açılış pencereleri bitince, yalnız menüde. Oturumda en çok bir kez açılır. */
  private watchProtect() {
    let queued = false;
    const ask = () => {
      // misafir uyarısıyla çakışırsa yalnız uyarı çıkar, bu soru sonraki menü dönüşüne kalır
      if (queued || this.accountShown || guestWarnDue() || this.registry.get('koruAcildi') || !protectDue()) return;
      queued = true;
      this.whenFree(2000, () => {
        queued = false;
        // masaya geçiliyor ya da maç aranıyor: araya girilmez
        if (this.cameras.main.fadeEffect.isRunning || matchQueue.active) return void this.time.delayedCall(3000, ask);
        if (this.accountShown || guestWarnDue() || !protectDue()) return;
        this.accountShown = true;
        this.registry.set('koruAcildi', true);
        void askProtect();
      });
    };
    ask();
    const off = onAuthState(() => this.sys.isActive() && ask());
    this.events.once('shutdown', off);
  }

  /** `tekrar`: maç sonundaki "Yeniden ara"; denetimler aynı, pencere açılmadan aynı tür ve masayla aranır. */
  private onlineTap(tekrar?: Tekrar) {
    if (tekrar && matchQueue.active) return;
    if (!connection.available) {
      showNotice(this, 'info', 'Online oyun şu an kapalı');
      return;
    }
    if (!matchQueue.active && netYok(this)) return; // süren arama internetsizken de iptal edilebilir
    const left = onlineLockLeft();
    if (left > 0) {
      // §46: şerit sallanır ve ceza ayrıntısı bugünkü gibi açılır
      this.lockStrip?.shake();
      return this.showPenalty();
    }
    if (matchQueue.active) {
      matchQueue.stop();
      sfx.select();
    } else {
      // güncelleme varken yeni maç eski sürümle aranmaz: önce güncellenir (§36 B5)
      if (this.updateFirst()) return;
      if (this.askAccount(() => this.onlineTap(tekrar))) return;
      if (guestMatches()?.left === 0) return this.guestOver();
      if (tekrar) return void this.tekrarAra(tekrar);
      // önce ne oynamak istediğini seç, sonra ara
      return this.showOnlinePicker();
    }
    this.renderOnline();
  }

  /** Aynı tür ve masayla arar; masa artık seçilemiyorsa (KP yetmiyor, kilitli, sunucuda yok) masa seçimi açılır. */
  private async tekrarAra({ pref, table }: Tekrar) {
    if (ekMasaMi(table)) await masalariOgren(); // sayfa yenilendiyse ek masalar henüz bilinmiyor olabilir
    if (!this.sys.isActive() || matchQueue.active) return;
    if (this.modalOpen()) return this.whenFree(250, () => this.onlineTap({ pref, table })); // o arada açılan pencere kapanınca
    const t = masalar().find((m) => m.id === table);
    if (t && t.fee <= profile().kp && masaKilidi(table).open) return this.yeniMac(() => this.aramaBaslat(pref, table));
    this.showOnlinePicker({ pref, table, adim: 'masa', secti: true }, true);
  }

  /** Menüdeki "Süren oyunun var" kartı (çağrı kartının yerinde; çağrı gelince o ekranın üstüne geçer). */
  private suren: SurenIzle | null = null;
  private surenSoru: (() => boolean) | null = null;

  /** Süren oyun varsa önce sorulur. */
  private yeniMac(ara: () => void) {
    this.surenSoru = yeniMactanOnce(this, 1120, { yazi: 'Yeni maç ara', bas: ara }, () => this.surenDon());
  }

  private surenDon() {
    if (!connection.surenDon()) return;
    if (matchQueue.active) matchQueue.stop();
    this.scene.start('lobby', {});
  }

  /** Sıraya girer; seçim cihazda saklanır. */
  private aramaBaslat(pref: MatchPref, table: MasaId) {
    save('kut-online-pref', pref);
    save('kut-online-table', table);
    const p = profile();
    this.waiting = 0;
    matchQueue.join({ name: p.name, avatar: p.avatar, color: p.color, card: playerCard() }, pref, table);
    haptic(HAPTIC.light);
    this.renderOnline();
  }

  /**
   * Online maç seçimi, iki adım: tür (Kısa · Tam · Sadece Elden Bitme · Sadece Çift Eli) → masa ve Maç Ara. `sec`: pencere bu
   * seçimle açılır; `yeni` değilse açık pencere yerinde yenilenir.
   */
  private showOnlinePicker(sec?: Secim, yeni = !sec) {
    this.overlay?.destroy();
    const c = this.add.container(0, 0).setDepth(1000);
    this.overlay = c;
    const close = () => {
      popOut(this, this.prefInfo);
      this.prefInfo = null;
      this.prefInfoClose = null;
      popOut(this, c);
      this.overlay = null;
      this.picker = null;
    };
    c.once('destroy', () => this.picker === pencere && (this.picker = null));
    const kp = profile().kp;
    const son = load('kut-online-pref') as MatchPref | null;
    const secti = !!son && !!PREF_INFO[son];
    // masa: giriş ücreti; pot (girişlerin toplamı) en iyi dereceyi alanın
    let table: MasaId = sec?.table ?? ((load('kut-online-table') as MasaId) || 'caylak');
    if (!masalar().some((t) => t.id === table) || tableFee(table) > kp || !masaKilidi(table).open) table = 'caylak';
    const pencere = onlineMacCiz(this, c, {
      turler: (['short', 'full', 'elden', 'cift'] as const).map((id) => ({ id, ...PREF_INFO[id] })),
      pref: secti ? son : 'short',
      adim: 'tur',
      secti,
      ...sec,
      table,
      masalar: masalar(),
      kp,
      close,
      bilgi: (p) => this.showPrefInfo(p),
      kilitli: (t) => this.showTableLock(t),
      kpAz: (eksik, pencere) => showNotice(this, 'warn', `${fmt(eksik)} ${KP} daha gerekli`, { pencere }),
      ara: (pr, tb) => {
        if (netYok(this)) return;
        if (tableFee(tb) > profile().kp) {
          showNotice(this, 'warn', 'Bu masa için KP yetmiyor');
          return;
        }
        this.yeniMac(() => {
          close();
          this.aramaBaslat(pr, tb);
        });
      },
    });
    this.picker = pencere;
    if (yeni) {
      popIn(this, c);
      this.masalariSor(); // açılışta sunucuya ulaşılamadıysa
    }
    ustaIpucu(this, 'mac', { kap: c, gecerli: () => pencere.secim().adim === 'tur' });
  }

  /** Açık Online Maç penceresi; yoksa null. */
  private picker: OnlineMacPenceresi | null = null;

  /** Açık Online Maç penceresi yerinde yenilenir (adım, seçim ve kaydırma korunur). */
  private pickerYenile() {
    if (this.overlay && this.picker) this.showOnlinePicker(this.picker.secim());
  }

  /** Sunucunun açtığı masaları öğrenir; liste değiştiyse açık pencere yenilenir, yeni açılan masa kutlanır. */
  private masalariSor() {
    void masalariOgren().then((degisti) => {
      if (!degisti || !this.sys.isActive()) return;
      this.pickerYenile();
      this.yeniMasaBak();
    });
  }

  /** Kilitli masanın açıklaması (seçim penceresinin üstünde ya da tek başına). */
  private showTableLock(table: MasaId) {
    popOut(this, this.prefInfo);
    const w = kilitPenceresi(this, table, masaKilidi(table), 1100, () => {
      if (this.prefInfo !== w.c) return;
      this.prefInfo = null;
      this.prefInfoClose = null;
    });
    this.prefInfo = w.c;
    this.prefInfoClose = w.close;
  }

  /** Yeni açılan masa: menüdeki öbür pencereler kapanınca bir kez kutlanır. */
  private yeniMasaBak() {
    if (!yeniMasa()) return;
    this.whenFree(700, () => {
      const t = yeniMasa(true);
      if (!t) return;
      haptic(HAPTIC.medium);
      sfx.win();
      const w = yeniMasaPenceresi(this, t, 1000, () => this.overlay === w.c && (this.overlay = null), () => connection.available && this.onlineTap());
      this.overlay = w.c;
    });
  }

  private watchTables() {
    this.yeniMasaBak();
    this.masalariSor();
    const off = onOnlineProgress(() => {
      if (!this.sys.isActive()) return;
      this.pickerYenile(); // sayılar pencere açıkken değişti
      this.yeniMasaBak();
    });
    this.events.once('shutdown', off);
  }

  /**
   * Online tür bilgisi (§53): o türde oynanacak eller sırasıyla. Liste odanın açıldığı ayardan
   * (prefGameOptions → fixedOrder / SHORT_ORDER / FULL_ORDER) ve kural kartının kaynağından (CONTRACTS) üretilir.
   * Pencere ortak (ui/handsInfo); seçim penceresinin içeriği bilgi açıkken söner.
   */
  private showPrefInfo(pref: MatchPref) {
    const info = PREF_INFO[pref];
    this.openHandsInfo({ title: info.name, list: turElleri(pref), time: info.time });
  }

  /** Ortak "oynanacak eller" penceresi açık seçim penceresinin (online / botlar) üstünde (§54 K2). */
  private openHandsInfo(o: { title: string; list: readonly number[] | null; customs?: readonly CustomContract[]; rounds?: number; time: string }) {
    popOut(this, this.prefInfo);
    const h = showHandsInfo(this, {
      ...o,
      depth: 1100,
      under: this.overlay,
      onClose: () => {
        if (this.prefInfo === h.c) {
          this.prefInfo = null;
          this.prefInfoClose = null;
        }
      },
    });
    this.prefInfo = h.c;
    this.prefInfoClose = h.close;
  }

  /** Botlarla Oyna "i" (§54 K2): seçili uzunluk ve sıraya göre eller; rastgelede çekilme oranları. */
  private showBotHandsInfo() {
    const own = this.ownOrder();
    if (own.customOrder) return this.openHandsInfo({ title: OWN_HANDS_NAME, list: own.customOrder, customs: own.customContracts, time: `~${estimateMinutes(own.customOrder.length)} dk` });
    const len = this.lastLength;
    const random = this.ruleOrder === 'random' && len === 'short';
    const lenName = len === 'short' ? 'Kısa' : len === 'special' ? 'Özel Eller' : 'Tam';
    const mins = len === 'short' ? 15 : len === 'special' ? 12 : 50;
    const list = len === 'short' ? SHORT_ORDER : len === 'special' ? SPECIAL_ORDER : FULL_ORDER;
    this.openHandsInfo({ title: `${lenName} · ${random ? 'Rastgele' : 'Sıralı'}`, list: random ? null : list, rounds: roundsFor(len), time: `~${mins} dk` });
  }

  /** Online butonu: boşta · sırada (sayaç) · cezalı (geri sayım) (C1, C7). */
  private renderOnline() {
    if (!this.onlineBtn?.active) return;
    const left = onlineLockLeft();
    const off = isOffline() && !matchQueue.active;
    const mmss = (ms: number) => {
      const t = Math.max(0, Math.ceil(ms / 1000));
      return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    };
    let sub = 'Online masada oyna · türü sen seç';
    if (off) {
      this.onlineBtn.setLabel('ONLINE OYNA');
      this.onlineLook('globe', NET_GRI);
      if (left > 0 && !this.lockStrip?.active && !this.lockCardDue && !this.stripHold) this.showLockStrip(null);
    } else if (left > 0) {
      // geri sayım düğmenin üstündeki şeritte (§46 A); düğme kilitli görünür, alt yazı şerit sürerken gizli
      this.onlineBtn.setLabel('ONLINE OYNA');
      this.onlineLook('lock', UI.slate);
      sub = 'Maçtan çıkış cezası · ayrıntı için dokun';
      if (!this.lockStrip?.active && !this.lockCardDue && !this.stripHold) this.showLockStrip(null);
    } else if (matchQueue.active) {
      this.onlineBtn.setLabel(`ARANIYOR ${mmss(Date.now() - matchQueue.since)}`);
      this.onlineLook('globe', UI.amber);
      const wait = Date.now() - matchQueue.since;
      const kind = `${PREF_INFO[matchQueue.pref]?.name ?? 'Maç'} · ${tableName(matchQueue.table)}`;
      sub = this.waiting > 1 ? `${kind} · sırada ${this.waiting} kişi · iptal için dokun` : wait > 60_000 ? `${kind} · şu an az oyuncu var · istersen botlarla oyna` : `${kind} aranıyor · iptal için dokun`;
    } else {
      this.onlineBtn.setLabel('ONLINE OYNA');
      this.onlineLook('globe', UI.green);
    }
    const strip = left > 0 && (!!this.lockStrip?.active || this.stripHold);
    this.onlineSub.setText(sub).setVisible(!off && !strip);
    if (off !== this.netFaded) this.onlineBtn.setAlpha(off ? NET_SOLUK : 1);
    this.netFaded = off;
    this.botsBtn.setColor(off ? UI.green : UI.blue);
    for (const o of this.netLine) o.setVisible(off && !strip);
    this.netKp.setVisible(off && !this.davet?.kart?.active && !this.suren?.kart?.active); // çağrı ve süren oyun kartları aynı bantta
    const searching = matchQueue.active && left <= 0;
    this.onlineSub.setY(searching ? 264 : 278); // aranırken düğmenin ışık çerçevesi (üst çizgisi 280) yazıdan geçmesin
    if (searching && !this.searchOn) this.startSearchGlow();
    else if (!searching && this.searchOn) this.stopSearchGlow();
  }

  /** Aranırken: butonun çevresinde parıldayan çerçeve + üstünden geçen ışık; düğmenin boyu değişmez. */
  private searchFx: Phaser.GameObjects.GameObject[] = [];
  private searchState: { a: number; t: number } | null = null;
  private startSearchGlow() {
    this.searchOn = true;
    const b = this.onlineBtn;
    const w = b.width + 16;
    const h = b.height + 16;
    const frame = this.add.graphics().setDepth(b.depth + 1); // arka plan görselinin üstünde kalsın
    const live = decorative();
    const state = { a: live ? 0.35 : 1, t: 0 };
    this.searchState = state;
    const draw = () => {
      frame.clear();
      frame.lineStyle(10, UI.gold, state.a * 0.25);
      frame.strokeRoundedRect(b.x - w / 2 - 4, b.y - h / 2 - 4, w + 8, h + 8, 30);
      frame.lineStyle(3, 0xfff1b0, state.a);
      frame.strokeRoundedRect(b.x - w / 2, b.y - h / 2, w, h, 26);
      // çerçevenin üstünde dolaşan parlak nokta ("Animasyon: az": nokta yok, çerçeve sabit ve tam parlak)
      if (!live) return;
      const per = 2 * (w + h);
      let d = (state.t % 1) * per;
      let px: number;
      let py: number;
      if (d < w) [px, py] = [b.x - w / 2 + d, b.y - h / 2];
      else if ((d -= w) < h) [px, py] = [b.x + w / 2, b.y - h / 2 + d];
      else if ((d -= h) < w) [px, py] = [b.x + w / 2 - d, b.y + h / 2];
      else [px, py] = [b.x - w / 2, b.y + h / 2 - (d - w)];
      frame.fillStyle(0xffffff, 0.9);
      frame.fillCircle(px, py, 4);
      frame.fillStyle(UI.gold, 0.35);
      frame.fillCircle(px, py, 9);
    };
    draw();
    this.searchFx = [frame];
    if (!live) return; // sonsuz döngü yok: çerçeve sabit
    this.onlinePulse = this.tweens.add({ targets: state, a: 1, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onUpdate: draw });
    this.tweens.add({ targets: state, t: 1, duration: 2400, repeat: -1, onUpdate: draw });
  }

  private stopSearchGlow() {
    this.searchOn = false;
    this.onlinePulse?.remove();
    this.onlinePulse = null;
    if (this.searchState) this.tweens.killTweensOf(this.searchState);
    this.searchState = null;
    this.tweens.killTweensOf(this.onlineBtn);
    this.onlineBtn.setScale(1);
    this.searchFx.forEach((o) => o.destroy());
    this.searchFx = [];
  }

  private onlineLookKey = '';

  /** Buton rengi/ikonu yalnız durum değişince yenilenir (saniyelik sayaç yazıyı günceller). */
  private onlineLook(ic: IconName, color: number) {
    const key = ic + color;
    if (key === this.onlineLookKey) return;
    this.onlineLookKey = key;
    this.onlineBtn.setColor(color).setIcon(icon(ic), 40);
  }

  private onQueueEvent(e: QueueEvent) {
    if ('kind' in e) {
      if (e.kind === 'queued') this.waiting = e.waiting;
      else if (e.kind === 'reconnecting') this.closeMatchBox(); // sıraya kendiliğinden yeniden girilir
      else if (e.kind === 'closed') {
        this.closeMatchBox();
        showNotice(this, 'warn', 'Sunucuya bağlanılamadı · biraz sonra yeniden dene');
      }
      this.renderOnline();
      return;
    }
    if (e.t === 'match') this.showMatchFound(e.seats, e.you, e.msLeft);
    else if (e.t === 'matchFailed') {
      this.closeMatchBox();
      // sunucu kayıt istedi (durum burada henüz bilinmiyorken basıldı): uyarı yerine "hesabını tamamla"
      if (e.reason === 'kayit' && e.misafir) {
        // misafir hakkı bitti (sayı burada eskiydi)
        if (guestMatches()?.left === 0) this.guestOver();
        else showNotice(this, 'warn', e.message);
      } else if (e.reason === 'kayit') void accountAsked(this, e.message).then((ok) => ok && this.sys.isActive() && this.onlineTap());
      else if (e.reason === 'kilit' && !masaKilidi(e.table).open) this.showTableLock(e.table);
      else showNotice(this, e.requeued ? 'info' : 'warn', e.message);
      this.renderOnline();
    } else if (e.t === 'matchReady') {
      matchQueue.stop();
      this.closeMatchBox();
      haptic(HAPTIC.medium);
      sfx.win();
      this.cameras.main.fadeOut(fadeDur(200), 7, 29, 21);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('lobby', { match: { code: e.code, ticket: e.ticket } }));
    }
  }

  /** fade: kapanış sönerek (§48); yeniden çizimde eskisi hemen kalkar. */
  private closeMatchBox(fade = true) {
    this.matchBekle?.remove(false);
    this.matchBekle = null;
    if (fade) popOut(this, this.matchBox);
    else this.matchBox?.destroy();
    this.matchBox = null;
  }

  /** Maç bulundu: 4 koltuk, Kabul / Reddet ve süre çubuğu (C2). Aynı maç güncellenirse yeniden çizilir. */
  private showMatchFound(seats: MatchSeat[], you: number, msLeft: number) {
    const fresh = !this.matchBox;
    // başkası kabul edince kart baştan kurulur: o anda "Kabul Et"e basılıysa dokunuş boşa gitmesin
    if (!fresh && this.input.manager.pointers.some((p) => p.isDown)) {
      this.matchBekle?.remove(false);
      this.matchBekle = this.time.delayedCall(80, () => this.showMatchFound(seats, you, msLeft - 80));
      return;
    }
    this.closeMatchBox(false);
    const c = this.add.container(0, 0).setDepth(1500);
    this.matchBox = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.7).setOrigin(0).setInteractive());
    const W = 820;
    const H = 400;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 24, UI.panel, 0.99, UI.gold, 1);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'MAÇ BULUNDU!'));
    c.add(txt(this, GAME_W / 2, y0 + 56, `${PREF_INFO[matchQueue.pref]?.name ?? 'Maç'} · ${tableName(matchQueue.table)}`, 22, UI.cream, 900).setOrigin(0.5));
    seats.forEach((s, i) => {
      const x = GAME_W / 2 + (i - 1.5) * 190;
      const y = y0 + 140;
      const av = this.add.graphics();
      c.add(av);
      c.add(avatar(this, av, x, y, 42, s.bot ? 0x4a4f57 : s.color ?? 0x3b8fe6, s.avatar ?? s.name.slice(0, 1)));
      c.add(fitName(txt(this, x, y + 58, '', 18, i === you ? UI.goldHex : '#ffffff', 900).setOrigin(0.5, 0), i === you ? `${s.name} (sen)` : s.name, 180, 18));
      const tag = s.bot ? 'Bot oynar' : s.accepted ? 'Hazır ✓' : 'Bekleniyor…';
      c.add(txt(this, x, y + 84, tag, 15, s.accepted ? UI.greenHex : UI.muted, 800).setOrigin(0.5, 0));
    });
    const mine = seats[you]?.accepted;
    if (mine) {
      c.add(txt(this, GAME_W / 2, y0 + H - 70, 'Diğer oyuncular bekleniyor…', 20, UI.cream, 900).setOrigin(0.5));
    } else {
      c.add(
        new Button(this, GAME_W / 2 - 130, y0 + H - 74, 230, 64, 'Kabul Et', () => {
          matchQueue.accept();
          haptic(HAPTIC.medium);
        }, UI.green, 22).setIcon(icon('check'), 26),
      );
      c.add(
        new Button(this, GAME_W / 2 + 130, y0 + H - 74, 200, 64, 'Reddet', () => {
          matchQueue.decline();
          this.closeMatchBox();
        }, UI.red, 20),
      );
    }
    // süre çubuğu
    const bar = this.add.graphics();
    c.add(bar);
    const prog = { v: 1 };
    const total = Math.max(1, msLeft);
    const draw = () => {
      bar.clear();
      bar.fillStyle(0xffffff, 0.12);
      bar.fillRoundedRect(x0 + 40, y0 + H - 26, W - 80, 8, 4);
      bar.fillStyle(prog.v > 0.3 ? UI.gold : UI.red, 1);
      bar.fillRoundedRect(x0 + 40, y0 + H - 26, (W - 80) * prog.v, 8, 4);
    };
    draw();
    this.tweens.add({ targets: prog, v: 0, duration: total, onUpdate: draw });
    if (fresh) {
      sfx.pop();
      haptic(HAPTIC.strong);
      popIn(this, c);
    }
  }

  /**
   * Çıkış cezası sayacı (§46 A): ONLINE OYNA'nın üstünde, "KURAL OKEY" etiketinin (alt kenar 253) altında
   * 300×44 şerit; düğmenin üst kenarına (288) 14 birim biner. Yazı 26 px (812×375'te ≈ 13,5 CSS px).
   * card: önce ceza kartı, sonra dönüşüm; null: doğrudan şerit.
   */
  private showLockStrip(card: { kind: 'penalty'; text: string; amount: string } | null) {
    this.lockStrip?.destroy();
    const mmss = (ms: number) => {
      const t = Math.max(0, Math.ceil(ms / 1000));
      return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    };
    this.lockStrip = new TimedStrip(this, {
      left: () => onlineLockLeft(),
      rect: { x: GAME_W / 2, y: 280, w: 300, h: 44 },
      label: (ms) => `Online · ${mmss(ms)}`,
      icon: icon('lock'),
      fontSize: 26,
      card: card ?? undefined,
      onTap: () => this.onlineTap(),
      onEnd: () => {
        this.lockStrip = null;
        this.renderOnline();
      },
    });
    this.renderOnline();
  }

  /** Ceza ayrıntısı: kalan süre ve neden (C7). */
  private showPenalty() {
    sfx.error();
    showNotice(this, 'penalty', `Maçtan çıktığın için ${dkSn(onlineLockLeft())} online oyuna giremezsin · botlarla oynayabilirsin`);
  }

  /** Botlarla Oyna alt sayfası: üç seçici, kısa açıklama ve Başla. */
  private showBotSheet() {
    this.overlay?.destroy();
    const c = this.add.container(0, 0).setDepth(1000);
    this.overlay = c;
    const close = () => {
      if (this.overlay === c) this.overlay = null;
      this.clearSheetRefs();
      // karartma yerinde söner, pencere aşağı süzülür (§48)
      sheetOut(this, c, 60);
    };
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
    dim.on('pointerdown', close);
    c.add(dim);
    const W = 820;
    const H = 476;
    const x0 = GAME_W / 2 - W / 2;
    // ekranın ortasında (alt kenara yakın dokunuş iPhone'da ana ekran hareketini tetiklemesin)
    const y0 = GAME_H / 2 - H / 2 - 12;
    // sayfanın kendisine dokunmak kapatmasın
    c.add(this.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive());
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 26, UI.panel, 0.99, UI.stroke, 1);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'BOTLARLA OYNA'));
    c.add(new Button(this, x0 + W - 10, y0 + 10, 46, 46, '', close, UI.red).setIcon(icon('close'), 22).setHitSize(88, 88));

    const inner = W - 236;
    const row = (y: number, label: string) => {
      c.add(txt(this, x0 + 36, y, label, 17, UI.muted, 900).setOrigin(0, 0.5));
      const gg = this.add.graphics();
      gg.fillStyle(0x06191b, 0.75);
      gg.fillRoundedRect(x0 + 200, y - 33, inner, 66, 24);
      c.add(gg);
    };
    const bw = 182;
    const seg = (y: number, i: number, n: number, label: string, ic: IconName, fn: () => void) => {
      const cx = x0 + 200 + inner / 2 + (i - (n - 1) / 2) * (bw + 8);
      const b = new Button(this, cx, y, bw, 52, label, fn, UI.slate, 18).setIcon(icon(ic), 22);
      c.add(b);
      return b;
    };
    const y1 = y0 + 88;
    const y2 = y1 + 84;
    const y3 = y2 + 84;
    row(y1, 'Oyuncular');
    this.segSolo = seg(y1, 0, 2, 'Tekli', 'user', () => this.setMode('solo'));
    this.segTeam = seg(y1, 1, 2, 'Eşli', 'team', () => this.setMode('team'));
    row(y2, 'Uzunluk');
    // §54 K2: etiket sütununda "i" (dokunma 86×86: etiket 334'te biter, Kısa 441'de başlar)
    c.add(infoBadge(this, x0 + 163, y2, 20, () => this.showBotHandsInfo()));
    this.segShort = seg(y2, 0, 3, 'Kısa · 5', 'bolt', () => this.setLength('short'));
    this.segFull = seg(y2, 1, 3, 'Tam · 15', 'star', () => this.setLength('full'));
    this.segSpecial = seg(y2, 2, 3, 'Özel Eller', 'trophy', () => this.setLength('special'));
    row(y3, 'Kural sırası');
    this.segClassic = seg(y3, 0, 2, 'Sıralı', 'list', () => this.setOrder('classic'));
    this.segRandom = seg(y3, 1, 2, 'Rastgele', 'dice', () => this.setOrder('random'));
    this.segHint = txt(this, GAME_W / 2 - 20, y3 + 50, '', 15, UI.muted, 800, { align: 'center' }).setOrigin(0.5, 0);
    c.add(this.segHint);
    this.hintInfo = new Button(this, 0, y3 + 61, 36, 36, '', () => this.showHowTo(this.ruleOrder === 'random' ? 3 : 1), UI.slate).setIcon(icon('book'), 18);
    c.add(this.hintInfo);
    c.add(
      new Button(
        this,
        GAME_W / 2,
        y0 + H - 70,
        340,
        76,
        'BAŞLA',
        () => {
          close();
          this.play();
        },
        UI.green,
        30,
      ).setIcon(icon('play'), 34),
    );
    // §82: BAŞLA'nın solundaki boşlukta özel eller
    if (customHandsOn()) c.add(new Button(this, x0 + 36 + 98, y0 + H - 70, 196, 58, OWN_HANDS_NAME, () => this.pickOwnHands(), UI.blue, 18).setIcon(icon('edit'), 22).setHitSize(196, 86));
    this.renderOrder();
    // karartma yerinde belirir, yalnız pencere aşağıdan süzülür (§48)
    sheetIn(this, c, 60);
    ustaIpucu(this, 'bot', { kap: c });
  }

  /** Alt sayfa kapanınca (ya da sahne yeniden açılınca) seçicilere tutulan başvurular bırakılır. */
  private clearSheetRefs() {
    this.segSolo = this.segTeam = this.segClassic = this.segRandom = this.segShort = this.segFull = this.segSpecial = this.hintInfo = null;
    this.segHint = null;
  }

  /** Özel ellerden botlu oyun (§82): adetle seçilir, listedeki sırayla oynanır. Uzunluk seçilince bırakılır. */
  private pickOwnHands() {
    openCustomList(this, {
      depth: 1100,
      mode: 'adet',
      name: OWN_HANDS_NAME,
      used: () => this.ownHands.filter((d, i, l) => l.findIndex((x) => customKey(x) === customKey(d)) === i),
      count: (d) => this.ownHands.filter((x) => customKey(x) === customKey(d)).length,
      change: (d, by) => {
        if (by > 0) {
          if (this.ownHands.length >= HANDS_MAX) {
            showNotice(this, 'warn', `En fazla ${HANDS_MAX} el: önce bir eli azalt`);
            return false;
          }
          this.ownHands = [...this.ownHands, d];
          return true;
        }
        const k = this.ownHands.map(customKey).lastIndexOf(customKey(d));
        if (k < 0) return false;
        this.ownHands = this.ownHands.filter((_, i) => i !== k);
        return true;
      },
      replaced: (old, next) => {
        this.ownHands = this.ownHands.flatMap((d) => (customKey(d) !== customKey(old) ? [d] : next ? [next] : []));
      },
      onClose: () => this.renderOrder(),
    });
  }

  private setLength(l: GameLength) {
    if (this.ownHands.length) {
      this.ownHands = [];
      if (this.lastLength === l) return this.renderOrder();
    }
    if (this.lastLength === l) return;
    this.lastLength = l;
    save('kut-last-length', l);
    // Tam ve Özel Eller her zaman sıralı (C4)
    if (l !== 'short' && this.ruleOrder === 'random') {
      this.ruleOrder = 'classic';
      save('kut-rule-order', 'classic');
    }
    this.renderOrder();
  }

  private setMode(m: GameMode) {
    if (this.lastMode === m) return;
    this.lastMode = m;
    save('kut-last-mode', m);
    this.renderOrder();
  }

  private setOrder(o: RuleOrder) {
    if (this.ownHands.length) {
      if (o === 'random') showNotice(this, 'info', 'Özel eller sırayla oynanır');
      return;
    }
    if (o === 'random' && this.lastLength !== 'short') {
      sfx.error();
      const msg = this.lastLength === 'full' ? "Tam modda rastgele oynanmaz · Kısa'yı seç" : 'Özel eller sırayla oynanır';
      if (this.segRandom) showNotice(this, 'info', msg);
      return;
    }
    if (this.ruleOrder === o) return;
    this.ruleOrder = o;
    save('kut-rule-order', o);
    this.renderOrder();
  }

  private renderOrder() {
    const random = this.ruleOrder === 'random';
    const team = this.lastMode === 'team';
    const len = this.lastLength;
    const rounds = roundsFor(len);
    const lenName = len === 'short' ? 'Kısa' : len === 'special' ? 'Özel Eller' : 'Tam';
    const mins = len === 'short' ? 15 : len === 'special' ? 12 : 50;
    const own = this.ownHands;
    const who = team ? "2'ye 2 eşli" : '1 kişi + 3 bot';
    this.quickSub.setText(own.length ? `${who} · ${OWN_HANDS_NAME} · ${own.length} el` : `${who} · ${lenName} · ${rounds} el${random ? ' · Rastgele' : ''} · ~${mins} dk`);
    if (!this.segSolo) return;
    this.segSolo.setSelected(!team, UI.slate);
    this.segTeam!.setSelected(team, UI.slate);
    this.segClassic!.setSelected(!random || !!own.length, UI.slate);
    this.segRandom!.setSelected(random && !own.length, UI.slate);
    this.segRandom!.setAlpha(len === 'short' ? 1 : 0.5).setIcon(icon(len === 'short' ? 'dice' : 'lock'), 22);
    this.segShort!.setSelected(len === 'short' && !own.length, UI.slate);
    this.segFull!.setSelected(len === 'full' && !own.length, UI.slate);
    this.segSpecial!.setSelected(len === 'special' && !own.length, UI.slate);
    this.segHint!.setText(
      own.length
        ? `${OWN_HANDS_NAME} · ${own.length} el · istatistik ve rozete sayılmaz`
        : len === 'special'
        ? 'Özel eller: Çift Eli → Elden Bitme → Çift Eli → Elden Bitme'
        : random
          ? 'Rastgele: her elin kuralı oranlarla çekilir'
          : len === 'short'
            ? "Sıralı kısa: 3'lü küt → 3'lü seri → 4'lü küt + 3'lü seri → 5'li seri → çift eli"
            : `Sıralı: 3'lü küt → … → çift eli → elden bitme`,
    );
    this.hintInfo!.setX(this.segHint!.x + this.segHint!.width / 2 + 28);
  }

  // ------------------------------------------------------------ oyna / kaldığın yerden devam

  /**
   * Botlarla Oyna: yarım kalan botlu oyun varsa önce sorulur (Devam Et / Yeni oyun başlat).
   * Yeni oyun seçilirse eski kayıt silinir — yarım oyunlar birikmez.
   */
  private botsTap() {
    if (this.updateFirst()) return; // §36 B5
    const saved = loadSave();
    if (saved) this.showResume(saved.state, saved.at, true);
    else this.showBotSheet();
  }

  /** OYNA: yarım kalan oyun varsa önce sorulur. */
  private play() {
    if (this.updateFirst()) return; // §36 B5
    const saved = loadSave();
    if (saved) this.showResume(saved.state, saved.at, true);
    else this.start(this.lastMode);
  }

  private resume(state: GameState) {
    // güncelleme varken önce güncellenir; açılınca kayıtlı oyun sormadan sürer (§36 B4/B5)
    if (updatePending()) return this.startUpdate(true);
    haptic(HAPTIC.light);
    this.cameras.main.fadeOut(fadeDur(200), 7, 29, 21);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('table', { mode: state.mode, resume: state } satisfies TableData));
  }

  /**
   * "Yarım kalan oyun" penceresi. fromPlay: OYNA'ya basıldı → "Yeni Oyun" seçeneği (kayıt silinir);
   * menü açılışında → "Sonra" (kayıt durur).
   */
  private showResume(state: GameState, at: number, fromPlay: boolean, after?: () => void) {
    this.overlay?.destroy();
    const c = this.add.container(0, 0).setDepth(1000);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
    const W = 560;
    const H = 360;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 22, UI.panel, 0.98, UI.gold, 1);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'YARIM KALAN OYUN'));
    const close = () => {
      popOut(this, c);
      this.overlay = null;
    };
    const round = state.roundIndex - state.firstRound + 1;
    const total = state.lastRound - state.firstRound + 1;
    const rule = contractOf(state, state.roundIndex).name;
    const me = state.players[0];
    const place = state.players.filter((p) => p.score < me.score).length + 1;
    const mins = Math.max(1, Math.round((Date.now() - at) / 60000));
    const ago = mins < 60 ? `${mins} dk önce` : mins < 1440 ? `${Math.round(mins / 60)} saat önce` : `${Math.round(mins / 1440)} gün önce`;
    const lines = [
      `${state.mode === 'team' ? 'Eşli' : 'Tekli'} · ${state.ruleOrder === 'random' ? 'Rastgele' : 'Sıralı'} · ${total} el`,
      `El ${round} / ${total} · ${rule}`,
      `Puanın ${me.score} · ${state.mode === 'team' ? '' : `${place}. sıradasın · `}${ago}`,
    ];
    c.add(txt(this, GAME_W / 2, y0 + 66, lines[0], 19, UI.muted, 900).setOrigin(0.5));
    const ruleT = txt(this, GAME_W / 2, y0 + 110, lines[1], 26, '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', 5);
    if (ruleT.width > W - 56) ruleT.setFontSize(Math.floor((26 * (W - 56)) / ruleT.width)); // uzun özel el adı (§82)
    c.add(ruleT);
    c.add(txt(this, GAME_W / 2, y0 + 152, lines[2], 18, UI.cream, 800).setOrigin(0.5));
    c.add(
      new Button(this, GAME_W / 2, y0 + 228, 320, 68, 'Devam Et', () => {
        close();
        this.resume(state);
      }, UI.green, 26).setIcon(icon('play'), 30),
    );
    if (fromPlay) {
      c.add(
        new Button(this, GAME_W / 2, y0 + 306, 320, 52, 'Yeni oyun başlat', () => {
          clearSave();
          // §62 kararı: Botlarla Oyna, YARIM KALAN OYUN tamamen kapanınca açılır (iki pencere üst üste görünmez)
          this.overlay = null;
          popOut(this, c, () => this.showBotSheet()); // seçenekleri seçip yeni oyun
        }, UI.slate, 18),
      );
    } else {
      c.add(
        new Button(this, GAME_W / 2, y0 + 306, 320, 52, 'Sonra', () => {
          close();
          after?.();
        }, UI.slate, 18),
      );
    }
    popIn(this, c);
  }

  // ------------------------------------------------------------ yan kartlar (okey taşı biçiminde)

  /** §72 B Küt Pass girişi (M1): sağ üst kart; bu ay pass yoksa ya da görünüm henüz yoksa çizilmez. */
  private openPassOnStart = false;

  private buildPassCard() {
    let card: Phaser.GameObjects.Container | null = null;
    const draw = () => {
      card?.destroy();
      card = passMenuCard(this, 1134, 188, () => {
        sfx.select();
        showPass(this, draw);
      });
    };
    draw();
    // K8 N1: mağaza önizlemesinden (Küt Pass bilgi kartı) dönüldü: pass ekranı yeniden açılır
    if (this.openPassOnStart) {
      this.openPassOnStart = false;
      showPass(this, draw);
    }
    const off = onPass(() => this.sys.isActive() && draw());
    this.events.once('shutdown', off);
  }

  private kutuKart: Phaser.GameObjects.Container | null = null;

  /** Parça kutusu (K15): sol üst kart, Küt Pass kartının karşısı; mekanik kapalıysa çizilmez. */
  private buildKutu() {
    this.paintKutu();
    const offPosta = onPosta(() => this.sys.isActive() && this.paintKutu()); // Posta'daki kutu da kartta sayılır
    // kutu menüdeyken gelir ya da açılırsa (günün kutusu da sunucudan gelir)
    const off = onParca(() => {
      if (!this.sys.isActive()) return;
      this.paintKutu();
      this.refreshVideo();
    });
    this.events.once('shutdown', () => {
      off();
      offPosta();
      this.kutuKart = null; // sonraki kuruluşta üst çubuk kartı erken çizmesin
    });
  }

  private paintKutu() {
    this.kutuKart?.destroy();
    this.kutuKart = kutuKarti(this, 146, 188, () => this.openKutu());
  }

  private openKutu() {
    if (this.modalOpen()) return;
    const kart = (t: ThemeItem) => this.scene.start('profile', { tab: PROFILE_TAB.magaza, shopKind: t.kind, shopPage: Math.floor(magazaTemalari(t.kind).indexOf(t) / 4) });
    parcaPenceresi(this, {
      git: kart,
      kullan: (t) => {
        equipTheme(t.id);
        kart(t);
      },
      degisti: () => this.sys.isActive() && this.refreshVideo(),
    });
    donusenBildir(this);
  }

  /** Posta kutusu (N23): zarf, Küt Pass kartının solunda, üst kenarı kartla aynı hizada. */
  private buildPosta() {
    const { x, y } = POSTA;
    new Button(this, x, y, 64, 58, '', () => this.openMail(), UI.slate).setHitSize(88, 92).add(zarfCiz(this, 0, -3, 34));
    txt(this, x, y + 45, 'Posta', 16, UI.cream, 900).setOrigin(0.5).setStroke('#06191b', 4);
    let dot: Phaser.GameObjects.Container | null = null;
    const paint = () => {
      dot?.destroy();
      dot = balonCiz(this, x + 28, y - 28, postaBalon());
    };
    paint();
    this.events.once('shutdown', onPosta(paint));
  }

  /** Posta kutusunu aç; `select`: doğrudan bu mesajla. */
  private openMail(select?: string) {
    if (this.modalOpen()) return;
    sfx.select();
    openPosta(this, {
      select,
      onKp: () => this.setKp(profile().kp),
      onLink: (l) => {
        if (l === 'kurallar') this.showHowTo();
        else if (l === 'ogretici') this.startTutorial();
        else this.scene.start('profile', { tab: l === 'magaza' ? PROFILE_TAB.magaza : PROFILE_TAB.gorevler });
      },
    });
  }

  /** Arkadaşla: oda ekranı. */
  private friendsTap() {
    if (netYok(this)) return;
    const left = onlineLockLeft();
    if (left > 0) {
      showNotice(this, 'penalty', `Çıkış cezası: ${dkSn(left)}`);
      sfx.error();
      return;
    }
    if (this.updateFirst()) return; // §36 B5: oda eski sürümle kurulmaz
    const go = () => this.scene.start('lobby', {});
    if (!this.askAccount(go)) go();
  }

  private buildSideCards() {
    const online = connection.available;
    this.netPaint = [];
    this.tileCard(146, 400, 'Arkadaşla', 'Oda kur ya da\nkodla katıl', 'team', 0x8a55ec, online ? undefined : 'YAKINDA', 0, () => this.friendsTap(), undefined, online);
    const done = load('kut-tutorial-done') === '1';
    this.tileCard(1134, 400, 'Öğretici', 'Adım adım\nöğren', 'cap', 0xffa928, undefined, 1, () => this.updateFirst() || this.showTutorialChoice(), done ? undefined : 'YENİ');
  }

  /** Büyük okey taşı gibi görünen kart: krem yüz, alt kalınlık, renkli ikon yuvarlağı. */
  private tileCard(
    x: number,
    y: number,
    title: string,
    sub: string,
    ic: IconName,
    color: number,
    locked: string | undefined,
    i: number,
    onTap: () => void,
    badge?: string,
    /** İnternet ister: bağlantı yokken simgesi gri, kart soluk. */
    net = false,
  ) {
    const w = 196;
    const h = 236;
    const don = this.giris === GIRIS.don; // dönüşte kart ilk kareden görünür, kısa kayar
    const c = this.add.container(x, decorative() ? y + (don ? 10 : 24) : y).setAlpha(decorative() && !don ? 0 : 1);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(-w / 2 + 2, -h / 2 + 10, w, h, 26);
    g.fillStyle(0x06191b, 1);
    g.fillRoundedRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, 28);
    g.fillStyle(0xcdb98e, 1); // taşın kalınlığı
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 26);
    g.fillStyle(0xfff8ea, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h - 10, 26);
    g.fillStyle(0xffffff, 0.7);
    g.fillRoundedRect(-w / 2 + 10, -h / 2 + 8, w - 20, 16, 8);
    // ikon yuvarlağı
    g.fillStyle(0x06191b, 0.25);
    g.fillCircle(0, -40, 50);
    const disk = this.add.graphics();
    const paintDisk = (col: number) => {
      disk.clear().fillStyle(col, 1).fillCircle(0, -44, 46).fillStyle(0xffffff, 0.22).fillCircle(0, -58, 30);
      cilaYuva(disk, 0, -44, 46);
      return disk;
    };
    paintDisk(net && isOffline() ? 0x8a9a98 : color);
    c.add([g, disk]);
    c.add(this.add.image(0, -44, icon(ic)).setScale(0.58));
    c.add(txt(this, 0, 26, title, 29, '#123c41', 900).setOrigin(0.5));
    c.add(txt(this, 0, 50, sub, 17, '#4d6b68', 800, { align: 'center', lineSpacing: 2 }).setOrigin(0.5, 0));
    const tag = locked ?? badge;
    if (tag) {
      const bg = this.add.graphics();
      bg.fillStyle(0x06191b, 1);
      bg.fillRoundedRect(w / 2 - 74, -h / 2 - 12, 82, 28, 14);
      bg.fillStyle(locked ? 0x8a9a98 : 0xe8483c, 1);
      bg.fillRoundedRect(w / 2 - 72, -h / 2 - 10, 78, 24, 12);
      c.add(bg);
      c.add(txt(this, w / 2 - 33, -h / 2 + 2, tag, 14, '#fff', 900).setOrigin(0.5));
    }
    c.setSize(w, h);
    c.setInteractive({ useHandCursor: !locked });
    // basış hissi parmak değince, eylem parmak kalkınca ve basış da bu kartta başladıysa (§26 G1;
    // diğer bütün düğmelerle aynı kural — açılan pencereye parmak kalkışı sızmasın)
    let pressed = false;
    c.on('pointerdown', () => {
      if (locked) {
        sfx.error();
        haptic(HAPTIC.error);
        showNotice(this, 'info', 'Online oyun şu an kapalı');
        return;
      }
      pressed = true;
      sfx.select();
      haptic(HAPTIC.light);
      this.tweens.add({ targets: c, scale: 0.95, duration: dur(DUR.fast * 0.5), ease: EASE.out });
    });
    const unpress = () => this.tweens.add({ targets: c, scale: 1, duration: dur(140), ease: EASE.spring, easeParams: [3] });
    c.on('pointerout', () => {
      if (pressed) unpress();
      pressed = false;
    });
    c.on('pointerup', () => {
      if (!pressed) return;
      pressed = false;
      unpress();
      onTap();
    });
    const full = locked ? 0.75 : net && isOffline() ? 0.5 : 1;
    if (don || !decorative()) c.setAlpha(full);
    if (net)
      this.netPaint.push((off) => {
        paintDisk(off ? 0x8a9a98 : color);
        c.setAlpha(off ? 0.5 : 1);
      });
    // giriş: oyna alanıyla birlikte, kartlar kısa arayla (GIRIS); süzülme süs (azaltılmışta yok)
    if (decorative()) {
      this.tweens.add({ targets: c, alpha: full, y, duration: this.giris.ms, delay: this.giris.card + i * this.giris.step, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: c, angle: i ? 1 : -1, duration: 2200, delay: 1100, yoyo: true, repeat: -1, ease: EASE.inOut });
    }
  }

  // ------------------------------------------------------------ arkadaşlar (§54 K8)

  private friendsWin: ReturnType<typeof openFriends> | null = null;
  private friendsBadgeG: Phaser.GameObjects.Container | null = null;
  private friendsBadgeAt = { x: 0, y: 0 };
  /** Çağrı kartı: Botlarla Oyna yazısıyla alt şerit arasında (y 486–574); pencere açıkken ekranın en üstünde, pencerenin önünde. */
  private davet: DavetIzle | null = null;

  /**
   * "X seni davet etti" şeridi, açılış pencereleri kapanınca. Oyuncu görmeden öğreticiye ya da masaya geçtiyse
   * menüye dönüşünde çıkar.
   */
  private davetSeridi() {
    const r = this.registry.get('davetSeridi') as DavetBilgi | undefined;
    if (r) showReferralStrip(this, r, () => this.modalOpen(), () => this.registry.remove('davetSeridi'));
  }

  private watchFriends() {
    this.davetSeridi();
    this.friendsWin = null;
    this.surenSoru = null;
    this.suren = connection.session ? null : new SurenIzle(this, () => this.surenDon()); // oturum varsa oyuna zaten kendiliğinden dönülür
    this.davet = new DavetIzle(this, {
      ustte: () => this.modalOpen() || !!this.suren?.kart?.active,
      katil: (code) => {
        const go = () => this.scene.start('lobby', { join: code });
        if (!this.askAccount(go)) go();
      },
    });
    setWhere('menu');
    const off = onFriends(() => this.paintFriendsBadge());
    this.events.once('shutdown', off);
    this.paintFriendsBadge();
    // davet bağlantısı (§61: ?davet=KOD; eski ?arkadas=KOD da çalışır): Ekle sekmesi "istek gönder" ile açılır
    const params = new URLSearchParams(location.search);
    const q = params.get('davet') ?? params.get('arkadas');
    const davetAc = () => {
      if (!q || this.registry.get('friendLinkUsed')) return;
      this.registry.set('friendLinkUsed', true);
      const code = q.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      // §61 Faz B: yeni hesapsa davet edene bağlanır (arkadaş + ödül kaydı) ve alt şerit çıkar; değilse
      // (eski hesap, zaten davetle gelmiş, eski sunucu) bugünkü akış: Ekle sekmesi "istek gönder"
      void claimReferral(code).then((r) => {
        if (r) this.registry.set('davetSeridi', r);
        if (!this.scene.isActive()) return;
        if (!r) return void this.time.delayedCall(300, () => this.openFriendsWin('add', code));
        this.davetSeridi();
        void refreshFriends();
      });
    };
    // oyunun eski / yeni adresi (başka yerde null): oda ve davet bağlantısı, hesabın hangi adreste açılacağı belli olunca sürer
    this.adres = this.adresBak();
    if (this.adres) void this.adres.then(() => this.sys.isActive() && davetAc());
    else davetAc();
    // §61 Faz B: sunucunun yazdığı ödül (davet tamamlandı) uygulandıysa kartı; menüye her dönüşte bakılır
    const grantsNow = () => {
      for (const g of takeGrants()) {
        banner(this, `DAVET ÖDÜLÜ · +${fmt(g.kp)} ${KP}`, g.text, 'gift');
        showGain(this, g.gain);
      }
    };
    const offGrants = onGrants(() => this.time.delayedCall(400, grantsNow));
    this.events.once('shutdown', offGrants);
    this.time.delayedCall(1200, grantsNow);
    checkGrants();
    // §61 YENİ AD SEÇ: ad daha eski bir hesaba geçtiyse (sunucu söyler) menüde bir kez, seçilene kadar
    const lost = () => {
      if (!nameLostFlag() || this.nameLostC?.active) return;
      this.whenFree(900, () => {
        if (nameLostFlag() && !this.nameLostC?.active && this.scene.isActive()) this.nameLostC = showNameLost(this, () => (this.nameLostC = null));
      });
    };
    const offName = onNameState(lost);
    this.events.once('shutdown', offName);
    lost();
    // N40 OTURUM DÜŞTÜ: sunucu bu cihazdaki hesabı tanımadı (401; çevrimdışıda değil). Menüde engellemeyen
    // uyarı: başka pencere açıksa kapanmasını bekler; kapatılırsa bu menü ziyaretinde yeniden çıkmaz,
    // durum sürdükçe menüye her dönüşte çıkar. Masada çıkmaz (yalnız menü dinler).
    const dropped = () => {
      if (!sessionDropped() || this.droppedC?.active) return;
      this.whenFree(900, () => {
        if (sessionDropped() && !this.droppedC?.active && !this.nameLostC?.active && this.scene.isActive()) this.droppedC = showSessionDropped(this, () => (this.droppedC = null));
      });
    };
    const offDrop = onSessionDropped(dropped);
    this.events.once('shutdown', offDrop);
    dropped();
    // N40: tarayıcıdan kalıcı depolama iste (jeton site verisiyle silinmesin); oturumda bir kez, sessiz
    if (!persistAsked) {
      persistAsked = true;
      void requestPersistentStorage();
    }
  }

  private nameLostC: Phaser.GameObjects.Container | null = null;
  private droppedC: Phaser.GameObjects.Container | null = null;

  private openFriendsWin(tab?: 'list' | 'requests' | 'add', prefill?: string) {
    if (this.friendsWin?.c.active) return;
    sfx.select();
    this.friendsWin = openFriends(this, { mode: 'menu', tab, prefill, depth: 1000, onClose: () => (this.friendsWin = null) });
  }

  /** Alt çubuktaki Arkadaşlar sekmesinde rozet: gelen istek + bekleyen çağrı. */
  private paintFriendsBadge() {
    this.friendsBadgeG?.destroy();
    this.friendsBadgeG = null;
    const n = friendsBadge();
    if (!n || !this.friendsBadgeAt.x) return;
    const { x, y } = this.friendsBadgeAt;
    this.friendsBadgeG = balonCiz(this, x, y, Math.min(n, 99)); // öbür sekmelerle aynı boy ve çizim (CILA.nokta)
  }

  // ------------------------------------------------------------ alt sekme çubuğu

  private buildDock() {
    const open = (tab: number) => () => this.scene.start('profile', { tab });
    const items: { label: string; ic: IconName; color: number; onTap: () => void; badge?: Balon; friends?: boolean }[] = [
      { label: 'Profil', ic: 'user', color: UI.blue, onTap: open(PROFILE_TAB.profil) },
      // §54 K8: 6. sekme ikinci sırada (taslaktaki gibi); diğer beşinin sırası aynı
      { label: 'Arkadaşlar', ic: 'team', color: 0x1f8a8a, onTap: () => netYok(this) || this.openFriendsWin(), friends: true },
      { label: 'Görevler', ic: 'check', color: 0x2f8f57, onTap: open(PROFILE_TAB.gorevler), badge: balon('gorevler') },
      { label: 'Rozetler', ic: 'trophy', color: UI.amber, onTap: open(PROFILE_TAB.rozetler), badge: balon('rozetler') },
      { label: 'Mağaza', ic: 'shop', color: 0x5b3f8f, onTap: open(PROFILE_TAB.magaza), badge: balon('magaza') },
      { label: 'Kurallar', ic: 'book', color: UI.red, onTap: () => this.showHowTo(), badge: balon('kurallar') },
    ];
    const { x, y, w, h, r } = SERIT;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3);
    g.fillRoundedRect(x, y + 6, w, h, r);
    g.fillStyle(0x06191b, 0.92);
    g.fillRoundedRect(x, y, w, h, r);
    g.lineStyle(2, UI.stroke, 0.45);
    g.strokeRoundedRect(x, y, w, h, r);
    cilaIcGolge(g, x + 3, y + 3, w - 6, h - 6, r - 3); // cila: şerit pencerelerle aynı dilde
    const yazilar = items.map((it) => txt(this, 0, SERIT_ORTA - 1, it.label, SERIT.yazi, UI.cream, 900).setOrigin(0, 0.5));
    const yer = seritYerlesim(yazilar.map((t) => t.width));
    items.forEach((it, i) => {
      const { dugme, yazi, sol, sag } = yer[i];
      const t = yazilar[i].setX(yazi);
      const b = new Button(this, dugme, SERIT_ORTA, SERIT.dugmeW, SERIT.dugmeH, '', it.onTap, it.color).setIcon(icon(it.ic), SERIT.simge);
      b.setHitSize(sag - sol, SERIT.dokunH, 0, (sol + sag) / 2 - dugme); // yazıya dokunmak da açar
      if (it.friends) {
        const paint = (off: boolean) => {
          b.setColor(off ? NET_GRI : it.color).setAlpha(off ? NET_SOLUK : 1);
          t.setAlpha(off ? NET_SOLUK : 1);
        };
        paint(isOffline());
        this.netPaint.push(paint);
      }
      const at = { x: dugme + 24, y: SERIT_ORTA - 24 };
      if (it.friends) this.friendsBadgeAt = at;
      const dot = balonCiz(this, at.x, at.y, it.badge ?? 0);
      if (it.label === 'Kurallar') this.rulesDot = dot; // alınacak ödül sayısı ya da "yeni" noktası (N8)
    });
  }

  /** Kısa öğretici, bir bölüm, ek konu ya da okeyle bitiş eli. */
  private startTutorial(tur: TutorialStage = 'basic', bolum = 0) {
    if (this.updateFirst()) return; // §36 B5
    haptic(HAPTIC.light);
    this.cameras.main.fadeOut(fadeDur(200), 7, 29, 21);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('table', ogreticiMasasi(tur, bolum)));
  }

  /** Hiç oynamamış, öğretici görmemiş oyuncu (mevcut oyunculara deneyim sorusu sorulmaz). */
  private isFreshPlayer(): boolean {
    return yeniOyuncu();
  }

  /**
   * Deneyim seçimi (§26 A1): Tamamen yeniyim → öğretici bölümleri · Okey biliyorum → kısa ·
   * Küt biliyorum → kısa öğretici teklif edilir, "Atla" ile menü. Ayarlar'dan açılınca yalnız kaydeder.
   */
  private showExperience(fromSettings = false) {
    const c = this.add.container(0, 0).setDepth(1200);
    if (fromSettings) this.settingsTop = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.7).setOrigin(0).setInteractive());
    const W = 980;
    const H = 470;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 24, 0x0c2c21, 0.98, UI.gold, 0.9);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, fromSettings ? 'DENEYİMİN' : 'OKEY BİLİYOR MUSUN?'));
    if (fromSettings) {
      c.add(txt(this, GAME_W / 2, y0 + 46, 'Okey biliyor musun? Sana uygun öğreticiyi seçelim.', 22, UI.cream, 800).setOrigin(0.5, 0));
      c.add(txt(this, GAME_W / 2, y0 + 80, "Seçimini sonra Ayarlar'dan değiştirebilirsin.", 16, UI.muted, 800).setOrigin(0.5, 0));
    } else {
      // ilk açılış: soruyu köşedeki Usta sorar
      c.add(ustaBust(this, x0 + 52, y0 + 34, 162, 'anlatan'));
      c.add(txt(this, x0 + 150, y0 + 40, 'Söyle, sana uygun yerden başlayalım.', 27, '#ffffff', 900));
      c.add(txt(this, x0 + 150, y0 + 80, "Seçimini sonra Ayarlar'dan değiştirebilirsin.", 20, UI.muted, 800));
    }
    const close = () => popOut(this, c);
    const cur = profile().experience;
    const cards: { k: Experience; ic: IconName; color: number; sub: string; tut: string }[] = [
      { k: 'new', ic: 'cap', color: 0x2e9a5c, sub: 'Hiç okey oynamadım', tut: 'Öğretici · 5 kısa bölüm' },
      { k: 'okey', ic: 'play', color: 0x3b8fe6, sub: "Okey oynadım,\nKüt'ü bilmiyorum", tut: 'Kısa öğretici · ~3 dk' },
      { k: 'kut', ic: 'trophy', color: 0xe0962a, sub: "Kural Okey'i\nbiliyorum", tut: 'Kısa öğretici ya da atla' },
    ];
    cards.forEach((it, i) => {
      const cx = GAME_W / 2 + (i - 1) * 310;
      const cy = y0 + 270;
      const cw = 280;
      const ch = 260;
      const cg = this.add.graphics();
      cg.fillStyle(0x06191b, 1);
      cg.fillRoundedRect(cx - cw / 2 - 2, cy - ch / 2 - 2, cw + 4, ch + 4, 24);
      cg.fillStyle(0xcdb98e, 1);
      cg.fillRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch, 22);
      cg.fillStyle(0xfff8ea, 1);
      cg.fillRoundedRect(cx - cw / 2, cy - ch / 2, cw, ch - 8, 22);
      if (fromSettings && cur === it.k) {
        cg.lineStyle(5, UI.gold, 1);
        cg.strokeRoundedRect(cx - cw / 2 - 4, cy - ch / 2 - 4, cw + 8, ch + 8, 26);
      }
      cg.fillStyle(it.color, 1);
      cg.fillCircle(cx, cy - 66, 40);
      cg.fillStyle(0xffffff, 0.22);
      cg.fillCircle(cx, cy - 78, 26);
      c.add(cg);
      c.add(this.add.image(cx, cy - 66, icon(it.ic)).setScale(0.5));
      c.add(txt(this, cx, cy + 4, EXPERIENCE_LABELS[it.k], 24, '#123c41', 900).setOrigin(0.5));
      c.add(txt(this, cx, cy + 30, it.sub, 17, '#4d6b68', 800, { align: 'center', lineSpacing: 2 }).setOrigin(0.5, 0));
      c.add(txt(this, cx, cy + ch / 2 - 30, it.tut, 15, '#8a5a00', 900).setOrigin(0.5));
      const z = this.add.zone(cx, cy, cw, ch).setInteractive({ useHandCursor: true });
      c.add(z);
      pressable(z, () => {
        const p = profile();
        p.experience = it.k;
        saveProfile();
        sfx.select();
        // §56 kararı: KISA ÖĞRETİCİ, HOŞ GELDİN tamamen kapanınca açılır (iki pencere üst üste görünmez)
        if (!fromSettings && it.k === 'kut') return popOut(this, c, () => this.showKutOffer());
        close();
        if (fromSettings) return showNotice(this, 'success', `Deneyim: ${EXPERIENCE_LABELS[it.k]}`);
        if (it.k === 'new') this.startTutorial('long', siradaki(profile()) ?? 0);
        else if (it.k === 'okey') this.startTutorial('basic');
      });
    });
    if (fromSettings) c.add(new Button(this, x0 + W - 8, y0 + 8, 46, 46, '', close, UI.red).setIcon(icon('close'), 22).setHitSize(88, 88));
    popIn(this, c);
  }

  /** Küt bilen oyuncu: yeni hamleleri gösteren kısa öğretici ya da atla. */
  private showKutOffer() {
    const c = this.add.container(0, 0).setDepth(1200);
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
    const W = 600;
    const H = 300;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 22, 0x0c2c21, 0.98, UI.gold, 0.9);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'KISA ÖĞRETİCİ'));
    c.add(
      txt(this, GAME_W / 2, y0 + 56, "Küt'ü biliyorsun! Bu oyundaki kısayolları\n(basılı tutup per taşıma, yan çevirme, Öner, istek)\n3 dakikada göstermemizi ister misin?", 18, UI.cream, 800, {
        align: 'center',
        lineSpacing: 6,
      }).setOrigin(0.5, 0),
    );
    const close = () => popOut(this, c);
    c.add(new Button(this, GAME_W / 2 - 130, y0 + H - 53, 230, 58, 'Kısa öğretici', () => this.startTutorial('basic'), UI.green, 18).setIcon(icon('cap'), 26));
    c.add(
      new Button(this, GAME_W / 2 + 130, y0 + H - 53, 230, 58, 'Atla', () => {
        close();
        this.whenFree(200, () => this.gunlukAc());
        this.ustaMenu();
      }, UI.slate, 18),
    );
    popIn(this, c);
  }

  /** Öğretici kartı: beş bölüm, ek konular ve kısa öğretici. */
  private showTutorialChoice() {
    this.overlay?.destroy();
    this.overlay = ogreticiHarita(this, {
      derinlik: 1200,
      cik: (c) => c.git === 'ogretici' && this.startTutorial(c.tur, c.bolum),
      kapandi: () => (this.overlay = null),
    });
  }

  private ownOrder(): Pick<TableData, 'customOrder' | 'customContracts'> {
    if (!this.ownHands.length) return {};
    const keys = [...new Set(this.ownHands.map(customKey))];
    return { customOrder: this.ownHands.map((d) => CUSTOM_BASE + keys.indexOf(customKey(d))), customContracts: keys.map((k) => this.ownHands.find((d) => customKey(d) === k)!) };
  }

  private start(mode: GameMode) {
    save('kut-last-mode', mode);
    if (this.updateFirst()) return; // §36 B5: yeni oyun hep güncel sürümle başlar
    haptic(HAPTIC.light);
    this.cameras.main.fadeOut(fadeDur(200), 7, 29, 21);
    this.cameras.main.once('camerafadeoutcomplete', () =>
      this.scene.start('table', { mode, ruleOrder: this.ruleOrder, length: this.lastLength, ...this.ownOrder(), ...urlOptions() } satisfies TableData),
    );
  }

  // ------------------------------------------------------------ nasıl oynanır

  private showHowTo(page = 0) {
    save('kut-seen-howto', '1');
    sawBalon('kurallar');
    this.rulesDot?.destroy();
    this.rulesDot = null;
    this.overlay?.destroy();
    const c = this.add.container(0, 0).setDepth(1000);
    this.overlay = c;
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.65).setOrigin(0).setInteractive();
    c.add(dim);
    const W = 1000;
    const H = 640;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 24, 0x0c2c21, 0.98, UI.gold, 0.9);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'NASIL OYNANIR'));

    const tabs = ['Temel', `Eller (${CONTRACTS.length})`, 'Kural ve İşleme', 'Puan ve Modlar'];
    // kayan liste sekmelerin altından düğmelerin üstündeki çizgiye kadar; düğmeler sabit, yazı altlarına girmez
    const alt = y0 + H - 98;
    const liste = kuralListesi(this, c, x0 + 36, y0 + 130, W - 86, alt - (y0 + 130), x0 + W - 24);
    c.add(this.add.graphics().fillStyle(UI.gold, 0.35).fillRect(x0 + 24, alt + 3, W - 48, 1.5));
    const tabBtns: Button[] = [];
    // Eller sekmesi: başlık bandında "Liste | Örnekler" seçici; yalnız bu sekmede görünür. Her açılışta Liste.
    let ornek = false;
    const sec = this.add.container(0, 0);
    c.add(sec);
    const setOrnek = (on: boolean) => {
      ornek = on;
      show(1);
    };
    const listeBtn = new Button(this, x0 + W - 262, y0 + 40, 150, 44, 'Liste', () => setOrnek(false), UI.slate, 16);
    const ornekBtn = new Button(this, x0 + W - 104, y0 + 40, 150, 44, 'Örnekler', () => setOrnek(true), UI.slate, 16);
    sec.add([listeBtn, ornekBtn]);
    const show = (p: number) => {
      sec.setVisible(p === 1);
      listeBtn.setSelected(!ornek, UI.slate);
      ornekBtn.setSelected(ornek, UI.slate);
      tabBtns.forEach((b, i) => b.setSelected(i === p, UI.slate));
      liste.goster(p, ornek);
    };
    tabs.forEach((t, i) => {
      const b = new Button(this, GAME_W / 2 + (i - 1.5) * 232, y0 + 92, 220, 50, t, () => show(i), UI.slate, 17);
      tabBtns.push(b);
      c.add(b);
    });
    c.add(
      new Button(this, GAME_W / 2 - 130, y0 + H - 53, 230, 58, 'Anladım', () => {
        popOut(this, c);
        this.overlay = null;
      }, UI.slate, 20),
    );
    c.add(
      new Button(this, GAME_W / 2 + 130, y0 + H - 53, 230, 58, 'Öğreticiyi Oyna', () => this.showTutorialChoice(), UI.green, 18).setIcon(icon('cap'), 28),
    );
    show(page);
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 180 });
  }
}
