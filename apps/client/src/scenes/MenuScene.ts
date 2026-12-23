import Phaser from 'phaser';
import { CONTRACTS, CUSTOM_BASE, type CustomContract, contractOf, FULL_ORDER, SHORT_ORDER, GameLength, GameMode, GameState, RANDOM_MAX_REPEAT, RANDOM_WEIGHTS, RuleOrder, SPECIAL_ORDER, normalizeCode, prefGameOptions, roundsFor } from '@kut/core';
import { checkGrants, claimReferral, onGrants, takeGrants, checkOwnerOnce, deleteAccount, isOwnerAccount, nameLostFlag, onNameState, onOwnerState, onSessionDropped, onTesterState, ownerNewTesters, redeemCode, requestPersistentStorage, sessionDropped, authStatus, canPlayOnline, onAuthState, nickRight, testerConfirmed } from '../account';
import { ownerSeal } from '../ui/ownerMark';
import type { OnlineController } from '../controller';
import { connection } from '../net/connection';
import { QueueEvent, matchQueue } from '../net/matchmaking';
import { NAME_MAX_TESTER, TABLES, tableFee } from '@kut/core';
import type { MatchPref, MatchSeat, TableId } from '@kut/core';
import { tableName } from '../net/economy';

/** Online maç türleri (ad · açıklama · ikon · bilgi penceresindeki tahmini süre, §53). */
const PREF_INFO: Record<MatchPref, { name: string; desc: string; ic: IconName; time: string }> = {
  short: { name: 'Kısa Maç', desc: '5 el · ~15 dk', ic: 'bolt', time: '~15 dk' },
  full: { name: 'Tam Maç', desc: '15 el · ~50 dk', ic: 'star', time: '~50 dk' },
  elden: { name: 'Sadece Elden Bitme', desc: '4 el Elden Bitme', ic: 'bolt', time: '~12 dk' },
  cift: { name: 'Sadece Çift Eli', desc: '4 el Çift Eli · ×2', ic: 'trophy', time: '~12 dk' },
};
import { createTextures, tileKey } from '../textures';
import { howToExample, howToExampleText } from '../ui/howToExamples';
import { Button } from '../ui/Button';
import { fitName, fitText, header, onTap, panel, popIn, popOut, pressable, star8, txt } from '../ui/text';
import { sheetIn, sheetOut } from '../ui/backdrop';
import { TimedStrip } from '../ui/timedStrip';
import { infoBadge, showHandsInfo } from '../ui/handsInfo';
import { IconName, icon } from '../ui/icons';
import { GAME_H, GAME_W, RENDER_SCALE, UI } from '../layout';
import { haptic, sfx } from '../sfx';
import { EXPERIENCE_LABELS, Experience, KP, VIDEO_DAILY_LIMIT, claimTeaMoney, grantTesterKp, playerCard, grant, today, levelOf, nextVideoReward, onlineLockLeft, profile, saveProfile, videosLeft, videosWatched, xpForLevel } from '../profile';
import { banner, fmt, holdBanners, showBadge, showDailyPopup, showGain } from '../ui/rewards';
import { hasUstaCelebration, showUstaCelebration } from '../ui/usta';
import { showReferralStrip } from '../ui/referral';
import { playRewardedVideo } from '../ui/videoAd';
import { formBack } from '../ui/formWindow';
import { promptOpen, promptText } from '../ui/htmlPrompt';
import { type SettingsWindow, openSettings } from '../ui/settings';
import { accountAsked, deleteWithPassword, firstGate, firstGateDue, firstNick, loginBusy, requireAccount } from '../ui/login';
import { showTesterTools, unlockTesterTools } from '../ui/tester';
import { davetleGeldi, karsilamaBekliyor, karsilamaBitti, yeniOyuncu } from '../ustaIpucu';
import { ustaGeri, ustaIpucu, ustaKarsilama } from '../ui/anlatici';
import { ustaBust } from '../ui/ustaCiz';
import { DUR, EASE, HAPTIC, applyMotion, decorative, dur, fadeDur } from '../ui/tokens';
import { LONG_SECTIONS } from '../tutorial';
import { showNotice, stackNotices } from '../ui/notice';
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
import { openPosta } from '../ui/postaWin';
import { avatar, kpCounter, menuBackdrop } from '../ui/hud';
import { holdKp, releaseKp } from '../ui/kpFly';
import { inviteCard, openFriends } from '../ui/friends';
import { DAVET_Y, davetAnahtari, davetYeri } from '../view/davetKarti';
import { showNameLost } from '../ui/nameLost';
import { faceTexture } from '../ui/yuzCiz';
import { isOldFace } from '../ui/yuzler';
import { needsFacePick, showFacePick } from '../ui/yuzSec';
import { showSessionDropped } from '../ui/sessionDropped';
import { dismissInvite, friendsBadge, liveInvites, onFriends, refreshFriends, setWhere } from '../net/friends';
import type { PreviewSpec } from '../preview';
import { onPass } from '../pass';
import { passMenuCard, showPass } from '../ui/pass';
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
  /** Öğretici: true/'basic' kısa · 'okey' okeyle bitiş örneği · 'long' uzun (bölümlü). */
  tutorial?: boolean | 'basic' | 'okey' | 'long';
  /** Uzun öğreticide oynanacak bölüm (0 tabanlı). */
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
    holdBanners(this); // oyun sonunda pencere açıkken gösterilemeyen rozet şeritleri burada iner
    menuBackdrop(this, true); // çini deseni çok yavaş kayar (§26 G2)
    this.input.on('pointerdown', () => sfx.unlock());
    this.overlay = null;
    this.clearSheetRefs();

    this.ownHands = [];
    this.ruleOrder = urlRuleOrder() ?? (load('kut-rule-order') === 'random' ? 'random' : 'classic');
    this.lastMode = load('kut-last-mode') === 'team' ? 'team' : 'solo';
    const len = load('kut-last-length');
    this.lastLength = len === 'short' || len === 'special' ? len : 'full';
    // Rastgele yalnız kısa modda (C4)
    if (this.lastLength !== 'short') this.ruleOrder = 'classic';

    // Giriş tek zamanlamada (GIRIS): açılışta logo inerken, dönüşte hemen
    this.giris = logoPlayed ? GIRIS.don : GIRIS.ac;
    stackNotices(this, () => this.modalOpen()); // bildirimler üst üste yığılır (yalnız ana menü)
    const top = this.grab(() => this.buildTopBar());
    this.buildHero();
    const play = this.grab(() => this.buildPlayArea());
    this.buildSideCards();
    this.buildPassCard();
    this.buildPosta();
    const dock = this.grab(() => this.buildDock());
    this.enter(top, 0, -16);
    this.enter(play, this.giris.play, 16);
    this.enter(dock, this.giris.dock, 20);
    this.buildShine();
    txt(this, GAME_W - 14, 708, VERSION, 13, 'rgba(255,255,255,0.3)', 800).setOrigin(1, 1);
    this.watchUpdate(); // güncelleme kartı (§36 B3); menüye her dönüşte sürüme bakılır
    this.watchInstall(); // K34 "Uygulamayı yükle": aynı yerde, güncelleme kartı yokken
    this.watchFriends(); // §54 K8: sekme rozeti, çağrı kartı
    // internetsiz görünüm (K36): ilk hâlini her parça kurulurken boyar; açılış animasyonu sürerken değiştiyse sonunda düzelir
    this.events.once('shutdown', onOfflineChange(() => this.paintNet()));
    this.time.delayedCall(2500, () => this.paintNet());

    this.renderOrder();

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

    // Davet linki (?oda=ABCD) ya da yarım kalan online oda → lobiye git
    const invite = normalizeCode(new URLSearchParams(location.search).get('oda') ?? '');
    if (invite.length === 4 && !this.registry.get('inviteUsed')) {
      this.registry.set('inviteUsed', true);
      davetleGeldi(); // Usta'nın karşılaması menüye ilk dönüşte
      this.time.delayedCall(250, () => this.scene.start('lobby', { join: invite }));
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
    // "Güncellendi ✓" (§36 B6): kartın yerinde, üst çubuğun boşluğunda kısa bildirim
    if (consumeJustUpdated()) {
      this.time.delayedCall(500, () => showNotice(this, 'success', 'Güncellendi'));
    }
    checkBadges().forEach((b, i) => this.time.delayedCall(1200 + i * 2600, () => showBadge(this, b)));
    this.ustaMenu();
    // test oyuncusu: bir kez 100.000 KP — yalnız sunucu hesabı doğruladıktan sonra (§64 R2; yerel işaret yetmez)
    const giveTesterKp = () => {
      if (!testerConfirmed() || !this.sys.isActive()) return;
      const tkp = grantTesterKp();
      if (tkp) {
        this.refreshVideo();
        this.time.delayedCall(700, () => showNotice(this, 'success', `Test oyuncusu: +${tkp.toLocaleString('tr')} ${KP}`));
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
        if (modalOpen) return void this.time.delayedCall(400, showTea);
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
    this.watchLogin(); // giriş sistemi (kapalıyken hiçbir şey çıkmaz)
    const saved = loadSave();
    if (saved && !this.registry.get('resumeOffered')) {
      // uygulama açılışında bir kez: yarım kalan oyun → devam et / sonra (sonra günlük ödül)
      this.registry.set('resumeOffered', true);
      this.whenFree(700, () => this.showResume(saved.state, saved.at, false, () => this.whenFree(0, () => showDailyPopup(this, () => this.refreshVideo()))));
    } else if (karsilamaBekliyor()) this.whenFree(900, () => this.karsila());
    else if (load('kut-seen-howto') !== '1') this.whenFree(900, () => this.showHowTo());
    else this.whenFree(900, () => showDailyPopup(this, () => this.refreshVideo()));
  }

  /** Usta'nın menü balonu: açılış pencereleri (0,9–1,5 sn'de gelir) kapanıp ekran bir süre boş kalınca. */
  private ustaMenu() {
    this.time.delayedCall(900, () => ustaIpucu(this, 'menu', { sakin: 1400 }));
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
    });
  }

  /**
   * Açılıştaki sıradaki pencere (yarım oyun, deneyim, nasıl oynanır, günlük ödül): oyuncu o arada
   * kendisi bir pencere açtıysa (Ayarlar, test araçları, hediye kodu…) üstüne açılmaz, o kapanınca açılır.
   */
  private whenFree(delay: number, fn: () => void) {
    this.time.delayedCall(delay, () => (this.modalOpen() ? this.whenFree(250, fn) : fn()));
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
    // seviye: safran çini yıldızı
    const st = this.add.graphics();
    st.fillStyle(0x06191b, 1);
    star8(st, 72, 64, 15, 0.7);
    st.fillStyle(UI.gold, 1);
    star8(st, 72, 64, 12.5, 0.7);
    txt(this, 72, 65, String(lvl), lvl >= 100 ? 12 : 14, '#5a3300', 900).setOrigin(0.5);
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
      txt(this, tx + 24, 32, 'TEST', 12, '#ffffff', 900).setOrigin(0.5);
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

    // Küt Puanı: koyu hap + jeton + yeşil "+" (mağaza)
    const kg = this.add.graphics();
    kg.fillStyle(0x06191b, 0.9);
    kg.fillRoundedRect(328, 22, 206, 44, 22);
    kg.lineStyle(2, UI.gold, 0.55);
    kg.strokeRoundedRect(328, 22, 206, 44, 22);
    const coin = this.add.image(340, 44, 'coin').setScale(0.66);
    this.kpText = txt(this, 370, 44, fmt(p.kp), 25, '#ffffff', 900).setOrigin(0, 0.5).setStroke('#06191b', 4);
    this.setKp = kpCounter(this, this.kpText, coin, p.kp, 117); // KP sayarak artar (§26 G2) · §60: "+"nın 6 px solunda biter
    pressable(this.add.zone(431, 44, 206, 44).setInteractive({ useHandCursor: true }), () => this.scene.start('profile', { tab: PROFILE_TAB.magaza }), 22);
    new Button(this, 514, 44, 42, 42, '', () => this.scene.start('profile', { tab: PROFILE_TAB.magaza, shopKind: 'kpal' }), UI.green).setIcon(icon('plus'), 22);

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
    const next = nextVideoReward();
    const off = isOffline();
    this.videoBtn.setLabel(next > 0 ? `+${next}` : 'Yarın').setColor(off ? NET_GRI : UI.amber).setAlpha(off ? NET_SOLUK : next > 0 ? 1 : 0.55);
    this.videoBadge.setAlpha(off ? 0.5 : 1);
    // ilerleme noktaları
    this.videoBadge.removeAll(true);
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
    this.setKp(profile().kp);
  }

  /** Android geri tuşu: açık pencere (ayarlar, kurallar) kapanır; yoksa uygulama arka plana alınır. */
  onBack(): boolean {
    if (formBack()) return true;
    if (ustaGeri(this)) return true;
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
    if (this.settings && this.overlay === this.settings.c && this.overlay.active && this.settings.back()) return true; // konudan kartlara
    if (!this.overlay) return false;
    popOut(this, this.overlay);
    this.overlay = null;
    this.clearSheetRefs();
    return true;
  }

  // ------------------------------------------------------------ ayarlar

  /** Ayarlar: konu kartları ve konuların satırları (ui/settings.ts); buradaki pencereler ve akışlar bağlanır. */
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
    this.registry.set('giftResult', r.already ? { ...r.reward, kp: 0, label: `${r.reward.label} (zaten kullanılmış — geri yüklendi)` } : r.reward);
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

  /** Hesabı silme onayı: geri alınamaz, ne silineceği açıkça yazar. */
  private confirmDeleteAccount() {
    // oturumu kapanmış hesap silinemez: önce giriş
    if (authStatus() === 'signedOut') {
      showNotice(this, 'info', 'Hesabı silmek için önce yeniden giriş yap');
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
        'Hesabın ve bulut yedeğin kalıcı olarak silinir.\nBu cihazdaki ilerlemen de (Küt Puanı, seviye, rozetler,\naçtığın temalar, görevler) sıfırlanır.\nBu işlem geri alınamaz.',
        17,
        UI.cream,
        800,
        { align: 'center', lineSpacing: 6 },
      ).setOrigin(0.5, 0),
    );
    const status = txt(this, GAME_W / 2, y0 + H - 108, '', 15, UI.redHex, 800).setOrigin(0.5);
    c.add(status);
    let working = false;
    c.add(
      new Button(this, GAME_W / 2 - 130, y0 + H - 54, 236, 58, 'Kalıcı Olarak Sil', async () => {
        if (working) return;
        // kayıtlı hesap: ad yerine parola (sunucu denetler)
        if (authStatus() === 'registered') {
          working = true;
          const gone = await deleteWithPassword();
          working = false;
          if (gone) location.reload();
          return;
        }
        // ikinci onay: oyuncu adını aynen yazmadan silinmez
        const name = profile().name;
        const typed = await promptText({
          title: 'SON ONAY',
          note: `Emin misin? Silmek için oyuncu adını aynen yaz: ${name}`,
          placeholder: name,
          maxLength: NAME_MAX_TESTER,
          okLabel: 'Hesabı Sil',
          danger: true,
        });
        if (typed === null) return;
        if (typed.trim() !== name) {
          status.setColor(UI.redHex).setText('Ad eşleşmedi — hiçbir şey silinmedi.');
          return;
        }
        working = true;
        status.setColor(UI.muted).setText('Siliniyor…');
        const ok = await deleteAccount();
        if (ok) {
          // yeni oyuncu gibi baştan başla
          location.reload();
          return;
        }
        working = false;
        status.setColor(UI.redHex).setText('Sunucuya ulaşılamadı — hiçbir şey silinmedi. İnternetini kontrol edip tekrar dene.');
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
      showNotice(this, 'info', 'Bugünkü video ödülleri bitti — yarın yenilenir');
      return;
    }
    const ok = await playRewardedVideo(this, `+${amount} ${KP}`);
    if (ok) showGain(this, grant(amount));
    this.refreshVideo();
    if (ok && videosLeft() > 0) showNotice(this, 'info', `Sıradaki video: +${nextVideoReward()} ${KP}`);
    else if (ok) showNotice(this, 'success', 'Günün son video ödülünü aldın — yarın yenilenir');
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
    // ilk elde biri çıkıp maç bozulduysa: otomatik sıraya dön
    if (this.registry.get('requeue')) {
      this.registry.remove('requeue');
      this.time.delayedCall(400, () => {
        // maç bozuldu: son seçilen türle doğrudan sıraya dön (pencere açılmaz)
        if (matchQueue.active || onlineLockLeft() > 0) return this.renderOnline();
        const p = profile();
        const pref = (load('kut-online-pref') as MatchPref) || 'short';
        const tbl = (load('kut-online-table') as TableId) || 'caylak';
        matchQueue.join({ name: p.name, avatar: p.avatar, color: p.color, card: playerCard() }, PREF_INFO[pref] ? pref : 'short', tableFee(tbl) <= p.kp ? tbl : 'caylak');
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
        if (firstGateDue()) return void firstGate(this).then(() => this.sys.isActive() && this.paintName());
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

  private onlineTap() {
    if (!connection.available) {
      showNotice(this, 'info', 'Online sunucu henüz yayında değil');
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
      if (this.askAccount(() => this.onlineTap())) return;
      // önce ne oynamak istediğini seç, sonra ara
      return this.showOnlinePicker();
    }
    this.renderOnline();
  }

  /** Online maç türü seçimi: Kısa · Tam · Sadece Elden Bitme · Sadece Çift Eli → Maç Ara. */
  private showOnlinePicker() {
    this.overlay?.destroy();
    const c = this.add.container(0, 0).setDepth(1000);
    this.overlay = c;
    const close = () => {
      popOut(this, this.prefInfo);
      this.prefInfo = null;
      this.prefInfoClose = null;
      popOut(this, c);
      this.overlay = null;
    };
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
    onTap(dim, close);
    c.add(dim);
    const W = 760;
    const H = 530;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2 - 16;
    c.add(this.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive());
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 26, UI.panel, 0.99, UI.stroke, 1);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'ONLINE MAÇ'));
    c.add(new Button(this, x0 + W - 10, y0 + 10, 46, 46, '', close, UI.red).setIcon(icon('close'), 22));
    c.add(txt(this, GAME_W / 2, y0 + 46, 'Ne oynamak istiyorsun? Aynı türü seçenlerle eşleşirsin.', 16, UI.cream, 800).setOrigin(0.5, 0));
    let pref: MatchPref = (load('kut-online-pref') as MatchPref) || 'short';
    if (!PREF_INFO[pref]) pref = 'short';
    const order: MatchPref[] = ['short', 'full', 'elden', 'cift'];
    const btns: Button[] = [];
    const paint = () => btns.forEach((b, i) => b.setSelected(order[i] === pref, UI.slate));
    // §53 B: tür düğmesi 272 birim, sağında ayrı "i" (dokunma 86×86, türü seçmez); alanlar bitişik, çakışmaz
    const BW = 272;
    order.forEach((k, i) => {
      const bx = GAME_W / 2 + (i % 2 === 0 ? -219 : 155); // N41: iki yanda da kenara ≥ 24 px (sol düğme 25, sağdaki "i" 26)
      const by = y0 + 128 + Math.floor(i / 2) * 92;
      const info = PREF_INFO[k];
      const b = new Button(this, bx, by, BW, 76, '', () => {
        pref = k;
        paint();
      }, UI.slate, 18);
      btns.push(b);
      c.add(b);
      c.add(this.add.image(bx - BW / 2 + 32, by - 3, icon(info.ic)).setScale(0.3));
      c.add(txt(this, bx - BW / 2 + 60, by - 15, info.name, 19, '#ffffff', 900).setOrigin(0, 0.5).setStroke('#06191b', 4));
      c.add(txt(this, bx - BW / 2 + 60, by + 12, info.desc, 14, UI.cream, 800).setOrigin(0, 0.5).setStroke('#06191b', 3));
      c.add(infoBadge(this, bx + BW / 2 + 43, by - 1, 20, () => this.showPrefInfo(k)));
    });
    paint();
    // masa: giriş ücreti; pot (girişlerin toplamı) en iyi dereceyi alanın
    const kp = profile().kp;
    let table: TableId = (load('kut-online-table') as TableId) || 'caylak';
    if (!TABLES.some((t) => t.id === table) || tableFee(table) > kp) table = 'caylak';
    c.add(txt(this, GAME_W / 2, y0 + 296, 'MASA · giriş ücreti, kazanan potu alır', 14, UI.muted, 900).setOrigin(0.5));
    const tbtns: Button[] = [];
    const tpaint = () => tbtns.forEach((b, i) => b.setSelected(TABLES[i].id === table, UI.slate));
    TABLES.forEach((t, i) => {
      const bx = GAME_W / 2 + (i - 1.5) * 172;
      const by = y0 + 348;
      const poor = t.fee > kp;
      const b = new Button(this, bx, by, 160, 64, '', () => {
        if (poor) {
          showNotice(this, 'warn', `${fmt(t.fee - kp)} ${KP} daha gerekli`);
          return;
        }
        table = t.id;
        tpaint();
      }, UI.slate, 16);
      tbtns.push(b);
      c.add(b);
      c.add(txt(this, bx, by - 11, t.name, 18, '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', 4).setAlpha(poor ? 0.5 : 1));
      c.add(txt(this, bx, by + 13, `${fmt(t.fee)} ${KP}`, 14, UI.goldHex, 900).setOrigin(0.5).setStroke('#06191b', 3).setAlpha(poor ? 0.5 : 1));
      if (poor) c.add(this.add.image(bx + 62, by - 20, icon('lock')).setScale(0.18));
    });
    tpaint();
    c.add(
      new Button(this, GAME_W / 2, y0 + H - 62, 300, 70, 'Maç Ara', () => {
        if (netYok(this)) return;
        if (tableFee(table) > profile().kp) {
          showNotice(this, 'warn', 'Bu masa için KP yetmiyor');
          return;
        }
        save('kut-online-pref', pref);
        save('kut-online-table', table);
        close();
        const p = profile();
        this.waiting = 0;
        matchQueue.join({ name: p.name, avatar: p.avatar, color: p.color, card: playerCard() }, pref, table);
        haptic(HAPTIC.light);
        this.renderOnline();
      }, UI.green, 26).setIcon(icon('globe'), 30),
    );
    popIn(this, c);
    ustaIpucu(this, 'mac', { kap: c });
  }

  /**
   * Online tür bilgisi (§53): o türde oynanacak eller sırasıyla. Liste odanın açıldığı ayardan
   * (prefGameOptions → fixedOrder / SHORT_ORDER / FULL_ORDER) ve kural kartının kaynağından (CONTRACTS) üretilir.
   * Pencere ortak (ui/handsInfo); seçim penceresinin içeriği bilgi açıkken söner.
   */
  private showPrefInfo(pref: MatchPref) {
    const info = PREF_INFO[pref];
    const opt = prefGameOptions(pref);
    this.openHandsInfo({ title: info.name, list: opt.fixedOrder ?? (opt.length === 'short' ? SHORT_ORDER : FULL_ORDER), time: info.time });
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
    let sub = 'Gerçek oyuncularla · türü sen seç';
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
    this.netKp.setVisible(off && !this.inviteC?.active); // çağrı kartı aynı bantta
    const searching = matchQueue.active && left <= 0;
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
        showNotice(this, 'warn', 'Sunucuya bağlanılamadı · biraz sonra tekrar dene');
      }
      this.renderOnline();
      return;
    }
    if (e.t === 'match') this.showMatchFound(e.seats, e.you, e.msLeft);
    else if (e.t === 'matchFailed') {
      this.closeMatchBox();
      // sunucu kayıt istedi (durum burada henüz bilinmiyorken basıldı): uyarı yerine "hesabını tamamla"
      if (e.reason === 'kayit') void accountAsked(this, e.message).then((ok) => ok && this.sys.isActive() && this.onlineTap());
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
    if (fade) popOut(this, this.matchBox);
    else this.matchBox?.destroy();
    this.matchBox = null;
  }

  /** Maç bulundu: 4 koltuk, Kabul / Reddet ve süre çubuğu (C2). Aynı maç güncellenirse yeniden çizilir. */
  private showMatchFound(seats: MatchSeat[], you: number, msLeft: number) {
    const fresh = !this.matchBox;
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
    const left = onlineLockLeft();
    const m = Math.floor(left / 60_000);
    const sec = Math.ceil((left % 60_000) / 1000);
    sfx.error();
    showNotice(this, 'penalty', `Maçtan çıktığın için ${m > 0 ? `${m} dk ` : ''}${sec} sn online oyuna giremezsin · botlarla oynayabilirsin`);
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
    c.add(new Button(this, x0 + W - 10, y0 + 10, 46, 46, '', close, UI.red).setIcon(icon('close'), 22));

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
    this.segTeam = seg(y1, 1, 2, 'Takım', 'team', () => this.setMode('team'));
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
      const msg = this.lastLength === 'full' ? "Tam modda rastgele oynanmaz — Kısa'yı seç" : 'Özel eller sırayla oynanır';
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
    const who = team ? "2'ye 2 takım" : '1 kişi + 3 bot';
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
      `${state.mode === 'team' ? 'Takım' : 'Tekli'} · ${state.ruleOrder === 'random' ? 'Rastgele' : 'Sıralı'} · ${total} el`,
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

  /** Posta kutusu (N23): zarf, Küt Pass kartının solunda, üst kenarı kartla aynı hizada. */
  private buildPosta() {
    const x = 989;
    const y = 149;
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

  private buildSideCards() {
    const online = connection.available;
    this.netPaint = [];
    this.tileCard(146, 400, 'Arkadaşla', 'Oda kur ya da\nkodla katıl', 'team', 0x8a55ec, online ? undefined : 'YAKINDA', 0, () => {
      if (netYok(this)) return;
      const left = onlineLockLeft();
      if (left > 0) {
        const m = Math.floor(left / 60_000);
        const s = Math.ceil((left % 60_000) / 1000);
        showNotice(this, 'penalty', `Çıkış cezası: ${m > 0 ? `${m} dk ` : ''}${s} sn`);
        sfx.error();
        return;
      }
      if (this.updateFirst()) return; // §36 B5: oda eski sürümle kurulmaz
      const go = () => this.scene.start('lobby', {});
      if (!this.askAccount(go)) go();
    }, undefined, online);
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
    const paintDisk = (col: number) => disk.clear().fillStyle(col, 1).fillCircle(0, -44, 46).fillStyle(0xffffff, 0.22).fillCircle(0, -58, 30);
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
        showNotice(this, 'info', 'Online sunucu henüz yayında değil');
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

  private friendsWin: { close: () => void; c: Phaser.GameObjects.Container } | null = null;
  private friendsBadgeG: Phaser.GameObjects.Container | null = null;
  private friendsBadgeAt = { x: 0, y: 0 };
  private inviteC: Phaser.GameObjects.Container | null = null;

  private watchFriends() {
    this.friendsWin = null;
    this.inviteC = null;
    setWhere('menu');
    const off = onFriends(() => {
      this.paintFriendsBadge();
      this.showInvite();
    });
    this.events.once('shutdown', off);
    this.paintFriendsBadge();
    this.time.delayedCall(900, () => this.showInvite());
    // davet bağlantısı (§61: ?davet=KOD; eski ?arkadas=KOD da çalışır): Ekle sekmesi "istek gönder" ile açılır
    const params = new URLSearchParams(location.search);
    const q = params.get('davet') ?? params.get('arkadas');
    if (q && !this.registry.get('friendLinkUsed')) {
      this.registry.set('friendLinkUsed', true);
      const code = q.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      // §61 Faz B: yeni hesapsa davet edene bağlanır (arkadaş + ödül kaydı) ve alt şerit çıkar; değilse
      // (eski hesap, zaten davetle gelmiş, eski sunucu) bugünkü akış: Ekle sekmesi "istek gönder"
      void claimReferral(code).then((r) => {
        if (!this.scene.isActive()) return;
        if (!r) return void this.time.delayedCall(300, () => this.openFriendsWin('add', code));
        showReferralStrip(this, r);
        void refreshFriends();
      });
    }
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
    const bg = this.add.graphics();
    bg.fillStyle(0x06191b, 1);
    bg.fillCircle(x, y, 13);
    bg.fillStyle(0xe8483c, 1);
    bg.fillCircle(x, y, 11);
    this.friendsBadgeG = this.add.container(0, 0, [bg, txt(this, x, y + 0.5, String(Math.min(n, 99)), 13, '#fff', 900).setOrigin(0.5)]).setDepth(6);
  }

  /** Çağrı kartı: Botlarla Oyna yazısıyla alt çubuk arasında (y 498–586); menüde bir tane. Pencere açıkken ekranın en üstünde, pencerenin önünde. */
  private showInvite() {
    // K25a uyum: .at() iOS 15.4 öncesinde yok (15.0–15.3 Safari'de davet şeridi açılırken çökerdi)
    const invites = liveInvites();
    const inv = invites[invites.length - 1];
    const key = davetAnahtari(inv);
    if (this.inviteC?.active && this.inviteC.getData('key') === key) return;
    this.inviteC?.destroy();
    this.inviteC = null;
    if (!inv) return;
    const card = inviteCard(
      this,
      inv,
      DAVET_Y,
      (code) => {
        if (netYok(this)) return;
        dismissInvite(inv.ref);
        sfx.select();
        const go = () => this.scene.start('lobby', { join: code });
        if (!this.askAccount(go)) go();
      },
      () => dismissInvite(inv.ref),
    );
    card.setData('key', key);
    const place = () => {
      const p = davetYeri(this.modalOpen(), GAME_W);
      card.setPosition(p.x, p.y).setScale(p.scale);
    };
    place();
    const watch = this.time.addEvent({ delay: 100, loop: true, callback: place });
    card.once('destroy', () => watch.remove());
    this.inviteC = card;
    if (decorative()) {
      card.setAlpha(0);
      this.tweens.add({ targets: card, alpha: 1, duration: 220 });
    }
    sfx.select();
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
    const step = 128;
    const w = step * items.length + 24;
    const x0 = GAME_W / 2 - w / 2;
    const y = 640; // alt kenardan uzak (iPhone ana ekran çubuğu)
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3);
    g.fillRoundedRect(x0, y - 40 + 6, w, 84, 30);
    g.fillStyle(0x06191b, 0.92);
    g.fillRoundedRect(x0, y - 40, w, 84, 30);
    g.lineStyle(2, UI.stroke, 0.45);
    g.strokeRoundedRect(x0, y - 40, w, 84, 30);
    items.forEach((it, i) => {
      const cx = x0 + 12 + step / 2 + i * step;
      const b = new Button(this, cx, y - 8, 64, 58, '', it.onTap, it.color).setIcon(icon(it.ic), 32);
      const t = txt(this, cx, y + 31, it.label, 16, UI.cream, 900).setOrigin(0.5);
      if (it.friends) {
        const paint = (off: boolean) => {
          b.setColor(off ? NET_GRI : it.color).setAlpha(off ? NET_SOLUK : 1);
          t.setAlpha(off ? NET_SOLUK : 1);
        };
        paint(isOffline());
        this.netPaint.push(paint);
      }
      if (it.friends) this.friendsBadgeAt = { x: cx + 28, y: y - 36 };
      const dot = balonCiz(this, cx + 28, y - 36, it.badge ?? 0);
      if (it.label === 'Kurallar') this.rulesDot = dot; // alınacak ödül sayısı ya da "yeni" noktası (N8)
    });
  }

  /** Kısa öğretici ('basic') ya da uzun öğreticinin bir bölümü ('long'). */
  private startTutorial(kind: 'basic' | 'long' = 'basic', section = 0) {
    if (this.updateFirst()) return; // §36 B5
    haptic(HAPTIC.light);
    this.cameras.main.fadeOut(fadeDur(200), 7, 29, 21);
    this.cameras.main.once('camerafadeoutcomplete', () =>
      this.scene.start('table', { mode: 'solo', tutorial: kind, tutorialSection: kind === 'long' ? section : undefined } satisfies TableData),
    );
  }

  /** Hiç oynamamış, öğretici görmemiş oyuncu (mevcut oyunculara deneyim sorusu sorulmaz). */
  private isFreshPlayer(): boolean {
    return yeniOyuncu();
  }

  /** Uzun öğreticide kaldığın bölüm (hepsi bittiyse 0: baştan). */
  private longSection(): number {
    const n = profile().tutorialLong ?? 0;
    return n >= LONG_SECTIONS.length ? 0 : n;
  }

  /**
   * Deneyim seçimi (§26 A1): Tamamen yeniyim → uzun öğretici · Okey biliyorum → kısa ·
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
      { k: 'new', ic: 'cap', color: 0x2e9a5c, sub: 'Hiç okey oynamadım', tut: 'Uzun öğretici · 12 kısa bölüm' },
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
        if (it.k === 'new') this.startTutorial('long', this.longSection());
        else if (it.k === 'okey') this.startTutorial('basic');
      });
    });
    if (fromSettings) c.add(new Button(this, x0 + W - 8, y0 + 8, 46, 46, '', close, UI.red).setIcon(icon('close'), 22));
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
        this.whenFree(200, () => showDailyPopup(this, () => this.refreshVideo()));
        this.ustaMenu();
      }, UI.slate, 18),
    );
    popIn(this, c);
  }

  /** Öğretici kartı: uzun (kaldığın bölümden) ya da kısa öğretici. */
  private showTutorialChoice() {
    this.overlay?.destroy();
    const c = this.add.container(0, 0).setDepth(1200);
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
    const W = 620;
    const H = 420;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 22, 0x0c2c21, 0.98, UI.gold, 0.9);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'ÖĞRETİCİ'));
    const close = () => popOut(this, c);
    const n = profile().tutorialLong ?? 0;
    const total = LONG_SECTIONS.length;
    const sec = this.longSection();
    const longSub = n >= total ? 'Tamamlandı ✓ · baştan oyna' : n > 0 ? `Kaldığın yer: Bölüm ${sec + 1}/${total} · ${LONG_SECTIONS[sec]}` : `Hiç okey oynamamış biri için · ${total} kısa bölüm`;
    const exp = profile().experience;
    const rec = exp === 'new' ? 'long' : exp ? 'basic' : null;
    const row = (y: number, title: string, sub: string, color: number, ic: IconName, onPick: () => void, recommended: boolean) => {
      const b = new Button(this, GAME_W / 2, y, W - 80, 74, '', onPick, color, 20);
      c.add(b);
      c.add(this.add.image(x0 + 80, y, icon(ic)).setScale(0.42));
      c.add(txt(this, x0 + 116, y - 14, title + (recommended ? '  · sana önerilen' : ''), 20, '#ffffff', 900).setOrigin(0, 0.5));
      c.add(txt(this, x0 + 116, y + 14, sub, 15, '#e8f3ef', 800).setOrigin(0, 0.5));
    };
    row(y0 + 110, 'Uzun öğretici', longSub, UI.green, 'cap', () => this.startTutorial('long', sec), rec === 'long');
    row(y0 + 206, 'Kısa öğretici', '~3 dk · okey ya da Küt bilen için', UI.blue, 'bolt', () => this.startTutorial('basic'), rec === 'basic');
    if (n > 0 && n < total)
      c.add(new Button(this, GAME_W / 2, y0 + 290, 300, 46, 'Uzun öğreticiyi baştan başlat', () => this.startTutorial('long', 0), UI.slate, 15));
    c.add(new Button(this, GAME_W / 2, y0 + H - 51, 200, 54, 'Kapat', close, UI.slate, 18).setIcon(icon('close'), 22));
    popIn(this, c);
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

    const tabs = ['Temel', `Eller (${CONTRACTS.length})`, 'Kural & İşleme', 'Puan & Modlar'];
    const body = txt(this, x0 + 44, y0 + 130, '', 21, UI.cream, 700, { lineSpacing: 8, wordWrap: { width: Math.floor(W * 0.88) } }); // N41: satır en çok %88
    c.add(body);
    const tabBtns: Button[] = [];
    const pages = this.howToPages();
    // Eller sekmesi: başlık bandında "Liste | Örnekler" seçici; yalnız bu sekmede görünür. Her açılışta Liste.
    let ornek = false;
    let oSayfa = 0;
    const ex = this.add.container(0, 0);
    const sec = this.add.container(0, 0);
    c.add([ex, sec]);
    const setOrnek = (on: boolean) => {
      ornek = on;
      oSayfa = 0;
      show(1);
    };
    const listeBtn = new Button(this, x0 + W - 262, y0 + 40, 150, 44, 'Liste', () => setOrnek(false), UI.slate, 16);
    const ornekBtn = new Button(this, x0 + W - 104, y0 + 40, 150, 44, 'Örnekler', () => setOrnek(true), UI.slate, 16);
    sec.add([listeBtn, ornekBtn]);
    const drawExamples = () => {
      // 5 kural bir sayfa: solda ad, sağda taşlar, taşların altında renk körü için kısa yazı
      const per = 5;
      const n = Math.ceil(FULL_ORDER.length / per);
      const k = 0.35;
      const tw = 104 * k;
      const th = 144 * k;
      const rowH = 79;
      const top0 = y0 + 128;
      const nameX = x0 + 72;
      const colX = x0 + 310;
      const colR = x0 + W - 66;
      FULL_ORDER.slice(oSayfa * per, oSayfa * per + per).forEach((ci, r) => {
        const top = top0 + r * rowH;
        const pers = howToExample(CONTRACTS[ci].name);
        const nm = txt(this, nameX, top + 36, `${oSayfa * per + r + 1}.  ${CONTRACTS[ci].name}`, 18, UI.cream, 900).setOrigin(0, 0.5);
        if (nm.width > colX - 12 - nameX) nm.setScale((colX - 12 - nameX) / nm.width);
        ex.add(nm);
        let gx = colX;
        for (const p of pers) {
          p.forEach((t, j) => ex.add(this.add.image(gx + tw / 2 + j * (tw + 2), top + th / 2, tileKey(t)).setScale(k)));
          gx += p.length * (tw + 2) - 2 + 14;
        }
        const lt = txt(this, colX, top + th + 14, howToExampleText(pers), 14, UI.muted, 700).setOrigin(0, 0.5);
        if (lt.width > colR - colX) lt.setScale(Math.max(13 / 14, (colR - colX) / lt.width));
        ex.add(lt);
      });
      ex.add(txt(this, GAME_W / 2, y0 + H - 100, `${oSayfa + 1} / ${n}`, 17, UI.muted, 900).setOrigin(0.5));
      const midY = top0 + (per * rowH) / 2;
      const git = (d: number) => {
        oSayfa += d;
        show(1);
      };
      if (oSayfa > 0) ex.add(new Button(this, x0 + 32, midY, 52, 86, '‹', () => git(-1), UI.slate, 30));
      if (oSayfa < n - 1) ex.add(new Button(this, x0 + W - 32, midY, 52, 86, '›', () => git(1), UI.slate, 30));
    };
    const show = (p: number) => {
      ex.removeAll(true);
      sec.setVisible(p === 1);
      listeBtn.setSelected(!ornek, UI.slate);
      ornekBtn.setSelected(ornek, UI.slate);
      body.setVisible(!(p === 1 && ornek));
      if (p === 1 && ornek) {
        tabBtns.forEach((b, i) => b.setSelected(i === p, UI.slate));
        drawExamples();
        ex.setAlpha(0);
        this.tweens.add({ targets: ex, alpha: 1, duration: 160 });
        return;
      }
      let size = p === 1 ? 17 : 21;
      body.setText(pages[p]).setFontSize(size).setLineSpacing(p === 1 ? 5 : 8);
      // uzun sayfa düğmelerin altına girmesin: üstlerinde en az 14 px kalana dek küçülür
      while (body.height > H - 82 - 14 - 130 && size > 15) body.setFontSize(--size).setLineSpacing(6);
      tabBtns.forEach((b, i) => b.setSelected(i === p, UI.slate));
      body.setAlpha(0);
      this.tweens.add({ targets: body, alpha: 1, duration: 160 });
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

  private howToPages(): string[] {
    const odds = FULL_ORDER.map((i) => `${CONTRACTS[i].name} %${RANDOM_WEIGHTS[i]}`).join(' · ');
    return [
      [
        '•  Taşlar: 4 renk, 1–13, her taştan iki tane + sahte okey simgeli 2 okey (joker).',
        '•  Küt: aynı sayı, farklı renk (kırmızı 7 · sarı 7 · mavi 7).',
        '•  Seri: aynı renk, ardışık (mavi 4-5-6). Başa sarma yok: 12-13-1 olmaz. Yere en fazla 5 taşla dizilir (1–8 → 5\'li + 3\'lü).',
        '•  Herkese 14 taş; başlayana 15. Başlayanın fazlalık taşı herkese gösterilir.',
        '•  Sıran gelince ortadaki desteden ya da soldakinin attığı taştan çek, oyna, bir taş at. Yandan aldığın taşı aynı tur geri atamazsın.',
        '•  İstek: sıradaki yan taşı almazsa diğerleri ortadaki üst taşla birlikte isteyebilir; sıradaki sonra ortadan çeker.',
      ].join('\n'),
      FULL_ORDER.map((c, n) => `${String(n + 1).padStart(2, '\u2007')}.  ${CONTRACTS[c].name} — ${CONTRACTS[c].description}`).join('\n'),
      [
        '•  Her elin bir kuralı var (ör. 3\'lü küt). Kuralı açmadan per dizemez, işleyemez, bitemezsin.',
        '•  Kuralı açtığın sırada sadece kural iner; fazlalıklar sonraki sırada.',
        '•  Sonraki sıralarında per dizer, yerdeki perlere taş işlersin; bitebiliyorsan bitersin.',
        "•  Istakada bir taşa basılı tutunca yan yana duran per birlikte kalkar. Çift Eli'nde basılı tutunca yan yana duran çift kalkar.",
        "•  Aynı sırada bir serinin aynı ucuna en fazla 2 taş işlenir (3-4-5'e 6-7 olur; 8 sonraki sırada).",
        '•  Okeyi al: yerdeki okeyin yerini tutan taşı koy, okey senin olur, perin sahibine +50. Okeyi başkası işlediyse (yeşil ✓) ceza yazılmaz.',
        '•  Okeyi seriye işlerken perin sol yarısına bırakırsan başa, sağ yarısına bırakırsan sona işlenir.',
        '•  İşlek taş: pere işlenebilen ya da okeyin yerini tutan taş. Oyunda işaretlenmez (yalnız öğreticide parlar). Atarsan geri gelir, ortadan 1 taş daha çekersin, +50 ceza, sıra geçer.',
        '•  Son taşın kalınca onu ortaya vur ve bit ("Bitir!"); son taş işlek olsa da ceza yok.',
      ].join('\n'),
      [
        '•  Biten −50. Diğerleri elde kalanı yazar: 1–9 kendi sayısı, 10 ve üstü 10, okey 25.',
        '•  Okey ile bitiş ×2 (−100), çift okey ×4 (−200). Çift Eli\'nde her şey ayrıca ×2.',
        '•  Takım: karşılıklı oturanlar ortaktır; karşı takım iki elin toplamını yazar.',
        `•  ${CONTRACTS.length} el sonunda en düşük toplam puan kazanır.`,
        `•  Sıralı mod: kurallar 1→${CONTRACTS.length}. Rastgele mod: her el oranlarla çekilir, aynı kural art arda gelmez, en fazla ${RANDOM_MAX_REPEAT} kez gelir.`,
        `•  Uzunluk: Tam ${CONTRACTS.length} el · Kısa 5 el · Özel Eller 4 el (Çift Eli ve Elden Bitme sırayla). Rastgele yalnız Kısa modda.`,
        `•  Oranlar: ${odds}`,
      ].join('\n'),
    ];
  }
}
