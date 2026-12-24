import Phaser from 'phaser';
import { HAPTIC } from './ui/tokens';
import { Action, Color, Game, GameState, Tile, addPosition, asKut, asSeri } from '@kut/core';
import { GAME_H, GAME_W, UI } from './layout';
import { haptic, sfx } from './sfx';
import { award, profile, saveProfile } from './profile';
import { showBadge } from './ui/rewards';
import { Button } from './ui/Button';
import { ustaBust } from './ui/ustaCiz';
import { panel, txt } from './ui/text';
import { icon } from './ui/icons';
import { TasliYazi } from './ui/tasliYazi';
import { tasIsareti } from './view/tasliYazi';

/**
 * Öğreticiler (İstişare §26 A):
 * - **Kısa** ('basic', ~3 dk): hazır bir 3'lü Küt eli. Yan çevirme, kuralı açma, taş atma, yan taş
 *   isteme, ortadan çekme, Istaka menüsü, basılı tutup per taşıma / Öner, işleme, okeyi alma, okeyle
 *   per ve son taşla bitiş. Sonda isteğe bağlı "okeyle bitiş" örneği ('okey').
 * - **Uzun** ('long', hiç okey oynamamış biri için, 12 bölüm): her bölüm kendi hazır masasıyla
 *   başlar ve bitince kaydedilir; yarıda bırakan kaldığı bölümden sürer.
 * Her adımda ekran kararır; seçilecek taş ve gidilecek yer yuvarlak ışıkla gösterilir. Oyuncu
 * yanlış bir şey yaparsa (eksik/fazla/yanlış taş, yanlış yere bırakma, uzun süre hareketsizlik)
 * kutunun altında kısa bir yönlendirme çıkar; senaryo hiçbir durumda kilitlenmez.
 */

export type TutorialStage = 'basic' | 'okey' | 'long';

const C: Record<string, Color> = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
/** Öğretici kutusunun üst kenarı ve genişliği (kural panelinin altında, destenin üstünde). */
const BOX_TOP = 84;
/** Üst köşelerdeki atılan taş yığınları (x≈206 ve x≈1074) açıkta kalsın diye dar. */
const BOX_W = 760;
/** Usta'nın büstü (daire ortası, çap): üstteki rakibin attığı taşla (y 146'ya iner) soldakinin perleri (y 245) arasında. */
export const TUT_USTA = { x: 206, y: 196, boy: 94 };
/** Bu kadar süre hareketsiz kalınca parmak ipucu yeniden oynar (§26 A5). */
const IDLE_HINT_MS = 20_000;

// ------------------------------------------------------------------ hazır masalar

/** Taş havuzu: hazır elleri gerçek taş setinden kurar (id'ler benzersiz kalır). */
class Pool {
  tiles: Tile[];
  constructor(s: GameState) {
    this.tiles = [...s.deck, ...s.players.flatMap((p) => [...p.hand, ...p.discards]), ...s.melds.flatMap((m) => m.tiles)];
  }
  take(spec: string): Tile {
    const i = this.tiles.findIndex((t) => (spec === 'J' ? t.joker : !t.joker && t.color === C[spec[0]] && t.value === Number(spec.slice(1))));
    if (i < 0) throw new Error('öğretici taşı yok: ' + spec);
    return this.tiles.splice(i, 1)[0];
  }
  many(spec: string): Tile[] {
    return spec.split(' ').map((x) => this.take(x));
  }
}

interface DealSpec {
  /** Senin elin. */
  me: string;
  opened?: boolean;
  melds?: { owner: number; kind: 'kut' | 'seri'; spec: string; id: number }[];
  /** Botların elinde olması gereken taşlar (geri kalanı işe yaramaz taşla dolar). */
  bots?: Partial<Record<number, string>>;
  /** Ortadan sırayla çekilecek taşlar (ilk eleman ilk çekilir). */
  draws?: string[];
  /** Sana atılmış yan taş. */
  pending?: { from: number; spec: string };
  current?: number;
  phase?: 'action' | 'draw';
}

/** Hazır masa kurar: senin elin, yerdeki perler, botlar (sana işe yaramaz taşlarla), deste sırası. */
function deal(game: Game, d: DealSpec) {
  const s = game.state;
  const pool = new Pool(s);
  const me = s.players[0];
  me.hand = pool.many(d.me);
  me.opened = !!d.opened;
  me.openedThisTurn = false;
  s.melds = (d.melds ?? []).map((m) => ({ ...(m.kind === 'kut' ? asKut(pool.many(m.spec)) : asSeri(pool.many(m.spec)))!, id: m.id, owner: m.owner }));
  const draws = (d.draws ?? []).map((x) => pool.take(x));
  const pend = d.pending ? pool.take(d.pending.spec) : null;
  const fixed: Record<number, Tile[]> = { 1: [], 2: [], 3: [] };
  for (const q of [1, 2, 3]) if (d.bots?.[q]) fixed[q] = pool.many(d.bots[q]!);
  // botlara verilen (ve sana yan taş olarak gelecek) taşlar: yerdeki perlere uymaz, senin elinle per kurmaz
  const mine = [...me.hand, ...draws, ...(pend ? [pend] : [])];
  const useful = (t: Tile) =>
    t.joker || s.melds.some((m) => addPosition(m, t)) || mine.some((o) => !o.joker && (o.value === t.value || (o.color === t.color && Math.abs(o.value - t.value) <= 2)));
  // önce sana tamamen işe yaramazlar; yetmezse okey ve yerdeki pere uyanlar dışındakiler
  const risky = (t: Tile) => t.joker || s.melds.some((m) => addPosition(m, t));
  const safe = [...pool.tiles.filter((t) => !useful(t)), ...pool.tiles.filter((t) => useful(t) && !risky(t))];
  const rest = pool.tiles.filter(risky);
  for (const q of [1, 2, 3]) {
    const p = s.players[q];
    p.opened = s.melds.some((m) => m.owner === q);
    p.openedThisTurn = false;
    const size = p.opened ? 8 : 14;
    p.hand = [...fixed[q], ...safe.splice(0, Math.max(0, size - fixed[q].length))];
  }
  s.players.forEach((p) => (p.discards = []));
  if (pend && d.pending) {
    s.players[d.pending.from].discards.push(pend);
    s.pendingDiscard = { tile: pend, from: d.pending.from };
  } else s.pendingDiscard = null;
  s.deck = [...rest, ...safe, ...draws.reverse()]; // pop() → en sondaki çekilir
  s.extraTile = me.hand[me.hand.length - 1];
  s.turnJokers = me.hand.filter((t) => t.joker).length;
  s.starter = 0;
  s.current = d.current ?? 0;
  s.phase = d.phase ?? 'action';
  s.claim = null;
  s.sideTaken = null;
  s.laidThisTurn = [];
  s.addsThisTurn = {};
}

/** Botların senaryoya özel hamlesi (null: sade davranış). */
type BotScript = (game: Game, seat: number) => Action | null;
let script: BotScript | null = null;

const holds = (game: Game, seat: number, spec: string) =>
  game.state.players[seat].hand.find((t) => !t.joker && t.color === C[spec[0]] && t.value === Number(spec.slice(1)));
const pendingIs = (game: Game, spec: string) => {
  const pd = game.state.pendingDiscard;
  return !!pd && !pd.tile.joker && pd.tile.color === C[spec[0]] && pd.tile.value === Number(spec.slice(1));
};

/** Kısa öğretici: Bot 1 sarı 3 atar, Bot 2 almaz (sen istersin), Bot 3 sana işe yaramaz siyah 11'i atar. */
const BASIC_SCRIPT: BotScript = (game, seat) => {
  const s = game.state;
  if (s.phase === 'action' && seat === 1) {
    const y3 = holds(game, 1, 'y3');
    if (y3) return { type: 'discard', tileId: y3.id };
  }
  if (s.phase === 'draw' && seat === 2 && pendingIs(game, 'y3')) return { type: 'drawDeck' };
  if (s.phase === 'action' && seat === 3) {
    const k11 = holds(game, 3, 'k11');
    if (k11 && s.sideTaken?.tileId !== k11.id) return { type: 'discard', tileId: k11.id };
  }
  return null;
};

function setupBasic(game: Game) {
  deal(game, {
    me: 'r7 b7 k7 y4 y5 y6 r4 b9 y12 y13 k1',
    // Bot 1 kuralını açmış: kırmızı 1-2-3 serisi ve okeyli 9 kütü yerde.
    melds: [
      { owner: 1, kind: 'seri', spec: 'r1 r2 r3', id: 901 },
      { owner: 1, kind: 'kut', spec: 'y9 k9 r9 J', id: 902 },
    ],
    bots: { 1: 'y3', 3: 'k11' },
    // sırayla: isteyince gelen ek taş (kırmızı 5), Bot 2'nin çektiği, senin çektiğin (siyah 2)
    draws: ['r5', 'b13', 'k2'],
  });
  script = BASIC_SCRIPT;
}

function setupOkey(game: Game) {
  // Okeyle bitiş örneği (bir tur oynanır): elde okey + mavi 6 + işe yaramayan siyah 12.
  // Siyah 12 atılır → rakipler oynar → ortadan işlek sarı 11 gelir → sarı 11 ve mavi 6 işlenir
  // → elde tek okey kalır → ortaya vurulur: okeyle bitiş.
  deal(game, {
    me: 'J b6 k12',
    opened: true,
    melds: [
      { owner: 0, kind: 'kut', spec: 'r7 b7 k7', id: 921 },
      { owner: 0, kind: 'seri', spec: 'y4 y5 y6', id: 922 },
      { owner: 1, kind: 'kut', spec: 'r10 y10 k10', id: 931 },
      { owner: 1, kind: 'seri', spec: 'b3 b4 b5', id: 911 },
      { owner: 3, kind: 'kut', spec: 'r8 b8 k8', id: 932 },
      { owner: 3, kind: 'seri', spec: 'y8 y9 y10', id: 912 },
    ],
    draws: ['y11'],
  });
  game.state.extraTile = game.state.players[0].hand[2];
  script = null;
}

/** Öğretici eli kurar. Uzun öğreticide `section` bölümün hazır masasıdır. */
export function setupTutorialGame(game: Game, stage: TutorialStage = 'basic', section = 0) {
  script = null;
  if (stage === 'long') {
    const sec = LONG[Math.max(0, Math.min(LONG.length - 1, section))];
    if (sec.setup === 'okey') setupOkey(game);
    else {
      deal(game, sec.setup);
      script = sec.bot ?? null;
    }
    return;
  }
  if (stage === 'okey') setupOkey(game);
  else setupBasic(game);
}

/**
 * Öğreticide botlar sade oynar: yan taşı alır, istemez, açmaz; elindeki işe yaramaz bir taşı atar
 * (yandan aldığı taşı aynı tur geri atamaz — kural). Senaryoya özel hamleler önce gelir.
 */
export function tutorialBotAction(game: Game, seat: number, _lastGot: Map<number, number>): Action {
  const scripted = script?.(game, seat);
  if (scripted) return scripted;
  const s = game.state;
  if (s.phase === 'claim') return { type: 'claim', want: false };
  if (s.phase === 'draw') return s.pendingDiscard ? { type: 'takeDiscard' } : { type: 'drawDeck' };
  const hand = s.players[seat].hand;
  const legal = new Set(game.legalDiscards(seat).map((t) => t.id));
  const tile = hand.find((t) => legal.has(t.id)) ?? hand[0];
  return { type: 'discard', tileId: tile.id };
}

// ------------------------------------------------------------------ ışık (spot)

export interface SpotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Masa sahnesinin öğreticiye verdiği konumlar ve durumlar (dünya koordinatı). */
export interface SpotCtx {
  tilePos(id: number): { x: number; y: number } | null;
  button(name: 'group' | 'lay' | 'discard' | 'cancel' | 'sort' | 'hint'): SpotRect;
  meld(id: number): SpotRect | null;
  myZone(): SpotRect;
  deck(): { x: number; y: number };
  discardSpot(): { x: number; y: number };
  /** Sana atılan yan taşın yeri (sol alt). */
  sideSpot(): { x: number; y: number };
  rulePanel(): SpotRect;
  rack(): SpotRect;
  selected(): Set<number>;
  stagedCount(): number;
  stagedIds(): number[];
  /** Kendi alanında hazırlanan perler (grup grup). */
  stagedGroups(): number[][];
  /** Yan çevrilmiş taşlar. */
  rotated(): Set<number>;
  /** Oyuncunun ıstakada tek bir taşı başka bir yuvaya taşıma sayısı (toplu taşıma sayılmaz). */
  rackMoves(): number;
  /** Istaka menüsündeki "Seri diz" ve "Küt diz" sayıları. */
  sorts(): { seri: number; kut: number };
  /** Istaka menüsü açıksa istenen satırın yeri (kapalıysa null). */
  istakaRow(name: 'own' | 'seri' | 'kut'): SpotRect | null;
  /** Yan taş isteği penceresindeki İSTE butonu (pencere açıksa). */
  claimButton(): SpotRect | null;
  /** Son dokunuştan bu yana geçen süre (ms). */
  idleMs(): number;
}

interface Ellipse {
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Işığın üstündeki kısa etiket ("Seç", "Buraya sürükle"…). */
  label?: string;
  /** 'no': yapılmayacak olanı gösterir (kırmızı halka). */
  tone?: 'no';
  /** Etiketin yeri (varsayılan: üstte, yer yoksa altta). */
  labelPos?: 'right' | 'below' | 'left';
  /** Etiketin sol üst köşesi (verilirse labelPos'a bakılmaz). */
  labelAt?: { x: number; y: number };
  /** Halka ve etiket açık menünün (Istaka, 3300) üstünde çizilsin. */
  above?: boolean;
}

/** Ekranı karartır, verilen alanları yumuşak kenarlı yuvarlak ışıkla açar. Dokunmayı engellemez. */
class Spotlight {
  /** Karartma yarım çözünürlüklü bir canvas'ta çizilir (yumuşak kenarlı delikler için). */
  private static readonly RES = 0.5;
  private tex: Phaser.Textures.CanvasTexture;
  private img: Phaser.GameObjects.Image;
  private rings: Phaser.GameObjects.Graphics;
  private level = 0;
  private lastKey = '';

  constructor(private scene: Phaser.Scene) {
    const R = Spotlight.RES;
    if (scene.textures.exists('spot-dim')) scene.textures.remove('spot-dim');
    this.tex = scene.textures.createCanvas('spot-dim', GAME_W * R, GAME_H * R)!;
    this.img = scene.add.image(0, 0, 'spot-dim').setOrigin(0).setScale(1 / R).setDepth(1500);
    this.rings = scene.add.graphics().setDepth(1501);
  }

  draw(spots: Ellipse[]) {
    // karartma yavaşça gelip gider
    const want = spots.length ? 1 : 0;
    this.level += (want - this.level) * 0.18;
    if (Math.abs(want - this.level) < 0.01) this.level = want;
    if (spots.length) this.last = spots;
    const shown = spots.length ? spots : this.last;
    this.paint(this.level > 0 ? shown : []);
    // K24: tuvalin dışındaki zemin de ışık tutulan alanın karartmasıyla kararsın
    this.img.setData('pageDim', 0.6 * this.level);
    this.rings.clear();
    this.labels.forEach((l) => l.setVisible(false));
    if (this.level <= 0 || !spots.length) return;
    // açık menüdeki satırı gösterirken halka ve etiket menünün üstüne çıkar
    const top = spots.some((s) => s.above);
    this.rings.setDepth(top ? 3350 : 1501);
    this.labels.forEach((l) => l.setDepth(top ? 3351 : 1502));
    const pulse = 0.5 + 0.5 * Math.sin((this.scene.time.now / 1000) * 4);
    let li = 0;
    for (const s of spots) {
      const color = s.tone === 'no' ? 0xe0574a : UI.gold;
      this.rings.lineStyle(3, color, (0.45 + 0.45 * pulse) * this.level);
      this.rings.strokeEllipse(s.x, s.y, s.rx * 2 + 6 + pulse * 6, s.ry * 2 + 6 + pulse * 6);
      if (!s.label) continue;
      const l = this.label(li++);
      l.setText(s.label)
        .setRenk(s.tone === 'no' ? '#ffffff' : '#2a1d02', s.tone === 'no' ? '#c0392b' : '#f2c14e')
        .setAlpha(this.level)
        .setVisible(true);
      // üstte yer yoksa altına yaz (ya da istenirse sağına)
      const above = s.y - s.ry - 10 - pulse * 3;
      if (s.labelAt) l.setOrigin(0, 0).setPosition(s.labelAt.x, s.labelAt.y + pulse * 3);
      else if (s.labelPos === 'right') l.setOrigin(0, 0.5).setPosition(s.x + s.rx + 10 + pulse * 3, s.y);
      else if (s.labelPos === 'left') l.setOrigin(1, 0.5).setPosition(s.x - s.rx - 10 - pulse * 3, s.y);
      else if (s.labelPos === 'below' || above - l.height < 6) l.setOrigin(0.5, 0).setPosition(s.x, s.y + s.ry + 10 + pulse * 3);
      else l.setOrigin(0.5, 1).setPosition(s.x, above);
    }
  }

  private labels: TasliYazi[] = [];

  private label(i: number) {
    while (this.labels.length <= i) {
      this.labels.push(
        new TasliYazi(this.scene, 0, 0, '', { size: 14, color: '#2a1d02', weight: 900, kat: 1.5, maxW: 600, zemin: { x: 9, y: 4 } })
          .setDepth(1502)
          .setVisible(false),
      );
    }
    return this.labels[i];
  }

  private last: Ellipse[] = [];

  /** Sadece değişince yeniden çizer (taşlar kayarken her kare, dururken hiç). */
  private paint(spots: Ellipse[]) {
    const key = `${this.level.toFixed(2)}|${spots.map((s) => `${s.x | 0},${s.y | 0},${s.rx | 0},${s.ry | 0}`).join(';')}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    const R = Spotlight.RES;
    const ctx = this.tex.getContext();
    const W = GAME_W * R;
    const H = GAME_H * R;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    if (this.level > 0) {
      ctx.fillStyle = `rgba(0,0,0,${0.6 * this.level})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'destination-out';
      for (const s of spots) {
        // yumuşak kenar: elipsin %80'i tam açık, dışa doğru 1.2 katına kadar yavaşça kararır
        ctx.save();
        ctx.translate(s.x * R, s.y * R);
        ctx.scale(s.rx * R, s.ry * R);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.2);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.8 / 1.2, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    this.tex.refresh();
  }

  destroy() {
    this.img.destroy();
    this.rings.destroy();
    this.labels.forEach((l) => l.destroy());
    this.scene.textures.remove('spot-dim');
  }
}

const around = (r: SpotRect, pad = 14): Ellipse => ({
  x: r.x + r.w / 2,
  y: r.y + r.h / 2,
  rx: (r.w / 2 + pad) * 1.12,
  ry: (r.h / 2 + pad) * 1.12,
});
const dot = (p: { x: number; y: number }, r: number): Ellipse => ({ x: p.x, y: p.y, rx: r, ry: r });

// ------------------------------------------------------------------ adımlar

/** 'stage': taşlar kendi alanına per olarak bırakılır ama yere inmez (yalnız gösterim bölümü). */
type Target = 'lay' | 'meld' | 'discard' | 'center' | 'deck' | 'rule' | 'stage' | 'side' | 'rotate' | 'claim' | 'sort' | 'rack';

/** Adım başladığında sayaçların değeri (adım içinde yapılanı ayırmak için). */
interface Base {
  moves: number;
  sorts: number;
  kutSorts: number;
}

interface Step {
  title: string;
  /** Ne yapıyoruz. Taşlar `{k4}` işaretiyle yazılır (view/tasliYazi): ekranda küçük taş resmi. */
  text: string;
  /** Neden yapıyoruz. */
  why: string;
  /** Seçilecek ıstaka taşları (renk+sayı; J = okey). Aynı taş iki kez yazılırsa iki kopya. */
  tiles?: string[];
  melds?: number[];
  /** Taşlar seçildikten sonra gidilecek yer. */
  target?: Target;
  done: (s: GameState, c: SpotCtx, base: Base) => boolean;
  /** Sadece bilgi: "Devam" ile geçilir. */
  info?: boolean;
  /** Son adım: "okeyle bitiş örneği" seçeneği sunulur. */
  offerExample?: boolean;
  /** Bilgi adımında gösterilen taşın etiketi. */
  spotLabel?: string;
  /** Bu adımda serbest bırakılan hamleler (öğreticide normalde engelli). */
  allow?: ('takeDiscard' | 'claim')[];
}

const findAll = (s: GameState, specs: string[]): Tile[] => {
  const used = new Set<number>();
  const out: Tile[] = [];
  for (const spec of specs) {
    const t = s.players[0].hand.find(
      (x) => !used.has(x.id) && (spec === 'J' ? x.joker : !x.joker && x.color === C[spec[0]] && x.value === Number(spec.slice(1))),
    );
    if (t) {
      used.add(t.id);
      out.push(t);
    }
  }
  return out;
};
const find = (s: GameState, spec: string) => findAll(s, [spec])[0];
const has = (s: GameState, spec: string) => !!find(s, spec);
const myAction = (s: GameState) => s.phase === 'action' && s.current === 0;
const myDrawPhase = (s: GameState) => s.phase === 'draw' && s.current === 0;
const over = (s: GameState) => s.phase === 'roundOver' || s.phase === 'gameOver';
const claimToMe = (s: GameState) => s.phase === 'claim' && s.claim?.queue[0] === 0;
const mySeri = (s: GameState, color: string, from: number) => s.melds.some((m) => m.owner === 0 && m.kind === 'seri' && m.color === C[color] && m.value === from);
const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x));
/** Istenen taşlar (ve yalnız onlar) kendi alanında tek per olarak hazırlandı mı. */
const stagedAs = (s: GameState, c: SpotCtx, specs: string[], kind: 'kut' | 'seri') => {
  const want = findAll(s, specs).map((t) => t.id);
  return c.stagedGroups().some((g) => {
    if (!sameSet(g, want)) return false;
    const tiles = g.map((id) => s.players[0].hand.find((t) => t.id === id)).filter((t): t is Tile => !!t);
    return tiles.length === g.length && !!(kind === 'kut' ? asKut(tiles) : asSeri(tiles));
  });
};
const waitStep = (text: string, why: string, done: (s: GameState) => boolean): Step => ({ title: 'Rakipler oynuyor…', text, why, done });

/** Kısa öğretici (okey ya da Küt bilen için, §26 A3). */
const BASIC: Step[] = [
  {
    title: 'Başlıyoruz',
    text: "Amaç: elindeki taşları perlere dizip eli ilk bitiren olmak. Her elin bir kuralı var (sol üstte); bu elin kuralı 3'lü Küt: aynı sayıdan 3 farklı renk taş.",
    why: 'El bitince elinde kalan her taş sana ceza puanı yazar; en az puanla oyunu bitiren kazanır. O yüzden taşlarını bir an önce yere indirmek istersin.',
    info: true,
    target: 'rule',
    done: () => false,
  },
  {
    title: '1 · Yan çevir',
    text: "{k4}, Bot 1'in {k1}{k2}{k3} serisine uyuyor ama kuralın henüz açık değil, işleyemezsin. Kendine not al: {k4}'e hızlıca iki kez dokun, yan dönsün.",
    why: 'Yerdeki bir pere uyan taşa İŞLEK denir; onu yere atarsan +50 ceza. Yan çevirmek sadece senin görebildiğin bir hatırlatma: kural açılınca bu taşı işleyeceksin.',
    tiles: ['r4'],
    target: 'rotate',
    done: (s, c) => {
      const t = find(s, 'r4');
      return !t || c.rotated().has(t.id);
    },
  },
  {
    title: '2 · Kuralı aç',
    text: "Işıklı üç 7'yi seç. İki yol var: birlikte kendi alanına sürükleyip bırak (kural hemen açılır) ya da Per Ekle → Kuralı Aç düğmelerine bas.",
    why: "Kural açılmadan hiçbir per yere inmez, işleme de yapamazsın. {k7}{m7}{y7} aynı sayıda 3 farklı renk: tam 3'lü Küt, kuralı karşılıyor.",
    tiles: ['r7', 'b7', 'k7'],
    target: 'lay',
    done: (s) => s.players[0].opened,
  },
  {
    title: '3 · Taş at',
    text: "Her sıra bir taş atarak biter. {y1}'i seç → Taş At (ya da atma yerine sürükle).",
    why: "{y1} hiçbir perine uymuyor ve yerde işlenecek yeri de yok: elindeki en gereksiz taş o. (Açtığın sırada fazlalıklar inmez, sonraki sırayı bekle.)",
    tiles: ['k1'],
    target: 'discard',
    done: (s) => !myAction(s),
  },
  waitStep(
    'Herkes sırayla oynar: taş çeker, oynar ve bir taş atar.',
    'Bir oyuncunun attığı taş, sıradakinin "yan taşı" olur. Sıradaki almazsa diğerlerine "ister misin?" diye sorulur.',
    claimToMe,
  ),
  {
    title: '4 · Yan taşı iste',
    text: "Bot 1 {s3} attı, sıradaki Bot 2 almadı. {s4}{s5}{s6}'na uyuyor: İSTE'ye bas.",
    why: 'Sıran gelmeden de yan taşı isteyebilirsin: yan taşla birlikte ortadan 1 taş daha alırsın (elin 2 taş büyür). Perine uyan taş için değer.',
    target: 'claim',
    allow: ['claim'],
    done: (s) => has(s, 'y3'),
  },
  waitStep('Sıra sana dönüyor. İstediğin için ortadan bir taş da geldi ({k5}).', 'Bot 3 sana bir taş atacak: o senin yan taşın olur.', myDrawPhase),
  {
    title: '5 · Yan taşı alma, ortadan çek',
    text: 'Bot 3 {y11} attı (sol altta, senin yan taşın). Almıyoruz: ortadaki desteye dokun.',
    why: '{y11} hiçbir perine uymuyor; işine yaramayan taşı alırsan elin kalabalıklaşır.',
    target: 'deck',
    done: (s) => myAction(s),
  },
  {
    title: '6 · Istakayı diz',
    text: '{s3} ıstakanın sonuna geldi. Istaka düğmesine bas → Seri diz: taşlar renk ve sayıya göre yan yana dizilir.',
    why: 'Istaka menüsü taşları senin yerine düzenler (seri ya da küt düzeni). İstediğin zaman elle de taşıyabilirsin.',
    target: 'sort',
    done: (_s, c, b) => c.sorts().seri > b.sorts,
  },
  {
    title: '7 · Per diz',
    text: "{s3}'e basılı tut, halka dolunca per kalkar: yan yana duran {s3}{s4}{s5}{s6} birlikte → kendi alanına sürükle, sonra Yere Koy'a bas. Ya da Öner'e bas → Yere Koy.",
    why: "Kuralı açtığın için artık başka perleri de dizebilirsin. Öner hazır perleri bulur; birden çok seçenek varsa tekrar bastıkça sıradaki gelir (Öneri 2/3).",
    tiles: ['y3', 'y4', 'y5', 'y6'],
    target: 'lay',
    done: (s) => mySeri(s, 'y', 3),
  },
  {
    title: '8 · İşle',
    text: "Yan çevirdiğin {k4}'ü, sonra {k5}'i Bot 1'in {k1}{k2}{k3} serisine işle: seç → seriye dokun ya da sürükle.",
    why: 'Kural açık olduğu için artık işleyebilirsin. Her işlediğin taş elinden çıkar; bu iki taşı yere atsaydın her biri +50 ceza olurdu.',
    tiles: ['r4', 'r5'],
    melds: [901],
    target: 'meld',
    done: (s) => !has(s, 'r4') && !has(s, 'r5'),
  },
  {
    title: '9 · Okeyi al',
    text: "{m9}'u seç → Bot 1'in 9 kütüne dokun: okey senin olur.",
    why: "Okey her taşın yerine geçer, elde çok değerli. O kütte okey eksik rengi, yani {m9}'u tutuyor; gerçek {m9} sende. Değiştirince okeyi alırsın, Bot 1'e +50 ceza.",
    tiles: ['b9'],
    melds: [902],
    target: 'meld',
    done: (s) => has(s, 'J'),
  },
  {
    title: '10 · Okeyle diz',
    text: "Okey + {s12} + {s13}'ü seç; kendi alanına sürükle ya da Per Ekle'ye bas, sonra Yere Koy.",
    why: '{s12}{s13} tek başına per değil; okeyi {s11} yerine kullanınca 11-12-13 serisi olur ve elinde tek taş kalır. (Okeyi saklamak da bir yol: sonda örneğini gösteriyoruz.)',
    tiles: ['J', 'y12', 'y13'],
    target: 'lay',
    done: (s) => s.players[0].hand.length <= 1 || over(s),
  },
  {
    title: '11 · Bitir!',
    text: 'Son taşı ({y2}) ortaya vur: Bitir! İstersen önce okeyle bitmenin örneğini gör.',
    why: 'Son taş yana atılmaz, ortaya vurulur ve el biter. Senin elinde taş kalmadığı için ceza yazılmaz; rakiplerin elinde kalan taşlar onlara ceza olur.',
    tiles: ['k2'],
    target: 'center',
    offerExample: true,
    done: over,
  },
];

const OKEY: Step[] = [
  {
    title: 'Örnek · Okeyi saklamak',
    text: 'Okeyi yere koymayıp elde tutmaya "okeyi saklamak" denir. Kuralını açtın; elinde okey, {m6} ve {y12} var.',
    why: 'Son taşın okey olursa OKEYLE bitersin: o eldeki tüm puanlar ×2. Riski de var: el başkası bitirirse elinde kalan okey sana +50 ek ceza yazar.',
    info: true,
    tiles: ['J'],
    spotLabel: 'Okeyi elde tut',
    done: () => false,
  },
  {
    title: '1 · İşe yaramayanı at',
    text: "{y12}'yi seç → Taş At (ya da atma yerine sürükle).",
    why: "{y12} hiçbir pere uymuyor. Okeyi atmıyoruz, {m6} da Bot 1'in {m3}{m4}{m5} serisine işlenecek; o yüzden en gereksiz taş {y12}.",
    tiles: ['k12'],
    target: 'discard',
    done: (s) => !myAction(s),
  },
  waitStep('Herkes sırayla oynar. Bekle, sıra sana gelecek.', "Masada her bot kuralı (3'lü Küt) açmış; serilerini sonradan dizmişler. Sana gelecek taşları işleyebileceğin perler bunlar.", myDrawPhase),
  {
    title: '2 · Ortadan çek',
    text: 'Yan taş işine yaramıyor: almıyoruz, ortadaki desteye dokun.',
    why: 'İşe yaramayan yan taşı alırsan elin kalabalıklaşır, okeyle bitmek uzar. Ortadan gelen taş belki bir pere uyar.',
    target: 'deck',
    done: (s) => myAction(s),
  },
  {
    title: "3 · {s11}'i işle",
    text: "Ortadan {s11} geldi! Seç → Bot 3'ün {s8}{s9}{s10} serisine dokun ya da sürükle.",
    why: '{s11} o serinin sonuna uyan işlek bir taş. Okeyle bitmek için elinde okeyden başka taş kalmamalı; işleyerek elinden çıkarıyoruz.',
    tiles: ['y11'],
    melds: [912],
    target: 'meld',
    done: (s) => !has(s, 'y11'),
  },
  {
    title: "4 · {m6}'yı işle",
    text: "{m6}'yı seç → Bot 1'in {m3}{m4}{m5} serisine dokun ya da sürükle.",
    why: '{m6} da o serinin sonuna uyuyor. Bunu da işleyince elinde sadece okey kalacak.',
    tiles: ['b6'],
    melds: [911],
    target: 'meld',
    done: (s) => !has(s, 'b6'),
  },
  {
    title: '5 · Okeyle bit!',
    text: 'Elinde sadece okey kaldı: ortaya vur → OKEYLE BİTTİN.',
    why: 'Okeyi bir pere işleyip başka bir taşla da bitebilirdin ama o normal bitiş (×1) olurdu. Okeyi son taş olarak vurmak puanları ×2 yapar.',
    tiles: ['J'],
    target: 'center',
    done: over,
  },
];

// ------------------------------------------------------------------ uzun öğretici (§26 A2)

interface Section {
  title: string;
  setup: DealSpec | 'okey';
  bot?: BotScript;
  /** Perler yalnız kendi alanında hazırlanır, yere inmez (Kuralı Aç kapalı). */
  stageOnly?: boolean;
  steps: Step[];
}

/** Uzun öğreticinin bölümleri. Her bölüm kendi masasıyla başlar; bitince ilerleme kaydedilir. */
const LONG: Section[] = [
  {
    title: 'Taşlar ve ıstaka',
    setup: { me: 'r3 y3 b3 k3 r8 r8 J y10 b11 k12 r13 y1 b6 k9' },
    steps: [
      {
        title: '1 · Taşlar',
        text: "Küt, okey taşlarıyla oynanır. Taşlar 4 renktir: {k3}{s3}{m3}{y3}. Her rengin 1'den 13'e sayıları var.",
        why: 'Alttaki tahta senin ıstakan: elindeki taşlar orada durur, onları yalnız sen görürsün.',
        info: true,
        tiles: ['r3', 'y3', 'b3', 'k3'],
        spotLabel: '4 renk',
        done: () => false,
      },
      {
        title: '2 · Her taştan iki tane',
        text: 'Her taştan ikişer tane vardır: bak, elinde iki {k8} var.',
        why: 'Bu yüzden bir taşı başka biri de tutuyor olabilir; aynı taşın ikinci kopyası her zaman bir yerdedir.',
        info: true,
        tiles: ['r8', 'r8'],
        spotLabel: 'İki {k8}',
        done: () => false,
      },
      {
        title: '3 · Okey',
        text: 'Bu taş OKEY: her taşın yerine geçebilir. Bir pere eksik olan taşı tamamlar.',
        why: 'Okey çok değerlidir. Ama el sonunda elinde kalırsa sana fazladan ceza yazar; onu ya bir perde kullanırsın ya da son taş olarak vurursun.',
        info: true,
        tiles: ['J'],
        spotLabel: 'Okey',
        done: () => false,
      },
      {
        title: '4 · Istakanı düzenle',
        text: 'Taşları istediğin gibi dizebilirsin: bir taşı sürükle ve ıstakada boş bir yere bırak.',
        why: 'Taşlarını gruplara ayırmak (aynı renkler yan yana, aynı sayılar yan yana) neyin eksik olduğunu görmeni kolaylaştırır.',
        target: 'rack',
        // yalnız tek taşı başka bir yuvaya taşımak sayılır (toplu taşıma ve aynı yere bırakma sayılmaz)
        done: (_s, c, b) => c.rackMoves() > b.moves,
      },
    ],
  },
  {
    title: 'Per nedir: küt ve seri',
    setup: { me: 'r5 y5 b5 k9 b2 b3 b4 y11 r12 k1 y7 r10 b13 k4' },
    // perler kendi alanında gösterilir, yere inmez: kural kilidi bu bölümde yok (gerçek kural değişmez)
    stageOnly: true,
    steps: [
      {
        title: '1 · Per',
        text: 'PER: yere dizilen en az 3 taşlık grup. İki çeşit per var: KÜT ve SERİ.',
        why: 'El bitince yere dizdiğin taşlar sana ceza yazmaz; elinde kalanlar yazar. Oyunun amacı taşlarını perlere dizmek.',
        info: true,
        done: () => false,
      },
      {
        title: '2 · Küt',
        text: "KÜT: aynı sayı, farklı renkler. {k5}{s5}{m5}'i seç ve birlikte kendi alanına (ıstakanın üstüne) sürükle.",
        why: 'Bir kütte aynı renkten iki taş olmaz: en fazla 4 taş (4 renk).',
        tiles: ['r5', 'y5', 'b5'],
        target: 'stage',
        done: (s, c) => stagedAs(s, c, ['r5', 'y5', 'b5'], 'kut'),
      },
      {
        title: '3 · Seri',
        text: "SERİ: aynı renk, art arda sayılar. {m2}{m3}{m4}'ü seç ve kendi alanına sürükle.",
        why: "Seri en az 3 taştır; 1'den 13'e kadar gider, 13'ten 1'e dönmez. Yere dizerken bir seri en fazla 5 taş olur.",
        tiles: ['b2', 'b3', 'b4'],
        target: 'stage',
        done: (s, c) => stagedAs(s, c, ['b2', 'b3', 'b4'], 'seri'),
      },
    ],
  },
  {
    title: 'Sıra: çek, oyna, at',
    setup: { me: 'y4 y5 r9 b9 k2 r11 b12 y1 k6 r13 b1 k13 y10 r2', phase: 'draw', pending: { from: 3, spec: 'y6' }, draws: ['b7'] },
    steps: [
      {
        title: '1 · Sıra sende',
        text: 'Her sıra 3 adımdır: 1) bir taş al 2) oyna (per diz…) 3) bir taş at. Taşı ya yandan ya da ortadaki desteden alırsın.',
        why: 'Solundaki oyuncunun attığı taş senin "yan taşın"dır (sol altta). Ortadaki deste kapalıdır: ne geleceğini bilmezsin.',
        info: true,
        done: () => false,
      },
      {
        title: '2 · Yan taşı al',
        text: 'Bot 3 {s6} attı: senin yan taşın. {s4}{s5}\'inle seri olur. Sol alttaki taşa dokun ya da ıstakana sürükle.',
        why: 'İşine yarayan yan taşı almak, ortadan rastgele çekmekten iyidir.',
        target: 'side',
        allow: ['takeDiscard'],
        done: (s) => has(s, 'y6') && myAction(s),
      },
      {
        title: '3 · Taş at',
        text: "Şimdi bir taş at: {y13}'ü seç → Taş At (ya da atma yerine sürükle).",
        why: 'Her sıra bir taş atarak biter. İşe yaramayan, sayısı yüksek taşlardan kurtulmak cezanı azaltır.',
        tiles: ['k13'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
      waitStep('Herkes sırayla oynar. Bekle, sıra sana gelecek.', 'Attığın taş sıradakinin yan taşı olur.', myDrawPhase),
      {
        title: '4 · Ortadan çek',
        text: 'Bu sefer yan taş işine yaramıyor: ortadaki desteye dokun.',
        why: 'İşe yaramayan taşı almak elini kalabalıklaştırır.',
        target: 'deck',
        done: (s) => myAction(s),
      },
      {
        title: '5 · Taş at',
        text: "Bir taş at: {k13}.",
        why: 'Sıranı bitirmek için her zaman bir taş atarsın.',
        tiles: ['r13'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
    ],
  },
  {
    title: 'El kuralı ve kuralı açmak',
    setup: { me: 'r7 b7 k7 y2 b11 k1 r12 y9 b4 k13 r6 y12 b1 k5' },
    steps: [
      {
        title: '1 · El kuralı',
        text: "Her elin bir KURALI vardır (sol üstte). Bu elin kuralı 3'lü Küt: aynı sayıdan 3 farklı renk.",
        why: 'Kurala uyan peri ilk kez yere indirmeye KURALI AÇMAK denir. Kuralı açmadan hiçbir per yere inmez. Oyun 15 elden oluşur, her elin kuralı farklıdır.',
        info: true,
        target: 'rule',
        done: () => false,
      },
      {
        title: '2 · Sürükleyerek aç',
        text: "{k7}{m7}{y7}'yi seç ve birlikte kendi alanına (ıstakanın üstüne) sürükle: kural açılır.",
        why: "Üç 7 aynı sayı, üç farklı renk: tam 3'lü Küt. Açtığın sırada başka per inmez; fazlalıklar sonraki sırada.",
        tiles: ['r7', 'b7', 'k7'],
        target: 'lay',
        done: (s) => s.players[0].opened,
      },
      {
        title: '3 · Taş at',
        text: "{y1}'i at.",
        why: 'Sıra bir taş atarak biter.',
        tiles: ['k1'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
    ],
  },
  {
    title: 'Açamadığın sıra: yan çevir',
    setup: { me: 'r4 y7 b7 k1 y10 b12 r9 k3 y2 b5 k11 r13 y12 b1', melds: [{ owner: 1, kind: 'seri', spec: 'r1 r2 r3', id: 901 }] },
    steps: [
      {
        title: '1 · İşlek taş',
        text: "{k4}, Bot 1'in {k1}{k2}{k3} serisine uyuyor. Yerdeki bir pere uyan taşa İŞLEK denir.",
        why: 'Kural açıksa işlek taşı o pere ekleyebilirsin ("işlemek"); elinden bir taş daha çıkar.',
        info: true,
        tiles: ['r4'],
        spotLabel: 'İşlek',
        done: () => false,
      },
      {
        title: '2 · Ama kuralın kapalı',
        text: 'Senin kuralın henüz açık değil: kural açılmadan taş işleyemezsin. İşlek taşı yere ATARSAN da +50 ceza yersin!',
        why: 'Yani bu taş şimdilik elinde kalmalı.',
        info: true,
        tiles: ['r4'],
        spotLabel: 'Atma!',
        done: () => false,
      },
      {
        title: '3 · Yan çevir',
        text: 'Unutmamak için kendine not al: {k4}\'e hızlıca iki kez dokun, taş yan döner.',
        why: 'Yan çevirmek sadece senin görebildiğin bir hatırlatma. Kuralı açınca bu taşı işleyeceksin.',
        tiles: ['r4'],
        target: 'rotate',
        done: (s, c) => {
          const t = find(s, 'r4');
          return !t || c.rotated().has(t.id);
        },
      },
      {
        title: '4 · Başka taş at',
        text: "{k4}'ü değil, {y1}'i at.",
        why: 'İşlek taş yerine işe yaramayan bir taş atarak cezadan kurtuldun.',
        tiles: ['k1'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
    ],
  },
  {
    title: 'Kuralı aç, sonra per diz',
    setup: {
      me: 'r4 y7 b7 y10 b12 r9 k3 y2 b5 k11 r13 y12 b1 y11',
      melds: [{ owner: 1, kind: 'seri', spec: 'r1 r2 r3', id: 901 }],
      phase: 'draw',
      draws: ['k7', 'y9'],
    },
    steps: [
      {
        title: '1 · Ortadan çek',
        text: 'Sıra sende: ortadaki desteye dokun.',
        why: 'Yan taş yok; ortadan çekiyoruz.',
        target: 'deck',
        done: (s) => myAction(s),
      },
      {
        title: '2 · Düğmeyle aç',
        text: "{y7} geldi, üç 7 tamam! Bu sefer düğmeyle aç: {s7}{m7}{y7}'yi seç → Per Ekle → Kuralı Aç.",
        why: 'Sürüklemek ya da düğmeler: ikisi de aynı işi yapar. Düğmeyle önce hazırlarsın, sonra onaylarsın.',
        tiles: ['y7', 'b7', 'k7'],
        target: 'lay',
        done: (s) => s.players[0].opened,
      },
      {
        title: '3 · Taş at',
        text: '{k13}\'ü at. (Yan çevirdiğin {k4} elinde kalsın.)',
        why: 'Kuralı açtığın sırada işleme yapılmaz; {k4}\'ü sonraki sırada işleyeceksin.',
        tiles: ['r13'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
      waitStep('Rakipler oynuyor. Sıra sana gelecek.', 'Sonraki sıranda kuralın açık olacak: per dizebilir, işleyebilirsin.', myDrawPhase),
      {
        title: '4 · Ortadan çek',
        text: 'Yan taş işine yaramıyor: ortadaki desteye dokun.',
        why: '{s9} gelecek!',
        target: 'deck',
        done: (s) => myAction(s),
      },
      {
        title: '5 · Per diz',
        text: "Kuralın açık: artık başka perler de dizebilirsin. {s9}{s10}{s11}'i seç, kendi alanına diz ve Yere Koy'a bas.",
        why: 'Kural açıldıktan sonra her sırada istediğin kadar per dizebilirsin (seri en fazla 5 taş).',
        tiles: ['y9', 'y10', 'y11'],
        target: 'lay',
        done: (s) => mySeri(s, 'y', 9),
      },
    ],
  },
  {
    title: 'İşle',
    setup: {
      me: 'r4 y12 b12 y2 b5 k11 b1 k3',
      opened: true,
      melds: [
        { owner: 1, kind: 'seri', spec: 'r1 r2 r3', id: 901 },
        { owner: 0, kind: 'kut', spec: 'y7 b7 k7', id: 921 },
        { owner: 0, kind: 'seri', spec: 'y9 y10 y11', id: 922 },
      ],
    },
    steps: [
      {
        title: '1 · Yan çevirdiğin taşı işle',
        text: "Kuralın açık! Yan çevirdiğin {k4}'ü Bot 1'in {k1}{k2}{k3} serisine işle: seç → seriye dokun ya da sürükle.",
        why: 'Başkasının perine de işleyebilirsin. Taş elinden çıkar, ceza yazmaz.',
        tiles: ['r4'],
        melds: [901],
        target: 'meld',
        done: (s) => !has(s, 'r4'),
      },
      {
        title: '2 · Kendi perine işle',
        text: '{s12} de senin {s9}{s10}{s11} serine uyuyor: onu da işle.',
        why: 'Her işlediğin taşla elin küçülür; el bitince daha az ceza.',
        tiles: ['y12'],
        melds: [922],
        target: 'meld',
        done: (s) => !has(s, 'y12'),
      },
      {
        title: '3 · Taş at',
        text: "{y11}'i at.",
        why: 'Sıra bir taş atarak biter.',
        tiles: ['k11'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
    ],
  },
  {
    title: 'Okeyi al',
    setup: {
      me: 'b9 y3 k12 r6 b2 k8 y13 r11',
      opened: true,
      melds: [
        { owner: 1, kind: 'kut', spec: 'y9 k9 r9 J', id: 902 },
        { owner: 0, kind: 'kut', spec: 'y7 b7 k7', id: 921 },
      ],
    },
    steps: [
      {
        title: '1 · Okey kimin yerinde?',
        text: "Bot 1'in 9 kütünde okey var: eksik olan {m9}'un yerini tutuyor. Gerçek {m9} sende!",
        why: 'Okeyin yerini tuttuğu gerçek taş sendeyse, o taşı koyup okeyi alabilirsin.',
        info: true,
        tiles: ['b9'],
        spotLabel: '{m9}',
        done: () => false,
      },
      {
        title: '2 · Okeyi al',
        text: "{m9}'u seç → Bot 1'in 9 kütüne dokun: {m9} yerine geçer, okey eline gelir.",
        why: 'Okeyi kaptırana +50 ceza yazılır. Okey artık senin: istediğin pere koyabilirsin.',
        tiles: ['b9'],
        melds: [902],
        target: 'meld',
        done: (s) => has(s, 'J'),
      },
      {
        title: '3 · Taş at',
        text: "{y12}'yi at.",
        why: 'Sıra bir taş atarak biter.',
        tiles: ['k12'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
    ],
  },
  {
    title: 'Yan taş istemek',
    setup: {
      me: 'y5 y6 b2 r11 k12 b13 r3 k8',
      opened: true,
      melds: [{ owner: 0, kind: 'kut', spec: 'r9 b9 k9', id: 921 }],
      bots: { 2: 'y7' },
      current: 2,
      draws: ['b4', 'k10', 'k1'],
    },
    bot: (game, seat) => {
      const s = game.state;
      if (s.phase === 'action' && seat === 2) {
        const y7 = holds(game, 2, 'y7');
        if (y7) return { type: 'discard', tileId: y7.id };
      }
      if (s.phase === 'draw' && seat === 3 && pendingIs(game, 'y7')) return { type: 'drawDeck' };
      return null;
    },
    steps: [
      waitStep('Bot 2 bir taş atacak. Sıradaki Bot 3 onu almazsa sana sorulacak.', 'Sıran gelmeden de yan taşı isteyebilirsin.', claimToMe),
      {
        title: '1 · İste',
        text: "Bot 2 {s7} attı, Bot 3 almadı. {s5}{s6}'na uyuyor: İSTE'ye bas.",
        why: 'İsteyen yan taşla birlikte ortadan 1 taş daha alır: elin 2 taş büyür. Bu yüzden yalnız gerçekten işine yarayan taşı iste.',
        target: 'claim',
        allow: ['claim'],
        done: (s) => has(s, 'y7'),
      },
      waitStep('Sıra sana dönüyor.', 'İstediğin için ortadan {m4} de geldi.', myDrawPhase),
      {
        title: '2 · Ortadan çek',
        text: 'Ortadaki desteye dokun.',
        why: 'Yan taş işine yaramıyor.',
        target: 'deck',
        done: (s) => myAction(s),
      },
      {
        title: '3 · Diz',
        text: "{s5}{s6}{s7}'yi seç, kendi alanına diz ve Yere Koy'a bas.",
        why: 'İstediğin taşla serin tamamlandı.',
        tiles: ['y5', 'y6', 'y7'],
        target: 'lay',
        done: (s) => mySeri(s, 'y', 5),
      },
    ],
  },
  {
    title: 'Okeyle per, son taşla bit',
    setup: { me: 'J y12 y13 k2', opened: true, melds: [{ owner: 0, kind: 'kut', spec: 'r7 b7 k7', id: 921 }] },
    steps: [
      {
        title: '1 · Okeyle diz',
        text: "Okey + {s12} + {s13}'ü seç, kendi alanına diz ve Yere Koy'a bas: okey {s11}'in yerine geçer, 11-12-13 serisi olur.",
        why: 'Okey eksik taşın yerine geçtiği için bu üç taş bir seridir.',
        tiles: ['J', 'y12', 'y13'],
        target: 'lay',
        done: (s) => s.players[0].hand.length <= 1 || over(s),
      },
      {
        title: '2 · Ortaya vur',
        text: 'Elinde tek taş kaldı: ortaya vur (desteye sürükle ya da dokun). El biter!',
        why: 'Son taş yana atılmaz, ortaya vurulur. Eli bitiren −50 puan alır; diğerleri elinde kalanı ceza yazar.',
        tiles: ['k2'],
        target: 'center',
        done: over,
      },
    ],
  },
  {
    title: 'Okeyle bitiş ve puanlama',
    setup: 'okey',
    steps: [
      {
        title: 'Puanlama',
        text: "El bitince herkes elinde kalan taşların sayılarını ceza olarak yazar (10 ve üstü 10 sayılır). Eli bitiren −50 alır. 15 el sonunda en DÜŞÜK puan kazanır.",
        why: 'İşlek taşı atmak, okeyini kaptırmak ve elde okey kalması +50 ek ceza. Okeyle bitmek o eli ×2 yapar.',
        info: true,
        done: () => false,
      },
      ...OKEY,
    ],
  },
  {
    title: 'Özel eller',
    setup: { me: 'r3 y3 b3 k3 r8 r8 J y10 b11 k12 r13 y1 b6 k9' },
    steps: [
      {
        title: '1 · Özel eller',
        text: '15 elin çoğunda önce kuralı açarsın. Ama son iki el farklıdır: 14. el ÇİFT ELİ, 15. el ELDEN BİTME.',
        why: 'Sol üstteki kural kartı hangi elde olduğunu her zaman gösterir.',
        info: true,
        target: 'rule',
        done: () => false,
      },
      {
        title: '2 · Çift Eli',
        text: "14. el. Kural yerine çiftler: aynı renk ve sayıdan iki taş. Tam 5 çiftle açılır; sonra çift, seri ve küt dizilir. Puanlar ×2. Bu elde ıstakada basılı tutunca yan yana duran çift kalkar.",
        why: "Atılan taşın eşi sendeyse sıran gelmeden 'Çifti bende' diyerek alabilirsin.",
        info: true,
        done: () => false,
      },
      {
        title: '3 · Elden Bitme',
        text: "Son el (15.). Hiç açmadan, bütün elini tek seferde perlere dizip bitirirsin. Elin hazır olunca 'Elden Bit' düğmesi dizer ve son taşı ortaya vurur.",
        why: 'Bu elde yere tek tek per inmez, işleme de yoktur: taşlarını ıstakada hazırlarsın.',
        info: true,
        done: () => false,
      },
      {
        title: 'Hazırsın!',
        text: 'Hepsi bu kadar. Taş almayı, per dizmeyi, kuralı açmayı, işlemeyi, okeyi ve bitirmeyi öğrendin.',
        why: 'Gerçek oyunda ipucu yok: işlenebilir taşlar parlamaz, işlek taşı atarsan uyarı gelmez. Kuralları menüdeki "Kurallar"dan her zaman okuyabilirsin.',
        info: true,
        done: () => false,
      },
    ],
  },
];

/** Uzun öğreticinin bölüm sayısı ve adları (menüdeki seçim için). */
export const LONG_SECTIONS = LONG.map((s) => s.title);

// ------------------------------------------------------------------ yürütücü

/** Öğretici panelini çizer, adımları durumdan izler, hedef taşları ve yerleri ışıkla gösterir. */
export class TutorialRunner {
  highlights = new Set<number>();
  meldHighlights = new Set<number>();
  private step = 0;
  private steps: Step[];
  private box: Phaser.GameObjects.Container;
  private boxBg: Phaser.GameObjects.Graphics;
  private titleT: TasliYazi;
  private bodyT: TasliYazi;
  private whyLabel: Phaser.GameObjects.Text;
  private whyT: TasliYazi;
  private countT: Phaser.GameObjects.Text;
  private hintT: TasliYazi;
  private next: Button;
  private example: Button;
  private finished = false;
  private rendered = -1;
  private spot: Spotlight;
  private visibleAt: number;
  private boxH = 0;
  private base: Base = { moves: 0, sorts: 0, kutSorts: 0 };
  /** Yanlış yere bırakma notu (kısa süre gösterilir). */
  private noteUntil = 0;
  private noteText = '';
  /** Son adım geçişi (anlatımda art arda dokunuş iki adım atlamasın). */
  private lastAdvanceAt = -1e9;
  /**
   * Yeni adım başladı: masa seçimi, hazırlığı ve yan çevirmeyi adımın beklediği hale getirir
   * (önceki adımdan kalan seçim yeni adımı kendiliğinden bitirmesin).
   */
  onStepStart: ((expect: { rotate: number[]; staged: number[][] }) => void) | null = null;

  constructor(
    private scene: Phaser.Scene,
    private getState: () => GameState,
    private ctx: SpotCtx,
    readonly stage: TutorialStage,
    private onExit: (action: 'play' | 'menu' | 'example' | 'again' | 'next') => void,
    readonly section = 0,
  ) {
    this.steps = stage === 'okey' ? OKEY : stage === 'long' ? LONG[Math.max(0, Math.min(LONG.length - 1, section))].steps : BASIC;
    // Kutu: başlık · ne yapıyoruz (beyaz) · Neden? (krem). Yüksekliği metne göre ayarlanır.
    this.box = scene.add.container(GAME_W / 2, BOX_TOP).setDepth(3200);
    this.boxBg = scene.add.graphics();
    this.titleT = new TasliYazi(scene, -BOX_W / 2 + 20, 11, '', { size: 18, color: UI.goldHex, weight: 900, kat: 1.35, maxW: BOX_W });
    this.bodyT = new TasliYazi(scene, -BOX_W / 2 + 20, 38, '', { size: 15, color: '#ffffff', weight: 800, kat: 1.5, maxW: 680, lineSpacing: 3 });
    this.whyLabel = txt(scene, -BOX_W / 2 + 20, 0, 'Neden?', 14, UI.goldHex, 900);
    this.whyT = new TasliYazi(scene, -BOX_W / 2 + 84, 0, '', { size: 14, color: UI.cream, weight: 700, kat: 1.5, maxW: 616, lineSpacing: 3 });
    this.countT = txt(scene, BOX_W / 2 - 20, 13, '', 12, UI.muted, 800).setOrigin(1, 0);
    // kurtarma ipucu: kutunun hemen altında sarı şerit
    this.hintT = new TasliYazi(scene, 0, 0, '', { size: 15, color: '#2a1d02', weight: 900, kat: 1.5, maxW: BOX_W - 60, align: 'center', zemin: { x: 12, y: 6 } })
      .setOrigin(0.5, 0)
      .setRenk('#2a1d02', '#f2c14e')
      .setVisible(false);
    this.next = new Button(scene, BOX_W / 2 - 85, 0, 130, 46, 'Devam', () => this.advance(), UI.green, 17);
    this.example = new Button(scene, BOX_W / 2 - 85, 0, 140, 46, 'Okeyle Bitiş', () => this.confirmExample(), UI.amber, 15);
    this.swipe = scene.add.graphics().setDepth(1503);
    this.box.add([this.boxBg, this.titleT, this.bodyT, this.whyLabel, this.whyT, this.countT, this.hintT, this.next, this.example]);
    // Usta kutunun solunda durur (kutuyla birlikte soluklaşır, dokunuşa kapalı)
    this.box.add(ustaBust(scene, TUT_USTA.x - GAME_W / 2, TUT_USTA.y - BOX_TOP, TUT_USTA.boy, 'anlatan', { u: 290, lw: 1.15 }));
    this.box.setAlpha(0).setScale(0.95);
    this.visibleAt = scene.time.now + 2700;
    scene.tweens.add({ targets: this.box, alpha: 1, scale: 1, delay: 2700, duration: 260, ease: 'Back.easeOut' });
    this.spot = new Spotlight(scene);
    scene.events.on('update', this.drawSpots, this);
    scene.events.once('shutdown', this.stopSpots, this);
    this.base = this.snapshot();
    this.render();
  }

  private snapshot(): Base {
    const so = this.ctx.sorts();
    return { moves: this.ctx.rackMoves(), sorts: so.seri, kutSorts: so.kut };
  }

  /** Adımın başında olması gereken durum: önceki adımlarda yan çevrilen ve kendi alanına konan taşlar. */
  private expected(): { rotate: number[]; staged: number[][] } {
    const s = this.getState();
    const rotate = this.initialRotations(s);
    const staged: number[][] = [];
    for (let i = 0; i < this.step; i++) {
      const st = this.steps[i];
      if (st.target === 'rotate') rotate.push(...findAll(s, st.tiles ?? []).map((t) => t.id));
      if (st.target === 'stage') staged.push(findAll(s, st.tiles ?? []).map((t) => t.id));
    }
    return { rotate, staged };
  }

  private beginStep() {
    this.base = this.snapshot();
    this.lastAdvanceAt = this.scene.time.now;
    this.noteUntil = 0;
    this.onStepStart?.(this.expected());
  }

  /** Şu an anlatım (bilgi) adımında mı: taşlar seçilmez, sürüklenmez; dokunmak "Devam" sayılır. */
  infoStep(): boolean {
    return !this.finished && !!this.steps[this.step].info;
  }

  /** Anlatım adımında taşa ya da boş yere dokunuldu: "Devam" gibi bir sonraki adıma geç. */
  tapAdvance() {
    const now = this.scene.time.now;
    if (!this.infoStep() || now < this.visibleAt || now - this.lastAdvanceAt < 1000) return;
    this.advance();
  }

  /** Bu bölümde perler yalnız kendi alanında gösterilir; yere inmez (kural kilidi yok). */
  stageOnly(): boolean {
    return !this.finished && this.stage === 'long' && !!LONG[this.section]?.stageOnly;
  }

  /** Bölümün başında yan çevrili gelmesi gereken taşlar (uzun öğreticide hikâye sürer). */
  initialRotations(s: GameState): number[] {
    if (this.stage !== 'long' || this.section < 5 || this.section > 6) return [];
    const t = find(s, 'r4');
    return t ? [t.id] : [];
  }

  /** Okey tek başına yanlış pere işlenmeye çalışılınca kısa yönlendirme. */
  okeyHint(): string {
    return this.stage === 'basic' ? 'Okeyi elde tut: az sonra {s12} ve {s13} ile seri yapacağız.' : 'Okeyi şimdi tek başına işlemiyoruz: ışıklı adımı izle.';
  }

  /**
   * Masa sahnesi bildirir: bırakılan taş hiçbir yere gitmedi (ıstakaya döndü), ya da ıstakayı
   * düzenleme adımında taşlar toplu taşındı / taş aynı yuvaya bırakıldı (sayılmaz).
   */
  note(kind: 'wrongDrop' | 'groupMove' | 'sameSlot') {
    if (this.finished) return;
    const st = this.steps[this.step];
    if (!st.target || st.info) return;
    if (kind !== 'wrongDrop' && st.target !== 'rack') return;
    this.noteText =
      kind === 'groupMove'
        ? 'Taşları tek tek taşı: seçili taşlara dokunup bırak, sonra tek bir taşı sürükle.'
        : kind === 'sameSlot'
          ? 'Taş aynı yere döndü: onu başka bir boş yere bırak.'
          : 'Taş geri döndü: ışıklı yere bırak.';
    this.noteUntil = this.scene.time.now + 3500;
  }

  /** Kaydırma ipucu (parmak taştan hedefe kayar); sürüklemenin nasıl yapıldığını gösterir. */
  private swipe: Phaser.GameObjects.Graphics;

  private drawSwipe(from: { x: number; y: number } | null, to: { x: number; y: number } | null) {
    const g = this.swipe;
    g.clear();
    if (!from || !to) return;
    const cycle = 1700;
    const t = (this.scene.time.now % cycle) / cycle;
    const p = Phaser.Math.Easing.Cubic.InOut(Math.min(1, Math.max(0, (t - 0.12) / 0.66)));
    const a = t < 0.1 ? t / 0.1 : t > 0.86 ? Math.max(0, 1 - (t - 0.86) / 0.14) : 1;
    const x = Phaser.Math.Linear(from.x, to.x, p);
    const y = Phaser.Math.Linear(from.y, to.y, p) - Math.sin(p * Math.PI) * 40;
    // iz
    for (let i = 1; i <= 6; i++) {
      const q = Math.max(0, p - i * 0.045);
      const tx = Phaser.Math.Linear(from.x, to.x, q);
      const ty = Phaser.Math.Linear(from.y, to.y, q) - Math.sin(q * Math.PI) * 40;
      g.fillStyle(0xffffff, a * 0.18 * (1 - i / 7));
      g.fillCircle(tx, ty, 13 - i);
    }
    this.finger(x, y, a);
  }

  private finger(x: number, y: number, a: number) {
    const g = this.swipe;
    g.fillStyle(0x000000, a * 0.3);
    g.fillCircle(x + 3, y + 5, 17);
    g.fillStyle(0xffffff, a * 0.95);
    g.fillCircle(x, y, 15);
    g.lineStyle(3, UI.gold, a);
    g.strokeCircle(x, y, 15);
  }

  /** Dokunma ipucu: parmak hedefin üstünde iki kez "dokunur" (uzun hareketsizlikte). */
  private drawTap(at: { x: number; y: number }) {
    const g = this.swipe;
    g.clear();
    const t = (this.scene.time.now % 1400) / 1400;
    const press = t < 0.15 || (t > 0.3 && t < 0.45);
    const ring = (t % 0.3) / 0.3;
    g.lineStyle(3, UI.gold, Math.max(0, 1 - ring));
    g.strokeCircle(at.x, at.y + 10, 14 + ring * 26);
    this.finger(at.x, at.y + (press ? 6 : 0), 1);
  }

  /** Öğretici bitmeden okeyle bitiş örneğine geçmek: uyar (hiç okey oynamamış biri de olabilir). */
  private confirmExample() {
    const sc = this.scene;
    const c = sc.add.container(0, 0).setDepth(4100);
    const dim = sc.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
    c.add(dim);
    const W = 600;
    const H = 290;
    const x0 = GAME_W / 2 - W / 2;
    const y0 = GAME_H / 2 - H / 2;
    const g = sc.add.graphics();
    panel(g, x0, y0, W, H, 22, UI.panel, 0.99, UI.gold, 1);
    c.add(g);
    c.add(txt(sc, GAME_W / 2, y0 + 30, 'Öğretici henüz bitmedi', 24, UI.goldHex, 900).setOrigin(0.5, 0));
    c.add(
      txt(sc, GAME_W / 2, y0 + 76, 'Önce bu eli bitir: son taşı ortaya vurman yeter.\nOkeyle bitiş örneği bundan sonra daha kolay anlaşılır.', 16, UI.cream, 800, {
        align: 'center',
        lineSpacing: 6,
      }).setOrigin(0.5, 0),
    );
    c.add([
      new Button(sc, GAME_W / 2 - 140, y0 + H - 56, 250, 58, 'Öğreticiye devam', () => c.destroy(), UI.green, 18),
      new Button(sc, GAME_W / 2 + 140, y0 + H - 56, 260, 58, 'Anladım, okeyle bitişe geç', () => this.onExit('example'), UI.amber, 15),
    ]);
    c.setAlpha(0);
    sc.tweens.add({ targets: c, alpha: 1, duration: 160 });
  }

  private advance() {
    if (this.finished) return;
    if (this.step < this.steps.length - 1) {
      this.step++;
      this.beginStep();
    } else if (this.stage === 'long') return this.completeSection();
    sfx.select();
    this.render();
  }

  /**
   * Senaryoyu kilitleyecek hamleleri engeller ve sebebini söyler (null = serbest).
   * Öğretici hazır bir elle oynanır: taş atmak sırayı rakiplere geçirip adımları bozar,
   * yan taş alma ve isteme yalnız kendi adımlarında serbesttir. Diğer hamleler serbest kalır.
   */
  guard(a: Action): string | null {
    if (this.finished) return null;
    const s = this.getState();
    const st = this.steps[this.step];
    const hand = s.players[0].hand;
    const info = 'Önce kutudaki "Devam"a bas.';
    const first = `önce bu adımı yap: ${st.title.replace(/^\d+ · /, '')}.`;
    if (a.type === 'takeDiscard') return st.allow?.includes('takeDiscard') ? null : 'Bu adımda yan taşı almıyoruz: ortadaki desteye dokun.';
    // ortadan çekmek yalnız "ortadan çek" adımında: yan taş adımında çekilirse senaryo kilitlenirdi
    if (a.type === 'drawDeck') {
      if (st.target === 'deck') return null;
      if (st.target === 'side') return 'Bu adımda yan taşı alıyoruz: sol alttaki taşa dokun.';
      return st.info ? info : `Şimdi ortadan çekmiyoruz, ${first}`;
    }
    // per dizmek yalnız dizme adımında ve yalnız ışıklı taşlarla
    if (a.type === 'lay') {
      if (this.stageOnly()) return 'Bu bölümde perleri yere indirmiyoruz: kendi alanında görmen yeter.';
      if (st.info) return info;
      if (st.target !== 'lay') return `Şimdi per dizmiyoruz, ${first}`;
      const ids = a.melds.flat();
      if (this.highlights.size && ids.some((id) => !this.highlights.has(id)))
        return "Yalnız ışıklı taşları diziyoruz: Geri Al'a bas, sonra ışıklı taşları hazırla.";
      // eksik dizmek sonraki adımları kilitler (ör. sarı 4-5-6 inerse sarı 3 hiçbir yere gidemez)
      if ([...this.highlights].some((id) => !ids.includes(id)))
        return 'Işıklı taşların hepsini birlikte diz: eksik taşı da hazırlık alanına ekle.';
      return null;
    }
    // işlemek / okeyi almak yalnız işleme adımında: ışıklı taş, ışıklı per
    if (a.type === 'swapJoker' || (a.type === 'addToMeld' && !(this.stage !== 'okey' && hand.find((x) => x.id === a.tileId)?.joker))) {
      if (st.info) return info;
      if (st.target !== 'meld') return `Şimdi işlemiyoruz, ${first}`;
      if (this.highlights.size && !this.highlights.has(a.tileId)) return 'Işıklı taşı işle, diğer taşlar sonraki adımlarda lazım.';
      if (st.melds?.length && !st.melds.includes(a.meldId)) return 'Bu per değil: taşı ışıklı pere işle.';
      return null;
    }
    if (a.type === 'claim') {
      if (st.allow?.includes('claim')) return a.want ? null : "Bu adımda İSTE'ye bas: taş senin perine uyuyor.";
      return a.want ? 'Bu adımda yan taş istemiyoruz.' : null;
    }
    if (a.type === 'discard') {
      if (hand.length === 1 || st.target === 'center') return null;
      const t = hand.find((x) => x.id === a.tileId);
      if (t && !t.joker && s.melds.some((m) => addPosition(m, t)) && !this.highlights.has(t.id))
        return `${tasIsareti(t)} işlek: yere atarsan +50 ceza yersin! Işıklı taşı at.`;
      if (st.target === 'discard') {
        // sadece ışıklı taş: diğerleri sonraki adımlarda lazım
        if (!this.highlights.size || this.highlights.has(a.tileId)) return null;
        return 'Işıklı taşı at, elindeki diğer taşlar sonraki adımlarda lazım.';
      }
      if (st.info) return info;
      return `Şimdi taş atmıyoruz, ${first}`;
    }
    if (a.type === 'addToMeld' && this.stage !== 'okey') {
      const t = hand.find((x) => x.id === a.tileId);
      if (t?.joker) return this.okeyHint();
    }
    return null;
  }

  /** Her çizimde çağrılır: tamamlanan adımları geçer. */
  update() {
    if (this.finished) return;
    const s = this.getState();
    let moved = false;
    while (this.step < this.steps.length - 1 && !this.steps[this.step].info && this.steps[this.step].done(s, this.ctx, this.base)) {
      this.step++;
      this.beginStep(); // sıradaki adım önceki adımdan kalan seçimle kendiliğinden bitmesin
      moved = true;
    }
    // uzun öğretici: bölümün son adımı (bilgi değilse) yapılınca bölüm biter (el sonu ayrıca complete ile)
    const last = this.steps[this.step];
    if (this.stage === 'long' && this.step === this.steps.length - 1 && !last.info && last.target !== 'center' && last.done(s, this.ctx, this.base)) {
      this.scene.time.delayedCall(700, () => this.completeSection());
      this.finished = true;
      return;
    }
    if (moved) {
      sfx.select();
      haptic(HAPTIC.light);
      this.scene.tweens.add({ targets: this.box, scale: { from: 1.04, to: 1 }, duration: 220, ease: 'Back.easeOut' });
    }
    this.render();
  }

  private render() {
    const st = this.steps[this.step];
    if (this.rendered !== this.step) {
      this.rendered = this.step;
      const button = !!st.info || !!st.offerExample;
      this.titleT.setText(st.title);
      this.bodyT.setWordWrapWidth(button ? BOX_W - 210 : BOX_W - 40).setText(st.text);
      this.whyT.setWordWrapWidth(button ? BOX_W - 274 : BOX_W - 104).setText(st.why);
      const label = this.stage === 'okey' ? 'Örnek' : this.stage === 'long' ? `Bölüm ${this.section + 1}/${LONG.length}` : 'Öğretici';
      this.countT.setText(`${label} · ${this.step + 1}/${this.steps.length}`);
      const whyY = 38 + this.bodyT.height + 8;
      this.whyLabel.setY(whyY);
      this.whyT.setY(whyY);
      const h = whyY + this.whyT.height + 14;
      this.boxH = h;
      this.boxBg.clear();
      panel(this.boxBg, -BOX_W / 2, 0, BOX_W, h, 18, 0x10372a, 0.84, UI.gold, 1);
      this.boxBg.fillStyle(0xffffff, 0.06);
      this.boxBg.fillRoundedRect(-BOX_W / 2 + 10, whyY - 5, button ? BOX_W - 180 : BOX_W - 20, this.whyT.height + 10, 10);
      this.next.setVisible(!!st.info).setY(h / 2 + 8);
      this.example.setVisible(!!st.offerExample).setY(h / 2 + 8);
      if (st.info && this.stage === 'long' && this.step === this.steps.length - 1) this.next.setLabel(this.section === LONG.length - 1 ? 'Bitir' : 'Bölümü bitir');
      else this.next.setLabel('Devam');
    }
    const s = this.getState();
    this.highlights = new Set(findAll(s, st.tiles ?? []).map((t) => t.id));
    this.meldHighlights = new Set(st.melds ?? []);
  }

  /**
   * Kurtarma sekansları (§26 A5): oyuncu beklenen hamleden saptıysa ne yapacağını söyler ve
   * ışığı doğru yere çevirir. Durumdan okunur; hiçbiri senaryoyu kilitlemez.
   */
  private recovery(s: GameState, st: Step): { text: string; spots: Ellipse[] } | null {
    const c = this.ctx;
    const req = [...this.highlights];
    const tileSpot = (id: number, label?: string): Ellipse | null => {
      const p = c.tilePos(id);
      return p ? { x: p.x, y: p.y, rx: 34, ry: 44, label } : null;
    };
    const spotsOf = (ids: number[], label?: string) => ids.map((id, i) => tileSpot(id, i === 0 ? label : undefined)).filter((e): e is Ellipse => !!e);
    if (this.scene.time.now < this.noteUntil) return { text: this.noteText, spots: [] };
    if (!st.target || st.info) return null;
    if (st.target === 'lay' && myAction(s)) {
      const staged = c.stagedIds();
      const extra = staged.filter((id) => !req.includes(id));
      const missing = req.filter((id) => !staged.includes(id));
      if (extra.length) return { text: 'Fazla taş hazırladın: Geri Al\'a bas, sonra yalnız ışıklı taşları hazırla.', spots: [{ ...around(c.button('cancel'), 6), label: 'Geri Al' }] };
      if (staged.length && missing.length) {
        const t = s.players[0].hand.find((x) => x.id === missing[0]);
        return {
          text: `Bir taş eksik: ${t ? tasIsareti(t) : 'ışıklı taş'} de lazım. Onu da sürükleyip hazırladığın perin yanına bırak.`,
          spots: [...spotsOf(missing, 'Bunu da ekle'), around(c.myZone(), -10)],
        };
      }
    }
    if (st.target === 'stage') {
      // önceki adımda doğru konan per kalabilir; ışıklı taşlardan başka taş içeren grup yanlış
      const prev = this.expected().staged;
      const groups = c.stagedGroups().filter((g) => !sameSet(g, req) && !prev.some((e) => sameSet(g, e)));
      if (groups.some((g) => g.some((id) => !req.includes(id))))
        return { text: "Bu per doğru değil: Geri Al'a bas, sonra yalnız ışıklı taşları kendi alanına bırak.", spots: [{ ...around(c.button('cancel'), 6), label: 'Geri Al' }] };
      const part = groups.flat();
      if (part.length) {
        const missing = req.filter((id) => !part.includes(id));
        const t = s.players[0].hand.find((x) => x.id === missing[0]);
        return {
          text: `Bir taş eksik: ${t ? tasIsareti(t) : 'ışıklı taş'} de lazım. Onu da kendi alanındaki taşların yanına sürükle.`,
          spots: [...spotsOf(missing, 'Bunu da ekle'), around(c.myZone(), -10)],
        };
      }
    }
    if (st.target === 'rack' && c.selected().size >= 2)
      return { text: 'Birden çok taş seçili: seçili taşlara dokunup bırak, sonra tek bir taşı sürükle.', spots: [] };
    if (st.target === 'sort' && c.sorts().kut > this.base.kutSorts)
      return { text: "Küt dizdin: bu adımda Istaka → Seri diz'e bas.", spots: [{ ...around(c.button('sort'), 6), label: 'Istaka → Seri diz' }] };
    if (['lay', 'meld', 'discard', 'stage', 'rotate'].includes(st.target) && req.length) {
      const sel = [...c.selected()];
      const wrong = sel.filter((id) => !req.includes(id));
      if (wrong.length) return { text: 'Bu taş değil: yanlış seçtiğin taşa tekrar dokunup bırak, ışıklı taşları seç.', spots: [...spotsOf(wrong, 'Bırak').map((e) => ({ ...e, tone: 'no' as const })), ...spotsOf(req)] };
    }
    return null;
  }

  /** Bu adımda ışıkla gösterilecek yerler: önce seçilecek taşlar, seçilince gidilecek yer. */
  private spots(): Ellipse[] {
    if (this.finished || this.scene.time.now < this.visibleAt) return [];
    const s = this.getState();
    const st = this.steps[this.step];
    const c = this.ctx;
    const out: Ellipse[] = [];
    const lbl = (e: Ellipse, label: string, tone?: 'no'): Ellipse => ({ ...e, label, tone });
    // deste kutunun hemen altında: etiketi altına yaz
    const deckSpot = (label: string): Ellipse => ({ ...lbl(dot(c.deck(), 72), label), labelPos: 'below' });
    const rec = this.recovery(s, st);
    if (rec?.spots.length) return rec.spots;
    if (st.target === 'rule') {
      // §60: sağda yer yok (kart ile Bot 2'nin koltuk kartı arasında ~19 px) ve ortası öğretici kutusunun
      // altında kalır: etiket kartın sol alt köşesinin hemen altında (kutunun solundaki boşlukta)
      const r = c.rulePanel();
      return [{ ...lbl(around(r, 6), '↑ Bu elin kuralı'), labelAt: { x: r.x + 8, y: r.y + r.h + 12 } }];
    }
    if (st.target === 'deck') {
      if (!myDrawPhase(s)) return [];
      out.push(deckSpot('Buradan çek'));
      if (s.pendingDiscard) out.push(lbl(dot(c.sideSpot(), 48), 'Almıyoruz ✗', 'no'));
      return out;
    }
    if (st.target === 'side') {
      if (!myDrawPhase(s)) return [];
      return [lbl(dot(c.sideSpot(), 52), 'Yan taşı al')];
    }
    if (st.target === 'claim') {
      const b = c.claimButton();
      return b ? [lbl(around(b, 8), 'İSTE')] : [];
    }
    if (st.target === 'sort') {
      if (!myAction(s)) return [];
      // menü açıkken ışık "Seri diz" satırına geçer; menü kapanırsa butona döner
      const row = c.istakaRow('seri');
      return row ? [{ ...lbl(around(row, 4), 'Seri diz'), labelPos: 'left', above: true }] : [lbl(around(c.button('sort'), 6), 'Istaka → Seri diz')];
    }
    if (st.target === 'rack') return [lbl(around(c.rack(), -6), 'Bir taşı sürükle, boş yere bırak')];
    // bilgi adımı: sadece anlatılan taşı göster
    if (st.info && st.tiles) {
      return [...this.highlights]
        .map((id) => c.tilePos(id))
        .filter((p): p is { x: number; y: number } => !!p)
        .map((p, i) => ({ x: p.x, y: p.y, rx: 34, ry: 44, label: i === 0 ? st.spotLabel : undefined }));
    }
    if (!st.target) return [];
    const ids = [...this.highlights];
    const sel = c.selected();
    const allSel = ids.length > 0 && ids.every((id) => sel.has(id));
    // her taşa ayrı yuvarlak ışık (yan yana olanlar birleşip tek alan gibi görünür); etiket ilk taşta
    const tileSpots = (label?: string): Ellipse[] =>
      ids
        .map((id) => c.tilePos(id))
        .filter((p): p is { x: number; y: number } => !!p)
        .map((p, i) => ({ x: p.x, y: p.y, rx: 34, ry: 44, label: i === 0 ? label : undefined }));
    if (st.target === 'rotate') return tileSpots('İki kez dokun');
    if (!myAction(s)) return [];
    const pick = allSel ? undefined : ids.length > 1 ? 'Hepsini seç' : 'Seç';

    if (st.target === 'stage') {
      out.push(...tileSpots(pick));
      if (allSel) out.push(lbl(around(c.myZone(), -10), 'Sürükle, bırak'), lbl(around(c.button('group'), 6), 'ya da Per Ekle'));
      return out;
    }
    if (st.target === 'lay') {
      if (c.stagedCount() > 0) {
        out.push(lbl(around(c.button('lay'), 6), 'Şimdi bas'), around(c.myZone(), -10));
        return out;
      }
      out.push(...tileSpots(pick));
      if (allSel) out.push(lbl(around(c.myZone(), -10), 'Sürükle, bırak'), lbl(around(c.button('group'), 6), 'ya da düğmeyle'));
      return out;
    }
    if (st.target === 'meld') {
      out.push(...tileSpots(pick));
      if (allSel)
        for (const id of st.melds ?? []) {
          const r = c.meld(id);
          if (r) out.push(lbl(around(r, 10), 'Buraya işle'));
        }
      return out;
    }
    if (st.target === 'discard') {
      out.push(...tileSpots(pick));
      if (allSel) out.push(lbl(dot(c.discardSpot(), 52), 'Buraya sürükle'), lbl(around(c.button('discard'), 6), 'ya da bas'));
      return out;
    }
    if (st.target === 'center') {
      out.push(...tileSpots(), deckSpot('Ortaya sürükle ya da dokun'), around(c.button('discard'), 6));
      return out;
    }
    return out;
  }

  /** Bu adımda sürükleme nereden nereye (kaydırma ipucu için). */
  private swipePath(): [{ x: number; y: number } | null, { x: number; y: number } | null] {
    if (this.finished || this.scene.time.now < this.visibleAt) return [null, null];
    const s = this.getState();
    const st = this.steps[this.step];
    if (!myAction(s) || !st.target) return [null, null];
    const c = this.ctx;
    const ids = [...this.highlights];
    const from = ids.length ? c.tilePos(ids[0]) : null;
    const sel = c.selected();
    const allSel = ids.length > 0 && ids.every((id) => sel.has(id));
    if (st.target === 'center') return [from, c.deck()];
    if (!allSel) return [null, null];
    if (st.target === 'discard') return [from, c.discardSpot()];
    if ((st.target === 'lay' && c.stagedCount() === 0) || st.target === 'stage') {
      const z = c.myZone();
      return [from, { x: z.x + z.w / 2, y: z.y + z.h / 2 }];
    }
    if (st.target === 'meld') {
      const r = (st.melds ?? []).map((id) => c.meld(id)).find(Boolean);
      return [from, r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : null];
    }
    return [null, null];
  }

  /** Uzun hareketsizlikte (20 sn) dokunulacak yer. */
  private idleTarget(): { x: number; y: number } | null {
    const s = this.getState();
    const st = this.steps[this.step];
    const c = this.ctx;
    if (this.finished || st.info || !st.target || c.idleMs() < IDLE_HINT_MS) return null;
    const sel = c.selected();
    const unsel = [...this.highlights].find((id) => !sel.has(id));
    if (unsel !== undefined) return c.tilePos(unsel);
    if (st.target === 'deck' && myDrawPhase(s)) return c.deck();
    if (st.target === 'side' && myDrawPhase(s)) return c.sideSpot();
    if (st.target === 'sort' && myAction(s)) {
      const b = c.istakaRow('seri') ?? c.button('sort');
      return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    }
    if (st.target === 'claim') {
      const b = c.claimButton();
      return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : null;
    }
    if (st.target === 'lay' && c.stagedCount() > 0) {
      const b = c.button('lay');
      return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    }
    return null;
  }

  private drawSpots() {
    if (this.spotsOff) return;
    this.spot.draw(this.spots());
    const [from, to] = this.swipePath();
    const idle = this.idleTarget();
    if (from && to) this.drawSwipe(from, to);
    else if (idle) this.drawTap(idle);
    else this.swipe.clear();
    // kurtarma ipucu ve hareketsizlik notu: kutunun altındaki sarı şerit
    if (!this.finished && this.scene.time.now > this.visibleAt) {
      const s = this.getState();
      const st = this.steps[this.step];
      const rec = this.recovery(s, st);
      const text = rec?.text ?? (idle ? 'İpucu: parmağın gösterdiği yere dokun.' : '');
      if (text !== this.hintT.text) this.hintT.setText(text);
      this.hintT.setVisible(!!text).setY(this.boxH + 8);
      // Rakipler oynarken kutu soluklaşır: atılan taşlar ve hamleler rahat görünsün
      const mine = st.info || ((s.phase === 'draw' || s.phase === 'action') && s.current === 0) || claimToMe(s) || over(s);
      const want = mine ? 1 : 0.4;
      this.box.setAlpha(this.box.alpha + (want - this.box.alpha) * 0.12);
    }
  }

  /** Çizim durdu mu: karenin ortasında (sahne saatinden) durdurulunca dinleyici o karede bir kez daha çağrılır. */
  private spotsOff = false;

  private stopSpots() {
    this.spotsOff = true;
    this.scene.events.off('update', this.drawSpots, this);
  }

  /**
   * Bitiş penceresi açılırken kutu, karartma ve parmak ipucu kalkar. Çizim önce durur: karartma sönmeden
   * dokusu silinirse (yavaş telefon) çizim silinen dokuya yazar ve oyun döngüsü donar.
   */
  private removeGuides() {
    this.stopSpots();
    this.highlights.clear();
    this.meldHighlights.clear();
    this.box.destroy();
    this.spot.destroy();
    this.swipe.destroy();
  }

  /** Uzun öğretici: bölüm bitti. İlerleme kaydedilir; sonraki bölüm ya da menü. */
  private completeSection() {
    if (this.box.active === false) return;
    this.finished = true;
    const last = this.section >= LONG.length - 1;
    const p = profile();
    p.tutorialLong = Math.max(p.tutorialLong ?? 0, this.section + 1);
    saveProfile();
    let badge = null;
    if (last) {
      badge = award('tutorial');
      try {
        localStorage.setItem('kut-tutorial-done', '1');
      } catch {
        /* depolama yok */
      }
    }
    if (badge) this.scene.time.delayedCall(900, () => showBadge(this.scene, badge!));
    this.removeGuides();
    const sc = this.scene;
    const c = sc.add.container(0, 0).setDepth(4000);
    c.add(sc.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
    const g = sc.add.graphics();
    panel(g, GAME_W / 2 - 330, 190, 660, 340, 24, 0x0c2c21, 0.98, UI.gold, 1);
    c.add(g);
    const title = last ? 'Uzun öğretici bitti!' : `Bölüm ${this.section + 1} tamam ✓`;
    const lines = last
      ? ["Küt'ün temel hamlelerini kendi elinle yaptın:", 'taş almak, per dizmek, kuralı açmak, işlemek, yan çevirmek,', 'istemek, okeyi almak ve son taşla bitirmek.']
      : [`"${LONG[this.section].title}" bitti.`, '', `Sıradaki: ${LONG[this.section + 1].title}`];
    const titleT = txt(sc, GAME_W / 2, 220, title, 30, UI.goldHex, 900).setOrigin(0.5, 0);
    c.add(titleT);
    // kutlama parıltıları (emoji yerine çizim; §26 G5)
    for (const k of [-1, 1]) c.add(sc.add.image(GAME_W / 2 + k * (titleT.width / 2 + 26), 220 + titleT.height / 2, icon('sparkle')).setScale(30 / 96).setTint(UI.gold));
    c.add(txt(sc, GAME_W / 2, 276, lines.join('\n'), 17, UI.cream, 700, { align: 'center', lineSpacing: 6 }).setOrigin(0.5, 0));
    if (last) {
      c.add(new Button(sc, GAME_W / 2 - 120, 460, 220, 62, 'Gerçek Oyun', () => this.onExit('play'), UI.green, 18));
      c.add(new Button(sc, GAME_W / 2 + 120, 460, 220, 62, 'Ana Menü', () => this.onExit('menu'), UI.slate, 18));
    } else {
      c.add(new Button(sc, GAME_W / 2 - 120, 460, 220, 62, 'Sonraki Bölüm', () => this.onExit('next'), UI.green, 18));
      c.add(new Button(sc, GAME_W / 2 + 120, 460, 220, 62, 'Ana Menü', () => this.onExit('menu'), UI.slate, 18));
    }
    sfx.win();
    c.setAlpha(0);
    sc.tweens.add({ targets: c, alpha: 1, duration: 220 });
  }

  /** El bitti: tebrik ve çıkış seçenekleri. */
  complete() {
    if (this.stage === 'long') return this.completeSection();
    this.finished = true;
    const s = this.getState();
    const h = s.history[s.history.length - 1];
    const okeyFinish = !!h && (h.finishType === 'okey' || h.finishType === 'ciftOkey');
    const badge = award('tutorial');
    if (badge) this.scene.time.delayedCall(900, () => showBadge(this.scene, badge));
    this.removeGuides();
    const sc = this.scene;
    const c = sc.add.container(0, 0).setDepth(4000);
    c.add(sc.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
    const g = sc.add.graphics();
    panel(g, GAME_W / 2 - 330, 170, 660, 380, 24, 0x0c2c21, 0.98, UI.gold, 1);
    c.add(g);
    const title =
      this.stage === 'okey' ? (okeyFinish ? 'Okeyle bittin! ×2' : 'Normal bittin!') : 'Tebrikler, eli bitirdin!';
    const lines =
      this.stage === 'okey'
        ? okeyFinish
          ? ['Okeyi sakladın, işlek taşları işledin ve son taş olarak', 'okeyi ortaya vurdun: bu eldeki tüm puanlar ×2.', '', 'Elde iki okey kalırsa ikisini birden vurmak ÇİFT OKEY: ×4!']
          : ['Okeyi işleyip normal bittin, bu da olur.', 'Okeyi saklayıp son taş olarak vursaydın puanlar ×2 olurdu.', '', 'Elde iki okey kalırsa ikisini birden vurmak ÇİFT OKEY: ×4!']
        : [
            'Yan çevirdin, kuralı açtın, istedin, per dizdin, işledin,',
            'okeyi aldın ve son taşla bittin.',
            '',
            'Gerçek oyunda ipucu yok: işlenebilir taşlar parlamaz ve',
            'işlek taşı atarsan uyarı gelmez, doğrudan +50 ceza yersin.',
          ];
    const titleT = txt(sc, GAME_W / 2, 200, title, 32, UI.goldHex, 900).setOrigin(0.5, 0);
    c.add(titleT);
    // kutlama parıltıları (emoji yerine çizim; §26 G5)
    for (const k of [-1, 1]) c.add(sc.add.image(GAME_W / 2 + k * (titleT.width / 2 + 26), 200 + titleT.height / 2, icon('sparkle')).setScale(30 / 96).setTint(UI.gold));
    c.add(txt(sc, GAME_W / 2, 258, lines.join('\n'), 17, UI.cream, 700, { align: 'center', lineSpacing: 6 }).setOrigin(0.5, 0));
    if (this.stage === 'okey') {
      c.add(new Button(sc, GAME_W / 2 - 220, 480, 200, 62, 'Gerçek Oyun', () => this.onExit('play'), UI.green, 18));
      c.add(new Button(sc, GAME_W / 2, 480, 200, 62, 'Yeniden Dene', () => this.onExit('again'), UI.amber, 18));
      c.add(new Button(sc, GAME_W / 2 + 220, 480, 200, 62, 'Ana Menü', () => this.onExit('menu'), UI.slate, 18));
    } else {
      c.add(new Button(sc, GAME_W / 2 - 220, 480, 200, 62, 'Gerçek Oyun', () => this.onExit('play'), UI.green, 18));
      c.add(new Button(sc, GAME_W / 2, 480, 200, 62, 'Okeyle Bitiş', () => this.onExit('example'), UI.amber, 18));
      c.add(new Button(sc, GAME_W / 2 + 220, 480, 200, 62, 'Ana Menü', () => this.onExit('menu'), UI.slate, 18));
    }
    sfx.win();
    c.setAlpha(0);
    sc.tweens.add({ targets: c, alpha: 1, duration: 220 });
  }
}
