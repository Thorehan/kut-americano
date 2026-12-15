import Phaser from 'phaser';
import { contractOf, teamOf, type GameState, type RoundResult, type Tile } from '@kut/core';
import { GAME_H, GAME_W, UI } from '../layout';
import { TILE_H, TILE_W, tileKey } from '../textures';
import { discardNote, finishLine, flowGroups, seatPoints, stripFit } from '../view/finishPlan';
import { Button } from './Button';
import { icon } from './icons';
import { rackImage } from './rackArt';
import { resultName } from './roomRules';
import { TEAMS } from './team';
import { baselineY, fitName, header, inkCenterY, onTap, panel, setBaseline, txt } from './text';

/**
 * §74 "Biten el" tek pencere (tasarım: docs/ui-cila/biten-el-tek-74). El sonu tablosunun üstünde açılır:
 * bitirenin satırındaki "Biten el · gör ›" hücresinden ya da (kimse bitiremediyse) "Masayı gör" düğmesinden.
 *
 * "Ortada neler vardı" ayrı bir bölüm değil, yerinde gösterilir: ortaya vurulan taş(lar) bitirenin
 * ORTAYA VURDU kutusunda, her oyuncunun atma yığını kendi ATTI sütununda (en üstteki taş + "ve N taş daha"),
 * destede kalan taş sayısı alt başlıkta, perler sahibinin satırında.
 */
export interface FinishViewData {
  state: GameState;
  result: RoundResult;
  /** Ekranda gösterilen el numarası (kısa oyunda roundIndex + 1 değil). */
  roundNo: number;
  /** Koltuğun takılı ıstakası (K11). */
  rackOf(seat: number): string | undefined;
  /** Koltuğun ıstakası tek şeritte, oyuncunun dizdiği sırayla (null = grup arası boşluk). */
  rackOrder(seat: number): (number | null)[];
  onClose?(): void;
}

const W = 1200;
const PAD = 24;
const TOP_GAP = 68;
const BAND_H = 158;
const ROW_H = 112;
const ROW_GAP = 8;
const FOOT = 66;
const NAME_W = 150;
const MELD_W = 358;
const RACK_W = 482;
const DISC_W = 110;
const GAP = 14;
const BOX_W = 176;

/** Pencere yüksekliği: bitiren şeridi + üç satır ya da (deste bitti) dört satır. */
export function finishViewHeight(hasWinner: boolean): number {
  const rows = hasWinner ? 3 : 4;
  return TOP_GAP + (hasWinner ? BAND_H + 10 : 0) + rows * ROW_H + (rows - 1) * ROW_GAP + FOOT;
}

export function showFinishView(scene: Phaser.Scene, d: FinishViewData): Phaser.GameObjects.Container {
  const st = d.state;
  const r = d.result;
  const team = st.mode === 'team';
  const teamIx = (i: number) => (team ? teamOf(i) : null);
  const mode = contractOf(st, st.roundIndex).mode;
  const w = r.winner;
  const H = finishViewHeight(w !== null);
  const cx = GAME_W / 2;
  const top = GAME_H / 2 - H / 2;

  const c = scene.add.container(0, 0).setDepth(4600);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive();
  c.add(dim);
  const g = scene.add.graphics();
  panel(g, cx - W / 2, top, W, H, 22, 0x0c2c21, 0.98, UI.gold, 0.9);
  c.add(g);
  c.add(header(scene, cx, top, 'BİTEN EL'));
  const who =
    w === null ? 'Ortada taş kalmadı' : team ? `${st.players[w].name} bitirdi (${TEAMS[teamOf(w)].name})` : `${st.players[w].name} bitirdi`;
  const sub = txt(scene, cx, 0, `${d.roundNo}. el · ${resultName(st, r, d.roundNo - 1)} · ${who} · destede ${st.deck.length} taş`, 15, UI.muted, 800).setOrigin(0.5);
  c.add(fitName(sub, sub.text, W - 60, 15, 13));
  inkCenterY(sub, top + 48);

  const tile = (x: number, y: number, t: Tile, s: number) => c.add(scene.add.image(x, y, tileKey(t)).setScale(s));
  const ownMelds = (seat: number) => st.melds.filter((m) => m.owner === seat).map((m) => m.tiles);
  /** Ad sütununun alt satırı: puan + hesabı ortak taban çizgisinde. */
  const points = (x: number, y: number, seat: number, gold: boolean) => {
    const p = seatPoints(r, seat, team);
    const pt = txt(scene, x, y, `${p.own > 0 ? '+' : ''}${p.own} puan`, 15, gold || p.own <= 0 ? UI.goldHex : '#ff8a7a', 900).setOrigin(0, 0.5);
    c.add(pt);
    if (p.calc) {
      const ct = txt(scene, pt.x + pt.width + 6, y, p.calc, 13, p.extra ? UI.redHex : UI.muted, 900).setOrigin(0, 0.5);
      fitName(ct, p.calc, Math.max(24, NAME_W - 22 - pt.width - 6), 13, 13);
      setBaseline(ct, baselineY(pt));
      c.add(ct);
    }
  };
  /** ATTI: en üstteki taş, altında kaç taş daha atıldığı. */
  const discards = (x: number, y: number, seat: number) => {
    const ds = st.players[seat].discards;
    c.add(txt(scene, x, y + 16, 'ATTI', 13, UI.muted, 900).setOrigin(0, 0.5));
    if (!ds.length) {
      c.add(txt(scene, x, y + 58, '—', 18, UI.muted, 900).setOrigin(0, 0.5));
      return;
    }
    tile(x + (TILE_W * 0.3) / 2 + 2, y + 58, ds[ds.length - 1], 0.3);
    const note = discardNote(ds.length);
    if (note) c.add(fitName(txt(scene, x, y + 94, '', 13, UI.muted, 900).setOrigin(0, 0.5), note, DISC_W, 13, 13));
  };

  const lx = cx - W / 2 + PAD;
  const lw = W - PAD * 2;
  let y = top + TOP_GAP;

  // --- bitirenin şeridi: ad, perleri (büyük), attıkları, ORTAYA VURDU
  if (w !== null) {
    const ti = teamIx(w);
    g.fillStyle(0x14402a, 1).fillRoundedRect(lx, y, lw, BAND_H, 16);
    g.lineStyle(3, UI.gold, 1).strokeRoundedRect(lx, y, lw, BAND_H, 16);
    const p = st.players[w];
    c.add(scene.add.image(lx + 30, y + 34, icon('trophy')).setDisplaySize(26, 26).setTint(UI.gold));
    c.add(fitName(txt(scene, lx + 50, y + 34, '', 18, UI.goldHex, 900).setOrigin(0, 0.5), p.name, NAME_W - 40, 18));
    c.add(txt(scene, lx + 16, y + 62, 'BİTİRDİ', 14, UI.goldHex, 900).setOrigin(0, 0.5));
    if (ti !== null) c.add(txt(scene, lx + 16, y + 86, TEAMS[ti].name, 14, TEAMS[ti].hex, 900).setOrigin(0, 0.5));
    points(lx + 16, y + BAND_H - 26, w, true);
    const bx = lx + lw - BOX_W - 12;
    const dx = bx - GAP - 96;
    const mx = lx + NAME_W + 6;
    const mw = dx - GAP - mx;
    const groups = ownMelds(w);
    let ts = 0.4;
    if (flowGroups(groups, mw, TILE_W * ts, 16).lines > 1) ts = 0.34;
    const fl = flowGroups(groups, mw, TILE_W * ts, 16);
    const th = TILE_H * ts;
    const y0 = y + BAND_H / 2 - ((fl.lines - 1) * (th + 8)) / 2;
    fl.pos.forEach((q) => tile(mx + q.x, y0 + q.line * (th + 8), q.t, ts));
    discards(dx, y + (BAND_H - ROW_H) / 2, w);
    // ORTAYA VURDU: bitiren taş(lar) büyük, altında tür ve kat
    const by = y + 12;
    const bh = BAND_H - 24;
    g.fillStyle(0x3a2a06, 0.55).fillRoundedRect(bx, by, BOX_W, bh, 14);
    g.lineStyle(2, UI.gold, 1).strokeRoundedRect(bx, by, BOX_W, bh, 14);
    c.add(inkCenterY(txt(scene, bx + BOX_W / 2, 0, 'ORTAYA VURDU', 14, UI.goldHex, 900).setOrigin(0.5), by + 17));
    const fin = st.finishTiles;
    const fs = 0.46;
    const fw = TILE_W * fs;
    fin.forEach((t, i) => tile(bx + BOX_W / 2 + (i - (fin.length - 1) / 2) * (fw + 6), by + bh / 2 + 1, t, fs));
    const line = txt(scene, bx + BOX_W / 2, 0, '', 13, '#ffffff', 900).setOrigin(0.5);
    c.add(inkCenterY(fitName(line, finishLine(r, mode), BOX_W - 12, 13, 13), by + bh - 16));
    y += BAND_H + 10;
  }

  // --- öbür oyuncular (deste bittiyse dördü): ad + puan | açtığı perler | ıstakada kalan | attı
  [0, 1, 2, 3]
    .filter((i) => i !== w)
    .forEach((i) => {
      const p = st.players[i];
      const ti = teamIx(i);
      g.fillStyle(0x0b2f2a, 1).fillRoundedRect(lx, y, lw, ROW_H, 14);
      g.lineStyle(ti !== null ? 2 : 1, ti !== null ? TEAMS[ti].color : 0x2f5f58, 1).strokeRoundedRect(lx, y, lw, ROW_H, 14);
      const nameColor = ti !== null ? TEAMS[ti].hex : '#ffffff';
      c.add(fitName(txt(scene, lx + 16, y + 22, '', 16, nameColor, 900).setOrigin(0, 0.5), p.name, NAME_W - 22, 16));
      const ms = ownMelds(i);
      c.add(txt(scene, lx + 16, y + 44, ms.length ? `${ms.length} per açtı` : 'açmadı', 14, UI.muted, 900).setOrigin(0, 0.5));
      if (ti !== null) c.add(txt(scene, lx + 16, y + 66, TEAMS[ti].name, 13, TEAMS[ti].hex, 800).setOrigin(0, 0.5));
      points(lx + 16, y + ROW_H - 22, i, false);
      const mx = lx + NAME_W;
      const rx = mx + MELD_W + GAP;
      const dx = rx + RACK_W + GAP;
      const lab = (x: number, t: string) => c.add(txt(scene, x, y + 16, t, 13, UI.muted, 900).setOrigin(0, 0.5));
      lab(mx, 'AÇTIĞI PERLER');
      lab(rx, `ISTAKADA · ${p.hand.length} taş`);
      // perler (sahibinin satırında; başkasının işlediği taşlar da o perde görünür)
      if (!ms.length) c.add(txt(scene, mx, y + 60, '—', 18, UI.muted, 900).setOrigin(0, 0.5));
      else {
        let ts = 0.3;
        if (flowGroups(ms, MELD_W, TILE_W * ts, 12).lines > 1) ts = 0.26;
        const fl = flowGroups(ms, MELD_W, TILE_W * ts, 12);
        const th = TILE_H * ts;
        const y0 = fl.lines > 1 ? y + 30 + th / 2 : y + 60;
        fl.pos.forEach((q) => tile(mx + q.x, y0 + q.line * (th + 4), q.t, ts));
      }
      // ıstaka: o oyuncunun takılı ıstakası, kalan taşlar açık ve dizdiği sırayla
      const rh = 60;
      c.add(rackImage(scene, d.rackOf(i), rx, y + 30, RACK_W, rh, [rh - 6], 10));
      const order = d.rackOrder(i);
      const ids = order.filter((x): x is number => x !== null);
      const fit = stripFit(ids.length, order.length - ids.length, RACK_W - 24, TILE_W);
      const tw = TILE_W * fit.scale;
      let x = rx + 12 + tw / 2;
      order.forEach((id) => {
        if (id === null) {
          x += fit.gap;
          return;
        }
        const t = p.hand.find((h) => h.id === id);
        if (t) tile(x, y + 30 + (rh - 6) / 2, t, fit.scale);
        x += tw + 2;
      });
      if (!ids.length) c.add(txt(scene, rx + 14, y + 30 + (rh - 6) / 2, 'boş', 14, UI.muted, 900).setOrigin(0, 0.5));
      discards(dx, y, i);
      y += ROW_H + ROW_GAP;
    });

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    d.onClose?.();
    scene.tweens.add({ targets: c, alpha: 0, duration: 120, onComplete: () => c.destroy() });
  };
  // dokununca kapanır ("Istakayı gör" gibi); ayrıca görünür Kapat düğmesi
  onTap(dim, close);
  const z = scene.add.zone(cx, top + H / 2, W, H).setInteractive();
  c.add(z);
  onTap(z, close);
  c.add(new Button(scene, cx, top + H - 36, 180, 48, 'Kapat', close, UI.slate, 18));
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: 150 });
  return c;
}
