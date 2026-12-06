import Phaser from 'phaser';
import { CONTRACTS, FULL_ORDER, GameMode, LobbyInfo, RuleOrder, ServerMsg, normalizeCode } from '@kut/core';
import { OnlineController } from '../controller';
import { GAME_H, GAME_W, RENDER_SCALE, UI } from '../layout';
import { HAPTIC, applyMotion, fadeDur } from '../ui/tokens';
import { connection } from '../net/connection';
import { haptic, sfx } from '../sfx';
import { createTextures } from '../textures';
import { Button } from '../ui/Button';
import { promptText, shareLink } from '../ui/htmlPrompt';
import { header, panel, popIn, txt } from '../ui/text';
import { avatar, menuBackdrop } from '../ui/hud';
import { renamePlayer } from '../ui/rename';
import { showBubble } from '../view/SeatView';
import { icon } from '../ui/icons';
import { playerCard, profile } from '../profile';
import { holdBanners } from '../ui/rewards';

export interface LobbyData {
  /** Davet linkinden gelen oda kodu. */
  join?: string;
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
  private unsub: (() => void)[] = [];
  private createMode: GameMode = 'solo';
  private createOrder: RuleOrder = 'classic';
  /** Oda kurarken seçilen eller (null = tüm eller). */
  private createRules: number[] | null = null;
  private picker: Phaser.GameObjects.Container | null = null;
  private leaving = false;
  /** "Odaya giriliyor…" açılır penceresi ve zaman aşımı. */
  private busy: Phaser.GameObjects.Container | null = null;
  private busyTimer: Phaser.Time.TimerEvent | null = null;
  private busyRetry: (() => void) | null = null;

  constructor() {
    super('lobby');
  }

  create(data: LobbyData) {
    this.cameras.main.setZoom(RENDER_SCALE).centerOn(GAME_W / 2, GAME_H / 2);
    applyMotion(this); // "Animasyonları azalt" (§26 G6)
    this.cameras.main.fadeIn(fadeDur(200), 7, 29, 21);
    createTextures(this);
    holdBanners(this); // önceki sahneden kalan rozet şeritleri (§26 C)
    menuBackdrop(this);
    this.input.on('pointerdown', () => sfx.unlock());
    this.view = null;
    this.lobby = null;
    this.leaving = false;
    this.busy = null;
    this.busyTimer = null;
    this.createOrder = load('kut-rule-order') === 'random' ? 'random' : 'classic';
    this.createMode = load('kut-last-mode') === 'team' ? 'team' : 'solo';

    // üst çubuk
    new Button(this, 48, 44, 56, 56, '', () => this.backToMenu(), UI.slate).setIcon(icon('back'), 30);
    header(this, GAME_W / 2, 44, 'ONLINE ODA');
    // oyuncu çipi: avatar + isim + düzenle (isim değişikliği video ister: C8)
    const p = profile();
    const g = this.add.graphics();
    panel(g, GAME_W - 316, 14, 300, 60, 30, UI.panel, 0.92, UI.stroke, 1);
    const av = this.add.graphics();
    avatar(this, av, GAME_W - 282, 44, 22, p.color, p.avatar, p.frame);
    this.nameT = txt(this, GAME_W - 250, 44, '', 19, '#fff', 900).setOrigin(0, 0.5);
    new Button(this, GAME_W - 46, 44, 44, 44, '', () => this.editName(), UI.amber).setIcon(icon('edit'), 22);
    this.nameT.setText(playerName());
    this.status = txt(this, GAME_W / 2, 700, '', 15, UI.muted, 800).setOrigin(0.5, 1);

    this.events.once('shutdown', () => {
      this.unsub.forEach((u) => u());
      this.unsub = [];
    });

    if (!connection.available) {
      this.showOffline();
      return;
    }

    this.unsub.push(connection.on((m) => this.onMsg(m)));
    this.unsub.push(
      connection.onStatus((st) => {
        if (st === 'connecting') this.setStatus('Sunucuya bağlanılıyor…');
        else if (st === 'open') this.setStatus('');
        else if (st === 'closed' && !this.leaving) this.setStatus('Bağlantı koptu, yeniden deneniyor…', true);
      }),
    );

    const code = data?.join ? normalizeCode(data.join) : '';
    const session = connection.session;
    if (session) {
      // Yarım kalan oda: aynı odaya bağlan, koltuğu jetonla geri al
      this.setStatus('Odaya geri dönülüyor…');
      this.showBusy('Odaya geri dönülüyor…', () => connection.openRoom(session.code));
      if (connection.status === 'open') connection.send({ t: 'rejoin', ...session });
      else connection.openRoom(session.code);
    } else if (data?.match) {
      // maç bulundu: biletle maç odasına gir, herkes gelince oyun kendiliğinden başlar
      this.clearView();
      const { code: mc, ticket } = data.match;
      const go = () => {
        connection.openRoom(mc);
        connection.send({ t: 'join', code: mc, name: playerName(), ticket, ...look() });
      };
      this.showBusy('Masa hazırlanıyor…', go);
      go();
    } else if (code.length === 4) {
      this.showHome();
      this.join(code);
    } else {
      this.showHome();
    }
  }

  private setStatus(s: string, warn = false) {
    this.status.setText(s).setColor(warn ? UI.redHex : UI.muted);
  }

  private onMsg(m: ServerMsg) {
    if (m.t === 'lobby' || m.t === 'state' || m.t === 'error' || m.t === 'left') this.hideBusy();
    if (m.t === 'lobby') {
      this.lobby = m.lobby;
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
      if (m.view.phase === 'gameOver') return; // biten oyunun son durumu: lobide kal
      this.goTable(m.view, m.online, m.events?.some((e) => e.type === 'roundStart') ?? false, m.turnLeft);
    } else if (m.t === 'error') {
      sfx.error();
      haptic(HAPTIC.strong);
      this.setStatus(m.message, true);
      if (m.fatal && !this.lobby) this.showHome();
    } else if (m.t === 'left') {
      this.lobby = null;
      this.showHome();
    }
  }

  private goTable(view: import('@kut/core').GameState, online: boolean[], roundStart = false, turnLeft?: number) {
    const ctrl = new OnlineController(connection, { view, online, turnLeft });
    // oyun şimdi başladıysa süre halkaları sunucunun el başı beklemesini hesaba katar
    this.scene.start('table', { mode: view.mode, ruleOrder: view.ruleOrder, online: ctrl, match: !!this.lobby?.match, roundStartAt: roundStart ? Date.now() : undefined });
  }

  /** Android geri tuşu: bağlanma penceresi açıksa iptal, değilse ana menü (odadaysa odadan çıkar). */
  onBack(): boolean {
    if (this.busy) this.cancelBusy();
    else this.backToMenu();
    return true;
  }

  private backToMenu() {
    if (this.lobby) {
      this.leaving = true;
      connection.leave();
    }
    this.scene.start('menu');
  }

  private async editName() {
    if (await renamePlayer(this, { x: GAME_W - 170, y: 100 })) this.nameT.setText(playerName());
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
    this.tweens.add({ targets: tile, angle: 360, duration: 1400, repeat: -1, ease: 'Sine.easeInOut' });
    const t = txt(this, cx - 100, cy - 40, title, 22, UI.goldHex, 900).setOrigin(0, 0.5);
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
        .setText('İnternet bağlantını kontrol et.\nBazı internet sağlayıcıları oyun sunucusunu engelleyebilir; Wi-Fi ↔ mobil veri değiştirip tekrar dene.');
      cancel.setPosition(cx - 100, cy + 100);
      const again = new Button(this, cx + 100, cy + 100, 180, 50, 'Tekrar Dene', () => {
        const r = this.busyRetry;
        connection.close();
        if (r) {
          this.showBusy(title, r);
          r();
        }
      }, UI.green, 17);
      c.add(again);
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
    c.add(txt(this, GAME_W / 2, 236, 'Online sunucu henüz yayında değil', 26, UI.goldHex, 900).setOrigin(0.5, 0));
    c.add(
      txt(
        this,
        GAME_W / 2,
        290,
        'Online oyun için sunucunun bir barındırma servisine kurulması gerekiyor.\nŞimdilik botlarla tekli ya da takım oynayabilirsin.',
        18,
        UI.cream,
        700,
        { align: 'center', lineSpacing: 8 },
      ).setOrigin(0.5, 0),
    );
    c.add(new Button(this, GAME_W / 2, 430, 260, 64, 'Botlarla Oyna', () => this.scene.start('menu'), UI.green, 20));
  }

  private showHome() {
    this.lobby = null;
    const c = this.clearView();

    // Oda kur kartı
    const g = this.add.graphics();
    panel(g, 90, 110, 520, 500, 26, UI.panel, 0.92, UI.green, 0.9);
    panel(g, 670, 110, 520, 500, 26, UI.panel, 0.92, UI.blue, 0.9);
    c.add(g);
    c.add(header(this, 350, 110, 'ODA KUR', UI.green));
    c.add(txt(this, 350, 160, 'Kodu arkadaşlarına gönder; boş koltuklarda bot oynar.', 15, UI.cream, 800).setOrigin(0.5, 0));
    const rows = [262, 352, 442];
    const grooves = this.add.graphics();
    for (const gy of rows) {
      grooves.fillStyle(0x06191b, 0.75);
      grooves.fillRoundedRect(150, gy - 31, 440, 62, 24);
    }
    c.add(grooves);
    c.add(txt(this, 140, rows[0] - 46, 'MOD', 13, UI.muted, 900));
    const solo = new Button(this, 260, rows[0], 208, 50, 'Tekli', () => setMode('solo'), UI.slate, 17).setIcon(icon('user'), 22);
    const team = new Button(this, 480, rows[0], 208, 50, "Takım 2'ye 2", () => setMode('team'), UI.slate, 17).setIcon(icon('team'), 22);
    c.add(txt(this, 140, rows[1] - 46, 'SIRA', 13, UI.muted, 900));
    const classic = new Button(this, 260, rows[1], 208, 50, 'Sıralı', () => setOrder('classic'), UI.slate, 17).setIcon(icon('list'), 22);
    const random = new Button(this, 480, rows[1], 208, 50, 'Rastgele', () => setOrder('random'), UI.slate, 17).setIcon(icon('dice'), 22);
    c.add(txt(this, 140, rows[2] - 46, 'ELLER', 13, UI.muted, 900));
    const all = new Button(this, 260, rows[2], 208, 50, 'Tüm eller', () => setRules(null), UI.slate, 17).setIcon(icon('star'), 22);
    const pick = new Button(this, 480, rows[2], 208, 50, '', () => this.pickRules(this.createRules, (r) => setRules(r)), UI.slate, 17).setIcon(icon('check'), 22);
    const setMode = (m: GameMode) => {
      this.createMode = m;
      solo.setSelected(m === 'solo', UI.slate);
      team.setSelected(m === 'team', UI.slate);
    };
    const setOrder = (o: RuleOrder) => {
      // seçili eller her zaman sırayla oynanır
      if (o === 'random' && this.createRules) {
        showBubble(this, 480, rows[1] - 44, 'Seçili eller sırayla oynanır', UI.gold);
        return;
      }
      this.createOrder = o;
      classic.setSelected(o === 'classic', UI.slate);
      random.setSelected(o === 'random', UI.slate);
    };
    const setRules = (r: number[] | null) => {
      this.createRules = r;
      all.setSelected(!r, UI.slate);
      pick.setSelected(!!r, UI.slate).setLabel(r ? `Seçili · ${r.length} el` : 'Elleri seç');
      if (r) setOrder('classic');
      random.setAlpha(r ? 0.5 : 1);
    };
    setMode(this.createMode);
    setOrder(this.createOrder);
    setRules(this.createRules);
    c.add([solo, team, classic, random, all, pick]);
    c.add(new Button(this, 350, 540, 300, 72, 'Oda Kur', () => this.createRoom(), UI.green, 22).setIcon(icon('plus'), 26));

    // Katıl kartı
    c.add(header(this, 930, 110, 'ODAYA KATIL', UI.blue));
    c.add(txt(this, 930, 160, 'Arkadaşının verdiği 4 harfli kodu gir.', 15, UI.cream, 800).setOrigin(0.5, 0));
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
      connection.send({ t: 'create', name: playerName(), mode: this.createMode, ruleOrder: this.createOrder, rules: this.createRules, ...look() });
    };
    this.showBusy('Oda kuruluyor…', go);
    go();
  }

  private async askCode() {
    const v = await promptText({ title: 'Oda kodu', placeholder: 'ABCD', maxLength: 4, upper: true, okLabel: 'Katıl' });
    if (!v) return;
    this.join(normalizeCode(v));
  }

  private join(code: string) {
    if (code.length !== 4) {
      this.setStatus('Oda kodu 4 karakter olmalı.', true);
      return;
    }
    this.setStatus(`${code} odasına katılınıyor…`);
    const go = () => {
      connection.openRoom(code);
      connection.send({ t: 'join', code, name: playerName(), ...look() });
    };
    this.showBusy(`${code} odasına giriliyor…`, go);
    go();
  }

  private showRoom(l: LobbyInfo) {
    const c = this.clearView();
    const isHost = l.hostSeat === l.yourSeat;

    // oda kodu
    c.add(txt(this, GAME_W / 2, 92, 'ODA KODU', 14, UI.muted, 900).setOrigin(0.5, 0));
    const codeT = txt(this, GAME_W / 2, 112, l.code.split('').join(' '), 64, UI.goldHex, 900).setOrigin(0.5, 0);
    c.add(codeT);
    const url = `${location.origin}${location.pathname}?oda=${l.code}`;
    c.add(
      new Button(this, GAME_W / 2 + 250, 152, 170, 56, 'Davet Et', async () => {
        const r = await shareLink('Küt: Kural Okey', `Küt odama gel! Kod: ${l.code}`, url);
        showBubble(this, GAME_W / 2 + 250, 108, r === 'copied' ? 'Link kopyalandı' : r === 'shared' ? 'Paylaşıldı' : 'Kod: ' + l.code, UI.gold);
      }, UI.amber, 18),
    );

    // koltuklar (sıra yönü: 1 → 2 → 3 → 4)
    l.seats.forEach((s, i) => {
      const x = 205 + i * 290;
      const y = 330;
      const g = this.add.graphics();
      const you = s.you;
      panel(g, x - 130, y - 92, 260, 184, 22, you ? 0x173f2e : UI.panel, 0.95, you ? UI.gold : s.human ? UI.green : UI.stroke, 1);
      c.add(g);
      const av = this.add.graphics();
      c.add(av);
      const color = s.human ? s.color ?? [0x3b8fe6, 0xd9534f, 0x8e5bd6, 0xe0962a][i] : 0x4a4f57;
      const emoji = s.human ? s.avatar ?? s.name.slice(0, 1).toUpperCase() : '🤖';
      c.add(avatar(this, av, x, y - 38, 30, color, emoji, you ? profile().frame : 'frame-yok'));
      c.add(txt(this, x, y + 8, s.human ? s.name : 'Boş koltuk', 20, s.human ? '#fff' : UI.muted, 900).setOrigin(0.5, 0));
      const tag = s.human ? (s.connected ? (s.ready ? 'Hazır ✓' : you ? 'Sen · hazır değil' : 'Hazır değil') : 'Bağlantı koptu') : 'Bot oynar';
      c.add(txt(this, x, y + 40, tag, 14, s.human && !s.connected ? UI.redHex : s.ready ? UI.greenHex : UI.muted, 800).setOrigin(0.5, 0));
      if (i === l.hostSeat) {
        // kurucu: çizim taç + yazı (§26 G5)
        const kt = txt(this, x + 11, y - 104, 'KURUCU', 13, UI.goldHex, 900).setOrigin(0.5, 0.5);
        c.add(kt);
        c.add(this.add.image(kt.x - kt.width / 2 - 12, y - 105, icon('crown')).setScale(20 / 96).setTint(UI.gold));
      }
      if (l.mode === 'team') {
        const team = i % 2 === 0 ? 'A' : 'B';
        c.add(txt(this, x, y + 66, `Takım ${team}`, 13, i % 2 === 0 ? '#7cc0ff' : '#ffb27c', 900).setOrigin(0.5, 0));
      }
    });

    const modeText = `${l.mode === 'team' ? "Takım 2'ye 2 (karşılıklı oturanlar ortak)" : 'Tekli'} · ${l.rules ? `Seçili ${l.rules.length} el (sırayla)` : l.ruleOrder === 'random' ? '🎲 Rastgele kurallar' : 'Sıralı · tüm eller (15)'}`;
    c.add(txt(this, GAME_W / 2, 434, modeText, 17, UI.cream, 800).setOrigin(0.5, 0));
    // odadaki herkes oynanacak elleri görsün
    const ruleNames = (l.rules ?? FULL_ORDER).map((i) => CONTRACTS[i]?.name).filter(Boolean);
    c.add(
      txt(this, GAME_W / 2, 460, l.rules || l.ruleOrder !== 'random' ? ruleNames.join(' · ') : 'Her elin kuralı oranlarla çekilir', 13, UI.muted, 800, {
        align: 'center',
        wordWrap: { width: 1080 },
      }).setOrigin(0.5, 0),
    );

    if (isHost) {
      const rules = l.rules ?? null;
      const by = 520;
      const solo = new Button(this, GAME_W / 2 - 420, by, 140, 44, 'Tekli', () => this.settings('solo', l.ruleOrder, rules), UI.slate, 15);
      const team = new Button(this, GAME_W / 2 - 270, by, 140, 44, 'Takım', () => this.settings('team', l.ruleOrder, rules), UI.slate, 15);
      const cl = new Button(this, GAME_W / 2 - 80, by, 140, 44, 'Sıralı', () => this.settings(l.mode, 'classic', rules), UI.slate, 15);
      const rn = new Button(this, GAME_W / 2 + 70, by, 140, 44, 'Rastgele', () => (rules ? showBubble(this, GAME_W / 2 + 70, by - 40, 'Seçili eller sırayla oynanır', UI.gold) : this.settings(l.mode, 'random', null)), UI.slate, 15).setIcon(icon('dice'), 18);
      const pick = new Button(this, GAME_W / 2 + 280, by, 220, 44, rules ? `Eller · ${rules.length}` : 'Elleri seç', () => this.pickRules(rules, (r) => this.settings(l.mode, 'classic', r)), UI.slate, 15).setIcon(icon('check'), 18);
      solo.setSelected(l.mode === 'solo', UI.slate);
      team.setSelected(l.mode === 'team', UI.slate);
      cl.setSelected(l.ruleOrder === 'classic', UI.slate);
      rn.setSelected(l.ruleOrder === 'random', UI.slate).setAlpha(rules ? 0.5 : 1);
      pick.setSelected(!!rules, UI.slate);
      c.add([solo, team, cl, rn, pick]);
    }
    // herkes "Hazırım" der; bağlı herkes hazır olunca oyun kendiliğinden başlar
    const me = l.seats[l.yourSeat];
    const readyBtn = new Button(this, GAME_W / 2, 606, 320, 70, me?.ready ? 'Hazırsın ✓ (geri al)' : 'Hazırım', () => connection.send({ t: 'ready', ready: !me?.ready }), me?.ready ? UI.slate : UI.green, me?.ready ? 18 : 24);
    if (!me?.ready) readyBtn.setPulse(true);
    c.add(readyBtn);
    const humans = l.seats.filter((s) => s.human && s.connected);
    const readyN = humans.filter((s) => s.ready).length;
    const bots = 4 - l.seats.filter((s) => s.human).length;
    const hint = txt(this, GAME_W / 2, 654, `Hazır: ${readyN}/${humans.length}${bots ? ` · ${bots} koltukta bot oynar` : ''} · herkes hazır olunca başlar`, 14, UI.muted, 800).setOrigin(0.5, 0);
    c.add(hint);
    // herkes hazır: 3 sn geri sayım; bu sürede hazırlığını geri alan (butona basan) başlamayı iptal eder
    if (l.startsIn !== undefined) {
      const until = Date.now() + l.startsIn;
      readyBtn.setColor(UI.amber).setPulse(false);
      hint.setText('Herkes hazır — oyun birazdan başlıyor · iptal etmek için butona bas').setColor(UI.goldHex);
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
    this.setStatus('');
  }

  private settings(mode: GameMode, ruleOrder: RuleOrder, rules: number[] | null) {
    connection.send({ t: 'settings', mode, ruleOrder, rules });
  }

  /** Oynanacak elleri seç: 15 kural, dokunarak işaretle; en az 1 el. */
  private pickRules(current: number[] | null, onDone: (r: number[] | null) => void) {
    this.picker?.destroy();
    const sel = new Set(current ?? FULL_ORDER);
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
    const rows: { b: Button; box: Phaser.GameObjects.Graphics; mark: Phaser.GameObjects.Image; tur: Phaser.GameObjects.Text; name: Phaser.GameObjects.Text }[] = [];
    const paint = () => {
      rows.forEach((r, n) => {
        const on = sel.has(FULL_ORDER[n]);
        r.b.setSelected(on, UI.slate);
        const bx = r.b.x - r.b.width / 2 + 16;
        r.box.clear();
        r.box.fillStyle(0x06191b, on ? 0.35 : 0.6);
        r.box.fillRoundedRect(bx, r.b.y - 15, 28, 28, 8);
        r.box.lineStyle(2, on ? 0x5a3300 : 0xa9d2cb, on ? 0.9 : 0.6);
        r.box.strokeRoundedRect(bx, r.b.y - 15, 28, 28, 8);
        r.mark.setVisible(on);
        r.tur.setColor(on ? '#6b4300' : UI.muted);
        r.name.setColor(on ? '#3a2600' : '#ffffff');
      });
      countT.setText(`${sel.size} el seçili · seçilenler tur sırasıyla oynanır`);
    };
    // kutucuklar tam oyunun oynanış sırasıyla (§28 C1: 14. Çift Eli, 15. Elden Bitme); i = kural numarası, n = tur
    FULL_ORDER.forEach((i, n) => {
      const k = CONTRACTS[i];
      const col = n % 3;
      const row = Math.floor(n / 3);
      const b = new Button(this, x0 + 175 + col * 325, y0 + 96 + row * 72, 305, 58, '', () => {
        if (sel.has(i)) {
          if (sel.size > 1) sel.delete(i);
          else showBubble(this, b.x, b.y - 36, 'En az bir el seçili olmalı', UI.gold);
        } else sel.add(i);
        paint();
      }, UI.slate, 15);
      const left = b.x - b.width / 2;
      const box = this.add.graphics();
      const mark = this.add.image(left + 30, b.y - 1, icon('check')).setScale(0.2).setTint(0x3a2600);
      const tur = txt(this, left + 56, b.y - 13, `TUR ${n + 1}`, 11, UI.muted, 900).setOrigin(0, 0.5);
      const name = txt(this, left + 56, b.y + 7, k.name, 16, '#ffffff', 900).setOrigin(0, 0.5);
      rows.push({ b, box, mark, tur, name });
      c.add([b, box, mark, tur, name]);
    });
    const close = () => {
      c.destroy();
      this.picker = null;
    };
    c.add(new Button(this, x0 + 150, y0 + H - 46, 200, 52, 'Tümünü seç', () => {
      CONTRACTS.forEach((_, i) => sel.add(i));
      paint();
    }, UI.slate, 16));
    c.add(new Button(this, GAME_W / 2 + 150, y0 + H - 46, 200, 56, 'Tamam', () => {
      const list = FULL_ORDER.filter((i) => sel.has(i));
      close();
      onDone(list.length === CONTRACTS.length ? null : list);
    }, UI.green, 20).setIcon(icon('check'), 22));
    c.add(new Button(this, GAME_W / 2 - 80, y0 + H - 46, 160, 52, 'Vazgeç', close, UI.slate, 16));
    paint();
    popIn(this, c);
  }

  private leaveRoom() {
    connection.leave();
    this.lobby = null;
    this.showHome();
  }
}
