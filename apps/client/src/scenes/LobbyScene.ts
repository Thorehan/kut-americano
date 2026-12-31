import Phaser from 'phaser';
import { CONTRACTS, CUSTOM_BASE, type CustomContract, FULL_ORDER, GameMode, LobbyInfo, ORDER_MAX, ORDER_MAX_TESTER, RuleOrder, SHORT_ORDER, SWAP_REQ_MS, ServerMsg, contractAt, customName, normalizeCode, ciftOkeyOn } from '@kut/core';
import { OnlineController, PauseFields } from '../controller';
import { GAME_H, GAME_W, RENDER_SCALE, UI } from '../layout';
import { HAPTIC, applyMotion, decorative, fadeDur } from '../ui/tokens';
import { connection } from '../net/connection';
import { haptic, sfx } from '../sfx';
import { createTextures } from '../textures';
import { Button } from '../ui/Button';
import { promptText, shareLink } from '../ui/htmlPrompt';
import { fitText, header, onTap, panel, popIn, popOut, pressable, txt } from '../ui/text';
import { sheetIn, sheetOut } from '../ui/backdrop';
import { HandsInfo, Under, infoBadge, showHandsInfo } from '../ui/handsInfo';
import { avatar, groove, menuBackdrop } from '../ui/hud';
import { ownerPill, ownerPillWidth, ownerSeal } from '../ui/ownerMark';
import { ciftOkeySeal } from '../ui/ciftOkeyRozet';
import { formBack } from '../ui/formWindow';
import { accountAsked } from '../ui/login';
import { renamePlayer } from '../ui/rename';
import { noticeOpen, showNotice } from '../ui/notice';
import { HAZIR_BEKLE_MS, HazirBasis, hazirOda } from '../hazirBasis';
import { gorevNotlariAl } from '../gorevNotu';
import { kopukOyunuKapat } from '../kopukSonu';
import { gameKey } from '../oyunIzi';
import { kutuNotuAl } from '../kutuNotu';
import { icon } from '../ui/icons';
import { paylasAdresi } from '../paylasAdresi';
import { playerCard, profile } from '../profile';
import { holdBanners } from '../ui/rewards';
import { TEAMS } from '../ui/team';
import { HANDS_MAX, customHandsOn, customKey, myHands, packCustoms, withMine } from '../customHands';
import { openCustomEditor } from '../ui/customEditor';
import { openCustomList } from '../ui/customList';
import { estimateMinutes, handsBrief, handsSummary, roomHands, shortOf } from '../ui/roomRules';
import { accountToken, isOwnerAccount } from '../account';
import { openFriends } from '../ui/friends';
import { parcaGeri } from '../ui/parcaGeri';
import { DavetIzle } from '../ui/davetIzle';
import { sekmeIzle } from '../ui/baskaSekme';
import { yeniMactanOnce } from '../ui/surenKart';
import { DAVET_DERINLIK_EKRAN } from '../view/davetKarti';
import { ustaGeri, ustaIpucu } from '../ui/anlatici';
import { odaIpucu } from '../ustaIpucu';
import { ustaTam } from '../ui/ustaCiz';
import { friendsAvailable, setWhere } from '../net/friends';

export interface LobbyData {
  /** Davet linkinden gelen oda kodu. */
  join?: string;
  /** `join` bağlantıyla (?oda=) geldi: süren oyun sorulmadan girilir. */
  baglanti?: true;
  /** Maç bulmadan gelen oda + bilet: doğrudan maç odasına girilir. */
  match?: { code: string; ticket: string };
}

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* depolama yok */
  }
}

export function playerName(): string {
  return profile().name;
}

/** Online odada görünen avatar ve renk (profilden). */
function look() {
  const p = profile();
  return { avatar: p.avatar, color: p.color, card: playerCard() };
}

/** Online lobi: oda kur / koda katıl / odada bekle, kurucu başlatır. */
export class LobbyScene extends Phaser.Scene {
  private view: Phaser.GameObjects.Container | null = null;
  private status!: Phaser.GameObjects.Text;
  private nameT!: Phaser.GameObjects.Text;
  private lobby: LobbyInfo | null = null;
  private hazir = new HazirBasis();
  private unsub: (() => void)[] = [];
  private createMode: GameMode = 'solo';
  private createOrder: RuleOrder = 'classic';
  /** Oda kurarken seçilen eller (null = tüm eller). */
  private createRules: number[] | null = null;
  /** createRules içindeki CUSTOM_BASE + i numaralarının tanımları (§82). */
  private createCustoms: CustomContract[] = [];
  /** Odaya özel el yollandı, sunucunun yankısı bekleniyor (eski sunucu alanı yok sayar). */
  private customSent = false;
  private picker: Phaser.GameObjects.Container | null = null;
  private leaving = false;
  /** Maç Ara odasına (biletle ya da sayfa yenilenince jetonla) girişin yanıtı bekleniyor; oda kur / katıl ekranı açılınca biter. */
  private macGirisi = false;
  /** "Odaya giriliyor…" açılır penceresi ve zaman aşımı. */
  private busy: Phaser.GameObjects.Container | null = null;
  private busyTimer: Phaser.Time.TimerEvent | null = null;
  private busyRetry: (() => void) | null = null;
  /** Kurucunun ayar paneli (alttan açılır) ve açık mı (lobi güncellenince yeniden çizilir). */
  private sheet: Phaser.GameObjects.Container | null = null;
  /**
   * Panel yeniden çizilirken görünmez tam ekran engel (§45): yeni nesneler ancak bir sonraki karenin
   * başında dokunulabilir olur; o arada gelen dokunuş (± düğmelerine hızlı basış) alttaki koltuklara ve
   * düğmelere geçmesin. Engel yalnız o ara için açıktır (yoksa karartmaya dokunup kapatmayı da yutar);
   * panel kapanınca kalkar.
   */
  private sheetGuard: Phaser.GameObjects.Zone | null = null;
  private sheetOpen = false;
  /** Panelde değiştirilen, sunucudan henüz dönmemiş gelişmiş sıra (null = kapat). */
  private draft: { order: number[] | null; customs: CustomContract[]; at: number } | null = null;
  /** Test oyuncusunun az önce değiştirdiği el sınırı (sunucudan dönene dek; art arda dokunuşlar üst üste eklensin). */
  private limitDraft: { max: number; at: number } | null = null;
  /** Şeritte kutucuk sürükleniyor: gelen lobi bırakınca çizilir. */
  private dragging = false;
  private renderPending = false;
  /** Bekleyen yeniden çizim ne zamandan beri bekliyor (parmak basılıyken gelen lobi). */
  private pendingSince = 0;
  /**
   * Gelen yer isteği kartı: oda görünümünden ayrı yaşar ve aynı istek sürdükçe yerinde güncellenir
   * (Kabul / Reddet nesneleri yeniden kurulmaz; basış ile parmak kalkışı aynı butonda kalır).
   */
  private swapCard: { key: string; c: Phaser.GameObjects.Container; update: (l: LobbyInfo) => void } | null = null;
  /** Kurucu olmayanın açtığı "Oynanacak eller" penceresi. */
  private handsPop: Phaser.GameObjects.Container | null = null;
  /** Oynanacak eller bilgi penceresi (§54 K2) ve hangi ekranın üstünde açıldığı. */
  private handsInfo: HandsInfo | null = null;
  private handsInfoOn: 'home' | 'sheet' | null = null;
  private pageHeader: Phaser.GameObjects.Container | null = null;
  /** Dolu koltuğa dokununca açılan "Yer iste" baloncuğu. */
  private seatPop: Phaser.GameObjects.Container | null = null;
  /** Test oyuncusu bildirimi bu oda için gönderildi. */
  private testerSent = '';
  /** Geri bildirim için önceki lobi (yer isteğinin sonucu, yeni koltuk). */
  private prevLobby: LobbyInfo | null = null;

  constructor() {
    super('lobby');
  }

  create(data: LobbyData) {
    this.cameras.main.setZoom(RENDER_SCALE).centerOn(GAME_W / 2, GAME_H / 2);
    applyMotion(this); // "Animasyonları azalt" (§26 G6)
    this.cameras.main.fadeIn(fadeDur(200), 7, 29, 21);
    createTextures(this);
    // önceki sahneden kalan rozet şeritleri (§26 C): kutu ve görev satırları önce, üst üste binmesinler
    let notlar = false;
    holdBanners(this, () => !notlar || noticeOpen(this));
    menuBackdrop(this);
    this.input.on('pointerdown', () => sfx.unlock());
    this.view = null;
    this.lobby = null;
    this.leaving = false;
    this.macGirisi = false;
    this.busy = null;
    this.busyTimer = null;
    this.sheet = null;
    this.sheetGuard = null;
    this.sheetOpen = false;
    this.draft = null;
    this.limitDraft = null;
    this.dragging = false;
    this.renderPending = false;
    this.pendingSince = 0;
    this.hazir.sil();
    this.swapCard = null;
    this.surenSoru = null;
    this.handsPop = null;
    this.seatPop = null;
    this.prevLobby = null;
    this.joinCode = '';
    this.createOrder = load('kut-rule-order') === 'random' ? 'random' : 'classic';
    this.createMode = load('kut-last-mode') === 'team' ? 'team' : 'solo';

    // üst çubuk
    new Button(this, 48, 44, 56, 56, '', () => this.backToMenu(), UI.slate).setIcon(icon('back'), 30);
    this.pageHeader = header(this, GAME_W / 2, 44, 'ONLINE ODA');
    // oyuncu çipi: avatar + isim + düzenle (isim değişikliği video ister: C8)
    const p = profile();
    const g = this.add.graphics();
    panel(g, GAME_W - 316, 14, 300, 60, 30, UI.panel, 0.92, UI.stroke, 1);
    const av = this.add.graphics();
    avatar(this, av, GAME_W - 282, 44, 22, p.color, p.avatar, p.frame);
    if (isOwnerAccount()) ownerSeal(this, GAME_W - 282 - 17, 27, 9); // §64: kendi yapımcı mührü
    this.nameT = txt(this, GAME_W - 250, 44, '', 19, '#fff', 900).setOrigin(0, 0.5);
    // N41: çipin sağ kenarından 16 px (dokunma alanı 48×48 kalır)
    new Button(this, GAME_W - 53, 44, 42, 42, '', () => this.editName(), UI.amber).setIcon(icon('edit'), 22).setHitSize(48, 48);
    this.fitName();
    this.status = txt(this, GAME_W / 2, 700, '', 15, UI.muted, 800).setOrigin(0.5, 1);

    this.events.once('shutdown', () => {
      this.unsub.forEach((u) => u());
      this.unsub = [];
    });

    this.time.delayedCall(600, () => {
      const not = kutuNotuAl();
      // oda kur/katıl kartlarının altındaki boşluk; odadayken orası dolu, üstte çıkar
      const yer = this.lobby ? {} : { y: 684 };
      if (not) showNotice(this, 'info', not, yer);
      gorevNotlariAl().forEach((t) => showNotice(this, 'success', t, yer));
      notlar = true;
    });

    if (!connection.available) {
      this.showOffline();
      return;
    }

    this.unsub.push(connection.on((m) => this.onMsg(m)));
    this.unsub.push(
      connection.onStatus((st) => {
        this.hazirUnut();
        if (st === 'connecting') this.setStatus('Sunucuya bağlanılıyor…');
        else if (st === 'open') this.setStatus('');
        else if (st === 'closed' && !this.leaving && !connection.tasindi) this.setStatus('Bağlantı koptu, yeniden deneniyor…', true);
      }),
    );

    this.unsub.push(connection.onTasindi(() => this.hideBusy())); // "bağlanıyor" pencerenin üstünde kalmasın
    this.sekme = sekmeIzle(this, 4700);

    // oda çağrısı kartı (menüdekinin aynısı) ekranın üstünde; odaya ya da maça bağlanılırken çıkmaz
    new DavetIzle(this, {
      derinlik: DAVET_DERINLIK_EKRAN,
      gizle: () => !!this.busy || !!this.lobby?.match || !!this.lobby?.started,
      oda: () => this.lobby?.code,
      katil: (c) => this.davetKatil(c),
    });

    const code = data?.join ? normalizeCode(data.join) : '';
    const session = connection.session;
    if (session) {
      // Yarım kalan oda: aynı odaya bağlan, koltuğu jetonla geri al
      this.macGirisi = !!session.mac; // şimdi okunur: 'fatal' hatada oturum dinleyicilerden önce silinir
      this.setStatus('Odaya geri dönülüyor…');
      this.showBusy('Odaya geri dönülüyor…', () => connection.openRoom(session.code));
      if (connection.status === 'open') connection.send({ t: 'rejoin', code: session.code, token: session.token });
      else connection.openRoom(session.code);
    } else if (data?.match) {
      // maç bulundu: biletle maç odasına gir, herkes gelince oyun kendiliğinden başlar
      this.clearView();
      this.macGirisi = true;
      const { code: mc, ticket } = data.match;
      const go = () => {
        connection.openRoom(mc);
        connection.send({ t: 'join', code: mc, name: playerName(), ticket, ...look() });
      };
      this.showBusy('Masa hazırlanıyor…', go);
      go();
    } else if (code.length === 4) {
      this.showHome();
      if (data.baglanti) this.join(code);
      else this.odayaGir(code);
    } else {
      this.showHome();
    }
  }

  private setStatus(s: string, warn = false) {
    this.status.setText(s).setColor(warn ? UI.redHex : UI.muted);
  }

  /**
   * Maç Ara oyunu bitti: odası yeniden oynanmaz, ondan çıkılır ve oda kur / katıl ekranı açılır. (Arkadaş odasında
   * oyun bitince odada kalınır.)
   */
  private macBitti() {
    this.leaving = true; // kapanan bağlantı "koptu" diye yazılmasın
    connection.leave();
    this.time.delayedCall(300, () => (this.leaving = false));
    this.setStatus('');
    this.showHome();
  }

  /** Maç Ara'dan gelinen odaya girilemedi: ana menüye dönülür, sunucunun yazısı orada görünür. */
  private macaGirilemedi(yazi: string) {
    this.leaving = true;
    connection.close();
    this.registry.set('macNotu', yazi);
    this.scene.start('menu');
  }

  private onMsg(m: ServerMsg) {
    if (this.leaving) return;
    if (m.t === 'lobby' || m.t === 'state' || m.t === 'error' || m.t === 'left') this.hideBusy();
    if (m.t === 'lobby') {
      if (this.lobby?.code !== m.lobby.code) this.hazir.sil();
      this.hazir.bildirildi(!!m.lobby.seats[m.lobby.yourSeat]?.ready);
      this.lobby = m.lobby;
      if (this.customSent) {
        this.customSent = false;
        if (!m.lobby.custom) showNotice(this, 'warn', 'Sunucu özel eli henüz desteklemiyor');
      }
      // panelde az önce yapılan değişiklik sunucudan döndüyse (ya da çok beklendiyse) taslak biter
      const d = this.draft;
      if (d && (sameList(m.lobby.order?.length ? m.lobby.order : null, d.order) || Date.now() - d.at > 1500)) this.draft = null;
      const ld = this.limitDraft;
      if (ld && (m.lobby.maxRounds === ld.max || Date.now() - ld.at > 1500)) this.limitDraft = null;
      // kutucuk sürüklenirken ya da parmak bir butona basılıyken ekran yeniden çizilmez; parmak
      // kalkınca çizilir (update). Yoksa basılan buton yok edilip yenisi kurulur, parmak kalkışı yeni
      // nesneye gider ve dokunuş kaybolur (Kabul bir kez böyle boşa gitti, §28 Paket 3).
      if (!m.lobby.started && !m.lobby.match && (this.dragging || this.pointerDown())) {
        if (!this.renderPending) this.pendingSince = Date.now();
        this.renderPending = true;
        return;
      }
      this.renderPending = false;
      // maç odası: kurucu/başlat yok, oyuncular bağlanınca kendiliğinden başlar
      if (m.lobby.match) {
        if (!m.lobby.started) {
          this.showBusy('Oyuncular masaya oturuyor…', () => this.backToMenu());
          // oda en geç ~20 sn içinde kendiliğinden başlar: 'ulaşılamadı' uyarısı çıkmasın
          this.busyTimer?.remove(false);
          this.busyTimer = null;
        }
      } else if (!m.lobby.started) this.showRoom(m.lobby);
    } else if (m.t === 'state') {
      // Oyun başladı (ya da oyuna geri dönüldü)
      if (m.view.phase === 'gameOver') {
        if (m.odulYok) kopukOyunuKapat(gameKey(m.view));
        // biten oyunun son durumu: arkadaş odasında lobide kal
        if (this.lobby?.match) this.macBitti();
        return;
      }
      this.goTable(m.view, m.online, m.events?.some((e) => e.type === 'roundStart') ?? false, m.turnLeft, m.deal, m.nextLeft, m.nextReady, m.nextGo, m);
    } else if (m.t === 'error' && m.reason === 'kayit') {
      // giriş sistemi: uyarı yerine "hesabını tamamla"; tamamlanınca davet bağlantısındaki odaya yeniden girilir
      this.setStatus('');
      this.showHome();
      const code = this.joinCode;
      void accountAsked(this, m.message).then((ok) => {
        if (!this.sys.isActive()) return;
        this.fitName();
        if (ok && code) this.join(code);
      });
    } else if (m.t === 'error') {
      this.hazirUnut();
      sfx.error();
      haptic(HAPTIC.strong);
      // §38: sunucunun uyarısı uyarı kartında (durum satırı bağlantı durumuna kalır)
      this.setStatus('');
      if (m.fatal && (this.macGirisi || this.lobby?.match)) return this.macaGirilemedi(m.message);
      showNotice(this, 'warn', m.message);
      if (m.fatal && !this.lobby) this.showHome();
    } else if (m.t === 'left') {
      this.lobby = null;
      this.showHome();
    }
  }

  /** Ekrana basılı bir parmak (ya da fare tuşu) var mı. */
  private pointerDown(): boolean {
    return this.input.manager.pointers.some((p) => p.isDown);
  }

  /** Basış sırasında gelen lobi, parmak kalkınca çizilir (takılı kalan basışta en geç 1,5 sn sonra). */
  update() {
    if (!this.renderPending || this.dragging) return;
    if (this.pointerDown() && Date.now() - this.pendingSince < 1500) return;
    this.renderPending = false;
    const l = this.lobby;
    if (l && !l.started && !l.match) this.showRoom(l);
  }

  private goTable(view: import('@kut/core').GameState, online: boolean[], roundStart = false, turnLeft?: number, deal?: import('@kut/core').DealInfo, nextLeft?: number, nextReady?: boolean[], nextGo?: boolean, pf: PauseFields = {}) {
    const ctrl = new OnlineController(connection, { view, online, turnLeft, nextLeft, nextReady, nextGo, deal, pause: pf.pause, pauseVote: pf.pauseVote, pauseCan: pf.pauseCan });
    // oyun şimdi başladıysa süre halkaları sunucunun el başı beklemesini hesaba katar
    this.scene.start('table', { mode: view.mode, ruleOrder: view.ruleOrder, online: ctrl, match: !!this.lobby?.match, roundStartAt: roundStart ? Date.now() : undefined });
  }

  /** Koltuk başka sekmeye geçince açılan pencere. */
  private sekme: ReturnType<typeof sekmeIzle> | null = null;
  private friendsWin: ReturnType<typeof openFriends> | null = null;

  /** Android geri tuşu: açık pencere kapanır, bağlanma penceresi açıksa iptal, değilse ana menü (odadaysa odadan çıkar). */
  onBack(): boolean {
    if (this.sekme?.acik()) return true; // oyuncu düğmelerden seçer
    if (this.surenSoru?.()) return true;
    if (formBack() || parcaGeri(this) || ustaGeri(this) || this.friendsWin?.geri()) return true;
    if (this.handsInfo) this.closeHandsInfo();
    else if (this.seatPop) this.closeSeatPop();
    else if (this.handsPop) this.closeHandsPop();
    else if (this.sheet) this.closeSheet();
    else if (this.busy) this.cancelBusy();
    else this.backToMenu();
    return true;
  }

  /** Karttan "Katıl": odadaysa önce o odadan çıkar (geri düğmesindeki gibi), sonra çağrıldığı odaya girer. */
  private davetKatil(code: string) {
    if (!this.lobby) return this.odayaGir(code);
    this.leaving = true;
    this.input.enabled = false;
    connection.leave(); // bağlantıyı 150 ms sonra kapatır: yenisi ondan sonra açılır
    this.time.delayedCall(300, () => this.scene.restart({ join: code } satisfies LobbyData));
  }

  private backToMenu() {
    if (this.lobby) {
      this.leaving = true;
      connection.leave();
    }
    this.scene.start('menu');
  }

  /** §60: ad kalem düğmesinin altına girmez (kalem GAME_W−68'de başlar): önce küçülür, sonra "…". */
  private fitName() {
    fitText(this.nameT, playerName(), 168, 19, 15);
  }

  private async editName() {
    if (await renamePlayer(this, { x: GAME_W - 170, y: 100 })) this.fitName();
  }

  // ---------------------------------------------------------------- görünümler

  // ---------------------------------------------------------------- bağlanıyor penceresi

  private static readonly BUSY_TIMEOUT = 12000;

  /** Küçük "bağlanıyor" penceresi: dönen taş, nokta animasyonu, İptal. Zaman aşımında yardım metni + Tekrar Dene. */
  private showBusy(title: string, retry: () => void) {
    this.hideBusy();
    this.busyRetry = retry;
    const cx = GAME_W / 2;
    const cy = GAME_H / 2;
    const c = this.add.container(0, 0).setDepth(5000);
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive();
    const g = this.add.graphics();
    panel(g, cx - 230, cy - 100, 460, 200, 18, UI.panel, 0.97, UI.stroke, 1);
    const tile = this.add.image(cx - 150, cy - 22, 'tile-joker').setScale(0.42);
    if (decorative()) this.tweens.add({ targets: tile, angle: 360, duration: 1400, repeat: -1, ease: 'Sine.easeInOut' }); // "Animasyon: az": taş sabit
    const t = fitText(txt(this, cx - 100, cy - 40, '', 22, UI.goldHex, 900).setOrigin(0, 0.5), title, 230 + 100 - 24, 22, 16, false);
    const sub = txt(this, cx - 100, cy - 6, 'Sunucuya bağlanılıyor', 15, UI.muted, 800).setOrigin(0, 0.5);
    let dots = 0;
    const dotTimer = this.time.addEvent({ delay: 400, loop: true, callback: () => sub.setText('Sunucuya bağlanılıyor' + '.'.repeat((dots = (dots + 1) % 4))) });
    const cancel = new Button(this, cx, cy + 58, 160, 46, 'İptal', () => this.cancelBusy(), UI.slate, 17);
    c.add([dim, g, tile, t, sub, cancel]);
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 160 });
    this.busy = c;
    c.once('destroy', () => dotTimer.remove(false));

    this.busyTimer = this.time.delayedCall(LobbyScene.BUSY_TIMEOUT, () => {
      if (!this.busy) return;
      dotTimer.remove(false);
      tile.setVisible(false);
      this.tweens.killTweensOf(tile);
      g.clear();
      panel(g, cx - 300, cy - 150, 600, 300, 18, UI.panel, 0.97, UI.red, 1);
      t.setPosition(cx, cy - 112).setOrigin(0.5).setText('Sunucuya ulaşılamadı').setColor(UI.redHex);
      sub
        .setPosition(cx, cy - 20)
        .setOrigin(0.5)
        .setAlign('center')
        .setWordWrapWidth(540)
        .setLineSpacing(4)
        .setText('İnternet bağlantını kontrol et.\nBazı internet sağlayıcıları oyun sunucusunu engelleyebilir; Wi-Fi\'den mobil veriye ya da tersine geçip yeniden dene.');
      cancel.setPosition(cx - 100, cy + 100);
      const again = new Button(this, cx + 100, cy + 100, 180, 50, 'Yeniden Dene', () => {
        const r = this.busyRetry;
        connection.close();
        if (r) {
          this.showBusy(title, r);
          r();
        }
      }, UI.green, 17);
      c.add(again);
      c.addAt(ustaTam(this, 220, 554, 0.775, 'uzgun', 'uzgun'), 1); // karartmanın üstünde, pencerenin arkasında
      sfx.error();
    });
  }

  private hideBusy() {
    this.busyTimer?.remove(false);
    this.busyTimer = null;
    if (this.busy) {
      const b = this.busy;
      this.busy = null;
      this.tweens.add({ targets: b, alpha: 0, duration: 120, onComplete: () => b.destroy() });
    }
  }

  private cancelBusy() {
    this.hideBusy();
    this.busyRetry = null;
    this.leaving = true;
    connection.close();
    this.leaving = false;
    this.setStatus('');
    if (this.lobby?.match) this.scene.start('menu');
    else if (!this.lobby) this.showHome();
  }

  private clearView() {
    this.view?.destroy();
    this.view = this.add.container(0, 0);
    return this.view;
  }

  private showOffline() {
    const c = this.clearView();
    const g = this.add.graphics();
    panel(g, GAME_W / 2 - 360, 200, 720, 300, 24, UI.panel, 0.95, UI.gold, 0.7);
    c.add(g);
    c.add(txt(this, GAME_W / 2, 236, 'Online oyun şu an kapalı', 26, UI.goldHex, 900).setOrigin(0.5, 0));
    c.add(
      txt(
        this,
        GAME_W / 2,
        290,
        'Şimdilik botlarla tekli ya da eşli oynayabilirsin.',
        18,
        UI.cream,
        700,
        { align: 'center', lineSpacing: 8 },
      ).setOrigin(0.5, 0),
    );
    c.add(new Button(this, GAME_W / 2, 430, 260, 64, 'Botlarla Oyna', () => this.scene.start('menu'), UI.green, 20));
  }

  private showHome() {
    setWhere('menu');
    this.macGirisi = false;
    this.lobby = null;
    this.prevLobby = null;
    this.closeSeatPop();
    this.closeHandsPop();
    this.closeHandsInfo();
    this.closeSwapCard();
    if (this.sheet) this.closeSheet();
    const c = this.clearView();
    ustaIpucu(this, 'lobi', { gecerli: () => !this.lobby });

    // Oda kur kartı
    const g = this.add.graphics();
    panel(g, 90, 110, 520, 500, 26, UI.panel, 0.92, UI.green, 0.9);
    panel(g, 670, 110, 520, 500, 26, UI.panel, 0.92, UI.blue, 0.9);
    c.add(g);
    c.add(header(this, 350, 110, 'ODA KUR', UI.green));
    c.add(txt(this, 350, 160, 'Kodu arkadaşlarına gönder; boş koltuklarda bot oynar.', 15, UI.cream, 800).setOrigin(0.5, 0));
    // §54 K2: kartın sağ üstünde "i" (dokunma 86×86: 529–615 × 103–189; orada dokunulabilir başka şey yok)
    // N41: köşeden 6 px içeri (daire üstte 18, sağda 20 px; köşe rozeti)
    c.add(infoBadge(this, 572, 146, 18, () => this.showCreateInfo()));
    const rows = [262, 352, 442];
    const grooves = this.add.graphics();
    for (const gy of rows) {
      grooves.fillStyle(0x06191b, 0.75);
      grooves.fillRoundedRect(150, gy - 31, 440, 62, 24);
    }
    c.add(grooves);
    c.add(txt(this, 140, rows[0] - 46, 'MOD', 13, UI.muted, 900));
    const solo = new Button(this, 260, rows[0], 208, 50, 'Tekli', () => setMode('solo'), UI.slate, 17).setIcon(icon('user'), 22);
    const team = new Button(this, 480, rows[0], 208, 50, "Eşli 2'ye 2", () => setMode('team'), UI.slate, 17).setIcon(icon('team'), 22);
    c.add(txt(this, 140, rows[1] - 46, 'SIRA', 13, UI.muted, 900));
    const classic = new Button(this, 260, rows[1], 208, 50, 'Sıralı', () => setOrder('classic'), UI.slate, 17).setIcon(icon('list'), 22);
    const random = new Button(this, 480, rows[1], 208, 50, 'Rastgele', () => setOrder('random'), UI.slate, 17).setIcon(icon('dice'), 22);
    c.add(txt(this, 140, rows[2] - 46, 'ELLER', 13, UI.muted, 900));
    const all = new Button(this, 260, rows[2], 208, 50, 'Tüm eller', () => setRules(null), UI.slate, 17).setIcon(icon('star'), 22);
    const pick = new Button(this, 480, rows[2], 208, 50, '', () => this.pickRules(this.createRules, this.createCustoms, (r, customs) => setRules(r, customs)), UI.slate, 17).setIcon(icon('check'), 22);
    const setMode = (m: GameMode) => {
      this.createMode = m;
      solo.setSelected(m === 'solo', UI.slate);
      team.setSelected(m === 'team', UI.slate);
    };
    const setOrder = (o: RuleOrder) => {
      // seçili eller her zaman sırayla oynanır
      if (o === 'random' && this.createRules) {
        showNotice(this, 'info', 'Seçili eller sırayla oynanır');
        return;
      }
      this.createOrder = o;
      classic.setSelected(o === 'classic', UI.slate);
      random.setSelected(o === 'random', UI.slate);
    };
    const setRules = (r: number[] | null, customs: CustomContract[] = []) => {
      this.createRules = r;
      this.createCustoms = customs;
      all.setSelected(!r, UI.slate);
      pick.setSelected(!!r, UI.slate).setLabel(r ? `Seçili · ${r.length} el` : 'Elleri seç');
      if (r) setOrder('classic');
      random.setAlpha(r ? 0.5 : 1);
    };
    setMode(this.createMode);
    setOrder(this.createOrder);
    setRules(this.createRules, this.createCustoms);
    c.add([solo, team, classic, random, all, pick]);
    c.add(new Button(this, 350, 540, 300, 72, 'Oda Kur', () => this.yeniOda('Oda kur', () => this.createRoom()), UI.green, 22).setIcon(icon('plus'), 26));

    // Katıl kartı
    c.add(header(this, 930, 110, 'ODAYA KATIL', UI.blue));
    c.add(txt(this, 930, 160, 'Arkadaşının verdiği 4 haneli kodu gir.', 15, UI.cream, 800).setOrigin(0.5, 0));
    ['tile-red-1', 'tile-blue-2', 'tile-yellow-3', 'tile-black-4'].forEach((k, i) =>
      c.add(this.add.image(930 - 117 + i * 78, 330, k).setScale(0.5).setAngle((i - 1.5) * 4)),
    );
    c.add(new Button(this, 930, 540, 300, 72, 'Kodu Gir', () => this.askCode(), UI.blue, 22).setIcon(icon('edit'), 24));
  }

  private createRoom() {
    save('kut-rule-order', this.createOrder);
    save('kut-last-mode', this.createMode);
    this.setStatus('Oda kuruluyor…');
    const go = () => {
      connection.openNew();
      connection.send({ t: 'create', name: playerName(), mode: this.createMode, ruleOrder: this.createOrder, rules: this.createRules, ...(this.createCustoms.length ? { custom: this.createCustoms } : {}), ...look() });
      this.customSent = this.createCustoms.length > 0;
    };
    this.showBusy('Oda kuruluyor…', go);
    go();
  }

  private async askCode() {
    const v = await promptText({ title: 'Oda kodu', placeholder: 'ABCD', maxLength: 4, upper: true, okLabel: 'Katıl' });
    if (!v) return;
    this.odayaGir(normalizeCode(v));
  }

  private surenSoru: (() => boolean) | null = null;

  /** Süren oyun varsa önce sorulur; `yazi`: sorudaki alt düğme. */
  private yeniOda(yazi: string, bas: () => void) {
    this.surenSoru = yeniMactanOnce(this, 4200, { yazi, bas }, () => {
      if (connection.surenDon()) this.scene.restart({} satisfies LobbyData);
    });
  }

  private odayaGir(code: string) {
    if (code.length !== 4) return this.join(code); // geçersiz kod uyarısı
    this.yeniOda('Odaya gir', () => this.join(code));
  }

  /** Son girilmek istenen oda (kayıt istenirse sonrasında yeniden denenir). */
  private joinCode = '';

  private join(code: string) {
    if (code.length !== 4) {
      showNotice(this, 'warn', 'Oda kodu 4 haneli olmalı');
      return;
    }
    this.joinCode = code;
    this.setStatus(`${code} odasına katılınıyor…`);
    const go = () => {
      connection.openRoom(code);
      connection.send({ t: 'join', code, name: playerName(), ...look() });
    };
    this.showBusy(`${code} odasına giriliyor…`, go);
    go();
  }

  // ---------------------------------------------------------------- bekleme odası (§28 D, E)

  /** Masa üstten: görünüm koltuğu → konum (0 sen/alt, 1 sağ, 2 üst, 3 sol; masa ekranındaki gibi). */
  private static readonly SEAT_POS = [
    { x: 640, y: 418 },
    { x: 880, y: 306 },
    { x: 640, y: 194 },
    { x: 400, y: 306 },
  ];
  /** Koltuk kartı: telefonda alt yazılar okunaklı olsun diye büyük (yazılar ≥ 18–22 dünya px ≈ 9,5–11,5 CSS px). */
  private static readonly SEAT_W = 272;
  private static readonly SEAT_H = 104;

  /** Davet Et altında küçük seçim (§54 K8). */
  private inviteChoice(x: number, y: number, share: () => Promise<void>) {
    const l = this.lobby;
    if (!l) return;
    const m = this.add.container(0, 0).setDepth(1400);
    const shield = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.35).setOrigin(0).setInteractive();
    onTap(shield, () => m.destroy());
    m.add(shield);
    const w = 330;
    const h = 170;
    const mx = Math.min(x - w / 2, GAME_W - w - 12);
    const my = y + 34;
    const g = this.add.graphics();
    panel(g, mx, my, w, h, 18, 0x0c2c21, 0.99, UI.gold, 1);
    m.add(g);
    const pick = (fn: () => void) => () => {
      m.destroy();
      fn();
    };
    m.add(
      new Button(this, mx + w / 2, my + 48, w - 30, 62, 'Arkadaşını çağır', pick(() => {
        const cur = this.lobby ?? l;
        this.friendsWin = openFriends(this, {
          mode: 'room',
          depth: 1500,
          room: { code: cur.code, mode: cur.mode, length: cur.length === 'full' ? 'full' : 'short', n: cur.seats.filter((st) => st?.human).length },
        });
      }), UI.green, 19).setIcon(icon('team'), 24).setHitSize(w - 30, 76),
    );
    m.add(new Button(this, mx + w / 2, my + 122, w - 30, 62, 'Bağlantıyı paylaş', pick(() => void share()), UI.blue, 19).setIcon(icon('globe'), 22).setHitSize(w - 30, 76));
    popIn(this, m);
  }

  /** Hazırım'a bastım: ekran yanıtı beklemeden döner (bir sonraki karede çizilir). */
  private hazirBas() {
    const me = this.lobby?.seats[this.lobby.yourSeat];
    if (!me) return;
    connection.send({ t: 'ready', ready: this.hazir.cevir(!!me.ready) });
    this.sonraCiz();
    // yanıt hiç gelmediyse sunucunun bildirdiğine döner
    this.time.delayedCall(HAZIR_BEKLE_MS + 50, () => {
      if (this.hazir.doldu()) this.sonraCiz();
    });
  }

  /** Ret geldi ya da bağlantı değişti: yanıt beklenen basış kalmaz. */
  private hazirUnut() {
    if (!this.hazir.bekliyor) return;
    this.hazir.sil();
    this.sonraCiz();
  }

  private sonraCiz() {
    if (!this.renderPending) this.pendingSince = Date.now();
    this.renderPending = true;
  }

  private showRoom(oda: LobbyInfo) {
    setWhere('room');
    this.roomFeedback(oda);
    const l = hazirOda(oda, this.hazir);
    this.sendTester(l);
    if (this.handsInfoOn === 'home') this.closeHandsInfo();
    const c = this.clearView();
    this.closeSeatPop();
    const isHost = l.hostSeat === l.yourSeat;
    ustaIpucu(this, odaIpucu(isHost), { gecerli: () => !!this.lobby && !this.lobby.started && (this.lobby.hostSeat === this.lobby.yourSeat) === isHost });

    // oda kodu (48 px) + Davet Et aynı satırda
    const codeY = 110;
    const codeT = txt(this, GAME_W / 2 - 30, codeY, l.code.split('').join(' '), 48, UI.goldHex, 900).setOrigin(0.5);
    c.add(codeT);
    c.add(txt(this, codeT.x - codeT.width / 2 - 18, codeY, 'ODA KODU', 14, UI.muted, 900).setOrigin(1, 0.5));
    const url = paylasAdresi('oda', l.code);
    const inviteX = codeT.x + codeT.width / 2 + 24 + 80;
    const share = async () => {
      const r = await shareLink('Küt: Kural Okey', `Küt odama gel! Kod: ${l.code}`, url);
      if (r === 'cancelled') return;
      showNotice(this, r === 'copied' || r === 'shared' ? 'success' : 'info', r === 'copied' ? 'Bağlantı kopyalandı' : r === 'shared' ? 'Paylaşıldı' : 'Kod: ' + l.code, { at: { x: inviteX, y: codeY - 44 } });
    };
    c.add(
      // §54 K8 karar 10: küçük seçim "Arkadaşını çağır" / "Bağlantıyı paylaş" (sunucu arkadaşları bilmiyorsa doğrudan paylaşım)
      new Button(this, inviteX, codeY, 160, 50, 'Davet Et', () => (friendsAvailable() ? this.inviteChoice(inviteX, codeY, share) : void share()), UI.amber, 17),
    );

    this.drawTable(c, l);

    // tek satır özet + kısa el özeti (telefonda okunaklı: 22 dünya px ≈ 11,5 CSS px). Dokununca kurucuda
    // ayarlar paneli, diğerlerinde tam el listesi açılır (uzun liste burada kısalır, bilgi kaybolmaz).
    const sumW = 900;
    const sumY = 502;
    const sg = this.add.graphics();
    groove(sg, GAME_W / 2 - sumW / 2, sumY - 26, sumW, 52, 26, 0.8);
    c.add(sg);
    const sumMaxW = sumW - 210;
    const sumT = txt(this, GAME_W / 2 - 92, sumY, handsSummary(l), 22, UI.cream, 900).setOrigin(0.5);
    if (sumT.width > sumMaxW) sumT.setScale(sumMaxW / sumT.width);
    const briefY = sumY + 46;
    const briefT = txt(this, GAME_W / 2, briefY, '', 22, '#bfe6d2', 800).setOrigin(0.5);
    const briefMax = sumW - 60;
    briefT.setText(handsBrief(l, (s) => briefT.setText(s).width <= briefMax));
    const openInfo = () => (isHost ? this.openSheet() : this.openHandsPop());
    const z = this.add.zone(GAME_W / 2, sumY + 18, sumW, 92).setInteractive({ useHandCursor: true });
    c.add(z);
    pressable(z, openInfo, 26);
    c.add([sumT, briefT]);
    // kurucuda "Ayarla", diğerlerinde "Eller" (tam liste, salt okunur)
    const infoBtn = isHost
      ? new Button(this, GAME_W / 2 + sumW / 2 - 92, sumY, 168, 44, 'Ayarla', openInfo, UI.amber, 18).setIcon(icon('gear'), 22)
      : new Button(this, GAME_W / 2 + sumW / 2 - 92, sumY, 168, 44, 'Eller', openInfo, UI.slate, 18).setIcon(icon('list'), 22);
    c.add(infoBtn);
    if (this.handsPop) this.openHandsPop();

    // gelen yer isteği kartı (el özeti satırının üstünde; 15 sn halkası): aynı istek sürdükçe yerinde güncellenir
    this.syncSwapCard(l);

    // herkes "Hazırım" der; bağlı herkes hazır olunca oyun kendiliğinden başlar
    const me = l.seats[l.yourSeat];
    const readyBtn = new Button(this, GAME_W / 2, 616, 320, 66, me?.ready ? 'Hazırsın ✓ (geri al)' : 'Hazırım', () => this.hazirBas(), me?.ready ? UI.slate : UI.green, me?.ready ? 19 : 24);
    if (!me?.ready) readyBtn.setCall(true);
    c.add(readyBtn);
    const humans = l.seats.filter((s) => s.human && s.connected);
    const readyN = humans.filter((s) => s.ready).length;
    const bots = 4 - l.seats.filter((s) => s.human).length;
    const hint = txt(this, GAME_W / 2, 656, `Hazır: ${readyN}/${humans.length}${bots ? ` · ${bots} koltukta bot oynar` : ''} · herkes hazır olunca başlar`, 17, UI.muted, 800).setOrigin(0.5, 0);
    c.add(hint);
    // herkes hazır: 3 sn geri sayım; bu sürede hazırlığını geri alan (butona basan) başlamayı iptal eder
    if (l.startsIn !== undefined) {
      const until = Date.now() + l.startsIn;
      readyBtn.setColor(UI.amber).setCall(false);
      hint.setText('Herkes hazır, oyun birazdan başlıyor · iptal etmek için düğmeye bas').setColor(UI.goldHex);
      const tick = () => {
        const sec = Math.max(1, Math.ceil((until - Date.now()) / 1000));
        readyBtn.setLabel(`Başlıyor ${sec}… · iptal`);
      };
      tick();
      sfx.tok();
      const ev = this.time.addEvent({ delay: 150, loop: true, callback: tick });
      c.once('destroy', () => ev.remove(false));
    }
    c.add(new Button(this, 110, 600, 170, 56, 'Odadan Çık', () => this.leaveRoom(), UI.red, 16));
    if (l.custom?.length) {
      // §82: herkes baştan bilsin (Hazırım'ın sağındaki boş köşe)
      const cg = this.add.graphics();
      panel(cg, GAME_W - 300, 584, 276, 64, 16, 0x143a5c, 0.95, 0x6fb4ff, 1);
      c.add(cg);
      c.add(txt(this, GAME_W - 162, 604, 'ÖZEL ELLİ ODA', 18, '#cfe6ff', 900).setOrigin(0.5));
      c.add(txt(this, GAME_W - 162, 628, 'İstatistik ve rozete sayılmaz', 15, UI.cream, 800).setOrigin(0.5));
    }
    this.setStatus('');

    // açık ayar paneli güncel lobiyle yeniden çizilir (kurucu değilse kapanır)
    if (this.sheetOpen) {
      if (isHost) this.renderSheet(false);
      else this.closeSheet();
    }
  }

  /** Masa üstten ve 4 koltuk: sen hep altta, sağ / üst / sol oyun sırasıyla (§28 D1). */
  private drawTable(c: Phaser.GameObjects.Container, l: LobbyInfo) {
    const g = this.add.graphics();
    c.add(g);
    // masa: ahşap kenar + çuha
    const tw = 440;
    const th = 224;
    const tx = 640 - tw / 2;
    const ty = 306 - th / 2;
    g.fillStyle(0x000000, 0.3);
    g.fillRoundedRect(tx - 10, ty - 4, tw + 20, th + 20, 70);
    g.fillStyle(0x06191b, 1);
    g.fillRoundedRect(tx - 12, ty - 12, tw + 24, th + 24, 72);
    g.fillStyle(0x7a5130, 1);
    g.fillRoundedRect(tx - 10, ty - 10, tw + 20, th + 20, 70);
    g.fillStyle(0x17674f, 1);
    g.fillRoundedRect(tx, ty, tw, th, 62);
    g.fillStyle(0xffffff, 0.05);
    g.fillRoundedRect(tx + 14, ty + 10, tw - 28, th * 0.35, 40);
    c.add(
      // yan koltuklar arasında ~200 px kalır: iki satır
      txt(this, 640, 306, l.mode === 'team' ? 'Karşılıklı\noturanlar takım' : 'Oyun sırası\n1 → 2 → 3 → 4', 18, '#bfe6d2', 800, { align: 'center', lineSpacing: 4 })
        .setOrigin(0.5)
        .setAlpha(0.85),
    );

    const counting = l.startsIn !== undefined;
    const me = l.yourSeat >= 0 ? l.yourSeat : 0;
    const mine = l.swaps?.find((w) => w.from === l.yourSeat);
    const incoming = new Set((l.swaps ?? []).filter((w) => w.to === l.yourSeat).map((w) => w.from));
    const W = LobbyScene.SEAT_W;
    const H = LobbyScene.SEAT_H;
    l.seats.forEach((s, i) => {
      const { x, y } = LobbyScene.SEAT_POS[(i - me + 4) % 4];
      const card = this.add.container(0, 0);
      c.add(card);
      const cg = this.add.graphics();
      card.add(cg);
      const you = s.you;
      const team = l.mode === 'team' ? i % 2 : -1;
      const teamColor = team >= 0 ? TEAMS[team].color : 0;
      const ax = x - W / 2 + 46;
      const tx0 = x - W / 2 + 88;
      const highlight = (mine && mine.to === i) || incoming.has(i);
      if (s.human) {
        const stroke = highlight ? UI.gold : team >= 0 ? teamColor : you ? UI.gold : UI.green;
        panel(cg, x - W / 2, y - H / 2, W, H, 20, you ? 0x173f2e : UI.panel, 0.96, stroke, 1);
        // takım halkası (karşılıklı koltuklar aynı renkte, §26 E2)
        if (team >= 0) {
          cg.lineStyle(5, teamColor, 1);
          cg.strokeCircle(ax, y, 34);
        }
        const av = this.add.graphics();
        card.add(av);
        const color = s.color ?? [0x3b8fe6, 0xd9534f, 0x8e5bd6, 0xe0962a][i];
        const emoji = s.avatar ?? s.name.slice(0, 1).toLocaleUpperCase('tr');
        card.add(avatar(this, av, ax, y, 27, color, emoji, you ? profile().frame : 'frame-yok'));
        // takımda ad KURUCU etiketinin altına girmesin: kurucuda 4 px aşağıda
        const nameT = txt(this, tx0, y - (team >= 0 ? (i === l.hostSeat ? 24 : 28) : 18), s.name, 21, '#fff', 900).setOrigin(0, 0.5);
        fitW(nameT, W - 88 - 44); // sağ üstte koltuk numarası
        card.add(nameT);
        const cift = ciftOkeyOn(s.ciftOkey);
        if (cift) card.add(ciftOkeySeal(this, ax - 22, y + 21, 10, cift, !!ciftOkeyOn(s.ciftOkeyMor))); // haftalık çift okey rozeti, avatarın sol altı
        if (s.owner) {
          // §64: yapımcı (sunucunun yazdığı işaret) — avatarda mühür, adın yanında hap (yer varsa)
          card.add(ownerSeal(this, ax - 21, y - 21, 9, true));
          const px = tx0 + nameT.displayWidth + 10;
          const yer = x + W / 2 - 44 - px;
          const fs = ownerPillWidth(this, 20, 13) <= yer ? 13 : 11; // hap kaybolmasın: 13 sığmayan adda eski boy
          if (ownerPillWidth(this, 20, fs) <= yer) card.add(ownerPill(this, px, nameT.y, 20, fs));
        }
        const sent = you && mine;
        const tag = sent ? 'İstek gönderildi…' : s.connected ? (s.ready ? 'Hazır ✓' : you ? 'Sen · hazır değil' : 'Hazır değil') : 'Bağlantı koptu';
        const tagColor = sent ? UI.goldHex : !s.connected ? UI.redHex : s.ready ? UI.greenHex : UI.muted;
        card.add(fitW(txt(this, tx0, y + (team >= 0 ? 2 : 12), tag, 21, tagColor, 800).setOrigin(0, 0.5), W - 88 - 10));
        if (team >= 0) card.add(txt(this, tx0, y + 30, TEAMS[team].name, 18, TEAMS[team].hex, 900).setOrigin(0, 0.5));
        if (l.locks?.includes(i)) card.add(this.add.image(x + W / 2 - 22, y + H / 2 - 22, icon('lock')).setScale(22 / 96).setTint(0xff9c8f));
      } else {
        // boş koltuk: kesik çizgili halka, "Boş · otur" (dokunan hemen geçer, §28 D2)
        panel(cg, x - W / 2, y - H / 2, W, H, 20, UI.panel, 0.55, team >= 0 ? teamColor : UI.stroke, 0.45);
        cg.lineStyle(3, team >= 0 ? teamColor : 0xa9d2cb, 0.8);
        for (let k = 0; k < 16; k++) {
          const a0 = (k / 16) * Math.PI * 2;
          cg.beginPath();
          cg.arc(ax, y, 27, a0, a0 + (Math.PI * 2) / 32);
          cg.strokePath();
        }
        card.add(txt(this, ax, y, '+', 26, UI.muted, 900).setOrigin(0.5));
        card.add(txt(this, tx0, y - 14, 'Boş · otur', 22, counting ? UI.muted : UI.cream, 900).setOrigin(0, 0.5));
        card.add(fitW(txt(this, tx0, y + 16, team >= 0 ? `${TEAMS[team].name} · bot oynar` : 'Bot oynar', 19, UI.muted, 800).setOrigin(0, 0.5), W - 88 - 10));
      }
      // koltuk numarası (oyun sırası koltuk sırasıdır)
      cg.fillStyle(0x06191b, 0.9);
      cg.fillCircle(x + W / 2 - 22, y - H / 2 + 22, 15);
      card.add(txt(this, x + W / 2 - 22, y - H / 2 + 22, String(i + 1), 17, UI.muted, 900).setOrigin(0.5));
      if (i === l.hostSeat && s.human) {
        // kurucu: kartın üst kenarında ev + yazı (§26 G5; taç YAPIMCI mührünün, §64)
        const kt = txt(this, x + 12, y - H / 2, 'KURUCU', 15, '#3a2600', 900).setOrigin(0.5);
        const pw = kt.width + 40;
        cg.fillStyle(0x06191b, 1);
        cg.fillRoundedRect(x - pw / 2 - 2, y - H / 2 - 15, pw + 4, 30, 15);
        cg.fillStyle(UI.gold, 1);
        cg.fillRoundedRect(x - pw / 2, y - H / 2 - 13, pw, 26, 13);
        card.add(kt);
        card.add(this.add.image(kt.x - kt.width / 2 - 12, y - H / 2, icon('home')).setScale(20 / 96).setTint(0x7a4a00));
      }
      // geri sayımda koltuklar soluk ve dokunulmaz (§28 D5)
      if (counting) {
        card.setAlpha(0.55);
        return;
      }
      if (you) return;
      const z = this.add.zone(x, y, W, H).setInteractive({ useHandCursor: true });
      card.add(z);
      pressable(z, () => this.tapSeat(i), 20);
    });
  }

  /** Koltuğa dokunuş: boşsa geç, doluysa "Yer iste" baloncuğu (ya da "Kilitli"). */
  private tapSeat(seat: number) {
    const l = this.lobby;
    if (!l || l.started) return;
    if (l.startsIn !== undefined) {
      showNotice(this, 'warn', 'Geri sayımda yer değiştirilemez');
      return;
    }
    const s = l.seats[seat];
    if (!s.human) {
      connection.send({ t: 'seat', seat });
      return;
    }
    this.closeSeatPop();
    const { x, y } = LobbyScene.SEAT_POS[(seat - l.yourSeat + 4) % 4];
    const below = y < 240; // üst koltukta baloncuk kartın altında
    const py = below ? y + LobbyScene.SEAT_H / 2 + 40 : y - LobbyScene.SEAT_H / 2 - 40;
    const locked = !!l.locks?.includes(seat);
    const mine = l.swaps?.find((w) => w.from === l.yourSeat);
    const pop = this.add.container(0, 0).setDepth(2900);
    this.seatPop = pop;
    const shield = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.001).setOrigin(0).setInteractive();
    onTap(shield, () => this.closeSeatPop());
    const g = this.add.graphics();
    const w = 220;
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(x - w / 2, py - 32 + 4, w, 64, 20);
    g.fillStyle(0x06191b, 0.97);
    g.fillRoundedRect(x - w / 2, py - 32, w, 64, 20);
    g.lineStyle(2, locked ? UI.red : UI.gold, 0.9);
    g.strokeRoundedRect(x - w / 2, py - 32, w, 64, 20);
    // küçük ok (koltuğu gösterir)
    g.fillStyle(0x06191b, 0.97);
    if (below) g.fillTriangle(x - 10, py - 31, x + 10, py - 31, x, py - 44);
    else g.fillTriangle(x - 10, py + 31, x + 10, py + 31, x, py + 44);
    pop.add([shield, g]);
    let btn: Button;
    if (locked) {
      btn = new Button(this, x, py, 196, 48, 'Kilitli', () => {}, UI.slate, 17).setIcon(icon('lock'), 20).setEnabled(false);
      showNotice(this, 'warn', `${s.name} isteğini iki kez reddetti`);
    } else if (mine) {
      btn = new Button(this, x, py, 196, 48, 'İstek gönderildi…', () => {}, UI.slate, 15).setEnabled(false);
    } else {
      btn = new Button(this, x, py, 196, 48, 'Yer iste', () => {
        this.closeSeatPop();
        connection.send({ t: 'swapReq', seat });
      }, UI.amber, 18);
    }
    pop.add(btn);
    pop.setAlpha(0);
    this.tweens.add({ targets: pop, alpha: 1, duration: fadeDur(120) });
  }

  private closeSeatPop() {
    this.seatPop?.destroy();
    this.seatPop = null;
  }

  /**
   * Gelen yer isteği kartını lobiyle eşitler (§28 D3). Kart oda görünümünden ayrıdır: aynı istek
   * (aynı isteyen → aynı koltuk) sürdükçe Kabul / Reddet butonları yerinde kalır, yalnız süre, isim ve
   * "+n istek daha" güncellenir. Önceden kart her lobi güncellemesinde yeniden kuruluyordu; basış eski
   * Kabul'de, parmak kalkışı yenisinde olunca dokunuş kayboluyordu.
   */
  private syncSwapCard(l: LobbyInfo) {
    const reqs = (l.swaps ?? []).filter((w) => w.to === l.yourSeat);
    const req = reqs[0];
    if (!req || l.startsIn !== undefined || l.started) return this.closeSwapCard();
    const key = `${l.code}:${req.from}>${l.yourSeat}`;
    if (this.swapCard?.key === key) return this.swapCard.update(l);
    this.closeSwapCard();
    this.swapCard = { key, ...this.buildSwapCard(req.from) };
    this.swapCard.update(l);
  }

  private closeSwapCard() {
    this.swapCard?.c.destroy();
    this.swapCard = null;
  }

  /**
   * Kartı bir kez kurar; update(l) yazıları ve kalan süreyi tazeler. Ayar panelinin de üstünde durur.
   * Alttaki el özeti satırının üstünde durur (satırı "Ayarla"yla birlikte tümüyle kapatır); oda kodu,
   * Davet Et, koltuklar ve Hazırım açık kalır.
   */
  private buildSwapCard(from: number) {
    const x0 = GAME_W / 2 - 456;
    const w = 912;
    const y0 = 474;
    const h = 86;
    // ayar paneli (2500) açıkken de görünür ve dokunulur; koltuk baloncuğunun (2900) altında
    const card = this.add.container(0, 0).setDepth(2600);
    const g = this.add.graphics();
    panel(g, x0, y0, w, h, 20, 0x173f2e, 0.99, UI.gold, 1);
    // kartın boş yerine dokunuş alttaki "Davet Et"e geçmesin
    const block = this.add.zone(x0 + w / 2, y0 + h / 2, w, h).setInteractive();
    const ring = this.add.graphics();
    const rx = x0 + 46;
    const ry = y0 + h / 2;
    const secT = txt(this, rx, ry, '', 19, UI.goldHex, 900).setOrigin(0.5);
    const textW = w - 92 - 300;
    const title = txt(this, x0 + 88, y0 + 28, '', 21, '#fff', 900).setOrigin(0, 0.5);
    const sub = txt(this, x0 + 88, y0 + 60, '', 17, UI.muted, 800).setOrigin(0, 0.5);
    // butonlar görünürde 132×60, dokunma alanı 140×86 (telefonda ≥ 44 CSS px)
    const kabul = new Button(this, x0 + w - 82, ry, 132, 60, 'Kabul', () => connection.send({ t: 'swapAns', from, accept: true }), UI.green, 20).setHitSize(140, 86);
    const reddet = new Button(this, x0 + w - 82 - 146, ry, 132, 60, 'Reddet', () => connection.send({ t: 'swapAns', from, accept: false }), UI.red, 20).setHitSize(140, 86);
    card.add([block, g, ring, secT, title, sub, reddet, kabul]);
    let until = Date.now();
    const total = SWAP_REQ_MS;
    const tick = () => {
      const left = Math.max(0, until - Date.now());
      ring.clear();
      ring.lineStyle(6, 0x06191b, 0.8);
      ring.strokeCircle(rx, ry, 26);
      ring.lineStyle(6, left < 5000 ? UI.red : UI.gold, 1);
      ring.beginPath();
      ring.arc(rx, ry, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left / total), false);
      ring.strokePath();
      secT.setText(String(Math.ceil(left / 1000)));
    };
    const fit = (t: Phaser.GameObjects.Text) => t.setScale(t.width > textW ? textW / t.width : 1);
    const update = (l: LobbyInfo) => {
      const reqs = (l.swaps ?? []).filter((x) => x.to === l.yourSeat);
      const req = reqs.find((x) => x.from === from);
      if (req) until = Date.now() + req.left;
      fit(title.setText(`${l.seats[from]?.name || 'Bir oyuncu'} seninle yer değişmek istiyor`));
      fit(sub.setText(`Cevap vermezsen reddedilmiş sayılır${reqs.length > 1 ? ` · +${reqs.length - 1} istek daha` : ''}`));
      tick();
    };
    const ev = this.time.addEvent({ delay: 100, loop: true, callback: tick });
    card.once('destroy', () => ev.remove(false));
    card.setAlpha(0);
    this.tweens.add({ targets: card, alpha: 1, duration: fadeDur(140) });
    return { c: card, update };
  }

  /** Önceki lobiyle karşılaştırıp kısa geri bildirim: yeni koltuk, isteğin sonucu, gelen istek sesi. */
  private roomFeedback(l: LobbyInfo) {
    const prev = this.prevLobby;
    this.prevLobby = l;
    if (!prev || prev.code !== l.code) return;
    const meNow = LobbyScene.SEAT_POS[0];
    const out = prev.swaps?.find((w) => w.from === prev.yourSeat);
    if (l.yourSeat !== prev.yourSeat) {
      sfx.place();
      showNotice(this, 'success', `Yeni koltuğun: ${l.yourSeat + 1}`);
    } else if (out && !l.swaps?.some((w) => w.from === l.yourSeat) && l.startsIn === undefined) {
      const t = l.seats[out.to];
      // hedef hâlâ aynı koltukta ve bağlıysa istek reddedildi (ya da süresi doldu)
      if (t?.human && t.connected && t.name === prev.seats[out.to]?.name) {
        showNotice(this, 'warn', `${t.name} kabul etmedi${l.locks?.includes(out.to) ? ' · kilitlendi' : ''}`);
      }
    }
    const inc = l.swaps?.find((w) => w.to === l.yourSeat);
    if (inc && !prev.swaps?.some((w) => w.to === prev.yourSeat && w.from === inc.from)) {
      sfx.chime();
      haptic(HAPTIC.medium);
    }
  }

  /**
   * Hesap anahtarını odaya bir kez bildir (sunucu AccountDO'da doğrular; şifre istenmez). Test oyuncusu
   * (§28 B3), yapımcı işareti ve kayıtlı ad (§64 R1) buradan gelir; bu yüzden her hesap gönderir.
   */
  private sendTester(l: LobbyInfo) {
    if (this.testerSent === l.code) return;
    const token = accountToken();
    if (!token) return;
    this.testerSent = l.code;
    connection.send({ t: 'tester', token });
  }

  // ---------------------------------------------------------------- ayarlar paneli (§28 B, E1)

  /** Kurucunun ayarları: lobideki her şey + panelde henüz sunucudan dönmemiş gelişmiş sıra. */
  private sendSettings(patch: { mode?: GameMode; ruleOrder?: RuleOrder; rules?: number[] | null; length?: 'full' | 'short'; order?: number[] | null; maxRounds?: number; custom?: CustomContract[] }) {
    const l = this.lobby;
    if (!l) return;
    const h = roomHands(l);
    const msg = { t: 'settings' as const, mode: l.mode, ruleOrder: l.ruleOrder, rules: h.picked, length: h.length, order: this.currentOrder(), maxRounds: this.limitDraft?.max ?? h.max, ...patch };
    const customs = patch.custom ?? this.currentCustoms();
    // §82: kullanılmayan tanım odada kalmasın (yoksa hazır ellerle oynanan oda da özel elli sayılır)
    if (customs.length || l.custom?.length) {
      const p = packCustoms(msg.rules, msg.order, customs);
      connection.send({ ...msg, rules: p.rules, order: p.order, custom: p.customs });
      this.customSent = p.customs.length > 0;
    } else connection.send(msg);
  }

  /** Gelişmiş sıra: panelde az önce değiştirilen (sunucudan dönmemiş) ya da lobideki. */
  private currentOrder(): number[] | null {
    if (this.draft) return this.draft.order;
    return this.lobby?.order?.length ? this.lobby.order : null;
  }

  private currentCustoms(): CustomContract[] {
    return this.draft?.customs ?? this.lobby?.custom ?? [];
  }

  private setOrder(order: number[] | null, customs: CustomContract[] = this.currentCustoms()) {
    const rules = this.lobby ? roomHands(this.lobby).picked : null;
    const p = packCustoms(rules, order, customs);
    this.draft = { order: p.order, customs: p.customs, at: Date.now() };
    this.sendSettings({ rules: p.rules, order: p.order, custom: p.customs });
    this.renderSheet(false);
  }

  private openSheet() {
    const l = this.lobby;
    if (!l || l.hostSeat !== l.yourSeat || l.started) return;
    this.closeSeatPop();
    this.sheetOpen = true;
    this.renderSheet(true);
  }

  /** Yeniden çizim anı için engeli aç; yeni nesneler girdi listesine alındıktan sonra (sonraki karenin başı) kapat. */
  private armSheetGuard() {
    if (!this.sheetGuard?.active) this.sheetGuard = this.add.zone(0, 0, GAME_W, GAME_H).setOrigin(0).setDepth(2499);
    const g = this.sheetGuard;
    g.setInteractive();
    this.events.once('preupdate', () =>
      this.events.once('postupdate', () => {
        if (g.active && g.input) g.disableInteractive();
      }),
    );
  }

  private closeSheet() {
    if (this.handsInfoOn === 'sheet') this.closeHandsInfo();
    this.sheetOpen = false;
    this.dragging = false;
    const s = this.sheet;
    this.sheet = null;
    this.sheetGuard?.destroy();
    this.sheetGuard = null;
    if (!s) return;
    // karartma yerinde söner, panel aşağı kayar (§48)
    sheetOut(this, s);
  }

  /** Alttan açılan Ayarlar paneli: temel seçenekler üstte, Gelişmiş en altta (açılınca panel büyür). */
  private renderSheet(animate: boolean) {
    const l = this.lobby;
    if (!l) return;
    if (this.sheet) {
      this.tweens.killTweensOf(this.sheet);
      this.tweens.killTweensOf(this.sheet.list);
      this.sheet.destroy();
    }
    this.armSheetGuard();
    const c = this.add.container(0, 0).setDepth(2500);
    this.sheet = c;
    const h = roomHands(l);
    const order = this.currentOrder();
    const adv = !!order;
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.5).setOrigin(0).setInteractive();
    onTap(dim, () => this.closeSheet());
    c.add(dim);
    const W = 1220;
    const x0 = GAME_W / 2 - W / 2;
    const top = adv ? 24 : 470;
    const g = this.add.graphics();
    panel(g, x0, top, W, GAME_H - top + 40, 24, UI.panel, 0.99, UI.gold, 1);
    c.add(this.add.zone(GAME_W / 2, (top + GAME_H) / 2, W, GAME_H - top).setInteractive()); // panele dokunuş kapatmasın
    c.add(g);
    c.add(header(this, GAME_W / 2, top, 'ODA AYARLARI'));
    const why = (x: number, y: number, m: string) => {
      showNotice(this, 'info', m);
    };
    const ADV_MSG = 'Gelişmişte sıra elle belirlenir';

    // temel seçenekler: 4 grup, her biri iki düğme (MOD · SIRA · UZUNLUK · ELLER)
    const bw = 118;
    const gw = bw * 2 + 6;
    const gap = (W - 48 - gw * 4) / 3;
    const ly = top + 40;
    const by = top + 76;
    const gx = (k: number) => x0 + 24 + k * (gw + gap);
    const seg = (k: number, label: string): [number, number] => {
      c.add(txt(this, gx(k) + 4, ly, label, 15, UI.muted, 900).setOrigin(0, 0.5));
      const sg = this.add.graphics();
      sg.fillStyle(0x06191b, 0.6);
      sg.fillRoundedRect(gx(k) - 4, by - 28, gw + 8, 56, 22);
      c.add(sg);
      return [gx(k) + bw / 2, gx(k) + bw + 6 + bw / 2];
    };
    const [m1, m2] = seg(0, 'MOD');
    const solo = new Button(this, m1, by, bw, 46, 'Tekli', () => this.sendSettings({ mode: 'solo' }), UI.slate, 16);
    const team = new Button(this, m2, by, bw, 46, 'Eşli', () => this.sendSettings({ mode: 'team' }), UI.slate, 16);
    solo.setSelected(l.mode === 'solo', UI.slate);
    team.setSelected(l.mode === 'team', UI.slate);
    const [o1, o2] = seg(1, 'SIRA');
    const cl = new Button(this, o1, by, bw, 46, 'Sıralı', () => this.sendSettings({ ruleOrder: 'classic' }), UI.slate, 16);
    const rn = new Button(this, o2, by, bw, 46, 'Rastgele', () => {
      if (adv) return why(o2, by, ADV_MSG);
      if (h.picked) return why(o2, by, 'Seçili eller sırayla oynanır');
      this.sendSettings({ ruleOrder: 'random' });
    }, UI.slate, 16);
    cl.setSelected(adv || l.ruleOrder === 'classic', UI.slate);
    rn.setSelected(!adv && l.ruleOrder === 'random', UI.slate).setAlpha(adv || h.picked ? 0.5 : 1);
    const [u1, u2] = seg(2, 'UZUNLUK');
    const full = new Button(this, u1, by, bw, 46, 'Tam · 15', () => (adv ? why(u1, by, ADV_MSG) : this.sendSettings({ length: 'full', rules: null })), UI.slate, 16);
    const short = new Button(this, u2, by, bw, 46, 'Kısa · 5', () => (adv ? why(u2, by, ADV_MSG) : this.sendSettings({ length: 'short', rules: null })), UI.slate, 16);
    full.setSelected(!h.picked && h.length === 'full', UI.slate).setAlpha(adv ? 0.5 : 1);
    short.setSelected(!h.picked && h.length === 'short', UI.slate).setAlpha(adv ? 0.5 : 1);
    const [e1, e2] = seg(3, 'ELLER');
    const all = new Button(this, e1, by, bw, 46, 'Tüm eller', () => (adv ? why(e1, by, ADV_MSG) : this.sendSettings({ rules: null })), UI.slate, 15);
    const pick = new Button(this, e2, by, bw, 46, h.picked ? `Seçili · ${h.picked.length}` : 'Seç…', () => {
      if (adv) return why(e2, by, ADV_MSG);
      // seçili eller kendi sayısıyla, sırayla oynanır (uzunluk Tam'a döner)
      this.pickRules(h.picked, h.customs, (r, customs) => this.sendSettings({ rules: r, custom: customs, ruleOrder: 'classic', length: 'full' }));
    }, UI.slate, 15);
    all.setSelected(!h.picked, UI.slate).setAlpha(adv ? 0.5 : 1);
    pick.setSelected(!!h.picked, UI.slate).setAlpha(adv ? 0.5 : 1);
    c.add([solo, team, cl, rn, full, short, all, pick]);

    // Gelişmiş aç/kapat + Tamam
    const ay = top + 134;
    const advBtn = new Button(this, x0 + 24 + 150, ay, 300, 48, adv ? 'Gelişmiş · açık  ▾' : 'Gelişmiş  ▸', () => {
      if (adv) this.setOrder(null);
      else this.setOrder([...(h.list ?? (h.length === 'short' ? SHORT_ORDER : FULL_ORDER))]);
    }, UI.slate, 17).setIcon(icon('list'), 22);
    advBtn.setSelected(adv, UI.slate);
    c.add(advBtn);
    // test oyuncusunda Gelişmiş açıkken ipucunun yerinde el sınırı düğmeleri (§45); ipucu toplam satırına geçer
    const max = this.limitDraft?.max ?? h.max;
    if (order && l.testerHost) this.renderLimit(c, order, max, ay);
    else
      c.add(
        txt(this, x0 + 350, ay, adv ? 'Kapatınca temel ayarlar geçerli olur' : 'Her elin adedini ve oyun sırasını elle belirle', 17, UI.muted, 800).setOrigin(0, 0.5),
      );
    c.add(new Button(this, x0 + W - 110, ay, 180, 52, 'Tamam', () => this.closeSheet(), UI.green, 19).setIcon(icon('check'), 22));
    // §54 K2: Tamam'ın solunda "i". Dokunma 86×86, 8 birim aşağıda (957–1043 × ay−35…ay+51):
    // Tamam 1050'de başlar, üstteki ELLER düğmeleri ay−35'te biter; değer, binmez
    c.add(infoBadge(this, x0 + W - 250, ay, 18, () => this.showSheetInfo(), 8));
    if (order) this.renderAdvanced(c, order, max, !!l.testerHost, x0, W, top + 188);
    // §82: Gelişmiş satırında sınır düğmeleri (…843) ile "i" alanı (957…) arasındaki boşluk
    if (order && customHandsOn()) c.add(new Button(this, 900, ay, 104, 50, '+ Özel', () => this.openAdvancedCustoms(max), UI.blue, 18).setHitSize(104, 86, 9));

    // karartma yerinde belirir, yalnız panel alttan çıkar (§48)
    if (animate) sheetIn(this, c);
    // bilgi açıkken lobi güncellemesiyle yeniden çizilen panel de gizli kalır
    if (this.handsInfo && this.handsInfoOn === 'sheet') this.handsInfo.hideUnder(this.sheetUnder(c));
  }

  // ---------------------------------------------------------------- oynanacak eller bilgisi (§54 K2)

  private sheetUnder(c: Phaser.GameObjects.Container): Under {
    return this.pageHeader ? [...c.list.filter((o) => !(o instanceof Phaser.GameObjects.Rectangle && o.width >= GAME_W)), this.pageHeader] : c;
  }

  private openHandsInfo(on: 'home' | 'sheet', o: { title: string; list: readonly number[] | null; rounds: number; customs?: readonly CustomContract[] }, under: Under) {
    this.closeHandsInfo();
    const h = showHandsInfo(this, {
      ...o,
      time: `~${estimateMinutes(o.rounds)} dk`,
      depth: 2600,
      under,
      onClose: () => {
        if (this.handsInfo === h) {
          this.handsInfo = null;
          this.handsInfoOn = null;
        }
      },
    });
    this.handsInfo = h;
    this.handsInfoOn = on;
  }

  private closeHandsInfo() {
    const h = this.handsInfo;
    this.handsInfo = null;
    this.handsInfoOn = null;
    h?.close();
  }

  /** Oda Kur kartı: seçili SIRA ve ELLER'e göre (oda Tam açılır; Kısa odada seçilir). */
  private showCreateInfo() {
    const r = this.createRules;
    const random = !r && this.createOrder === 'random';
    const list = r ?? FULL_ORDER;
    const title = r ? 'Seçili Eller' : random ? 'Tam · Rastgele' : 'Tam · Sıralı';
    const under: Phaser.GameObjects.GameObject[] = [];
    if (this.view) under.push(this.view);
    if (this.pageHeader) under.push(this.pageHeader);
    this.openHandsInfo('home', { title, list: random ? null : list, rounds: list.length, customs: this.createCustoms }, under);
  }

  /** Oda Ayarları: panelde görünen ayara göre (Gelişmiş açıksa elle kurulan sıra). */
  private showSheetInfo() {
    const l = this.lobby;
    if (!l || !this.sheet) return;
    const order = this.currentOrder();
    const h = roomHands({ ...l, order: [] });
    const len = h.length === 'short' ? 'Kısa' : 'Tam';
    const list = order ?? h.list;
    const title = order ? 'Gelişmiş' : h.kind === 'picked' ? 'Seçili Eller' : h.kind === 'random' ? `${len} · Rastgele` : `${len} · Sıralı`;
    this.openHandsInfo('sheet', { title, list, rounds: list?.length ?? h.count, customs: order ? this.currentCustoms() : h.customs }, this.sheetUnder(this.sheet));
  }

  /**
   * Test oyuncusunun el sınırı (İstişare §45 A): Gelişmiş satırında −5 −1 "Sınır N" +1 +5. Alt sınır 15 ya da seçili
   * el sayısı (seçim kendiliğinden kırpılmaz), üst sınır ORDER_MAX_TESTER. Sınıra dayanan düğme soluk; basılırsa
   * düğmelerin altında küçük uyarı kartı. Görünür düğme 76×50; dokunma alanı 86×86 (812×375'te ≈ 45 CSS px),
   * üstteki temel düğmelere (alt kenar ay − 35) binmesin diye 9 birim aşağı kaydırılmış.
   */
  private renderLimit(c: Phaser.GameObjects.Container, order: number[], max: number, ay: number) {
    const lo = Math.max(ORDER_MAX, order.length);
    const hi = ORDER_MAX_TESTER;
    const warnAt = (x: number, m: string) => showNotice(this, 'warn', m, { at: { x, y: ay + 70 } });
    const step = (d: number, x: number) => {
      if (d < 0 && max <= lo) return warnAt(x, order.length > ORDER_MAX ? `Önce el sayısını azalt (${order.length} el seçili)` : `En az ${ORDER_MAX} el`);
      if (d > 0 && max >= hi) return warnAt(x, `En fazla ${hi} el`);
      const next = Phaser.Math.Clamp(max + d, lo, hi);
      this.limitDraft = { max: next, at: Date.now() };
      this.sendSettings({ maxRounds: next });
      this.renderSheet(false);
    };
    const LX = 610;
    const btn = (x: number, d: number) => {
      const b = new Button(this, x, ay, 76, 50, d < 0 ? `−${-d}` : `+${d}`, () => step(d, x), 0x5b3f8f, 22).setHitSize(86, 86, 9);
      if ((d < 0 && max <= lo) || (d > 0 && max >= hi)) b.setAlpha(0.42);
      c.add(b);
    };
    btn(420, -5);
    btn(506, -1);
    c.add(txt(this, LX, ay - 8, `Sınır ${max}`, 24, '#ffffff', 900).setOrigin(0.5));
    c.add(txt(this, LX, ay + 16, `en az ${lo} · en çok ${hi}`, 14, UI.muted, 800).setOrigin(0.5));
    btn(714, 1);
    btn(800, 5);
  }

  /**
   * Gelişmiş el seçimi (§28 B2–B3): 15 el (5 sütun × 3 satır; üstte ad, altında "− n +"), toplam ve süre, test
   * oyuncusuna sınır düğmesi, OYUN SIRASI şeridi (sürükleyerek sırala; 15 tek satır, 30'a kadar iki).
   */
  private renderAdvanced(c: Phaser.GameObjects.Container, order: number[], max: number, tester: boolean, x0: number, W: number, y0: number) {
    const g = this.add.graphics();
    c.add(g);
    // telefonda (812×375, 1 CSS px ≈ 1,92 dünya px) − / + en az 44 CSS px dokunma alanı: 86×86 dünya px (≈ 44,8 CSS px).
    // 3 sütun × 5 satıra 84 px satır sığmadığı için 5 sütun × 3 satır: ad üstte, düğmeler altta.
    const colW = (W - 48) / 5;
    const rowH = 110;
    const HIT = 86;
    const counts = new Map<number, number>();
    for (const i of order) counts.set(i, (counts.get(i) ?? 0) + 1);
    const add = (i: number, bx: number, by: number) => {
      if (order.length >= max) {
        showNotice(this, 'warn', tester && max < ORDER_MAX_TESTER ? `Sınır ${max} el · yükseltebilirsin` : `En fazla ${max} el`);
        return;
      }
      this.setOrder([...order, i]);
    };
    const remove = (i: number, bx: number, by: number) => {
      const k = order.lastIndexOf(i);
      if (k < 0) return;
      if (order.length <= 1) {
        showNotice(this, 'warn', 'En az 1 el oynanır');
        return;
      }
      const o = [...order];
      o.splice(k, 1);
      this.setOrder(o);
    };
    // el listesi tam oyunun oynanış sırasıyla (seçicideki gibi)
    FULL_ORDER.forEach((ci, n) => {
      const col = n % 5;
      const row = Math.floor(n / 5);
      const x = x0 + 24 + col * colW;
      const cx = x + colW / 2;
      const ny = y0 + row * rowH; // el adı
      const y = ny + 48; // − n +
      const cnt = counts.get(ci) ?? 0;
      g.fillStyle(cnt ? 0x2a4f2f : 0x06191b, cnt ? 0.9 : 0.55);
      g.fillRoundedRect(x + 4, ny - 18, colW - 8, 102, 16);
      const name = txt(this, cx, ny, CONTRACTS[ci].name, 19, cnt ? '#fff' : UI.muted, 900).setOrigin(0.5);
      if (name.width > colW - 20) name.setScale((colW - 20) / name.width);
      c.add(name);
      // görünür düğme 62×58 (≈ 32×30 CSS px), dokunma alanı 86×86 (≈ 44,8×44,8 CSS px)
      const mx = cx - 52;
      const px = cx + 52;
      const minus = new Button(this, mx, y, 62, 58, '−', () => remove(ci, mx, y), UI.slate, 32).setHitSize(HIT, HIT);
      minus.setAlpha(cnt ? 1 : 0.4);
      c.add(minus);
      c.add(txt(this, cx, y - 2, String(cnt), 25, cnt ? UI.goldHex : UI.muted, 900).setOrigin(0.5));
      c.add(new Button(this, px, y, 62, 58, '+', () => add(ci, px, y), UI.slate, 32).setHitSize(HIT, HIT));
    });

    // toplam ve süre (+ test oyuncusunda sınır düğmesi)
    const ty = y0 + 2 * rowH + 84 + 28;
    c.add(txt(this, x0 + 30, ty, `Toplam ${order.length} el · ~${estimateMinutes(order.length)} dk`, 21, UI.cream, 900).setOrigin(0, 0.5));
    c.add(txt(this, GAME_W / 2, ty, 'OYUN SIRASI', 16, UI.muted, 900).setOrigin(0.5));
    if (tester) {
      // sınır düğmeleri Gelişmiş satırında (§45); buraya o satırdaki ipucu gelir
      c.add(txt(this, x0 + W - 30, ty, 'Kapatınca temel ayarlar geçerli olur', 17, UI.muted, 800).setOrigin(1, 0.5));
    } else {
      c.add(txt(this, x0 + W - 30, ty, `En fazla ${max} el`, 18, UI.muted, 800).setOrigin(1, 0.5));
    }

    // OYUN SIRASI şeridi: 15 kutucuk tek satır, fazlası ikinci satır
    const perRow = 15;
    const tw = 62;
    const th = 46;
    const pitch = tw + 4;
    const sx = GAME_W / 2 - (perRow * pitch - 4) / 2 + tw / 2;
    const sy = ty + 48;
    const slot = (k: number) => ({ x: sx + (k % perRow) * pitch, y: sy + Math.floor(k / perRow) * (th + 6) });
    const rows = Math.max(1, Math.ceil(order.length / perRow));
    const nearest = (lx: number, ly: number) => {
      const r = Phaser.Math.Clamp(Math.round((ly - sy) / (th + 6)), 0, rows - 1);
      const col = Phaser.Math.Clamp(Math.round((lx - sx) / pitch), 0, perRow - 1);
      return Phaser.Math.Clamp(r * perRow + col, 0, order.length - 1);
    };
    const groove2 = this.add.graphics();
    groove2.fillStyle(0x06191b, 0.6);
    groove2.fillRoundedRect(sx - tw / 2 - 8, sy - th / 2 - 6, perRow * pitch + 12, rows * (th + 6) + 6, 16);
    c.add(groove2);
    const tiles: Phaser.GameObjects.Container[] = [];
    order.forEach((ci, k) => {
      const p = slot(k);
      const t = this.add.container(p.x, p.y);
      const tg = this.add.graphics();
      const own = ci >= CUSTOM_BASE; // özel el: mavi kutucuk
      const special = !own && CONTRACTS[ci].mode !== 'normal';
      tg.fillStyle(0x06191b, 1);
      tg.fillRoundedRect(-tw / 2 - 1, -th / 2 - 1, tw + 2, th + 2, 10);
      tg.fillStyle(own ? 0x5f8fc4 : special ? 0xc58a0c : 0xcdb98e, 1);
      tg.fillRoundedRect(-tw / 2, -th / 2, tw, th, 9);
      tg.fillStyle(own ? 0xcfe6ff : special ? 0xffd76a : 0xfff8ea, 1);
      tg.fillRoundedRect(-tw / 2, -th / 2, tw, th - 5, 9);
      const label = txt(this, 0, -3, shortOf(ci, this.currentCustoms()), 16, '#3a2600', 900).setOrigin(0.5);
      if (own && label.width > tw - 6) {
        // özel el kısa adı uzun olabilir: okunur kalsın diye iki satır ("1Ç+3K" / "+4K+5S")
        const parts = label.text.split('+');
        const cut = Math.ceil(parts.length / 2);
        if (parts.length > 1) label.setText(`${parts.slice(0, cut).join('+')}\n+${parts.slice(cut).join('+')}`).setAlign('center').setLineSpacing(-4).setFontSize(13);
      }
      if (label.width > tw - 6) label.setScale((tw - 6) / label.width);
      t.add([tg, label]);
      t.setSize(tw, th);
      t.setInteractive({ draggable: true, useHandCursor: true });
      c.add(t);
      tiles.push(t);
      let target = k;
      t.on('dragstart', () => {
        this.dragging = true;
        target = k;
        c.bringToTop(t);
        t.setScale(1.12);
        sfx.select();
        haptic(HAPTIC.light);
      });
      t.on('drag', (pointer: Phaser.Input.Pointer) => {
        const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const lx = wp.x - c.x;
        const ly = wp.y - c.y;
        t.setPosition(lx, ly);
        const nt = nearest(lx, ly);
        if (nt === target) return;
        target = nt;
        // diğer kutucuklar yer açar
        tiles
          .filter((o) => o !== t)
          .forEach((o, q) => {
            const s = slot(q >= target ? q + 1 : q);
            this.tweens.add({ targets: o, x: s.x, y: s.y, duration: fadeDur(90) });
          });
      });
      t.on('dragend', () => {
        this.dragging = false;
        t.setScale(1);
        if (target !== k) {
          const o = [...order];
          const [moved] = o.splice(k, 1);
          o.splice(target, 0, moved);
          sfx.place();
          this.setOrder(o);
        } else this.renderSheet(false);
        // sürüklerken gelen lobi şimdi çizilir
        if (this.renderPending && this.lobby) {
          this.renderPending = false;
          this.showRoom(this.lobby);
        }
      });
    });
    c.add(
      txt(this, GAME_W / 2, sy + (rows - 1) * (th + 6) + th / 2 + 12, 'Kutucuğu sürükleyerek sırala · + sona ekler · − o elin son kutucuğunu siler', 16, UI.muted, 800).setOrigin(0.5, 0),
    );
  }

  /**
   * Kurucu olmayan için tam el listesi (salt okunur): masanın altındaki kısa özet "… +N" ile kısaldığında
   * bilgi kaybolmasın. Açıkken lobi güncellenirse yeniden çizilir.
   */
  private openHandsPop() {
    const l = this.lobby;
    if (!l) return;
    this.handsPop?.destroy();
    const c = this.add.container(0, 0).setDepth(2700);
    const fresh = !this.handsPop;
    this.handsPop = c;
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive();
    onTap(dim, () => this.closeHandsPop());
    c.add(dim);
    const h = roomHands(l);
    const list = h.list ?? [];
    const cols = 3;
    const rows = Math.max(1, Math.ceil(list.length / cols));
    const pitch = rows > 5 ? 34 : 44;
    const W = 1040;
    const H = 130 + (list.length ? rows * pitch : 50) + 80;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = Math.max(30, GAME_H / 2 - H / 2);
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 24, UI.panel, 0.99, UI.gold, 1);
    c.add(this.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive()); // panele dokunuş kapatmasın
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'OYNANACAK ELLER'));
    c.add(txt(this, GAME_W / 2, y0 + 56, handsSummary(l), 22, UI.cream, 900).setOrigin(0.5));
    const ly = y0 + 104;
    if (!list.length) {
      c.add(txt(this, GAME_W / 2, ly + 10, 'Her elin kuralı oranlarla çekilir', 22, UI.muted, 800).setOrigin(0.5));
    } else {
      const colW = (W - 80) / cols;
      list.forEach((ci, k) => {
        const col = Math.floor(k / rows);
        const row = k % rows;
        const t = txt(this, x0 + 40 + col * colW, ly + row * pitch, `${k + 1}. ${contractAt(ci, l.custom)?.name ?? '?'}`, 21, UI.cream, 800).setOrigin(0, 0.5);
        if (t.width > colW - 16) t.setScale((colW - 16) / t.width);
        c.add(t);
      });
    }
    c.add(new Button(this, GAME_W / 2, y0 + H - 54, 200, 60, 'Tamam', () => this.closeHandsPop(), UI.green, 20).setIcon(icon('check'), 22));
    if (fresh) popIn(this, c);
  }

  private closeHandsPop() {
    popOut(this, this.handsPop);
    this.handsPop = null;
  }

  /** Oynanacak elleri seç: 15 kural, dokunarak işaretle; en az 1 el. */
  private pickRules(current: number[] | null, customs: readonly CustomContract[], onDone: (r: number[] | null, customs: CustomContract[]) => void) {
    this.picker?.destroy();
    const sel = new Set((current ?? FULL_ORDER).filter((i) => i < CUSTOM_BASE));
    // §82: seçili özel eller (tanımın kendisi; numara Tamam'da verilir)
    let own = (current ?? []).flatMap((i) => (i >= CUSTOM_BASE && customs[i - CUSTOM_BASE] ? [customs[i - CUSTOM_BASE]] : []));
    const total = () => sel.size + own.length;
    const c = this.add.container(0, 0).setDepth(4000);
    this.picker = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.65).setOrigin(0).setInteractive());
    const W = 1000;
    const H = 600;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, x0, y0, W, H, 24, UI.panel, 0.99, UI.gold, 1);
    c.add(g);
    c.add(header(this, GAME_W / 2, y0, 'OYNANACAK ELLER'));
    const countT = txt(this, GAME_W / 2, y0 + 44, '', 15, UI.cream, 800).setOrigin(0.5);
    c.add(countT);
    // Her satır: solda işaret kutusu, üstte küçük "TUR n", altında el adı — sola hizalı (okunaklı)
    // bx / by: kutunun yeri kurulurken saklanır (popIn pencerenin çocuklarını kaydırır; sonradan b.x okunursa kutu yanlış yere çizilir)
    const rows: { b: Button; bx: number; by: number; box: Phaser.GameObjects.Graphics; mark: Phaser.GameObjects.Image; tur: Phaser.GameObjects.Text; name: Phaser.GameObjects.Text }[] = [];
    const paint = () => {
      rows.forEach((r, n) => {
        const on = sel.has(FULL_ORDER[n]);
        r.b.setSelected(on, UI.slate);
        r.box.clear();
        r.box.fillStyle(0x06191b, on ? 0.35 : 0.6);
        r.box.fillRoundedRect(r.bx, r.by, 28, 28, 8);
        r.box.lineStyle(2, on ? 0x5a3300 : 0xa9d2cb, on ? 0.9 : 0.6);
        r.box.strokeRoundedRect(r.bx, r.by, 28, 28, 8);
        r.mark.setVisible(on);
        r.tur.setColor(on ? '#6b4300' : UI.muted);
        r.name.setColor(on ? '#3a2600' : '#ffffff');
      });
      countT.setText(`${total()} el seçili · seçilenler tur sırasıyla oynanır${own.length ? ' · özel eller sona gelir' : ''}`);
    };
    const full = () => {
      if (total() < HANDS_MAX) return false;
      showNotice(this, 'warn', `${HANDS_MAX} el dolu: önce bir elin işaretini kaldır`);
      return true;
    };
    // kutucuklar tam oyunun oynanış sırasıyla (§28 C1: 14. Çift Eli, 15. Elden Bitme); i = kural numarası, n = tur
    FULL_ORDER.forEach((i, n) => {
      const k = CONTRACTS[i];
      const col = n % 3;
      const row = Math.floor(n / 3);
      const b = new Button(this, x0 + 175 + col * 325, y0 + 96 + row * 72, 305, 58, '', () => {
        if (sel.has(i)) {
          if (total() > 1) sel.delete(i);
          else showNotice(this, 'warn', 'En az bir el seçili olmalı');
        } else if (full()) return;
        else sel.add(i);
        paint();
      }, UI.slate, 15);
      const left = b.x - b.width / 2;
      const box = this.add.graphics();
      const mark = this.add.image(left + 30, b.y - 1, icon('check')).setScale(0.2).setTint(0x3a2600);
      const tur = txt(this, left + 56, b.y - 15, `TUR ${n + 1}`, 13, UI.muted, 900).setOrigin(0, 0.5);
      const name = txt(this, left + 56, b.y + 7, k.name, 16, '#ffffff', 900).setOrigin(0, 0.5);
      rows.push({ b, bx: left + 16, by: b.y - 15, box, mark, tur, name });
      c.add([b, box, mark, tur, name]);
    });
    if (customHandsOn()) this.pickerCustoms(c, x0, y0 + 96 + 5 * 72, {
      list: () => own,
      toggle: (def) => {
        if (own.some((d) => customKey(d) === customKey(def))) {
          if (total() <= 1) {
            showNotice(this, 'warn', 'En az bir el seçili olmalı');
            return false;
          }
          own = own.filter((d) => customKey(d) !== customKey(def));
        } else if (full()) return false;
        else own = [...own, def];
        paint();
        return true;
      },
      replace: (old, next) => {
        own = own.flatMap((d) => (customKey(d) !== customKey(old) ? [d] : next ? [next] : []));
        if (!total()) FULL_ORDER.forEach((i) => sel.add(i));
        paint();
      },
      only: () => {
        sel.clear();
        paint();
      },
    });
    const close = () => {
      popOut(this, c);
      this.picker = null;
    };
    c.add(new Button(this, x0 + 150, y0 + H - 52, 200, 52, 'Tümünü seç', () => {
      if (own.length) showNotice(this, 'info', `Önce özel elleri bırak: hazır ellerle birlikte en fazla ${HANDS_MAX} el`);
      else CONTRACTS.forEach((_, i) => sel.add(i));
      paint();
    }, UI.slate, 16));
    c.add(new Button(this, GAME_W / 2 + 150, y0 + H - 52, 200, 56, 'Tamam', () => {
      const list = FULL_ORDER.filter((i) => sel.has(i));
      close();
      if (own.length) onDone([...list, ...own.map((_, i) => CUSTOM_BASE + i)], own);
      else onDone(list.length === CONTRACTS.length ? null : list, []);
    }, UI.green, 20).setIcon(icon('check'), 22));
    c.add(new Button(this, GAME_W / 2 - 80, y0 + H - 52, 160, 52, 'Vazgeç', close, UI.slate, 16));
    paint();
    popIn(this, c);
  }

  /**
   * "Elleri seç" altındaki özel el satırı (§82): hazır ellerin ızgarasındaki boş 6. sıra. İlk iki yuva son
   * seçili / kayıtlı özel eller (aynı işaret kutusu, "ÖZEL" etiketi), üçüncüsü "Özel ellerim". Hiç yoksa
   * ilk yuva "+ Özel el oluştur". Hazır ellerin hiçbiri yer değiştirmez.
   */
  private pickerCustoms(
    c: Phaser.GameObjects.Container,
    x0: number,
    y: number,
    s: { list: () => CustomContract[]; toggle: (d: CustomContract) => boolean; replace: (old: CustomContract, next?: CustomContract) => void; only: () => void },
  ) {
    const row = this.add.container(0, 0);
    c.add(row);
    const on = (d: CustomContract) => s.list().some((x) => customKey(x) === customKey(d));
    const slot = (k: number) => x0 + 175 + k * 325;
    const draw = () => {
      if (!row.active) return;
      row.removeAll(true);
      const all = withMine(s.list());
      if (!all.length) {
        row.add(
          new Button(this, slot(0), y, 305, 58, 'Özel el oluştur', () => {
            openCustomEditor(this, {
              depth: 4050,
              onSaved: (def) => {
                // kaydedilen el hemen seçilir; 15 el doluysa uyarı çıkar, el yine de kayıtlıdır
                s.toggle(def);
                draw();
              },
            });
          }, UI.blue, 18).setIcon(icon('plus'), 22),
        );
        row.add(txt(this, slot(1) - 152, y - 11, 'Çift, küt ve seriyi karıştırıp kendi kuralını kur', 17, UI.cream, 800).setOrigin(0, 0.5));
        row.add(txt(this, slot(1) - 152, y + 12, 'Özel elli oyun istatistik, rozet ve sıralamaya sayılmaz', 15, UI.muted, 800).setOrigin(0, 0.5));
        return;
      }
      const shown = [...all.filter(on), ...all.filter((d) => !on(d))].slice(0, 2);
      shown.forEach((d, k) => {
        const sel = on(d);
        const b = new Button(this, slot(k), y, 305, 58, '', () => {
          if (s.toggle(d)) draw();
        }, UI.slate, 15);
        b.setSelected(sel, UI.slate);
        const left = b.x - b.width / 2;
        const box = this.add.graphics();
        box.fillStyle(0x06191b, sel ? 0.35 : 0.6).fillRoundedRect(left + 16, y - 15, 28, 28, 8);
        box.lineStyle(2, sel ? 0x5a3300 : 0xa9d2cb, sel ? 0.9 : 0.6).strokeRoundedRect(left + 16, y - 15, 28, 28, 8);
        row.add([b, box]);
        if (sel) row.add(this.add.image(left + 30, y - 1, icon('check')).setScale(0.2).setTint(0x3a2600));
        row.add(txt(this, left + 56, y - 13, 'ÖZEL', 13, sel ? '#6b4300' : '#9fd0ff', 900).setOrigin(0, 0.5));
        row.add(fitW(txt(this, left + 56, y + 7, customName(d), 16, sel ? '#3a2600' : '#ffffff', 900).setOrigin(0, 0.5), 305 - 56 - 14, 13 / 16));
      });
      const bx = all.length > 1 ? slot(2) : slot(1);
      row.add(
        new Button(this, bx, y, 305, 58, `Özel ellerim · ${myHands().length}`, () => {
          openCustomList(this, {
            depth: 4050,
            mode: 'sec',
            used: s.list,
            count: (d) => (on(d) ? 1 : 0),
            change: (d) => s.toggle(d),
            replaced: s.replace,
            onlyCustom: s.only,
            onClose: draw,
          });
        }, UI.blue, 18).setIcon(icon('list'), 22),
      );
    };
    draw();
  }

  /** Gelişmiş sıraya özel el ekleme (§82): adetli liste; + sona ekler, − o elin son kutucuğunu siler. */
  private openAdvancedCustoms(max: number) {
    const order = () => this.currentOrder() ?? [];
    const customs = () => this.currentCustoms();
    const no = (d: CustomContract) => {
      const i = customs().findIndex((x) => customKey(x) === customKey(d));
      return i < 0 ? -1 : CUSTOM_BASE + i;
    };
    openCustomList(this, {
      depth: 4050,
      mode: 'adet',
      used: customs,
      count: (d) => order().filter((i) => i === no(d)).length,
      change: (d, by) => {
        const o = order();
        const n = no(d);
        if (by > 0) {
          if (o.length >= max) {
            showNotice(this, 'warn', `En fazla ${max} el: önce bir eli azalt`);
            return false;
          }
          if (n >= 0) this.setOrder([...o, n]);
          else this.setOrder([...o, CUSTOM_BASE + customs().length], [...customs(), d]);
          return true;
        }
        const k = o.lastIndexOf(n);
        if (k < 0) return false;
        if (o.length <= 1) {
          showNotice(this, 'warn', 'En az 1 el oynanır');
          return false;
        }
        this.setOrder(o.filter((_, i) => i !== k));
        return true;
      },
      replaced: (old, next) => {
        const n = no(old);
        if (n < 0) return;
        if (next) this.setOrder(order(), customs().map((d, i) => (i === n - CUSTOM_BASE ? next : d)));
        else {
          const rest = order().filter((i) => i !== n);
          this.setOrder(rest.length ? rest : [...FULL_ORDER]);
        }
      },
    });
  }

  private leaveRoom() {
    connection.leave();
    this.lobby = null;
    this.showHome();
  }
}

/** Yazı en fazla w genişliğinde: taşarsa küçültülür (okunaklılık için en çok %80'e kadar, sonra kırpılır). */
function fitW(t: Phaser.GameObjects.Text, w: number, enAz = 0.8): Phaser.GameObjects.Text {
  if (t.width <= w) return t;
  const k = w / t.width;
  if (k >= enAz) return t.setScale(k);
  t.setScale(enAz);
  let s = t.text;
  while (s.length > 1 && t.width * enAz > w) {
    s = s.slice(0, -1);
    t.setText(s.trimEnd() + '…');
  }
  return t;
}

function sameList(a: number[] | null, b: number[] | null): boolean {
  if (!a || !b) return a === b;
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
