import Phaser from 'phaser';
import { GameState, LobbyInfo, RackLayout, ServerMsg, contractOf, dealerOf } from '@kut/core';
import { rackRows } from './TableScene';
import { accountToken } from '../account';
import { GAME_H, GAME_W, RENDER_SCALE, UI } from '../layout';
import { DUR, EASE, applyMotion, motionReduced } from '../ui/tokens';
import { SERVER_URLS, clientCaps } from '../net/connection';
import { TILE_H, TILE_W, createTextures, tileKey } from '../textures';
import { Button } from '../ui/Button';
import { icon } from '../ui/icons';
import { fitName, panel, txt } from '../ui/text';
import { testerPass } from '../ui/tester';
import { rackImage } from '../ui/rackArt';
import { handsList, handsSummary } from '../ui/roomRules';

/**
 * Test oyuncusu gizli izleme: odaya oyunculara görünmeden bağlanır; dört oyuncunun ıstaka
 * dizilimi (oyuncunun dizdiği gibi), yere dizdiği perler, son attığı taş ve sıra görünür.
 * Yalnız izler, hamle yapamaz. Sunucu hesabın test oyuncusu olduğunu ve şifreyi doğrular.
 */
export class SpectateScene extends Phaser.Scene {
  private code = '';
  private ws: WebSocket | null = null;
  private ping: ReturnType<typeof setInterval> | null = null;
  private body!: Phaser.GameObjects.Container;
  private status!: Phaser.GameObjects.Text;
  private closed = false;
  /** Son görülen el (kural kartı el değişince bir kez çıkar, §54 K4). */
  private seenRound: number | null = null;
  private ruleCard: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('spectate');
  }

  init(data: { code: string }) {
    this.code = data.code;
    this.closed = false;
    this.seenRound = null;
    this.ruleCard = null;
  }

  create() {
    createTextures(this);
    this.cameras.main.setZoom(RENDER_SCALE).centerOn(GAME_W / 2, GAME_H / 2);
    applyMotion(this); // "Animasyonları azalt" (§26 G6)
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x0a2a2e).setOrigin(0);
    this.body = this.add.container(0, 0);
    this.status = txt(this, GAME_W / 2, GAME_H / 2, 'Bağlanıyor…', 20, UI.muted, 800).setOrigin(0.5);
    new Button(this, GAME_W - 70, 34, 120, 48, 'Çık', () => this.exit(), UI.red, 18).setIcon(icon('exit'), 22).setDepth(50);
    this.events.once('shutdown', () => this.disconnect());
    this.connect();
  }

  onBack(): boolean {
    this.exit();
    return true;
  }

  private exit() {
    this.disconnect();
    this.scene.start('menu');
  }

  private disconnect() {
    this.closed = true;
    if (this.ping) clearInterval(this.ping);
    this.ping = null;
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onclose = null;
      try {
        ws.close();
      } catch {
        /* kapalı */
      }
    }
  }

  private connect() {
    const pass = testerPass();
    const token = accountToken();
    if (!pass || !token) return this.status.setText('Yetki yok (test araçlarını şifreyle aç).');
    const base = SERVER_URLS[0]?.replace(/\/+$/, '');
    if (!base) return this.status.setText('Sunucu adresi yok.');
    const ws = new WebSocket(`${base}/ws?code=${encodeURIComponent(this.code)}`);
    this.ws = ws;
    ws.onopen = () => {
      ws.send(JSON.stringify({ t: 'spectate', code: this.code, token, pass, ...(clientCaps().length ? { caps: clientCaps() } : {}) }));
      this.ping = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ t: 'ping' })), 25_000);
    };
    ws.onmessage = (e) => {
      let m: ServerMsg;
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.t === 'spectate') this.render(m.view, m.racks, m.online, !!m.pause);
      else if (m.t === 'spectateLobby') this.renderLobby(m.lobby);
      else if (m.t === 'error') this.status.setText(m.message).setVisible(true);
    };
    ws.onclose = () => {
      if (this.closed) return;
      this.status.setText('Bağlantı kapandı — yeniden bağlanılıyor…').setVisible(true);
      this.time.delayedCall(2000, () => !this.closed && this.connect());
    };
  }

  /**
   * El değişince kural kartı (§54 K4, yalnız istemci): ortada ≈2,5 sn "EL x / y · uzunluk · sıra", kuralın adı,
   * açıklaması, kimin dağıttığı ve ilk sıra; sonra başlıktaki el satırına küçülerek gider. Kart gövdenin dışında
   * durur (her sunucu mesajında yeniden çizilen paneller onu silmez); dokununca hemen başlığa gider.
   * "Animasyon: az"da kart yerinde belirir ve yerinde söner.
   */
  private showRuleCard(s: GameState, round: number, total: number, head: Phaser.GameObjects.Text) {
    const k = contractOf(s, s.roundIndex);
    this.ruleCard?.destroy();
    const W = 600;
    const len = s.length === 'short' ? 'KISA' : s.length === 'special' ? 'ÖZEL ELLER' : total === 15 ? 'TAM' : '';
    const top = [`EL ${round} / ${total}`, len, s.ruleOrder === 'random' ? 'RASTGELE' : 'SIRALI'].filter(Boolean).join(' · ');
    const name = (i: number) => s.players[i]?.name ?? `Koltuk ${i + 1}`;
    const t1 = txt(this, 0, 0, top, 18, '#ffe9a8', 900).setOrigin(0.5, 0);
    const t2 = txt(this, 0, 0, k.name, 40, k.mode !== 'normal' ? UI.goldHex : '#ffffff', 900).setOrigin(0.5, 0);
    if (t2.width > W - 60) t2.setFontSize(Math.floor((40 * (W - 60)) / t2.width)); // dört istekli özel el adı (§82)
    const t3 = txt(this, 0, 0, k.description, 18, UI.cream, 700, { align: 'center', wordWrap: { width: W - 60 } }).setOrigin(0.5, 0);
    const t4 = txt(this, 0, 0, `${name(dealerOf(s.starter))} dağıttı · ilk sıra ${name(s.starter)}`, 16, '#9fd6c2', 800).setOrigin(0.5, 0);
    const H = 28 + t1.height + 14 + t2.height + 12 + t3.height + 18 + t4.height + 26;
    let y = -H / 2 + 28;
    for (const [t, gap] of [[t1, 14], [t2, 12], [t3, 18], [t4, 0]] as const) {
      t.setY(y);
      y += t.height + gap;
    }
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(-W / 2, -H / 2 + 6, W, H, 22);
    g.fillStyle(0x0c2c21, 0.98);
    g.fillRoundedRect(-W / 2, -H / 2, W, H, 22);
    g.lineStyle(3, UI.gold, 1);
    g.strokeRoundedRect(-W / 2, -H / 2, W, H, 22);
    const hit = this.add.zone(0, 0, W, H).setInteractive({ useHandCursor: true });
    const c = this.add.container(GAME_W / 2, GAME_H / 2, [g, t1, t2, t3, t4, hit]).setDepth(40);
    this.ruleCard = c;
    let gone = false;
    const away = () => {
      if (gone || !c.active) return;
      gone = true;
      hit.disableInteractive();
      this.tweens.killTweensOf(c);
      const done = () => {
        if (this.ruleCard === c) this.ruleCard = null;
        c.destroy();
      };
      if (motionReduced()) return void this.tweens.add({ targets: c, alpha: 0, duration: 1, onComplete: done });
      // başlıktaki el satırına küçülür (satır her mesajda yeniden çizilir; yeri aynı kalır)
      const hx = head.active ? head.x + head.width / 2 : 160;
      const hy = head.active ? head.y + head.height / 2 : 56;
      this.tweens.add({ targets: c, x: hx, y: hy, scale: 0.12, alpha: 0, duration: 380, ease: 'Cubic.easeIn', onComplete: done });
    };
    hit.on('pointerup', away);
    if (!motionReduced()) {
      c.setAlpha(0).setScale(0.94);
      this.tweens.add({ targets: c, alpha: 1, scale: 1, duration: DUR.slow, ease: EASE.out });
    }
    this.time.delayedCall(2500, away);
  }

  private render(s: GameState, racks: (RackLayout | null)[], online: boolean[], paused = false) {
    this.status.setVisible(false);
    this.body.removeAll(true);
    const c = contractOf(s, s.roundIndex);
    const round = s.roundIndex - s.firstRound + 1;
    const total = s.lastRound - s.firstRound + 1;
    this.body.add(txt(this, 24, 18, `GİZLİ İZLEME · ${this.code}`, 20, '#c9a6ff', 900));
    const head = txt(this, 24, 46, `El ${round}/${total} · ${c.name} · ortada ${s.deck.length} taş${paused ? ' · OYUN DURDU' : ''}`, 16, UI.cream, 800);
    this.body.add(head);
    if (s.roundIndex !== this.seenRound) {
      this.seenRound = s.roundIndex;
      this.showRuleCard(s, round, total, head);
    }
    const g = this.add.graphics();
    this.body.add(g);
    const W = 622;
    const H = 314;
    const pos = [
      { x: 12, y: 390 },
      { x: 646, y: 390 },
      { x: 646, y: 72 },
      { x: 12, y: 72 },
    ];
    s.players.forEach((p, seat) => {
      const { x, y } = pos[seat];
      const turn = (s.phase === 'draw' || s.phase === 'action') && s.current === seat;
      const claim = s.phase === 'claim' && s.claim?.queue[0] === seat;
      panel(g, x, y, W, H, 18, UI.panel, 0.95, turn || claim ? UI.gold : UI.stroke, turn || claim ? 1 : 0.5);
      const state = [p.isBot ? 'Bot' : online[seat] ? 'Bağlı' : 'Bağlantı yok', p.opened ? 'Açtı ✓' : 'Açmadı', `${p.score} puan`].join(' · ');
      const suf = turn ? '  · SIRA' : claim ? '  · İSTEK' : '';
      const nt = fitName(txt(this, x + 16, y + 10, '', 19, turn || claim ? UI.goldHex : '#fff', 900), p.name, W - 32 - (suf ? 96 : 0), 19);
      this.body.add(nt.setText(nt.text + suf));
      this.body.add(txt(this, x + 16, y + 36, state, 14, UI.muted, 800));
      // ıstaka (oyuncunun dizdiği gibi; eklentide taş varsa üçüncü sıra, §39 A4)
      const rows = rackRows(p.hand, racks[seat]);
      const cols = Math.max(...rows.map((r) => r.length));
      const pitch = Math.min(40, (W - 32) / cols);
      const rowH = rows.length > 2 ? 42 : 62;
      const sc = Math.min(0.4, (pitch + 2) / TILE_W, (rowH - 4) / TILE_H);
      // K11: o oyuncunun ıstakası (raflar taş sıralarının altında)
      this.body.add(rackImage(this, p.card?.rack, x + 12, y + 62, W - 24, 132, rows.length > 2 ? [41, 83, 123] : [63, 123], 12));
      const y0 = rows.length > 2 ? y + 86 : y + 98;
      rows.forEach((row, r) =>
        row.forEach((id, col) => {
          const t = id === null ? undefined : p.hand.find((h) => h.id === id);
          if (t) this.body.add(this.add.image(x + 16 + pitch / 2 + col * pitch, y0 + r * rowH, tileKey(t)).setScale(sc));
        }),
      );
      this.body.add(txt(this, x + W - 16, y + 12, `${p.hand.length} taş`, 15, UI.cream, 900).setOrigin(1, 0));
      // yere dizdikleri
      const melds = s.melds.filter((m) => m.owner === seat);
      let mx = x + 16;
      let my = y + 214;
      const ms = 0.22;
      const step = TILE_W * ms - 3;
      this.body.add(txt(this, x + 16, y + 198, melds.length ? 'Yerde:' : 'Yerde per yok', 12, UI.muted, 900));
      for (const m of melds) {
        const w = m.tiles.length * step + 8;
        if (mx + w > x + W - 90) {
          mx = x + 16;
          my += 40;
        }
        if (my > y + H - 20) break;
        m.tiles.forEach((t, k) => this.body.add(this.add.image(mx + step / 2 + k * step, my + 12, tileKey(t)).setScale(ms)));
        mx += w;
      }
      // son attığı taş
      const last = p.discards[p.discards.length - 1];
      if (last) {
        this.body.add(txt(this, x + W - 46, y + 214, 'Son attığı', 11, UI.muted, 900).setOrigin(0.5, 0));
        this.body.add(this.add.image(x + W - 46, y + 262, tileKey(last)).setScale(0.3));
      }
    });
    if (s.phase === 'roundOver' || s.phase === 'gameOver') {
      this.body.add(txt(this, GAME_W / 2, 46, s.phase === 'gameOver' ? 'OYUN BİTTİ' : 'EL BİTTİ', 18, UI.goldHex, 900).setOrigin(0.5, 0));
    }
  }

  /**
   * Bekleyen oda (§28 A3): koltuklar, kurucu, hazır olanlar, mod ve seçilen eller. Oyun başlayınca
   * sunucu masa görünümünü yollar ve ekran kendiliğinden masaya geçer.
   */
  private renderLobby(l: LobbyInfo) {
    this.status.setVisible(false);
    this.body.removeAll(true);
    this.body.add(txt(this, 24, 18, `GİZLİ İZLEME · ${this.code}`, 20, '#c9a6ff', 900));
    this.body.add(txt(this, 24, 46, 'Oda bekliyor · oyun başlayınca masa kendiliğinden açılır', 16, UI.cream, 800));
    const g = this.add.graphics();
    this.body.add(g);
    const W = 280;
    const H = 170;
    const gap = 24;
    const left = GAME_W / 2 - (4 * W + 3 * gap) / 2;
    const y = 150;
    l.seats.forEach((st, i) => {
      const x = left + i * (W + gap);
      const host = i === l.hostSeat && st.human;
      panel(g, x, y, W, H, 18, UI.panel, 0.95, st.ready ? UI.green : host ? UI.gold : UI.stroke, st.ready || host ? 1 : 0.5);
      this.body.add(txt(this, x + W / 2, y + 22, `${i + 1}. KOLTUK${host ? ' · KURUCU' : ''}`, 13, host ? UI.goldHex : UI.muted, 900).setOrigin(0.5, 0));
      this.body.add(txt(this, x + W / 2, y + 62, st.human ? st.name : 'Boş koltuk', 22, st.human ? '#fff' : UI.muted, 900).setOrigin(0.5, 0));
      const state = st.human ? [st.connected ? 'Bağlı' : 'Bağlantı yok', st.ready ? 'Hazır ✓' : 'Hazır değil'].join(' · ') : 'Oyun başlarken bot oturur';
      this.body.add(txt(this, x + W / 2, y + 104, state, 15, st.ready ? '#7fe0a4' : UI.cream, 800).setOrigin(0.5, 0));
    });
    // özet ve el listesi bekleme odasıyla aynı (Kısa, seçili, gelişmiş sıra — §28 B, E)
    this.body.add(txt(this, GAME_W / 2, 360, handsSummary(l), 19, UI.cream, 900).setOrigin(0.5, 0));
    this.body.add(txt(this, GAME_W / 2, 396, handsList(l), 15, UI.muted, 800, { align: 'center', wordWrap: { width: 1100 } }).setOrigin(0.5, 0));
    const swaps = (l.swaps ?? []).map((w) => `${l.seats[w.from]?.name ?? '?'} → ${l.seats[w.to]?.name ?? '?'} yer istedi`);
    if (swaps.length) this.body.add(txt(this, GAME_W / 2, 470, swaps.join(' · '), 15, UI.goldHex, 800).setOrigin(0.5, 0));
    if (l.startsIn !== undefined) this.body.add(txt(this, GAME_W / 2, 520, `Herkes hazır · oyun ${Math.ceil(l.startsIn / 1000)} sn sonra başlıyor`, 20, UI.goldHex, 900).setOrigin(0.5, 0));
  }
}
