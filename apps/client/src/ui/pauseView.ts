import Phaser from 'phaser';
import { PAUSE_VOTE_MS, type PauseCan, type PauseOp } from '@kut/core';
import type { PauseNow, VoteNow } from '../controller';
import { GAME_H, GAME_W, RACK, RAIL, RULE_CARD, RULE_OPEN, UI } from '../layout';
import { haptic, sfx } from '../sfx';
import { PauseWindow, pauseWindow, voteLine } from '../view/pauseText';
import { Button } from './Button';
import { avatar } from './hud';
import { icon } from './icons';
import { fitName, header, onTap, panel, txt } from './text';
import { HAPTIC } from './tokens';

/** Masanın verdiği bilgiler (her çizimde yeniden okunur). */
export interface PauseHost {
  pause: PauseNow | null;
  vote: VoteNow | null;
  can: PauseCan | null;
  names: string[];
  /** Bağlı insanlar (görünüm sırasıyla). */
  humans: number[];
  look: (seat: number) => { color: number; avatar: string; frame: string };
  /** Arka ray açık mı (aydınlık ıstaka alanı büyür). */
  rail: boolean;
  /** Kural kartı açık ve yerinde: oy kutusu altına iner. */
  ruleOpen: boolean;
  /** El sonu penceresi açık: durma penceresi onun üstünde, karartma tam. */
  overRound: boolean;
  send: (op: PauseOp) => void;
  menu: () => void;
}

/** Masadaki pencerelerin (4000) altında: MENÜ durmuş oyunda da açılabilsin. El sonunda üstünde. */
const DEPTH = 3900;
const DEPTH_ROUND = 4600;
const DEPTH_VOTE = 4550;
const DIM = 0.58;
const TONE = { go: UI.green, back: UI.slate, start: UI.blue, stop: UI.amber };

/**
 * Online oyunu durdurma ekranı: oylama şeridi (masayı kapatmaz) ve durmuş masa penceresi (ıstaka açık kalır).
 * Parçalar yalnız içerik değişince yeniden kurulur; süreler her vuruşta yazılır.
 */
export class PauseView {
  private win: Phaser.GameObjects.Container | null = null;
  private winKey = '';
  private big: Phaser.GameObjects.Text | null = null;
  private note: Phaser.GameObjects.Text | null = null;
  private box: Phaser.GameObjects.Container | null = null;
  private boxKey = '';
  private ring: Phaser.GameObjects.Graphics | null = null;
  private sec: Phaser.GameObjects.Text | null = null;
  /** Oyumu verdikten sonra şeride dokundum: soru ve düğmeler yine görünür. */
  private reopen = false;
  private count = '';

  constructor(
    private scene: Phaser.Scene,
    private host: () => PauseHost,
  ) {}

  update() {
    const h = this.host();
    this.drawVote(h);
    this.drawPause(h);
  }

  // ------------------------------------------------------------ oylama

  private drawVote(h: PauseHost) {
    const v = h.pause ? null : h.vote;
    if (!v) {
      this.box?.destroy();
      this.box = this.ring = this.sec = null;
      this.boxKey = '';
      this.reopen = false;
      return;
    }
    const line = this.reopen && v.by !== 0 ? null : voteLine(v);
    const yes = v.yes.filter(Boolean).length;
    const key = [line, yes, v.need, h.names[v.by], h.ruleOpen].join('|');
    if (key !== this.boxKey) {
      const fresh = !this.boxKey;
      this.boxKey = key;
      this.box?.destroy();
      this.ring = this.sec = null;
      this.buildVote(h, v, line, yes);
      if (fresh && v.by !== 0) {
        sfx.chime();
        haptic(HAPTIC.medium);
      }
    }
    const left = Math.max(0, v.endsAt - Date.now());
    const s = `${Math.ceil(left / 1000)}`;
    if (line !== null) this.sec!.setText(`${yes}/${v.need} onay · ${s} sn`);
    else {
      this.sec!.setText(s);
      const g = this.ring!;
      g.clear();
      g.lineStyle(5, 0x06191b, 1);
      g.strokeCircle(34, 23, 16);
      g.lineStyle(5, UI.gold, 1);
      g.beginPath();
      g.arc(34, 23, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left / PAUSE_VOTE_MS));
      g.strokePath();
    }
  }

  /** Soru kural hapının altında, düğmeler hapla üstteki oyuncunun arasında: hiçbir taş kapanmaz. */
  private buildVote(h: PauseHost, v: VoteNow, line: string | null, yes: number) {
    const sc = this.scene;
    const under = RULE_CARD.y + RULE_CARD.h * RULE_OPEN + 8;
    const y = h.ruleOpen ? under : 52;
    const c = (this.box = sc.add.container(10, y).setDepth(DEPTH_VOTE));
    const g = sc.add.graphics();
    panel(g, 0, 0, 330, 46, 16, 0x0c2c21, 0.98, UI.gold, 0.9);
    c.add(g);
    if (line !== null) {
      c.add(sc.add.image(26, 23, icon('pause')).setScale(22 / 96).setTint(UI.gold));
      this.sec = txt(sc, 314, 23, '', 16, UI.goldHex, 900).setOrigin(1, 0.5);
      c.add([txt(sc, 46, 23, line, 16, '#fff4dc', 900).setOrigin(0, 0.5), this.sec]);
      // dokununca soru geri gelir, oy değiştirilebilir (isteyen kendi isteğini değiştiremez)
      if (v.by !== 0) {
        const z = sc.add.zone(165, 23, 330, 60).setInteractive({ useHandCursor: true });
        onTap(z, () => {
          this.reopen = true;
          sfx.select();
          this.update();
        });
        c.add(z);
      }
      return;
    }
    this.ring = sc.add.graphics();
    this.sec = txt(sc, 34, 23, '', 16, '#fff4dc', 900).setOrigin(0.5);
    const n = txt(sc, 318, 23, `${yes}/${v.need}`, 17, '#fff4dc', 900).setOrigin(1, 0.5);
    c.add([this.ring, this.sec, n]);
    const max = 318 - n.width - 10 - 58;
    const q = txt(sc, 58, 23, `${h.names[v.by]}: oyun dursun mu?`, 17, UI.goldHex, 900).setOrigin(0, 0.5);
    if (q.width > max) {
      // uzun ad: iki satır, ad kendi satırında
      q.setText('oyun dursun mu?').setFontSize(15).setY(33);
      c.add(fitName(txt(sc, 58, 14, '', 15, '#fff4dc', 900).setOrigin(0, 0.5), h.names[v.by], max, 15));
    }
    c.add(q);
    const top = (h.ruleOpen ? under : 4) - y;
    const bg = sc.add.graphics();
    panel(bg, 334, top, 146, 94, 16, 0x0c2c21, 0.98, UI.gold, 0.9);
    c.add(bg);
    const add = (x: number, label: string, op: PauseOp, color: number, ic: 'check' | 'close', dx: number) => {
      const btn = new Button(sc, x, top + 46, 64, 78, '', () => {
        this.reopen = false;
        h.send(op);
        this.update();
      }, color, 15);
      // dokunma alanı görünenden geniş: 844 genişlikte ≈41 × 55 CSS px
      btn.setHitSize(76, 102);
      (btn.input!.hitArea as Phaser.Geom.Rectangle).x += dx;
      const t = txt(sc, 0, 14, label, 15, '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', 3);
      btn.add([sc.add.image(0, -14, icon(ic)).setScale(26 / 96), t]);
      c.add(btn);
    };
    add(373, 'Kabul', 'yes', UI.green, 'check', -4);
    add(441, 'Reddet', 'no', UI.red, 'close', 4);
  }

  // ------------------------------------------------------------ durmuş masa

  private drawPause(h: PauseHost) {
    const p = h.pause;
    if (!p) {
      this.win?.destroy();
      this.win = this.big = this.note = null;
      this.winKey = this.count = '';
      return;
    }
    const left = p.endsAt !== null ? Math.max(0, p.endsAt - Date.now()) : null;
    const go = p.goAt !== null ? Math.max(0, p.goAt - Date.now()) : null;
    const w = pauseWindow({ by: p.by, staff: p.staff, left, go, ready: p.ready }, { names: h.names, humans: h.humans, stop: !!h.can?.stop });
    const key = JSON.stringify([w.title, w.who, !!w.big, w.faces && [h.humans, p.ready], w.buttons, h.rail, h.overRound, h.names]);
    if (key !== this.winKey) {
      if (!this.winKey) {
        sfx.chime();
        haptic(HAPTIC.medium);
      }
      this.winKey = key;
      this.win?.destroy();
      this.big = this.note = null;
      this.buildPause(h, w, p.ready);
    }
    this.big?.setText(w.big);
    this.note?.setText(w.note);
    const count = go !== null ? w.big : '';
    if (count && count !== this.count) sfx.tok();
    this.count = count;
  }

  private buildPause(h: PauseHost, w: PauseWindow, ready: boolean[]) {
    const sc = this.scene;
    const c = (this.win = sc.add.container(0, 0).setDepth(h.overRound ? DEPTH_ROUND : DEPTH));
    // tuvalin dışındaki zemin de aynı oranda kararsın (pageBackdrop); karartma burada ıstaka kadar delikli
    c.setData('pageDim', DIM);
    const b = RACK.board;
    const top = h.rail ? RAIL.y - 4 : b.y - 2;
    const dims: [number, number, number, number][] = h.overRound
      ? [[0, 0, GAME_W, GAME_H]]
      : [
          [0, 0, GAME_W, top],
          [0, top, b.x - 2, GAME_H - top],
          [b.x + b.w + 2, top, GAME_W - b.x - b.w - 2, GAME_H - top],
          [b.x - 2, b.y + b.h + 2, b.w + 4, GAME_H - b.y - b.h - 2],
        ];
    for (const [x, y, dw, dh] of dims) c.add(sc.add.rectangle(x, y, dw, dh, 0x000000, DIM).setOrigin(0).setInteractive());
    const cx = GAME_W / 2;
    const W = 560;
    const faces = w.faces ? h.humans.map((s) => ({ s, name: this.faceName(h.names[s]) })) : [];
    const tall = faces.some((f) => f.name.height > 24) ? 16 : 0;
    const body = w.faces ? 238 + tall : 152;
    const H = w.buttons.length ? body + 80 : body + 14;
    const y = h.overRound ? GAME_H / 2 - H / 2 : w.faces ? 438 - H : 270 - H / 2;
    const g = sc.add.graphics();
    panel(g, cx - W / 2, y, W, H, 22, 0x0c2c21, 0.98, UI.gold, 0.9);
    c.add(g);
    c.add(header(sc, cx, y, w.title));
    c.add(fitName(txt(sc, cx, y + 46, '', 17, '#cfe3df', 800).setOrigin(0.5), w.who, W - 48, 17));
    if (w.big) {
      this.big = txt(sc, cx, y + (w.note ? 92 : 104), w.big, w.note ? 54 : 72, UI.goldHex, 900).setOrigin(0.5);
      this.note = txt(sc, cx, y + 134, w.note, 16, '#fff4dc', 800).setOrigin(0.5);
      c.add([this.big, this.note]);
    } else {
      this.note = txt(sc, cx, y + 102, w.note, 20, '#fff4dc', 900, { align: 'center', lineSpacing: 4 }).setOrigin(0.5);
      for (let fs = 19; this.note.width > W - 48 && fs >= 14; fs--) this.note.setFontSize(fs);
      c.add(this.note);
    }
    faces.forEach(({ s, name }, i) => {
      const fx = cx + (i - (faces.length - 1) / 2) * 130;
      const fy = y + 182;
      const l = h.look(s);
      const fg = sc.add.graphics();
      c.add(fg);
      c.add(avatar(sc, fg, fx, fy, 20, l.color, l.avatar, l.frame));
      const m = sc.add.graphics();
      m.fillStyle(0x06191b, 1);
      m.fillCircle(fx + 17, fy + 14, 11);
      m.fillStyle(ready[s] ? 0x21a957 : 0x52666a, 1);
      m.fillCircle(fx + 17, fy + 14, 9);
      const mark = ready[s] ? sc.add.image(fx + 17, fy + 14, icon('check')).setScale(12 / 96) : txt(sc, fx + 17, fy + 10, '…', 14, '#ffffff', 900).setOrigin(0.5);
      c.add([m, mark, name.setPosition(fx, fy + 28)]);
    });
    const n = w.buttons.length;
    const bw = n > 1 ? 158 : 220;
    w.buttons.forEach((b2, i) => {
      const btn = new Button(sc, cx + (i - (n - 1) / 2) * (bw + 14), y + H - 48, bw, 58, b2.label, () => {
        h.send(b2.op);
        this.update();
      }, TONE[b2.tone], 20);
      btn.setHitSize(bw + 12, 84);
      c.add(btn);
    });
    // MENÜ durmuş oyunda da açık (ses, maçtan çık); el sonu penceresinde bugünkü gibi yok
    if (!h.overRound) c.add(new Button(sc, 1220, 40, 54, 54, '', () => h.menu(), UI.slate).setIcon(icon('menu'), 28));
  }

  /** Uzun ad küçülür, yine sığmazsa iki satıra iner. */
  private faceName(name: string): Phaser.GameObjects.Text {
    const t = txt(this.scene, 0, 0, name, 14, '#cfe3df', 800, { align: 'center' }).setOrigin(0.5, 0);
    if (t.width > 122) t.setFontSize(13);
    if (t.width > 122) t.setWordWrapWidth(122, true);
    return t;
  }
}
