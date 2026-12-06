import Phaser from 'phaser';
import { CONTRACTS, FULL_ORDER, GameState, LobbyInfo, RackLayout, ServerMsg, Tile } from '@kut/core';
import { autoRack } from './TableScene';
import { accountToken } from '../account';
import { GAME_H, GAME_W, RENDER_SCALE, UI } from '../layout';
import { applyMotion } from '../ui/tokens';
import { SERVER_URLS } from '../net/connection';
import { TILE_W, createTextures, tileKey } from '../textures';
import { Button } from '../ui/Button';
import { icon } from '../ui/icons';
import { panel, txt } from '../ui/text';
import { testerPass } from '../ui/tester';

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

  constructor() {
    super('spectate');
  }

  init(data: { code: string }) {
    this.code = data.code;
    this.closed = false;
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
      ws.send(JSON.stringify({ t: 'spectate', code: this.code, token, pass }));
      this.ping = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ t: 'ping' })), 25_000);
    };
    ws.onmessage = (e) => {
      let m: ServerMsg;
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.t === 'spectate') this.render(m.view, m.racks, m.online);
      else if (m.t === 'spectateLobby') this.renderLobby(m.lobby);
      else if (m.t === 'error') this.status.setText(m.message).setVisible(true);
    };
    ws.onclose = () => {
      if (this.closed) return;
      this.status.setText('Bağlantı kapandı — yeniden bağlanılıyor…').setVisible(true);
      this.time.delayedCall(2000, () => !this.closed && this.connect());
    };
  }

  private render(s: GameState, racks: (RackLayout | null)[], online: boolean[]) {
    this.status.setVisible(false);
    this.body.removeAll(true);
    const c = CONTRACTS[s.contractOrder[s.roundIndex]];
    const round = s.roundIndex - s.firstRound + 1;
    const total = s.lastRound - s.firstRound + 1;
    this.body.add(txt(this, 24, 18, `GİZLİ İZLEME · ${this.code}`, 20, '#c9a6ff', 900));
    this.body.add(txt(this, 24, 46, `El ${round}/${total} · ${c?.name ?? ''} · ortada ${s.deck.length} taş`, 16, UI.cream, 800));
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
      this.body.add(txt(this, x + 16, y + 10, `${p.name}${turn ? '  · SIRA' : claim ? '  · İSTEK' : ''}`, 19, turn || claim ? UI.goldHex : '#fff', 900));
      this.body.add(txt(this, x + 16, y + 36, state, 14, UI.muted, 800));
      // ıstaka (oyuncunun dizdiği gibi)
      const lay = this.layoutFor(p.hand, racks[seat]);
      const pitch = Math.min(40, (W - 32) / lay.cols);
      const sc = Math.min(0.4, (pitch + 2) / TILE_W);
      g.fillStyle(0x5a3a1c, 1);
      g.fillRoundedRect(x + 12, y + 62, W - 24, 132, 12);
      g.fillStyle(0x7a5130, 1);
      g.fillRoundedRect(x + 16, y + 66, W - 32, 124, 10);
      lay.slots.forEach((id, i) => {
        if (id === null) return;
        const t = p.hand.find((h) => h.id === id);
        if (!t) return;
        const col = i % lay.cols;
        const row = Math.floor(i / lay.cols);
        this.body.add(this.add.image(x + 16 + pitch / 2 + col * pitch, y + 98 + row * 62, tileKey(t)).setScale(sc));
      });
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
    const mode = l.mode === 'team' ? "Takım 2'ye 2 (karşılıklı oturanlar ortak)" : 'Tekli';
    const hands = l.rules ? `Seçili ${l.rules.length} el (sırayla)` : l.ruleOrder === 'random' ? 'Rastgele kurallar' : 'Sıralı · tüm eller (15)';
    this.body.add(txt(this, GAME_W / 2, 360, `${mode} · ${hands}`, 19, UI.cream, 900).setOrigin(0.5, 0));
    const names = l.rules || l.ruleOrder !== 'random' ? (l.rules ?? FULL_ORDER).map((i) => CONTRACTS[i]?.name).filter(Boolean).join(' · ') : 'Her elin kuralı oranlarla çekilir';
    this.body.add(txt(this, GAME_W / 2, 396, names, 15, UI.muted, 800, { align: 'center', wordWrap: { width: 1100 } }).setOrigin(0.5, 0));
    if (l.startsIn !== undefined) this.body.add(txt(this, GAME_W / 2, 520, `Herkes hazır · oyun ${Math.ceil(l.startsIn / 1000)} sn sonra başlıyor`, 20, UI.goldHex, 900).setOrigin(0.5, 0));
  }

  /** Oyuncunun gönderdiği dizilim; yoksa (bot / eski istemci) per gruplarına göre dizilir. */
  private layoutFor(hand: Tile[], rack: RackLayout | null): RackLayout {
    const ids = new Set(hand.map((t) => t.id));
    if (rack) {
      const slots = rack.slots.map((x) => (x !== null && ids.has(x) ? x : null));
      const placed = new Set(slots.filter((x): x is number => x !== null));
      for (const t of hand) {
        if (placed.has(t.id)) continue;
        const i = slots.findIndex((x) => x === null);
        if (i >= 0) slots[i] = t.id;
        else slots.push(t.id);
      }
      return { cols: Math.max(rack.cols, Math.ceil(slots.length / 2)), slots };
    }
    return autoRack(hand);
  }
}
