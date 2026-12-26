import Phaser from 'phaser';
import { contractOf, teamOf, type GameState, type RoundResult, type Tile } from '@kut/core';
import { GAME_H, GAME_W, UI } from '../layout';
import { TILE_H, TILE_W, tileKey } from '../textures';
import { bitirdiYazi } from '../view/bitiren';
import { discardNote, finishLine, flowGroups, hesapYazisi, seatPoints, stripFit } from '../view/finishPlan';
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

/** Pencerenin en çok yüksekliği: başlık hapı üst kenarın 24 px üstüne taşar, alttan 12 px boşluk kalır. */
const MAX_H = GAME_H - 24 - 12 - 8;

/**
 * Perlerin taş ölçeği ve dizilişi: tercih edilen ölçek tek satıra sığmazsa küçüğü; en uzun per de alanın genişliğine sığar
 * (13'lük seri tek başına satıra taşmaz).
 */
export function meldFlow<T>(groups: readonly (readonly T[])[], maxW: number, gap: number, big: number, small: number) {
  const longest = Math.max(1, ...groups.map((g) => g.length));
  const cap = ((maxW + 2) / longest - 2) / TILE_W;
  let ts = Math.min(big, cap);
  if (flowGroups(groups, maxW, TILE_W * ts, gap).lines > 1) ts = Math.min(small, cap);
  return { ts, ...flowGroups(groups, maxW, TILE_W * ts, gap) };
}

/** Öbür oyuncuların satır yüksekliği: per satırı arttıkça büyür (en az ROW_H). */
export function rowHeight(lines: number, ts: number): number {
  if (lines <= 1) return ROW_H;
  return Math.max(ROW_H, 30 + lines * (TILE_H * ts + 4) - 4 + 12);
}

/** Bitirenin şeridinin yüksekliği: per satırı arttıkça büyür (en az BAND_H). */
export function bandHeight(lines: number, ts: number): number {
  return Math.max(BAND_H, lines * (TILE_H * ts + 8) - 8 + 40);
}

/**
 * Öbür oyuncunun ıstaka şeridi: tek sıra en küçük ölçekte de sığmazsa (20+ taş) gerçek ıstaka gibi iki sıra olur;
 * bölme, ortaya en yakın grup arasından (yoksa taş sayısının yarısından). rh: ıstaka resminin yüksekliği.
 */
export function rackLines(order: readonly (number | null)[], maxW: number): { lines: (number | null)[][]; scale: number; gap: number; rh: number } {
  const ids = (l: readonly (number | null)[]) => l.filter((x) => x !== null).length;
  const one = stripFit(ids(order), order.length - ids(order), maxW, TILE_W);
  if (one.width <= maxW) return { lines: [[...order]], scale: one.scale, gap: one.gap, rh: 60 };
  const half = ids(order) / 2;
  let cut = -1;
  let best = Infinity;
  let seen = 0;
  order.forEach((x, i) => {
    if (x === null && Math.abs(seen - half) < best) {
      best = Math.abs(seen - half);
      cut = i;
    }
    if (x !== null) seen++;
  });
  if (cut < 0 || best > half / 2) {
    // grup arası yok ya da çok yamuk: taş sayısının yarısından böl
    seen = 0;
    cut = order.findIndex((x) => x !== null && ++seen > Math.ceil(half));
  }
  const trim = (l: (number | null)[]) => {
    while (l[0] === null) l.shift();
    while (l[l.length - 1] === null) l.pop();
    return l;
  };
  const lines = [trim(order.slice(0, cut)), trim(order.slice(cut))];
  const fits = lines.map((l) => stripFit(ids(l), l.length - ids(l), maxW, TILE_W, 0.28));
  const scale = Math.min(...fits.map((f) => f.scale));
  const gap = Math.min(...fits.map((f) => f.gap));
  const lineH = TILE_H * scale + 10;
  return { lines, scale, gap, rh: Math.round(2 * lineH + 8) };
}

/** Satırların kaydırılması: içerik alanı kadar, fazlası kaydırılır. Saf hesap (birim testi için). */
export function scrollPlan(rows: readonly number[], fixed: number): { H: number; viewH: number; contentH: number; scroll: boolean } {
  const contentH = rows.reduce((a, h) => a + h, 0) + Math.max(0, rows.length - 1) * ROW_GAP;
  const H = Math.min(MAX_H, fixed + contentH);
  const viewH = H - fixed;
  return { H, viewH, contentH, scroll: contentH > viewH + 0.5 };
}

export function showFinishView(scene: Phaser.Scene, d: FinishViewData): Phaser.GameObjects.Container {
  const st = d.state;
  const r = d.result;
  const team = st.mode === 'team';
  const teamIx = (i: number) => (team ? teamOf(i) : null);
  const mode = contractOf(st, st.roundIndex).mode;
  const w = r.winner;
  const ownMelds = (seat: number) => st.melds.filter((m) => m.owner === seat).map((m) => m.tiles);
  const others = [0, 1, 2, 3].filter((i) => i !== w);
  const pointsText = (seat: number) => {
    const s = seatPoints(r, seat, team);
    const p = { ...s, calc: hesapYazisi(s.calc) };
    return { p, label: `${p.own > 0 ? '+' : ''}${p.own} puan` };
  };
  const twoLine = (seat: number) => {
    const { p, label } = pointsText(seat);
    if (!p.calc) return false;
    const a = txt(scene, 0, 0, label, 15, '#fff', 900);
    const b = txt(scene, 0, 0, p.calc, 13, '#fff', 900);
    const out = a.width + 6 + b.width > NAME_W - 22;
    a.destroy();
    b.destroy();
    return out;
  };
  // önce ölç: bitiren şeridi ve her satır içeriği kadar; toplam sığmazsa satırlar kaydırılır (bitiren üstte sabit)
  const bandFlowW = W - PAD * 2 - NAME_W - 6 - GAP - 96 - GAP - BOX_W - 12;
  const bandFl = w !== null ? meldFlow(ownMelds(w), bandFlowW, 16, 0.4, 0.34) : null;
  const bandH = bandFl ? bandHeight(bandFl.lines, bandFl.ts) : 0;
  const rowFl = others.map((i) => meldFlow(ownMelds(i), MELD_W, 12, 0.3, 0.26));
  const racks = others.map((i) => rackLines(d.rackOrder(i), RACK_W - 24));
  const rowHs = rowFl.map((f, k) => Math.max(rowHeight(f.lines, f.ts), team && twoLine(others[k]) ? ROW_H + 18 : 0, 30 + racks[k].rh + 14));
  const fixed = TOP_GAP + (w !== null ? bandH + 10 : 0) + FOOT;
  const plan = scrollPlan(rowHs, fixed);
  const H = plan.H;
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
    w === null ? 'Ortada taş kalmadı' : `${bitirdiYazi(w, st.players[w].name)}${team ? ` (${TEAMS[teamOf(w)].name})` : ''}`;
  const sub = txt(scene, cx, 0, `${d.roundNo}. el · ${resultName(st, r, d.roundNo - 1)} · ${who} · destede ${st.deck.length} taş`, 15, UI.muted, 800).setOrigin(0.5);
  c.add(fitName(sub, sub.text, W - 60, 15, 13));
  inkCenterY(sub, top + 48);

  // çizilen her öğe `into`'ya gider: bitiren şeridi pencereye, öbür satırlar kaydırılan listeye
  let into: Phaser.GameObjects.Container = c;
  const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => (into.add(o), o);
  const tile = (x: number, y: number, t: Tile, s: number) => add(scene.add.image(x, y, tileKey(t)).setScale(s));
  /**
   * Ad sütununun alt satırı: puan + hesabı ortak taban çizgisinde. Hesap yanına sığmazsa kesilmez, puanın altına
   * kendi satırına iner (puan bir satır yukarı çıkar; satır yüksekliği bunu hesaba katar: twoLine).
   */
  const points = (x: number, y: number, seat: number, gold: boolean) => {
    const { p, label } = pointsText(seat);
    const two = twoLine(seat);
    const py = two ? y - 18 : y;
    const pt = txt(scene, x, py, label, 15, gold || p.own <= 0 ? UI.goldHex : '#ff8a7a', 900).setOrigin(0, 0.5);
    add(pt);
    if (p.calc) {
      const ct = txt(scene, two ? x : pt.x + pt.width + 6, two ? y : py, p.calc, 13, p.extra ? UI.redHex : UI.muted, 900).setOrigin(0, 0.5);
      fitName(ct, p.calc, two ? NAME_W - 22 : NAME_W - 22 - pt.width - 6, 13, 13);
      if (!two) setBaseline(ct, baselineY(pt));
      add(ct);
    }
  };
  /** ATTI: en üstteki taş, altında kaç taş daha atıldığı. */
  const discards = (x: number, y: number, seat: number) => {
    const ds = st.players[seat].discards;
    add(txt(scene, x, y + 16, 'ATTI', 13, UI.muted, 900).setOrigin(0, 0.5));
    if (!ds.length) {
      add(txt(scene, x, y + 58, '—', 18, UI.muted, 900).setOrigin(0, 0.5));
      return;
    }
    tile(x + (TILE_W * 0.3) / 2 + 2, y + 58, ds[ds.length - 1], 0.3);
    const note = discardNote(ds.length);
    if (note) add(fitName(txt(scene, x, y + 94, '', 13, UI.muted, 900).setOrigin(0, 0.5), note, DISC_W, 13, 13));
  };

  const lx = cx - W / 2 + PAD;
  const lw = W - PAD * 2;
  let y = top + TOP_GAP;

  // --- bitirenin şeridi: ad, perleri (büyük), attıkları, ORTAYA VURDU
  if (w !== null) {
    const ti = teamIx(w);
    const BAND = bandH;
    g.fillStyle(0x14402a, 1).fillRoundedRect(lx, y, lw, BAND, 16);
    g.lineStyle(3, UI.gold, 1).strokeRoundedRect(lx, y, lw, BAND, 16);
    const p = st.players[w];
    c.add(scene.add.image(lx + 30, y + 34, icon('trophy')).setDisplaySize(26, 26).setTint(UI.gold));
    c.add(fitName(txt(scene, lx + 50, y + 34, '', 18, UI.goldHex, 900).setOrigin(0, 0.5), p.name, NAME_W - 40, 18));
    c.add(txt(scene, lx + 16, y + 62, 'BİTİRDİ', 14, UI.goldHex, 900).setOrigin(0, 0.5));
    if (ti !== null) c.add(txt(scene, lx + 16, y + 86, TEAMS[ti].name, 14, TEAMS[ti].hex, 900).setOrigin(0, 0.5));
    points(lx + 16, y + BAND - 26, w, true);
    const bx = lx + lw - BOX_W - 12;
    const dx = bx - GAP - 96;
    const mx = lx + NAME_W + 6;
    const fl = bandFl!;
    const th = TILE_H * fl.ts;
    const y0 = y + BAND / 2 - ((fl.lines - 1) * (th + 8)) / 2;
    fl.pos.forEach((q) => tile(mx + q.x, y0 + q.line * (th + 8), q.t, fl.ts));
    discards(dx, y + (BAND - ROW_H) / 2, w);
    // ORTAYA VURDU: bitiren taş(lar) büyük, altında tür ve kat
    const by = y + 12;
    const bh = BAND - 24;
    g.fillStyle(0x3a2a06, 0.55).fillRoundedRect(bx, by, BOX_W, bh, 14);
    g.lineStyle(2, UI.gold, 1).strokeRoundedRect(bx, by, BOX_W, bh, 14);
    c.add(inkCenterY(txt(scene, bx + BOX_W / 2, 0, 'ORTAYA VURDU', 14, UI.goldHex, 900).setOrigin(0.5), by + 17));
    const fin = st.finishTiles;
    const fs = 0.46;
    const fw = TILE_W * fs;
    fin.forEach((t, i) => tile(bx + BOX_W / 2 + (i - (fin.length - 1) / 2) * (fw + 6), by + bh / 2 + 1, t, fs));
    const line = txt(scene, bx + BOX_W / 2, 0, '', 13, '#ffffff', 900).setOrigin(0.5);
    c.add(inkCenterY(fitName(line, finishLine(r, mode), BOX_W - 12, 13, 13), by + bh - 16));
    y += BAND + 10;
  }

  // --- öbür oyuncular (deste bittiyse dördü): ad + puan | açtığı perler | ıstakada kalan | attı
  // Kaydırılan liste: kendi kabında, pencerenin satır alanıyla maskeli
  const viewTop = y;
  const list = scene.add.container(0, 0);
  c.add(list);
  into = list;
  const lg = scene.add.graphics();
  list.add(lg);
  others.forEach((i, k) => {
    const p = st.players[i];
    const ti = teamIx(i);
    const RH = rowHs[k];
    lg.fillStyle(0x0b2f2a, 1).fillRoundedRect(lx, y, lw, RH, 14);
    lg.lineStyle(ti !== null ? 2 : 1, ti !== null ? TEAMS[ti].color : 0x2f5f58, 1).strokeRoundedRect(lx, y, lw, RH, 14);
    const nameColor = ti !== null ? TEAMS[ti].hex : '#ffffff';
    add(fitName(txt(scene, lx + 16, y + 22, '', 16, nameColor, 900).setOrigin(0, 0.5), p.name, NAME_W - 22, 16));
    const ms = ownMelds(i);
    add(txt(scene, lx + 16, y + 44, ms.length ? `${ms.length} per açtı` : 'açmadı', 14, UI.muted, 900).setOrigin(0, 0.5));
    if (ti !== null) add(txt(scene, lx + 16, y + 66, TEAMS[ti].name, 13, TEAMS[ti].hex, 800).setOrigin(0, 0.5));
    points(lx + 16, y + RH - 22, i, false);
    const mx = lx + NAME_W;
    const rx = mx + MELD_W + GAP;
    const dx = rx + RACK_W + GAP;
    const lab = (x: number, t: string) => add(txt(scene, x, y + 16, t, 13, UI.muted, 900).setOrigin(0, 0.5));
    lab(mx, 'AÇTIĞI PERLER');
    lab(rx, `ISTAKADA · ${p.hand.length} taş`);
    // perler (sahibinin satırında; başkasının işlediği taşlar da o perde görünür)
    if (!ms.length) add(txt(scene, mx, y + 60, '—', 18, UI.muted, 900).setOrigin(0, 0.5));
    else {
      const fl = rowFl[k];
      const th = TILE_H * fl.ts;
      const y0 = fl.lines > 1 ? y + 30 + th / 2 : y + 60;
      fl.pos.forEach((q) => tile(mx + q.x, y0 + q.line * (th + 4), q.t, fl.ts));
    }
    // ıstaka: o oyuncunun takılı ıstakası, kalan taşlar açık ve dizdiği sırayla
    const fit = racks[k];
    const rh = fit.rh;
    const lineH = fit.lines.length > 1 ? (rh - 8) / 2 : rh - 6;
    add(rackImage(scene, d.rackOf(i), rx, y + 30, RACK_W, rh, fit.lines.length > 1 ? [lineH, rh - 6] : [rh - 6], 10));
    const tw = TILE_W * fit.scale;
    fit.lines.forEach((line, li) => {
      let x = rx + 12 + tw / 2;
      const ty = y + 30 + li * (lineH + 2) + lineH / 2;
      line.forEach((id) => {
        if (id === null) {
          x += fit.gap;
          return;
        }
        const t = p.hand.find((h) => h.id === id);
        if (t) tile(x, ty, t, fit.scale);
        x += tw + 2;
      });
    });
    if (!p.hand.length) add(txt(scene, rx + 14, y + 30 + (rh - 6) / 2, 'boş', 14, UI.muted, 900).setOrigin(0, 0.5));
    discards(dx, y, i);
    y += RH + ROW_GAP;
  });

  // sığmayan satırlar: parmakla / tekerlekle dikey kaydırılır; sağda kaydırma çubuğu, altta "kaydır" ipucu gölgesi
  into = c;
  const viewH = plan.viewH;
  const maxScroll = Math.max(0, plan.contentH - viewH);
  let moved = false;
  list.setName('biten-liste').setData('view', { x: lx, y: viewTop, w: lw, h: plan.scroll ? viewH : plan.contentH + ROW_GAP });
  if (plan.scroll) {
    const mg = scene.make.graphics({}, false);
    mg.fillStyle(0xffffff, 1).fillRect(lx - 4, viewTop - 2, lw + 8, viewH);
    list.setMask(mg.createGeometryMask());
    list.once('destroy', () => mg.destroy());
    const barX = lx + lw + 6;
    const thumbH = Math.max(36, (viewH * viewH) / plan.contentH);
    const bar = scene.add.graphics();
    c.add(bar);
    const fade = scene.add.graphics();
    c.add(fade);
    const paint = () => {
      const k = maxScroll ? -list.y / maxScroll : 0;
      bar.clear();
      bar.fillStyle(0xffffff, 0.12).fillRoundedRect(barX, viewTop, 5, viewH - ROW_GAP, 2.5);
      bar.fillStyle(UI.gold, 0.85).fillRoundedRect(barX, viewTop + k * (viewH - ROW_GAP - thumbH), 5, thumbH, 2.5);
      fade.clear();
      // altta daha satır var: pencere zemininden saydama gölge (son satıra gelince kalkar)
      if (-list.y < maxScroll - 1) for (let j = 0; j < 8; j++) fade.fillStyle(0x0c2c21, 0.11 * (j + 1)).fillRect(lx, viewTop + viewH - ROW_GAP - 24 + j * 3, lw, 3);
    };
    const to = (v: number) => {
      list.y = Phaser.Math.Clamp(v, -maxScroll, 0);
      paint();
    };
    paint();
    let drag: { y0: number; s0: number } | null = null;
    const inView = (p: Phaser.Input.Pointer) => p.worldY >= viewTop && p.worldY <= viewTop + viewH && Math.abs(p.worldX - cx) <= W / 2;
    const down = (p: Phaser.Input.Pointer) => {
      moved = false;
      drag = inView(p) ? { y0: p.worldY, s0: list.y } : null;
    };
    const move = (p: Phaser.Input.Pointer) => {
      if (!drag || !p.isDown) return;
      const dy = p.worldY - drag.y0;
      if (!moved && Math.abs(dy) < 8) return;
      moved = true;
      to(drag.s0 + dy);
    };
    const up = () => (drag = null);
    const wheel = (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => inView(p) && to(list.y - dy * 0.6);
    scene.input.on('pointerdown', down);
    scene.input.on('pointermove', move);
    scene.input.on('pointerup', up);
    scene.input.on('wheel', wheel);
    c.once('destroy', () => {
      scene.input.off('pointerdown', down);
      scene.input.off('pointermove', move);
      scene.input.off('pointerup', up);
      scene.input.off('wheel', wheel);
    });
  }

  let closed = false;
  const close = () => {
    if (closed || moved) return; // kaydırırken parmak kalkınca kapanmaz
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
