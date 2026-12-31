import Phaser from 'phaser';
import { HAPTIC } from './ui/tokens';
import { Action, Color, Game, GameState, Tile, addPosition, asKut, asSeri } from '@kut/core';
import { GAME_H, GAME_W, UI } from './layout';
import { haptic, sfx } from './sfx';
import { BOLUMLER, EK_KONULAR, parcaBitti, type OgreticiParca } from './ogretici';
import { award, profile, saveProfile } from './profile';
import { Button } from './ui/Button';
import { ogreticiBitis } from './ui/ogreticiWin';
import { ustaBust } from './ui/ustaCiz';
import { panel, txt } from './ui/text';
import { icon } from './ui/icons';
import { TasliYazi } from './ui/tasliYazi';
import { tasIsareti } from './view/tasliYazi';
import { TAS_ARA, bosAralik, elGorunur, type Dokun, type ElPlan, type Kutu, type Nokta, type Surukle } from './view/ogreticiEl';
import { OgreticiEl, RESIM_YERI, YUVA, ogreticiResim, type OgreticiResim } from './ui/ogreticiCiz';
import { tileKey } from './textures';

/**
 * Öğretici (yol ve ilerleme: ogretici.ts · pencereler: ui/ogreticiWin.ts):
 * - **Bölümler** ('long', hiç okey oynamamış biri için): 5 bölüm. Her bölüm kendi hazır masasıyla başlar,
 *   bitince kaydedilir; kutuda bölümün görevleri tek tek işaretlenir.
 * - **Ek konular** ('ek'): özel eller, puan, eşli oyun. "Okeyle bitiş" ('okey') kendi hazır elidir.
 * - **Kısa** ('basic', ~3 dk, okey bilen için): hazır bir 3'lü Küt eli baştan sona oynanır.
 * Her adımda tek cümle vardır, gerekçesi "Neden?" düğmesindedir. Ekran kararır; seçilecek taş ve gidilecek
 * yer yuvarlak ışıkla gösterilir; çizilmiş bir el hareketin kendisini yapar (view/ogreticiEl.ts), okunan adımlarda
 * küçük taşlı bir resim durur (ui/ogreticiCiz.ts). Oyuncu yanlış bir şey yaparsa (eksik/fazla/yanlış taş, yanlış yere bırakma,
 * uzun süre hareketsizlik) kutunun altında kısa bir yönlendirme çıkar; senaryo hiçbir durumda kilitlenmez.
 */

export type TutorialStage = 'basic' | 'okey' | 'long' | 'ek';

/** Masanın öğretici seçeneği: yalnız `true` kısa öğreticidir. */
export const ogreticiTuru = (t: boolean | TutorialStage | undefined): TutorialStage => (typeof t === 'string' ? t : 'basic');

/** Öğreticiden çıkınca nereye gidilir. */
export type OgreticiCikis = { git: 'menu' } | { git: 'oyun'; el: 'short' | 'full' } | { git: 'ogretici'; tur: TutorialStage; bolum?: number };

const C: Record<string, Color> = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
/** Öğretici kutusunun üst kenarı (kural panelinin altında, destenin üstünde). */
const BOX_TOP = 84;
/** Sol kenarı ve genişliği: Usta'nın sağında; sağ üstteki atılan taş yığını (x≈1074) açıkta kalır. */
const BOX_X = 262;
const BOX_W = 772;
/** Sağdaki düğmelerin sütunu (Neden? · Devam). */
const DUGME_W = 124;
/** Usta'nın büstü (daire ortası, çap): üstteki rakibin attığı taşla (y 146'ya iner) soldakinin perleri (y 245) arasında. */
export const TUT_USTA = { x: 206, y: 196, boy: 94 };
/** Bu kadar süre hareketsiz kalınca kutunun altında ipucu yazısı çıkar (§26 A5). */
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

const pendingIs = (game: Game, spec: string) => {
  const pd = game.state.pendingDiscard;
  return !!pd && !pd.tile.joker && pd.tile.color === C[spec[0]] && pd.tile.value === Number(spec.slice(1));
};

/** Botun elindeki belirli taşı atması; o taş elinde yoksa ya da atamıyorsa null. */
const atar = (game: Game, seat: number, spec: string): Action | null => {
  const t = game.state.phase === 'action' ? game.legalDiscards(seat).find((x) => !x.joker && x.color === C[spec[0]] && x.value === Number(spec.slice(1))) : undefined;
  return t ? { type: 'discard', tileId: t.id } : null;
};

/**
 * Kısa öğretici: Bot 1 sarı 3 atar, Bot 2 almaz (sen istersin), Bot 3 sana işe yaramaz siyah 11'i atar.
 * Bot 2 ortadan çektiği mavi 13'ü atar: siyah 11'in eşini atsaydı onu yandan alan Bot 3 kendi siyah 11'ini atamazdı.
 */
const BASIC_SCRIPT: BotScript = (game, seat) => {
  const s = game.state;
  if (s.phase === 'draw' && seat === 2 && pendingIs(game, 'y3')) return { type: 'drawDeck' };
  return seat === 1 ? atar(game, 1, 'y3') : seat === 2 ? atar(game, 2, 'b13') : seat === 3 ? atar(game, 3, 'k11') : null;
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

/** Öğretici eli kurar. Bölümlerde ve ek konularda `section` hazır masanın sırasıdır. */
export function setupTutorialGame(game: Game, stage: TutorialStage = 'basic', section = 0) {
  script = null;
  if (stage === 'okey') setupOkey(game);
  else if (stage === 'basic') setupBasic(game);
  else {
    const sec = bolum(stage, section);
    deal(game, sec.setup);
    script = sec.bot ?? null;
  }
}

/** Bu öğretici eşli masada mı geçer (denetleyici oyunu ve adları buna göre kurar). */
export const ogreticiEsli = (stage: TutorialStage, section = 0): boolean => (stage === 'long' || stage === 'ek') && !!bolum(stage, section).team;

/** Öğretici masasının açılış verisi (TableData). */
export const ogreticiMasasi = (tur: TutorialStage, bolum = 0) => ({ mode: ogreticiEsli(tur, bolum) ? ('team' as const) : ('solo' as const), tutorial: tur, tutorialSection: bolum });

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
  /** Karşıdaki oyuncunun koltuk kartı. */
  partner(): SpotRect;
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
  /** Parmak ekranda mı (taş sürükleniyor ya da basılı). */
  tutuyor(): boolean;
  /** Istakada verilen yere en yakın boş yuva. */
  bosYuva(x: number, y: number): { x: number; y: number } | null;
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
  /** Yalnız aydınlansın: çevresine halka çizilmez. */
  halkasiz?: boolean;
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
    let li = 0;
    // halkalar ve etiketler durur: ekranda kıpırdayan tek şey hareketi gösteren eldir
    for (const s of spots) {
      if (s.halkasiz) continue;
      const color = s.tone === 'no' ? 0xe0574a : UI.gold;
      this.rings.lineStyle(3, color, 0.8 * this.level);
      this.rings.strokeEllipse(s.x, s.y, s.rx * 2 + 9, s.ry * 2 + 9);
      if (!s.label) continue;
      const l = this.label(li++);
      l.setText(s.label)
        .setRenk(s.tone === 'no' ? '#ffffff' : '#2a1d02', s.tone === 'no' ? '#c0392b' : '#f2c14e')
        .setAlpha(this.level)
        .setVisible(true);
      // üstte yer yoksa altına yaz (ya da istenirse sağına)
      const above = s.y - s.ry - 12;
      if (s.labelAt) l.setOrigin(0, 0).setPosition(s.labelAt.x, s.labelAt.y + 2);
      else if (s.labelPos === 'right') l.setOrigin(0, 0.5).setPosition(s.x + s.rx + 12, s.y);
      else if (s.labelPos === 'left') l.setOrigin(1, 0.5).setPosition(s.x - s.rx - 12, s.y);
      else if (s.labelPos === 'below' || above - l.height < 6) l.setOrigin(0.5, 0).setPosition(s.x, s.y + s.ry + 12);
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
type Target = 'partner' | 'lay' | 'meld' | 'discard' | 'center' | 'deck' | 'rule' | 'stage' | 'side' | 'rotate' | 'claim' | 'sort' | 'rack';

/** Adım başladığında sayaçların değeri (adım içinde yapılanı ayırmak için). */
interface Base {
  moves: number;
  sorts: number;
  kutSorts: number;
}

/** Yanlış hamleden dönüş: elin göstereceği hareket. */
type Kurtar = { tur: 'geriAl' } | { tur: 'birak' | 'ekle'; id: number };

interface Step {
  title: string;
  /** Bölümün görev satırındaki kısa adı; yoksa adım görev sayılmaz (anlatım, bekleme, sırayı bitirme). */
  gorev?: string;
  /** Ne yapıyoruz: tek cümle. Taşlar `{k4}` işaretiyle yazılır (view/tasliYazi): ekranda küçük taş resmi. */
  text: string;
  /** Neden yapıyoruz ("Neden?" düğmesiyle açılır). */
  why?: string;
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
  /** Kutunun altında duran küçük taşlı resim. */
  resim?: OgreticiResim;
  /** El taşları tek tek seçmez: ilkine basılı tutar, hepsi birlikte kalkar. */
  basili?: boolean;
  /** Per düğmelerle dizilir: el taşlara, sonra Per Ekle ve Yere Koy'a dokunur (1-2-3). */
  dugmeyle?: boolean;
  /** Perdeki okey alınır: taş onun yerine gider, okey ıstakaya gelir. */
  okeyAl?: boolean;
  /** Yan taş ıstakada bu taşların yanına gelir. */
  yanina?: string[];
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
/** Beklerken: yapılacak iş yok, kutu soluklaşır (masadaki hamleler görünsün). */
const waitStep = (text: string, done: (s: GameState) => boolean): Step => ({ title: 'Rakipler oynuyor', text, done });

/** Kısa öğretici (okey ya da Küt bilen için, §26 A3). */
const BASIC: Step[] = [
  {
    title: 'Başlıyoruz',
    resim: 'kural',
    text: "Amaç: taşlarını perlere dizip eli ilk bitirmek. Bu elin kuralı 3'lü Küt (sol üstte).",
    why: "3'lü Küt: aynı sayıdan 3 farklı renk taş. El bitince elinde kalan her taş sana ceza yazar; en az puanla oyunu bitiren kazanır.",
    info: true,
    target: 'rule',
    done: () => false,
  },
  {
    title: 'Yan çevir',
    resim: 'cevir',
    text: "{k4}, yerdeki {k1}{k2}{k3} serisine uyuyor ama kuralın kapalı. İki kez dokun, yan dönsün.",
    why: 'Yerdeki bir pere uyan taşa İŞLEK denir; yere atarsan +50 ceza. Yan çevirmek yalnız senin gördüğün bir hatırlatma: kural açılınca bu taşı işleyeceksin.',
    tiles: ['r4'],
    target: 'rotate',
    done: (s, c) => {
      const t = find(s, 'r4');
      return !t || c.rotated().has(t.id);
    },
  },
  {
    title: 'Kuralı aç',
    text: "{k7}{m7}{y7}'yi seç, kendi alanına sürükle: kural açılsın. (Ya da Per Ekle → Kuralı Aç.)",
    why: "Kural açılmadan hiçbir per yere inmez, taş da işleyemezsin. Üç 7 aynı sayıda 3 farklı renk: tam 3'lü Küt.",
    tiles: ['r7', 'b7', 'k7'],
    target: 'lay',
    done: (s) => s.players[0].opened,
  },
  {
    title: 'Taş at',
    text: "Her sıra bir taş atarak biter: {y1}'i seç → Taş At (ya da atma yerine sürükle).",
    why: '{y1} hiçbir perine uymuyor, yerde de yeri yok: en gereksiz taşın o. Açtığın sırada fazlalıklar inmez, sonraki sırayı bekle.',
    tiles: ['k1'],
    target: 'discard',
    done: (s) => !myAction(s),
  },
  waitStep('Atılan taş, sıradakinin "yan taşı" olur. O almazsa diğerlerine "ister misin?" diye sorulur.', claimToMe),
  {
    title: 'Yan taşı iste',
    text: "Bot 1 {s3} attı, Bot 2 almadı. {s4}{s5}{s6}'na uyuyor: İSTE'ye bas.",
    why: 'Sıran gelmeden de yan taşı isteyebilirsin: yan taşla birlikte ortadan 1 taş daha alırsın, elin 2 taş büyür. Perine uyan taş için değer.',
    target: 'claim',
    allow: ['claim'],
    done: (s) => has(s, 'y3'),
  },
  waitStep('İstediğin için ortadan {k5} de geldi. Sıra sana dönüyor.', myDrawPhase),
  {
    title: 'Ortadan çek',
    text: "Bot 3'ün attığı {y11} işine yaramaz: almıyoruz, ortadaki desteye dokun.",
    why: 'Bot 3 senden önce oynar: attığı taş senin yan taşındır (sol altta). İşine yaramayanı alırsan elin kalabalıklaşır.',
    target: 'deck',
    done: (s) => myAction(s),
  },
  {
    title: 'Istakayı diz',
    text: 'Istaka düğmesine bas → Seri diz: taşlar renk ve sayıya göre yan yana dizilsin.',
    why: '{s3} ıstakanın sonuna gelmişti. Istaka menüsü taşları seri ya da küt düzenine sokar; istediğin zaman elle de taşıyabilirsin.',
    target: 'sort',
    done: (_s, c, b) => c.sorts().seri > b.sorts,
  },
  {
    title: 'Per diz',
    basili: true,
    text: "{s3}'e basılı tut, {s3}{s4}{s5}{s6} birlikte kalksın: alanına sürükle, sonra Yere Koy'a bas.",
    why: "Öner → Yere Koy da olur: Öner hazır perleri bulur, tekrar bastıkça sıradaki gelir (Öneri 2/3). Kuralı açtığın için artık başka perler de dizebilirsin.",
    tiles: ['y3', 'y4', 'y5', 'y6'],
    target: 'lay',
    done: (s) => mySeri(s, 'y', 3),
  },
  {
    title: 'İşle',
    text: "Yan çevirdiğin {k4}'ü, sonra {k5}'i Bot 1'in {k1}{k2}{k3} serisine işle: seç → seriye dokun.",
    why: 'Kural açık olduğu için artık işleyebilirsin (sürüklemek de olur). Her işlediğin taş elinden çıkar; bu iki taşı yere atsaydın her biri +50 ceza olurdu.',
    tiles: ['r4', 'r5'],
    melds: [901],
    target: 'meld',
    done: (s) => !has(s, 'r4') && !has(s, 'r5'),
  },
  {
    title: 'Okeyi al',
    okeyAl: true,
    text: "{m9}'u seç → Bot 1'in 9 kütüne dokun: okey senin olur.",
    why: "Okey her taşın yerine geçer. O kütte eksik {m9}'un yerini tutuyor; gerçek {m9} sende. Değiştirince okeyi alırsın, Bot 1'e +50 ceza.",
    tiles: ['b9'],
    melds: [902],
    target: 'meld',
    done: (s) => has(s, 'J'),
  },
  {
    title: 'Okeyle diz',
    text: "Okey + {s12} + {s13}'ü seç, alanına sürükle (ya da Per Ekle), sonra Yere Koy'a bas.",
    why: 'Okey {s11} yerine geçer: 11-12-13 serisi olur, elinde tek taş kalır. Okeyi saklamak da bir yol: sonda örneğini gösteriyoruz.',
    tiles: ['J', 'y12', 'y13'],
    target: 'lay',
    done: (s) => s.players[0].hand.length <= 1 || over(s),
  },
  {
    title: 'Bitir!',
    text: 'Son taşını ({y2}) ortaya vur: Bitir! İstersen önce okeyle bitişi gör.',
    why: 'Son taş yana atılmaz, ortaya vurulur ve el biter. Elinde taş kalmadığı için sana ceza yazılmaz; rakiplerin elinde kalanlar onlara ceza olur.',
    tiles: ['k2'],
    target: 'center',
    offerExample: true,
    done: over,
  },
];

const OKEY: Step[] = [
  {
    title: 'Okeyi saklamak',
    text: 'Okeyi yere koymayıp elde tutmak: OKEYİ SAKLAMAK. Son taşın okey olursa puanlar ×2.',
    why: 'Kuralını açtın; elinde okey, {m6} ve {y12} var. Riski de var: el başkası bitirirse elinde kalan okey sana +50 ek ceza yazar.',
    info: true,
    tiles: ['J'],
    spotLabel: 'Okeyi elde tut',
    done: () => false,
  },
  {
    title: 'İşe yaramayanı at',
    text: '{y12} hiçbir pere uymuyor: seç → Taş At (ya da atma yerine sürükle).',
    why: "Okeyi atmıyoruz; {m6} da Bot 1'in {m3}{m4}{m5} serisine işlenecek. En gereksiz taşın {y12}.",
    tiles: ['k12'],
    target: 'discard',
    done: (s) => !myAction(s),
  },
  waitStep('Herkes kuralını açmış, serilerini dizmiş: gelen taşları bu perlere işleyebilirsin. Sıra sana gelecek.', myDrawPhase),
  {
    title: 'Ortadan çek',
    text: 'Yan taş işine yaramıyor: almıyoruz, ortadaki desteye dokun.',
    why: 'İşe yaramayan yan taşı alırsan elin kalabalıklaşır, okeyle bitmek uzar. Ortadan gelen taş belki bir pere uyar.',
    target: 'deck',
    done: (s) => myAction(s),
  },
  {
    title: "{s11}'i işle",
    text: "{s11} geldi! Seç → Bot 3'ün {s8}{s9}{s10} serisine dokun ya da sürükle.",
    why: '{s11} o serinin sonuna uyuyor. Okeyle bitmek için elinde okeyden başka taş kalmamalı: işleyerek elinden çıkarıyoruz.',
    tiles: ['y11'],
    melds: [912],
    target: 'meld',
    done: (s) => !has(s, 'y11'),
  },
  {
    title: "{m6}'yı işle",
    text: "{m6}'yı seç → Bot 1'in {m3}{m4}{m5} serisine dokun ya da sürükle.",
    why: '{m6} da o serinin sonuna uyuyor. Bunu da işleyince elinde yalnız okey kalacak.',
    tiles: ['b6'],
    melds: [911],
    target: 'meld',
    done: (s) => !has(s, 'b6'),
  },
  {
    title: 'Okeyle bit!',
    text: 'Elinde yalnız okey kaldı: ortaya vur, OKEYLE BİT!',
    why: 'Okeyi bir pere işleyip başka bir taşla da bitebilirdin ama o normal bitiş (×1) olurdu. Okeyi son taş olarak vurmak puanları ×2 yapar.',
    tiles: ['J'],
    target: 'center',
    done: over,
  },
];

// ------------------------------------------------------------------ bölümler ve ek konular

interface Section {
  setup: DealSpec;
  bot?: BotScript;
  /** Perler yalnız kendi alanında hazırlanır, yere inmez (Kuralı Aç kapalı). */
  stageOnly?: boolean;
  /** Bölümün başında yan çevrili gelen taş (önceki bölümde çevrilmişti). */
  rotated?: string;
  /** Eşli masa: karşıdaki oyuncu ortak. */
  team?: boolean;
  /** Kutunun üst kenarı başka yerdeyse (karşıdaki oyuncunun perleri açıkta kalsın). */
  kutuY?: number;
  steps: Step[];
}

/** Beş bölüm (sıra ve adlar: ogretici.ts BOLUMLER). Her bölüm kendi masasıyla başlar. */
const LONG: Section[] = [
  {
    // Taşlar ve perler. Perler kendi alanında gösterilir, yere inmez: kural kilidi bu bölümde yok (gerçek kural değişmez)
    setup: { me: 'r3 y3 b3 k3 r8 r8 J b5 b6 b7 y10 k12 r13 y1' },
    stageOnly: true,
    steps: [
      {
        title: 'Taşlar',
        text: "Taşlar 4 renktir: {k3}{s3}{m3}{y3}. Her rengin 1'den 13'e sayıları var.",
        why: 'Alttaki tahta senin ıstakan: elindeki taşlar orada durur, onları yalnız sen görürsün.',
        info: true,
        tiles: ['r3', 'y3', 'b3', 'k3'],
        spotLabel: '4 renk',
        done: () => false,
      },
      {
        title: 'Her taştan iki tane',
        text: 'Her taştan ikişer tane vardır: bak, elinde iki {k8} var.',
        why: 'Bu yüzden bir taşı başka biri de tutuyor olabilir; aynı taşın ikinci kopyası her zaman bir yerdedir.',
        info: true,
        tiles: ['r8', 'r8'],
        spotLabel: 'İki {k8}',
        done: () => false,
      },
      {
        title: 'Okey',
        resim: 'okey',
        text: 'Bu taş OKEY: her taşın yerine geçer, perinde eksik olan taşı tamamlar.',
        why: 'Okey çok değerlidir. Ama el sonunda elinde kalırsa sana fazladan ceza yazar: ya bir perde kullanırsın ya da son taş olarak vurursun.',
        info: true,
        tiles: ['J'],
        spotLabel: 'Okey',
        done: () => false,
      },
      {
        title: 'Istakanı düzenle',
        gorev: 'Taş taşı',
        text: 'Taşlarını istediğin gibi diz: bir taşı sürükle, ıstakada boş bir yere bırak.',
        why: 'Aynı renkleri ya da aynı sayıları yan yana koymak, neyin eksik olduğunu görmeni kolaylaştırır.',
        target: 'rack',
        // yalnız tek taşı başka bir yuvaya taşımak sayılır (toplu taşıma ve aynı yere bırakma sayılmaz)
        done: (_s, c, b) => c.rackMoves() > b.moves,
      },
      {
        title: 'Per',
        resim: 'per',
        text: 'PER: yere dizilen en az 3 taşlık grup. İki çeşidi var: KÜT ve SERİ.',
        why: 'Oyunun amacı taşlarını perlere dizmek: el bitince yere dizdiğin taşlar ceza yazmaz, elinde kalanlar yazar.',
        info: true,
        done: () => false,
      },
      {
        title: 'Küt diz',
        gorev: 'Küt diz',
        text: "KÜT: aynı sayı, farklı renkler. {k3}{s3}{m3}{y3}'ü seç, kendi alanına (ıstakanın üstüne) sürükle.",
        why: 'Bir kütte aynı renkten iki taş olmaz: en az 3, en fazla 4 taş (4 renk).',
        tiles: ['r3', 'y3', 'b3', 'k3'],
        target: 'stage',
        done: (s, c) => stagedAs(s, c, ['r3', 'y3', 'b3', 'k3'], 'kut'),
      },
      {
        title: 'Seri diz',
        gorev: 'Seri diz',
        text: "SERİ: aynı renk, art arda sayılar. {m5}{m6}{m7}'yi seç, kendi alanına sürükle.",
        why: "Seri en az 3 taştır; 1'den 13'e kadar gider, 13'ten 1'e dönmez. Yere dizerken bir seri en fazla 5 taş olur.",
        tiles: ['b5', 'b6', 'b7'],
        target: 'stage',
        done: (s, c) => stagedAs(s, c, ['b5', 'b6', 'b7'], 'seri'),
      },
    ],
  },
  {
    // Sıra sende
    setup: { me: 'y4 y5 r9 b9 k2 r11 b12 y1 k6 r13 b1 k13 y10 r2', phase: 'draw', pending: { from: 3, spec: 'y6' }, draws: ['b7'] },
    steps: [
      {
        title: 'Sıra sende',
        resim: 'sira',
        text: 'Her sıra üç iştir: bir taş al, oyna, bir taş at. Taşı yandan ya da ortadan alırsın.',
        why: 'Solundaki oyuncunun attığı taş senin "yan taşın"dır (sol altta). Ortadaki deste kapalıdır: ne geleceğini bilmezsin.',
        info: true,
        done: () => false,
      },
      {
        title: 'Yan taşı al',
        yanina: ['y4', 'y5'],
        gorev: 'Yan taşı al',
        text: "Bot 3 {s6} attı, {s4}{s5}'inle seri olur. Sol alttaki taşa dokun ya da ıstakana sürükle.",
        why: 'İşine yarayan yan taşı almak, ortadan rastgele çekmekten iyidir.',
        target: 'side',
        allow: ['takeDiscard'],
        done: (s) => has(s, 'y6') && myAction(s),
      },
      {
        title: 'Taş at',
        gorev: 'Taş at',
        text: "Şimdi bir taş at: {y13}'ü seç → Taş At (ya da atma yerine sürükle).",
        why: 'Her sıra bir taş atarak biter. İşe yaramayan, sayısı yüksek taşlardan kurtulmak cezanı azaltır.',
        tiles: ['k13'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
      waitStep('Herkes sırayla oynar. Attığın taş, sıradakinin yan taşı olur.', myDrawPhase),
      {
        title: 'Ortadan çek',
        gorev: 'Ortadan çek',
        text: 'Bu sefer ortadaki desteye dokun.',
        why: 'Yan taş işine yaramıyor: işe yaramayan taşı almak elini kalabalıklaştırır.',
        target: 'deck',
        done: (s) => myAction(s),
      },
      {
        title: 'Taş at',
        text: "Sıranı bitirmek için her zaman bir taş atarsın: {k13}'ü at.",
        tiles: ['r13'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
    ],
  },
  {
    // Kuralı aç
    setup: {
      me: 'r7 b7 k7 r4 y10 y11 b12 r9 k3 y2 b5 k11 r13 k1',
      melds: [{ owner: 1, kind: 'seri', spec: 'r1 r2 r3', id: 901 }],
      draws: ['y9'],
    },
    steps: [
      {
        title: 'El kuralı',
        resim: 'kural',
        text: "Her elin bir KURALI var (sol üstte). Bu elin kuralı 3'lü Küt: aynı sayıdan 3 farklı renk.",
        why: 'Kurala uyan peri ilk kez yere indirmeye KURALI AÇMAK denir. Kuralı açmadan hiçbir per yere inmez. Tam oyun 15 eldir, her elin kuralı farklıdır.',
        info: true,
        target: 'rule',
        done: () => false,
      },
      {
        title: 'Yan çevir',
        resim: 'cevir',
        gorev: 'Yan çevir',
        text: '{k4}, yerdeki {k1}{k2}{k3} serisine uyuyor: İŞLEK taş. İki kez dokun, yan dönsün.',
        why: 'İşlek taşı atarsan +50 ceza yersin, kuralın kapalıyken işleyemezsin de. Yan çevirmek yalnız senin gördüğün bir hatırlatma: sonra işleyeceksin.',
        tiles: ['r4'],
        target: 'rotate',
        done: (s, c) => {
          const t = find(s, 'r4');
          return !t || c.rotated().has(t.id);
        },
      },
      {
        title: 'Kuralı aç',
        gorev: 'Kuralı aç',
        text: "{k7}{m7}{y7}'yi alanına sürükle: kural açılsın.",
        why: "Üç 7 aynı sayı, üç farklı renk: tam 3'lü Küt. Açtığın sırada başka per inmez, işleme de yapılmaz; sonraki sırayı beklersin.",
        tiles: ['r7', 'b7', 'k7'],
        target: 'lay',
        done: (s) => s.players[0].opened,
      },
      {
        title: 'Taş at',
        text: "Sıranı bitir: {k13}'ü at. {k4} elinde kalsın.",
        why: '{k4} işlek: atarsan ceza. İşe yaramayan bir taş atarak cezadan kurtuluyorsun.',
        tiles: ['r13'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
      waitStep('Sonraki sıranda per dizebilir, taş işleyebilirsin.', myDrawPhase),
      {
        title: 'Ortadan çek',
        text: 'Sıra sende: ortadaki desteye dokun.',
        why: 'Yan taş işine yaramıyor, ortadan çekiyoruz.',
        target: 'deck',
        done: (s) => myAction(s),
      },
      {
        title: 'Per diz',
        dugmeyle: true,
        gorev: 'Per diz',
        text: "{s9} geldi! {s9}{s10}{s11}'i seç → Per Ekle → Yere Koy. (Sürüklemek de olur.)",
        why: 'Kural açıldıktan sonra her sırada istediğin kadar per dizebilirsin. Düğmeyle önce hazırlarsın, sonra onaylarsın. Öner düğmesi hazır perleri senin yerine bulur.',
        tiles: ['y9', 'y10', 'y11'],
        target: 'lay',
        done: (s) => mySeri(s, 'y', 9),
      },
    ],
  },
  {
    // İşle, okeyi al
    setup: {
      me: 'r4 y12 b9 b2 b5 k11 b13 k3',
      opened: true,
      melds: [
        { owner: 1, kind: 'seri', spec: 'r1 r2 r3', id: 901 },
        { owner: 1, kind: 'kut', spec: 'y9 k9 r9 J', id: 902 },
        { owner: 0, kind: 'kut', spec: 'y7 b7 k7', id: 921 },
        { owner: 0, kind: 'seri', spec: 'y9 y10 y11', id: 922 },
      ],
    },
    rotated: 'r4',
    steps: [
      {
        title: 'Rakibin perine işle',
        gorev: 'Rakibe işle',
        text: "Kuralın açık! Yan çevirdiğin {k4}'ü seç → Bot 1'in {k1}{k2}{k3} serisine dokun ya da sürükle.",
        why: 'Yerdeki pere taş eklemeye İŞLEMEK denir. Başkasının perine de işleyebilirsin: taş elinden çıkar, ceza yazmaz.',
        tiles: ['r4'],
        melds: [901],
        target: 'meld',
        done: (s) => !has(s, 'r4'),
      },
      {
        title: 'Kendi perine işle',
        gorev: 'Kendine işle',
        text: '{s12} de senin {s9}{s10}{s11} serine uyuyor: onu da işle.',
        why: 'Her işlediğin taşla elin küçülür; el bitince daha az ceza yazarsın.',
        tiles: ['y12'],
        melds: [922],
        target: 'meld',
        done: (s) => !has(s, 'y12'),
      },
      {
        title: 'Okey kimin yerinde?',
        resim: 'degis',
        text: "Bot 1'in 9 kütündeki okey, eksik {m9}'un yerini tutuyor. Gerçek {m9} sende!",
        why: 'Okeyin yerini tuttuğu gerçek taş sendeyse, o taşı koyup okeyi alabilirsin.',
        info: true,
        tiles: ['b9'],
        spotLabel: '{m9}',
        done: () => false,
      },
      {
        title: 'Okeyi al',
        okeyAl: true,
        gorev: 'Okeyi al',
        text: "{m9}'u seç → Bot 1'in 9 kütüne dokun: {m9} yerine geçer, okey senin olur.",
        why: 'Okeyi kaptırana +50 ceza yazılır. Okey artık senin: istediğin perde kullanabilirsin.',
        tiles: ['b9'],
        melds: [902],
        target: 'meld',
        done: (s) => has(s, 'J'),
      },
      {
        title: 'Taş at',
        text: "Sıranı bitir: {y11}'i at.",
        tiles: ['k11'],
        target: 'discard',
        done: (s) => !myAction(s),
      },
    ],
  },
  {
    // İste ve bitir: isteyince gelen ek taş (y8) seriyi uzatır, okeyle ikinci seri iner, son taş ortaya vurulur
    setup: {
      me: 'y5 y6 J r12 r13',
      opened: true,
      melds: [{ owner: 0, kind: 'kut', spec: 'r9 b9 k9', id: 921 }],
      bots: { 2: 'y7' },
      current: 2,
      draws: ['y8', 'k10', 'k2'],
    },
    bot: (game, seat) => {
      const s = game.state;
      if (s.phase === 'draw' && seat === 3 && pendingIs(game, 'y7')) return { type: 'drawDeck' };
      // Bot 3 çektiği siyah 10'u atar: "Almıyoruz" denen yan taş gerçekten işe yaramasın (kırmızı 11 gelse okeyle bitirirdi)
      return seat === 2 ? atar(game, 2, 'y7') : seat === 3 ? atar(game, 3, 'k10') : null;
    },
    steps: [
      waitStep('Bot 2 bir taş atacak. Sıradaki Bot 3 almazsa, sıran gelmeden sana sorulacak.', claimToMe),
      {
        title: 'Yan taşı iste',
        gorev: 'İste',
        text: "Bot 2 {s7} attı, Bot 3 almadı. {s5}{s6}'na uyuyor: İSTE'ye bas.",
        why: 'İsteyen yan taşla birlikte ortadan 1 taş daha alır: elin 2 taş büyür. Bu yüzden yalnız gerçekten işine yarayan taşı iste.',
        target: 'claim',
        allow: ['claim'],
        done: (s) => has(s, 'y7'),
      },
      waitStep('İstediğin için ortadan {s8} de geldi. Sıra sana dönüyor.', myDrawPhase),
      {
        title: 'Ortadan çek',
        text: 'Sıra sende: ortadaki desteye dokun.',
        why: 'Yan taş işine yaramıyor.',
        target: 'deck',
        done: (s) => myAction(s),
      },
      {
        title: 'Seriyi diz',
        gorev: 'Seri diz',
        text: "{s5}{s6}{s7}{s8}'i seç, kendi alanına sürükle, sonra Yere Koy'a bas.",
        why: 'İstediğin taşla serin tamamlandı, ortadan gelen de sonuna uydu. Bir seri yere en fazla 5 taşla dizilir.',
        tiles: ['y5', 'y6', 'y7', 'y8'],
        target: 'lay',
        done: (s) => mySeri(s, 'y', 5),
      },
      {
        title: 'Okeyle diz',
        gorev: 'Okeyle diz',
        text: "Okey + {k12} + {k13}'ü seç, kendi alanına sürükle, sonra Yere Koy'a bas.",
        why: "Okey eksik {k11}'in yerine geçer: 11-12-13 serisi olur. Okeyi saklayıp onunla bitmek de bir yol: ek konulardaki Okeyle bitiş.",
        tiles: ['J', 'r12', 'r13'],
        target: 'lay',
        done: (s) => s.players[0].hand.length <= 1 || over(s),
      },
      {
        title: 'Ortaya vur',
        gorev: 'Bitir',
        text: "Tek taşın kaldı: {y2}'yi ortaya vur (desteye sürükle ya da dokun). El biter!",
        why: 'Son taş yana atılmaz, ortaya vurulur. Eli bitiren −50 puan alır; diğerleri elinde kalanı ceza yazar.',
        tiles: ['k2'],
        target: 'center',
        done: over,
      },
    ],
  },
];

/** Yalnız okunan ek konuların masası (sıra sende, elde her çeşit taş). */
const OKU_MASA: DealSpec = { me: 'r3 y3 b3 k3 r8 r8 J y10 b11 k12 r13 y1 b6 k9' };

/** Ek konular (sıra ve adlar: ogretici.ts EK_KONULAR; "Okeyle bitiş" kendi hazır elidir). */
const EK: Section[] = [
  {
    // Özel eller
    setup: OKU_MASA,
    steps: [
      {
        title: 'Özel eller',
        text: '15 elin son ikisi farklıdır: 14. el ÇİFT ELİ, 15. el ELDEN BİTME.',
        why: 'Öbür ellerde önce kuralı açarsın. Sol üstteki kural kartı hangi elde olduğunu her zaman gösterir.',
        info: true,
        target: 'rule',
        done: () => false,
      },
      {
        title: 'Çift Eli',
        resim: 'cift',
        text: 'ÇİFT: aynı renk ve sayıdan iki taş. Çift Eli tam 5 çiftle açılır, puanlar ×2.',
        why: "Açtıktan sonra çift, seri ve küt dizilir. Atılan taşın eşi sendeyse sıran gelmeden 'Çifti bende' diyerek alırsın. Basılı tutunca yan yana duran çift birlikte kalkar.",
        info: true,
        tiles: ['r8', 'r8'],
        spotLabel: 'Çift',
        done: () => false,
      },
      {
        title: 'Elden Bitme',
        text: 'Son elde kuralı açmazsın: bütün elini tek seferde perlere dizip bitirirsin.',
        why: "Bu elde yere tek tek per inmez, işleme de yoktur: taşlarını ıstakada hazırlarsın. Elin hazır olunca 'Elden Bit' düğmesi dizer ve son taşı ortaya vurur.",
        info: true,
        done: () => false,
      },
    ],
  },
  {
    // Puan
    setup: OKU_MASA,
    steps: [
      {
        title: 'Elinde kalan taşlar',
        resim: 'ceza',
        text: 'El bitince elinde kalan taşlar ceza yazar: 10 ve üstü 10, okey 25.',
        why: "1'den 9'a kadar her taş kendi sayısı kadar yazar. Yere dizdiğin ve işlediğin taşlar ceza yazmaz.",
        info: true,
        tiles: ['J'],
        spotLabel: '25 ceza',
        done: () => false,
      },
      {
        title: 'Kazanan',
        text: 'Eli bitiren −50 alır. Bütün eller oynanınca en DÜŞÜK puan kazanır.',
        why: 'Tam oyun 15 el, kısa oyun 5 eldir.',
        info: true,
        done: () => false,
      },
      {
        title: 'Ek cezalar',
        text: '+50 ek ceza: işlek taşı atmak, okeyini kaptırmak, elinde okey kalması.',
        why: 'Gerçek oyunda ipucu yok: işlenebilir taşlar parlamaz, işlek taşı atarsan uyarı gelmez. Atmadan önce yerdeki perlere bak.',
        info: true,
        done: () => false,
      },
      {
        title: 'Okeyle bitiş',
        resim: 'okeyle',
        text: 'Son taşın okeyse o elin puanları ×2. Son iki taşın da okeyse ÇİFT OKEY: ×4.',
        why: 'Bütün kuralları menüdeki "Kurallar"dan her zaman okuyabilirsin.',
        info: true,
        done: () => false,
      },
    ],
  },
  {
    // Eşli oyun
    setup: {
      me: 'r4 b2 b5 k11 b13 y9 k3 y13',
      opened: true,
      melds: [
        { owner: 2, kind: 'seri', spec: 'r1 r2 r3', id: 901 },
        { owner: 0, kind: 'kut', spec: 'r7 b7 k7', id: 921 },
        { owner: 1, kind: 'kut', spec: 'r10 y10 k10', id: 931 },
      ],
    },
    team: true,
    kutuY: 186,
    steps: [
      {
        title: 'Ortağın',
        text: 'Eşli oyunda karşındaki oyuncu ortağındır: ikiniz bir takımsınız.',
        why: 'Sıra yine tek tek döner. Kuralı her oyuncu kendisi açar.',
        info: true,
        target: 'partner',
        done: () => false,
      },
      {
        title: 'Ortağının perine işle',
        text: "Ortağının perine de işlersin: {k4}'ü seç → {k1}{k2}{k3} serisine dokun ya da sürükle.",
        why: 'Ortağının perindeki okeyi almak ona ceza yazmaz; rakibin perindeki okeyi alırsan rakibe +50 yazılır.',
        tiles: ['r4'],
        melds: [901],
        target: 'meld',
        done: (s) => !has(s, 'r4'),
      },
      {
        title: 'Puan takımın',
        text: 'Puan takımındır: biriniz eli bitirince takımınız −50 alır.',
        why: 'O elde ortağının elinde kalan taşlar yazılmaz; karşı takım iki elin toplamını yazar.',
        info: true,
        done: () => false,
      },
    ],
  },
];

/** Bölümün ya da ek konunun içeriği; sıra dışı sayı en yakın bölüme çekilir. */
const bolum = (stage: 'long' | 'ek', i: number): Section => {
  const l = stage === 'ek' ? EK : LONG;
  return l[Math.max(0, Math.min(l.length - 1, i))];
};

/** Bölüm kartlarındaki görev sayıları (LONG sırasıyla). */
export const GOREV_SAYISI = LONG.map((x) => x.steps.filter((q) => q.gorev).length);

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
  private countT: Phaser.GameObjects.Text;
  /** Görev satırı (bölümlerde): işaretler ve adlar; adım değişince yeniden kurulur. */
  private gorevC: Phaser.GameObjects.Container;
  private hintT: TasliYazi;
  private next: Button;
  private example: Button;
  private why: Button;
  /** Kutuda cümle yerine gerekçesi okunuyor. */
  private whyOn = false;
  private readonly sec: Section | null;
  private finished = false;
  private rendered = '';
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
    private onExit: (cikis: OgreticiCikis) => void,
    readonly section = 0,
  ) {
    this.sec = stage === 'long' || stage === 'ek' ? bolum(stage, section) : null;
    this.steps = this.sec?.steps ?? (stage === 'okey' ? OKEY : BASIC);
    // Kutu: başlık · tek cümle (ya da gerekçesi) · bölümde görev satırı; sağda düğmeler. Yüksekliği metne göre ayarlanır.
    this.box = scene.add.container(BOX_X + BOX_W / 2, this.sec?.kutuY ?? BOX_TOP).setDepth(3200);
    this.boxBg = scene.add.graphics();
    this.titleT = new TasliYazi(scene, -BOX_W / 2 + 22, 11, '', { size: 20, color: UI.goldHex, weight: 900, kat: 1.35, maxW: 0 });
    this.countT = txt(scene, 0, 15, '', 16, UI.muted, 800);
    this.bodyT = new TasliYazi(scene, -BOX_W / 2 + 22, 42, '', { size: 26, color: '#ffffff', weight: 900, kat: 1.4, maxW: 600, lineSpacing: 2 });
    this.gorevC = scene.add.container(0, 0);
    // kurtarma ipucu: kutunun hemen altında sarı şerit
    this.hintT = new TasliYazi(scene, 0, 0, '', { size: 15, color: '#2a1d02', weight: 900, kat: 1.5, maxW: BOX_W - 60, align: 'center', zemin: { x: 12, y: 6 } })
      .setOrigin(0.5, 0)
      .setRenk('#2a1d02', '#f2c14e')
      .setVisible(false);
    const bx = BOX_W / 2 - 14 - DUGME_W / 2;
    this.next = new Button(scene, bx, 0, DUGME_W, 56, 'Devam', () => this.advance(), UI.green, 21);
    this.example = new Button(scene, bx, 0, DUGME_W, 56, 'Okeyle bitiş', () => this.confirmExample(), UI.amber, 17);
    this.why = new Button(scene, bx, 0, DUGME_W, 48, 'Neden?', () => this.toggleWhy(), UI.slate, 19);
    this.el = new OgreticiEl(scene);
    this.box.add([this.boxBg, this.titleT, this.bodyT, this.countT, this.gorevC, this.hintT, this.next, this.example, this.why]);
    // Usta kutunun solunda durur (kutuyla birlikte soluklaşır, dokunuşa kapalı)
    this.box.add(ustaBust(scene, TUT_USTA.x - this.box.x, TUT_USTA.y - BOX_TOP, TUT_USTA.boy, 'anlatan', { u: 290, lw: 1.15 }));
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
    this.whyOn = false;
    this.onStepStart?.(this.expected());
  }

  /** Şu an anlatım (bilgi) adımında mı: taşlar seçilmez, sürüklenmez; dokunmak "Devam" sayılır. */
  infoStep(): boolean {
    return !this.finished && !!this.steps[this.step].info;
  }

  /** Masadaki yönlendirme şeridi susar mı: sıra oyuncudayken yapılacak iş yalnız kutudadır (rakipler oynarken şerit görünür). */
  seritsiz(): boolean {
    const s = this.getState();
    return this.finished || this.infoStep() || ((s.phase === 'draw' || s.phase === 'action') && s.current === 0) || claimToMe(s);
  }

  /** Anlatım adımında taşa ya da boş yere dokunuldu: "Devam" gibi bir sonraki adıma geç. */
  tapAdvance() {
    const now = this.scene.time.now;
    if (!this.infoStep() || now < this.visibleAt || now - this.lastAdvanceAt < 1000) return;
    if (this.whyOn) return this.toggleWhy(); // gerekçe okunuyordu: önce cümleye dönülür
    this.advance();
  }

  /** Bu bölümde perler yalnız kendi alanında gösterilir; yere inmez (kural kilidi yok). */
  stageOnly(): boolean {
    return !this.finished && !!this.sec?.stageOnly;
  }

  /** Bölümün başında yan çevrili gelmesi gereken taşlar (uzun öğreticide hikâye sürer). */
  initialRotations(s: GameState): number[] {
    const t = this.sec?.rotated && find(s, this.sec.rotated);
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
  note(kind: 'wrongDrop' | 'groupMove' | 'sameSlot' | 'yanGeri' | 'anlatim') {
    if (this.finished) return;
    const st = this.steps[this.step];
    // anlatım adımında taş sürüklenmeye çalışıldı: sessiz kalma
    if (kind === 'anlatim') {
      if (!st.info) return;
      this.noteText = 'Önce kutudaki "Devam"a bas.';
      this.noteUntil = this.scene.time.now + 3500;
      return;
    }
    if (!st.target || st.info) return;
    if (kind !== 'wrongDrop' && st.target !== (kind === 'yanGeri' ? 'side' : 'rack')) return;
    this.noteText =
      kind === 'groupMove'
        ? 'Taşları tek tek taşı: seçili taşlara dokunup bırak, sonra tek bir taşı sürükle.'
        : kind === 'sameSlot'
          ? 'Taş aynı yere döndü: onu başka bir boş yere bırak.'
          : kind === 'yanGeri'
            ? 'Taş geri döndü: ıstakana bırak.'
            : 'Taş geri döndü: ışıklı yere bırak.';
    this.noteUntil = this.scene.time.now + 3500;
  }

  /** "Istakanı düzenle" adımı mı: yalnız tek taş taşımak sayılır, basılı tutmak yan yana peri kaldırmaz. */
  tekTas(): boolean {
    return !this.finished && this.steps[this.step].target === 'rack';
  }

  /** Bu adımda taş kendi alanına per olarak hazırlanmaz: oraya bırakılan taş ıstakaya döner. */
  hazirlikYok(): boolean {
    const t = this.steps[this.step].target;
    return !this.finished && (t === 'rack' || t === 'meld' || t === 'discard');
  }

  /**
   * Işıklı taş ışığın içine bırakıldı mı: 'at' = atma yeri, sayı = işlenecek perin numarası. Işık hedefin kendisinden
   * geniştir; içine bırakılan taş sayılır. Per kendi alanındaysa alanın neresine bırakılsa da o pere işlenir.
   */
  isikta(id: number, x: number, y: number, alanimda = false): 'at' | number | null {
    const st = this.steps[this.step];
    if (this.finished || !this.highlights.has(id)) return null;
    const icinde = (e: Ellipse) => ((x - e.x) / e.rx) ** 2 + ((y - e.y) / e.ry) ** 2 <= 1;
    if (st.target === 'discard') return icinde(dot(this.ctx.discardSpot(), 52)) ? 'at' : null;
    if (st.target !== 'meld') return null;
    for (const m of st.melds ?? []) {
      const r = this.ctx.meld(m);
      const benim = this.getState().melds.some((q) => q.id === m && q.owner === 0);
      if (r && (icinde(around(r, 10)) || (benim && alanimda))) return m;
    }
    return null;
  }

  /**
   * Dizme adımında tek tek bırakılan ışıklı taşlar aynı perde toplanır (üçü per olunca dördüncüsü ayrı pere düşmesin).
   * Eklenecek hazır grubun sırası; -1: yeni grup; null: öğretici karışmaz.
   */
  hazirGrup(id: number, gruplar: number[][]): number | null {
    const t = this.steps[this.step].target;
    if (this.finished || (t !== 'stage' && t !== 'lay') || !this.highlights.has(id)) return null;
    return gruplar.findIndex((g) => g.every((q) => this.highlights.has(q)));
  }

  /** Yapılacak hareketi gösteren el ve anlatım adımının resmi. */
  private el: OgreticiEl;
  private elAd = '';
  private elBasladi = 0;
  private resim: Phaser.GameObjects.Container | null = null;
  private resimAd: OgreticiResim | null = null;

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
      new Button(sc, GAME_W / 2 + 140, y0 + H - 56, 260, 58, 'Anladım, okeyle bitişe geç', () => this.onExit({ git: 'ogretici', tur: 'okey' }), UI.amber, 15),
    ]);
    c.setAlpha(0);
    sc.tweens.add({ targets: c, alpha: 1, duration: 160 });
  }

  private advance() {
    if (this.finished) return;
    if (this.step < this.steps.length - 1) {
      this.step++;
      this.beginStep();
    } else if (this.sec) return this.complete();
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
    const first = `önce bu adımı yap: ${st.title.replace(/!$/, '')}.`;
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
    // bölümün son adımı (bilgi değilse) yapılınca bölüm biter (el sonu ayrıca complete ile)
    const last = this.steps[this.step];
    if (this.sec && this.step === this.steps.length - 1 && !last.info && last.target !== 'center' && last.done(s, this.ctx, this.base)) {
      this.scene.time.delayedCall(700, () => this.complete());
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

  /** "Neden?": cümlenin yerinde gerekçesi okunur; yeniden basınca ya da adım ilerleyince cümle geri gelir. */
  private toggleWhy() {
    if (this.finished) return;
    this.whyOn = !this.whyOn;
    sfx.select();
    this.render();
  }

  private render() {
    const st = this.steps[this.step];
    const key = `${this.step}|${this.whyOn}`;
    if (this.rendered !== key) {
      this.rendered = key;
      const bolumlu = this.stage === 'long';
      this.titleT.setText(bolumlu ? `${this.section + 1} · ${BOLUMLER[this.section].ad}` : st.title);
      this.countT.setText(bolumlu ? '' : `${this.step + 1}/${this.steps.length}`).setX(-BOX_W / 2 + 22 + this.titleT.width + 14);
      const buttons = [st.why ? this.why : null, st.info ? this.next : st.offerExample ? this.example : null].filter((b): b is Button => !!b);
      const wrap = BOX_W - 44 - (buttons.length ? DUGME_W + 12 : 0);
      if (this.whyOn) this.bodyT.setFontSize(19).setWordWrapWidth(wrap).setColor(UI.cream).setText(st.why ?? '');
      else {
        this.bodyT.setFontSize(26).setWordWrapWidth(wrap).setColor('#ffffff').setText(st.text);
        // tek satıra sığmayan cümle iki satırda kalacak kadar küçülür
        if (this.bodyT.satirSayisi > 1) this.bodyT.setFontSize(23);
        if (this.bodyT.satirSayisi > 2) this.bodyT.setFontSize(21);
      }
      // satırlar dengelenir: son satırda tek kelime kalmasın
      const satir = this.bodyT.satirSayisi;
      if (satir > 1)
        for (let w = wrap; w > wrap * 0.6; w -= 40) {
          this.bodyT.setWordWrapWidth(w - 40);
          if (this.bodyT.satirSayisi <= satir) continue;
          this.bodyT.setWordWrapWidth(w);
          break;
        }
      let y = this.bodyT.y + this.bodyT.height;
      if (this.drawGorev(y + 22, wrap)) y += 38;
      // düğmeler alt alta ve kutunun ortasında; iki düğme varsa kutu onlara göre uzar
      const bh = buttons.reduce((a, b) => a + b.height, 0) + (buttons.length - 1) * 10;
      const h = Math.max(Math.ceil(y) + 14, buttons.length ? bh + 28 : 0);
      this.boxH = h;
      this.boxBg.clear();
      // zemin sağda 10 uzar: düğmeler kenardan 24 içeride kalsın
      panel(this.boxBg, -BOX_W / 2, 0, BOX_W + 10, h, 20, UI.panel, 0.95, UI.gold, 1);
      for (const b of [this.next, this.example, this.why]) b.setVisible(buttons.includes(b));
      let by = (h - bh) / 2;
      for (const b of buttons) {
        b.setY(by + b.height / 2);
        by += b.height + 10;
      }
      this.next.setLabel(this.sec && this.step === this.steps.length - 1 ? 'Bitir' : 'Devam');
      this.why.setLabel(this.whyOn ? 'Tamam' : 'Neden?');
    }
    const s = this.getState();
    this.highlights = new Set(findAll(s, st.tiles ?? []).map((t) => t.id));
    this.meldHighlights = new Set(st.melds ?? []);
  }

  /** Bölümün görevleri: yapılan yeşil işaretli, sıradaki altın halkalı. Görevi olmayan yerde satır yoktur. */
  private drawGorev(y: number, maxW: number): boolean {
    const c = this.gorevC;
    c.removeAll(true);
    const gorevler = this.steps.map((q, i) => ({ ad: q.gorev, i })).filter((q) => q.ad);
    if (this.stage !== 'long' || !gorevler.length) return false;
    const sc = this.scene;
    const g = sc.add.graphics();
    c.add(g);
    const sira = gorevler.find((q) => q.i >= this.step)?.i;
    let x = 0;
    for (const q of gorevler) {
      const ok = q.i < this.step;
      const t = txt(sc, x + 30, y, q.ad!, 19, ok ? UI.greenHex : q.i === sira ? '#ffffff' : UI.muted, 900).setOrigin(0, 0.5);
      c.add(t);
      if (ok) {
        g.fillStyle(0x3cbf72, 1).fillCircle(x + 11, y, 11);
        c.add(sc.add.image(x + 11, y, icon('check')).setDisplaySize(14, 14));
      } else g.lineStyle(3, q.i === sira ? UI.gold : 0x7fa8a3, 1).strokeCircle(x + 11, y, 10);
      x += 30 + t.width + 24;
    }
    // dört görev de tek satırda kalır
    const k = Math.min(1, maxW / Math.max(1, x - 24));
    c.setScale(k).setPosition(-BOX_W / 2 + 22, y * (1 - k));
    return true;
  }

  /**
   * Kurtarma sekansları (§26 A5): oyuncu beklenen hamleden saptıysa ne yapacağını söyler ve
   * ışığı doğru yere çevirir. Durumdan okunur; hiçbiri senaryoyu kilitlemez.
   */
  private recovery(s: GameState, st: Step): { text: string; spots: Ellipse[]; el?: Kurtar } | null {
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
      if (extra.length) return { text: 'Fazla taş hazırladın: Geri Al\'a bas, sonra yalnız ışıklı taşları hazırla.', spots: [{ ...around(c.button('cancel'), 6), label: 'Geri Al' }], el: { tur: 'geriAl' } };
      if (staged.length && missing.length) {
        const t = s.players[0].hand.find((x) => x.id === missing[0]);
        return {
          text: `Bir taş eksik: ${t ? tasIsareti(t) : 'ışıklı taş'} de lazım. Onu da sürükleyip hazırladığın perin yanına bırak.`,
          spots: [...spotsOf(missing, 'Bunu da ekle'), around(c.myZone(), -10)],
          el: { tur: 'ekle', id: missing[0] },
        };
      }
    }
    if (st.target === 'stage') {
      // önceki adımda doğru konan per kalabilir; ışıklı taşlardan başka taş içeren grup yanlış
      const prev = this.expected().staged;
      const groups = c.stagedGroups().filter((g) => !sameSet(g, req) && !prev.some((e) => sameSet(g, e)));
      if (groups.some((g) => g.some((id) => !req.includes(id))) || (groups.length > 1 && req.every((id) => groups.some((g) => g.includes(id)))))
        return { text: "Bu per doğru değil: Geri Al'a bas, sonra yalnız ışıklı taşları kendi alanına bırak.", spots: [{ ...around(c.button('cancel'), 6), label: 'Geri Al' }], el: { tur: 'geriAl' } };
      const part = groups.flat();
      if (part.length) {
        const missing = req.filter((id) => !part.includes(id));
        const t = s.players[0].hand.find((x) => x.id === missing[0]);
        return {
          text: `Bir taş eksik: ${t ? tasIsareti(t) : 'ışıklı taş'} de lazım. Onu da kendi alanındaki taşların yanına sürükle.`,
          spots: [...spotsOf(missing, 'Bunu da ekle'), around(c.myZone(), -10)],
          el: { tur: 'ekle', id: missing[0] },
        };
      }
    }
    if (st.target === 'rack' && c.selected().size >= 2)
      return { text: 'Birden çok taş seçili: seçili taşlara dokunup bırak, sonra tek bir taşı sürükle.', spots: [], el: { tur: 'birak', id: [...c.selected()][0] } };
    if (st.target === 'sort' && c.sorts().kut > this.base.kutSorts)
      return { text: "Küt dizdin: bu adımda Istaka → Seri diz'e bas.", spots: [{ ...around(c.button('sort'), 6), label: 'Istaka → Seri diz' }] };
    if (['lay', 'meld', 'discard', 'stage', 'rotate'].includes(st.target) && req.length) {
      const sel = [...c.selected()];
      const wrong = sel.filter((id) => !req.includes(id));
      if (wrong.length) return { text: 'Bu taş değil: yanlış seçtiğin taşa tekrar dokunup bırak, ışıklı taşları seç.', spots: [...spotsOf(wrong, 'Bırak').map((e) => ({ ...e, tone: 'no' as const })), ...spotsOf(req)], el: { tur: 'birak', id: wrong[0] } };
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
    if (st.target === 'partner') return [{ ...lbl(around(c.partner(), 4), 'Ortağın'), labelPos: 'below' }];
    if (st.target === 'deck') {
      if (!myDrawPhase(s)) return [];
      out.push(deckSpot('Buradan çek'));
      if (s.pendingDiscard) out.push(lbl(dot(c.sideSpot(), 48), 'Almıyoruz ✗', 'no'));
      return out;
    }
    if (st.target === 'side') {
      if (!myDrawPhase(s)) return [];
      // yanına geleceği taşlar da aydınlanır (halkasız)
      const yani = findAll(s, st.yanina ?? []).map((t) => c.tilePos(t.id));
      return [lbl(dot(c.sideSpot(), 52), 'Yan taşı al'), ...yani.filter((p): p is Nokta => !!p).map((p) => ({ ...p, rx: 34, ry: 44, halkasiz: true }))];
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
      // işlenecek per baştan aydınlıktır; taş seçilince halkası ve etiketi de çıkar
      for (const id of st.melds ?? []) {
        const r = c.meld(id);
        if (r) out.push(allSel ? lbl(around(r, 10), 'Buraya işle') : { ...around(r, 10), halkasiz: true });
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

  /** Bu adımda elin göstereceği hareket (yapılacak iş yoksa null). */
  private elPlani(): ElPlan | null {
    if (this.finished || this.scene.time.now < this.visibleAt) return null;
    const s = this.getState();
    const st = this.steps[this.step];
    const c = this.ctx;
    const dokun = (ad: string, yer: (Nokta | null)[], o: Partial<Dokun> = {}): ElPlan | null => {
      const l = yer.filter((p): p is Nokta => !!p);
      return l.length ? { tur: 'dokun', ad: `${this.step}.${ad}`, yer: l, kez: 1, ...o } : null;
    };
    // düğmenin sağ alt köşesine dokunur: yazısı açıkta kalır (el ekranın sağına taşmaz)
    const dugme = (ad: string, b: SpotRect, o?: Partial<Dokun>) => dokun(ad, [{ x: Math.min(1236, b.x + b.w * 0.92), y: b.y + b.h * 0.86 }], o);
    if (st.info) {
      if (this.whyOn) return null;
      const b = this.next;
      return dugme('devam', { x: this.box.x + b.x - b.width / 2, y: this.box.y + b.y - b.height / 2, w: b.width, h: b.height }, { kat: 3400, bekle: this.step ? 5000 : 1500 });
    }
    if (!st.target) return null;
    const el = s.players[0].hand;
    const tas = (id: number) => {
      const t = el.find((q) => q.id === id);
      const p = c.tilePos(id);
      return t && p ? { id, k: tileKey(t), x: p.x, y: p.y } : null;
    };
    const taslar = (ids: number[]) => ids.map(tas).filter((t): t is NonNullable<typeof t> => !!t);
    const surukle = (ad: string, l: { k: string; x: number; y: number }[], ye: Nokta | null, kavis: number, o: Partial<Surukle> = {}): ElPlan | null =>
      l.length && ye ? { tur: 'surukle', ad: `${this.step}.${ad}`, tas: l.map((q) => q.k), den: { x: l[0].x, y: l[0].y }, kaynak: l, ye, kavis, ...o } : null;
    const yuva = (p: Nokta): Kutu => ({ x: p.x, y: p.y, ...YUVA });

    if (st.target === 'claim') {
      const b = c.claimButton();
      return b && dugme('iste', b, { kat: 4050 });
    }
    if (st.target === 'deck') return myDrawPhase(s) ? dokun('deste', [{ x: c.deck().x + 26, y: c.deck().y - 10 }]) : null;
    if (st.target === 'side') {
      const t = s.pendingDiscard?.tile;
      if (!myDrawPhase(s) || !t) return null;
      const yan = taslar(findAll(s, st.yanina ?? []).map((q) => q.id)).pop();
      const ye = yan ? c.bosYuva(yan.x + 60, yan.y) : null;
      return ye && surukle('yan', [{ k: tileKey(t), ...c.sideSpot() }], ye, 60, { yuva: [yuva(ye)] });
    }
    if (!myAction(s)) return null;

    const k = this.recovery(s, st)?.el;
    if (k?.tur === 'geriAl') return dugme('geriAl', c.button('cancel'));
    if (k?.tur === 'birak') return dokun(`birak${k.id}`, [this.alt(k.id)]);
    if (k?.tur === 'ekle') {
      // hazırlanan perin sağ ucuna
      const yer = c.stagedIds().filter((id) => this.highlights.has(id)).map((id) => c.tilePos(id)).filter((p): p is Nokta => !!p);
      const uc = yer.sort((a, b) => b.x - a.x)[0];
      const ye = uc ? { x: uc.x + 56, y: uc.y } : null;
      return ye && surukle(`ekle${k.id}`, taslar([k.id]), ye, 30, { yuva: [yuva(ye)] });
    }

    const ids = [...this.highlights];
    const sel = c.selected();
    const secilecek = ids.filter((id) => !sel.has(id));
    if (st.target === 'rotate') return dokun('cevir', [this.alt(ids[0], 14)], { kez: 2 });
    if (st.target === 'sort') {
      const satir = c.istakaRow('seri');
      return satir ? dugme('satir', satir, { kat: 3360 }) : dugme('istaka', c.button('sort'));
    }
    if (st.target === 'rack') {
      // üst sıranın en sağındaki taş, alt sıradaki boş bir yere
      const hepsi = taslar(el.map((t) => t.id)).sort((a, b) => a.y - b.y || b.x - a.x);
      const ye = c.bosYuva(594, 632);
      return ye && surukle('tasi', hepsi.slice(0, 1), ye, -96, { yuva: [yuva(ye)] });
    }
    if (st.target === 'discard') {
      const p = c.discardSpot();
      return surukle('at', taslar(ids.slice(0, 1)), p, 70, { yuva: [{ x: p.x, y: p.y - 2, w: 58, h: 72 }] });
    }
    if (st.target === 'center') return surukle('vur', taslar(ids.slice(0, 1)), c.deck(), 20);
    if (st.target === 'meld') {
      const id = st.melds?.[0];
      const r = id === undefined ? null : c.meld(id);
      if (!r) return null;
      // karşıdaki perin yolu kutunun üstünden geçerdi: orada el önce taşa, sonra pere dokunur
      if (this.sec?.kutuY) return secilecek.length ? dokun(`sec${secilecek[0]}`, [this.alt(secilecek[0])]) : dokun('pere', [{ x: r.x + r.w - 12, y: r.y + r.h - 14 }], { kat: 3400 });
      const orta = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
      const kavis = r.y < c.myZone().y ? 70 : 24; // kendi perlerinin üstünden geçerken onları örtmesin
      const okey = st.okeyAl ? s.melds.find((m) => m.id === id)?.tiles.find((t) => t.joker) : undefined;
      const j = okey && c.tilePos(okey.id);
      const l = taslar(ids.slice(0, 1));
      if (!okey || !j) return surukle(`isle${ids[0]}`, l, orta, kavis, { yuva: [{ ...orta, w: r.w + 6, h: r.h + 6 }] });
      const gel = c.bosYuva(774, 632);
      return surukle('okeyAl', l, j, 60, {
        yuva: [{ ...j, w: 46, h: 60 }, ...(gel ? [yuva(gel)] : [])],
        varis: { ...orta, w: r.w + 6, h: r.h + 6 },
        hayalet: gel ? [{ k: tileKey(okey), ...gel }] : [],
        don: gel ? { k: tileKey(okey), den: j, ye: gel, kavis: -90 } : undefined,
      });
    }

    // kendi alanına per dizme
    if (c.stagedCount() > 0 && st.target === 'lay') return dugme('yereKoy', c.button('lay'), st.dugmeyle ? { no: this.dugmeNo(ids) } : {});
    if (st.dugmeyle) {
      const o = { no: this.dugmeNo(ids) };
      const sirali = taslar(secilecek).sort((a, b) => a.y - b.y || a.x - b.x); // 1 numaralı taştan başlar
      return sirali.length ? dokun(`sec${secilecek}`, sirali.map((t) => this.alt(t.id)), o) : dugme('perEkle', c.button('group'), o);
    }
    const z = c.myZone();
    // önceki per hazırlık şeridinde duruyorsa yenisi de onun boyunda ve hizasında gösterilir
    const serit = s.players[0].opened ? null : c.stagedIds().map((id) => c.tilePos(id)).find((p) => !!p);
    const olcek = serit ? 0.72 : 1;
    const ara = TAS_ARA * olcek;
    const w = ids.length * ara;
    const kendi = s.melds.filter((m) => m.owner === 0).map((m) => c.meld(m.id)).filter((r): r is SpotRect => !!r);
    const dolu = [
      ...kendi.map((r) => [r.x - 6, r.x + r.w + 6] as const),
      ...c.stagedIds().map((id) => c.tilePos(id)).filter((p): p is Nokta => !!p).map((p) => [p.x - 34, p.x + 34] as const),
    ];
    const x0 = (bosAralik(z.x, z.x + z.w, dolu, w + 8) ?? z.x + z.w / 2) - w / 2 + ara / 2;
    const l = taslar(ids);
    const yerler = l.map((_, i) => ({ x: x0 + i * ara, y: serit?.y ?? z.y + z.h / 2 }));
    const hedef = { yuva: yerler.map((p) => ({ ...p, w: ara, h: YUVA.h * olcek })), olcek, hayalet: l.map((q, i) => ({ k: q.k, ...yerler[i] })) };
    if (secilecek.length && !st.basili) return dokun(`sec${secilecek}`, secilecek.map((id) => this.alt(id)), hedef);
    return surukle('diz', l, yerler[0] ?? null, 14, { ...hedef, basili: st.basili });
  }

  /** Taşın alt yarısı (el sayısını örtmesin). İki kez dokunulacaksa daha yukarısı: ilk dokunuşta taş yükselir, ikincisi boşa gitmesin. */
  private alt(id: number, dy = 28): Nokta | null {
    const p = this.ctx.tilePos(id);
    return p && { x: p.x + 8, y: p.y + dy };
  }

  /** Düğmeyle per dizmenin sırası: 1 taşlar, 2 Per Ekle, 3 Yere Koy. */
  private dugmeNo(ids: number[]) {
    const p = ids.map((id) => this.ctx.tilePos(id)).filter((q): q is Nokta => !!q).sort((a, b) => a.y - b.y || a.x - b.x)[0];
    const kose = (b: SpotRect) => ({ x: b.x + 6, y: b.y + 2 });
    return [p && { x: p.x - 26, y: p.y - 34 }, kose(this.ctx.button('group')), kose(this.ctx.button('lay'))].flatMap((q, i) => (q ? [{ ...q, n: i + 1 }] : []));
  }

  /** Eli ve adımın resmini çizer; elin gösterdiği hareketi döner. */
  private gosterim(): ElPlan | null {
    const now = this.scene.time.now;
    const p = this.elPlani();
    if ((p?.ad ?? '') !== this.elAd) {
      this.elAd = p?.ad ?? '';
      this.elBasladi = now;
    }
    this.el.ciz(p, !!p && elGorunur({ basladi: this.elBasladi, simdi: now, bos: this.ctx.idleMs(), tutuyor: this.ctx.tutuyor(), bekle: p.bekle }), now);
    // resim kutunun altına sığmıyorsa (uzun gerekçe okunurken) gizlenir
    let ad = this.finished || now < this.visibleAt ? null : this.steps[this.step].resim ?? null;
    if (ad && RESIM_YERI[ad].y - RESIM_YERI[ad].h / 2 < this.box.y + this.boxH + 6) ad = null;
    if (ad !== this.resimAd) {
      this.resimAd = ad;
      this.resim?.destroy();
      this.resim = ad ? ogreticiResim(this.scene, ad) : null;
    }
    return p;
  }

  private drawSpots() {
    if (this.spotsOff) return;
    this.spot.draw(this.spots());
    const plan = this.gosterim();
    // kurtarma ipucu ve hareketsizlik notu: kutunun altındaki sarı şerit
    if (!this.finished && this.scene.time.now > this.visibleAt) {
      const s = this.getState();
      const st = this.steps[this.step];
      const rec = this.recovery(s, st);
      const bos = !st.info && st.target !== 'claim' && this.ctx.idleMs() >= IDLE_HINT_MS;
      const text = rec?.text ?? (!plan || !bos ? '' : plan.tur === 'dokun' ? 'İpucu: parmağın gösterdiği yere dokun.' : 'İpucu: parmağın gösterdiği gibi sürükle.');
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
   * Bitiş penceresi açılırken kutu, karartma, el ve resim kalkar. Çizim önce durur: karartma sönmeden
   * dokusu silinirse (yavaş telefon) çizim silinen dokuya yazar ve oyun döngüsü donar.
   */
  private removeGuides() {
    this.stopSpots();
    this.highlights.clear();
    this.meldHighlights.clear();
    this.box.destroy();
    this.spot.destroy();
    this.el.destroy();
    this.resim?.destroy();
  }

  /** El, bölüm ya da konu bitti: ilerleme yazılır, bitiş penceresi açılır. */
  complete() {
    if (this.box.active === false) return;
    this.finished = true;
    const id: OgreticiParca = this.stage === 'long' ? BOLUMLER[this.section].id : this.stage === 'ek' ? EK_KONULAR[this.section].id : this.stage === 'okey' ? 'okey' : 'kisa';
    const p = profile();
    const hepsi = parcaBitti(p, id); // beşinci bölüm de tamamlandı
    saveProfile();
    const tamam = hepsi || id === 'kisa' || id === 'okey';
    const rozet = tamam ? award('tutorial') : null;
    if (tamam) {
      try {
        localStorage.setItem('kut-tutorial-done', '1');
      } catch {
        /* depolama yok */
      }
    }
    this.removeGuides();
    const h = this.getState().history.slice(-1)[0];
    const okeyle = h?.finishType === 'okey' || h?.finishType === 'ciftOkey';
    ogreticiBitis(this.scene, { id, bolum: this.stage === 'long' ? this.section : null, hepsi, okeyle, rozet, cik: this.onExit });
    sfx.win();
  }
}
