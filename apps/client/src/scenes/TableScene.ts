import Phaser from 'phaser';
import {
  DEFAULT_RACK,
  RackLayout,
  Action,
  FINISH_BONUS,
  FINISH_MULT,
  FINISH_NAMES,
  RoundResult,
  GameEvent,
  Tile,
  CONTRACTS,
  DEFAULT_TIMING,
  ISLEK_PENALTY,
  OKEY_SWAP_PENALTY,
  jokerSwapIndex,
  type AddPosition,
  type Requirement,
  withJokerSwapped,
  isCustomGame,
  jokerSlots,
  layKindChoices,
  withTile,
  seriEnd,
  matchContract,
  type PauseOp,
  Meld,
  type MeldKind,
  asCift,
  meldProblem,
  asKut,
  asSeri,
  displayOrder,
  compareByColor,
  compareByValue,
  findContractMelds,
  arrangeMelds,
  findFullPartition,
  keepOneTile,
  CIFT_OPEN_PAIRS,
  CLAIM_CLOSED_AT,
  claimsOpen,
  teamOf,
  liveScore,
  MAX_SERI_LAY,
  dizGroups,
  type DizBy,
  type RackGroup,
  dealerOf,
} from '@kut/core';
import { EMOTES, EmoteLimiter, type GiftResult, PASS, ciftOkeyOn, contractOf, dative, emoteText, possessive } from '@kut/core';
import { GameController, LocalController, OnlineController, testOyunu } from '../controller';
import { EMOTE_BUBBLE, emotesOn, openEmoteTray } from '../ui/emotes';
import { EMOTE_ART, emoteArt, emoteBox, makeEmote, type EmoteArt } from '../ui/emoteArt';
import { isWinter, winterImage } from '../ui/kisCiz';
import { setWhere } from '../net/friends';
import { type Sayac, gorevIzi, gorevSayaci, passSayaci, seviyeSayaci } from '../kazanim';
import { clearIslek, gameKey, gorevBasi, readIslek, writeIslek } from '../oyunIzi';
import { clearSave, writeSave } from '../savegame';
import { applyUpdate, checkUpdate, consumeJustUpdated, onUpdate, updatePending } from '../update';
import { connection } from '../net/connection';
import { sekmeIzle } from '../ui/baskaSekme';
import { onOfflineChange } from '../net/online';
import { botKp } from '../offlineKp';
import { NET_GRI, NET_SOLUK, netButton, netYok, wifiYok } from '../ui/internetsiz';
import { zarfCiz } from '../ui/balonCiz';
import { masaMesajSayisi } from '../ui/mesajDugme';
import { PARCA_GEREK, type KutuSonuc, parcaAcik } from '../parca';
import { oyunKutusu } from '../parcaBag';
import { gorevBirakildi } from '../gorevNotu';
import { GorevSirasi, bilgiSirasi } from '../view/gorevSirasi';
import { ODUL_YOK_METNI, kopukOyunuKapat } from '../kopukSonu';
import { sinirGoruldu, sinirMetni } from '../sinirNotu';
import { bilgiKarti, gorevKarti, gorevKartiSondur } from '../ui/gorevKarti';
import { kutuBirakildi, kutuYokYazi } from '../kutuNotu';
import { kapaliDoku, kapaliKutu } from '../ui/parcaCiz';
import { bildirKoltuk } from '../net/destek';
import { parcaGeri } from '../ui/parcaGeri';
import { kartSikayeti, sikayetAcik } from '../ui/sikayet';
import { koltukSikayeti } from '../ui/sikayetPlan';
import { adHarfi, susturmaKalir } from '../view/koltukAdi';
import { kutuAc } from '../ui/parcaKutusu';
import { KAZANIM, kazanimCiz } from '../ui/kazanimCiz';
import { ESLESME_MS, eslesmeKisileri, eslesmeVar } from '../eslesme';
import { TEKRAR_KEY, sonArama } from '../tekrarAra';
import { eslesmeKart } from '../ui/eslesmeKart';
import { seriIsareti } from '../ui/seriIsareti';
import { masaSerisi } from '../seri';
import { REFUND_DAILY, claimHalfRefund, refundableFee, refundsLeft, tableName, takeEconomyNotices } from '../net/economy';
import {
  BTN,
  DECK,
  DISCARD_POS,
  DISCARD_SCALE,
  DISCARD_SHUT_TINT,
  GAME_H,
  GAME_W,
  MELD_ZONES,
  MELD_ZONE_RAIL,
  MELD_ZONE_UP,
  ODAK,
  RACK,
  RACK_SLOTS,
  RAIL,
  RAIL_GRIP,
  RAIL_LIFT,
  RENDER_SCALE,
  RULE_CARD,
  RULE_OPEN,
  RULE_PILL,
  RULE_DEPTH,
  RULE_INNER,
  SEAT_ANCHOR,
  STATUS,
  STEP_OPEN_AT,
  STEP_START,
  STRIP,
  TABLE,
  UI,
  Zone,
} from '../layout';
import { pickOrder } from '../pickOrder';
import { insertBlock, rackMoved } from '../rackBlock';
import { haptic, sfx } from '../sfx';
import { TILE_H, TILE_STYLES, TILE_W, atRengi, createTextures, currentTileStyle, feltVar, tileKey } from '../textures';
import { Button } from '../ui/Button';
import { CARD_W, drawOkeyCard, okeyCardHeight } from '../ui/okeyOdulKart';
import { fitText, fitName, header, inkCenterY, onTap, panel, popIn, popOut, pressable, star8, txt } from '../ui/text';
import { TasliYazi } from '../ui/tasliYazi';
import { isaretle, tasIsareti } from '../view/tasliYazi';
import { bakedImage } from '../ui/bake';
import { CETELE, HAND_FONT, HAND_PAD, handFontReady, onBase, handLine, hatch, loadHandFont, paper, penOval, tally, wobble, baseOf } from '../ui/cetele';
import { avatar, avatarFace, creamTile } from '../ui/hud';
import { ownerPill, ownerPillWidth, ownerSeal } from '../ui/ownerMark';
import { ciftOkeyLabel, ciftOkeyPill, ciftOkeyPillWidth, ciftOkeySeal } from '../ui/ciftOkeyRozet';
import { rackImage } from '../ui/rackArt';
import { rackIsik } from '../ui/rackIsik';
import { type Gorunum, gorunumVitrini } from '../ui/vitrin';
import { HEDIYE_PENCERE, type HediyeYeri, hediyeEtiketi, hediyeSecimi, hediyeUcur } from '../ui/hediye';
import { giftsSupported, sendGift, sendGiftPref, settleGift } from '../net/hediye';
import { showFinishView } from '../ui/finishView';
import { cardDescription, resultName, tightName } from '../ui/roomRules';
import { flatRack, noWinnerLine, okeyHeldPenalty, roundMult, roundNote, penaltyRows, seatPoints } from '../view/finishPlan';
import { SeatView, showBubble } from '../view/SeatView';
import { YAN } from '../view/koltukYer';
import { ciftHand, groupOk, splitStage, stagePairs } from '../view/layRules';
import { shortStatus } from '../view/statusShort';
import { siraUyarisi } from '../view/siraUyari';
import { type MasaDugmesi, sonukNeden } from '../view/sonukNeden';
import { pauseMenuRow } from '../view/pauseText';
import { PauseView } from '../ui/pauseView';
import { accountToken, botOkeyReward, galibiyetSerisi } from '../account';
import { keepRail, manualRack, railAfterMove, railLocked, railRestore, railSave } from '../view/railKeep';
import { kindNote, kindNoteSize, kindTitle, kindsField } from '../view/meldKind';
import { layWaitText } from '../view/layHint';
import { blockedByFresh, meldDropIntent } from '../view/birakma';
import { onerPlans } from '../view/onerPlan';
import { hideNotice, relayoutNotice, setNoticeHost, showNotice } from '../ui/notice';
import { GorevBekleme, HEDEF_CERCEVE, KART_ALTI, KART_PARLAMA, RUTIN_BALON, hazirlikUyariyiKapatir, kartAltiYazi, rutinBalon } from '../ui/masaBildirim';
import { CIKIS_ONAY_W, cikisOnayi } from '../ui/cikisOnay';
import { OYUN_MENU_W, oyunMenusu } from '../ui/oyunMenu';
import { type CikisDurumu, cikisBilgisi } from '../ui/oyunMenuPlan';
import { showTesterTools, unlockTesterTools } from '../ui/tester';
import { Origin, Point, Target, TileKind, TileLayer } from '../view/TileLayer';
import { isOver, missedEvents, roundProgressed } from '../view/reconcile';
import { CiftDokun } from '../view/ciftDokun';
import { YanSurukle } from '../view/yanSurukle';
import { nextRoundView } from '../view/nextRound';
import { pencereSeridi } from '../view/seritYeri';
import { BEKLE_MS, BekleyenTas, type Yer } from '../view/bekleyenTas';
import { CLAIM_EXTRA_DELAY, CLAIM_FLY_MS, DRAW_AFTER_CLAIM_MS, claimPromptWaits } from '../view/claimTiming';
import { DealMode, DealView, DeckPile, PILE_BOTTOM, PILE_S, TableSpill, WaitingStacks, drawPileLayers, makeStack } from '../view/DealView';
import type { TableData } from './MenuScene';
import { withThemePreview } from '../themePreview';
import { masaDokusu, masaUygula, setMasaDokusu } from '../masaGorunumu';
import { ogreticiGeri } from '../ui/ogreticiWin';
import { SpotCtx, TUT_USTA, TutorialRunner, ogreticiMasasi, ogreticiTuru } from '../tutorial';
import { passBotPoints, passToplam } from '../pass';
import { TaskDef, checkBadges, contractStat, record, refreshTasks } from '../progress';
import {
  Badge,
  KP,
  THEMES,
  award,
  endReward,
  mailedReward,
  type OkeyCard,
  okeyRewardLine,
  grant,
  firstHandLeaveFree,
  leavePenalty,
  penaltyExempt,
  playerCard,
  profile,
  rackName,
  recordFirstHandLeave,
  recordLeave,
  saveProfile,
  wornUstaSet,
} from '../profile';
import { setGlow, setRibbon } from '../ui/usta';
import { fmt, holdBanners, showBadge, showGain } from '../ui/rewards';
import { IconName, icon } from '../ui/icons';
import { attachTileGlow, tileGlowKey } from '../ui/glow';
import { drawLock } from '../ui/lock';
import { TEAMS, teamBadge } from '../ui/team';
import { uzunBasisBakar, yakinBakOn } from '../yakinBak';
import { bitirdiYazi } from '../view/bitiren';
import { HAPTIC, DUR, EASE, LONG_PRESS, applyMotion, decorative, dur, motionReduced, yumusakAc } from '../ui/tokens';
import { playRewardedVideo } from '../ui/videoAd';

type Obj = Phaser.GameObjects.GameObject;
type Rect = Phaser.Geom.Rectangle;

const CLAIM_SECONDS = 8;
/** Istakada per kaldırmak için basılı tutma süresi (ms). */
/**
 * Yan çevrilmiş taş diğerleriyle aynı boyda kalır (küçülmez) ve ıstaka sırasına oturur: alt kenarı
 * diğer taşların alt kenarıyla hizalı (havada durmaz). Yuvadan biraz taşar, komşuların kenarına biner.
 */
const ROTATED_DROP = ((TILE_H - TILE_W) * RACK.scale) / 2;
const ZONE_SCALES = [0.4, 0.36, 0.32, 0.28, 0.25, 0.22, 0.19, 0.16, 0.14];
/** Yan per alanlarının desteye doğru genişleyebileceği sınırlar (deste halkasına ~20 px pay, §32 T3). */
const SIDE_GROW = { leftX1: 552, rightX0: 728 };
/**
 * Istakayı dizmek için gruplar. Aynı taşın ikinci kopyası seriye/küte katılmaz (3-4-5-6-6-7-8
 * değil, 3-4-5-6-7-8 ve yanında ayrı 6): ilk kopyalar grubu kurar, fazla kopyalar ayrı grup olur.
 * Okeyler en sonda.
 */
/**
 * Grupları ıstaka sıralarına dizer (15 yuvalık sıralar, `rows` sıra). gap: gruplar arasında boşluk ve
 * satır sonunda grubu bölmeme (en okunaklı dizilim). Sığmazsa null.
 */
function packRack(groups: readonly PackGroup[], rows: number, gap: boolean): (number | null)[] | null {
  const cols = RACK.cols;
  const slots: (number | null)[] = new Array(RACK_SLOTS).fill(null);
  let row = 0;
  let col = 0;
  // eklentide (üçüncü sıra, §39 A) taşlar boşluksuz ve sola yaslı:
  // sağda durum yazısına yer kalır
  const spaced = () => gap && row < RACK.rows;
  for (const g of groups) {
    if (spaced() && col > 0 && col + g.length > cols && g.length <= cols) {
      row++;
      col = 0;
    }
    for (const t of g) {
      if (col >= cols) {
        row++;
        col = 0;
      }
      if (row >= rows) return null;
      slots[row * cols + col++] = t ? t.id : null;
    }
    if (spaced()) col++;
  }
  return slots;
}

/**
 * İki ıstaka sırasına sığan her eli oraya dizer, boşlukları gerektiği kadar azaltarak (§39 C düzeltmesi):
 * gruplar arasındaki boşluk ve grubu bölmemek için satır atlama, artan yuva kadar kullanılır (önce
 * baştaki gruplar, yani perler). 30'dan çok taş varsa null.
 */
function packFill(groups: readonly PackGroup[]): (number | null)[] | null {
  const cols = RACK.cols;
  const cap = cols * RACK.rows;
  const n = groups.reduce((a, g) => a + g.length, 0);
  if (n > cap) return null;
  const slots: (number | null)[] = new Array(RACK_SLOTS).fill(null);
  let spare = cap - n;
  let pos = 0;
  groups.forEach((g0, gi) => {
    let g = g0;
    const col = pos % cols;
    const rem = cols - col;
    // grup satır sonunda bölünecekse ve artan yuva yetiyorsa alt satıra geç
    if (col > 0 && g.length > rem && g.length <= cols && rem <= spare) {
      pos += rem;
      spare -= rem;
    } else if (col + g.length > cols && g.includes(null)) {
      // iki satıra bölünen grup boş yuvasız dizilir (satır başında boş yuva kalmaz); kalan yuva artana eklenir
      g = g.filter((t) => t !== null);
      spare += g0.length - g.length;
    }
    for (const t of g) slots[pos++] = t ? t.id : null;
    // gruplar arasında bir boşluk (satır başında gerekmez: satır sonu zaten ayırır)
    if (gi < groups.length - 1 && spare > 0 && pos % cols !== 0) {
      pos++;
      spare--;
    }
  });
  return slots;
}

/** Dizme grubu: taşlar soldan sağa; `null` grubun içinde boş bırakılan yuva (5 · _ · 7'de eksik 6'nın yeri). */
type PackGroup = readonly ({ id: number } | null)[];

/**
 * İki sıraya sığmayan elde grup içi boş yuvalardan vazgeçme: sondaki gruptan başa doğru (önce en az önemli
 * gruplar; perler zaten boş yuvasız), her adımda bir grubun boş yuvaları kalkar. Böylece eklentiye taş taşmadan
 * önce boş yuvalar feda edilir; iki sıraya hiç sığmıyorsa `all` ile hepsi kalkar (eklentide boşluk yok).
 */
function dropGaps(groups: readonly PackGroup[], all = false): PackGroup[] {
  const out = groups.map((g) => [...g]);
  const cap = RACK.cols * RACK.rows;
  let n = out.reduce((a, g) => a + g.length, 0);
  for (let i = out.length - 1; i >= 0 && (all || n > cap); i--) {
    const holes = out[i].filter((t) => t === null).length;
    if (!holes) continue;
    out[i] = out[i].filter((t) => t !== null);
    n -= holes;
  }
  return out;
}

/**
 * Grupları ıstakaya dizer (§39 C düzeltmesi): önce iki sırada boşluklu ve grupları bölmeden; sığmazsa
 * yine iki sırada, boşluklar azaltılarak (30 taşa kadar ıstaka tam dolar). Eklentiye (üçüncü sıra) yalnız
 * ıstakaya sığmayan taşlar gider: ıstaka boşluksuz dolar, kalanı rayda sola yaslı. Yuvalar hiç sıklaşmaz
 * (§28 F1). 45'i aşan el (olmaz) sona eklenir.
 */
function packBest(groups: readonly PackGroup[], useStep: boolean): (number | null)[] {
  const slots = packRack(groups, 2, true) ?? packFill(groups) ?? packFill(dropGaps(groups)) ?? (useStep ? packRack(dropGaps(groups, true), 3, false) : null);
  if (slots) return slots;
  // §69 B: 45'i aşan el üç sırada eşit uzar; taşlar sıra sıra (1. sıra, 2. sıra, ray) boşluksuz dizilir
  const ids = groups.flat().flatMap((t) => (t ? [t.id] : []));
  const cols = RACK.cols + Math.ceil(Math.max(0, ids.length - RACK_SLOTS) / 3);
  const all: (number | null)[] = new Array(RACK_SLOTS + (cols - RACK.cols) * 3).fill(null);
  ids.forEach((id, p) => (all[slotIndex(Math.min(2, Math.floor(p / cols)), p % cols)] = id));
  return all;
}

/**
 * §69 B: 45'i aşan el. 0–44 yuvaları aynen (iki ıstaka sırası 0–29, ray 30–44). Ek yuvalar 45'ten başlar
 * ve sütun sütun gider: yuva 45 + 3j + r = r. sıranın (0, 1 ıstaka; 2 ray) 16+j. sütunu. Böylece yeni gelen
 * taş sırayla 1. sıranın, 2. sıranın ve rayın sonuna eklenir (üç sıra eşit uzar) ve hiçbir taşın sırası ya
 * da sütunu sonradan değişmez.
 */
export function slotRC(i: number): { row: number; col: number } {
  if (i < RACK_SLOTS) return { row: Math.floor(i / RACK.cols), col: i % RACK.cols };
  const k = i - RACK_SLOTS;
  return { row: k % 3, col: RACK.cols + Math.floor(k / 3) };
}

/** Ek bölmenin cihazdaki kaydı. */
const RAIL_KEY = 'kut-ek-bolme';

/** Yuva eklentide mi. */
const isRailSlot = (i: number) => i >= STEP_START && slotRC(i).row === RACK.rows;

export function slotIndex(row: number, col: number): number {
  return col < RACK.cols ? row * RACK.cols + col : RACK_SLOTS + (col - RACK.cols) * 3 + row;
}

/** Istakanın sütun sayısı: 15 + ek sütun (45'i aşan taş sayısına ve kullanılan en sağdaki ek yuvaya göre). */
export function rackColsOf(slots: readonly (number | null)[]): number {
  let n = 0;
  let lastExtra = -1;
  slots.forEach((x, i) => {
    if (x === null || x === undefined) return;
    n++;
    if (i >= RACK_SLOTS) lastExtra = i;
  });
  const extra = Math.max(Math.ceil(Math.max(0, n - RACK_SLOTS) / 3), lastExtra < 0 ? 0 : slotRC(lastExtra).col - RACK.cols + 1);
  return RACK.cols + extra;
}

/** Sütunlar arası adım: 15 sütunda 60 (bugünkü); fazlasında üç sıra aynı genişliğe birlikte sıklaşır (§69 B). */
export function rackStep(cols: number): number {
  return cols <= RACK.cols ? RACK.slotW : ((RACK.cols - 1) * RACK.slotW) / (cols - 1);
}

/** Yuva dizisini (iki sıra + eklenti) gönderilecek dizilime çevirir; eklenti boşsa yazılmaz (`step` alanı). */
export function toRackLayout(slots: readonly (number | null)[]): RackLayout {
  // §69 B: 45'i aşan el geniş dizilim olarak gider (cols > 15; eski sunucu ≤40 sütunu kabul eder, izleme ve
  // "Istakayı gör" geniş dizilimi zaten okur)
  const cols = rackColsOf(slots);
  if (cols > RACK.cols) {
    const row = (r: number) => Array.from({ length: cols }, (_, c) => slots[slotIndex(r, c)] ?? null);
    return { cols, slots: [...row(0), ...row(1)], step: row(2) };
  }
  const step = slots.slice(STEP_START, RACK_SLOTS);
  const up = slots.slice(0, STEP_START);
  return step.some((x) => x !== null) ? { cols: RACK.cols, slots: up, step } : { cols: RACK.cols, slots: up };
}

/** Dizilim yoksa: per gruplarına göre, aralarında boşlukla; 22+ taşta eklenti de kullanılır. */
export function autoRack(hand: Tile[]): RackLayout {
  return toRackLayout(packBest(arrangeGroups(hand, 'seri'), hand.length >= STEP_OPEN_AT));
}

/**
 * Bir dizilimi görünüm sıralarına ayırır (el sonu "Istakayı gör" ve izleme): iki ıstaka sırası, eklentide
 * taş varsa üçüncü sıra. Dizilimde olmayan eldeki taşlar boş yuvalara (önce üst sıralar) eklenir.
 * Eski istemcilerin sıklaştırılmış (cols > 15) dizilimi de aynen okunur.
 */
export function rackRows(hand: readonly Tile[], r: RackLayout | null): (number | null)[][] {
  const lay = r ?? autoRack([...hand]);
  const ids = new Set(hand.map((t) => t.id));
  const seen = new Set<number>();
  const keep = (x: number | null | undefined) => {
    if (x === null || x === undefined || !ids.has(x) || seen.has(x)) return null;
    seen.add(x);
    return x;
  };
  const c = lay.cols;
  const rows = [0, 1].map((k) => Array.from({ length: c }, (_, i) => keep(lay.slots[k * c + i])));
  const step = Array.from({ length: Math.max(RACK.cols, lay.step?.length ?? 0) }, (_, i) => keep(lay.step?.[i]));
  rows.push(step);
  for (const t of hand) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    const row = rows.find((rw) => rw.includes(null));
    if (row) row[row.indexOf(null)] = t.id;
    else step.push(t.id);
  }
  return step.some((x) => x !== null) ? rows : rows.slice(0, 2);
}

/**
 * Istaka dizme grupları (çekirdeğin dizGroups'u): Seri diz / Küt diz seçilen türe öncelik verir; perlerden sonra
 * seriye ve küte yakınlar (5 · _ · 7'de eksik sayının yerinde boş yuva), tekler, okeyler. Çift diz (yalnız Çift
 * Eli'nde) çiftleri gruplar. reqs: el açılmadan elin kuralı (kuralın istediği boydaki per önce kurulur).
 */
export function arrangeGroups(tiles: readonly Tile[], by: DizBy, reqs?: readonly Requirement[]): RackGroup[] {
  return dizGroups(tiles, by, reqs);
}

/** Istaka menüsünün satırları. */
type IstakaRow = 'own' | DizBy;

type OverlayKind = 'none' | 'claim' | 'round' | 'scores' | 'final' | 'menu' | 'confirm' | 'player';

/** Sunucunun insan oyuncuya verdiği süreler (online süre halkası). */
const TURN_MS = DEFAULT_TIMING.turnMs;
const CLAIM_MS = DEFAULT_TIMING.claimMs;
/** Sunucu el başında bu kadar bekler; ilk sıranın süresi bundan sonra işler (core RoomTiming.roundHoldMs). */
const ROUND_HOLD_MS = DEFAULT_TIMING.roundHoldMs;
/** Sürüklenen taş bir yuvanın üstünde bu kadar durunca komşuları yer açar (ms). */
const YER_AC_MS = 70;
/** Kendi bağlantım bu kadar kopuk kalınca "Bağlantın koptu" şeridi çıkar (kısa dalgalanmada yanıp sönmesin). */
const KOPUK_MS = 1000;
/** İstekten sonra sıradakinin ortadan çekişi bu kadar gecikir: önce isteyenin alışı okunur (N17). */
// K28 (N37) taş isteme sırası: view/claimTiming.ts
/** Dağıtmada DAĞITAN / BAŞLAR etiketlerinin yeri (görünüm koltuğu): ben ıstakanın sol üstü, diğerleri kart üstü. */
const DEAL_TAG_AT = [
  { x: 150, y: 470 },
  { x: 1206, y: 199 },
  { x: 640, y: 82 },
  { x: 74, y: 199 },
];
/** Koltuk balonu en az bu kadar görünür; sonra aynı koltuğun yeni balonu yerini alır. */
const BUBBLE_MIN_MS = 700;
/** n42-balon: "elinde okey kaldı" balonu el sonu penceresi açılmadan en az bu kadar okunur. */
const HELD_READ_MS = 1600;
/** Süre rozeti varken durum yazısının sağ sınırı: rozetin (merkez x 896, son 5 sn'de yarıçap 36, vuruşta ≈48) solu. */
const STATUS_CLOCK_MAX_X = 844;
/** Kendi balonumun satırı (masada kendi per sıramın ortası). */
const MY_BUBBLE_Y = 382;
/** K22: masadaki çizimli emote'un ölçeği (kutu 80 × 106, söz ≈ 17,6 px). */
const EMOTE_SCALE = 0.8;
/** K13: hareketsiz kış tepkisi bu kadar görünür (taşçıkların iki döngüsü kadar). */
const WINTER_MS = 2800;
/**
 * §71 deste sayısının üst kenarı: altın halkanın (r 58, kalınlık 4) altında. "İSTEK YOK" aynı satırda
 * sağında durur (altına konsa kendi per alanının taşlarına biner; ray açıkken per alanı 350'den başlar).
 */
const DECK_COUNT_Y = DECK.y + 67;
/** Sayı ile "İSTEK YOK" arası. */
const DECK_TAG_GAP = 8;
/** §66: iki satırlık uyarı şeridinin merkezi yönlendirme şeridinden bu kadar aşağıda (kendi per taşlarına değmesin). */
const NOTICE_TWO_LINE_DY = 2;
/** §66 yerinde uyarı: hamlenin hedefi (taş, per, koltuk) ≈0,6 sn kırmızı yanar. */
type ErrTarget = { tiles?: number[]; meld?: number; seat?: number };

/** Yuvarlak köşeli dikdörtgenin çevresi (üst ortadan saat yönünde), yüklenme halkası için nokta dizisi. */
function roundRectPath(x: number, y: number, w: number, h: number, r: number): Phaser.Math.Vector2[] {
  const pts: Phaser.Math.Vector2[] = [new Phaser.Math.Vector2(x + w / 2, y)];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let k = 0; k <= 6; k++) {
      const a = a0 + (k / 6) * (Math.PI / 2);
      pts.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
  };
  corner(x + w - r, y + r, -Math.PI / 2);
  corner(x + w - r, y + h - r, 0);
  corner(x + r, y + h - r, Math.PI / 2);
  corner(x + r, y + r, Math.PI);
  pts.push(new Phaser.Math.Vector2(x + w / 2, y));
  return pts;
}

/** Nokta dizisinin baştan `f` (0–1) oranındaki kısmı (uzunluğa göre). */
function partialPath(pts: Phaser.Math.Vector2[], f: number): Phaser.Math.Vector2[] {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += pts[i].distance(pts[i - 1]);
  let left = total * f;
  const out = [pts[0]];
  for (let i = 1; i < pts.length && left > 0; i++) {
    const d = pts[i].distance(pts[i - 1]);
    if (d <= left) out.push(pts[i]);
    else out.push(pts[i - 1].clone().lerp(pts[i], left / d));
    left -= d;
  }
  return out;
}

/** Açık isteğin kimliği (taş + atan); pencere başka isteğe aitse yeniden kurulur. */
const claimKey = (s: { claim?: { tile: { id: number }; from: number } | null }) => (s.claim ? `${s.claim.tile.id}:${s.claim.from}` : '');

/** Hediyenin yanıtı gelmediyse yeniden göndermenin kapalı kaldığı süre (ms). */
const GIFT_LOCK_MS = 15_000;

/** Koltuğun yanındaki hediye etiketi: son hediye, gönderen ve üst üste gelen adet. `c` uçuş bitince çizilir. */
interface GiftTag {
  id: string;
  from: number;
  n: number;
  c: Phaser.GameObjects.Container | null;
  dar: boolean;
  timer: Phaser.Time.TimerEvent | null;
}

export class TableScene extends Phaser.Scene {
  private ctrl!: GameController;
  /** Bir önceki çizimde alınabilir olan yan taş (gizli ele giderken uçacağı yeri bulmak için). */
  private lastFresh: { id: number; from: number } | null = null;
  private turnStartedAt = 0;
  private turnTotal = TURN_MS;
  /** Online: el başı beklemesinin bittiği an (Date.now); sıra süreleri bundan önce işlemez. */
  private roundHoldUntil = 0;
  private mode!: TableData;
  private tiles!: TileLayer;
  private seats: SeatView[] = [];
  /** Istaka yuvaları: 0–29 iki ıstaka sırası, 30–44 eklenti (üçüncü sıra, §39 A; yalnız açıkken dolu olabilir). */
  private slots: (number | null)[] = [];
  /** Eklenti açık mı (§39 A4: el 22 taşı bulunca açılır; taş 21'e inip eklenti boşalınca kapanır). */
  private stepOpen = false;
  /** 22+ taşta sürükleme sürerken ray bırakma yeri olarak görünür (§39 C gözlemi 1). */
  private railDrag = false;
  /** Oyuncu rayı tutamaktan kendi açtı: boşken de açık kalır. */
  private railHand = false;
  /** Oyuncunun ek bölmeye eliyle koyduğu taşlar: bölme kilitlidir, kendiliğinden dizen hiçbir yol bunlara dokunmaz (railKeep). */
  private railMine: Set<number> = new Set();
  /** Ek bölmenin son yazılan kaydı (aynı ele dönünce geri gelsin). */
  private railSaved: string | null = null;
  /** Rayın pirinç tutamağı ve süren çekiş (p: parmak, y0: basılan yer, t: 0 kapalı … 1 açık). */
  private railGrip: Phaser.GameObjects.Container | null = null;
  private railPull: { p: number; y0: number; t: number; moved: boolean } | null = null;
  /**
   * §52: ray kullanılırken soldaki atma yuvası, hazırlık şeridi ve soldaki per alanı yukarı kayar. railShift
   * yerleşimin son hâli (taş hedefleri, bırakma yerleri bununla hesaplanır); railLift 0→1 kayan çizimlerin
   * (yuva çerçevesi, dokunma alanı, şerit zemini ve etiketleri) anlık değeri. Sürüklerken değişmez.
   */
  private railShift = false;
  private railLift = 0;
  /**
   * §69 C1: el rayın açılabileceği sayıya (22) ulaştı; soldaki atma yuvası ve bağlı alanlar ray görünmeden
   * önce kalkar (boş açılan ray soldaki taşın altına girmesin). 20'ye inince biter (21↔22 gidip gelen elde
   * yuva inip kalkmaz).
   */
  private railZone = false;
  /** §69: eklentinin son taşı "EK +N" etiketinin yerine uzanıyor (etiket ıstakanın sağında). */
  private railFull = false;
  private sideSlotGfx!: Phaser.GameObjects.Graphics;
  private sideGlowGfx!: Phaser.GameObjects.Graphics;
  private sideShade!: Phaser.GameObjects.Graphics;
  private sideHit: Phaser.GameObjects.Zone | null = null;
  private stripBg!: Phaser.GameObjects.Graphics;
  private stripLiftObjs: { obj: Phaser.GameObjects.Text; baseY: number }[] = [];
  /** Arka rayın ahşabı ve kelepçeleri; "EK +N" etiketi. */
  private railTag!: Phaser.GameObjects.Container;
  private selected = new Set<number>();
  private staged: number[][] = [];
  private sortBy: DizBy = 'seri';

  private zoneGfx!: Phaser.GameObjects.Graphics;
  /** Hazırlıkta bekleyen (yere inmemiş) perlerin "AÇILMADI" etiketleri. */
  private stagedTags!: Phaser.GameObjects.Container;
  /** Başkasının işlediği okeylerin "ceza yazılmaz" işaretleri. */
  private jokerMarks!: Phaser.GameObjects.Container;
  private rackGlow!: Phaser.GameObjects.Graphics;
  /** Sıra sendeyken ıstakanın çevresinde yumuşak altın ışıltı (göz almaz; yavaş ve düşük genlikli nefes). */
  private turnGlow!: Phaser.GameObjects.Graphics;
  private deckGlow!: Phaser.GameObjects.Graphics;
  /** Ortadaki deste: gerçek yığın (§71). */
  private pile!: DeckPile;
  private deckCount!: Phaser.GameObjects.Text;
  private ruleChip!: Phaser.GameObjects.Text;
  private ruleName!: Phaser.GameObjects.Text;
  private ruleDesc!: TasliYazi;
  private ruleExtra!: Phaser.GameObjects.Image;
  private statusBg!: Phaser.GameObjects.Graphics;
  private statusT!: TasliYazi;
  private statusBox!: Phaser.GameObjects.Container;
  /** Yönlendirme şeridindeki kısa not ("Öneri 2/3") bu ana kadar kalır; uyarılar artık şeride yazılmaz (§38 U7). */
  private noteUntil = 0;
  /** §66: masa uyarı şeridi görünüyor; yönlendirme yazısı o sürece gizli. */
  private noticeOn = false;
  /** Kural kartındaki "Kural açık ✓ / kapalı" rozeti. */
  private ruleStateBg!: Phaser.GameObjects.Graphics;
  private ruleStateT!: Phaser.GameObjects.Text;
  /** K8 N21: takımlı oyunda rozetin sağındaki takım yuvarlağı (koltuk panellerindeki rozetle aynı). */
  private ruleTeamTag: Phaser.GameObjects.Container | null = null;
  private buttons!: Record<'group' | 'lay' | 'cancel' | 'discard' | 'hint' | 'sort' | 'scores' | 'menu', Button>;
  /** Oyuncunun elle (sürükleyerek) yaptığı son ıstaka düzeni: "Kendi dizilimim". Otomatik dizme bunu bozmaz. */
  private manualSlots: (number | null)[] | null = null;
  /** Oyuncunun kendi işareti olarak yan çevirdiği taşlar (oyun yorum yapmaz). */
  private rotated = new Set<number>();
  private readonly cift = new CiftDokun();
  /** Öğretici için: ıstakada elle taşıma ve "Seri/Küt diz" sayaçları, son dokunuş anı, İSTE butonu. */
  /** Tek taşı ıstakada başka bir yuvaya taşıma sayısı (öğretici için; toplu taşıma sayılmaz). */
  private rackMoveCount = 0;
  private sortCounts = { seri: 0, kut: 0, cift: 0 };
  /** sync() çalışırken (öğretici adım geçişi içinden yeniden çağrılmasın). */
  private syncing = false;
  /** Öğreticinin anlatım adımında başlayan sürükleme: taş yerinden oynamaz. */
  private dragBlocked = false;
  private lastInputAt = 0;
  private claimYesRect: { x: number; y: number; w: number; h: number } | null = null;
  /** Hazırlık şeridi (çerçeve + etiket) ve Istaka menüsü. */
  private stripGfx!: Phaser.GameObjects.Graphics;
  private stripTag!: Phaser.GameObjects.Container;
  private istakaMenu: Phaser.GameObjects.Container | null = null;

  private meldHits: { id: number; rect: Rect }[] = [];
  private stagedHits: { gi: number; rect: Rect }[] = [];
  /** §43: el açıldıktan sonra taş sürüklerken kendi per alanının sonundaki "+ yeni per" yuvası. */
  private newMeldSlot: Rect | null = null;
  private actor = -1;
  /** Son yan taşı alan (yan taş alma ya da istek): o taş masadan bu oyuncuya uçar (N4). */
  private sideTo: { id: number; seat: number } | null = null;
  /** K28: bu senkronda istenen yan taş (ve isteyen ben miyim): hızlı uçar. */
  private claimFast: { id: number; mine: boolean; extra: Set<number> } | null = null;
  /** İstekten hemen sonra sıradakinin ortadan çekişi bu ana kadar bekler: önce isteyen alır (N17). */
  private drawAfterClaimUntil = 0;
  private dealing = false;
  /** El başı dağıtması (§34, §44); sürerken oyun kapalı, kendi taşlarım yığınlar geldikçe açılır. */
  private deal: DealView | null = null;
  /** Dağıtmada henüz ıstakama varmamış taşlarım (görünmez). */
  private dealHide = new Set<number>();
  private dealExtraId: number | null = null;
  /** El sonunda ortaya dökülen taşlar (yeni elde toplanır). */
  private spill: TableSpill | null = null;
  /** El sonunda kendi ıstakam devrildi (taşlarım ortada). */
  private spilled = false;
  private waiting!: WaitingStacks;
  private dragging = false;
  /** Birlikte sürüklenen seçili taşlar (ıstaka sırasıyla) ve elle tutulanın sırası. */
  private groupDrag: { ids: number[]; lead: number } | null = null;
  /** Sürüklenen taşlar (tek ya da grup); durum güncellemesinde elden çıktıysa sürükleme iptal edilir (§49). */
  private dragIds: number[] | null = null;
  /** Sürüklerken parmağın durduğu yuva (-1: yok): komşular bırakınca olacağı yere şimdiden kayar. */
  private yerSlot = -1;
  /** Parmağın geçtiği yuva; orada YER_AC_MS durunca yerSlot olur (ıstakadan geçip giden taş ötekileri oynatmasın). */
  private yerAday = -1;
  /** Soldaki yan taşı ıstakaya sürükleme. */
  private yanSurukle: YanSurukle<Phaser.GameObjects.Image> | null = null;
  /** Sürüklenerek alınan yan taşın bırakıldığı yuva: taş ele geçince oraya oturur. */
  private yanYuva: { id: number; yuva: number } | null = null;
  /** Çevrim içi: yanıtı beklenen taşlar bırakıldıkları yerde durur (view/bekleyenTas). */
  private bekleyen = new BekleyenTas();
  /** Şu an işlenen bırakışta taşların yeri; bırakış dışında null (düğmeyle ya da pencereden yollanan hamle bekletmez). */
  private birakis: Map<number, Yer> | null = null;
  /** Istakada basılı tutma (§26 F1): zamanlayıcılar, kalkacak per ve basışın başladığı an. */
  private press: { id: number; x: number; y: number; run: number[]; at: number; timer: Phaser.Time.TimerEvent; charge: Phaser.Time.TimerEvent } | null = null;
  private pressGroup: number[] | null = null;
  /**
   * Basılı tutma odağı (§26 F4): kalkacak/kalkan per ortak altın çerçevede, ıstakadaki diğer taşlar
   * hafif soluk; basılan taşta yüklenme halkası. Sürüklenen grubu izler, bırakınca ya da iptalde sıfırlanır.
   */
  private pressFocus: number[] | null = null;
  /** Kalkan per sürükleniyor: odak grupla gider, bırakınca sıfırlanır. */
  private pressDrag = false;
  private pressFrame: Phaser.GameObjects.Graphics | null = null;
  private pressCharge: Phaser.GameObjects.Graphics | null = null;
  private wasMyTurn = false;
  private islekConfirm = -1;
  /**
   * Yardım modu (sadece öğreticide): işlek taşlar parlar, işlenebilir perler
   * çerçevelenir, işlek atmadan önce uyarılır. Normal oyunda kapalı — işlek atan ceza yer.
   */
  private assist = false;
  private tutorial: TutorialRunner | null = null;
  /** Rastgele modda kural çarkı dönerken kural gizli kalır. */
  private spinning = false;
  /** El sonu ekranının gecikmesi (okeyle bitişte kutlama bitene kadar); son taş uçuyorsa varışından sayılır. */
  private resultDelay = 1100;
  /** Ortaya uçmakta olan son taş(lar) ve yerlerine varınca başlayacak bitiş işleri. */
  private sonTaslar = new Set<number>();
  private sonTasIsleri: (() => void)[] = [];
  /** n42-balon: bu elin sonunda okeyle mi bitildi (kutlama masayı örter; ceza balonu ondan sonra çıkar). */
  private endByOkey = false;
  /** n42-balon: bu el sonunda elinde okey kalan koltuklar (tebrik ifadesi göndermez, balonu ezilmez). */
  private heldSeats = new Set<number>();
  /** Oyun sonu ödülü (video ile 2 katlanabilir). */
  private finalGain: {
    /** Derece KP'si ("2 Kat" yalnız bunu katlar). */
    kp: number;
    xp: number;
    /** Okeyle bitirdiğim el sayısı, hemen verilen KP'si ve posta kutusuna düşen KP'si. */
    okeys: number;
    okeyKp: number;
    mailKp: number;
    /** Oyun sonu ödül kartı (yalnız okey ödülünü kazanana; Sonuçlar'dan önce bir kez). */
    card: OkeyCard | null;
    cardShown: boolean;
    /** Bu oyunla atlanan seviye ve ödülü (yoksa 0). */
    level: number;
    levelKp: number;
    /** İnternetsiz bitti: KP (kp + okeyKp; günlük sınır dolduysa 0) posta kutusuna düşecek, hesaba işlenmedi. */
    mailed: boolean;
    /** Bu oyunun Küt Pass puanı; yalnız yazılır, puana eklenmez (pass yoksa ya da günlük sınır dolduysa 0: yazılmaz). */
    pass: number;
    /** Ödül kutusunun üstündeki sayaçlar: seviye, Küt Pass, ilerleyen görev. */
    sayac: Sayac[];
    doubled: boolean;
    /** Kutlama bir kez: "Tablo"dan dönünce jetonlar yeniden uçmaz. */
    shown: boolean;
  } | null = null;
  /** Oyun sonu kürsüsü bir kez yükseldi mi (Tablo'dan dönünce tekrar oynamaz). */
  private finalAnimated = false;
  /** Bu oyunun sonunda çıkan parça kutusu (K15); `sonuc` açılınca dolar. */
  private oyunKutu: { id: string; sonuc: KutuSonuc | null } | null = null;
  /** Bu oyunun sonunda kutu verilemedi: nedeni (tek satır). */
  private kutuYok: string | null = null;

  /** Online oyunu durdurma ekranı (yalnız online). */
  private pauseView: PauseView | null = null;
  private wasPaused = false;
  private hadVote = false;
  private overlay: Phaser.GameObjects.Container | null = null;
  private overlayKind: OverlayKind = 'none';
  private overlayTimers: (Phaser.Tweens.Tween | Phaser.Time.TimerEvent)[] = [];
  private roundShown = 0;
  /** El bitti, sonuç penceresi birazdan açılacak: bu arada çıkan şerit doğrudan pencere varkenki yerinde belirir. */
  private pencereYolda = false;

  constructor() {
    super('table');
  }

  init(data: TableData) {
    this.mode = data;
    this.assist = !!data.tutorial;
    this.tutorial = null;
    this.yanSurukle = null;
    this.seats = [];
    this.slots = new Array(RACK_SLOTS).fill(null);
    // her masa eklentisiz açılır; gerekirse ilk çizimde (sync) takılır
    this.stepOpen = false;
    this.railDrag = false;
    this.railHand = false;
    this.railMine = new Set();
    this.railSaved = null;
    this.railGrip = null;
    this.railPull = null;
    this.railShift = false;
    this.railZone = false;
    this.railLift = 0;
    this.railRise.k = 0;
    this.railK = 0;
    this.railFull = false;
    this.clockBadge = null;
    this.sideHit = null;
    this.stripLiftObjs = [];
    this.selected = new Set();
    this.staged = [];
    this.sortBy = 'seri';
    this.manualSlots = null;
    this.rotated = new Set();
    this.cift.temizle();
    this.istakaMenu = null;
    // önceki masadan kalan "İSTEK YOK" rozeti yok edilmiş olur; duyuru yeni masada yine çıkmalı (§71)
    this.claimTag = null;
    this.claimClosedRound = -1;
    this.claimNoticeShown = false;
    this.meldHits = [];
    this.stagedHits = [];
    this.newMeldSlot = null;
    this.actor = -1;
    this.dealing = false;
    this.deal = null;
    this.dealHide = new Set();
    this.dealExtraId = null;
    this.spill = null;
    this.sonTaslar = new Set();
    this.sonTasIsleri = [];
    this.spilled = false;
    this.dragging = false;
    this.islekThisGame = 0;
    this.trackedKey = '';
    this.roundsWonThisGame = 0;
    this.okeyFinishNoted = false;
    this.groupDrag = null;
    this.press = null;
    this.pressGroup = null;
    this.pressFocus = null;
    this.pressFrame = null;
    this.pressCharge = null;
    this.pressDrag = false;
    this.wasMyTurn = false;
    const masa = data.online ? `oda ${connection.session?.code ?? ''}` : 'bot';
    if (!susturmaKalir({ onceki: this.susturulanMasa, masa, suruyor: data.online ? !data.roundStartAt : !!data.resume })) {
      this.mutedSeats = new Set();
      this.botEmotes = new Map();
    }
    this.susturulanMasa = masa;
    this.sikayet = false;
    this.sikayetKutusu = false;
    this.sikayetEdilen = new Set();
    this.oyuncuydu = new Set();
    this.roundHoldUntil = data.roundStartAt ? data.roundStartAt + ROUND_HOLD_MS : 0;
    this.ringKey = ['', '', '', ''];
    this.seatBubbles = [0, 1, 2, 3].map(() => ({ c: null, shownAt: 0, nextAt: 0 }));
    this.notTimers = [null, null, null, null];
    this.gorevBekleme = new GorevBekleme<TaskDef>();
    this.gorevSirasi = new GorevSirasi<TaskDef>();
    this.gorevGorunen = null;
    this.gorevKap = null;
    this.bilgiSirasi = bilgiSirasi();
    this.artEmotes = [null, null, null, null];
    this.actStamp = [0, 0, 0, 0];
    this.myTurnStamp = -1;
    this.spinning = false;
    this.eslesme = null;
    this.eslesmeSonra = null;
    this.finalGain = null;
    this.finalAnimated = false;
    this.oyunKutu = null;
    this.kutuYok = null;
    this.islekConfirm = -1;
    this.pauseView = null;
    this.wasPaused = false;
    this.hadVote = false;
    this.netDownAt = 0;
    this.sekme = null;
    this.bekleyen.birak();
    this.birakis = null;
    this.overlay = null;
    this.overlayKind = 'none';
    this.overlayTimers = [];
    this.roundShown = 0;
    this.pencereYolda = false;
    this.noteUntil = 0;
  }

  private get s() {
    return this.ctrl.game.state;
  }
  private get me() {
    return this.ctrl.game.state.players[0];
  }
  /** Çekme/bekleme sırasında atma, işleme ya da bitirme denendi. */
  private siraDegil(is: Parameters<typeof siraUyarisi>[0]) {
    this.showError(siraUyarisi(is, { cek: this.myDraw, yan: !!this.s.pendingDiscard }), { seat: this.s.current });
  }
  private get myAction() {
    return this.s.phase === 'action' && this.s.current === 0 && !this.dealBusy;
  }
  private get myDraw() {
    return this.s.phase === 'draw' && this.s.current === 0 && !this.dealBusy;
  }
  /** El başı dağıtması sürüyor: hamle yok, düğmeler kapalı (§34 GORSEL 3. bölüm). */
  private get dealBusy() {
    return !!this.deal?.busy;
  }

  // ================================================================ kurulum

  create() {
    // §70 vitrin (mağaza önizlemesi): mağazanın penceresinde çizilen örnek masa; oyuncu "oyunda" sayılmaz
    if (!this.mode.vitrin) setWhere('game'); // §54 K8: arkadaşlara "oyunda"; gelen çağrı oyun bitince menüde gösterilir
    this.cameras.main.setZoom(RENDER_SCALE).centerOn(GAME_W / 2, GAME_H / 2);
    if (this.mode.vitrin) this.vitrinCamera();
    else yumusakAc(this);
    applyMotion(this); // "Animasyonları azalt" (§26 G6)
    // online masanın çuhası ve kenarı; masadan çıkınca kendi seçimim geri gelir
    setMasaDokusu(masaDokusu(this.mode.online?.game.state.masa, profile().kendiMasam === true, feltVar));
    this.events.once('shutdown', () => setMasaDokusu(null));
    createTextures(this);
    // K21: puan tablosunun el yazısı (Caveat, 45 KB) açılışı yavaşlatmasın; masa kurulduktan sonra boşta yüklenir
    if (!this.mode.vitrin) this.time.delayedCall(2500, () => void loadHandFont());
    this.bgImg = this.add.image(0, 0, 'table-bg').setOrigin(0).setScale(1 / RENDER_SCALE).setDepth(-20);
    this.add.image(RACK.board.x, RACK.board.y, 'rack').setOrigin(0).setScale(1 / RENDER_SCALE).setDepth(-10);
    rackIsik(this, this.rackOf(0), RACK.board.x, RACK.board.y, RACK.board.w, RACK.board.h)?.setDepth(-9.9); // taşların altında
    this.buildRail();

    this.ctrl =
      this.mode.online ??
      new LocalController({
        mode: this.mode.mode,
        seed: this.mode.seed,
        startRound: this.mode.startRound,
        ruleOrder: this.mode.ruleOrder,
        tutorial: this.mode.tutorial,
        tutorialSection: this.mode.tutorialSection,
        preview: this.mode.preview,
        vitrin: !!this.mode.vitrin,
        length: this.mode.length,
        customOrder: this.mode.customOrder,
        customContracts: this.mode.customContracts,
        restore: this.mode.resume,
      });
    if (this.mode.tutorial) {
      this.tutorial = new TutorialRunner(
        this,
        () => this.s,
        this.spotCtx(),
        ogreticiTuru(this.mode.tutorial),
        (c) => {
          if (c.git === 'oyun') this.scene.start('table', { mode: 'solo', length: c.el } satisfies TableData);
          else if (c.git === 'ogretici') this.scene.start('table', ogreticiMasasi(c.tur, c.bolum));
          else this.scene.start('menu');
        },
        this.mode.tutorialSection ?? 0,
      );
      // yeni adım: önceki adımdan kalan seçim, hazırlık ve yan çevirme adımın beklediği hale gelir
      this.tutorial.onStepStart = (exp) => {
        if (!this.dragging) {
          this.pressGroup = null;
          this.cancelPress();
        }
        this.selected.clear();
        this.cift.temizle();
        this.staged = this.staged.filter((g) => exp.staged.some((e) => e.length === g.length && e.every((id) => g.includes(id))));
        const inHand = new Set(this.me.hand.map((t) => t.id));
        this.rotated = new Set(exp.rotate.filter((id) => inHand.has(id)));
        if (!this.syncing) this.sync();
      };
    }
    this.ctrl.onError((msg) => {
      this.bekleyen.birak(); // hamle reddedildi: taş ıstakaya döner
      if (this.yanYuva) this.tiles.get(this.yanYuva.id)?.setData('yanda', false);
      this.yanYuva = null;
      this.showError(msg);
      this.sync();
    });
    if (this.ctrl.online) {
      // sıra sayacı ve bağlantı durumu için saniyede bir tazele
      this.time.addEvent({ delay: 1000, loop: true, callback: () => this.updateStatus() });
      this.time.addEvent({ delay: 200, loop: true, callback: () => this.updateClockBadge() });
      this.pauseView = new PauseView(this, () => this.pauseHost());
      this.time.addEvent({ delay: 200, loop: true, callback: () => this.pauseTick() });
      // Online Oyna maçında lobi ekranı yok: tester / yapımcı tanıması burada gider (kurulan odada lobiden gitti)
      const token = this.mode.match ? accountToken() : null;
      if (token) connection.send({ t: 'tester', token });
    }
    this.viewRound = this.s.roundIndex;
    // el sonunda açılan masa (yeniden katılma): bugünkü gibi dökülmeden açılır, uzlaştırma ikinci kez dökmez
    this.viewEnded = isOver(this.s) ? this.s.roundIndex : -1;
    this.ctrl.onChange((ev) => this.onEvents(ev));
    if (this.ctrl.online) {
      // masa ekonomisi bildirimleri (ücret · pot · iade); KP zaten profile işlendi
      this.time.addEvent({ delay: 500, loop: true, callback: () => this.showEconomyNotices() });
    }
    if (this.ctrl.online) {
      // §54 K9: hazır ifadeler (koltuk görünüm sırasıyla; kendi ifadem de sunucudan döner)
      const offEmote = connection.on((m) => {
        if (m.t === 'emote') this.showEmote(m.seat, m.id);
      });
      this.events.once('shutdown', offEmote);
      // hediyeler: düğme yalnız sunucu biliyorsa; ödeme uygulama genelinde işlenir (net/hediye.ts)
      this.gifts = false;
      this.giftCount = [0, 0, 0, 0];
      this.giftTags = [null, null, null, null];
      this.giftWait = null;
      this.giftLock = 0;
      void giftsSupported().then((v) => {
        if (!v || !this.sys.isActive()) return;
        this.gifts = true;
        sendGiftPref();
      });
      void sikayetAcik().then((v) => (this.sikayet = v && this.sys.isActive()));
      // K15: kutu iletisi oyun sonu penceresinden sonra da gelebilir
      this.events.once(
        'shutdown',
        connection.on((m) => {
          const id = oyunKutusu(m);
          const yok = kutuYokYazi(m);
          if (!(id || yok) || !parcaAcik()) return;
          this.oyunKutu = id ? { id, sonuc: null } : null;
          this.kutuYok = yok;
          if (this.overlayKind === 'final' && this.overlay) this.kutuKosesi(this.overlay, 0);
        }),
      );
      const offGift = connection.on((m) => {
        if (m.t === 'gift') this.showGift(m.from, m.to, m.id);
        else if (m.t === 'giftPaid') this.giftReply(null);
        else if (m.t === 'giftNo') this.giftReply(m.reason, m.to);
      });
      this.events.once('shutdown', offGift);
    }
    if (this.ctrl.online) {
      // kendi bağlantım: kopunca şerit, dönünce kendiliğinden kalkar (yeniden bağlanmayı connection yapar)
      const down = () => {
        if (this.netDownAt || connection.tasindi) return;
        this.netDownAt = Date.now();
        this.time.delayedCall(KOPUK_MS + 20, () => this.updateStatus());
      };
      const up = () => {
        if (!this.netDownAt) return;
        this.netDownAt = 0;
        if (this.statusTone === 'kopuk') this.noteUntil = 0;
        this.updateStatus();
      };
      const offConn = connection.onStatus((st) => {
        if (this.ctrl instanceof OnlineController) this.ctrl.hazirSil();
        if (st === 'open') up();
        else {
          down();
          if (this.bekleyen.var()) {
            this.bekleyen.birak();
            this.sync();
          }
        }
      });
      // ağ sessizce gidince soket uzun süre açık görünebilir: yoklanır, 4 sn'de hiçbir ileti gelmezse kopmuş sayılır
      let rx = 0;
      const offRx = connection.on(() => {
        rx = Date.now();
        if (connection.status === 'open') up();
      });
      const offNet = onOfflineChange((v) => {
        if (!v) return;
        const t0 = Date.now();
        connection.resumeCheck();
        this.time.delayedCall(4000, () => rx < t0 && down());
      });
      this.events.once('shutdown', () => (offConn(), offRx(), offNet()));
      this.sekme = sekmeIzle(this, 4700);
    }
    if (this.ctrl.online) {
      const off = connection.on((m) => {
        if (m.t !== 'cancelled') return;
        showNotice(this, 'warn', m.message, { place: 'table' });
        this.registry.set('requeue', true);
        this.time.delayedCall(1800, () => {
          connection.leave();
          this.scene.start('menu');
        });
      });
      this.events.once('shutdown', off);
    }
    this.events.once('shutdown', () => {
      // online oyundan çıkış: menüye dönünce logo yeniden "küt" diye iner (MenuScene logoPlayed)
      if (this.ctrl.online) this.registry.set('logoKut', true);
      if (this.oyunKutu && !this.oyunKutu.sonuc) kutuBirakildi(this.oyunKutu.id);
      // el yarıda bırakıldı: bekleyen görev bildirimi dönülen ekranda çıkar
      gorevBirakildi([...this.gorevSirasi.kalan(this.time.now), ...this.gorevBekleme.kalan]);
      this.ctrl.destroy();
    });
    // güncellemeden sonra masaya dönüldü (kayıtlı oyun / online oda): kısa "Güncellendi ✓" (§36 B6);
    // el sonu penceresinin altında, ıstakanın üstünde
    if (!this.mode.preview && !this.mode.tutorial && !this.mode.vitrin && consumeJustUpdated()) {
      this.time.delayedCall(900, () => showNotice(this, 'success', 'Güncellendi', { place: 'table' }));
    }

    this.tiles = new TileLayer(this, (id, kind) => this.onTileTap(id, kind), (kind, i) => this.onTileLand(kind, i));
    this.zoneGfx = this.add.graphics().setDepth(5);
    this.sideGlowGfx = this.add.graphics().setDepth(5);
    this.stripBg = this.add.graphics().setDepth(139);
    this.stripGfx = this.add.graphics().setDepth(140);
    this.stripTag = this.add.container(0, 0).setDepth(171);
    this.stagedTags = this.add.container(0, 0).setDepth(170);
    this.jokerMarks = this.add.container(0, 0).setDepth(160);
    this.rackGlow = this.add.graphics().setDepth(159.1);
    {
      // dışa doğru sönen ince katmanlar; çerçevenin (rackGlow) arkasında
      const g = this.add.graphics().setDepth(4).setVisible(false);
      this.turnGlow = g;
      this.paintRail(0);
    }
    this.surekliHareket();
    this.buildStaticTable();
    this.buildRulePanel();
    this.buildDeck();
    this.buildStatus();
    this.buildButtons();

    for (let seat = 1; seat < 4; seat++) {
      const a = SEAT_ANCHOR[seat];
      this.seats[seat] = new SeatView(this, seat, a.x, a.y, seat !== 2);
      // seçim varken koltuk kartına dokunmak yalnız seçimi bırakır (§33); yoksa oyuncu kartı açılır
      this.seats[seat].onTap(() => void (this.dropSelection() || this.showPlayerCard(seat)));
    }

    // rozet / seviye şeritleri el sonu, oyun sonu ve tablo penceresinin başlığını örtmesin: pencere kapanınca sırayla
    if (!this.mode.vitrin) holdBanners(this, () => this.overlayKind === 'round' || this.overlayKind === 'final' || this.overlayKind === 'scores');
    this.time.addEvent({ delay: 100, loop: true, callback: () => this.gorevKartiBak() });
    this.input.dragDistanceThreshold = 8;
    if (this.mode.vitrin) this.input.enabled = false; // vitrin dokunuş almaz (dokunuşlar alttaki mağazaya gider)
    else sfx.loadEmoteVoices(); // menüden geçmeden (bağlantıyla) masaya gelindiyse de iner; ikinci çağrı bir şey yapmaz
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Obj[]) => {
      sfx.unlock();
      this.lastInputAt = this.time.now;
      this.pinchDown();
      const ust = over[0]?.getData?.('id');
      const ustte = !over.length ? 'bos' : typeof ust === 'number' && this.slots.includes(ust) ? ust : this.railPull?.p === p.id ? 'tutamak' : 'baska';
      const bekle = this.cift.basti(p.id, p.worldX, p.worldY, this.time.now, ustte);
      if (over.length > 0) return;
      // öğreticinin anlatım adımı: boş yere dokunmak "Devam" sayılır
      if (this.tutorial?.infoStep()) this.tutorial.tapAdvance();
      else if (!bekle || this.pinch) this.armTableTap(p);
    });
    this.installOdak();
    // basılı tut → taşın içinde olduğu yan yana per birlikte kalkar (§26 F1). Önce kayarsa normal sürükleme.
    this.input.on('gameobjectdown', (p: Phaser.Input.Pointer, obj: Phaser.GameObjects.GameObject) => {
      this.pinchDown();
      if (this.pinching()) return void this.cancelPress();
      const id = obj.getData?.('id');
      // öğreticinin "tek taş taşı" adımında basılı tutmak per kaldırmaz: ağır basan da o tek taşı taşır
      if (typeof id !== 'number' || !this.slots.includes(id) || this.tutorial?.infoStep() || this.tutorial?.tekTas()) return;
      this.cancelPress();
      if (this.bekleyen.var([id])) return;
      // geçerli bir yan yana perin içinde değilse hiçbir şey başlamaz (kısa dokunuş ve sürükleme aynı)
      const run = this.rackRun(id);
      if (!run || this.bekleyen.var(run)) return;
      this.press = {
        id,
        x: p.worldX,
        y: p.worldY,
        run,
        at: this.time.now,
        timer: this.time.delayedCall(LONG_PRESS.ms, () => this.onLongPress(id)),
        charge: this.time.delayedCall(LONG_PRESS.chargeAfter, () => this.startPressFocus()),
      };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.press && !this.pressGroup && Phaser.Math.Distance.Between(p.worldX, p.worldY, this.press.x, this.press.y) > 8) this.cancelPress();
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      this.endPress();
      // çift dokunmanın ikincisi yükselen ya da inen taşın dışında kaldıysa yine o taşındır
      const c = this.cift.birakti(p.id, p.worldX, p.worldY, this.time.now);
      if (typeof c === 'number') {
        if (this.slots.includes(c)) this.onTileTap(c, 'rack');
      } else if (c && !this.pinching()) this.onTablePointer(c.x, c.y);
      this.onDealTap(p, over);
    });
    this.input.on('pointerupoutside', () => {
      this.cift.vazgec();
      this.endPress();
    });
    this.input.on('dragstart', (_p: Phaser.Input.Pointer, obj: Phaser.GameObjects.Image) => {
      // öğreticinin anlatım adımı: taş sürüklenmez (bırakınca dokunuş gibi "Devam" sayılır)
      this.dragBlocked = !!this.tutorial?.infoStep() || this.dealBusy || this.pinching() || this.bekleyen.var([obj.getData('id') as number]);
      if (this.dragBlocked) return void this.tutorial?.note('anlatim');
      this.cift.vazgec();
      this.dragging = true;
      this.closeIstakaMenu();
      const id = obj.getData('id') as number;
      // seçili birden çok taştan biri sürüklenirse hepsi birlikte, sıralı gider (pickOrder)
      this.groupDrag = null;
      if (this.pressGroup?.includes(id)) {
        // basılı tutup kaldırılan per birlikte taşınır
        this.groupDrag = { ids: this.pressGroup, lead: this.pressGroup.indexOf(id) };
        this.pressGroup = null;
        this.press = null;
        this.pressDrag = true;
      } else {
        // yüklenme sürerken 8 px kaydı: basılı tutma iptal, normal sürükleme (odak hemen gider)
        if (this.press || this.pressFocus) this.cancelPress();
        if (this.selected.has(id) && this.selected.size >= 2) {
          const order = this.selectedInOrder();
          this.groupDrag = { ids: order, lead: order.indexOf(id) };
        }
      }
      this.dragIds = this.groupDrag?.ids ?? [id];
      this.yerSlot = this.yerAday = -1;
      for (const gid of this.dragIds) {
        const img = this.tiles.get(gid);
        if (!img) continue;
        img.setData('dragged', true).setData('dragging', true);
        this.tiles.halt(img);
        img.setDepth(5000 + (gid === id ? 50 : 0));
        this.tweens.add({ targets: img, scale: RACK.scale * 1.12, duration: 90 });
      }
      // 22+ taşta ray bırakma yeri olarak belirir (§39 C gözlemi 1)
      if (this.me.hand.length >= STEP_OPEN_AT && !this.stepOpen) {
        this.railDrag = true;
        this.updateStep();
      }
      // §43: el açıkken kendi per alanının sonunda "+ yeni per" yuvası çıksın (şeridin bırakma hedefi işi)
      if (this.canStageOnFloor()) this.sync();
    });
    this.input.on('drag', (p: Phaser.Input.Pointer, obj: Phaser.GameObjects.Image, x: number, y: number) => {
      if (this.dragBlocked || !this.dragging) return;
      obj.setPosition(x, y);
      this.yerAra(p.worldX, p.worldY);
      const gd = this.groupDrag;
      if (!gd) return;
      const step = RACK.slotW * 0.98;
      gd.ids.forEach((gid, i) => {
        if (i === gd.lead) return;
        this.tiles.get(gid)?.setPosition(x + (i - gd.lead) * step, y);
      });
    });
    this.input.on('dragend', (p: Phaser.Input.Pointer, obj: Phaser.GameObjects.Image) => {
      if (this.dragBlocked) {
        this.dragBlocked = false;
        return;
      }
      // durum güncellemesi sürüklemeyi iptal ettiyse (§49) bırakış işlenmez
      if (!this.dragging) return void this.sync();
      this.dragging = false;
      this.dragIds = null;
      const gd = this.groupDrag;
      this.groupDrag = null;
      this.yerSlot = this.yerAday = -1;
      for (const gid of gd?.ids ?? [obj.getData('id') as number]) this.tiles.get(gid)?.setData('dragging', false).setData('birakildi', true);
      this.pressDrag = false;
      this.clearPressFocus();
      // bırakma rayın açık hâline göre yapılır; sonra ray boşsa geri çekilir
      const railDrag = this.railDrag;
      this.railDrag = false;
      this.birakis = new Map((gd?.ids ?? [obj.getData('id') as number]).map((gid) => [gid, { x: this.tiles.get(gid)?.x ?? p.worldX, y: this.tiles.get(gid)?.y ?? p.worldY }]));
      if (gd) this.onGroupDrop(gd.ids, gd.lead, p.worldX, p.worldY);
      else this.onDrop(obj.getData('id') as number, p.worldX, p.worldY);
      this.birakis = null;
      if (railDrag) this.updateStep();
    });
    this.installYan();
    // basılı tutma odağı her karede taşların yerini izler (sahne olayları yeniden açılışta kalıcı: kapanınca çıkar)
    const drawPress = () => this.drawPressFocus();
    this.events.on('update', this.stepRail, this);
    this.events.once('shutdown', () => this.events.off('update', this.stepRail, this));
    this.events.on('update', drawPress);
    this.events.once('shutdown', () => this.events.off('update', drawPress));

    this.waiting = new WaitingStacks(this);
    this.events.once('shutdown', () => {
      this.deal?.destroy();
      this.spill?.destroy();
    });
    this.dealing = true;
    this.loadRail();
    this.arrange('seri');
    this.lastInputAt = this.time.now;
    if (this.tutorial) for (const id of this.tutorial.initialRotations(this.s)) this.rotated.add(id);
    if (this.mode.vitrin) return this.vitrinDress();
    // yerel oyun burada dağıtmayı başlatır (yeni oyun); online'da dağıtma sunucudan gelir
    this.ctrl.start();
    const dealt = this.beginDeal(true);
    if (dealt) this.eslesmeGoster();
    if (!dealt) {
      this.ruleIntro();
      this.dealBacks();
      sfx.shuffle();
      this.resetWaiting();
    }
    this.sync();
    this.dealing = false;
    if (!dealt) this.ctrl.hold(this.bannerMs + 100);
  }

  /** Soldaki yan taş ıstakaya sürüklenerek de alınır (dokunmak aynen sürer). */
  private installYan() {
    this.yanYuva = null;
    const yerine = (img: Phaser.GameObjects.Image) => {
      img.setData('yanda', false);
      this.sync();
    };
    const y = (this.yanSurukle = new YanSurukle<Phaser.GameObjects.Image>(
      {
        tas: () => {
          const t = this.myDraw && !this.paused && !this.pinching() ? this.s.pendingDiscard?.tile : null;
          const img = t && this.tiles.get(t.id);
          return img ? { id: t.id, img, x: img.x, y: img.y } : null;
        },
        kaldir: (img) => {
          this.closeIstakaMenu();
          this.tiles.halt(img);
          img.setData('yanda', true).setDepth(5000);
          this.tweens.add({ targets: img, scale: RACK.scale * 1.12, angle: 0, duration: 90 });
        },
        tasi: (img, px, py) => void img.setPosition(px, py),
        yuva: (px, py) => this.slotAt(px, py),
        al: (id, yuva) => {
          this.yanYuva = { id, yuva };
          const img = this.tiles.get(id);
          if (!this.humanAct({ type: 'takeDiscard' })) {
            this.yanYuva = null;
            if (img) yerine(img);
          } else if (img?.getData('yanda')) this.time.delayedCall(BEKLE_MS, () => img.active && img.getData('yanda') && yerine(img)); // çevrim içi: yanıt gelene dek bırakıldığı yerde
        },
        don: (img, bosa) => {
          if (bosa) this.tutorial?.note('yanGeri');
          yerine(img);
        },
      },
      this.input.dragDistanceThreshold,
    ));
    this.discardHits[3].on('pointerdown', (p: Phaser.Input.Pointer) => y.basti(p.id, p.worldX, p.worldY));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => y.kaydi(p.id, p.worldX, p.worldY));
    const kalkti = (p: Phaser.Input.Pointer) => y.birakti(p.id, p.worldX, p.worldY);
    this.input.on('pointerup', kalkti);
    this.input.on('pointerupoutside', kalkti);
  }

  /** §70 vitrin: kamera mağaza penceresindeki dikdörtgene sığar (masanın tamamı, küçültülmüş). */
  private vitrinCamera() {
    const v = this.mode.vitrin!;
    const R = RENDER_SCALE;
    this.cameras.main
      .setViewport(Math.round(v.x * R), Math.round(v.y * R), Math.round(v.w * R), Math.round(v.h * R))
      .setZoom((R * v.w) / GAME_W)
      .centerOn(GAME_W / 2, GAME_H / 2)
      .fadeIn(dur(160), 6, 25, 27);
  }

  /**
   * §70 vitrin: dağıtma, kural gösterimi, botlar, ses ve kayıt yok; masa el başındaki hâliyle durur.
   * Değişen yer altın çizgiyle çerçevelenir; çerçevede oyuncu kartı gösterilir. Taşlar, ıstaka ve taş
   * arkasında mağaza penceresinin sağ kutusunda gerçek boyutta yakın görünüm (ikinci kamera) vardır.
   */
  private vitrinDress() {
    const v = this.mode.vitrin!;
    this.resetWaiting();
    this.sync();
    this.dealing = false;
    if (v.card) this.showPlayerCard(0);
    if (v.hl) this.vitrinOutline(v.hl);
    const n = v.near;
    if (!n) return;
    // ekran dışında (ana kamera görmez) kurulur; ikinci kamera 1:1 (oyundaki boy) gösterir
    const ox = 0;
    const oy = GAME_H + 400;
    const objs = n.kind === 'back' ? this.nearBack(ox, oy, n.w, n.h) : this.nearRack(ox, oy, n.w, n.h);
    this.cameras.main.ignore(objs);
    const R = RENDER_SCALE;
    const cam = this.cameras.add(Math.round(n.x * R), Math.round(n.y * R), Math.round(n.w * R), Math.round(n.h * R));
    cam.setZoom(R).centerOn(ox + n.w / 2, oy + n.h / 2).fadeIn(dur(160), 6, 25, 27);
    const own = new Set<Phaser.GameObjects.GameObject>(objs);
    cam.ignore(this.children.list.filter((o) => !own.has(o)));
  }

  /**
   * §70 yakın görünüm: ıstaka (oyuncunun ya da önizlenen) üstünde birkaç taş, "Istakayı gör" ölçüsünde
   * (taş RACK.scale, yuva 60, raflar 92/178): üstte dört renk, altta okeyli seri. Yazı yok.
   */
  private nearRack(ox: number, oy: number, w: number, h: number): Phaser.GameObjects.GameObject[] {
    const out: Phaser.GameObjects.GameObject[] = [rackImage(this, this.rackOf(0), ox, oy, w, h, [92, 178], 14)];
    const rows: [Tile['color'] | null, number][][] = [
      [['red', 5], ['blue', 5], ['black', 5], ['yellow', 5]],
      [['red', 9], [null, 0], ['red', 11]],
    ];
    rows.forEach((row, r) =>
      row.forEach(([color, value], i) => {
        const t: Tile = { id: -1, color: color ?? 'red', value: value || 1, joker: color === null };
        out.push(this.add.image(ox + w / 2 + (i - (row.length - 1) / 2) * 60, oy + 50 + r * 88, tileKey(t)).setScale(RACK.scale));
      }),
    );
    return out;
  }

  /** §70 yakın görünüm (taş arkası): masanın çuhası üstünde deste (oyundaki gibi) ve bekleyen iki yığın. */
  private nearBack(ox: number, oy: number, w: number, h: number): Phaser.GameObjects.GameObject[] {
    const R = RENDER_SCALE;
    const sx = DECK.x - w / 2;
    const sy = DECK.y - h / 2;
    const out: Phaser.GameObjects.GameObject[] = [this.add.image(ox - sx, oy - sy, 'table-bg').setOrigin(0).setScale(1 / R).setCrop(sx * R, sy * R, w * R, h * R)];
    const cy = oy + h / 2;
    const dx = ox + w / 2 - 54;
    // oyundaki gibi gerçek yığın (§71): 7 katman, alt kenarı oyundaki yerinde
    const g = this.add.graphics();
    const ty = drawPileLayers(g, dx, cy + (PILE_BOTTOM - DECK.y), 7);
    out.push(g, this.add.image(dx, ty, 'tile-back').setScale(PILE_S));
    for (const k of [0, 1]) out.push(makeStack(this, ox + w / 2 + 36 + k * 50, cy - 8, 5, 1));
    return out;
  }

  /**
   * §70 vitrin: değişen yerin altın çizgisi. Bindirme ilkesi: çizgi masadaki yazı ve düğmelerin (kural kartı,
   * koltuklar, durum şeridi, deste sayısı…) üstünden geçmez; onların hizasında kesilir.
   */
  private vitrinOutline([x, y, w, h]: [number, number, number, number]) {
    const LW = 4;
    const R = 12;
    const cam = this.cameras.main;
    const obs = this.children.list
      .filter((o): o is Phaser.GameObjects.Container | Phaser.GameObjects.Text => o instanceof Phaser.GameObjects.Container || o instanceof Phaser.GameObjects.Text)
      .filter((o) => o.visible && o.alpha > 0 && !(o.cameraFilter & cam.id))
      .map((o) => {
        const b = o.getBounds();
        // pay: panel/düğme/şerit (kapsayıcı; arka planı çizim olabilir) geniş, yalın yazı dar
        const [px, py] = o instanceof Phaser.GameObjects.Text ? [8, 4] : [16, 8];
        return { w: b.width, x0: b.x - px, x1: b.right + px, y0: b.y - py, y1: b.bottom + py };
      })
      .filter((b) => b.w > 0 && b.w < GAME_W - 40);
    const g = this.add.graphics().setDepth(9000).lineStyle(LW, UI.gold, 1);
    const free = (a0: number, a1: number, blocked: [number, number][]) => {
      let segs: [number, number][] = [[a0, a1]];
      for (const [b0, b1] of blocked) segs = segs.flatMap(([s0, s1]) => (b1 <= s0 || b0 >= s1 ? [[s0, s1]] : ([[s0, Math.min(s1, b0)], [Math.max(s0, b1), s1]] as [number, number][]).filter(([p, q]) => q - p > 30)));
      return segs;
    };
    const hEdge = (yy: number) => {
      const bl = obs.filter((o) => yy + LW / 2 > o.y0 && yy - LW / 2 < o.y1).map((o): [number, number] => [o.x0, o.x1]);
      for (const [a, b] of free(x + R, x + w - R, bl)) g.lineBetween(a, yy, b, yy);
    };
    const vEdge = (xx: number) => {
      const bl = obs.filter((o) => xx + LW / 2 > o.x0 && xx - LW / 2 < o.x1).map((o): [number, number] => [o.y0, o.y1]);
      for (const [a, b] of free(y + R, y + h - R, bl)) g.lineBetween(xx, a, xx, b);
    };
    hEdge(y);
    hEdge(y + h);
    vEdge(x);
    vEdge(x + w);
    // köşe yayları: köşe boşsa
    const corners: [number, number, number][] = [
      [x + R, y + R, Math.PI],
      [x + w - R, y + R, -Math.PI / 2],
      [x + w - R, y + h - R, 0],
      [x + R, y + h - R, Math.PI / 2],
    ];
    for (const [cx, cy, a] of corners) {
      if (obs.some((o) => cx + R + LW > o.x0 && cx - R - LW < o.x1 && cy + R + LW > o.y0 && cy - R - LW < o.y1)) continue;
      g.beginPath();
      g.arc(cx, cy, R, a, a + Math.PI / 2);
      g.strokePath();
    }
  }

  /** Bekleyen yığınlar deste sayısına göre (öğretici ve önizlemede yok). */
  private resetWaiting() {
    if (this.tutorial || this.mode.preview || this.mode.tutorial) return this.waiting.clear();
    this.waiting.reset(this.s.starter, this.s.deck.length);
  }

  /**
   * Yeni elin dağıtması (§34, §44). Denetçi dağıtma bildiriyorsa onu oynatır; online'da sunucu dağıtmayı
   * bilmiyorsa (eski sunucu) yeni elde kısa otomatik dağıtma. Dağıtma yoksa (öğretici, önizleme, kayıttan
   * dönüş) false: el bugünkü gibi başlar.
   */
  private beginDeal(first: boolean): boolean {
    const s = this.s;
    const reduced = motionReduced();
    let mode: DealMode = reduced ? 'instant' : 'full';
    let info = this.ctrl.deal && this.ctrl.deal.round === s.roundIndex ? this.ctrl.deal : null;
    if (!info) {
      const fresh = this.ctrl.online && !this.ctrl.dealKnown && (!first || !!this.mode.roundStartAt);
      if (!fresh || s.phase === 'roundOver' || s.phase === 'gameOver') return false;
      info = { round: s.roundIndex, dealer: dealerOf(s.starter), starter: s.starter, step: 2, auto: true, endsAt: Date.now() };
      if (mode === 'full') mode = 'fast';
    }
    this.deal?.destroy();
    this.waiting.clear();
    // kural kartı dağıtmada şeritte (kural sekansı dağıtmadan sonra oynar, §44 D12)
    this.clearRuleIntro();
    this.ruleKeepOpen = false;
    this.ruleCollapsed = false; // bayrak önceki masadan kalmış olabilir: kart gerçekten şeride insin
    this.setRuleCollapsed(true, false);
    const spill = mode === 'instant' ? null : this.spill;
    if (mode === 'instant') this.spill?.destroy();
    this.spill = null;
    this.dealHide = new Set(this.me.hand.map((t) => t.id));
    this.dealExtraId = s.starter === 0 && s.extraTile ? s.extraTile.id : null;
    // sıra süresi dağıtma bitince başlar (dağıtma sonunda yeniden kurulur)
    this.roundHoldUntil = Date.now() + 60_000;
    this.deal = new DealView(this, {
      dealer: info.dealer,
      starter: info.starter,
      mine: info.dealer === 0 && !info.auto,
      names: s.players.map((p) => p.name),
      extra: s.extraTile,
      mode,
      spill,
      anchor: (seat) => this.anchor(seat),
      tagAt: (seat) => DEAL_TAG_AT[seat],
      reveal: (n, extra) => this.dealReveal(n, extra),
      done: () => this.dealFinished(),
    });
    this.deal.setState(info.step, info.auto, info.endsAt);
    return true;
  }

  /** Denetçinin dağıtma durumunu görünüme ilet (her değişiklikte). */
  private pollDeal() {
    const v = this.deal;
    if (!v?.busy) return;
    const s = this.s;
    // oyun başladı bile (biri taş attı, istek sorusu, el bitti): dağıtma görseli beklemeden biter
    if (roundProgressed(s)) return v.skip();
    const d = this.ctrl.deal;
    if (d && d.round === this.s.roundIndex) v.setState(d.step, d.auto, d.endsAt);
    // sunucu dağıtmayı bildirmiyor (yeniden başladı, el ilerledi): kalan hemen
    else if (this.ctrl.dealKnown) v.setState(2, true, Date.now());
  }

  /** Istakama n taş vardı: sırayla açılır (fazlalık kendi taşıyla). 15 = hepsi. */
  private dealReveal(n: number, extra = false) {
    const ids: number[] = [];
    if (n >= 15) ids.push(...this.dealHide);
    else if (extra) {
      if (this.dealExtraId !== null && this.dealHide.has(this.dealExtraId)) ids.push(this.dealExtraId);
    } else {
      for (const id of this.slots) {
        if (ids.length >= n) break;
        if (id !== null && id !== this.dealExtraId && this.dealHide.has(id)) ids.push(id);
      }
    }
    ids.forEach((id, k) => {
      this.dealHide.delete(id);
      const img = this.tiles.get(id);
      if (!img) return;
      this.tweens.killTweensOf(img);
      const y = img.y;
      img.setAlpha(0).setY(y - 14);
      this.tweens.add({ targets: img, alpha: 1, y, duration: 160, delay: k * 18, ease: 'Cubic.easeOut' });
    });
    if (ids.length && n < 15) sfx.place(0);
  }

  /** Dağıtma görsel olarak bitti: deste ve bekleyen yığınlar yerinde, el başı kural sekansı (§40), sonra sıra. */
  private dealFinished() {
    this.deal = null;
    this.dealHide.clear();
    this.resetWaiting();
    this.roundHoldUntil = Date.now() + ROUND_HOLD_MS;
    // "Animasyon: az"da dağıtma anında biter: kural kartı eşleşme kartının altında kalmasın
    if (this.eslesme) this.eslesmeSonra = () => this.ruleIntro();
    else this.ruleIntro();
    this.ctrl.hold(this.bannerMs + 100);
    this.sync();
  }

  /** Maç Ara oyununun başındaki eşleşme kartı ve kapanınca yapılacak iş. */
  private eslesme: Phaser.GameObjects.Container | null = null;
  private eslesmeSonra: (() => void) | null = null;

  /** Dört oyuncu, ilk dağıtmanın karıştırma bölümü boyunca görünür (o sırada kimse oynayamaz); dokununca kapanır. */
  private eslesmeGoster() {
    const s = this.s;
    if (!eslesmeVar({ mac: !!this.mode.match, yeni: !!this.mode.roundStartAt, el: s.roundIndex, biten: s.history.length })) return;
    const kapat = () => {
      const c = this.eslesme;
      if (!c) return;
      this.eslesme = null;
      popOut(this, c);
      const sonra = this.eslesmeSonra;
      this.eslesmeSonra = null;
      sonra?.();
    };
    this.eslesme = eslesmeKart(this, eslesmeKisileri(s.players, (i) => this.frameOf(i), playerCard().level, galibiyetSerisi()), kapat);
    this.time.delayedCall(ESLESME_MS, kapat);
  }

  /**
   * D4: dağıtmada dokunuş. Sahnede herhangi bir yere dokunup kaldırmak sayılır; düğmeye/menüye/uyarıya
   * dokunmak, açık pencere ya da sürükleme sayılmaz. Masadaki taşlar ve masa alanları dokunuşu engellemez.
   */
  private onDealTap(p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) {
    const v = this.deal;
    if (!v?.canTap || this.overlayKind !== 'none' || this.istakaMenu) return;
    if (p.getDistance() > 12) return;
    const ok = over.every((o) => typeof o.getData?.('id') === 'number' || o.getData?.('dealTap') === true);
    if (!ok) return;
    v.tapped();
    this.ctrl.dealTap();
  }

  /** Öğreticinin ışık tutacağı yerler (canlı konumlar; her karede okunur). */
  private spotCtx(): SpotCtx {
    const rect = (r: { x: number; y: number; width: number; height: number }) => ({ x: r.x, y: r.y, w: r.width, h: r.height });
    return {
      tilePos: (id) => {
        const img = this.tiles?.get(id);
        return img && img.active ? { x: img.x, y: img.y } : null;
      },
      button: (name) => {
        const b = this.buttons[name as keyof typeof this.buttons];
        return { x: b.x - b.width / 2, y: b.y - b.height / 2, w: b.width, h: b.height };
      },
      meld: (id) => {
        const h = this.meldHits.find((m) => m.id === id);
        return h ? rect(h.rect) : null;
      },
      myZone: () => {
        const z = this.myZone();
        return { x: z.x0, y: z.y0, w: z.x1 - z.x0, h: z.y1 - z.y0 };
      },
      deck: () => DECK,
      discardSpot: () => this.slotAnchor(0),
      sideSpot: () => this.discardPos(3),
      rulePanel: () => ({ ...RULE_CARD, w: this.ruleInner.w }),
      partner: () => {
        const { root, size } = this.seats[2];
        return { x: root.x - size.w / 2, y: root.y - size.h / 2, w: size.w, h: size.h };
      },
      selected: () => this.selected,
      stagedCount: () => this.staged.length,
      stagedIds: () => this.staged.flat(),
      stagedGroups: () => this.staged,
      rack: () => ({ ...RACK.board, w: RACK.board.w, h: RACK.board.h }),
      rotated: () => this.rotated,
      rackMoves: () => this.rackMoveCount,
      sorts: () => this.sortCounts,
      istakaRow: (name) => (this.istakaMenu ? this.istakaRows[name] ?? null : null),
      claimButton: () => (this.overlayKind === 'claim' ? this.claimYesRect : null),
      idleMs: () => this.time.now - this.lastInputAt,
      tutuyor: () => this.dragging || this.input.activePointer.isDown,
      bosYuva: (x, y) => {
        let en: { x: number; y: number; d: number } | null = null;
        for (let i = 0; i < this.slots.length; i++) {
          if (this.slots[i] !== null) continue;
          const p = this.slotPos(i);
          const d = p.row < RACK.rows ? Math.hypot(p.x - x, p.y - y) : Infinity;
          if (d < (en?.d ?? Infinity)) en = { x: p.x, y: p.y, d };
        }
        return en && { x: en.x, y: en.y };
      },
    };
  }

  private buildStaticTable() {
    // K27: üç atma yuvası (alt, sağ, üst) ve üç per alanı hiç değişmez: bir kez dokuya pişirilir
    // (eskiden her karede yeniden üçgenlenen ~360 Graphics komutu). Soldakiler ray yüzünden ayrı ve canlı.
    const fixed = [0, 1, 2];
    const xs = fixed.flatMap((i) => [MELD_ZONES[i].x0, MELD_ZONES[i].x1, DISCARD_POS[i].x - 27, DISCARD_POS[i].x + 27]);
    const ys = fixed.flatMap((i) => [MELD_ZONES[i].y0, MELD_ZONES[i].y1, DISCARD_POS[i].y - 36, DISCARD_POS[i].y + 32]);
    const box = { x: Math.min(...xs) - 2, y: Math.min(...ys) - 2, w: Math.max(...xs) - Math.min(...xs) + 4, h: Math.max(...ys) - Math.min(...ys) + 4 };
    const sabit = bakedImage(this, 'masa-sabit', box, (g) => {
      // atılan taş yuvaları
      for (const i of fixed) {
        const p = DISCARD_POS[i];
        g.lineStyle(2, 0xffffff, 0.16);
        g.strokeRoundedRect(p.x - 26, p.y - 35, 52, 66, 9);
      }
      // perlerin yeri
      for (const i of fixed) {
        const z = MELD_ZONES[i];
        g.fillStyle(0x000000, 0.07);
        g.fillRoundedRect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0, 14);
      }
    }).setDepth(1);
    this.odakGfx = this.add.graphics().setDepth(1);
    // soldaki yuvanın çerçevesi ve soldaki per alanı ayrı çizilir: ray kullanılırken yukarı kayar / kısalır (§52)
    this.sideSlotGfx = this.add.graphics().setDepth(1);
    this.sideShade = this.add.graphics().setDepth(1);
    const left = DISCARD_POS[3];
    this.sideSlotGfx.lineStyle(2, 0xffffff, 0.16);
    this.sideSlotGfx.strokeRoundedRect(left.x - 26, left.y - 35, 52, 66, 9);
    this.atT = txt(this, DISCARD_POS[0].x, DISCARD_POS[0].y + 38, 'AT', 13, atRengi(masaUygula(profile()).feltTheme), 900).setOrigin(0.5, 0).setDepth(1);
    this.sabitMasa = [sabit, this.sideSlotGfx, this.sideShade];
    this.applyRailLift();
  }

  /** Soldaki atılan taşın yeri (ray kullanılırken rayın üstünde, §52). */
  private discardPos(seat: number): { x: number; y: number } {
    const p = this.slotAnchor(seat);
    return seat === 3 && this.railShift ? { x: p.x, y: this.odak ? ODAK.liftY : RAIL_LIFT.sideY } : p;
  }

  /** Hazırlık şeridi (ray kullanılırken rayın üstünde, §52). */
  private stripRect() {
    return this.railShift ? { ...STRIP, y: STRIP.y - RAIL_LIFT.stripDy, h: RAIL_LIFT.stripH } : { ...STRIP };
  }

  /** Hazırlık şeridinin içi (taşların dizildiği alan). */
  private stripZone(): Zone {
    const s = this.stripRect();
    return { x0: s.x + 70, x1: s.x + s.w - 8, y0: s.y + 4, y1: s.y + s.h - 2 };
  }

  /**
   * Bir rakibin per alanı: ray kullanılırken soldaki kısalır; şerit de görünürken sağdaki şeride değmez (§52).
   * Kural kartı açıkken üstteki oyuncunun perleri kartın sağından başlar (kartın altında kalmaz; taşlar küçülür).
   */
  private meldZone(seat: number, stripOn: boolean): Zone {
    const z = this.odak ? ODAK.zones[seat] : MELD_ZONES[seat];
    if (seat === 2 && !this.odak && !this.ruleCollapsed && this.ruleCard?.visible) return { ...z, x0: Math.max(z.x0, RULE_CARD.x + this.ruleInner.w * this.ruleScale + 12) };
    if (this.railShift && (seat === 1 || seat === 3)) return { ...z, y1: this.odak ? ODAK.sideY1 : RAIL_LIFT.sideMeldY1 };
    return z;
  }

  /** Ray kullanımına göre yerleşimin son hâli; değişirse kayan çizimler rayla aynı sürede kayar. */
  private setRailShift(on: boolean, animate: boolean) {
    if (on === this.railShift) return;
    this.railShift = on;
    this.railShiftAt = this.time.now;
    this.tweens.killTweensOf(this.liftProxy);
    const to = on ? 1 : 0;
    const d = animate ? dur(DUR.slow + 90) : 0;
    if (!d) {
      this.railLift = to;
      this.applyRailLift();
      return;
    }
    this.liftProxy.v = this.railLift;
    this.tweens.add({
      targets: this.liftProxy,
      v: to,
      duration: d,
      ease: on ? EASE.out : EASE.inOut,
      onUpdate: () => {
        this.railLift = this.liftProxy.v;
        this.applyRailLift();
      },
    });
  }

  private readonly liftProxy = { v: 0 };

  /** Kayan çizimleri railLift'e göre yerleştirir (taşlar kendi hedeflerine kendileri kayar). */
  private applyRailLift() {
    const k = this.railLift;
    const p = DISCARD_POS[3];
    const dy = (p.y - RAIL_LIFT.sideY) * k;
    this.sideSlotGfx?.setY(-dy);
    this.sideGlowGfx?.setY(-dy);
    if (this.odak) this.sideHit?.setY(this.discardPos(3).y);
    else this.sideHit?.setY(p.y - (p.y - RAIL_LIFT.sideHitY) * k);
    this.stripBg?.setY(-RAIL_LIFT.stripDy * k);
    for (const o of this.stripLiftObjs) if (o.obj.active) o.obj.setY(o.baseY - RAIL_LIFT.stripDy * k);
    const z = MELD_ZONES[3];
    const y1 = z.y1 - (z.y1 - RAIL_LIFT.sideMeldY1) * k;
    this.sideShade?.clear().fillStyle(0x000000, 0.07).fillRoundedRect(z.x0, z.y0, z.x1 - z.x0, y1 - z.y0, 14);
  }

  private buildRulePanel() {
    // Kural kartı: krem bir okey taşı yüzü gibi (alt kalınlıklı), solda safran çini yıldızında el no.
    const { x, y, h } = RULE_CARD;
    const L = this.ruleInner;
    const w = L.w;
    const c = this.add.container(x, y).setDepth(this.ruleDepth);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.3);
    g.fillRoundedRect(2, 8, w, h, 18);
    g.fillStyle(0x06191b, 1);
    g.fillRoundedRect(-2, -2, w + 4, h + 4, 20);
    // K8 N12: kart takılı taş görünümünün malzemesini alır (gövde, yüz tonları, parlaklık); klasikte bugünkü krem
    const ts = currentTileStyle();
    const col = (h: string) => Phaser.Display.Color.HexStringToColor(h).color;
    const klasik = ts === TILE_STYLES['tile-klasik'];
    g.fillStyle(klasik ? 0xcdb98e : col(ts.body), 1);
    g.fillRoundedRect(0, 0, w, h, 18);
    g.fillStyle(klasik ? 0xfff8ea : col(ts.face[1]), 1);
    g.fillRoundedRect(0, 0, w, h - 7, 18);
    if (!klasik) {
      g.fillStyle(col(ts.face[0]), 1);
      g.fillRoundedRect(4, 3, w - 8, (h - 7) / 2, 16);
      g.fillStyle(col(ts.face[1]), 1);
      g.fillRect(4, (h - 7) / 2 - 8, w - 8, 12);
    }
    g.fillStyle(0xffffff, klasik ? 0.75 : 0.75 * ts.shine);
    g.fillRoundedRect(8, 5, w - 16, 10, 5);
    const c1 = Phaser.Display.Color.HexStringToColor(ts.face[1]);
    const dark = (0.299 * c1.red + 0.587 * c1.green + 0.114 * c1.blue) / 255 < 0.5;
    // el numarası: safran yıldız
    g.fillStyle(0x06191b, 1);
    star8(g, L.starX, h / 2 - 3, L.starEdge, 0.74);
    g.fillStyle(0xbd6d06, 1);
    star8(g, L.starX, h / 2 - 1, L.starR, 0.74);
    g.fillStyle(UI.gold, 1);
    star8(g, L.starX, h / 2 - 4, L.starR, 0.74);
    this.ruleChip = txt(this, L.starX, h / 2 - 5, '', L.chip, '#5a3300', 900, { align: 'center', lineSpacing: -4 }).setOrigin(0.5);
    this.ruleName = txt(this, L.textX, L.nameY, '', L.name, dark ? '#f3f6f8' : '#123c41', 900);
    // öğreticinin büyütülmeyen kartında taş biraz kısa: ikinci satır kartın alt kalınlığına değmesin
    this.ruleDesc = new TasliYazi(this, L.textX, L.descY, '', { size: L.desc, color: dark ? '#b9c6cf' : '#4d6b68', weight: 800, kat: this.ruleInner === RULE_INNER.tutorial ? 1.2 : 1.5, maxW: L.descW, lineSpacing: L.descGap });
    // fazlalık taşı ve yazısı kartın sağ ucunda; oyunda ▴ düğmesi onların üstünde (§30, hiçbir şeyi örtmez)
    // §60: yazı kartın krem yüzünde kalır (alt kalınlık bandı h-7…h)
    this.ruleExtra = this.add.image(L.extraX, h / 2 + L.extraDy, 'tile-back').setScale(L.extraScale);
    const extraT = txt(this, L.extraX, h - L.extraTy, 'fazlalık', L.extraT, dark ? '#9fb0bb' : '#7a8c88', 900).setOrigin(0.5, 1);
    // kuralı açtın mı: adın yanında küçük rozet (eskiden ıstakanın üstündeki çipteydi)
    this.ruleStateBg = this.add.graphics();
    this.ruleStateT = txt(this, 0, L.lockTextY, '', L.lock, '#ffffff', 900).setOrigin(0, 0.5);
    c.add([g, this.ruleChip, this.ruleName, this.ruleDesc, this.ruleExtra, extraT, this.ruleStateBg, this.ruleStateT]);
    // tutamak: yukarı kaydır → kart yukarı çekilir, küçük şerit kalır. Oyunda tutamak sağ alttaki ▴
    // düğmesine alındı (§30 B2; ince gri çizgi açıklama satırının üstüne biniyordu); öğreticide aynen.
    if (this.mode.tutorial) {
      const grip = this.add.graphics();
      grip.fillStyle(0x7a8c88, 0.8);
      grip.fillRoundedRect(w / 2 - 26, h - 16, 52, 6, 3);
      c.add(grip);
    }
    this.ruleCard = c.setScale(this.ruleScale);
    // küçük şerit: aşağı çek ya da dokun → kart geri açılır
    // §30 B3: sekme gibi okunur — altın ince çerçeve, solda el no + kural adı, sağda altın ▾ düğmesi
    const PW = RULE_PILL.w;
    const PH = RULE_PILL.h;
    const pill = this.add.container(x, y).setDepth(60);
    const pulse = this.add.graphics();
    pulse.fillStyle(UI.gold, 1);
    pulse.fillRoundedRect(-7, -7, PW + 14, PH + 14, PH / 2 + 7);
    pulse.setAlpha(0);
    // K27: şeridin zemini ve ok düğmesi durağan: bir kez dokuya pişirilir
    const pg = bakedImage(this, `rule-pill-${PW}x${PH}`, { x: -3, y: -3, w: PW + 6, h: PH + 9 }, (g) => {
      g.fillStyle(0x000000, 0.3);
      g.fillRoundedRect(0, 5, PW, PH, PH / 2);
      g.fillStyle(0x06191b, 1);
      g.fillRoundedRect(-2, -2, PW + 4, PH + 4, PH / 2 + 2);
      g.fillStyle(UI.gold, 1);
      g.fillRoundedRect(0, 0, PW, PH, PH / 2);
      g.fillStyle(0xfff8ea, 1);
      g.fillRoundedRect(2, 2, PW - 4, PH - 4, PH / 2 - 2);
    }, { x, y });
    this.rulePillT = txt(this, 18, PH / 2, '', 20, '#123c41', 900).setOrigin(0, 0.5);
    const ax = PW - PH / 2 - 2;
    const ag = bakedImage(this, `rule-pill-ok-${PH}`, { x: ax - 16, y: PH / 2 - 16, w: 32, h: 34 }, (g) => {
      g.fillStyle(0x06191b, 1);
      g.fillCircle(ax, PH / 2 + 1, 15);
      g.fillStyle(UI.gold, 1);
      g.fillCircle(ax, PH / 2, 14);
    }, { x, y });
    const arrow = txt(this, ax, PH / 2 + 1, '▾', 20, '#123c41', 900).setOrigin(0.5);
    // dokunma alanı: kartın kapladığı yükseklik kadar (812×375'te ≥ 44 px), şeridin genişliği kadar
    const pz = this.add.zone(PW / 2, RULE_PILL.hitH / 2 - y, PW + 8, RULE_PILL.hitH).setInteractive({ useHandCursor: true });
    pill.add([pulse, pg, this.rulePillT, ag, arrow, pz]);
    pill.setVisible(false);
    this.rulePill = pill;
    this.rulePulse = pulse;
    // ▾ 6 sn'de bir hafifçe aşağı-yukarı kıpırdar (azaltılmış hareket: kıpırdamaz)
    this.time.addEvent({
      delay: 6000,
      loop: true,
      callback: () => {
        if (!this.ruleCollapsed || !pill.visible || motionReduced()) return;
        this.tweens.add({ targets: arrow, y: PH / 2 + 5, duration: 160, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
      },
    });
    // kart: yukarı kaydırma ya da karta herhangi bir yerinden dokunma kapatır (§30 B2)
    const cz = this.add.zone(w / 2, h / 2, w, h).setInteractive({ useHandCursor: !this.mode.tutorial });
    c.add(cz);
    // §30 B2: sağ alt köşede belirgin ▴ düğmesi (dokunma alanı 88×88; basınca çöker). Öğreticide yok.
    if (!this.mode.tutorial) {
      // düğme kartın içinde, sağ üst köşede: taşmaz, fazlalık taşını ve yazısını örtmez
      const bx = w - 20;
      const by = 17;
      const btn = this.add.container(bx, by).setScale(0.8);
      const bs = this.add.graphics();
      bs.fillStyle(0x06191b, 1);
      bs.fillCircle(0, 4, 18);
      const bf = this.add.graphics();
      bf.fillStyle(0x06191b, 1);
      bf.fillCircle(0, 0, 18);
      bf.fillStyle(UI.gold, 1);
      bf.fillCircle(0, -1, 15.5);
      const bt = txt(this, 0, -2, '▴', 26, '#123c41', 900).setOrigin(0.5);
      const face = this.add.container(0, 0, [bf, bt]);
      btn.add([bs, face]);
      this.ruleCloseBtn = btn;
      const bz = this.add.zone(bx - 8, by + 10, 56, 60).setInteractive({ useHandCursor: true });
      c.add([btn, bz]);
      const up = () => face.setY(0);
      bz.on('pointerdown', () => {
        face.setY(4);
        haptic(HAPTIC.light);
      });
      bz.on('pointerout', up);
      bz.on('pointerup', up);
      onTap(bz, () => (this.introPhase ? this.skipRuleIntro() : this.setRuleCollapsed(true)));
    }
    // kaydırma parmak hareket ederken algılanır (parmak ekran/tuval dışında kalksa da çalışsın)
    let swipe: { y0: number; target: 'card' | 'pill' } | null = null;
    cz.on('pointerdown', (p: Phaser.Input.Pointer) => (swipe = { y0: p.worldY, target: 'card' }));
    pz.on('pointerdown', (p: Phaser.Input.Pointer) => (swipe = { y0: p.worldY, target: 'pill' }));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!swipe || !p.isDown || this.introPhase) return;
      const dy = p.worldY - swipe.y0;
      if (swipe.target === 'card' && dy < -24) {
        swipe = null;
        this.setRuleCollapsed(true);
      } else if (swipe.target === 'pill' && dy > 14) {
        swipe = null;
        this.setRuleCollapsed(false);
      }
    });
    const end = (p: Phaser.Input.Pointer) => {
      const sw = swipe;
      swipe = null;
      if (!sw || Math.abs(p.worldY - sw.y0) >= 8) return;
      // el başı sekansı sürerken karta dokunmak beklemeyi keser (§40 R5)
      if (this.introPhase) {
        if (sw.target === 'card') this.skipRuleIntro();
        return;
      }
      // dokunma: şerit açar, karta dokunmak kapatır (simetrik; öğreticide kapatma kapalı)
      this.setRuleCollapsed(sw.target === 'card');
    };
    this.input.on('pointerup', end);
    this.input.on('pointerupoutside', end);
    // §40 R6: kart her elde kendiliğinden kapandığı için eski "kapalı kalsın" kaydı kalktı
    try {
      localStorage.removeItem('kut-rule-collapsed');
    } catch {
      /* depolama yok */
    }
  }

  private ruleCard!: Phaser.GameObjects.Container;
  /** Kartın içi, katmanı ve açık ölçeği (öğreticide kart hep açık: geniş, taşların altında, büyümez). */
  private get ruleInner() {
    return this.mode.tutorial ? RULE_INNER.tutorial : RULE_INNER.play;
  }
  private get ruleDepth() {
    return this.mode.tutorial ? 60 : RULE_DEPTH;
  }
  private get ruleScale() {
    return this.mode.tutorial ? 1 : RULE_OPEN;
  }
  private rulePill!: Phaser.GameObjects.Container;
  private rulePillT!: Phaser.GameObjects.Text;
  private rulePulse!: Phaser.GameObjects.Graphics;
  private ruleHint: Phaser.GameObjects.Container | null = null;
  private rulePillRound = -1;
  private ruleCollapsed = false;
  private ruleCloseBtn: Phaser.GameObjects.Container | null = null;
  /** §40 el başı sekansı: 'spin' rastgele modda çark dönerken, 'center' kart ortadayken. */
  private introPhase: 'spin' | 'center' | null = null;
  private introSkipAsked = false;
  private introParts: Phaser.GameObjects.GameObject[] = [];
  private introTimers: Phaser.Time.TimerEvent[] = [];
  /** Oyuncu kartı bu elde kendisi açtı: el boyunca kendiliğinden kapanmaz (§40 R6). */
  private ruleKeepOpen = false;

  private clearRuleIntro() {
    this.introTimers.forEach((t) => t.remove(false));
    this.introTimers = [];
    this.introParts.forEach((o) => o.destroy());
    this.introParts = [];
    this.introPhase = null;
    this.introSkipAsked = false;
  }

  /**
   * §40 el başı kural sekansı: kural kartının kendisi ortada 1,7 kat büyük görünür (R1), ≈1,5 sn sonra
   * küçülerek sol üstteki yerine kayar (R2), çevresinde iki kez altın parıltı yanar, ≈4 sn sonra
   * kendiliğinden şeride kapanır (R3). Ortadayken dokunmak beklemeyi keser. Eski enine bant kalktı;
   * bandın "Başlayan" satırı ve notu kartın altına geldi.
   */
  private ruleIntro() {
    const s = this.s;
    const g = this.ctrl.game;
    const random = s.ruleOrder === 'random';
    const reduced = motionReduced();
    this.clearRuleIntro();
    const card = this.ruleCard;
    const { h } = RULE_CARD;
    const { w } = this.ruleInner;
    const S = 1.7;
    this.tweens.killTweensOf([card, this.rulePill, this.rulePulse]);
    if (this.ruleHint) {
      this.ruleHint.destroy();
      this.ruleHint = null;
    }
    this.ruleCollapsed = false;
    this.ruleKeepOpen = false;
    this.rulePill.setVisible(false).setAlpha(0).setScale(1);
    this.rulePulse.setAlpha(0);
    const cx = GAME_W / 2 - (w * S) / 2;
    const cy = DECK.y - (h * S) / 2 - 10;
    card.setVisible(true).setPosition(cx, cy).setScale(S).setDepth(3500).setAlpha(1);
    this.ruleCloseBtn?.setAlpha(0);
    // masa kararır; kartın dışında herhangi bir yere dokunmak da beklemeyi keser
    // dikdörtgen: tuvalin dışındaki zemin de aynı oranda kararsın (K24, pageBackdrop.ts)
    const scrim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.5).setOrigin(0).setDepth(3499);
    const hit = this.add.zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H).setDepth(3499).setInteractive();
    hit.on('pointerup', () => this.skipRuleIntro());
    const note = g.contract.mode === 'normal' ? 'Açarken sadece kural iner · fazlalıklar sonraki sırada' : '';
    const line = `${random ? 'Rastgele mod · ' : ''}Başlayan: ${s.players[s.starter].name}${note ? '\n' + note : ''}`;
    const tag = txt(this, GAME_W / 2, cy + h * S + 16, line, 22, UI.cream, 800, { align: 'center', lineSpacing: 4 })
      .setOrigin(0.5, 0)
      .setDepth(3500)
      .setStroke('#06191b', 5);
    this.introParts.push(scrim, hit, tag);
    const inMs = reduced ? 0 : 240;
    if (!reduced) {
      scrim.setAlpha(0);
      tag.setAlpha(0);
      card.setAlpha(0);
      this.tweens.add({ targets: [scrim, tag], alpha: 1, duration: 180 });
      this.tweens.add({ targets: card, alpha: 1, duration: 160 });
      this.tweens.add({
        targets: card,
        scale: { from: S * 0.9, to: S },
        x: { from: cx + w * S * 0.05, to: cx },
        y: { from: cy + h * S * 0.05, to: cy },
        duration: inMs,
        ease: 'Back.easeOut',
      });
    }
    if (random) {
      // çark kartın adında döner; kurala oturunca 1,2 sn durur (dokunulduysa hemen kayar)
      this.introPhase = 'spin';
      this.spinContract(this.ruleName, this.ruleDesc, tightName(g.contract), inMs, '#123c41', () => {
        if (this.introPhase !== 'spin') return;
        this.introPhase = 'center';
        if (this.introSkipAsked) this.slideRuleIntro();
        else this.introTimers.push(this.time.delayedCall(1200, () => this.slideRuleIntro()));
      });
    } else {
      this.introPhase = 'center';
      this.introTimers.push(this.time.delayedCall(inMs + (reduced ? 1200 : 1500), () => this.slideRuleIntro()));
    }
  }

  /** Ortadaki gösterime dokunuldu: beklemeyi kes (çark dönerken çark bitince hemen kayar). */
  private skipRuleIntro() {
    if (this.introPhase === 'spin') this.introSkipAsked = true;
    else if (this.introPhase === 'center') this.slideRuleIntro();
  }

  /** Kart sol üstteki yerine kayar (R2), parıltı (bildirim işareti), ≈4 sn sonra şeride kapanır (R3). */
  private slideRuleIntro() {
    if (this.introPhase !== 'center') return;
    this.introPhase = null;
    this.introSkipAsked = false;
    this.introTimers.forEach((t) => t.remove(false));
    this.introTimers = [];
    const parts = this.introParts;
    this.introParts = [];
    const reduced = motionReduced();
    const card = this.ruleCard;
    const { x, y, h } = RULE_CARD;
    const { w } = this.ruleInner;
    const rs = this.ruleScale;
    this.tweens.killTweensOf(card);
    const land = () => {
      card.setDepth(this.ruleDepth).setScale(rs).setPosition(x, y).setAlpha(1);
      // sürdürmede bekleyen taş isteme kartı şimdi açılır
      this.updateOverlays();
      if (this.ruleCloseBtn) {
        if (reduced) this.ruleCloseBtn.setAlpha(1);
        else this.tweens.add({ targets: this.ruleCloseBtn, alpha: 1, duration: 160 });
      }
      if (!reduced) {
        // "burada bir şey var": kartın çevresinde iki kez altın parıltı
        const glow = this.add.graphics().setDepth(this.ruleDepth - 1);
        glow.fillStyle(UI.gold, 1);
        glow.fillRoundedRect(x - 8, y - 8, w * rs + 16, h * rs + 16, 18 * rs + 6);
        glow.setAlpha(0);
        this.tweens.add({ targets: glow, alpha: 0.9, duration: 240, yoyo: true, hold: 80, repeat: 1, ease: 'Sine.easeInOut', onComplete: () => glow.destroy() });
      }
      if (this.mode.tutorial) return; // öğreticide kart açık kalır (§30 B6)
      this.introTimers.push(
        this.time.delayedCall(4000, () => {
          if (this.ruleCollapsed || this.ruleKeepOpen || !this.ruleCard.active) return;
          this.setRuleCollapsed(true, !reduced);
          this.introTimers.push(this.time.delayedCall(420, () => this.pulseRulePill()));
        }),
      );
    };
    // dokunma alanı hemen kalkar (kayarken masaya dokunuş oyuna gitsin)
    for (const o of parts) if (o instanceof Phaser.GameObjects.Zone) o.destroy();
    const rest = parts.filter((o) => o.active);
    if (reduced) {
      rest.forEach((o) => o.destroy());
      land();
      return;
    }
    this.tweens.add({ targets: rest, alpha: 0, duration: 260, onComplete: () => rest.forEach((o) => o.destroy()) });
    this.tweens.add({ targets: card, x, y, scale: rs, duration: 450, ease: 'Cubic.easeInOut', onComplete: land });
  }

  /** §30 B4: kart ilk kez kapatılınca şeridin altında bir kez küçük ipucu balonu (yerel kayıt). */
  private showRuleHint() {
    try {
      if (localStorage.getItem('kut-rule-hint') === '1') return;
      localStorage.setItem('kut-rule-hint', '1');
    } catch {
      return;
    }
    const t = txt(this, 14, 12, 'Kuralı görmek için dokun ya da aşağı çek', 19, '#fff8ea', 800);
    const bw = t.width + 28;
    const bh = t.height + 24;
    const g = this.add.graphics();
    g.fillStyle(0x06191b, 0.94);
    g.fillRoundedRect(0, 0, bw, bh, 12);
    g.lineStyle(2, UI.gold, 1);
    g.strokeRoundedRect(0, 0, bw, bh, 12);
    g.fillStyle(0x06191b, 0.94);
    g.fillTriangle(30, -9, 21, 1, 39, 1);
    const hint = this.add.container(RULE_CARD.x + 8, RULE_CARD.y + RULE_PILL.h + 16, [g, t]).setDepth(61).setAlpha(0);
    this.ruleHint = hint;
    this.tweens.add({ targets: hint, alpha: 1, duration: dur(180), delay: dur(260) });
    const close = () => {
      if (this.ruleHint !== hint) return;
      this.ruleHint = null;
      this.tweens.add({ targets: hint, alpha: 0, duration: dur(160), onComplete: () => hint.destroy() });
    };
    this.time.delayedCall(3000 + dur(260), close);
    // ilk dokunuşta kaybolur (kartı kapatan dokunuş sayılmasın diye bir kare sonra dinlenir)
    this.time.delayedCall(50, () => this.input.once('pointerdown', close));
  }

  /** §30 B5: kart kapalıyken yeni el başlarsa şerit bir kez altın nabız atar (azaltılmışta yalnız metin). */
  private pulseRulePill() {
    if (motionReduced()) return;
    this.tweens.killTweensOf(this.rulePulse);
    this.rulePulse.setAlpha(0);
    this.tweens.add({ targets: this.rulePulse, alpha: 0.85, duration: 260, yoyo: true, hold: 120, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.rulePill, scale: 1.05, duration: 260, yoyo: true, ease: 'Sine.easeInOut' });
  }

  /** Kural kartını yukarı çek (yer açılsın) ya da geri aç. */
  private setRuleCollapsed(on: boolean, animate = true) {
    if (this.mode.tutorial && on) return; // öğretici kural kartını gösterir
    if (this.ruleCollapsed === on) return;
    this.ruleCollapsed = on;
    if (!on) this.ruleKeepOpen = true; // §40 R6: elle açılan kart bu el kendiliğinden kapanmaz
    this.moveGifts();
    const { y } = RULE_CARD;
    const h = RULE_CARD.h * this.ruleScale;
    this.tweens.killTweensOf([this.ruleCard, this.rulePill]);
    if (on) {
      this.rulePill.setVisible(true).setAlpha(animate ? 0 : 1);
      if (animate) {
        this.tweens.add({ targets: this.ruleCard, y: -h - 12, duration: 220, ease: 'Cubic.easeIn', onComplete: () => this.ruleCard.setVisible(false) });
        this.tweens.add({ targets: this.rulePill, alpha: 1, duration: 180, delay: 160 });
        this.showRuleHint();
      } else this.ruleCard.setY(-h - 12).setVisible(false);
    } else {
      if (this.ruleHint) {
        this.ruleHint.destroy();
        this.ruleHint = null;
      }
      this.ruleCard.setVisible(true);
      this.tweens.add({ targets: this.ruleCard, y, duration: animate ? 240 : 0, ease: 'Back.easeOut' });
      this.tweens.add({ targets: this.rulePill, alpha: 0, duration: 120, onComplete: () => this.rulePill.setVisible(false) });
    }
    if (animate) sfx.select();
    // üstteki oyuncunun perleri kartın açılıp kapanmasına göre yeniden yerleşir
    if (this.s?.melds.some((m) => m.owner === 2)) this.time.delayedCall(0, () => this.sys.isActive() && this.sync());
  }

  /** Kural kartındaki durum rozeti: kural açık/kapalı (+ takım). */
  private updateRuleState() {
    const c = this.ctrl.game.contract;
    const me = this.me;
    // K8 N21 A: kısa rozet (Kapalı / Açık ✓) + takımlı oyunda A/B yuvarlağı; ad uzunsa önce ad küçülür, hiçbir şey binmez
    const lock = c.mode === 'normal' ? (me.opened ? 'Açık ✓' : 'Kapalı') : me.opened ? 'Açtın ✓' : c.mode === 'eldenBitme' ? 'Tek seferde bit' : `Tam ${CIFT_OPEN_PAIRS} çiftle aç`;
    const team = this.s.mode === 'team';
    this.ruleStateT.setText(lock);
    const L = this.ruleInner;
    const w = this.ruleStateT.width + 2 * L.lockPad;
    const tagW = team ? 4 + 26 : 0;
    this.ruleName.setFontSize(L.name);
    for (let fs: number = L.name; fs > L.nameMin && L.textX + this.ruleName.width + 8 + w + tagW > L.limit; fs--) this.ruleName.setFontSize(fs - 1);
    const px = Math.min(L.textX + this.ruleName.width + 8, L.limit - w - tagW);
    this.ruleStateT.setX(px + L.lockPad);
    this.ruleTeamTag?.destroy();
    this.ruleTeamTag = null;
    if (team) {
      this.ruleTeamTag = teamBadge(this, px + w + L.teamDx, L.lockY, 0, L.teamR).setVisible(!this.spinning);
      this.ruleCard.add(this.ruleTeamTag);
    }
    this.ruleStateBg.clear();
    this.ruleStateBg.fillStyle(me.opened ? 0x1e8a4c : 0x7a8c88, 1);
    this.ruleStateBg.fillRoundedRect(px, L.lockY - L.lockH / 2, w, L.lockH, L.lockH / 2);
    this.ruleStateT.setVisible(!this.spinning);
    this.ruleStateBg.setVisible(!this.spinning);
  }

  private buildDeck() {
    this.deckGlow = this.add.graphics().setDepth(9);
    this.pile = new DeckPile(this);
    // sayı altın halkanın altında (§71: halkaya değmez)
    this.deckCount = txt(this, DECK.x, DECK_COUNT_Y, '', 15, '#fff', 900).setOrigin(0.5, 0).setDepth(12);
    const zone = this.add.zone(DECK.x, DECK.y, 90, 110).setInteractive({ useHandCursor: true }).setDepth(13).setData('dealTap', true);
    // parmakla: basınca değil bırakınca (iki parmağın ilki desteye denk gelirse taş çekilmesin)
    const act = () => {
      if (this.myDraw) this.humanAct({ type: 'drawDeck' });
      // son taş: desteye dokunmak da ortaya vurmaktır
      else if (this.lastTileFinish()) this.tryDiscard(this.me.hand[0].id);
    };
    let held = false;
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => (this.yakin && p.wasTouch ? (held = true) : act()));
    zone.on('pointerup', () => {
      if (held && !this.pinching()) act();
      held = false;
    });
    zone.on('pointerover', () => this.myDraw && this.pile.setLift(true));
    zone.on('pointerout', () => {
      held = false;
      this.pile.setLift(false);
    });
    // Her atma yeri: dokununca o oyuncunun attığı taşlar (en az 2 taş varsa). Soldaki yığın sıran
    // sendeyken yan taşı alır; kendi yuvanda son taşın kaldıysa ortaya vurur.
    DISCARD_POS.forEach((p, seat) => {
      const z = this.add.zone(p.x, p.y, 70, 86).setInteractive({ useHandCursor: true }).setDepth(400).setData('dealTap', true);
      this.discardHits[seat] = z;
      if (seat === 3) {
        this.sideHit = z;
        this.applyRailLift();
      }
      pressable(z, () => {
        if (this.pinching()) return;
        if (seat === 3 && this.myDraw && this.s.pendingDiscard) return void this.humanAct({ type: 'takeDiscard' });
        if (seat === 0 && this.lastTileFinish()) return this.tryDiscard(this.me.hand[0].id);
        if (this.s.players[seat].discards.length > 1) this.showDiscardPile(seat);
      });
    });
  }

  /** Bir oyuncunun attığı taşlar (sırayla; en son atılan sağda ve vurgulu). */
  private showDiscardPile(seat: number) {
    if (this.overlayKind !== 'none') return;
    const pile = this.s.players[seat].discards;
    const cx = GAME_W / 2;
    const perRow = 12;
    const rows = Math.ceil(pile.length / perRow);
    const W = 860;
    const H = 150 + rows * 76;
    const top = GAME_H / 2 - H / 2 - 20;
    const c = this.openOverlay('confirm', W, H, true, top + H / 2);
    this.closeOnOutside(c, W, H, top + H / 2);
    const name = seat === 0 ? 'Senin' : possessive(this.s.players[seat].name);
    c.add(header(this, cx, top, `${name.toLocaleUpperCase('tr')} ATTIKLARI`));
    c.add(txt(this, cx, top + 40, `${pile.length} taş · en son atılan en sağda`, 15, UI.muted, 800).setOrigin(0.5, 0));
    pile.forEach((t, i) => {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const inRow = Math.min(perRow, pile.length - row * perRow);
      const x = cx + (col - (inRow - 1) / 2) * 62;
      const y = top + 112 + row * 76;
      const img = this.add.image(x, y, tileKey(t)).setScale(0.5);
      if (i === pile.length - 1) {
        const g = this.add.graphics();
        g.lineStyle(3, UI.gold, 1);
        g.strokeRoundedRect(x - 30, y - 38, 60, 76, 10);
        c.add(g);
      }
      c.add(img);
    });
    c.add(new Button(this, cx, top + H - 49, 180, 50, 'Kapat', () => this.closeOverlay(), UI.slate, 18)); // N41: alt kenara 24 px
  }

  private buildStatus() {
    this.statusBg = this.add.graphics();
    // §38 U7: uyarı kartıyla aynı okunaklılık (25; telefonda ≈13 px)
    this.statusT = new TasliYazi(this, 0, 0, '', { size: 25, color: '#fff', weight: 900, kat: 1.25, maxW: 0 }).setOrigin(0.5);
    this.statusBox = this.add.container(STATUS.x, STATUS.y, [this.statusBg, this.statusT]).setDepth(175);
    this.statusNet = null;
    if (this.ctrl.online) this.statusBox.add((this.statusNet = wifiYok(this, 0, -1, 0.8).setVisible(false)));
    // §66: masa uyarıları yönlendirme şeridinin yerinde ince şerit olarak çıkar; görünürken yazı gizlenir
    this.noticeOn = false;
    setNoticeHost(this, {
      spot: (measure) => this.noticeSpot(measure),
      shown: (on) => {
        this.noticeOn = on;
        if (on) this.statusBox.setVisible(false);
        else this.updateStatus();
      },
    });
  }

  private buildButtons() {
    const [c0, c1] = BTN.cols;
    const [r0, r1, r2] = BTN.rows;
    const { w, h } = BTN;
    this.buttons = {
      group: new Button(this, c0, r0, w, h, 'Per Ekle', () => this.stageSelected(), UI.blue),
      lay: new Button(this, c1, r0, w, h, 'Kuralı Aç', () => (this.ctrl.game.contract.mode === 'eldenBitme' ? this.eldenFinish() : this.layStaged()), UI.green),
      cancel: new Button(this, c0, r1, w, h, 'Geri Al', () => this.unstageAll(), UI.slate),
      discard: new Button(this, c1, r1, w, h, 'Taş At', () => this.discardSelected(), UI.red),
      hint: new Button(this, c0, r2, w, h, 'Öner', () => this.suggest(), UI.amber),
      sort: new Button(this, c1, r2, w, h, 'Istaka', () => this.toggleIstakaMenu(), UI.amber),
      // puan tablosu butonu kendi puanını da gösterir (ıstakanın üstündeki çip kaldırıldı)
      scores: new Button(this, 1128, 40, 116, 54, '0', () => this.showScores(), UI.slate, 20).setIcon(icon('list'), 26),
      menu: new Button(this, 1220, 40, 54, 54, '', () => this.showGameMenu(), UI.slate).setIcon(icon('menu'), 28),
    };
    Object.values(this.buttons).forEach((b) => b.setDepth(80));
    for (const k of ['group', 'cancel', 'lay', 'discard'] as const) this.buttons[k].setSonukBasis(() => this.sonukSoyle(k));
    // kendi oyuncu kartım: ☰'nin hemen altında küçük simge (vitrin ve önizlemede yok). Dokunma alanı 86 birim
    // (telefonda ≥44 px): üst kenarı ☰'nin altında başlar, alt kenarı sağdaki oyuncunun kartına değmez
    if (!this.mode.preview && !this.mode.vitrin) {
      this.myCardBtn = new Button(this, 1220, 104, 46, 46, '', () => this.showPlayerCard(0), UI.slate).setIcon(icon('user'), 24).setHitSize(86, 86, 7).setDepth(80);
    }
    // arkadaştan gelen okunmamış mesaj: ☰'nin sağ üstünde yalnız sayı (öğretici, vitrin ve önizlemede yok)
    if (!this.mode.tutorial && !this.mode.vitrin && !this.mode.preview) masaMesajSayisi(this, 1245, 16, 81);
    // §54 K9: hazır ifade düğmesi puan düğmesinin solunda (öğretici ve önizlemede yok; "İfadeler" kapalıyken gizli)
    if (!this.mode.tutorial && !this.mode.preview) {
      this.emoteBtn = new Button(this, 1022, 40, 54, 54, '', () => this.toggleEmoteTray(), UI.slate).setHitSize(86, 86).setDepth(80).setVisible(emotesOn());
      this.emoteBtn.add(makeEmote(this, EMOTE_ART.gul, 0, -2, 0.4, { t: 0.3, word: false })); // K13: klavye emojisi değil, oyunun taşçığı
      this.time.addEvent({ delay: 500, loop: true, callback: () => this.emoteBtn?.setAlpha(this.emoteLimit.waitMs(0, Date.now()) > 0 ? 0.55 : 1) });
      if (!this.ctrl.online) this.time.delayedCall(2400, () => this.botGreeting());
    }
  }

  /** Durmadan süren hareketler: hazırlık etiketleri yanıp söner, sıra ışığı hafifçe söner. "Animasyon: az"da ikisi de sabit. */
  private surekliHareket() {
    this.tweens.killTweensOf([this.stagedTags, this.turnGlow]);
    this.stagedTags.setAlpha(1);
    this.turnGlow.setAlpha(1);
    if (!decorative()) return;
    this.tweens.add({ targets: this.stagedTags, alpha: { from: 1, to: 0.45 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.turnGlow, alpha: { from: 1, to: 0.6 }, duration: 2600, yoyo: true, repeat: -1, ease: EASE.inOut });
  }

  /** Menüde bir ayar çevrildi: ifade düğmesi, sunucudaki hediye tercihi ve süren hareketler bu masada hemen uyar. */
  private ayarDegisti() {
    this.emoteBtn?.setVisible(emotesOn());
    if (this.ctrl.online && this.gifts) sendGiftPref();
    this.surekliHareket();
    this.sync(); // koltuk halkaları ve düğme ışığı
  }

  // ================================================================ hazır ifadeler (§54 K9)

  private emoteBtn: Button | null = null;
  private emoteTray: Phaser.GameObjects.Container | null = null;
  /** İstemcide de aynı sınır (10 sn'de 3): düğme soluk görünür, fazlası gönderilmez. */
  private emoteLimit = new EmoteLimiter();
  /** "İfadelerini sustur": yalnız bu oyun, yalnız bu ekranda. */
  private mutedSeats = new Set<number>();
  private susturulanMasa = '';
  /** Bot masası: botların bu oyundaki ifade sayısı (online odadaki botlarla aynı seyrek kural). */
  private botEmotes = new Map<number, number>();

  private toggleEmoteTray() {
    if (this.emoteTray?.active && !this.emoteTray.getData('closing')) return this.closeEmoteTray();
    // geniş tepsi açık kural kartının altını örter: kart toplanır (hapı görünür kalır, dokununca geri açılır)
    this.setRuleCollapsed(true, false);
    this.emoteTray = openEmoteTray(this, (id) => this.sendEmote(id), () => this.emoteLimit.waitMs(0, Date.now()));
  }

  private closeEmoteTray() {
    (this.emoteTray?.getData('close') as (() => void) | undefined)?.();
    this.emoteTray = null;
  }

  private sendEmote(id: string) {
    if (!this.emoteLimit.allow(0, Date.now())) return;
    if (this.ctrl.online) connection.send({ t: 'emote', id });
    else this.showEmote(0, id);
  }

  /**
   * Gelen ifade. K22: çizimli olanlar (Selam, Gülme, Sinir…) taşçık olarak koltuğun yanındaki boş çuhada
   * oynar (emoteSpot); Pass kış tepkileri aynı yerde hareketsiz (K13); öteki sözler gönderenin koltuk balonunda (krem), oyun balonuyla
   * aynı sıra kuralı, üst üste binmez. Hazır sözler emojisiz (K22).
   */
  private showEmote(seat: number, id: string) {
    if (!emotesOn() || this.mutedSeats.has(seat)) return;
    const art = emoteArt(id);
    if (art) return this.showArtEmote(seat, art);
    if (isWinter(id)) return this.showWinterEmote(seat, id);
    const text = emoteText(id);
    // tek emoji büyük (28 px) okunur; hazır söz oyun balonlarıyla aynı boyda
    if (text && this.seatBubbles[seat]) this.bubble(seat, text, EMOTE_BUBBLE, true, EMOTES.some((e) => e.id === id && e.kind === 'emoji') ? 28 : 17);
  }

  /** K22: masadaki çizimli emote'lar (koltuk başına tek; yenisi eskisini söndürür). */
  private artEmotes: (Phaser.GameObjects.Container | null)[] = [null, null, null, null];

  /** K13 kış tepkisi: taşçıklarla aynı yer, boy, geliş ve sönüş; hareketsiz ve sessiz (öncesinde de sesi yoktu). */
  private showWinterEmote(seat: number, id: string) {
    const p = this.emoteSpot(seat);
    const pic = winterImage(this, id, 0, 0, 118 * EMOTE_SCALE)!;
    const c = this.add.container(p.x, p.y - 8 * EMOTE_SCALE, [pic]).setScale(0.6);
    this.playEmote(seat, c, 1, WINTER_MS);
  }

  /** Çizimli emote: kısa büyüyerek gelir, iki döngü oynar, 200 ms'de söner; kendi kısa sesi çalar. */
  private showArtEmote(seat: number, art: EmoteArt) {
    const p = this.emoteSpot(seat);
    this.playEmote(seat, makeEmote(this, art, p.x, p.y, EMOTE_SCALE * 0.6), EMOTE_SCALE, 2 * art.ms);
    sfx.emote(art.key);
  }

  /** Hediyeler: sunucu biliyor mu · bu masada alınan hediye sayısı (koltuk başına) · yanıt bekleyen gönderim. */
  private gifts = false;
  private giftCount = [0, 0, 0, 0];
  /** Şikâyet: açık mı, kartta neden kutusu açık mı, bu maçta edilenler, bu maçta oyuncu görülen koltuklar. */
  private sikayet = false;
  private sikayetKutusu = false;
  private sikayetEdilen = new Set<number>();
  private oyuncuydu = new Set<number>();
  /** Koltukların yanında duran (ya da uçmakta olan) hediye; koltuk başına en çok bir tane. */
  private giftTags: (GiftTag | null)[] = [null, null, null, null];
  /** Yanıtı gelmeyen hediyeden sonra yeni gönderim bu ana kadar kapalı (sahne saati, ms). */
  private giftLock = 0;
  private giftPicker: Phaser.GameObjects.Container | null = null;
  private giftWait: { bekle: (v: boolean) => void; timer: Phaser.Time.TimerEvent; c: Phaser.GameObjects.Container } | null = null;

  /** Oyuncu penceresindeki "Hediye": seçim penceresi. */
  private openGiftPicker(seat: number) {
    const { w, h } = HEDIYE_PENCERE;
    const cy = GAME_H / 2;
    const c = this.openOverlay('player', w, h, true, cy);
    this.closeOnOutside(c, w, h, cy);
    this.giftPicker = c;
    const pen = hediyeSecimi(this, c, cy, this.s.players[seat].name, {
      onBack: () => {
        this.closeOverlay();
        this.showPlayerCard(seat);
      },
      onSend: (g) => {
        if (this.giftWait) return;
        if (this.time.now < this.giftLock) return this.giftNotice('yanit');
        pen.bekle(true);
        this.giftWait = { bekle: pen.bekle, c, timer: this.time.delayedCall(8000, () => this.giftReply('yanit')) };
        void sendGift(seat, g.id);
      },
    });
  }

  /** Gönderimin yanıtı: ödendiyse pencere kapanır (uçuş görünsün); redde neden yazılır, KP değişmez. */
  private giftReply(no: Exclude<GiftResult, 'ok'> | 'yanit' | null, to = 0) {
    const w = this.giftWait;
    this.giftWait = null;
    w?.timer.remove(false);
    this.giftLock = 0;
    if (no === null) {
      if (w && this.overlay === w.c) this.closeOverlay();
      return;
    }
    w?.bekle(false);
    if (no === 'yanit') {
      // hediye gitmiş olabilir: sonuç belli olana ya da süre dolana kadar yeniden gönderilmez (çift ödeme olmasın)
      const until = (this.giftLock = this.time.now + GIFT_LOCK_MS);
      void settleGift().then((paid) => {
        if (!paid || !this.sys.isActive() || this.giftLock !== until) return;
        this.giftLock = 0;
        if (w && this.overlay === w.c) this.closeOverlay();
        showNotice(this, 'info', 'Hediye gönderildi.', { place: 'table' });
      });
    }
    this.giftNotice(no, to);
  }

  /** Gönderilemeyen (ya da sonucu bilinmeyen) hediyenin nedeni. */
  private giftNotice(no: Exclude<GiftResult, 'ok'> | 'yanit', to = 0) {
    const text = {
      kapali: `${this.s.players[to]?.name ?? 'Oyuncu'} hediye kabul etmiyor.`,
      kp: 'Yeterli KP yok.',
      hesap: 'Hesabına ulaşılamadı, hediye gönderilemedi.',
      bekle: 'Biraz bekle.',
      hata: 'Hediye gönderilemedi, yeniden dene.',
      yanit: 'Gönderilmiş olabilir, bakiyeni kontrol et.',
    }[no];
    sfx.error();
    // seçim penceresi açıkken onun üst kenarının üstünde: fiyatları örtmez
    showNotice(this, 'warn', text, this.giftPicker?.active && this.overlay === this.giftPicker ? { y: 48 } : { place: 'table' });
  }

  /**
   * Alıcının yanındaki hediye etiketinin yeri: hep masanın dışında (taş, per, atma yeri, deste ve durum yazısı örtülmez).
   * Ben: profil düğmemin altı; yan oyuncular: panonun altı (orada durum yazısı varsa panoda adın altındaki sıra, küçük);
   * üstteki: panonun solu. Kural kartı açıkken orası kartın
   * altında kalır: etiket küçük hâliyle bekleyen yığınlarla ifade düğmesinin arasına geçer.
   */
  private giftSpot(seat: number): HediyeYeri {
    if (seat === 0) return { x: 1206, y: 158, maxW: 140, sana: true };
    const r = this.seats[seat].root;
    if (seat === 2 && !this.ruleCollapsed && !this.mode.tutorial) return { x: 952, y: 34, maxW: 34, dar: true };
    if (seat === 2) return { x: r.x - 153, y: SEAT_ANCHOR[2].y, maxW: 144, sag: true };
    return this.seats[seat].noted ? { x: r.x + YAN.sira.hediyeX, y: r.y + YAN.sira.hediyeY, maxW: 34, dar: true, kartta: true } : { x: r.x, y: r.y + 97, maxW: 140 };
  }

  /**
   * Hediye herkese görünür ama oyunu yavaşlatmaz: tek kısa uçuş (masanın kenarından), sonra koltuğun dışında küçük
   * etiket. Etiket ya da uçuş sürerken gelenler yeni uçuş başlatmaz, ×N olarak birikir.
   */
  private showGift(from: number, to: number, id: string) {
    const a = this.s.players[from];
    if (!a || !this.s.players[to]) return;
    this.giftCount[to]++;
    const cur = this.giftTags[to];
    if (cur) {
      cur.n++;
      cur.id = id;
      cur.from = from;
      if (cur.c) this.paintGift(to);
      return;
    }
    const tag: GiftTag = { id, from, n: 1, c: null, dar: false, timer: null };
    this.giftTags[to] = tag;
    hediyeUcur(this, id, this.giftSpot(from), this.giftSpot(to), () => {
      if (!this.sys.isActive() || this.giftTags[to] !== tag) return;
      this.paintGift(to);
      sfx.select();
    });
  }

  /** Etiketi son hâliyle yeniden çizer ve süresini baştan başlatır (`keep`: süre aynı kalır). */
  private paintGift(seat: number, keep = false) {
    const tag = this.giftTags[seat];
    if (!tag) return;
    const yer = this.giftSpot(seat);
    const ad = this.s.players[tag.from]?.name ?? '';
    tag.c?.destroy();
    tag.dar = !!yer.dar;
    if (seat % 2) this.seats[seat]?.hediyeVar(tag.dar);
    tag.c = hediyeEtiketi(this, tag.id, ad, tag.n, yer).setDepth(55);
    if (keep) return;
    tag.timer?.remove(false);
    tag.timer = this.time.delayedCall(2600, () => {
      this.giftTags[seat] = null;
      this.seats[seat]?.hediyeVar(false);
      const c = tag.c;
      if (c?.active) this.tweens.add({ targets: c, alpha: 0, duration: dur(160), onComplete: () => c.destroy() });
    });
  }

  /** Panonun altına yazı gelince ya da kalkınca, kural kartı açılıp kapanınca etiket yer değiştirir. */
  private moveGifts() {
    this.giftTags.forEach((t, i) => {
      if (t?.c && !!this.giftSpot(i).dar !== t.dar) this.paintGift(i, true);
    });
  }

  /** Emote'u koltuğun öncekinin yerine koyar: büyüyerek gelir, `hold` ms durur, söner. */
  private playEmote(seat: number, c: Phaser.GameObjects.Container, scale: number, hold: number) {
    const prev = this.artEmotes[seat];
    if (prev?.active) {
      this.tweens.killTweensOf(prev);
      this.tweens.add({ targets: prev, alpha: 0, duration: dur(120), onComplete: () => prev.destroy() });
    }
    c.setDepth(3000).setAlpha(0);
    this.artEmotes[seat] = c;
    this.tweens.add({ targets: c, alpha: 1, scale, duration: dur(180), ease: 'Back.easeOut' });
    this.time.delayedCall(hold, () => {
      if (!c.active) return;
      this.tweens.add({
        targets: c,
        alpha: 0,
        duration: dur(200),
        onComplete: () => {
          if (this.artEmotes[seat] === c) this.artEmotes[seat] = null;
          c.destroy();
        },
      });
    });
  }

  /**
   * K22 tur 3 konum kuralı (balon kuralının emote kutusuyla aynısı): perler, dört atılan taş yuvası,
   * deste + gösterge + kalan sayısı, durum yazısı, açık oyun balonları ve öteki emote'lar engel (6 px pay); masa keçesinin
   * içinde. Adaylar sırayla denenir: üst rakip kartının altındaki satır ortadan dışa; yan rakipler kartının
   * masa tarafında kart hizası, sonra 60/120 px yukarı-aşağı, sonra kendi yanındaki keçe köşeleri;
   * ben ıstakamın üstünde, durum yazısının hemen üstündeki satır ortadan dışa. Hiçbiri boş değilse konuşanın kendi kartının üstü.
   */
  private emoteSpot(seat: number): { x: number; y: number } {
    const s = EMOTE_SCALE;
    const block: Rect[] = this.meldHits.map((m) => m.rect);
    for (const p of [0, 1, 2, 3].map((i) => this.slotAnchor(i))) block.push(new Phaser.Geom.Rectangle(p.x - 29, p.y - 38, 58, 72));
    block.push(new Phaser.Geom.Rectangle(DECK.x - 60, DECK.y - 60, 120, 120));
    block.push(new Phaser.Geom.Rectangle(DECK.x - 32, DECK_COUNT_Y - 14, 64, 28)); // destede kalan sayısı
    const status = this.statusBox?.visible ? this.statusBox.getBounds() : null;
    if (status) block.push(status);
    this.seatBubbles.forEach((b) => {
      if (b.c?.active && b.c.alpha > 0.05) block.push(b.c.getBounds());
    });
    this.artEmotes.forEach((e, i) => {
      if (i !== seat && e?.active) block.push(emoteBox(e.x, e.y, s));
    });
    const pad = 6;
    const ok = (x: number, y: number) => {
      const r = emoteBox(x, y, s);
      if (r.x < TABLE.x || r.right > TABLE.x + TABLE.w || r.y < TABLE.y - 30 || r.bottom > TABLE.y + TABLE.h + 40) return false;
      const rr = new Phaser.Geom.Rectangle(r.x - pad, r.y - pad, r.width + pad * 2, r.height + pad * 2);
      return !block.some((b) => Phaser.Geom.Intersects.RectangleToRectangle(rr, b));
    };
    const top = TABLE.y + 80 * s + 10;
    const bottom = TABLE.y + TABLE.h - 52 * s - 12;
    const right = TABLE.x + TABLE.w - 50 * s - 14;
    const left = TABLE.x + 50 * s + 14;
    const A = SEAT_ANCHOR[seat];
    const cands =
      seat === 0
        ? [640, 760, 520, 880, 990, 400, 290].map((x) => ({ x, y: Math.min(420, Math.floor((status?.top ?? 1e4) - pad - 52 * s - 1)) }))
        : seat === 2
          ? [640, 520, 760, 400, 880, 300, 980].map((x) => ({ x, y: top }))
          : seat === 1
            ? [0, -60, 60, -120, 120].map((d) => ({ x: right, y: A.y + d })).concat([{ x: right - 100, y: top }, { x: right - 100, y: bottom }, { x: 990, y: 250 }, { x: 990, y: 330 }])
            : [0, -60, 60, -120, 120].map((d) => ({ x: left, y: A.y + d })).concat([{ x: left + 100, y: bottom }, { x: left + 100, y: top }, { x: 290, y: 250 }, { x: 290, y: 330 }]);
    return cands.find((p) => ok(p.x, p.y)) ?? { x: A.x, y: A.y };
  }

  /** Bot masası: oyunun başında botlardan biri selam verir (yeni oyunda). */
  private botGreeting() {
    if (this.ctrl.online || this.s.history.length > 0 || this.ctrl.game.roundNumber > 1) return;
    const bots = [1, 2, 3].filter((i) => this.s.players[i]?.isBot);
    if (bots.length) this.botEmote(bots[Math.floor(Math.random() * bots.length)], 'hi');
  }

  /** Bot masası: biri eli bitirince bitirmeyen botlardan biri ara sıra tebrik eder. */
  private botCongrats(winner: number) {
    if (this.ctrl.online || this.mode.tutorial || this.mode.preview || Math.random() >= 0.5) return;
    const pick = () => [1, 2, 3].filter((i) => i !== winner && this.s.players[i]?.isBot && (this.botEmotes.get(i) ?? 0) < 2 && !this.heldSeats.has(i));
    if (!pick().length) return;
    // n42-balon: elinde okey kalan tebrik etmez (seçim zamanında: ceza olayları el sonu olayından sonra gelir)
    this.time.delayedCall(1200 + Math.random() * 800, () => {
      const bots = pick();
      if (bots.length) this.botEmote(bots[Math.floor(Math.random() * bots.length)], 'congrats');
    });
  }

  private botEmote(seat: number, id: string) {
    const n = this.botEmotes.get(seat) ?? 0;
    if (n >= 2) return;
    this.botEmotes.set(seat, n + 1);
    this.showEmote(seat, id);
  }

  // ================================================================ olaylar

  private lastLandSfx = -1000;

  /** Taş yerine oturdu (§26 G3): atılan taş tok, per taşları sırayla tık; aynı anda yığılan sesler seyreltilir. */
  private onTileLand(kind: TileKind, i: number) {
    if (this.dealing) return;
    const now = this.time.now;
    if (now - this.lastLandSfx < 28) return;
    this.lastLandSfx = now;
    if (kind === 'discard') sfx.tok();
    else if (kind === 'meld') sfx.place(i);
  }

  /**
   * §49: sürüklenen taşlardan biri artık elde değilse (çevrimiçide önceki atışın sunucu onayı sürükleme
   * sırasında geldi, süre dolup otomatik atıldı ya da yeni el başladı) sürükleme iptal edilir: parmakta
   * kalan bayraklar temizlenir, elde kalan grup taşlarının Phaser sürüklemesi bitirilir; sonraki sync
   * taşları yerlerine götürür. Böylece hiçbir taş sürükleme boyunda havada kalmaz.
   */
  private abortStaleDrag() {
    if (!this.dragging || !this.dragIds) return;
    const hand = new Set(this.me.hand.map((t) => t.id));
    if (this.dragIds.every((id) => hand.has(id))) return;
    for (const id of this.dragIds) {
      const img = this.tiles.get(id);
      if (!img) continue;
      img.setData('dragging', false).setData('dragged', false);
      // elde kalan taşın sürüklemesini bitir (yeniden açınca sürüklenebilir kalır)
      if (img.input?.enabled) {
        this.input.disable(img);
        this.input.enable(img);
      }
    }
    this.dragging = false;
    this.dragIds = null;
    this.groupDrag = null;
    this.pressDrag = false;
    this.clearPressFocus();
    if (this.railDrag) {
      this.railDrag = false;
      this.updateStep();
    }
  }

  /** Masanın kurduğu el (roundStart işlendiğinde güncellenir); N38 uzlaştırması için. */
  private viewRound = -1;
  /** Masada sonu gösterilen el (roundEnd işlendi ya da uzlaştırıldı). */
  private viewEnded = -1;

  private onEvents(events: GameEvent[]) {
    this.abortStaleDrag();
    // N38: arka plandan dönünce bağlantı yeniden kurulur ve sunucu yalnız güncel durumu gönderir (olay yok).
    // Bu sırada yeni el kendiliğinden başlamışsa roundStart hiç gelmez: el sonu penceresi açık kalır,
    // "Sonraki El" reddedilir, önceki elin taşları masada kalır. El değiştiyse yeni el olayı burada üretilir.
    // Aynı sınıf (K29 devamı): yokken el bittiyse roundEnd de gelmez → ıstakalar sessizce dökülür (kutlama/ses yok).
    this.pauseChanged();
    const missed = missedEvents(this.s, { round: this.viewRound, ended: this.viewEnded }, events);
    if (missed.start) events = [missed.start, ...events];
    let afterClaim = false;
    for (const e of events) {
      if (!this.tutorial && !this.mode.preview) this.track(e);
      this.actor = e.seat;
      if (e.seat >= 0 && e.seat < 4) this.actStamp[e.seat]++;
      switch (e.type) {
        case 'roundStart':
          this.viewRound = this.s.roundIndex;
          this.sonTaslar.clear();
          this.sonTasIsleri = [];
          this.roundHoldUntil = Date.now() + ROUND_HOLD_MS;
          this.closeOverlay();
          this.tiles.clearAll(DECK);
          this.selected.clear();
          this.staged = [];
          this.slots = new Array(RACK_SLOTS).fill(null);
          this.railZone = false;
          this.railHand = false;
          this.railMine = new Set();
          this.manualSlots = null;
          this.rotated.clear();
          this.closeIstakaMenu();
          this.dealing = true;
          this.spilled = false;
          // Çift diz yalnız Çift Eli'nde: başka ele geçince Seri diz sayılır
          if (this.sortBy === 'cift' && this.ctrl.game.contract.mode !== 'ciftEli') this.sortBy = 'seri';
          this.arrange(this.sortBy);
          if (!this.beginDeal(false)) {
            this.spill?.destroy();
            this.spill = null;
            this.ruleIntro();
            this.dealBacks();
            sfx.shuffle();
            this.resetWaiting();
            this.ctrl.hold(this.bannerMs + 100);
          }
          break;
        case 'drawDeck':
          // istekten sonra: önce isteyen yan taşı ve ceza taşını alır, sıradakinin çekişi sonra görünür (N17)
          if (e.seat !== 0) this.tiles.flyBack(this.deckFrom(), this.anchor(e.seat), afterClaim ? DRAW_AFTER_CLAIM_MS : 0);
          if (afterClaim) {
            this.drawAfterClaimUntil = Date.now() + DRAW_AFTER_CLAIM_MS;
            this.ctrl.hold(DRAW_AFTER_CLAIM_MS + 250); // çevrimdışı bot, çekiş görünmeden taş atmasın
            this.time.delayedCall(DRAW_AFTER_CLAIM_MS, () => sfx.draw());
          } else sfx.draw();
          break;
        case 'takeDiscard':
          if (e.tile) this.sideTo = { id: e.tile.id, seat: e.seat };
          sfx.draw();
          if (e.seat !== 0) this.bubble(e.seat, 'Yan taşı aldı', UI.panelHi, false);
          break;
        case 'pass':
          if (e.seat !== 0) this.bubble(e.seat, 'Yan taşı almadı', UI.panelHi, false);
          break;
        case 'claim':
          if (e.tile) this.sideTo = { id: e.tile.id, seat: e.seat };
          if (e.tile) this.claimFast = { id: e.tile.id, mine: e.seat === 0, extra: new Set() };
          afterClaim = true;
          this.bubble(e.seat, e.pair ? 'ÇİFTİ BENDE! +1' : 'İSTEDİ! +1', UI.gold);
          if (e.seat !== 0) this.tiles.flyBack(this.deckFrom(), this.anchor(e.seat), CLAIM_EXTRA_DELAY, CLAIM_FLY_MS);
          sfx.pop();
          haptic(HAPTIC.medium);
          break;
        case 'open':
          this.bubble(e.seat, 'KURALI AÇTI!', UI.green, false);
          sfx.chime();
          break;
        case 'lay':
          this.bubble(e.seat, 'Per dizdi', UI.panelHi, false); // ses: taşlar yere oturunca (onTileLand)
          break;
        case 'addToMeld':
          this.bubble(e.seat, 'İşledi', UI.panelHi, false); // ses: taş yere oturunca
          break;
        case 'swapJoker':
          this.bubble(e.seat, 'OKEYİ ALDI!', UI.gold);
          this.seatFlash(e.seat, UI.gold);
          if (e.target !== undefined && this.ctrl.game.isOpponent(e.seat, e.target)) {
            // bana ceza: uyarı kartı (§38 U4); rakibe: koltuk balonu
            this.time.delayedCall(260, () =>
              e.target === 0
                ? showNotice(this, 'penalty', `${this.s.players[e.seat].name} perindeki okeyi aldı`, { place: 'table', amount: `+${OKEY_SWAP_PENALTY}` })
                : this.bubble(e.target!, `+${OKEY_SWAP_PENALTY} ceza`, UI.red, false),
            );
            this.time.delayedCall(260, () => this.penaltyFx(e.target!, OKEY_SWAP_PENALTY));
          }
          sfx.swap();
          haptic(HAPTIC.medium);
          break;
        case 'okeyHeld': {
          // N42: ceza okey başına (iki okey +100); tutar olaydan
          const held = okeyHeldPenalty(e.text, this.s.players[e.seat].hand.filter((t) => t.joker).length);
          // n42-balon: duyuru el sonu penceresinin (ve okey kutlamasının) altında kalmaz: kutlama varsa ondan
          // sonra çıkar, pencere de duyuru okunana dek bekler. Balon oyuncunun kartına (adına) binmez.
          const at = this.endByOkey ? Math.max(700, this.resultDelay - 250) : this.sonTaslar.size ? 300 : 700;
          this.resultDelay = Math.max(this.resultDelay, at + HELD_READ_MS);
          this.heldSeats.add(e.seat);
          this.sonTastanSonra(at, () =>
            e.seat === 0
              ? showNotice(this, 'penalty', held.label, { place: 'table', amount: `+${held.amount}` })
              : this.penaltyBubble(e.seat, `${held.label}! +${held.amount}`),
          );
          break;
        }
        case 'islek':
          if (e.seat === 0) showNotice(this, 'penalty', 'İşlek taş geri geldi · ortadan 1 taş daha aldın', { place: 'table', amount: `+${ISLEK_PENALTY}` });
          else this.bubble(e.seat, `İŞLEK! Geri aldı +1 · +${ISLEK_PENALTY}`, UI.red, false);
          this.penaltyFx(e.seat, ISLEK_PENALTY);
          if (e.seat !== 0) this.tiles.flyBack(this.deckFrom(), this.anchor(e.seat), 120);
          else {
            this.selected.clear();
            this.staged = [];
          }
          sfx.error();
          haptic(HAPTIC.strong);
          break;
        case 'discard':
          // ses: taş atılan yere değince (onTileLand)
          // tur bitti: şeritte bekleyen (yere inmemiş) taşlar ıstakaya döner
          if (e.seat === 0) this.staged = [];
          break;
        case 'roundEnd': {
          this.viewEnded = this.s.roundIndex;
          const winner = e.seat;
          if (winner >= 0) this.botCongrats(winner);
          const h = this.s.history[this.s.history.length - 1];
          const okey = winner >= 0 && !!h && (h.finishType === 'okey' || h.finishType === 'ciftOkey');
          this.endByOkey = okey;
          this.heldSeats.clear();
          // son taş önce ortaya uçar; ses, balon, kutlama, dökülme ve pencere o yerine varınca başlar
          this.sonTasiBekle();
          const ucar = this.sonTaslar.size > 0;
          if (okey) {
            const dbl = h!.finishType === 'ciftOkey';
            this.resultDelay = this.celebrationMs(dbl, !!h!.ciftEli) + (ucar ? -100 : 250);
            this.sonTastanSonra(ucar ? 100 : 450, () => this.okeyCelebration(winner, dbl, h!.multiplier, !!h!.ciftEli));
          } else {
            this.resultDelay = ucar ? 1000 : 1100;
            // normal bitiş: müzik değil, son taşın masaya vurulma sesi
            const mine = winner === 0 || (this.s.mode === 'team' && winner >= 0 && teamOf(winner) === 0);
            if (winner >= 0) this.sonTastanSonra(0, () => sfx.finish(mine));
            else sfx.lose();
          }
          // el bitti: balon kartın dışında (ceza balonuyla aynı kural), kazananın adı / puanı örtülmez
          if (winner >= 0) this.sonTastanSonra(0, () => this.bubble(winner, 'BİTTİ!', UI.gold, true, 17, true));
          // §34 A: ıstakalar devrilir, taşlar ortaya dökülür (okey kutlaması varsa ondan sonra)
          if (!this.tutorial && !this.mode.preview) this.sonTastanSonra(okey ? Math.max(0, this.resultDelay - 900) : ucar ? 130 : 250, () => this.spillHands());
          break;
        }
      }
    }
    if (missed.end && !this.tutorial && !this.mode.preview) {
      this.viewEnded = this.s.roundIndex;
      this.closeIstakaMenu();
      this.spillHands();
    }
    this.pollDeal();
    // el başı kural kartı açıkken oyun ilerlediyse (arka plandan dönüş) kart beklemeden şeride iner
    if (this.introParts.length && roundProgressed(this.s)) this.skipRuleIntro();
    this.syncClaimBar();
    this.syncSlots();
    this.sync();
    this.dealing = false;
  }

  /** El bitti: son taş(lar) ortaya uçacak (deste bittiyse taş yok, hiçbir şey beklemez). */
  private sonTasiBekle() {
    this.sonTasIsleri = [];
    this.sonTaslar = new Set((this.s.finishTiles ?? []).map((t) => t.id));
    // emniyet: taş bir nedenle varamazsa el sonu yine de açılır
    const bu = this.sonTaslar;
    if (bu.size) this.time.delayedCall(3000, () => this.sonTaslar === bu && [...bu].forEach((id) => this.sonTasVardi(id)));
  }

  private sonTasVardi(id: number) {
    if (!this.sonTaslar.delete(id) || this.sonTaslar.size) return;
    const isler = this.sonTasIsleri;
    this.sonTasIsleri = [];
    isler.forEach((f) => f());
  }

  /** `ms` sonra çalıştırır; son taş uçuyorsa süre onun varışından başlar. */
  private sonTastanSonra(ms: number, fn: () => void) {
    const kur = () => (ms ? void this.time.delayedCall(ms, fn) : fn());
    if (this.sonTaslar.size) this.sonTasIsleri.push(kur);
    else kur();
  }

  /** El sonu (§34 A1): dört ıstaka devrilir, eldeki taşlar ortaya dökülür; rakibin bilinmeyen taşı ters. */
  private spillHands() {
    const s = this.s;
    if (s.phase !== 'roundOver' && s.phase !== 'gameOver') return;
    this.spill?.destroy();
    const sources = s.players.map((p, seat) => ({
      from: seat === 0 ? { x: 474, y: 540 } : this.anchor(seat),
      tiles: seat === 0 ? p.hand.slice() : p.hand.map((t) => (t && t.id >= 0 ? t : null)),
    }));
    this.spill = new TableSpill(this, sources, motionReduced());
    this.spilled = true;
    if (!motionReduced()) sfx.shuffle();
    haptic(HAPTIC.light);
    this.sync();
  }

  /** Online oyun durdu: hamle yok, süreler donuk; yalnız ıstaka dizilir. */
  private get paused(): boolean {
    return this.ctrl instanceof OnlineController && !!this.ctrl.pause;
  }

  private pauseHost() {
    const oc = this.ctrl as OnlineController;
    const s = this.s;
    return {
      pause: oc.durdurmaDurumu(),
      vote: oc.vote,
      can: oc.pauseCan,
      names: s.players.map((p) => p.name),
      humans: this.humansOn(),
      look: (seat: number) => {
        const p = s.players[seat];
        return { color: p.color ?? [0x3b8fe6, 0xd9534f, 0x8e5bd6, 0xe0962a][seat % 4], avatar: p.avatar ?? p.name.slice(0, 1).toLocaleUpperCase('tr'), frame: this.frameOf(seat) };
      },
      rail: this.stepOpen,
      ruleOpen: !this.ruleCollapsed && !this.introPhase,
      overRound: this.overlayKind === 'round',
      send: (op: PauseOp) => oc.pauseOp(op),
      menu: () => this.showGameMenu(),
    };
  }

  /** Bağlı insanlar (görünüm sırasıyla). */
  private humansOn(): number[] {
    return [0, 1, 2, 3].filter((i) => !this.s.players[i].isBot && this.ctrl.presence[i] !== false);
  }

  /** Durum geldi: durma / sürme ve oylama sonucu önceki hâlle karşılaştırılır (sunucu ayrı "reddedildi" iletisi göndermez). */
  private pauseChanged() {
    if (!(this.ctrl instanceof OnlineController)) return;
    const { pause, vote } = this.ctrl;
    if (this.hadVote && !vote && !pause && this.s.phase !== 'gameOver') showNotice(this, 'warn', 'Oyun durmadı: yeterli onay çıkmadı', { place: 'table' });
    this.hadVote = !!vote;
    if (!!pause !== this.wasPaused) {
      this.wasPaused = !!pause;
      // taş isteme penceresi kapanır (süre çubuğu yerelde işler, dolunca PAS derdi); oyun sürünce kalan süreyle yeniden açılır
      if (pause && this.overlayKind === 'claim') this.closeOverlay();
      // süre halkaları sunucunun kalan süresiyle yeniden kurulur
      if (!pause) {
        this.wasMyTurn = false;
        this.ringKey = ['', '', '', ''];
      }
    }
    this.pauseTick();
  }

  private pauseTick() {
    // durmuş masada el başı kural gösterimi pencerenin altında kalırdı (yeniden bağlanma): kart şeride iner
    if (this.paused && this.introPhase) {
      this.clearRuleIntro();
      this.tweens.killTweensOf(this.ruleCard);
      this.ruleCard.setDepth(this.ruleDepth).setScale(this.ruleScale).setPosition(RULE_CARD.x, RULE_CARD.y).setAlpha(1);
      this.ruleCloseBtn?.setAlpha(1);
      this.setRuleCollapsed(true, false);
    }
    // ilk oyunların "dokun ya da aşağı çek" balonu oylama şeridiyle aynı yerde
    this.ruleHint?.setVisible(!(this.ctrl as OnlineController).vote);
    this.pauseView?.update();
  }

  private humanAct(action: Action, target?: ErrTarget): boolean {
    sfx.unlock();
    if (this.pinching()) return false; // iki parmak ekrandayken hiçbir hamle yapılmaz
    if (this.paused) {
      sfx.error();
      this.sync();
      return false;
    }
    // öğretici: senaryoyu kilitleyecek hamleyi açıklayarak engelle
    const blocked = this.tutorial?.guard(action);
    if (blocked) {
      this.showError(blocked);
      this.sync();
      return false;
    }
    const err = this.ctrl.act(action);
    if (err) this.showError(err, target);
    else {
      this.beklet(action);
      hideNotice(this); // başarılı hamle eski uyarıyı kaldırır
    }
    this.sync();
    return !err;
  }

  /** Sürüklenip bırakılan taşın hamlesi sunucuya yollandı: yanıt gelene dek taş bırakıldığı yerde bekler. */
  private beklet(action: Action) {
    if (!this.ctrl.online || !this.birakis || connection.status !== 'open') return;
    const ids = action.type === 'discard' || action.type === 'addToMeld' || action.type === 'swapJoker' ? [action.tileId] : action.type === 'finishDoubleOkey' ? [...this.birakis.keys()] : [];
    if (!ids.length) return;
    this.bekleyen.beklet(ids, this.birakis, Date.now());
    this.time.delayedCall(BEKLE_MS + 20, () => this.bekleyen.var() && this.sync());
  }

  /**
   * Yapılamayan hamle (§66): yönlendirme şeridinin yerinde ince uyarı şeridi (dokunuşu yutmaz, kendiliğinden
   * söner). Hamlenin hedefi varsa (taş, per, koltuk) hedef de yerinde kırmızı yanar.
   */
  private showError(msg: string, target?: ErrTarget) {
    this.uyariSayisi++;
    showNotice(this, 'warn', msg, { place: 'table' });
    sfx.error();
    haptic(HAPTIC.error);
    if (target) this.flashTarget(target);
  }

  /**
   * §66 yerinde uyarı: taşlar ve per kırmızı çerçeveyle ≈0,6 sn yanar (çerçeve taşı izler: ıstakaya dönen
   * taşla birlikte gider); koltuk hedefinde o oyuncunun koltuğu bir kez nabız atar.
   */
  /** Gösterilen uyarı sayısı: bir hazırlığın kendisi uyarı doğurdu mu diye bakılır (stageGroup). */
  private uyariSayisi = 0;

  private flashTarget(t: ErrTarget) {
    if (t.seat !== undefined && t.seat > 0) this.seats[t.seat]?.pulse();
    const rects: (() => Phaser.Geom.Rectangle | null)[] = [];
    for (const id of t.tiles ?? []) {
      rects.push(() => {
        const img = this.tiles.get(id);
        return img?.active && img.visible ? img.getBounds() : null;
      });
    }
    if (t.meld !== undefined) {
      const id = t.meld;
      rects.push(() => this.meldHits.find((h) => h.id === id)?.rect ?? null);
    }
    if (!rects.length) return;
    // öğreticinin karartmasının (1500) üstünde, kutusunun (3200) ve uyarı şeridinin altında
    const g = this.add.graphics().setDepth(3000);
    const draw = () => {
      if (!g.active) return;
      g.clear();
      g.lineStyle(HEDEF_CERCEVE.kalin, HEDEF_CERCEVE.renk, 1);
      for (const r of rects) {
        const b = r();
        if (b) g.strokeRoundedRect(b.x - 3, b.y - 3, b.width + 6, b.height + 6, 8);
      }
    };
    draw();
    this.events.on('update', draw);
    this.tweens.add({
      targets: g,
      alpha: { from: 1, to: 0 },
      delay: 380,
      duration: 240,
      onComplete: () => {
        this.events.off('update', draw);
        g.destroy();
      },
    });
  }

  /**
   * Koltuk balonu. Her koltuğun tek balon yeri var: yenisi gelince eskisi kısa sürede solup çekilir
   * (arka arkaya gelen "Yan taşı almadı" + "Per dizdi" üst üste binmesin). Eskisi BUBBLE_MIN_MS'den
   * kısa göründüyse yenisi o süre dolunca çıkar; hiçbir balon kaybolmaz.
   */
  /** outside: el bittiğinde (BİTTİ!) balon perlere bakmadan kartın dış tarafında çıkar (outsideSpot). */
  private bubble(seat: number, text: string, color: number, dark = true, size = 17, outside = false) {
    if (seat < 0) return;
    // "yan taşı aldı / almadı": balon değil, oyuncu kartının altında küçük yazı (yer değiştiren tek bildirim)
    const not = seat > 0 ? kartAltiYazi(text) : null;
    if (not) return this.kartAltiNot(seat, not);
    // "Per dizdi", "İşledi": küçük ve kısa süreli balon
    const rutin = rutinBalon(text);
    if (rutin) size = RUTIN_BALON.boy;
    const slot = this.seatBubbles[seat];
    const wait = slot.c?.active ? slot.shownAt + BUBBLE_MIN_MS - this.time.now : 0;
    const at = Math.max(wait, slot.nextAt - this.time.now, 0);
    slot.nextAt = this.time.now + at + BUBBLE_MIN_MS;
    const show = () => {
      const prev = slot.c;
      if (prev?.active) {
        this.tweens.killTweensOf(prev);
        this.tweens.add({ targets: prev, alpha: 0, scale: 0.85, duration: dur(120), onComplete: () => prev.destroy() });
      }
      slot.c =
        seat === 0
          ? showBubble(this, DECK.x, MY_BUBBLE_Y, text, color, dark, (w) => this.myBubbleSpot(w), size, rutin)
          : this.seats[seat].bubble(text, color, dark, size, (w, def) => (outside ? this.outsideSpot(w, def) : this.seatBubbleSpot(seat, w, size + 15, def)), rutin);
      slot.shownAt = this.time.now;
    };
    if (at > 0) this.time.delayedCall(at, show);
    else show();
  }

  /** Oyuncu kartının altındaki kısa not: koltuğun durum yazısının yerinde, KART_ALTI.kalMs kadar; yenisi eskisinin yerini alır. */
  private kartAltiNot(seat: number, text: string) {
    const sv = this.seats[seat];
    if (!sv) return;
    this.notTimers[seat]?.remove(false);
    sv.altNot(text);
    this.notTimers[seat] = this.time.delayedCall(KART_ALTI.kalMs, () => {
      this.notTimers[seat] = null;
      if (this.seats[seat] === sv && sv.root.active) sv.altNot(null);
    });
  }
  private notTimers: (Phaser.Time.TimerEvent | null)[] = [null, null, null, null];

  /**
   * n42-balon: ceza duyurusu balonu. El bitti; masadaki perler artık önemsiz, ama oyuncunun kartı (adı, puanı)
   * örtülmez: balon kartın dış tarafındaki olağan yerinde (yandakilerde kartın üstü, üsttekinde altı) çıkar ve
   * ekranın içinde kalacak kadar yana kayar (8 px pay).
   */
  private penaltyBubble(seat: number, text: string) {
    const slot = this.seatBubbles[seat];
    if (!slot) return;
    const prev = slot.c;
    if (prev?.active) {
      this.tweens.killTweensOf(prev);
      prev.destroy();
    }
    slot.c = this.seats[seat].bubble(text, UI.red, false, 17, (w, def) => this.outsideSpot(w, def));
    slot.shownAt = this.time.now;
    slot.nextAt = this.time.now + HELD_READ_MS;
  }

  /** El sonu balonları (BİTTİ!, ceza): kartın dış tarafındaki olağan yer, ekranın içinde kalacak kadar yana kayar (8 px pay). */
  private outsideSpot(w: number, def: { x: number; y: number }): { x: number; y: number } {
    return { x: Phaser.Math.Clamp(def.x, w / 2 + 8, GAME_W - w / 2 - 8), y: def.y };
  }

  /**
   * K9: rakip balonu bugünkü yerinde (kartın masa tarafı) bir per taşına ya da atılan taş yığınına binecekse,
   * üst rakipte aynı satırda sağa-sola, yandakilerde biraz yukarı kayar; hiçbir yer boş değilse konuşanın kendi kartının
   * üstünde çıkar (birkaç saniye adı/puanı örter, perlerin taşlarını örtmez).
   */
  private seatBubbleSpot(seat: number, w: number, h: number, def: { x: number; y: number }): { x: number; y: number } {
    // odakta kart kenarda: balon ortadaki boş çuhada, konuşanın perlerinin yanında
    if (this.odak) return { x: seat === 1 ? ODAK.bubble.x1 - w / 2 : seat === 3 ? ODAK.bubble.x0 + w / 2 : DECK.x, y: ODAK.bubble.y[seat] };
    const block: Rect[] = this.meldHits.map((m) => m.rect);
    for (const p of [0, 1, 2, 3].map((i) => this.slotAnchor(i))) block.push(new Phaser.Geom.Rectangle(p.x - 29, p.y - 38, 58, 72));
    // öğreticide Usta'nın altında kalmasın
    if (this.tutorial) block.push(new Phaser.Geom.Rectangle(TUT_USTA.x - TUT_USTA.boy / 2, TUT_USTA.y - TUT_USTA.boy / 2, TUT_USTA.boy, TUT_USTA.boy));
    // balon sönerken 14 px yükselir; gölge 3 px; 4 px boşluk → 8 px pay
    const free = (x: number, y: number) => {
      const r = new Phaser.Geom.Rectangle(x - w / 2 - 8, y - h / 2 - 14 - 8, w + 16, h + 14 + 16);
      return !block.some((b) => Phaser.Geom.Intersects.RectangleToRectangle(r, b));
    };
    if (free(def.x, def.y)) return def;
    const tries = seat === 2 ? [520, 760, 400, 880, 290, 990].map((x) => ({ x, y: def.y })) : [16, 32].map((d) => ({ x: def.x, y: def.y - d }));
    for (const p of tries) {
      if (seat === 2 && (p.x - w / 2 < 168 || p.x + w / 2 > GAME_W - 168)) continue;
      if (free(p.x, p.y)) return p;
    }
    return this.seats[seat]?.anchor ?? def;
  }

  /**
   * Kendi balonumun yeri (§52 üst üste binme): önce bugünkü yer (masa ortası, kendi per sıram).
   * Oradaki taşlara, "YERE İNMEDİ" gibi etiketlere, atma yuvalarına ya da durum yazısına binecekse
   * aynı satırda sağa-sola kayar; hiçbir yer boş değilse bugünkü yerde kalır.
   */
  private myBubbleSpot(w: number, stay?: number): { x: number; y: number } {
    if (this.odak) return { x: DECK.x, y: ODAK.bubble.y[0] };
    const block: Rect[] = [...this.statusAvoid, this.statusBox.getBounds()];
    for (const p of [0, 1, 2, 3].map((i) => this.slotAnchor(i))) block.push(new Phaser.Geom.Rectangle(p.x - 29, p.y - 38, 58, 72));
    // §71: "İSTEK YOK" destenin altında, balonun yüksekliğinde
    if (this.claimTag?.visible) block.push(this.claimTagRect());
    const y = MY_BUBBLE_Y;
    for (const x of [...(stay === undefined ? [] : [stay]), DECK.x, 520, 760, 400, 880, 290, 990]) {
      if (x - w / 2 < 168 || x + w / 2 > GAME_W - 168) continue; // masanın içinde kalsın
      // balon 32 yüksek; sönerken 14 px yükselir
      const r = new Phaser.Geom.Rectangle(x - w / 2 - 6, y - 16 - 14 - 4, w + 12, 32 + 14 + 8);
      if (!block.some((b) => Phaser.Geom.Intersects.RectangleToRectangle(r, b))) return { x, y };
    }
    return { x: DECK.x, y };
  }

  /** Balon açıkken altına per hazırlanır ya da etiket çıkarsa balon boş yere kayar (yüksekliği aynı). */
  private nudgeMyBubble() {
    const c = this.seatBubbles[0]?.c;
    if (!c?.active || c.alpha < 0.05) return;
    const t = c.list.find((o) => o instanceof Phaser.GameObjects.Text) as Phaser.GameObjects.Text | undefined;
    if (!t) return;
    const { x } = this.myBubbleSpot(t.width + 30, (c.getData('nudgeTo') as number | undefined) ?? c.x); // boşsa yerinde kalır
    if (Math.abs(x - c.x) < 1 || c.getData('nudgeTo') === x) return;
    c.setData('nudgeTo', x);
    this.tweens.add({ targets: c, x, duration: dur(160), ease: EASE.out });
  }
  private seatBubbles: { c: Phaser.GameObjects.Container | null; shownAt: number; nextAt: number }[] = [];

  /** Oyuncu kartında (ben: ıstakada) kısa vurgu çerçevesi (§26 G3). Animasyonlar azaltılmışsa yok. */
  private seatFlash(seat: number, color: number) {
    if (!decorative()) return;
    const b = seat === 0 ? RACK.board : null;
    const sv = this.seats[seat];
    const { x, y } = this.anchor(seat);
    const w = b ? b.w + 10 : (sv?.size.w ?? 140) + 12;
    const h = b ? b.h + 10 : (sv?.size.h ?? 146) + 12;
    const cx = b ? b.x + b.w / 2 : x;
    const cy = b ? b.y + b.h / 2 : y;
    const g = this.add.graphics().setDepth(2900).setPosition(cx, cy);
    g.lineStyle(KART_PARLAMA.kalin, color, KART_PARLAMA.cizgiAlfa);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 20);
    g.fillStyle(color, KART_PARLAMA.dolguAlfa);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 20);
    this.tweens.add({ targets: g, alpha: 0, scale: 1.06, duration: 520, ease: EASE.out, onComplete: () => g.destroy() });
  }

  /** Ceza: kart kırmızı yanar, "+50" kartın üstünden süzülüp kaybolur (§26 G3). */
  private penaltyFx(seat: number, amount: number) {
    this.seatFlash(seat, UI.red);
    // bana gelen cezada miktar uyarı kartında büyük yazılı (§38 U4): ıstaka kenarında ayrıca süzülmez
    if (!decorative() || seat === 0) return;
    const { x, y } = this.anchor(seat);
    const ty = seat === 0 ? RACK.board.y - 10 : y - 10;
    const t = txt(this, x, ty, `+${amount}`, 30, '#ff6a5c', 900).setOrigin(0.5).setStroke('#06191b', 6).setDepth(3100).setScale(0.5);
    this.tweens.add({ targets: t, scale: 1, duration: DUR.slow, ease: EASE.spring });
    this.tweens.add({ targets: t, y: ty - 46, alpha: 0, delay: 500, duration: 500, ease: EASE.out, onComplete: () => t.destroy() });
  }

  private ringKey: string[] = ['', '', '', ''];
  /**
   * Koltuk başına hamle sayacı: sunucu sırası gelen oyuncunun her hamlesinden sonra (çekme, açma,
   * işleme…) süreyi yeniden kurar; halka ve kendi süre rozetim bu sayaç değişince baştan başlar.
   */
  private actStamp = [0, 0, 0, 0];
  private myTurnStamp = -1;
  private turnLight: Phaser.GameObjects.Image | null = null;
  private lastTurnSeat = -1;

  /** Sıra geçince altın ışık önceki oyuncudan sıradakine kayar (250 ms; §26 G3). */
  private slideTurnLight(from: number, to: number) {
    if (!decorative() || from < 0 || from === to) return;
    const key = 'turn-light';
    if (!this.textures.exists(key)) {
      const S = RENDER_SCALE;
      const r = 90;
      const tex = this.textures.createCanvas(key, r * 2 * S, r * 2 * S);
      if (!tex) return;
      const ctx = tex.getContext();
      const gr = ctx.createRadialGradient(r * S, r * S, 0, r * S, r * S, r * S);
      gr.addColorStop(0, 'rgba(255,220,120,0.75)');
      gr.addColorStop(0.45, 'rgba(255,200,69,0.32)');
      gr.addColorStop(1, 'rgba(255,200,69,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, r * 2 * S, r * 2 * S);
      tex.refresh();
    }
    this.turnLight?.destroy();
    const a = this.anchor(from);
    const b = this.anchor(to);
    const img = this.add.image(a.x, a.y, key).setScale(1 / RENDER_SCALE).setDepth(45).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9);
    this.turnLight = img;
    this.tweens.add({ targets: img, x: b.x, y: b.y, duration: DUR.slow, ease: EASE.inOut });
    this.tweens.add({ targets: img, alpha: 0, delay: DUR.slow, duration: 380, ease: EASE.out, onComplete: () => img.destroy() });
  }

  private anchor(seat: number): Point {
    return SEAT_ANCHOR[seat];
  }

  /** Ortadan çekilen taşın kalktığı yer: yığının üst yüzü (§71). */
  private deckFrom(): Point {
    return { x: DECK.x, y: this.pile.topY() };
  }

  private dealBacks() {
    for (let seat = 1; seat < 4; seat++) {
      for (let k = 0; k < 3; k++) this.tiles.flyBack(DECK, this.anchor(seat), k * 90 + seat * 40, 360);
    }
  }

  // ================================================================ ıstaka

  private slotPos(i: number, cols = this.cols()) {
    const { row, col } = slotRC(i);
    // eklenti (§39 A): 1. sıranın üstünde üçüncü sıra. §69 B: 45'i aşan elde üç sıra
    // birlikte sıklaşır (15 sütunda adım 60, bugünkü yer)
    return { x: RACK.x0 + RACK.slotW / 2 + col * rackStep(cols), y: row < RACK.rows ? RACK.rowY[row] : RAIL.rowY, row, col };
  }

  private slotAt(x: number, y: number): number | null {
    const b = RACK.board;
    // eklenti açıkken ıstakanın üst kenarının üstündeki ray da ıstakadır
    const top = this.stepOpen ? RAIL.y - 4 : b.y - 30;
    if (x < b.x || x > b.x + b.w || y < top || y > b.y + b.h + 10) return null;
    // §69 B: sütun sıklaşmış adıma göre (15 sütunda floor((x − x0) / 60), bugünkü)
    const cols = this.cols();
    const st = rackStep(cols);
    const col = Phaser.Math.Clamp(Math.floor((x - RACK.x0 - RACK.slotW / 2) / st + 0.5), 0, cols - 1);
    if (this.stepOpen && y < (RAIL.rowY + RACK.rowY[0]) / 2) return slotIndex(RACK.rows, col);
    const row = y < (RACK.rowY[0] + RACK.rowY[1]) / 2 ? 0 : 1;
    return slotIndex(row, col);
  }

  /** Taşları ıstakaya dizer (seri: renk-sayı, küt: sayı-renk); grupları satır sonunda bölmez. */
  private arrange(by: DizBy, given?: Tile[][], reqs?: readonly Requirement[]) {
    // verilen perler (elden bitme önerisi) yere ineceği sırada: okey yerine geçtiği taşın yerinde (§51)
    const kept = this.railKept();
    if (kept.size) {
      // ek bölme kilitli: oyuncunun oraya koyduğu taşlar yerinde kalır, yalnız öbürleri dizilir
      const lower = given
        ? given.map((g) => displayOrder(g).filter((t) => !kept.has(t.id))).filter((g) => g.length)
        : arrangeGroups(this.me.hand.filter((t) => !kept.has(t.id)), by, reqs);
      this.slots = keepRail(this.slots, packBest(lower, true), kept, isRailSlot);
      return;
    }
    const groups = given?.map((g) => displayOrder(g)) ?? arrangeGroups(this.me.hand, by, reqs);
    // önce ıstakanın iki sırası dolar (boşluklar gerekirse azalır); eklentiye yalnız sığmayanlar
    this.slots = packBest(groups, this.stepOpen || groups.flat().length >= STEP_OPEN_AT);
  }

  /** Oyuncunun ek bölmeye koyduğu ve hâlâ orada duran taşlar (hazırlık alanındakiler dahil: yuvaları onlarda kalır). */
  private railKept(): Set<number> {
    return railLocked(this.slots, this.railMine, isRailSlot);
  }

  /** Ek bölmenin kaydı tutulmayan masalar: öğretici, önizleme, mağaza vitrini. */
  private get railSaveOff(): boolean {
    return !!this.tutorial || !!this.mode.preview || !!this.mode.vitrin;
  }

  /** Aynı ele geri dönüldüyse (uygulama kapandı, sayfa yenilendi) ek bölmedeki taşlar bıraktığım yerde. */
  private loadRail() {
    if (this.railSaveOff) return;
    try {
      const raw = JSON.parse(localStorage.getItem(RAIL_KEY) ?? 'null') as unknown;
      for (const [i, id] of railRestore(raw, this.me.hand.map((t) => t.id), { online: this.ctrl.online, round: this.s.roundIndex }, isRailSlot)) {
        while (this.slots.length <= i) this.slots.push(null);
        this.slots[i] = id;
        this.railMine.add(id);
      }
    } catch {
      /* depolama yok ya da kayıt bozuk: ek bölme boş açılır */
    }
  }

  private saveRail() {
    if (this.railSaveOff) return;
    const r = railSave(this.slots, this.railMine, isRailSlot, this.me.hand.map((t) => t.id), { online: this.ctrl.online, round: this.s.roundIndex });
    const key = r ? JSON.stringify(r) : '';
    if (key === this.railSaved) return;
    this.railSaved = key;
    try {
      if (key) localStorage.setItem(RAIL_KEY, key);
      else localStorage.removeItem(RAIL_KEY);
    } catch {
      /* depolama dolu ya da yok */
    }
  }

  private rackSent = '';
  private rackTimer: Phaser.Time.TimerEvent | null = null;

  /** Online: ıstaka dizilimi değiştiyse (kısa gecikmeyle) sunucuya bildir (eklenti dahil, §39 A4). */
  private reportRack() {
    if (!this.ctrl?.sendRack || this.tutorial) return;
    const key = this.slots.join(',');
    if (key === this.rackSent) return;
    this.rackTimer?.remove(false);
    this.rackTimer = this.time.delayedCall(700, () => {
      this.rackSent = key;
      this.ctrl.sendRack?.(toRackLayout(this.slots));
    });
  }

  private syncSlots() {
    const hand = this.me.hand;
    const ids = new Set(hand.map((t) => t.id));
    for (let i = 0; i < this.slots.length; i++) {
      const id = this.slots[i];
      if (id !== null && !ids.has(id)) this.slots[i] = null;
    }
    for (const id of [...this.selected]) if (!ids.has(id)) this.selected.delete(id);
    for (const id of [...this.rotated]) if (!ids.has(id)) this.rotated.delete(id);
    this.staged = this.staged.map((g) => g.filter((id) => ids.has(id))).filter((g) => g.length > 0);
    const present = new Set(this.slots.filter((x): x is number => x !== null));
    // yeni taş önce üst sıralara (son taşın ardına, yoksa ilk boşluğa); orada yer yoksa eklentiye (§39 A4)
    const useStep = this.stepOpen || hand.length >= STEP_OPEN_AT;
    const freeIn = (a: number, b: number) => {
      let last = -1;
      for (let i = a; i < b; i++) if (this.slots[i] !== null) last = i;
      for (let i = last + 1; i < b; i++) if (this.slots[i] === null) return i;
      for (let i = a; i < b; i++) if (this.slots[i] === null) return i;
      return -1;
    };
    for (const t of hand) {
      if (present.has(t.id)) continue;
      let idx = freeIn(0, STEP_START);
      if (idx < 0 && useStep) idx = freeIn(STEP_START, RACK_SLOTS);
      // §69 B: 45'i aşan el: ek yuvaların ilk boşu (sırayla 1. sıra, 2. sıra, ray sonu), yoksa yeni sütun
      if (idx < 0) idx = this.slots.findIndex((x, i) => i >= RACK_SLOTS && x === null);
      if (idx < 0) idx = Math.max(RACK_SLOTS, this.slots.length);
      while (this.slots.length < idx) this.slots.push(null);
      this.slots[idx] = t.id;
      if (this.yanYuva?.id === t.id) {
        this.moveToSlot(t.id, this.yanYuva.yuva);
        this.yanYuva = null;
      }
    }
    this.normSlots();
  }

  /** Eklentide (üçüncü sıra) taş var mı. */
  private stepUsed(): boolean {
    return this.slots.some((x, i) => x !== null && i >= STEP_START && slotRC(i).row === RACK.rows);
  }

  /** Istakanın şimdiki sütun sayısı (45'i aşan elde 15'ten çok, §69 B). */
  private cols(): number {
    return rackColsOf(this.slots);
  }

  /** Yuva dizisinin boyu sütun sayısına uyar (ek yuvalar null; kullanılmayan son ek sütunlar düşer). */
  private normSlots() {
    const len = RACK_SLOTS + (this.cols() - RACK.cols) * 3;
    while (this.slots.length < len) this.slots.push(null);
    if (this.slots.length > len) this.slots.length = len;
  }

  /** Bir sıranın yuvaları soldan sağa (sütun sayısı verilir: taşınırken değişmesin). */
  private rowSlotList(row: number, cols: number): number[] {
    return Array.from({ length: cols }, (_, c) => slotIndex(row, c));
  }

  /** Kendi per alanın: eklenti kullanılırken biraz yukarıda. */
  private myZone(): Zone {
    if (this.odak) return this.railShift ? ODAK.mineRail : ODAK.zones[0];
    return this.railShift ? MELD_ZONE_RAIL : MELD_ZONES[0];
  }

  /**
   * Eklenti (üçüncü sıra, §39 A4; §39 C gözlemi 1): yalnız üstünde taş varken görünür ("EK +0" yok). El 22+
   * taşken bir taş sürüklenirken bırakma yeri olarak belirir; taş bırakılmazsa geri çekilir. Masa ve
   * ıstaka yerinden oynamaz (A1); ıstakanın üst kenarı yükselir.
   */
  private updateStep() {
    const want = this.stepUsed() || this.railHand || (this.railDrag && this.me.hand.length >= STEP_OPEN_AT);
    if (want !== this.stepOpen) this.setStepOpen(want, !this.dealing);
    // §69 C1: el 22'ye ulaşınca kalkar, 20'ye inince iner (rayda taş varken her zaman, §52)
    const n = this.me.hand.length;
    if (n >= STEP_OPEN_AT) this.railZone = true;
    else if (n <= STEP_OPEN_AT - 2) this.railZone = false;
    // sürüklerken (ray bırakma yeri olarak belirip kaybolurken) titremesin
    if (!this.dragging) this.setRailShift(this.shiftWanted(), !this.dealing);
    this.updateRail();
    this.updateGrip();
  }

  private setStepOpen(open: boolean, animate: boolean) {
    this.stepOpen = open;
    const d = animate ? dur(DUR.slow + 90) : 0;
    this.tweens.killTweensOf(this.railRise);
    if (!d) {
      this.railRise.k = open ? 1 : 0;
      this.paintRail(this.railRise.k);
      return;
    }
    this.tweens.add({ targets: this.railRise, k: open ? 1 : 0, duration: d, ease: open ? EASE.out : EASE.inOut });
  }

  /** Istakanın istenen uzama oranı (parmak ya da animasyon; 0 kapalı, 1 açık) ve o an çizilen oran. */
  private readonly railRise = { k: 0 };
  private railK = 0;
  private railShiftAt = 0;
  private railWood!: Phaser.GameObjects.Image;
  private railShelf!: Phaser.GameObjects.Image;

  /** Masadakiler yukarıda mı durmalı: eklenti kullanılıyor ya da ıstaka hâlâ onların yerinde. */
  private shiftWanted(): boolean {
    return this.stepUsed() || this.railZone || this.railHand || Math.max(this.railK, this.railRise.k) > RAIL_LIFT.from;
  }

  /**
   * Her karede: çizilen uzama istenene yaklaşır. Yükselirken önündeki taşları geçmez (önce onlar kayar), inerken
   * taşlar ancak ıstaka yerlerinden çekilince geri iner: hiçbir karede ıstaka masadaki bir taşı örtmez.
   */
  private stepRail() {
    const want = this.railRise.k;
    if (this.railK === want && !(this.railShift && want < RAIL_LIFT.from)) return;
    if (!this.dragging && !this.dealing && this.railShift !== this.shiftWanted()) {
      this.setRailShift(this.shiftWanted(), true);
      this.sync();
    }
    const k = want < this.railK ? want : Math.min(want, Math.max(this.railK, this.railRoom()));
    if (k !== this.railK) this.paintRail(k);
  }

  /** Istakanın şu an hiçbir şeyi örtmeden uzayabileceği oran. */
  private railRoom(): number {
    if (!this.railShift) return RAIL_LIFT.from;
    // yerine varamayan bir taş ıstakayı bekletmesin
    if (this.time.now - this.railShiftAt > 700) return 1;
    let low = 0;
    const half = (id: number) => {
      const im = this.tiles.get(id);
      return im?.visible ? im.y + (TILE_H * im.scaleY) / 2 : 0;
    };
    // ıstakadan masaya uçan taş sayılmaz (altı ıstakanın kapalı kenarının altında)
    const add = (b: number) => (low = b < RACK.board.y ? Math.max(low, b) : low);
    for (const m of this.s.melds) if (m.owner === 0) m.tiles.forEach((t) => add(half(t.id)));
    this.s.players[3].discards.slice(-2).forEach((t) => add(half(t.id)));
    if (this.staged.length && !this.floorStage()) add(STRIP.y - RAIL_LIFT.stripDy * this.railLift + RAIL_LIFT.stripH);
    return Phaser.Math.Clamp((RACK.board.y - low - 3) / (RACK.board.y - RAIL.y), 0, 1);
  }

  /** Istakanın üst kenarı k oranında yükselir: ahşap, altın çerçeve, tutamak, etiket ve soldaki yığın aynı karede. */
  private paintRail(k: number) {
    this.railK = k;
    const y = this.rackTop();
    // k 0'da dilim alttaki ıstakanın aynı yerine oturur (tutamağın alt ucunu örter)
    this.railWood.setY(y).setCrop(0, 0, this.railWood.width, (RAIL.y + RAIL.h - y) * RENDER_SCALE);
    this.railShelf.setAlpha(Math.min(1, k * 4)).setVisible(k > 0);
    this.railTag.setY(y - RAIL.y);
    this.showRailTag();
    this.railGrip?.setY(RAIL_GRIP.y0 - k * RAIL_GRIP.travel);
    this.waiting?.tuck(k);
    this.paintRackGlow();
  }

  /** "EK +N" etiketi: eklenti doluyken ıstakanın sağında durur; orada süre rozeti varsa görünmez. */
  private showRailTag() {
    this.railTag.setVisible(this.railK > 0.5 && !(this.railFull && !!this.clockBadge?.visible));
  }

  /** Istakanın o anki üst kenarı. */
  private rackTop() {
    return RACK.board.y - (RACK.board.y - RAIL.y) * this.railK;
  }

  /** Sıra bende: altın çerçeve. */
  private glowOn = false;
  private paintRackGlow() {
    if (!this.turnGlow) return;
    const b = RACK.board;
    const y = this.rackTop();
    const h = b.y + b.h - y;
    this.turnGlow.clear();
    for (let i = 1; i <= 6; i++) {
      this.turnGlow.lineStyle(3, UI.gold, 0.14 - i * 0.018);
      this.turnGlow.strokeRoundedRect(b.x - 3 - i * 3, y - 3 - i * 3, b.w + 6 + i * 6, h + 6 + i * 6, 22 + i * 3);
    }
    this.rackGlow.clear();
    if (this.glowOn) this.rackGlow.lineStyle(4, UI.gold, 0.9).strokeRoundedRect(b.x - 3, y - 3, b.w + 6, h + 6, 22);
  }

  /**
   * Eklentinin parçaları: ıstakanın kendi dokusunun üst dilimi (yukarı kayar, ek yeri rafın arkasında kalır) ve
   * 1. sıranın üstündeki raf. Hangi ıstaka seçiliyse eklenti de onunla aynı görünür. Köşede "EK +N" etiketi.
   */
  private buildRail() {
    const R = 1 / RENDER_SCALE;
    this.railWood = this.add.image(RAIL.x, RACK.board.y, 'rack').setOrigin(0).setScale(R).setDepth(159);
    const sh = RACK.rowY[0] - RACK.board.y + 44;
    const top = RAIL.rowY + 41;
    this.railShelf = this.add.image(RAIL.x, top - sh, 'rack').setOrigin(0).setScale(R).setDepth(159.05).setVisible(false);
    this.railShelf.setCrop(9 * RENDER_SCALE, sh * RENDER_SCALE, (RAIL.w - 18) * RENDER_SCALE, 9 * RENDER_SCALE);

    const t = txt(this, 0, 0, 'EK +0', 17, '#ffe9a8', 900).setOrigin(0.5);
    const tg = this.add.graphics();
    this.railTag = this.add.container(0, 0, [tg, t]).setDepth(176).setVisible(false);
    this.railTag.setData('n', -1);
    if (!this.mode.tutorial && !this.mode.vitrin) this.buildGrip();
  }

  /**
   * Rayın tutamağı: yukarı çekince (ya da dokununca) ray erkenden açılır, boşken aşağı çekince kapanır. Rayda taş
   * varken ve taş çokluğundan kendiliğinden açıkken görünmez: o zaman kapatılamaz.
   */
  private buildGrip() {
    const { x, w, h, y0 } = RAIL_GRIP;
    const g = this.add.graphics();
    const zone = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    this.railGrip = this.add.container(x, y0, [g, zone]).setDepth(158.7);
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.railPull || this.dragging || this.dealing || this.dealBusy) return;
      this.railPull = { p: p.id, y0: p.worldY, t: this.stepOpen ? 1 : 0, moved: false };
    });
    const move = (p: Phaser.Input.Pointer) => {
      const k = this.railPull;
      if (!k || p.id !== k.p) return;
      const dy = k.y0 - p.worldY;
      if (!k.moved && Math.abs(dy) < this.input.dragDistanceThreshold) return;
      k.moved = true;
      k.t = Phaser.Math.Clamp((this.stepOpen ? 1 : 0) + dy / RAIL_GRIP.travel, 0, 1);
      // ıstaka parmakla birlikte uzar / kısalır (stepRail)
      this.tweens.killTweensOf(this.railRise);
      this.railRise.k = k.t;
    };
    const up = (p: Phaser.Input.Pointer) => {
      const k = this.railPull;
      if (!k || p.id !== k.p) return;
      // taşa çift dokunmanın ikincisi, inen taşın arkasından çıkan tutamağa denk geldi: ray açılmaz, dokunuş taşındır
      if (!k.moved && this.cift.ikincisi(p.id, this.time.now)) return void (this.railPull = null);
      const open = k.moved ? k.t >= 0.5 : !this.stepOpen; // çekilmediyse dokunuş: açıksa kapanır, kapalıysa açılır
      if (open !== this.railHand) {
        sfx.select();
        haptic(HAPTIC.light);
      }
      this.railHand = open;
      if (open === this.stepOpen) this.setStepOpen(open, k.moved); // yarım bırakılan çekiş yerine döner
      this.updateStep();
      this.railPull = null;
      this.updateGrip();
      this.sync();
    };
    this.input.on('pointermove', move);
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
  }

  private updateGrip() {
    const c = this.railGrip;
    if (!c || this.railPull) return;
    const on = !this.dealing && !this.dealBusy && !this.stepUsed() && this.stepOpen === this.railHand && this.s.phase !== 'gameOver';
    c.setVisible(on);
    if (!on) return;
    const dir = this.stepOpen ? -1 : 1;
    if (c.getData('dir') === dir) return;
    c.setData('dir', dir);
    const g = c.list[0] as Phaser.GameObjects.Graphics;
    g.clear();
    // ıstakanın arkasından çıkan sekme: alt 6 birimi kenarın arkasında kalır; ok çekilecek yönü gösterir
    g.fillStyle(0x3a2a10, 1);
    g.fillRoundedRect(-22, -14, 44, 24, 8);
    g.fillStyle(0xd8ab45, 1);
    g.fillRoundedRect(-20, -12, 40, 22, 7);
    g.fillStyle(0xf3d47a, 1);
    g.fillRoundedRect(-17, -10, 34, 3, 1.5);
    g.lineStyle(3, 0x4a2a10, 1);
    g.beginPath();
    g.moveTo(-8, -2 + dir * 3);
    g.lineTo(0, -2 - dir * 3);
    g.lineTo(8, -2 + dir * 3);
    g.strokePath();
  }

  /** "EK +N" etiketi ve durum yazısının yeri: yazı raydaki taşların sağına geçer, sığmazsa rayın üstünde durur. */
  private updateRail() {
    const n = this.slots.filter((x, i) => x !== null && i >= STEP_START && slotRC(i).row === RACK.rows).length;
    // boş rayda (sürüklerken bırakma yeri) "EK +0" yazılmaz
    this.railTag.each((o: Obj) => (o as Phaser.GameObjects.Text).setVisible(n > 0));
    const [g, t] = this.railTag.list as [Phaser.GameObjects.Graphics, Phaser.GameObjects.Text];
    t.setText(`EK +${n}`);
    const tw = t.width + 18;
    let cx = RAIL.x + RAIL.w - 22 - tw / 2;
    // §69: son taş etiketin yerine uzanıyorsa etiket ıstakanın hemen sağına, boş çuhaya geçer; hiçbir taşa değmez
    const up = n > 0 && this.railTilesRight() > cx - tw / 2 - 4;
    this.railFull = up;
    this.showRailTag();
    const key = `${n}|${up}`;
    if (this.railTag.getData('n') !== key) {
      this.railTag.setData('n', key);
      const cy = up ? RAIL.y + 14 : RAIL.rowY;
      if (up) cx = RAIL.x + RAIL.w + 8 + tw / 2;
      t.setPosition(cx, cy);
      g.clear();
      g.fillStyle(0x3a210c, 1);
      g.fillRoundedRect(cx - tw / 2, cy - 12, tw, 24, 10);
      g.lineStyle(2, 0xd8ab45, 1);
      g.strokeRoundedRect(cx - tw / 2, cy - 12, tw, 24, 10);
    }
    this.layoutStatus();
  }

  private statusText = '';
  /** Ray üstünde uzun yazıya yer kalmazsa denenecek kısa karşılıkları (uzundan kısaya). */
  private statusShort: string[] = [];
  private statusTone: 'info' | 'turn' | 'kopuk' = 'info';
  /** Kopuk şeridinde yazının solundaki işaret (ve ona ayrılan genişlik). */
  private statusNet: Phaser.GameObjects.Graphics | null = null;
  private get statusPad() {
    return this.statusTone === 'kopuk' ? 30 : 0;
  }
  /** Online masada kendi bağlantımın koptuğu an (bağlıyken 0); çok kısa kopmada şerit çıkmaz. */
  private netDownAt = 0;
  /** Koltuk başka sekmeye geçince açılan pencere (yalnız online masada). */
  private sekme: ReturnType<typeof sekmeIzle> | null = null;
  private get netDown() {
    return this.netDownAt > 0 && Date.now() - this.netDownAt >= KOPUK_MS && !!connection.session;
  }
  /** Durum yazısının örtmemesi gereken yerler (per alanı ve şerit taşları, etiketler, atma yuvaları); her çizimde. */
  private statusAvoid: Rect[] = [];

  /** Raydaki son taşın sağ kenarı (ray kapalı ya da boşsa -1). */
  private railTilesRight(): number {
    if (!this.stepOpen) return -1;
    let last = -1;
    this.slots.forEach((x, i) => {
      if (x === null || i < STEP_START) return;
      const rc = slotRC(i);
      if (rc.row === RACK.rows) last = Math.max(last, rc.col);
    });
    return last < 0 ? -1 : RACK.x0 + RACK.slotW / 2 + last * rackStep(this.cols()) + RACK.slotW / 2 + 6;
  }

  /**
   * Durum yazısı (§39 C düzeltmesi): normalde ortada. Ray açıkken hiçbir ray taşının sayısını örtmez:
   * - raydaki son taşın sağına sığıyorsa orada, normal boyda;
   * - sığmıyorsa ince hâle geçer ve ray taşlarının üst kenarının hemen üstüne çıkar (masanın alt kenarına
   *   binebilir). Per alanındaki ve şeritteki taşları, etiketleri, atma yuvalarını örtmeyecek bir yer aranır:
   *   önce ray üstünde (gerekirse yazı biraz küçülür), sonra biraz daha yukarıda. Uzun geçici yazılar da aynı.
   */
  private layoutStatus() {
    if (!this.statusBox) return;
    const t = this.statusT;
    t.setText(this.statusText);
    const right = this.railTilesRight();
    let x = STATUS.x;
    let y = this.stepOpen ? RAIL.rowY : STATUS.y;
    const pad = this.statusPad;
    let fs = pad ? 21 : 25;
    let h = 40;
    t.setFontSize(fs);
    let w = Math.max(right >= 0 ? 120 : 240, t.width + 40 + pad);
    // son 10 saniye: ıstakanın sağ üstündeki süre rozetinin soluna kadar (rozet yerinde kalır)
    const badge = this.clockBadgeOn();
    const maxX = badge && !this.stepOpen ? STATUS_CLOCK_MAX_X : right >= 0 ? RAIL.x + RAIL.w - 108 : RAIL.x + RAIL.w - 4;
    if (right >= 0 && right + w > maxX) {
      let spot = this.thinStatusSpot();
      // uzun yazıya yer yok: perleri örtmek yerine aynı işi kısa söyler; o da sığmazsa yazı destenin yanına çıkar
      for (const short of spot.fit ? [] : this.statusShort) {
        t.setText(short);
        const s2 = this.thinStatusSpot(undefined, 32, { minW: 0 });
        if (!s2.fit) continue;
        spot = s2;
        break;
      }
      if (!spot.fit) {
        for (const line of [this.statusText, ...this.statusShort]) {
          t.setText(line);
          const s3 = this.thinStatusSpot(undefined, 32, { high: true, minW: 0 });
          if (!s3.fit) continue;
          spot = s3;
          break;
        }
        if (!spot.fit) t.setText(this.statusText);
      }
      ({ x, y, fs, w } = spot);
      h = 32;
      t.setFontSize(fs);
    } else if (right >= 0) {
      x = Math.min(Math.max(STATUS.x, right + w / 2), maxX - w / 2);
    } else if (badge || this.stepOpen) x = Math.min(STATUS.x, maxX - w / 2); // boş eklentide yazı ıstakadan taşmaz
    this.placeStatus(x, y, badge);
    const tone = this.statusTone;
    const fill = tone === 'turn' ? UI.gold : pad ? 0x06191b : UI.panel;
    t.setX(pad / 2);
    this.statusNet?.setVisible(!!pad).setX(-t.width / 2 - 8);
    t.setColor(tone === 'turn' ? '#2a1d02' : '#ffffff');
    const g = this.statusBg;
    g.clear();
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(-w / 2, -h / 2 + 3, w, h, h / 2);
    g.fillStyle(fill, 0.97);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    g.lineStyle(2, tone === 'turn' ? 0xffe9a8 : pad ? 0xe8743b : UI.stroke, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    // ray açılıp kapanınca uyarı şeridi de durum yazısıyla aynı kurala göre yer değiştirir
    if (this.noticeOn) relayoutNotice(this);
  }

  private statusTween: Phaser.Tweens.Tween | null = null;
  private statusToX = 0;
  private statusBadge = false;

  /** Durum yazısını koyar. Yalnız süre rozeti gelip giderken kısa kayar; kayma sürerken aynı yere gelen çağrı onu bölmez. */
  private placeStatus(x: number, y: number, badge: boolean) {
    const b = this.statusBox;
    const turned = badge !== this.statusBadge;
    this.statusBadge = badge;
    if (this.statusTween?.isPlaying() && x === this.statusToX && y === b.y) return;
    this.statusTween?.remove();
    this.statusTween = null;
    this.statusToX = x;
    if (turned && b.visible && y === b.y && x !== b.x && !motionReduced()) this.statusTween = this.tweens.add({ targets: b, x, duration: 180, ease: 'Sine.easeInOut' });
    else b.setPosition(x, y);
  }

  /**
   * §66 uyarı şeridinin yeri: yönlendirme şeridinin yeri. Ray açıkken durum yazısıyla aynı kural: rayın son
   * taşının sağına sığıyorsa orada; sığmıyorsa ince yazının boş yer arayıcısı (ray taşlarına, atma
   * yuvalarına, "EK +N" etiketine, desteye değmez). İki satırlık şerit kendi per taşlarına değmesin diye
   * merkezi NOTICE_TWO_LINE_DY kadar aşağıda. Ray üstünde tam genişlikte yer yoksa şerit daha dar sarılır
   * (en çok 3 satır) ve boş bir aralığa oturur. Hiçbiri sığmazsa (ray dolu, uzun metin) PLAN'daki B yeri:
   * masanın iç üst kenarı (üstteki oyuncunun per alanına kısa süre biner; kendi perine, raya değmez).
   */
  private noticeSpot(measure: (fs: number, maxW?: number) => { w: number; h: number }): { x: number; y: number; fs: number; maxW?: number } {
    const alt = pencereSeridi(this.overlayKind, this.pencereYolda);
    if (alt) return alt;
    const m = measure(22);
    const right = this.railTilesRight();
    const maxX = RAIL.x + RAIL.w - 4;
    const y = STATUS.y + (m.h > 40 ? NOTICE_TWO_LINE_DY : 0);
    if (right < 0) return { x: STATUS.x, y, fs: 22 };
    if (right + m.w <= maxX) return { x: Math.min(Math.max(STATUS.x, right + m.w / 2), maxX - m.w / 2), y, fs: 22 };
    for (const maxW of [790, 640, 520, 440]) {
      const h = Math.max(32, measure(22, maxW).h, measure(20, maxW).h);
      if (h > 72) break; // 3 satırdan uzun şerit ray üstüne sığmaz
      const spot = this.thinStatusSpot((fs) => measure(fs, maxW).w, h);
      if (spot.fit) return { x: spot.x, y: spot.y, fs: spot.fs, maxW };
    }
    // üstteki oyuncunun balonlarının (koltuğun hemen altı) altında
    return { x: STATUS.x, y: TABLE.y + 40 + measure(22).h / 2, fs: 22 };
  }

  /** İnce durum yazısının yeri: ray taşlarının üstünde, örtülmemesi gereken hiçbir şeye değmeyen ilk yer. */
  private thinStatusSpot(width?: (fs: number) => number, H = 32, o: { minW?: number; high?: boolean } = {}): { x: number; y: number; fs: number; w: number; fit: boolean } {
    const railTop = RAIL.rowY - (TILE_H * RACK.scale) / 2;
    const x0 = RACK.x0;
    const x1 = this.slotAnchor(0).x - 36;
    const avoid = [...this.statusAvoid];
    // atma yuvaları (boşken de çerçeveleri çizilebilir) ve "İSTEK YOK" rozeti
    for (const p of [this.slotAnchor(0), this.discardPos(3)]) avoid.push(new Phaser.Geom.Rectangle(p.x - 31, p.y - 40, 62, 76));
    // §52: rayın üstüne çıkmış hazırlık şeridi; yazı şeridin üstüne (destenin yanına) kadar çıkabilir
    const stripUp = this.railShift && this.staged.length > 0 && !this.floorStage();
    if (stripUp) {
      const r = this.stripRect();
      avoid.push(new Phaser.Geom.Rectangle(r.x, r.y, r.w, r.h));
    }
    // soldaki oyuncunun panosunun altı: hediye etiketi ve durum satırı
    avoid.push(new Phaser.Geom.Rectangle(0, 190, 146, 196));
    if (this.claimTag?.visible) avoid.push(this.claimTagRect());
    // §71: deste sayısı halkanın altında (halka kutusunun dışında)
    if (this.deckCount?.visible) {
      const b = this.deckCount.getBounds();
      avoid.push(new Phaser.Geom.Rectangle(b.x - 4, b.y, b.width + 8, b.height));
    }
    // rayın "EK +N" etiketi
    // (ray açılırken etiket henüz kayıyor ya da görünmüyor olabilir: duracağı yer esas alınır)
    const tag = this.railTag.list[1] as Phaser.GameObjects.Text;
    if (this.stepOpen && tag.visible) avoid.push(new Phaser.Geom.Rectangle(tag.x - tag.width / 2 - 12, tag.y - tag.height / 2 - 6, tag.width + 24, tag.height + 12));
    avoid.push(new Phaser.Geom.Rectangle(DECK.x - 62, DECK.y - 62, 124, 124));
    // süre rozeti ve üstündeki "ACELE ET!"
    if (this.clockBadgeOn()) avoid.push(this.stepOpen ? new Phaser.Geom.Rectangle(938, 412, 96, 90) : new Phaser.Geom.Rectangle(STATUS_CLOCK_MAX_X, RACK.board.y - 66, 100, 110));
    const measure =
      width ??
      ((fs: number) => {
        this.statusT.setFontSize(fs);
        return Math.max(o.minW ?? 180, this.statusT.width + 32 + this.statusPad);
      });
    // telefonda ≈11 ve ≈10 px; daha küçüğü okunmaz (normal yazı 25)
    const widths = [22, 20].map((fs) => ({ fs, w: measure(fs) }));
    // ray üstünden yukarı doğru 8 birimlik adımlarla; masanın ortasına (desteye) kadar
    const yTop = DECK.y + (stripUp ? 40 : 64) + H / 2;
    const bands: number[] = [];
    for (let yc = railTop - 9 - H / 2; yc > yTop; yc -= 2) bands.push(yc);
    bands.push(yTop);
    // high: destenin iki yanındaki boş çuha da olur (deste, per ve yuvalar yine engel)
    if (o.high) for (let yc = yTop - 8; yc > DECK.y - 60; yc -= 2) bands.push(yc);
    for (const yc of bands) {
      const top = yc - H / 2 - 2;
      const bot = yc + H / 2 + 4; // gölge payı
      const blocks = avoid
        .filter((r) => r.bottom > top && r.y < bot)
        .map((r) => [r.x - 4, r.right + 4] as [number, number])
        .sort((a, b) => a[0] - b[0]);
      // boş aralıklar
      const free: [number, number][] = [];
      let cur = x0;
      for (const [a, b] of blocks) {
        if (a > cur) free.push([cur, Math.min(a, x1)]);
        cur = Math.max(cur, b);
        if (cur >= x1) break;
      }
      if (cur < x1) free.push([cur, x1]);
      for (const { fs, w } of widths) {
        let best: { x: number; d: number } | null = null;
        for (const [a, b] of free) {
          if (b - a < w) continue;
          const x = Phaser.Math.Clamp(STATUS.x, a + w / 2, b - w / 2);
          const d = Math.abs(x - STATUS.x);
          if (!best || d < best.d) best = { x, d };
        }
        if (best) return { x: best.x, y: yc, fs, w, fit: true };
      }
    }
    // hiç yer yoksa (olmaması gerekir): ray üstünde ortada, küçük yazıyla
    const { fs, w } = widths[1];
    return { x: Phaser.Math.Clamp(STATUS.x, x0 + w / 2, x1 - w / 2), y: railTop - 2 - H / 2, fs, w, fit: false };
  }

  private moveToSlot(id: number, target: number) {
    const src = this.slots.indexOf(id);
    if (src < 0 || src === target) return;
    // sıranın yuvaları soldan sağa (§69 B: ek sütunlar dahil; 15 sütunda ardışık yuvalar, bugünkü)
    const { row, col: pos } = slotRC(target);
    const list = this.rowSlotList(row, this.cols());
    this.slots[src] = null;
    if (this.slots[target] === null) {
      this.slots[target] = id;
      return;
    }
    let e = -1;
    for (let p = pos + 1; p < list.length; p++)
      if (this.slots[list[p]] === null) {
        e = p;
        break;
      }
    if (e >= 0) {
      for (let p = e; p > pos; p--) this.slots[list[p]] = this.slots[list[p - 1]];
      this.slots[target] = id;
      return;
    }
    for (let p = pos - 1; p >= 0; p--)
      if (this.slots[list[p]] === null) {
        e = p;
        break;
      }
    if (e >= 0) {
      for (let p = e; p < pos; p++) this.slots[list[p]] = this.slots[list[p + 1]];
      this.slots[target] = id;
      return;
    }
    this.slots[src] = this.slots[target];
    this.slots[target] = id;
  }

  /** Parmak bir yuvanın üstünde kısa süre durunca komşular yer açar; ıstakadan çıkınca yerlerine döner. */
  private yerAra(x: number, y: number) {
    const slot = this.slotAt(x, y) ?? -1;
    if (slot === this.yerAday) return;
    this.yerAday = slot;
    const ids = this.dragIds;
    this.time.delayedCall(YER_AC_MS, () => {
      if (!this.dragging || this.dragIds !== ids || this.yerAday !== slot || this.yerSlot === slot) return;
      this.yerSlot = slot;
      const byId = new Map(this.me.hand.map((t) => [t.id, t]));
      const staged = new Set(this.staged.flat());
      const cols = this.cols();
      const hedef = new Map<number, Target>();
      this.yerlesim().forEach((id, i) => {
        const t = id === null || staged.has(id) ? undefined : byId.get(id);
        if (t) hedef.set(t.id, this.rafHedef(t, i, cols));
      });
      this.tiles.kaydir(hedef);
    });
  }

  /** Istakanın gösterilecek dizilimi: sürüklerken taş şu anki yuvaya bırakılmış gibi (aynı bırakma kuralı), yoksa dizilimin kendisi. */
  private yerlesim(): (number | null)[] {
    const ids = this.dragging ? this.dragIds : null;
    if (!ids || this.yerSlot < 0 || !ids.every((id) => this.slots.includes(id))) return this.slots;
    const asil = this.slots;
    this.slots = [...asil];
    try {
      if (this.groupDrag) this.placeBlock(ids, this.yerSlot, this.groupDrag.lead);
      else this.moveToSlot(ids[0], this.yerSlot);
      return this.slots;
    } finally {
      this.slots = asil;
    }
  }

  // ================================================================ etkileşim

  private cancelPress() {
    this.press?.timer.remove(false);
    this.press?.charge.remove(false);
    this.press = null;
    // yüklenme sürerken parmak kalktı / kaydı: odak hemen gider (kalkmış ya da sürüklenen per kendi odağını korur)
    if (!this.pressGroup && !this.pressDrag) this.clearPressFocus();
  }

  /** Basılı tutma yüklenmeye başladı (§26 F4): halka, ortak çerçeve ve diğer taşların solması. */
  private startPressFocus() {
    if (!this.press || this.dragging) return;
    // halka bu andan ölçülür (zamanlayıcı saat güncelken çalışır; basış anındaki saat bir kare eski olabilir)
    this.press.at = this.time.now - LONG_PRESS.chargeAfter;
    this.pressFocus = this.press.run;
    this.pressFrame ??= this.add.graphics().setDepth(199); // ıstaka taşlarının (200+) hemen altında
    this.pressCharge ??= this.add.graphics().setDepth(480); // basılan taşın üstünde
    this.drawPressFocus();
    this.sync(); // diğer ıstaka taşları solar
  }

  private clearPressFocus() {
    this.pressFrame?.destroy();
    this.pressCharge?.destroy();
    this.pressFrame = null;
    this.pressCharge = null;
    if (!this.pressFocus) return;
    this.pressFocus = null;
    this.sync();
  }

  /** Her karede: çerçeve kalkacak/kalkan/sürüklenen taşların o anki yerini izler; halka basış süresince dolar. */
  private drawPressFocus() {
    const frame = this.pressFrame;
    const ids = this.pressFocus;
    if (!frame || !ids) return;
    let l = Infinity;
    let t = Infinity;
    let r = -Infinity;
    let b = -Infinity;
    for (const id of ids) {
      const img = this.tiles.get(id);
      if (!img) continue;
      const bb = img.getBounds();
      l = Math.min(l, bb.left);
      t = Math.min(t, bb.top);
      r = Math.max(r, bb.right);
      b = Math.max(b, bb.bottom);
    }
    frame.clear();
    if (l === Infinity) return;
    frame.setDepth(this.dragging ? 4990 : 199); // sürüklenirken taşlar 5000'de
    const pad = 6;
    frame.fillStyle(UI.gold, 0.16);
    frame.fillRoundedRect(l - pad, t - pad, r - l + pad * 2, b - t + pad * 2, 12);
    frame.lineStyle(3, UI.gold, 0.95);
    frame.strokeRoundedRect(l - pad, t - pad, r - l + pad * 2, b - t + pad * 2, 12);

    const ch = this.pressCharge;
    if (!ch) return;
    ch.clear();
    const p = this.press;
    if (!p || this.pressGroup) return; // per kalktı: halka işini bitirdi
    const img = this.tiles.get(p.id);
    if (!img) return;
    const span = LONG_PRESS.ms - LONG_PRESS.chargeAfter;
    const f = motionReduced() ? 1 : Phaser.Math.Clamp((this.time.now - p.at - LONG_PRESS.chargeAfter) / span, 0, 1);
    const bb = img.getBounds();
    const pts = roundRectPath(bb.left - 3, bb.top - 3, bb.width + 6, bb.height + 6, 9);
    ch.lineStyle(5, 0x06191b, 0.55);
    ch.strokePoints(pts, true, true);
    if (f <= 0) return;
    ch.lineStyle(4, 0xfff1b0, 1);
    ch.strokePoints(partialPath(pts, f), false, false);
  }

  /** Basılı tutma süresi doldu: taşın içinde olduğu yan yana geçerli per kalkar. */
  private onLongPress(id: number) {
    if (!this.press || this.press.id !== id || this.dragging) return;
    const run = this.rackRun(id);
    if (!run) return;
    this.pressGroup = run;
    this.cift.vazgec();
    // bırakınca "dokunma" sayılmasın (seçim ve yan çevirme değişmesin)
    this.tiles.get(id)?.setData('down', false);
    haptic(HAPTIC.medium);
    sfx.select();
    for (const gid of run) {
      const img = this.tiles.get(gid);
      if (!img) continue;
      this.tiles.halt(img);
      this.tweens.add({ targets: img, scale: RACK.scale * 1.12, y: img.y - 12, duration: 110, ease: 'Back.easeOut' });
    }
  }

  /** Parmak kalktı: sürüklenmeden bırakılan per seçili kalır ("Per Ekle" ile hazırlanabilir). */
  private endPress() {
    const group = this.pressGroup;
    this.pressGroup = null;
    this.cancelPress();
    if (this.pressDrag) return; // odak sürüklenen grupla gider, bırakınca sıfırlanır
    this.clearPressFocus();
    if (!group) return;
    this.selected = new Set(group);
    this.sync();
  }

  /**
   * Istakada taşın içinde olduğu, arada boşluk olmayan en uzun geçerli per (3+ taş, seri ya da
   * küt, okey dahil). Seri 5'ten uzun olabilir (yere inerken §21 bölme kuralı işler). Yoksa null.
   * Çift Eli'nde önce çift aranır: taş hemen yanındaki taşla çift oluyorsa o iki taş kalkar.
   * Çift yalnız Çift Eli'nde ve çift isteyen özel elde (§82) basılı tutarak kaldırılır; öteki ellerde 2 taş kalkmaz.
   */
  private rackRun(id: number): number[] | null {
    const at = this.slots.indexOf(id);
    if (at < 0) return null;
    // taşın sırası soldan sağa (§69 B: ek sütunlar dahil); row[p] o sütundaki taş
    const { row: rw, col: i } = slotRC(at);
    const row = this.rowSlotList(rw, this.cols()).map((k) => this.slots[k] ?? null);
    const start = 0;
    const end = row.length - 1;
    const c = this.ctrl.game.contract;
    const pair = ciftHand(c) ? this.rackPair(row, i) : null;
    // karma özel elde okeyli çift, taş hazır bir perin içindeyse öne geçmez (5·okey·7 bozulmasın)
    if (pair && (c.mode === 'ciftEli' || !pair.some((x) => this.tileById(x)?.joker))) return pair;
    let a = i;
    let b = i;
    // öğreticide ışıklı taşla yalnız ışıklı komşuları kalkar (yanındaki okey istenmeden gelmesin)
    const isik = this.tutorial?.highlights.has(id) ? this.tutorial.highlights : null;
    const olur = (x: number | null) => x !== null && (!isik || isik.has(x));
    while (a - 1 >= start && olur(row[a - 1])) a--;
    while (b + 1 <= end && olur(row[b + 1])) b++;
    let best: [number, number] | null = null;
    for (let l = a; l <= i; l++)
      for (let r = b; r >= i; r--) {
        if (r - l + 1 < 3 || (best && r - l <= best[1] - best[0])) continue;
        const tiles = row
          .slice(l, r + 1)
          .map((x) => (x === null ? undefined : this.tileById(x)))
          .filter((t): t is Tile => !!t);
        if (tiles.length === r - l + 1 && (asSeri(tiles) || asKut(tiles))) best = [l, r];
      }
    return best ? (row.slice(best[0], best[1] + 1) as number[]) : pair;
  }

  /**
   * Çift Eli: i yuvasındaki taş sol ya da sağ komşusuyla çift oluyorsa o iki taş (ıstaka sırasıyla).
   * İki yan da çiftse okeysiz olan, o da eşitse soldaki seçilir.
   */
  private rackPair(row: (number | null)[], i: number): number[] | null {
    const pairAt = (l: number): { ids: number[]; jokers: number } | null => {
      if (l < 0 || l + 1 > row.length - 1) return null;
      const a = row[l];
      const b = row[l + 1];
      if (a === null || b === null) return null;
      const ta = this.tileById(a);
      const tb = this.tileById(b);
      if (!ta || !tb || !asCift([ta, tb])) return null;
      return { ids: [a, b], jokers: Number(!!ta.joker) + Number(!!tb.joker) };
    };
    const left = pairAt(i - 1);
    const right = pairAt(i);
    if (left && right) return (right.jokers < left.jokers ? right : left).ids;
    return (left ?? right)?.ids ?? null;
  }

  private onTileTap(id: number, kind: TileKind) {
    sfx.unlock();
    if (kind === 'rack') id = this.cift.kime(id, this.time.now);
    else this.cift.vazgec();
    if (this.pinching()) return;
    if (this.dealBusy) return;
    if (this.bekleyen.var([id])) return; // hamlesi yollandı, yanıtı bekleniyor
    // öğreticinin anlatım adımı: taş seçilmez, dokunmak "Devam" sayılır
    if (this.tutorial?.infoStep()) {
      this.tutorial.tapAdvance();
      return;
    }
    if (kind === 'rack') {
      // çift dokunuş: taşı yan çevir / düzelt (oyuncunun kendi işareti; ilk dokunuşun seçimi geri alınır)
      const dbl = this.cift.dokundu(id, this.time.now, this.tiles.get(id)?.getBounds() ?? { x: 0, y: 0, width: 0, height: 0 });
      if (this.selected.has(id)) this.selected.delete(id);
      else this.selected.add(id);
      if (dbl) {
        // sınır yok (kullanıcı kararı): istenen kadar taş yan çevrilir
        if (this.rotated.has(id)) this.rotated.delete(id);
        else this.rotated.add(id);
        sfx.tok();
      } else sfx.select();
      this.sync();
    } else if (kind === 'staged') {
      // hazırlıktaki perin taşına dokunmak her durumda o peri ıstakaya geri alır (§47 G7; dokunarak yere inme yok)
      const gi = this.staged.findIndex((g) => g.includes(id));
      if (gi >= 0) {
        this.staged.splice(gi, 1);
        sfx.select();
        this.sync();
      }
    }
  }

  /** Elde tek taş kaldı ve kural açık: o taş her durumda ortaya vurulup el biter. */
  private lastTileFinish() {
    return this.myAction && this.me.opened && this.me.hand.length === 1;
  }

  // ================================================================ yakından bakma ve odak kipi

  /** Ayarlar'daki "Yakından bakma" (masa kurulurken okunur; öğreticide hep kapalı). Kapalıyken aşağıdakilerin hiçbiri çalışmaz. */
  private yakin = false;
  /** Odak kipi: düğmeler, koltuklar ve üst çubuk kenara çekilir; masa büyür, yalnız ıstaka ve yerdekiler kalır. */
  private odak = false;
  /** 0 bugünkü masa … 1 odak (kenara çekilme ve zemin büyümesi). */
  private readonly odakK = { v: 0 };
  private bgImg!: Phaser.GameObjects.Image;
  private odakGfx!: Phaser.GameObjects.Graphics;
  private atT!: Phaser.GameObjects.Text;
  private sabitMasa: { setAlpha(v: number): unknown }[] = [];
  private discardHits: Phaser.GameObjects.Zone[] = [];
  private myCardBtn: Button | null = null;
  private odakBack: Button | null = null;
  /** Kenara çekilen parçalar: bugünkü yeri ve kayacağı yön. */
  private odakAway: { o: { x: number; y: number }; x: number; y: number; dx: number; dy: number; k: number; use?: () => boolean }[] = [];
  private odakRule = false;
  /** İki parmak hareketi: başladığı açıklık; `until` parmaklar kalktıktan sonra kısa süre dokunuş işlenmez. */
  private pinch: { d0: number; done: boolean } | null = null;
  private pinchUntil = 0;
  /** Masaya basış: kısa dokunuş bırakınca işlenir, basılı tutmak o oyuncunun perlerini büyütür. */
  private tableTap: { id: number; x: number; y: number; timer: Phaser.Time.TimerEvent | null } | null = null;
  private peek: { c: Phaser.GameObjects.Container; dim: Phaser.GameObjects.Rectangle; imgs: { img: Phaser.GameObjects.Image; id: number }[]; seat: number } | null = null;

  private slotAnchor(seat: number): { x: number; y: number } {
    return this.odak ? ODAK.discard[seat] : DISCARD_POS[seat];
  }

  private pinching() {
    return this.yakin && (!!this.pinch || this.time.now < this.pinchUntil);
  }

  private touches() {
    return [this.input.pointer1, this.input.pointer2].filter((p) => p?.isDown && p.wasTouch);
  }

  /** İkinci parmak indi: süren basışlar bırakılır, iki parmak hareketi başlar (taş sürüklenirken başlamaz). */
  private pinchDown() {
    if (!this.yakin) return;
    const t = this.touches();
    if (t.length < 2 || this.pinch || this.dragging || this.mode.vitrin) return;
    this.cancelTableTap();
    this.cift.vazgec();
    this.closePeek();
    this.cancelPress();
    this.pinch = { d0: Math.max(40, Phaser.Math.Distance.Between(t[0].x, t[0].y, t[1].x, t[1].y)), done: false };
  }

  private installOdak() {
    this.yakin = !this.mode.tutorial && yakinBakOn();
    this.pinchUntil = 0;
    if (!this.yakin) return;
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const tap = this.tableTap;
      if (tap && tap.id === p.id && !this.peek && Phaser.Math.Distance.Between(p.worldX, p.worldY, tap.x, tap.y) > 14) this.cancelTableTap();
      const pc = this.pinch;
      const t = this.touches();
      if (!pc || pc.done || t.length < 2) return;
      const f = Phaser.Math.Distance.Between(t[0].x, t[0].y, t[1].x, t[1].y) / pc.d0;
      if (f < 1.18 && f > 0.85) return;
      pc.done = true;
      this.setOdak(f > 1);
    });
    const up = (p: Phaser.Input.Pointer) => {
      const tap = this.tableTap;
      if (this.pinch && this.touches().length < 2) {
        this.pinch = null;
        this.pinchUntil = this.time.now + 180;
      }
      if (this.peek) return void (this.closePeek(), this.cancelTableTap());
      if (!tap || tap.id !== p.id) return;
      this.cancelTableTap();
      if (!this.pinching()) this.onTablePointer(tap.x, tap.y);
    };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
    // bilgisayar: Ctrl + tekerlek (dokunmatik yüzeyde iki parmak hareketi de böyle gelir) ve Z tuşu
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      const e = p.event as WheelEvent;
      if (!e?.ctrlKey || Math.abs(dy) < 2) return;
      e.preventDefault();
      this.setOdak(dy < 0);
    });
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'z' && !e.ctrlKey && !e.metaKey && !e.repeat) this.setOdak(!this.odak);
    };
    // Safari'nin kendi sayfa yakınlaştırması
    const stop = (e: Event) => e.preventDefault();
    const blur = () => (this.closePeek(), this.cancelTableTap());
    window.addEventListener('keydown', key);
    window.addEventListener('blur', blur);
    document.addEventListener('gesturestart', stop, { passive: false });
    const step = () => this.stepOdak();
    this.events.on('update', step);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('blur', blur);
      document.removeEventListener('gesturestart', stop);
      this.events.off('update', step);
      this.odak = false;
      this.odakK.v = 0;
      this.odakAway = [];
      this.odakBack = null;
      this.pinch = null;
      this.peek = null;
      this.tableTap = null;
    });
  }

  private cancelTableTap() {
    this.tableTap?.timer?.remove(false);
    this.tableTap = null;
  }

  /**
   * Masaya basıldı. Farede perlerin dışı bugünkü gibi hemen işlenir; perde ve parmakta bırakınca.
   * Elde seçili taş varken pere uzun basmak da dokunuş sayılır (taş işlenir); yakından bakma açılmaz.
   */
  private armTableTap(p: Phaser.Input.Pointer) {
    if (!this.yakin) return this.onTablePointer(p.worldX, p.worldY);
    this.cancelTableTap();
    const seat = this.meldSeatAt(p.worldX, p.worldY);
    if (seat < 0 && !p.wasTouch) return this.onTablePointer(p.worldX, p.worldY);
    if (this.pinch) return;
    this.tableTap = { id: p.id, x: p.worldX, y: p.worldY, timer: seat < 0 ? null : this.time.delayedCall(ODAK.holdMs, () => uzunBasisBakar(this.selected.size) && this.openPeek(seat)) };
  }

  /** Bu noktadaki perlerin sahibi (perlerin arası da sayılır); yoksa -1. */
  private meldSeatAt(x: number, y: number): number {
    for (let seat = 0; seat < 4; seat++) {
      const rs = this.meldHits.filter((h) => this.s.melds.find((m) => m.id === h.id)?.owner === seat).map((h) => h.rect);
      if (!rs.length) continue;
      const u = rs.slice(1).reduce((a, b) => Phaser.Geom.Rectangle.Union(a, b), Phaser.Geom.Rectangle.Clone(rs[0]));
      if (Phaser.Geom.Rectangle.Inflate(u, 6, 6).contains(x, y)) return seat;
    }
    return -1;
  }

  /** Yakından bakma: yalnız o oyuncunun perleri büyür, gerisi kararır. Parmak kalkınca kapanır. */
  private openPeek(seat: number) {
    if (this.peek || this.pinch || this.dragging || this.dealBusy || this.overlayKind !== 'none' || this.tutorial?.infoStep()) return;
    const own = this.s.melds.filter((m) => m.owner === seat);
    if (!own.length) return;
    const melds = [...own.filter((m) => m.kind === 'cift'), ...own.filter((m) => m.kind !== 'cift')];
    const lay = this.layoutZone(ODAK.peek, melds.map((m) => m.tiles.length), -1, { scales: ODAK.peekScales });
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x03100f, 0.78).setOrigin(0).setDepth(3000).setAlpha(0);
    const c = this.add.container(0, 0).setDepth(3001);
    const d = dur(200);
    this.tweens.add({ targets: dim, alpha: 1, duration: d });
    const head = txt(this, GAME_W / 2, Math.max(34, Math.min(...lay.frames.map((f) => f.y)) - 40), seat === 0 ? 'Senin perlerin' : `${possessive(this.s.players[seat].name)} perleri`, 26, UI.cream, 900).setOrigin(0.5).setAlpha(0);
    c.add(head);
    this.tweens.add({ targets: head, alpha: 1, duration: d });
    const imgs: { img: Phaser.GameObjects.Image; id: number }[] = [];
    melds.forEach((m, i) =>
      m.tiles.forEach((t, j) => {
        const src = this.tiles.get(t.id);
        if (!src) return;
        const img = this.add.image(src.x, src.y, src.texture.key, src.frame.name).setScale(src.scaleX, src.scaleY);
        c.add(img);
        imgs.push({ img, id: t.id });
        this.tweens.add({ targets: img, x: lay.pos[i][j].x, y: lay.pos[i][j].y, scale: lay.scale, duration: d, ease: EASE.out });
      }),
    );
    haptic(HAPTIC.light);
    this.peek = { c, dim, imgs, seat };
  }

  private closePeek() {
    const pk = this.peek;
    if (!pk) return;
    this.peek = null;
    const d = dur(170);
    this.tweens.killTweensOf([pk.dim, ...pk.c.list]);
    this.tweens.add({ targets: [pk.dim, pk.c.list[0]], alpha: 0, duration: d });
    for (const { img, id } of pk.imgs) {
      const src = this.tiles.get(id);
      if (src) this.tweens.add({ targets: img, x: src.x, y: src.y, scale: src.scaleX, duration: d, ease: EASE.inOut });
    }
    this.time.delayedCall(d + 10, () => (pk.dim.destroy(), pk.c.destroy()));
  }

  private setOdak(on: boolean) {
    if (!this.yakin || on === this.odak || !this.sys.isActive()) return;
    if (on && (this.mode.vitrin || this.mode.preview || this.mode.tutorial || this.dealBusy || this.dragging || this.paused || this.overlayKind !== 'none' || !!this.introPhase || this.spilled)) return;
    if (on) {
      this.closeIstakaMenu();
      this.closeEmoteTray();
      this.odakRule = !this.ruleCollapsed;
      if (this.odakRule) this.setRuleCollapsed(true, false);
      if (!this.odakAway.length) this.odakParts();
    } else if (this.odakRule) this.setRuleCollapsed(false, true);
    this.odak = on;
    haptic(HAPTIC.light);
    this.discardHits.forEach((z, i) => z.setPosition(this.slotAnchor(i).x, this.slotAnchor(i).y));
    const at = this.slotAnchor(0);
    this.atT.setPosition(at.x, at.y + 38);
    this.tweens.killTweensOf(this.odakK);
    const d = dur(DUR.slow + 60);
    if (d) this.tweens.add({ targets: this.odakK, v: on ? 1 : 0, duration: d, ease: EASE.inOut });
    else this.odakK.v = on ? 1 : 0;
    this.sync();
  }

  /** Kenara çekilecekler. Hamle düğmeleri yalnız işe yaradıkları anda geri gelir (`use`). */
  private odakParts() {
    const add = (o: { x: number; y: number } | null | undefined, dx: number, dy: number, use?: () => boolean) => o && this.odakAway.push({ o, x: o.x, y: o.y, dx, dy, k: 0, use });
    const b = this.buttons;
    add(this.seats[1]?.root, 260, 0);
    add(this.seats[2]?.root, 0, -150);
    add(this.seats[3]?.root, -260, 0);
    for (const o of [b.scores, b.menu, this.emoteBtn, this.rulePill]) add(o, 0, -170);
    add(this.myCardBtn, 260, 0);
    for (const o of [b.group, b.lay, b.cancel, b.discard]) add(o, 340, 0, () => o.isEnabled);
    add(b.hint, 340, 0);
    add(b.sort, 340, 0);
    this.odakBack = new Button(this, 1111 + 340, BTN.rows[2], 200, BTN.h, 'Tam masa', () => this.setOdak(false), UI.slate).setDepth(80);
    this.odakAway.push({ o: this.odakBack, x: 1111 + 340, y: BTN.rows[2], dx: -340, dy: 0, k: 0 });
  }

  /** Her karede: kenara çekilme, zeminin büyümesi, beklemede olan yığınlar. */
  private stepOdak() {
    const v = this.odakK.v;
    if (this.peek && this.overlayKind !== 'none') this.closePeek();
    if (!v && !this.odak && !this.odakAway.some((a) => a.k)) return;
    for (const a of this.odakAway) {
      const want = this.odak && a.use?.() ? 0 : v;
      a.k = !a.use || motionReduced() || Math.abs(want - a.k) < 0.02 ? want : a.k + (want - a.k) * 0.25;
      a.o.x = a.x + a.dx * a.k;
      a.o.y = a.y + a.dy * a.k;
    }
    const z = 1 + (ODAK.zoom - 1) * v;
    this.bgImg.setScale(z / RENDER_SCALE).setPosition(ODAK.bg.x * v, ODAK.bg.y * v);
    this.waiting?.away(v);
    // çizimler yeni yerlerinde: geçiş bitene kadar solarak belirir
    for (const o of this.sabitMasa) o.setAlpha(1 - v);
    this.odakGfx.setAlpha(v);
    this.zoneGfx.setAlpha(this.odak ? v : 1 - v);
    this.giftTags.forEach((g) => g?.c?.setAlpha(1 - v));
  }

  /** Odakta atma yuvaları ve sıradaki oyuncunun alanı. */
  private drawOdakTable() {
    const g = this.odakGfx;
    g.clear();
    if (!this.odak) return;
    for (let i = 0; i < 4; i++) {
      const p = this.discardPos(i);
      g.lineStyle(2, 0xffffff, 0.2).strokeRoundedRect(p.x - 26, p.y - 35, 52, 66, 9);
      const z = i === 0 ? this.myZone() : this.meldZone(i, false);
      g.fillStyle(0x000000, 0.08).fillRoundedRect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0, 14);
      if (i && this.s.current === i && (this.s.phase === 'draw' || this.s.phase === 'action')) g.lineStyle(3, UI.gold, 0.75).strokeRoundedRect(z.x0, z.y0, z.x1 - z.x0, z.y1 - z.y0, 14);
    }
  }

  /** El bitti ya da oyun durdu: odak ve yakından bakma kapanır. */
  private odakAfterSync() {
    const over = this.s.phase === 'roundOver' || this.s.phase === 'gameOver';
    if (this.peek && (over || this.paused)) this.closePeek();
    if (this.odak && (over || this.paused)) this.time.delayedCall(0, () => this.setOdak(false));
  }

  private onTablePointer(x: number, y: number) {
    // son taş: ortaya (deste / atma yeri) dokunmak da yeter, sürüklemek şart değil
    if (this.lastTileFinish() && this.isCenterDrop(x, y)) {
      this.tryDiscard(this.me.hand[0].id);
      return;
    }
    // iki okey seçiliyken ortaya / atma yerine dokunmak = çift okey
    if (this.myAction && this.doubleOkeyReady() && this.selected.size === 2 && this.isCenterDrop(x, y)) {
      this.humanAct({ type: 'finishDoubleOkey' });
      return;
    }
    // §47 G6: şeride, hazırlık alanına ya da etikete dokunmak per indirmez; indirme yalnız butonla
    if (this.selected.size === 0) return;
    const hit = this.meldHits.find((h) => h.rect.contains(x, y));
    if (!hit) {
      // §33: seçimi kullanmayan yere (çuha, boş ıstaka yeri, şerit boşluğu) dokunmak seçimi bırakır —
      // tek tek ve toplu seçim. Deste, atma yeri, düğmeler ve taşlar etkileşimli: buraya gelmez, seçim durur.
      this.dropSelection();
      return;
    }
    if (!this.myAction) return;
    const sel = this.selectedSingle();
    if (sel) this.meldAction(sel.id, hit.id, x);
    else this.addGroupToMeld(this.slots.filter((x): x is number => x !== null && this.selected.has(x)), hit.id);
  }

  /** Seçili taşları bırakır (§33). Bir şey bırakıldıysa true. */
  private dropSelection(): boolean {
    if (this.selected.size === 0) return false;
    this.selected.clear();
    this.sync();
    return true;
  }

  /** Masanın ortası (deste çevresi) ya da atma yeri. */
  private isCenterDrop(x: number, y: number) {
    return Phaser.Math.Distance.Between(x, y, DECK.x, DECK.y) < 130 || Phaser.Math.Distance.Between(x, y, this.slotAnchor(0).x, this.slotAnchor(0).y) < 80;
  }

  private onDrop(id: number, x: number, y: number) {
    const slot = this.slotAt(x, y);
    if (slot === null && this.paused) return void this.sync(); // oyun durdu: yalnız ıstaka dizilir
    // son taş masanın neresine bırakılırsa bırakılsın (per, kendi alanın, orta): ortaya vurulup el biter
    if (slot === null && this.lastTileFinish() && this.isOnTable(x, y)) {
      this.tryDiscard(id);
      this.sync();
      return;
    }
    const dropped = this.tileById(id);
    const onMeld = this.meldHits.some((h) => h.rect.contains(x, y));
    if (slot !== null) {
      const from = this.slots.indexOf(id);
      const before = this.shownSlots();
      const old = [...this.slots];
      this.moveToSlot(id, slot);
      this.railMine = railAfterMove(old, this.slots, this.railMine, isRailSlot);
      this.saveManual();
      if (from !== slot) this.rackMoveCount++;
      else this.tutorial?.note('sameSlot');
      if (rackMoved(before, this.shownSlots())) sfx.tok();
    } else if (
      this.doubleOkeyReady() &&
      dropped?.joker &&
      !onMeld &&
      this.isOnTable(x, y)
    ) {
      // elde sadece iki okey: biri masaya sürüklenince ikisi birden ortaya vurulur
      if (this.myAction) this.humanAct({ type: 'finishDoubleOkey' });
      else this.siraDegil('bitir');
    } else if (
      // Atma yalnızca atma yuvasının kendisine bırakınca (bir perin üstündeyse per önceliklidir):
      // işlek taşı pere götürürken yanlışlıkla atılmasın.
      !onMeld &&
      (this.onDiscardSlot(x, y) || this.tutorial?.isikta(id, x, y) === 'at' || (this.me.hand.length === 1 && Phaser.Math.Distance.Between(x, y, DECK.x, DECK.y) < 80))
    ) {
      if (this.myAction) this.tryDiscard(id);
      else this.siraDegil('at');
    } else {
      const ders = this.tutorial?.isikta(id, x, y, this.isStageDrop(x, y));
      let hit = this.meldHits.find((h) => (typeof ders === 'number' ? h.id === ders : h.rect.contains(x, y)));
      if (hit && dropped && this.isStageDrop(x, y) && !this.groupAddOrder([dropped], hit.id).order.length) {
        // bu sırada dizilen 5'li seriye uyan taş: yerde serinin yanında beklerse işlenmiş sanılır → ıstakada kalır
        if (this.freshBlocked(hit.id, [dropped])) return this.refuseFresh([id], hit.id);
        hit = undefined;
      }
      if (hit && this.myAction) this.meldAction(id, hit.id, x);
      else if (hit) this.siraDegil('isle'); // çoklu taşla aynı (onGroupDrop)
      // öğreticinin taşı taşıma, işleme ve atma adımlarında per hazırlanmaz: taş ıstakaya döner, nereye bırakılacağı söylenir
      else if (this.tutorial?.hazirlikYok()) this.tutorial.note('wrongDrop');
      // §55 Ö4: hazırlama sıra dışında da olur (Per Ekle ve Öner gibi); yere indirme yalnız sırada (autoLay)
      else if (this.isStageDrop(x, y) && !this.dealBusy && this.ctrl.game.contract.mode !== 'eldenBitme') {
        // şeritte bir grubun üstüne bırakıldıysa o gruba, değilse eksik son gruba ya da yeni gruba
        const onGroup = this.stagedHits.find((h) => Phaser.Geom.Rectangle.Inflate(Phaser.Geom.Rectangle.Clone(h.rect), 10, 8).contains(x, y));
        const last = this.staged[this.staged.length - 1];
        const birlik = this.tutorial?.hazirGrup(id, this.staged) ?? null; // öğretici: ışıklı taşlar tek perde toplanır
        if (birlik !== null) birlik < 0 ? this.staged.push([id]) : this.addToStaged(birlik, id, x);
        else if (onGroup) this.addToStaged(onGroup.gi, id, x);
        else if (this.onNewMeldSlot(x, y)) this.staged.push([id]);
        else if (last && !this.groupValid(last.map((i) => this.tileById(i)!))) last.splice(this.leftOfStaged(this.staged.length - 1, id, x) ? 0 : last.length, 0, id);
        else this.staged.push([id]);
        // bu sırada dizilen 5'li serinin devamıysa yeni per sayıldığı söylenir (serinin hemen yanında durur)
        if (dropped && this.staged[this.staged.length - 1]?.join() === String(id) && this.s.melds.some((m) => this.freshBlocked(m.id, [dropped])))
          showNotice(this, 'info', `${tasIsareti(dropped)} yeni per için hazırlandı · seriye sonraki sıranda işleyebilirsin`, { place: 'table' });
        this.selected.delete(id);
        this.autoLay();
      } else this.tutorial?.note('wrongDrop');
    }
    this.sync();
  }

  /** Taşlar bu sırada dizdiğim 5'li seriye uyuyor: o sırada işlenemez (§21). */
  private freshBlocked(meldId: number, tiles: readonly Tile[]): boolean {
    const m = this.s.melds.find((x) => x.id === meldId);
    return !!m && this.myAction && blockedByFresh(m, !!this.s.laidThisTurn?.includes(m.id), tiles);
  }

  /** Taş ıstakaya döner, neden işlenmediği yazar. */
  private refuseFresh(ids: number[], meldId: number) {
    this.showError('Bu seriyi bu sırada dizdin, sonraki sıranda işleyebilirsin.', { tiles: ids, meld: meldId });
    this.sync();
  }

  /** Hazırlanan bir gruba taş ekler; grup tek biçimde perlere ayrılıyorsa (ör. 6'lı seri → 3 + 3) ayırır. */
  private addToStaged(gi: number, id: number, x: number) {
    const ids = this.leftOfStaged(gi, id, x) ? [id, ...this.staged[gi]] : [...this.staged[gi], id];
    const tiles = ids.map((i) => this.tileById(i)).filter((t): t is Tile => !!t);
    const split = tiles.length >= 6 && asSeri(tiles) && !this.groupValid(tiles) ? splitStage(tiles, this.ctrl.game.contract, this.me.opened) : null;
    this.staged.splice(gi, 1, ...(split ? split.map((g) => this.solverOrder(g)) : [ids]));
  }

  /** Okey, hazırlanan grubun sol yarısına mı bırakıldı (öyleyse başa eklenir: okey · 9 · 10 = 8-9-10). */
  private leftOfStaged(gi: number, id: number, x: number): boolean {
    const rect = this.stagedHits.find((h) => h.gi === gi)?.rect;
    return !!rect && !!this.tileById(id)?.joker && x < rect.centerX;
  }

  /** Oyunun kendi bulduğu grup (Öner, otomatik bölme): okey oyuncunun koyduğu yerde değil, her zamanki yerinde (uçtaysa sonda). */
  private solverOrder(g: Tile[]): number[] {
    return displayOrder(g, ciftHand(this.ctrl.game.contract)).map((t) => t.id);
  }

  /** Atma yuvasının dikdörtgeni (52×66) + küçük pay: sadece buraya bırakılan taş atılır. */
  private onDiscardSlot(x: number, y: number) {
    const p = this.slotAnchor(0);
    return Math.abs(x - p.x) <= 36 && Math.abs(y - p.y) <= 44;
  }

  /** Seçili birden çok taş birlikte bırakıldı: ıstakada blok halinde taşınır, kendi alanında per olur, pere işlenir. */
  private onGroupDrop(ids: number[], lead: number, x: number, y: number) {
    const slot = this.slotAt(x, y);
    if (slot === null && this.paused) return void this.sync();
    let hit = this.meldHits.find((h) => h.rect.contains(x, y));
    const tiles = ids.map((id) => this.tileById(id)).filter((t): t is Tile => !!t);
    let ask = false;
    if (hit && slot === null) {
      // taşlar kendi başına per ise (ör. okey-okey-4) kendi alanımda her zaman yeni per olur, işlenmez
      const fits = this.groupAddOrder(tiles, hit.id).order.length;
      const todo = meldDropIntent({
        valid: !this.tutorial && this.groupValid(tiles),
        mine: this.isStageDrop(x, y),
        fits,
        full: !fits && this.freshBlocked(hit.id, tiles),
        canAdd: this.myAction && this.ctrl.game.canAddToMelds(0),
      });
      if (todo === 'dolu') return this.refuseFresh(ids, hit.id);
      if (todo === 'per') hit = undefined;
      ask = todo === 'sor';
    }
    if (slot !== null) {
      const before = this.shownSlots();
      const old = [...this.slots];
      this.placeBlock(ids, slot, lead);
      this.railMine = railAfterMove(old, this.slots, this.railMine, isRailSlot);
      this.saveManual();
      this.tutorial?.note('groupMove');
      if (rackMoved(before, this.shownSlots())) sfx.tok();
    } else if (this.doubleOkeyReady() && ids.length === 2 && tiles.every((t) => t.joker) && !hit && this.isOnTable(x, y)) {
      if (this.myAction) this.humanAct({ type: 'finishDoubleOkey' });
      else this.siraDegil('bitir');
    } else if (hit && ask) {
      this.askNewOrAdd(ids, tiles, hit.id);
    } else if (hit) {
      if (this.myAction) this.addGroupToMeld(ids, hit.id);
      else this.siraDegil('isle');
    } else if (this.isStageDrop(x, y) && this.ctrl.game.contract.mode === 'eldenBitme') {
      this.showError("Elden Bitme'de yere taş dizilmez · elin hazır olunca Elden Bit'e bas.");
    } else if (this.isStageDrop(x, y)) {
      // §55 Ö4: sıra dışında da hazırlanır ("Per Ekle" gibi); yere indirme yalnız sırada (autoLay)
      if (!this.dealBusy) {
        this.stageDropped(ids);
      } else this.showError('Dağıtma bitince dizebilirsin.');
    } else if (this.onDiscardSlot(x, y)) {
      this.showError('Bir seferde tek taş atılır.', { tiles: ids });
    } else this.tutorial?.note('wrongDrop');
    this.sync();
  }

  /** Bırakılan taşlar yeni per olarak hazırlanır. */
  private stageDropped(ids: number[]) {
    this.stageAndCalm(ids);
    this.selected.clear();
    sfx.tok();
    this.autoLay();
  }

  /** Kendi başına per olan taşlar başkasının perine bırakıldı: hangisi istendiği sorulur (işlemek geri alınamaz). */
  private askNewOrAdd(ids: number[], tiles: Tile[], meldId: number) {
    const { order } = this.groupAddOrder(tiles, meldId);
    const joker = order.find((t) => t.joker);
    const lines = [`Bu ${tiles.length} taş kendi başına bir per oluyor.`];
    if (order.length < tiles.length) lines.push(`Pere işlersen yalnız ${order.length} taş gider, kalanı elinde kalır.`);
    if (joker) {
      const info = this.okeyPlacement(meldId, joker);
      lines.push(info?.name && !info.locked ? `Okey ${info.name} yerine geçer; o taşı olan okeyi alabilir.` : 'Okey orada kilitli kalır: kimse alamaz.');
      lines.push(...this.okeyFinishNote());
    }
    this.askConfirm('YENİ PER Mİ, İŞLEME Mİ?', lines.join('\n'), [
      { label: 'Yeni per aç', color: UI.green, ic: 'plus', onTap: () => {
        this.stageDropped(ids);
        this.sync();
      } },
      { label: 'Pere işle', color: UI.amber, ic: 'check', onTap: () => this.addGroupToMeld(ids, meldId, true) },
      { label: 'Vazgeç', color: UI.slate, ic: 'close', onTap: () => this.sync() },
    ]);
  }

  private isOnTable(x: number, y: number) {
    if (this.odak) return y <= RACK.board.y;
    return x >= TABLE.x && x <= TABLE.x + TABLE.w && y >= TABLE.y && y <= TABLE.y + TABLE.h + 20;
  }

  /**
   * Seçili taş bloğunu ıstakada bırakılan yere koyar (N13, kullanıcı kararı A "araya girsin"): blok bölünmez,
   * öndeki taş bırakılan sütuna gelir; o sıradaki taşlar en az kayarak yer açar; sırada yer yoksa uçtaki taş öbür
   * sıraya geçer (rackBlock.insertBlock). §69 geniş elde (15'ten çok sütun) aynı kural geniş sıralarla.
   */
  private placeBlock(ids: number[], slot: number, lead: number) {
    const cols = this.cols();
    const set = new Set(ids);
    this.slots = this.slots.map((x) => (x !== null && set.has(x) ? null : x));
    const usable = this.stepOpen ? RACK.rows + 1 : RACK.rows;
    const rows = Array.from({ length: usable }, (_, r) => this.rowSlotList(r, Math.max(cols, RACK.cols)));
    const rc = slotRC(slot);
    const row = Math.min(rc.row, usable - 1);
    insertBlock(this.slots, rows, row, rc.col, lead, ids);
    if (cols > RACK.cols) this.normSlots();
  }

  /**
   * Taşların bir pere hangi sırayla işlenebileceği ve artakalanlar (N22, N43). Sıralamayı çekirdek yapar
   * (Game.planLayoff): okey değişimi ile eklemeyi doğru sırada birleştirir, seçim sırasından bağımsızdır.
   * Ör. "mavi 12 – siyah 12 – okey" kütüne kırmızı 12 + sarı 12: biri eklenir, öbürü okeyin yerine geçer.
   * swaps: okeyle yer değiştirecek taşların kimlikleri · ends: eklemede taşın gideceği uç.
   */
  private groupAddOrder(tiles: Tile[], meldId: number): { order: Tile[]; rest: Tile[]; swaps: Set<number>; ends: Map<number, AddPosition> } {
    const swaps = new Set<number>();
    const ends = new Map<number, AddPosition>();
    const plan = this.ctrl.game.planLayoff(0, tiles.map((t) => t.id), meldId);
    if (!plan) return { order: [], rest: tiles, swaps, ends };
    for (const st of plan.steps) {
      if (st.kind === 'swap') swaps.add(st.tile.id);
      else if (st.at) ends.set(st.tile.id, st.at);
    }
    return { order: plan.steps.map((st) => st.tile), rest: plan.rest, swaps, ends };
  }

  /**
   * İşlenemeyen taşlar için açıklama (N43): hangi taş, neden. Tek taşsa nedeni; çoksa ilk taşın nedeni + kaç taş daha.
   * Per işlendikten SONRAKİ hâline göre sorulur (ör. küt dolduysa "küt dolu").
   */
  private groupRefusal(rest: Tile[], meldId: number): string | null {
    const m = this.s.melds.find((x) => x.id === meldId);
    if (!m || !rest.length) return null;
    const why0 = this.ctrl.game.layoffRefusalMsg(rest[0], m);
    const why = why0 ? isaretle(why0.parts) : `${tasIsareti(rest[0])} bu pere bu taşlarla birlikte işlenemedi.`;
    return rest.length === 1 ? `${why} Elinde kaldı.` : `${why} ${rest.length - 1} taş daha uymadı; elinde kaldılar.`;
  }

  /** Birden çok taşı aynı pere işler; uygun sırayı önceden hesaplar. */
  private addGroupToMeld(ids: number[], meldId: number, okeyConfirmed = false) {
    if (!this.ctrl.game.canAddToMelds(0)) {
      this.showError(this.me.opened ? 'Kuralı bu sırada açtın, işleme sonraki sırada.' : 'İşlemek için önce kuralı açmalısın.');
      return;
    }
    const { order, rest, swaps, ends } = this.groupAddOrder(ids.map((id) => this.tileById(id)).filter((t): t is Tile => !!t), meldId);
    if (ids.length === 1 || !order.length) {
      // tek taşsa okey alma da olabilir
      if (ids.length === 1) return this.meldAction(ids[0], meldId);
      this.showError(this.groupRefusal(ids.map((id) => this.tileById(id)).filter((t): t is Tile => !!t), meldId) ?? 'Bu taşlar bu pere işlenemez.', { tiles: ids, meld: meldId });
      return;
    }
    if (this.tutorial && order.some((t) => t.joker)) {
      // okeyle bitiş örneği: okey elde tutulmalı (pencere). Temel öğretici: okeyli grup kendi başına
      // geçerli bir perse yeni per olarak hazırlanır; değilse pencere açmadan kısa yönlendirme (§26 A4).
      if (this.tutorial.stage === 'okey') return this.tutorialOkeyHold();
      const tiles = ids.map((id) => this.tileById(id)).filter((t): t is Tile => !!t);
      if (tiles.length >= 3 && this.groupValid(tiles)) {
        this.stageGroup(ids);
        this.selected.clear();
        sfx.tok();
        this.autoLay();
        this.sync();
        return;
      }
      this.showError(this.tutorial.okeyHint());
      return;
    }
    // grupta okey varsa önce sor
    if (!okeyConfirmed && !this.tutorial && order.some((t) => t.joker)) {
      this.confirmOkeyAdd(meldId, order.find((t) => t.joker)!, () => this.addGroupToMeld(ids, meldId, true));
      return;
    }
    let failed = false;
    for (const t of order) {
      const action: Action = swaps.has(t.id) ? { type: 'swapJoker', tileId: t.id, meldId } : { type: 'addToMeld', tileId: t.id, meldId, at: ends.get(t.id) };
      const err = this.tutorial?.guard(action) ?? this.ctrl.act(action);
      if (err) {
        // örn. §31: aynı uca bu sırada üçüncü taş — hata görünür kalsın, aşağıda silinmesin
        this.showError(err, { tiles: [t.id], meld: meldId });
        failed = true;
        break;
      }
      this.beklet(action);
      this.selected.delete(t.id);
    }
    if (failed) {
      /* hata zaten gösterildi */
    } else if (rest.length) this.showError(this.groupRefusal(rest, meldId) ?? `${rest.length} taş bu pere uymadı, elinde kaldı.`, { tiles: rest.map((t) => t.id) });
    else hideNotice(this);
    this.sync();
  }

  private inZone(z: Zone, x: number, y: number) {
    return x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1;
  }

  private tileById(id: number): Tile | undefined {
    return this.me.hand.find((t) => t.id === id);
  }

  private selectedSingle(): Tile | null {
    if (this.selected.size !== 1) return null;
    return this.tileById([...this.selected][0]) ?? null;
  }

  /**
   * Sürükle-bırak kısayolu: kendi alanına bırakılan perler geçerli ve şu an yere inebiliyorsa
   * butona basmadan hemen iner (kuralı açar ya da per dizer). Eksikse hazırlıkta bekler
   * (ör. 4'lü Küt + 4'lü Seri'de ikinci per bırakılınca açılır). Butonlu yol aynen geçerli.
   */
  private autoLay() {
    if (!this.myAction || !this.staged.length) return;
    const c = this.ctrl.game.contract;
    const me = this.me;
    if (me.openedThisTurn || c.mode === 'eldenBitme') return; // elden bitme: tüm el tek seferde, butonla
    // §43: el açıldıktan sonra geçerli per de yerde, altın alanda bekler; yalnız butonla iner (§47 G8)
    if (me.opened) return;
    if (this.tutorial?.stageOnly()) return; // öğreticinin gösterim bölümü: perler kendi alanında kalır
    if (c.mode === 'ciftEli' && !me.opened) return; // çift eli açılışı butonla (kaç çiftle açacağın senin seçimin)
    const groups = this.staged.map((g) => g.map((id) => this.tileById(id)).filter((t): t is Tile => !!t));
    const ok = me.opened ? groups.every((g) => this.groupValid(g)) : groups.length === c.reqs.length && !!matchContract(groups, c.reqs);
    if (ok) this.layStaged();
  }

  /** Seçili taşlar birlikte taşınırken / hazırlanırken: seri küçükten büyüğe, küt renk sırasıyla (pickOrder). */
  private selectedInOrder(): number[] {
    const tiles = this.slots.filter((x): x is number => x !== null && this.selected.has(x)).map((id) => this.tileById(id));
    return pickOrder(
      tiles.filter((t): t is Tile => !!t),
      stagePairs(this.ctrl.game.contract, this.me.opened),
    ).map((t) => t.id);
  }

  private stageSelected() {
    if (this.selected.size < 1 || this.ctrl.game.contract.mode === 'eldenBitme') return;
    this.stageAndCalm(this.selectedInOrder());
    this.selected.clear();
    this.sync();
  }

  /**
   * Birlikte hazırlanan taşlar: tek per olarak geçersizse ve perlere tek ve kesin bir şekilde
   * bölünebiliyorsa ayrı perler olarak hazırlanır (ör. iki 4'lü küt). Belirsizse tahmin etmez.
   */
  private stageGroup(ids: number[]): boolean {
    const tiles = ids.map((id) => this.tileById(id)).filter((t): t is Tile => !!t);
    const valid = this.groupValid(tiles);
    if (tiles.length >= 4 && !valid) {
      const c = this.ctrl.game.contract;
      const split = splitStage(tiles, c, this.me.opened);
      if (split) {
        for (const g of split) this.staged.push(this.solverOrder(g));
        return true;
      }
      if (c.custom && !this.me.opened && asSeri(tiles)) this.showError(`Kuralda ${tiles.length} taşlık seri yok: ${tightName(c)}.`);
      else if (tiles.length > MAX_SERI_LAY && asSeri(tiles)) this.showError(`Seri en fazla ${MAX_SERI_LAY} taş: 5'li + 3'lü gibi ikiye böl (perleri ayrı ayrı bırak).`);
      else if (tiles.length >= 6) this.showError('Taşlar tek ve kesin bir şekilde perlere ayrılamadı: perleri ayrı ayrı bırak.');
    }
    this.staged.push(ids);
    return valid;
  }

  /** Hazırla; hazırlanan geçerli bir perse (ve hazırlık yeni bir uyarı doğurmadıysa) eski uyarı kapanır: hazır perlerin altını örtmesin. */
  private stageAndCalm(ids: number[]) {
    const once = this.uyariSayisi;
    const gecerli = this.stageGroup(ids);
    if (hazirlikUyariyiKapatir({ gecerli, uyardi: this.uyariSayisi !== once })) hideNotice(this);
  }

  /**
   * Elden Bitme: yere dizme yok; el tek seferde biter. Elin perlere bölünüşü otomatik bulunur ve
   * her zaman 1 taş ortaya vurulur: seçili tek taş varsa o, yoksa okey (okeyle bitiş ×2), yoksa artan taş.
   */
  private eldenPartition(): { melds: Tile[][]; leftover: Tile } | null {
    const hand = this.me.hand;
    const key = hand.map((t) => t.id).sort((a, b) => a - b).join(',') + '|' + (this.selectedSingle()?.id ?? '');
    if (this.eldenCache?.key === key) return this.eldenCache.value;
    const without = (t: Tile) => {
      const p = findFullPartition(hand.filter((x) => x !== t), 0);
      return p ? { melds: p.melds, leftover: t } : null;
    };
    const sel = this.selectedSingle();
    const joker = hand.find((t) => t.joker);
    let value = (sel && without(sel)) || (joker && without(joker)) || null;
    if (!value) {
      const p = findFullPartition(hand, 1);
      if (p?.leftovers.length === 1) value = { melds: p.melds, leftover: p.leftovers[0] };
      // el tamamen perlere bölündü: atılacak taş bırakan bir bölünüş ara
      else if (p) for (const t of hand) if ((value = without(t))) break;
    }
    this.eldenCache = { key, value };
    return value;
  }

  private eldenCache: { key: string; value: { melds: Tile[][]; leftover: Tile } | null } | null = null;

  private eldenFinish() {
    if (!this.myAction) return;
    const r = this.eldenPartition();
    if (!r) {
      this.showError('Elin henüz tek seferde bitmiyor: 1 taş dışında hepsi perlere ayrılmalı (o taş ortaya vurulur).');
      return;
    }
    this.staged = [];
    this.selected.clear();
    if (!this.humanAct({ type: 'lay', melds: r.melds.map((m) => m.map((t) => t.id)) })) return;
    this.humanAct({ type: 'discard', tileId: r.leftover.id });
  }

  private unstageAll() {
    this.staged = [];
    this.sync();
  }

  /**
   * Hazırlıktaki perler şu an yere inebiliyor mu: öyleyse etiket yeşile/altına döner ve butona basmayı
   * gösterir. Dokunuş per indirmez (§47 G6); indirme yalnız butonla.
   */
  private layReady(): boolean {
    const c = this.ctrl.game.contract;
    const me = this.me;
    if (!this.myAction || this.s.phase !== 'action' || !this.staged.length || me.openedThisTurn) return false;
    if (c.mode === 'eldenBitme' || this.tutorial?.stageOnly()) return false;
    const groups = this.staged.map((g) => g.map((id) => this.tileById(id)).filter((t): t is Tile => !!t));
    if (me.opened) return groups.every((g) => this.groupValid(g));
    if (c.mode === 'ciftEli') return groups.length === CIFT_OPEN_PAIRS && groups.every((g) => !!asCift(g));
    return groups.length === c.reqs.length && !!matchContract(groups, c.reqs);
  }

  /** Hazırlananlar henüz inemiyor: şeritte yapılacak iş (yanlış yere "Yere Koy'a bas" demesin). */
  private layWait(): string {
    const c = this.ctrl.game.contract;
    return layWaitText({
      opened: this.me.opened,
      pairs: c.mode === 'ciftEli' ? CIFT_OPEN_PAIRS : undefined,
      need: c.reqs.length,
      ok: this.staged.map((g) => this.groupValid(g.map((id) => this.tileById(id)!))),
      rule: tightName(c),
    });
  }

  /**
   * §43 (seçenek A): el açıldıktan sonra hazırlanan perler şeritte değil, doğrudan yerde, kendi per
   * alanında yerdeki perlerin hemen sağında ve aynı boyda bekler; çevrelerinde altın alan olur.
   * El açılmadan önce şerit ve bugünkü davranış aynen. Elden Bitme'de yere per dizilmez.
   */
  private floorStage(): boolean {
    return this.me.opened && this.ctrl.game.contract.mode !== 'eldenBitme';
  }

  /** Şu an yerde yeni per hazırlanabilir mi (sürüklerken "+ yeni per" yuvası bunun için çıkar). */
  private canStageOnFloor(): boolean {
    return this.floorStage() && this.myAction && this.s.phase === 'action' && !this.tutorial?.infoStep();
  }

  private onNewMeldSlot(x: number, y: number) {
    return !!this.newMeldSlot && Phaser.Geom.Rectangle.Inflate(Phaser.Geom.Rectangle.Clone(this.newMeldSlot), 8, 8).contains(x, y);
  }

  /**
   * Hazırlananları yere indirir. Tek gerçek taş + okeylerden oluşan grup hem küt hem seri olabiliyorsa (ve kural
   * ikisine de izin veriyorsa) önce sorulur; kinds: şimdiye dek seçilenler. Öğreticide sorulmaz (olağan yorum).
   */
  private layStaged(kinds: (MeldKind | null)[] = []) {
    if (!this.staged.length) return;
    const groups = this.staged.map((g) => g.map((id) => this.tileById(id)).filter((t): t is Tile => !!t));
    const gi = this.tutorial ? -1 : layKindChoices(groups, this.ctrl.game.contract, this.me.opened, kinds).findIndex((o) => o.length > 1);
    if (gi >= 0) {
      const key = this.staged.flat().join();
      this.askKind(groups[gi], (k) => {
        if (this.staged.flat().join() !== key) return this.sync(); // beklerken hazırlık değişti (süre doldu vb.)
        this.layStaged(groups.map((_, i) => (i === gi ? k : (kinds[i] ?? null))));
      });
      return;
    }
    // placed: okey oyuncunun koyduğu yanda kalır; stagedShown da aynı bayrakla çizer (görünen = inen)
    this.humanAct({ type: 'lay', melds: this.staged, placed: true, ...kindsField(groups.length, kinds) });
  }

  /** "KÜT MÜ, SERİ Mİ?": iki kart, dokunulan tür iner; Vazgeç ya da dışarı dokunmak perleri hazırlıkta bırakır. */
  private askKind(tiles: Tile[], onPick: (k: MeldKind) => void) {
    if (this.overlayKind === 'round' || this.overlayKind === 'final' || this.overlayKind === 'claim') return;
    const cx = GAME_W / 2;
    const W = 680;
    const H = 350;
    const top = GAME_H / 2 - H / 2 - 15;
    const c = this.openOverlay('confirm', W, H, true, top + H / 2);
    this.closeOnOutside(c, W, H, top + H / 2);
    c.add(header(this, cx, top, 'KÜT MÜ, SERİ Mİ?'));
    [asKut(tiles), asSeri(tiles, true)].forEach((sh, k) => {
      if (!sh) return;
      const w = 296;
      const h = 190;
      const x = cx + (k ? 160 : -160);
      const y = top + 50;
      const g = this.add.graphics();
      g.fillStyle(0x06191b, 0.75);
      g.fillRoundedRect(x - w / 2, y, w, h, 18);
      g.lineStyle(3, UI.gold, 0.9);
      g.strokeRoundedRect(x - w / 2, y, w, h, 18);
      c.add(g);
      const n = sh.tiles.length;
      const step = n > 3 ? 66 : 78;
      const sc = n > 3 ? 0.6 : 0.7;
      sh.tiles.forEach((t, i) => c.add(this.add.image(x + (i - (n - 1) / 2) * step, y + 74, tileKey(t)).setScale(sc)));
      c.add(txt(this, x, y + 138, kindTitle(sh), 25, UI.goldHex, 900).setOrigin(0.5, 0));
      const z = this.add.zone(x, y + h / 2, w, h).setInteractive({ useHandCursor: true });
      pressable(z, () => {
        sfx.select();
        this.closeOverlay();
        onPick(sh.kind);
      });
      c.add(z);
    });
    c.add(new Button(this, cx, top + H - 52, 200, 56, 'Vazgeç', () => this.closeOverlay(), UI.slate, 19));
    haptic(HAPTIC.medium);
  }

  /** Yazısı daha önce görülen perler: yazı, per yerine kayarken değil oturunca belirir (yalnız ilk çizimde). */
  private notedMelds = new Set<number>();

  /** Belirsiz perin altındaki küçük "seri" / "küt" yazısı (taşların alt dudağına biner, yazılara değmez). */
  private drawKindNote(m: Meld, pos: { x: number; y: number }[], scale: number) {
    const note = kindNote(m);
    if (!note) return;
    const { font, h, over } = kindNoteSize(scale);
    const x = (pos[0].x + pos[pos.length - 1].x) / 2;
    const y = pos[0].y + (TILE_H * scale) / 2 - over + h / 2;
    const t = txt(this, x, y - 1, note, font, UI.cream, 900).setOrigin(0.5);
    const w = t.width + 14;
    const g = this.add.graphics();
    g.fillStyle(0x0b2a2e, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, h / 2);
    this.jokerMarks.add([g, t]);
    if (this.notedMelds.has(m.id)) return;
    this.notedMelds.add(m.id);
    for (const o of [g, t]) this.tweens.add({ targets: o.setAlpha(0), alpha: 1, delay: dur(260), duration: dur(160) });
  }

  /** Belirsiz per olan alanda perler, altlarındaki yazı alandan (bende sarı şeritten) taşmayacak kadar yukarı kayar. */
  private liftForNotes(lay: { scale: number; pos: { x: number; y: number }[][]; frames: Rect[] }, melds: Meld[], zone: Zone) {
    const { h, over } = kindNoteSize(lay.scale);
    const low = Math.max(-Infinity, ...melds.map((m, i) => (kindNote(m) ? lay.pos[i][0].y + (TILE_H * lay.scale) / 2 - over + h : -Infinity)));
    const limit = zone === MELD_ZONES[0] ? STATUS.y - 25 : zone.y1;
    const up = Math.min(low - limit, Math.min(...lay.frames.map((f) => f.y)) - zone.y0);
    if (!(up > 0)) return;
    lay.pos.forEach((row) => row.forEach((p) => (p.y -= up)));
    lay.frames.forEach((f) => (f.y -= up));
  }

  private discardSelected() {
    // Son taşta seçim gerekmez: "Bitir!" o taşı ortaya vurur.
    if (this.doubleOkeyReady()) return this.humanAct({ type: 'finishDoubleOkey' });
    if (this.me.hand.length === 1) return this.tryDiscard(this.me.hand[0].id);
    if (this.selected.size !== 1) return;
    this.tryDiscard([...this.selected][0]);
  }

  /** Elde sadece iki okey kaldı mı (ikisi birden ortaya vurulabilir: çift okey). */
  private doubleOkeyReady() {
    const h = this.me.hand;
    return this.me.opened && h.length === 2 && h.every((t) => t.joker);
  }

  /**
   * Küçük onay penceresi (geri alınamayan hamlelerden önce). Butonlar soldan sağa;
   * ilki önerilen eylem. Arkadaki masaya dokunmak "Vazgeç" sayılır.
   */
  private askConfirm(title: string, body: string, buttons: { label: string; color: number; ic?: IconName; onTap: () => void }[]) {
    if (this.overlayKind === 'round' || this.overlayKind === 'final' || this.overlayKind === 'claim') return;
    const cx = GAME_W / 2;
    const W = Math.max(560, buttons.length * 200 + 40);
    // gövde metnine göre yükseklik (uzun uyarılar sığsın)
    const bodyT = new TasliYazi(this, cx, 0, body, { size: 19, color: UI.cream, weight: 800, kat: 1.35, maxW: W - 60, lineSpacing: 4, align: 'center' }).setOrigin(0.5, 0);
    const H = Math.max(250, 150 + bodyT.height);
    const top = GAME_H / 2 - H / 2 - 30;
    const c = this.openOverlay('confirm', W, H, true, top + H / 2);
    this.closeOnOutside(c, W, H, top + H / 2);
    c.add(header(this, cx, top, title, UI.gold));
    c.add(bodyT.setY(top + 44));
    const bw = Math.min(220, (W - 40) / buttons.length - 14);
    buttons.forEach((b, i) => {
      const x = cx + (i - (buttons.length - 1) / 2) * (bw + 14);
      const btn = new Button(this, x, top + H - 53, bw, 58, b.label, // N41: alt kenara 24 px
      () => {
        this.closeOverlay();
        b.onTap();
      }, b.color, 19);
      if (b.ic) btn.setIcon(icon(b.ic), 24);
      c.add(btn);
    });
    haptic(HAPTIC.medium);
  }

  /** Okey bu serinin iki ucuna da gidebiliyor mu (başa ve sona)? */
  private okeyBothEnds(meldId: number): boolean {
    const m = this.s.melds.find((x) => x.id === meldId);
    return !!m && m.kind === 'seri' && m.value > 1 && seriEnd(m) < 13;
  }

  /**
   * Okeyi yerleştirme: seri ekranın ortasında büyütülür, iki uçta "okey buraya" yuvaları;
   * oyuncu birini seçip "Buraya İşle" ile onaylar (okey istenen yere gitsin).
   */
  private showOkeyPlacer(meldId: number, joker: Tile, onYes: (at: 'start' | 'end') => void) {
    const m = this.s.melds.find((x) => x.id === meldId);
    if (!m || this.overlayKind === 'round' || this.overlayKind === 'final' || this.overlayKind === 'claim') return;
    const cx = GAME_W / 2;
    const W = 940;
    const H = 400;
    const top = GAME_H / 2 - H / 2 - 30;
    const c = this.openOverlay('confirm', W, H, true, top + H / 2);
    this.closeOnOutside(c, W, H, top + H / 2);
    c.add(header(this, cx, top, 'OKEYİ NEREYE İŞLEYELİM?'));
    const sc = 0.62;
    const step = 66;
    const n = m.tiles.length + 2;
    const y = top + 132;
    const x0 = cx - ((n - 1) * step) / 2;
    m.tiles.forEach((t, i) => c.add(this.add.image(x0 + (i + 1) * step, y, tileKey(t)).setScale(sc)));
    const startName = tasIsareti({ id: -1, color: m.color, value: m.value - 1, joker: false });
    const endName = tasIsareti({ id: -1, color: m.color, value: seriEnd(m) + 1, joker: false });
    let at: 'start' | 'end' | null = null;
    const ghosts: Phaser.GameObjects.Image[] = [];
    const frames = this.add.graphics();
    c.add(frames);
    const info = new TasliYazi(this, cx, y + 92, 'Okeyin gideceği ucu seç', { size: 17, color: UI.cream, weight: 800, kat: 1.35, maxW: W - 60, align: 'center' }).setOrigin(0.5, 0);
    c.add(info);
    const ok = new Button(this, cx + 120, top + H - 54, 230, 60, 'Buraya İşle', () => {
      if (!at) return;
      this.closeOverlay();
      onYes(at);
    }, UI.amber, 19).setIcon(icon('check'), 22);
    ok.setEnabled(false);
    const paint = () => {
      frames.clear();
      (['start', 'end'] as const).forEach((side, k) => {
        const gx = k === 0 ? x0 : x0 + (n - 1) * step;
        const chosen = at === side;
        frames.lineStyle(chosen ? 4 : 2, chosen ? UI.gold : 0xffffff, chosen ? 1 : 0.5);
        frames.strokeRoundedRect(gx - 38, y - 50, 76, 100, 14);
        ghosts[k]?.setAlpha(chosen ? 1 : 0.35);
      });
      if (at) {
        const pl = this.okeyPlacement(meldId, joker, at);
        const where = at === 'start' ? startName : endName;
        info.setText(
          `Okey ${where} yerine geçecek.` +
            (pl?.locked ? '\nİki kopyası da açıkta: kilitli, kimse alamaz.' : '\nO taş başka birindeyse okeyi alabilir.'),
        );
        ok.setEnabled(true);
      }
    };
    (['start', 'end'] as const).forEach((side, k) => {
      const gx = k === 0 ? x0 : x0 + (n - 1) * step;
      const img = this.add.image(gx, y, tileKey(joker)).setScale(sc).setAlpha(0.35);
      ghosts.push(img);
      c.add(img);
      c.add(new TasliYazi(this, gx, y + 52, k === 0 ? `← ${startName}` : `${endName} →`, { size: 13, color: UI.muted, weight: 900, kat: 1.7, maxW: 90 }).setOrigin(0.5, 0));
      const z = this.add.zone(gx, y, 76, 96).setInteractive({ useHandCursor: true });
      pressable(z, () => {
        at = side;
        sfx.select();
        paint();
      });
      c.add(z);
    });
    c.add([ok, new Button(this, cx - 130, top + H - 54, 200, 60, 'Vazgeç', () => this.closeOverlay(), UI.slate, 19)]);
    paint();
    haptic(HAPTIC.medium);
  }

  /**
   * Okey bu pere işlenirse alınabilir mi? Okeyin yerini tutacağı taş hesaplanır:
   * 3'lü kütte (renk belirsiz) ya da o taşın iki kopyası da açıktaysa (yerde, atılmış, sende) kilitli.
   */
  private okeyPlacement(meldId: number, joker: Tile, at?: 'start' | 'end'): { locked: boolean; name: string | null } | null {
    const m = this.s.melds.find((x) => x.id === meldId);
    if (!m) return null;
    const next = withTile(m, joker, at);
    if (!next) return null;
    const idx = next.tiles.findIndex((t) => t.id === joker.id);
    const slot = jokerSlots(next).find((sl) => sl.index === idx);
    if (!slot) return { locked: true, name: null };
    const color = slot.colors[0];
    const same = (t: Tile) => !t.joker && t.color === color && t.value === slot.value;
    const visible =
      this.s.melds.reduce((n, mm) => n + mm.tiles.filter(same).length, 0) +
      this.s.players.reduce((n, p) => n + p.discards.filter(same).length, 0) +
      this.me.hand.filter(same).length;
    return { locked: visible >= 2, name: tasIsareti({ id: -1, color, value: slot.value, joker: false }) };
  }

  /**
   * Öğreticide okey işlenmez: okeyle bitmeye çalışıyoruz. Hamle yapılmaz, nedeni anlatılır,
   * okey ıstakaya döner (senaryo kilitlenmesin).
   */
  private tutorialOkeyHold() {
    const okeyStage = this.tutorial?.stage === 'okey';
    sfx.error();
    this.askConfirm(
      'OKEYİ ELDE TUT',
      okeyStage
        ? 'Bu örnekte okeyle bitmeye çalışıyoruz:\nson taşın okey olursa el ×2 sayılır.\nOkeyi pere işlersen bu şansı kaybedersin;\nokey elde dururken onu işlemek önerilmez.'
        : 'Okey her taşın yerine geçer; elde çok değerli.\nAz sonra {s12} ve {s13} ile seri yapacağız;\nokeyi şimdi bir pere işlersen elin zayıflar.',
      [{ label: 'Okeyi elde tut', color: UI.green, ic: 'check', onTap: () => this.sync() }],
    );
    this.sync();
  }

  /** Bu oyunda "okeyle bitme ihtimalini kaybedersin" notu gösterildi mi (oyun başına bir kez). */
  private okeyFinishNoted = false;

  /** Okeyi yerdeki bir pere işlemeden önce sor (yanlışlıkla işlemek geri alınamaz). */
  private confirmOkeyAdd(meldId: number, joker: Tile, onYes: () => void, at?: 'start' | 'end') {
    const info = this.okeyPlacement(meldId, joker, at);
    const lines = ['Okeyi bu pere işlemek istediğine emin misin?'];
    if (info?.locked) lines.push(info.name ? `Okey ${info.name} yerine kilitli iniyor: iki kopyası da açıkta, kimse alamaz.` : 'Okey bu perde kilitli kalır: kimse alamaz.');
    else if (info?.name) lines.push(`Okey burada ${info.name} yerine geçecek; o taş başka birindeyse okeyi alabilir.\nİstersen okeyi başka bir yere koyabilirsin.`);
    lines.push(...this.okeyFinishNote());
    this.askConfirm('OKEYİ İŞLE?', lines.join('\n'), [
      { label: 'İşle', color: UI.amber, ic: 'check', onTap: onYes },
      { label: 'Vazgeç', color: UI.slate, ic: 'close', onTap: () => this.sync() },
    ]);
  }

  /** Elde tek okey varken işlemek okeyle bitme şansını bitirir: oyun başına bir kez söylenir. */
  private okeyFinishNote(): string[] {
    if (this.okeyFinishNoted || this.me.hand.filter((t) => t.joker).length !== 1) return [];
    this.okeyFinishNoted = true;
    return ['Okeyi işlersen okeyle bitme (×2) ihtimalini kaybedersin.'];
  }

  /** İşlek taş atılmadan önce bir kez uyarır (atarsa +50 ceza). */
  private tryDiscard(id: number, skipStagedCheck = false) {
    const t = this.tileById(id);
    // Dizilip yere inmemiş per varken taş atmak: "açtım sandım" hatası → sor
    if (!skipStagedCheck && this.staged.length && this.me.hand.length > 1 && this.myAction && !this.tutorial?.stageOnly()) {
      const c = this.ctrl.game.contract;
      const opened = this.me.opened;
      const groups = this.staged.map((g) => g.map((i) => this.tileById(i)).filter((x): x is Tile => !!x));
      const canLay =
        !this.me.openedThisTurn &&
        (c.mode !== 'normal' || (opened ? groups.every((g) => this.groupValid(g)) : groups.length === c.reqs.length && !!matchContract(groups, c.reqs)));
      const buttons: { label: string; color: number; ic?: IconName; onTap: () => void }[] = [];
      if (canLay) buttons.push({ label: opened ? 'Yere Koy' : 'Kuralı Aç', color: UI.green, ic: 'check', onTap: () => this.layStaged() });
      buttons.push({ label: 'Yine de at', color: UI.red, onTap: () => this.tryDiscard(id, true) });
      buttons.push({ label: 'Vazgeç', color: UI.slate, onTap: () => this.sync() });
      this.askConfirm(
        opened ? 'PERLER YERE İNMEDİ' : 'HENÜZ AÇMADIN',
        opened
          ? 'Kendi alanına dizdiğin perler henüz yere inmedi.\nİnmeleri için önce "Yere Koy"a bas.'
          : 'Kural açılmadı! Dizdiğin taşlar henüz yere inmedi.\nAçmak için önce "Kuralı Aç"a bas.',
        buttons,
      );
      return;
    }
    // Son taş her zaman ortaya vurulup biter (işlek uyarısı yok).
    if (this.assist && t && this.me.hand.length > 1 && this.ctrl.game.isIslek(t) && this.islekConfirm !== id) {
      this.islekConfirm = id;
      this.showError(`İşlek taş! Atarsan geri gelir + ortadan 1 taş, +${ISLEK_PENALTY} ceza, sıra geçer · yine de atmak için tekrar at`);
      return;
    }
    this.islekConfirm = -1;
    this.humanAct({ type: 'discard', tileId: id }, { tiles: [id] });
  }

  /**
   * Taşı pere ver: okeyin yerine geçiyorsa okeyi al, değilse işle. x: bırakılan/dokunulan nokta —
   * okey bir serinin iki ucuna da gidebiliyorsa perin sol yarısı başa, sağ yarısı sona işler.
   */
  private meldAction(tileId: number, meldId: number, x?: number) {
    const t = this.tileById(tileId);
    // son taş pere işlenmez: ortaya vurulup el biter (okeyse okeyle bitiş ×2 kaybolmasın)
    if (this.lastTileFinish()) return this.tryDiscard(tileId);
    if (t?.joker && this.tutorial) return this.tutorial.stage === 'okey' ? this.tutorialOkeyHold() : this.showError(this.tutorial.okeyHint());
    const m = this.s.melds.find((mm) => mm.id === meldId);
    const hit = this.meldHits.find((h) => h.id === meldId);
    const at: 'start' | 'end' | undefined = t?.joker && hit && x !== undefined ? (x < hit.rect.centerX ? 'start' : 'end') : undefined;
    const target: ErrTarget = { tiles: [tileId], meld: meldId };
    if (t && m && jokerSwapIndex(m, t) !== null) this.humanAct({ type: 'swapJoker', tileId, meldId }, target);
    else if (t?.joker && !this.tutorial && this.myAction && this.ctrl.game.canAddToMelds(0)) {
      if (this.okeyBothEnds(meldId)) this.showOkeyPlacer(meldId, t, (side) => this.humanAct({ type: 'addToMeld', tileId, meldId, at: side }, target));
      else this.confirmOkeyAdd(meldId, t, () => this.humanAct({ type: 'addToMeld', tileId, meldId, at }, target), at);
    }
    else this.humanAct({ type: 'addToMeld', tileId, meldId, at }, target);
  }

  /**
   * Istaka menüsü: butonun üstünde açılan küçük liste. "Kendi dizilimim" oyuncunun elle
   * sürükleyerek yaptığı son düzendir; otomatik dizmeler o kaydı bozmaz.
   */
  private toggleIstakaMenu() {
    if (this.istakaMenu) return this.closeIstakaMenu();
    const b = this.buttons.sort;
    const W = 236;
    const rowH = 52;
    const items: { key: IstakaRow; label: string; ic: IconName; on: boolean; enabled: boolean; run: () => void }[] = [
      {
        key: 'own',
        label: 'Kendi dizilimim',
        ic: 'user',
        on: false,
        enabled: true,
        run: () =>
          this.manualSlots
            ? this.restoreManual()
            : this.showError('Henüz elle dizmedin: taşları sürükleyip kendi düzenini yap, burada saklanır.'),
      },
      { key: 'seri', label: 'Seri diz', ic: 'list', on: this.sortBy === 'seri', enabled: true, run: () => this.autoSort('seri') },
      { key: 'kut', label: 'Küt diz', ic: 'list', on: this.sortBy === 'kut', enabled: true, run: () => this.autoSort('kut') },
    ];
    // yalnız Çift Eli'nde (açmış ya da açmamış): çiftleri yan yana dizer
    if (this.ctrl.game.contract.mode === 'ciftEli')
      items.push({ key: 'cift', label: 'Çift diz', ic: 'list', on: this.sortBy === 'cift', enabled: true, run: () => this.autoSort('cift') });
    const H = items.length * rowH + 44;
    const x = Math.min(GAME_W - W / 2 - 8, b.x);
    const y = b.y - b.height / 2 - H / 2 - 10;
    // öğreticinin karartmasının (1500) ve kutusunun (3200) üstünde; pencereler (4000) üstte kalır
    const c = this.add.container(0, 0).setDepth(3300);
    this.istakaRows = {};
    // menünün dışına dokunmak kapatır
    const shield = this.add.zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H).setInteractive();
    shield.on('pointerdown', () => this.closeIstakaMenu());
    c.add(shield);
    const pg = this.add.graphics();
    panel(pg, x - W / 2, y - H / 2, W, H, 18, UI.panel, 0.98);
    c.add(pg);
    c.add(txt(this, x, y - H / 2 + 12, 'ISTAKA', 13, UI.muted, 900).setOrigin(0.5, 0));
    items.forEach((it, i) => {
      const by = y - H / 2 + 36 + i * rowH + rowH / 2;
      const btn = new Button(this, x, by, W - 24, rowH - 8, it.label, () => {
        this.closeIstakaMenu();
        it.run();
      }, it.on ? 0xf5c451 : UI.slate, 17).setIcon(icon(it.ic), 22);
      if (!it.enabled) btn.setEnabled(false);
      c.add(btn);
      this.istakaRows[it.key] = { x: x - (W - 24) / 2, y: by - (rowH - 8) / 2, w: W - 24, h: rowH - 8 };
    });
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 120 });
    this.istakaMenu = c;
  }

  /** Açık Istaka menüsündeki satırların yerleri (öğretici ışığı için). */
  private istakaRows: Partial<Record<IstakaRow, { x: number; y: number; w: number; h: number }>> = {};

  private closeIstakaMenu() {
    this.istakaMenu?.destroy();
    this.istakaMenu = null;
    this.istakaRows = {};
  }

  private autoSort(by: DizBy) {
    this.sortCounts[by]++;
    this.sortBy = by;
    const before = this.shownSlots();
    // el açılana kadar elin kuralına odaklanır (4'lü küt istenirken 4'lü küt 3'lü kütlere bölünmez)
    this.arrange(by, undefined, this.me.opened ? undefined : this.ctrl.game.contract.reqs);
    if (rackMoved(before, this.shownSlots())) sfx.shuffle();
    this.sync();
  }

  /** Elle yapılan son düzene dön (ek bölme olduğu gibi kalır); o düzende olmayan (sonradan gelen) taşlar boş yuvalara eklenir. */
  private restoreManual() {
    if (!this.manualSlots) return;
    const ids = new Set(this.me.hand.map((t) => t.id));
    const before = this.shownSlots();
    this.slots = manualRack(this.manualSlots, this.slots, this.railKept(), isRailSlot, ids);
    this.syncSlots();
    if (rackMoved(before, this.shownSlots())) sfx.shuffle();
    this.sync();
  }

  /** Istakada görünen yerleşim (kopya): hazırlanan taşlar ıstakada çizilmez, yuvaları boş sayılır. */
  private shownSlots(): (number | null)[] {
    const staged = new Set(this.staged.flat());
    return this.slots.map((id) => (id !== null && staged.has(id) ? null : id));
  }

  /** Oyuncu ıstakada elle bir düzen yaptı: "Kendi dizilimim" olarak sakla. */
  private saveManual() {
    this.manualSlots = [...this.slots];
  }

  /** İpucu: açılabilecek / dizilebilecek perleri hazırlık alanına koyar. */
  /** Öner'in seçenekleri (aynı el ve durumda tekrar basınca sıradakine geçer; §26 D4). */
  private suggestState: { key: string; idx: number } | null = null;

  /**
   * Kural bu sırada açıldı ve sıra hâlâ oyuncuda (taş atılmadı) (§55 Ö2). `openedThisTurn` oyuncunun
   * bir sonraki sırası başlayana kadar açık kalır; sıra geçtiyse engel değildir: Öner bir sonraki
   * sırada dizilebilecekleri gösterir (Ö1). Kural değişmez, sunucu denetimi aynen kalır (Ö3).
   */
  private openedNow(): boolean {
    return this.me.openedThisTurn && this.s.phase === 'action' && this.s.current === 0;
  }

  private suggest() {
    const c = this.ctrl.game.contract;
    const me = this.me;
    let melds: Tile[][] | null = null;
    let note = '';
    const openedNow = this.openedNow();
    if (c.mode === 'eldenBitme') {
      // yere dizme yok: elin bölünüşünü ıstakada gruplar halinde göster
      const r = this.eldenPartition();
      if (!r) return this.showError('Elin henüz tek seferde bitmiyor · biraz daha taş topla.');
      const before = this.shownSlots();
      this.arrange('seri', [...r.melds, ...(r.leftover ? [[r.leftover]] : [])]);
      this.saveManual();
      if (rackMoved(before, this.shownSlots())) sfx.shuffle();
      this.setStatus('Elin hazır! "Elden Bit"e bas' + (r.leftover ? ` · ${tasIsareti(r.leftover)} atılacak` : ''), 'turn');
      this.sync();
      return;
    }
    // ek bölmedeki taşlar da önerilir ve yere iner
    const opts = onerPlans(me.hand, c, me.opened, openedNow);
    const key = `${me.opened}|${me.hand.map((t) => t.id).sort((a, b) => a - b).join(',')}`;
    const idx = this.suggestState?.key === key ? (this.suggestState.idx + 1) % Math.max(1, opts.length) : 0;
    this.suggestState = { key, idx };
    melds = opts[idx] ?? null;
    if (opts.length > 1) {
      // Çift Eli ya da karma özel el, açıldıktan sonra: okeyi tutan ve kullanan diziliş
      note = !(ciftHand(c) && me.opened)
        ? `Öneri ${idx + 1}/${opts.length} · tekrar bas: sonraki`
        : idx === 0
          ? 'Öneri 1/2 · okey elde · tekrar bas: okeyi kullan'
          : 'Öneri 2/2 · okeyi kullan · tekrar bas: okeyi tut';
    }
    if (!melds || !melds.length) {
      this.showError(
        c.mode === 'normal' && openedNow
          ? 'Kuralı bu sırada açtın, fazlalıklar sonraki sıranda iner.'
          : c.mode === 'ciftEli' && openedNow
            ? 'Çiftleri bu sırada açtın, diğer perler sonraki sıranda iner.'
          : c.mode === 'normal' && me.opened
            ? 'Dizilecek yeni per yok: tek taş seçip yerdeki bir pere işleyebilirsin.'
            : 'Şu an açılabilecek bir dizilim yok.',
      );
      return;
    }
    this.selected.clear();
    // bitiş son taşı ortaya vurarak olur: hazırlanan perler elin tamamını kapsamasın
    this.staged = keepOneTile(me.hand, melds.map((m) => m.map((t) => t.id))).map((g) => this.solverOrder(g.map((id) => this.tileById(id)!)));
    if (!this.staged.length) {
      this.showError('Elinin hepsini yere indiremezsin: bitmek için bir taşı ortaya vurmalısın.');
      return;
    }
    sfx.select();
    this.sync();
    if (note) {
      // "Öneri 2/3" notu biraz kalsın (sync/saatlik güncelleme hemen ezmesin); öğreticide karartmanın üstünde.
      // §66: Öneri başarılı bir hamle; eski uyarı şeridi kalkar, not görünür
      hideNotice(this);
      this.setStatus(note, 'turn');
      this.noteUntil = this.time.now + 2600;
      if (this.tutorial) this.statusBox.setDepth(1505).setVisible(true); // öğreticide şerit bu sırada gizlidir
      this.time.delayedCall(2650, () => this.updateStatus());
    }
  }

  /**
   * Hazırlanan perlerin ekranda gösterim sırası (§51): yere indiğinde alacağı sıra; okey yerine
   * geçtiği taşın yerinde. Kural açılışında grupların yorumu kuralla eşleşir (küt/seri ikisi de
   * olabilen grup kuralın istediği gibi). Yalnız gösterim: this.staged'in sırası değişmez.
   */
  private stagedShown(byId: Map<number, Tile>): Tile[][] {
    const groups = this.staged.map((g) => g.map((id) => byId.get(id)!).filter(Boolean));
    const c = this.ctrl.game.contract;
    if (c.mode === 'normal' && !this.me.opened && groups.length === c.reqs.length) {
      const m = matchContract(groups, c.reqs, undefined, true);
      if (m) return m.map((sh) => sh.tiles);
    }
    const cift = ciftHand(c);
    return groups.map((g) => displayOrder(g, cift, true));
  }

  private layLabel() {
    const c = this.ctrl.game.contract;
    if (c.mode === 'eldenBitme') return 'Elden Bit';
    if (c.mode === 'ciftEli' || (ciftHand(c) && this.me.opened)) {
      if (!this.me.opened) return 'Çiftleri Aç';
      // açtıktan sonra çift, seri ya da küt dizilebilir: etiket hazırlanana göre
      const groups = this.staged.map((g) => g.map((id) => this.tileById(id)).filter((t): t is Tile => !!t));
      const pairs = groups.filter((g) => !!asCift(g)).length;
      if (groups.length && pairs === groups.length) return 'Çift Koy';
      if (groups.length && pairs === 0) return 'Per Koy';
      return 'Per/Çift Koy';
    }
    return this.me.opened ? 'Yere Koy' : 'Kuralı Aç';
  }

  private groupValid(tiles: Tile[]): boolean {
    if (tiles.some((t) => !t)) return false;
    return groupOk(tiles, this.ctrl.game.contract, this.me.opened);
  }

  // ================================================================ çizim

  /** Tek giriş noktası: durumdan görünümü hesaplar, taşları hedeflerine kaydırır. */
  private sync() {
    if (!this.ctrl) return;
    this.yanSurukle?.bak();
    this.normSlots();
    this.updateStep();
    this.saveRail();
    this.reportRack();
    this.syncing = true;
    try {
      this.tutorial?.update(); // öğretici adımı önce ilerlesin ki doğru taşlar parlasın
    } finally {
      this.syncing = false;
    }
    const s = this.s;
    const targets = new Map<number, Target>();
    const byId = new Map<number, Tile>();
    s.players.forEach((p) => p.hand.forEach((t) => byId.set(t.id, t)));
    s.melds.forEach((m) => m.tiles.forEach((t) => byId.set(t.id, t)));

    // --- ıstaka
    const stagedIds = new Set(this.staged.flat());
    const cols = this.cols();
    this.bekleyen.guncelle(this.myAction && !this.paused, new Set(this.me.hand.map((t) => t.id)), Date.now());
    this.yerlesim().forEach((id, i) => {
      if (id === null || stagedIds.has(id)) return;
      const t = byId.get(id);
      if (t) targets.set(id, this.rafHedef(t, i, cols));
    });

    // --- atılan taşlar (her yığında en üstteki 2 taş)
    // §73: son 5 taşta istenemeyen yuvalar (karşı ve sağdaki oyuncunun attığı; soldaki yan taşım alınır) sönük.
    // N24 (kullanıcı: "Koyulaşsın, kilit olmasın"): saydamlık yok, taşlar koyulaşır; alttaki taş üsttekinin içinden görünmez.
    const claimShut = this.claimsShut();
    s.players.forEach((p, seat) => {
      const pile = p.discards;
      const pos = this.discardPos(seat);
      const dimSlot = claimShut && (seat === 1 || seat === 2);
      pile.slice(-2).forEach((t, k, arr) => {
        const top = k === arr.length - 1;
        const ang = ((t.id * 37) % 9) - 4;
        targets.set(t.id, {
          tile: t,
          kind: 'discard',
          place: { x: pos.x + (top ? 0 : 4), y: pos.y + (top ? 0 : -4), scale: DISCARD_SCALE, depth: 300 + k, angle: ang, alpha: top ? 1 : 0.85, ...(dimSlot ? { tint: DISCARD_SHUT_TINT } : {}) },
        });
      });
    });

    // --- eli bitiren taş: masanın ortasına, destenin üstüne
    (s.finishTiles ?? []).forEach((t, k, arr) => {
      const off = arr.length > 1 ? (k - 0.5) * 30 : 0;
      targets.set(t.id, { tile: t, kind: 'discard', place: { x: DECK.x + off, y: DECK.y - 4, scale: 0.56, depth: 450 + k, angle: arr.length > 1 ? (k ? 9 : -9) : -8 }, ...(this.sonTaslar.has(t.id) ? { varis: () => this.sonTasVardi(t.id) } : {}) });
    });

    // --- perler + hazırlananlar
    this.zoneGfx.clear();
    this.sideGlowGfx.clear();
    this.drawOdakTable();
    this.meldHits = [];
    this.stagedHits = [];
    this.newMeldSlot = null;
    const sel = this.selectedSingle();
    const canAdd = this.myAction && this.ctrl.game.canAddToMelds(0);
    const stagedFrames: Phaser.Geom.Rectangle[] = [];
    const stagedOk: boolean[] = [];
    this.jokerMarks.removeAll(true);
    this.stagedTags.removeAll(true);
    const stripOn = this.drawStrip();
    // §43: el açıkken hazırlananlar şeritte değil yerde, kendi perlerinle aynı yerleşimde ve boyda
    const floor = this.floorStage();
    // taş sürüklerken kendi alanının sonunda 3 taşlık "+ yeni per" yuvası
    const slotOn = floor && this.dragging && this.canStageOnFloor();
    for (let seat = 0; seat < 4; seat++) {
      // çiftler önce, perler (seri/küt) sonra ve ayrı satırda: ortalık düzgün görünsün
      const own = s.melds.filter((m) => m.owner === seat);
      const melds = [...own.filter((m) => m.kind === 'cift'), ...own.filter((m) => m.kind !== 'cift')];
      const firstPer = melds.findIndex((m) => m.kind !== 'cift');
      const breakAt = firstPer > 0 ? firstPer : -1;
      const groups: { tiles: Tile[]; meldId?: number; staged?: number }[] = melds.map((m) => ({ tiles: m.tiles, meldId: m.id }));
      if (seat === 0) this.stagedShown(byId).forEach((tiles, gi) => groups.push({ tiles, staged: gi }));
      const mySlot = seat === 0 && slotOn;
      if (!groups.length && !mySlot) continue;
      // yerdeki perler kendi alanında; hazırlananlar el açılmadan önce ıstakanın üstündeki şeritte,
      // açıldıktan sonra (§43) yerde, perlerin hemen sağında (yer daralınca hepsi birlikte küçülür)
      // yan oyuncular kendi kenarına yaslanır; uzun seri sığmazsa alan desteye doğru genişler (§32)
      const side = seat === 1 || seat === 3;
      const onFloor = seat === 0 && floor;
      const lens = melds.map((m) => m.tiles.length);
      if (onFloor) lens.push(...groups.slice(melds.length).map((g) => g.tiles.length));
      const zoneOpts = { align: (seat === 3 ? 'left' : seat === 1 ? 'right' : 'center') as 'left' | 'right' | 'center', grow: side ? this.sideGrowZone(seat, stripOn) : null, stagedFrom: this.yakin && onFloor ? melds.length : 0 }; // hazırlananın altın çerçevesi soldaki pere değmesin
      const zone = seat === 0 ? (stripOn ? MELD_ZONE_UP : this.myZone()) : this.meldZone(seat, stripOn);
      const layM = this.layoutZone(zone, lens, breakAt, zoneOpts);
      this.liftForNotes(layM, melds, zone);
      // yuva, sığıyorsa son perin sağına eklenir. Perler yerinden kaymaz (bırakılan yer gördüğün yer
      // olsun; ıstakada taş düzenlerken de perler oynamasın). Alan doluysa yuva çıkmaz: alanın boş
      // bir yerine bırakmak yine yeni per açar (son grup eksikse ona eklenir, bugünkü kural).
      if (mySlot) this.newMeldSlot = this.slotAfter(layM, lens.length, zone);
      const layS = onFloor ? layM : this.layoutZone(this.stripZone(), groups.slice(melds.length).map((g) => g.tiles.length));
      groups.forEach((g, gi) => {
        const isMeld = g.meldId !== undefined;
        const lay = isMeld ? layM : layS;
        const li = isMeld || onFloor ? gi : gi - melds.length;
        const frame = lay.frames[li];
        if (isMeld) {
          const m = melds[gi];
          const swap = this.assist && !!(sel && canAdd && jokerSwapIndex(m, sel) !== null);
          const target = swap || (this.assist && !!(sel && canAdd && this.ctrl.game.addSpot(m, sel))) || !!this.tutorial?.meldHighlights.has(m.id);
          this.zoneGfx.fillStyle(0x000000, 0.2);
          this.zoneGfx.fillRoundedRect(frame.x, frame.y, frame.width, frame.height, 8);
          if (target) {
            this.zoneGfx.lineStyle(3, swap ? 0x6fe7ff : UI.gold, 1);
            this.zoneGfx.strokeRoundedRect(frame.x - 2, frame.y - 2, frame.width + 4, frame.height + 4, 10);
          }
          this.meldHits.push({ id: m.id, rect: frame });
          g.tiles.forEach((t, i) =>
            targets.set(t.id, { tile: t, kind: 'meld', place: { x: lay.pos[li][i].x, y: lay.pos[li][i].y, scale: lay.scale, depth: 100 + i } }),
          );
          this.drawKindNote(m, lay.pos[li], lay.scale);
          // başkasının işlediği okey: köşede "ceza yazılmaz" işareti
          for (const jid of m.foreignJokers ?? []) {
            const i = g.tiles.findIndex((t) => t.id === jid);
            if (i < 0) continue;
            const r = Math.max(7, 26 * lay.scale);
            const px = lay.pos[li][i].x + (TILE_W * lay.scale) / 2 - r * 0.6;
            const py = lay.pos[li][i].y - (TILE_H * lay.scale) / 2 + r * 0.6;
            const mk = this.add.graphics();
            mk.fillStyle(0x06191b, 1);
            mk.fillCircle(px, py, r + 1.5);
            mk.fillStyle(0x21a957, 1);
            mk.fillCircle(px, py, r);
            this.jokerMarks.add([mk, this.add.image(px, py, icon('check')).setScale((r * 1.5) / 96)]);
          }
        } else {
          const valid = this.groupValid(g.tiles);
          if (!onFloor) {
            // şeritle birlikte kayar (§52): şeridin taban konumuna göre çizilir
            const fy = frame.y + (this.railShift ? RAIL_LIFT.stripDy : 0);
            this.stripBg.fillStyle(valid ? 0x5fd38a : 0xe0574a, 0.2);
            this.stripBg.fillRoundedRect(frame.x, fy, frame.width, frame.height, 8);
            this.stripBg.lineStyle(2.5, valid ? 0x5fd38a : 0xe0574a, 0.95);
            this.stripBg.strokeRoundedRect(frame.x, fy, frame.width, frame.height, 8);
          }
          this.stagedHits.push({ gi: g.staged!, rect: frame });
          stagedFrames.push(frame);
          stagedOk.push(valid);
          // yerde: 4 birim yukarıda ve tam parlak (henüz inmedi); şeritte bugünkü gibi
          g.tiles.forEach((t, i) =>
            targets.set(t.id, {
              tile: t,
              kind: 'staged',
              place: { x: lay.pos[li][i].x, y: lay.pos[li][i].y - (onFloor ? 4 : 3), scale: lay.scale, depth: 150 + i, alpha: onFloor ? 1 : 0.92 },
            }),
          );
        }
      });
    }

    // --- hazırlıkta bekleyen perler: "AÇILMADI" etiketi (yere inmediği belli olsun)
    // perler yere inebiliyorsa kırmızı etiket yerine yeşil yönlendirme: butona bas (§47 G6, G8; dokunuş indirmez)
    const ready = this.layReady();
    // §54 K1 (A): etiket yalnız durumu söyler; neye basılacağını durum yazısı söyler (aynı cümle iki kez yazılmaz)
    const tagText = ready ? 'HAZIR' : this.me.opened ? 'YERE İNMEDİ' : 'AÇILMADI';
    // §43: el açıkken yerdeki perlerin altın alanı ve etiketi
    if (floor) this.drawFloorStaged(stagedFrames, stagedOk, ready);
    // tek etiket: şeridin sol üst kenarına biner (grup başına etiket küçük gruplarda üst üste biniyordu)
    else if (stagedFrames.length) {
      const t = ready
        ? txt(this, STRIP.x + 70, STRIP.y + 1, tagText, 15, '#ffffff', 900, { backgroundColor: '#1f9a55', padding: { x: 10, y: 3 } }).setOrigin(0, 0.5)
        : txt(this, STRIP.x + 70, STRIP.y + 1, tagText, 13, '#ffffff', 900, { backgroundColor: '#e8483c', padding: { x: 9, y: 3 } }).setOrigin(0, 0.5);
      this.stagedTags.add(t);
      this.stripLiftObjs.push({ obj: t, baseY: t.y });
    }

    // --- yan taş parlaması (alınabilir / istenebilir)
    const fresh = s.pendingDiscard ?? (s.claim ? { tile: s.claim.tile, from: s.claim.from } : null);
    const prevFresh = this.lastFresh;
    this.lastFresh = fresh ? { id: fresh.tile.id, from: fresh.from } : null;
    if (!fresh && prevFresh) this.lastFresh = prevFresh; // bu çizimde uçuş hedefi için bir kez daha kullanılır
    if (fresh) {
      // soldaki yuvanın çerçevesi yuvayla birlikte kayar (§52): taban konumda çizilir
      const p = this.odak ? this.discardPos(fresh.from) : DISCARD_POS[fresh.from];
      const mine = this.myDraw && fresh.from === 3;
      const gg = fresh.from === 3 && !this.odak ? this.sideGlowGfx : this.zoneGfx;
      gg.lineStyle(mine ? 4 : 2, mine ? UI.gold : 0xffffff, mine ? 1 : 0.45);
      gg.strokeRoundedRect(p.x - 29, p.y - 38, 58, 72, 10);
    }
    if (this.myAction) {
      const p = this.slotAnchor(0);
      this.zoneGfx.lineStyle(3, UI.gold, 0.8);
      this.zoneGfx.strokeRoundedRect(p.x - 29, p.y - 38, 58, 72, 10);
    }

    // durum yazısının örtmeyeceği yerler (ince hâlde ray üstüne çıkınca, §39 C)
    const avoid: Rect[] = [];
    for (const tg of targets.values()) {
      if (tg.kind === 'rack') continue;
      const p = tg.place;
      const tw = TILE_W * p.scale;
      const th = TILE_H * p.scale;
      avoid.push(new Phaser.Geom.Rectangle(p.x - tw / 2, p.y - th / 2, tw, th));
    }
    for (const c of [this.stagedTags, this.stripTag, this.jokerMarks])
      c.each((o: Obj) => {
        if (o instanceof Phaser.GameObjects.Text) avoid.push(o.getBounds());
      });
    if (this.newMeldSlot) avoid.push(this.newMeldSlot);
    this.statusAvoid = avoid;
    this.nudgeMyBubble();

    const fast = this.claimFast;
    this.tiles.sync(
      targets,
      (t) => this.originFor(t),
      (id) => this.departFor(id),
      undefined,
      // K28: istekte yan taş (ve benim ceza taşım) hızlı; diğer her şey bugünkü süresinde
      fast ? (id) => (id === fast.id || fast.extra.has(id) ? CLAIM_FLY_MS : undefined) : undefined,
    );
    this.claimFast = null;
    this.applyRailLift();

    this.updateHud();
    this.odakAfterSync();
  }

  /** Istakadaki taşın yeri ve görünüşü (i: yuvası). */
  private rafHedef(t: Tile, i: number, cols: number): Target {
    const id = t.id;
    const bek = this.bekleyen.yer(id);
    if (bek) return { tile: t, kind: 'rack', place: { x: bek.x, y: bek.y, scale: RACK.scale, depth: 460 } };
    const { x, y, row, col } = this.slotPos(i, cols);
    const sel = this.selected.has(id);
    const focus = !sel && !!this.tutorial?.highlights.has(id);
    const hint = !sel && this.assist && this.ctrl.game.isIslek(t);
    const rot = this.rotated.has(id);
    const faded = !!this.pressFocus && !this.pressFocus.includes(id); // basılı tutma odağı dışında (§26 F4)
    // eklentideki taş durum yazısının altında; seçilince öne/yukarı çıkar
    // §69 B: sıra/sütundan (15 sütunda bugünkü 200 + i, ray 160/230 + sütun); sıklaşmış elde sağdaki taş
    // soldakinin üstünde, seçilen taş komşularının üstüne çıkar (tam görünür)
    const rail = row === RACK.rows;
    const depth = rail ? (sel ? 230 + col : 160 + Math.min(col, 14) + Math.max(0, col - 14) * 0.01) : sel && cols > RACK.cols ? 260 + col : 200 + row * RACK.cols + col;
    const lift = rail ? (sel ? RAIL.lift : 0) : sel ? 16 : 0;
    // yan çevrilmiş taş ıstakada alt kenara, rayda üst kenara hizalanır (rayda tam görünsün)
    const drop = rot ? (rail ? -ROTATED_DROP : ROTATED_DROP) : 0;
    return {
      tile: t,
      kind: 'rack',
      selected: sel,
      hint,
      focus,
      place: { x, y: y - lift + drop, scale: RACK.scale, depth, angle: rot ? 90 : 0, alpha: this.dealHide.has(id) || this.spilled ? 0 : faded ? 0.6 : undefined },
    };
  }

  /**
   * Hazırlık şeridi: yalnız hazırlıkta per varken ıstakanın hemen üstünde görünür.
   * (Taş sürüklerken boş şerit gösterilmez: kendi perlerini örtüp masayı karartıyordu.)
   * Görünüyorsa true döner.
   */
  private drawStrip(): boolean {
    // şerit zemini stripBg'de, taban konumda; ray kullanılırken nesneyle birlikte yukarı kayar (§52)
    const g = this.stripBg;
    g.clear();
    this.stripGfx.clear();
    this.stripTag.removeAll(true);
    this.stripLiftObjs = [];
    if (!this.staged.length || this.floorStage()) return false;
    const { x, y, w } = STRIP;
    const h = this.stripRect().h;
    g.fillStyle(0x000000, 0.28);
    g.fillRoundedRect(x + 2, y + 5, w, h, 16);
    g.fillStyle(0x0b2f33, 0.94);
    g.fillRoundedRect(x, y, w, h, 16);
    g.lineStyle(2.5, UI.gold, 0.95);
    g.strokeRoundedRect(x, y, w, h, 16);
    // solda dikey "HAZIRLIK" sekmesi
    g.fillStyle(UI.gold, 0.95);
    g.fillRoundedRect(x + 6, y + 6, 54, h - 12, 11);
    const label = txt(this, x + 33, y + h / 2, 'HAZIR\nLIK', 13, '#3a2600', 900, { align: 'center', lineSpacing: -3 }).setOrigin(0.5);
    this.stripTag.add(label);
    this.stripLiftObjs.push({ obj: label, baseY: label.y });
    return true;
  }

  /**
   * §43 seçenek A: yerde hazırlanan her perin çevresinde altın alan.
   * - Yere inebiliyorsa alan parlar (nabız) ve perlerin üstünde altın "Yere Koy'a bas" yönlendirmesi çıkar.
   *   Dokunuş indirmez (§47 G8): etiket tıklanamaz, buton yanıp söner; perin taşlarına dokunmak peri geri alır.
   * - Henüz per değilse kesik kırmızı çerçeve ve "Per olmadı" etiketi (bugünkü gibi yanıp söner).
   * - Per geçerli ama şu an inemiyorsa (sıra sende değil, kuralı bu sırada açtın) altın çerçeve, küçük
   *   "YERE İNMEDİ" etiketi.
   * Taş sürüklerken alanın sonunda kesik altın "+ yeni per" yuvası (şeridin bırakma hedefi işi).
   */
  private drawFloorStaged(frames: Rect[], ok: boolean[], ready: boolean) {
    const g = this.stripGfx;
    const glow = this.add.graphics();
    this.stagedTags.add(glow);
    const RED = 0xe0574a;
    const boxes = frames.map((f) => new Phaser.Geom.Rectangle(f.x - 3, f.y - 6, f.width + 6, f.height + 8));
    boxes.forEach((b, i) => {
      if (ok[i]) {
        if (ready) {
          glow.lineStyle(7, UI.gold, 0.4);
          glow.strokeRoundedRect(b.x - 3, b.y - 3, b.width + 6, b.height + 6, 12);
        }
        g.fillStyle(UI.gold, ready ? 0.2 : 0.1);
        g.fillRoundedRect(b.x, b.y, b.width, b.height, 10);
        g.lineStyle(3, UI.gold, ready ? 1 : 0.7);
        g.strokeRoundedRect(b.x, b.y, b.width, b.height, 10);
      } else {
        g.fillStyle(RED, 0.12);
        g.fillRoundedRect(b.x, b.y, b.width, b.height, 10);
        this.dashedRect(g, b.x, b.y, b.width, b.height, RED);
      }
    });
    if (this.newMeldSlot) {
      const s = this.newMeldSlot;
      this.dashedRect(g, s.x, s.y - 4, s.width, s.height + 4, UI.gold);
      const fs = Phaser.Math.Clamp(Math.round(s.height * 0.26), 13, 17);
      const lbl = txt(this, s.centerX, s.centerY - 2, '+ yeni per', fs, '#ffe08a', 900, { align: 'center' }).setOrigin(0.5);
      if (lbl.width > s.width - 6) lbl.setText('+ yeni\nper'); // dar yuva: iki satır
      this.stripTag.add(lbl);
    }
    if (!boxes.length) return;
    // etiket: geçersiz per varsa onun üstünde kırmızı; yoksa bütün hazırlananların üstünde ortada
    const bad = ok.findIndex((v) => !v);
    const over = bad >= 0 ? boxes[bad] : boxes.reduce((u, b) => Phaser.Geom.Rectangle.Union(u, b, new Phaser.Geom.Rectangle()));
    let t: Phaser.GameObjects.Text;
    if (bad >= 0) {
      // §59: etiket nedeni söyler (ör. "Küt olmadı · aynı renk"); açılışta kurala bakıldığı için genel kalır
      const grp = (this.staged[bad] ?? []).map((id) => this.tileById(id)).filter((x): x is Tile => !!x);
      const cift = ciftHand(this.ctrl.game.contract);
      const why = this.me.opened ? meldProblem(grp, cift).short : grp.length < 3 && !cift ? 'Per olmadı · en az 3 taş' : 'Per olmadı';
      t = txt(this, 0, 0, why, 15, '#ffffff', 900, { backgroundColor: '#c8423a', padding: { x: 10, y: 4 } });
      this.stagedTags.add(t);
    } else if (ready) {
      t = txt(this, 0, 0, 'HAZIR', 15, '#3a2600', 900, { backgroundColor: '#ffc845', padding: { x: 10, y: 3 } }); // §54 K1: iş durum yazısında
      this.stripTag.add(t);
    } else {
      t = txt(this, 0, 0, 'YERE İNMEDİ', 13, '#ffffff', 900, { backgroundColor: '#e8483c', padding: { x: 9, y: 3 } });
      this.stagedTags.add(t);
    }
    t.setOrigin(0.5, 1);
    const tx = Phaser.Math.Clamp(over.centerX, t.width / 2 + 8, GAME_W - t.width / 2 - 8);
    t.setPosition(tx, over.y - 3);
  }

  /**
   * "+ yeni per" yuvası son grubun sağında, aynı boyda (3 taşlık; yer azsa en az 1,5 taşlık kalan
   * boşluk kadar). O kadar da yer yoksa null.
   */
  private slotAfter(lay: { scale: number; frames: Rect[] }, n: number, z: Zone): Rect | null {
    const last = n > 0 ? lay.frames[n - 1] : null;
    if (!last) return null;
    const step = (TILE_W - 8) * lay.scale;
    const x = last.right + 6;
    const avail = z.x1 - 2 - x;
    if (avail < step * 1.5 + 8) return null;
    return new Phaser.Geom.Rectangle(x, last.y, Math.min(3 * step + 8, avail), last.height);
  }

  /** Kesik çizgili dikdörtgen (Phaser Graphics'te kesik çizgi yok). */
  private dashedRect(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, color: number, width = 2.5) {
    const dash = 9;
    const gap = 6;
    g.lineStyle(width, color, 1);
    const edge = (x0: number, y0: number, x1: number, y1: number) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      for (let d = 0; d < len; d += dash + gap) {
        const e = Math.min(d + dash, len);
        g.lineBetween(x0 + ((x1 - x0) * d) / len, y0 + ((y1 - y0) * d) / len, x0 + ((x1 - x0) * e) / len, y0 + ((y1 - y0) * e) / len);
      }
    };
    edge(x, y, x + w, y);
    edge(x + w, y, x + w, y + h);
    edge(x + w, y + h, x, y + h);
    edge(x, y + h, x, y);
  }

  /** Bu nokta "per hazırla" bırakma yeri mi (şerit ya da kendi per alanın)? */
  private isStageDrop(x: number, y: number) {
    // §43: el açıkken şerit yok; kendi per alanın ve sonundaki "+ yeni per" yuvası
    const inMine = this.inZone(this.odak ? ODAK.zones[0] : MELD_ZONES[0], x, y) || this.inZone(this.myZone(), x, y);
    if (this.floorStage()) return inMine || this.onNewMeldSlot(x, y);
    const st = this.stripRect();
    const inStrip = x >= st.x && x <= st.x + st.w && y >= st.y && y <= st.y + st.h;
    return inStrip || inMine;
  }

  private originFor(t: Target): Origin | null {
    if (t.kind === 'rack') {
      // dağıtmada taşlarım yerinde görünmez başlar, yığın ıstakama varınca açılır
      if (this.dealHide.has(t.tile.id)) return null;
      if (this.dealing) {
        const idx = this.slots.indexOf(t.tile.id);
        return { x: DECK.x, y: DECK.y, scale: 0.5, flip: true, delay: 120 + Math.max(0, idx) * 22 };
      }
      // K28: isteyen benim → ortadan gelen ceza taşı beklemeden, yan taşın hemen ardından gelir
      if (this.claimFast?.mine) {
        this.claimFast.extra.add(t.tile.id);
        return { ...this.deckFrom(), scale: 0.5, flip: true, delay: CLAIM_EXTRA_DELAY };
      }
      // çekilen taş yığının üst yüzünden kalkar (§71); istekten hemen sonra isteyenin alışını bekler (N17)
      const wait = Math.max(0, this.drawAfterClaimUntil - Date.now());
      return { ...this.deckFrom(), scale: 0.5, flip: true, ...(wait > 0 ? { delay: wait } : {}) };
    }
    if (this.actor > 0) {
      const a = this.anchor(this.actor);
      return { x: a.x, y: a.y, scale: 0.28, flip: true };
    }
    return null;
  }

  private departFor(id: number): Point | null {
    const holder = this.s.players.findIndex((p) => p.hand.some((t) => t.id === id));
    if (holder > 0) return this.anchor(holder);
    // Online'da rakip eli gizli: alınan yan taş, alanın (isteyen ya da sıradaki) koltuğuna uçsun. Son olay
    // (actor) istekten sonra sıradakinin çekişi olabilir, ona bakılmaz (N4).
    if (this.sideTo?.id === id) return this.sideTo.seat > 0 ? this.anchor(this.sideTo.seat) : null;
    if (this.lastFresh?.id === id && this.actor > 0) return this.anchor(this.actor);
    return null;
  }

  /**
   * Yan oyuncunun genişlemiş per alanı (§32 T3): desteye doğru, deste halkasına ~20 px pay bırakarak.
   * Hazırlık şeridi açıkken (kendi perlerin MELD_ZONE_UP'a sıkışır) genişleyen alan şeridin üstünde
   * biter; çakışan satır olmaz (T6).
   */
  private sideGrowZone(seat: number, stripOn: boolean): Zone {
    const z = this.meldZone(seat, stripOn);
    const y1 = stripOn ? Math.min(z.y1, MELD_ZONE_UP.y0 - 6) : z.y1;
    const gr = this.odak ? ODAK.grow : SIDE_GROW;
    return seat === 3 ? { ...z, x1: gr.leftX1, y1 } : { ...z, x0: gr.rightX0, y1 };
  }

  /** Bir oyuncunun per alanına grupları yerleştirir; sığan en büyük ölçeği seçer. */
  /**
   * @param breakAt Bu gruptan itibaren yeni satıra geç (Çift Eli: çiftler bir satırda, perler
   *   ayrı satırda). Sığmazsa (taşlar küçülecekse) satır ayrımından vazgeçilir, sıra aynı kalır.
   * @param opts.align Satırların yatay hizası (yan oyuncular kendi kenarına yaslanır, §32 T4).
   * @param opts.grow Per alana sığmazsa denenecek geniş alan (§32 T3). Bir per hiçbir zaman iki
   *   satıra bölünmez ve alanın genişliğini aşmaz (T1–T2); sığmazsa bütün perler birlikte küçülür (T5).
   */
  private layoutZone(z0: Zone, lens: number[], breakAt = -1, opts: { align?: 'left' | 'right' | 'center'; grow?: Zone | null; scales?: readonly number[]; stagedFrom?: number } = {}) {
    const scales = opts.scales ?? (this.odak ? ODAK.scales : ZONE_SCALES);
    let z = z0;
    let zw = z.x1 - z.x0 - 12;
    let zh = z.y1 - z.y0 - 8;
    let chosen = scales[scales.length - 1];
    let rows: number[][] = [];
    // aynı satırdaysa çiftlerle perler arasında belirgin boşluk
    const gap = (gi: number) => (gi === breakAt ? 34 : opts.stagedFrom && gi >= opts.stagedFrom ? 28 : 10);
    const build = (step: number, brk: boolean) => {
      const out: number[][] = [];
      let cur: number[] = [];
      let w = 0;
      lens.forEach((len, gi) => {
        const gw = len * step;
        if (cur.length && (w + gap(gi) + gw > zw || (brk && gi === breakAt))) {
          out.push(cur);
          cur = [];
          w = 0;
        }
        w += (cur.length ? gap(gi) : 0) + gw;
        cur.push(gi);
      });
      if (cur.length) out.push(cur);
      return out;
    };
    const longest = lens.length ? Math.max(...lens) : 0;
    const zones = opts.grow ? [z0, opts.grow] : [z0];
    // en büyük ölçekten başla; her ölçekte önce kendi alanı, sığmazsa geniş alan denenir
    search: for (const sc of scales) {
      const step = (TILE_W - 8) * sc;
      const rowH = TILE_H * sc + 8;
      chosen = sc;
      for (const cand of zones) {
        z = cand;
        zw = z.x1 - z.x0 - 12;
        zh = z.y1 - z.y0 - 8;
        if (longest * step > zw) continue; // tek per bile sığmıyor: bölünmez, ölçek küçülür
        rows = build(step, breakAt > 0);
        if (rows.length * rowH <= zh) break search;
        rows = build(step, false);
        if (rows.length * rowH <= zh) break search;
      }
    }
    const sc = chosen;
    const step = (TILE_W - 8) * sc;
    const th = TILE_H * sc;
    const rowH = th + 8;
    const totalH = rows.length * rowH - 8;
    const cx = (z.x0 + z.x1) / 2;
    const cy = (z.y0 + z.y1) / 2;
    const align = opts.align ?? 'center';
    const pos: { x: number; y: number }[][] = [];
    const frames: Rect[] = [];
    rows.forEach((row, ri) => {
      const rowW = row.reduce((a, gi, k) => a + lens[gi] * step + (k ? gap(gi) : 0), 0);
      let x = align === 'left' ? z.x0 + 6 : align === 'right' ? z.x1 - 6 - rowW : cx - rowW / 2;
      const y = cy - totalH / 2 + ri * rowH + th / 2;
      for (const [k, gi] of row.entries()) {
        if (k) x += gap(gi) - 10;
        pos[gi] = [];
        for (let i = 0; i < lens[gi]; i++) pos[gi].push({ x: x + i * step + step / 2, y });
        frames[gi] = new Phaser.Geom.Rectangle(x - 4, y - th / 2 - 3, lens[gi] * step + 8, th + 4);
        x += lens[gi] * step + 10;
      }
    });
    return { scale: sc, pos, frames };
  }

  private claimTag: Phaser.GameObjects.Container | null = null;
  private claimClosedRound = -1;
  /** §73: "Son 5 taş" bilgi şeridi her oyunun yalnız ilk kapanışında (hap her elde). */
  private claimNoticeShown = false;

  /** Oyun sürerken ortada CLAIM_CLOSED_AT ya da daha az taş kaldı: yan taş isteği kapalı. */
  private claimsShut(): boolean {
    const s = this.s;
    const playing = s.phase === 'draw' || s.phase === 'action' || s.phase === 'claim';
    return playing && s.deck.length > 0 && !claimsOpen(s.deck.length);
  }

  /** "İSTEK YOK" rozetinin dış sınırı (kabın getBounds'u yalnız yazıyı ölçer; hap daha geniş). */
  private claimTagRect(): Phaser.Geom.Rectangle {
    const t = this.claimTag!;
    const w = (t.getData('w') as number) * t.scaleX;
    const h = 23 * t.scaleY;
    return new Phaser.Geom.Rectangle(t.x - w / 2, t.y - h / 2, w, h);
  }

  /**
   * Son 5 taş (§26 C1–C2): ortada CLAIM_CLOSED_AT ya da daha az taş kalınca yan taş isteği kapanır.
   * Destenin altında kalıcı küçük rozet; eşiğe inildiği an bir kez duyuru.
   */
  private updateClaimClosed() {
    const s = this.s;
    const closed = this.claimsShut();
    if (!this.claimTag) {
      // §73: hapta küçük kilit + "İSTEK YOK" (812-s73-c-5); deste ve yuvalarda kilit yok
      const g = this.add.graphics();
      const t = txt(this, 0, 0, 'İSTEK YOK', 13, '#ffffff', 900).setOrigin(0.5);
      const lockW = 13;
      const pw = t.width + 16 + lockW;
      g.fillStyle(0x06191b, 1);
      g.fillRoundedRect(-pw / 2 - 1.5, -11.5, pw + 3, 23, 11.5);
      g.fillStyle(0xb5452f, 1);
      g.fillRoundedRect(-pw / 2, -10, pw, 20, 10);
      drawLock(g, -pw / 2 + 13, 0.5, 8.5);
      t.setX(lockW / 2);
      this.claimTag = this.add.container(DECK.x, DECK_COUNT_Y + 8.5, [g, t]).setDepth(12).setVisible(false).setData('w', pw + 3);
    }
    // §71: sayıyla aynı satırda, sağında (altına konsa kendi per alanına biner); ikisi birlikte ortalanır
    const cw = this.deckCount.width;
    const tw = this.claimTag.getData('w') as number;
    const left = DECK.x - (cw + DECK_TAG_GAP + tw) / 2;
    const countX = closed ? left + cw / 2 : DECK.x;
    this.claimTag.setX(left + cw + DECK_TAG_GAP + tw / 2);
    if (closed !== this.claimTag.visible && !motionReduced()) {
      this.tweens.killTweensOf(this.deckCount);
      this.tweens.add({ targets: this.deckCount, x: countX, duration: dur(160), ease: EASE.out });
    } else if (!this.tweens.isTweening(this.deckCount)) this.deckCount.setX(countX);
    this.claimTag.setVisible(closed);
    if (closed && this.claimClosedRound !== s.roundIndex) {
      this.claimClosedRound = s.roundIndex;
      if (!this.tutorial) {
        if (!this.claimNoticeShown) {
          this.claimNoticeShown = true;
          showNotice(this, 'info', `Son ${CLAIM_CLOSED_AT} taş: yan taş isteği kapandı`, { place: 'table' });
        }
        // §71: büyürken yanındaki sayıya değmez; §73: animasyon azken yok
        if (!motionReduced()) this.tweens.add({ targets: this.claimTag, scale: { from: 1.15, to: 1 }, duration: 320, ease: 'Back.easeOut' });
      }
    }
  }

  private updateHud() {
    const s = this.s;
    const g = this.ctrl.game;
    const c = g.contract;
    const me = this.me;

    // kural paneli
    this.ruleChip.setText(`${g.roundNumber}\n${s.ruleOrder === 'random' ? '?' : `/${g.totalRounds}`}`);
    this.ruleChip.setFontSize(g.roundNumber >= 10 ? 15 : 17);
    this.ruleName.setText(this.spinning ? 'Kural seçiliyor…' : tightName(c));
    this.ruleDesc.setText(this.spinning ? 'Rastgele mod: çark dönüyor' : cardDescription(c));
    this.rulePillT.setText(`${g.roundNumber}${s.ruleOrder === 'random' ? '' : `/${g.totalRounds}`} · ${this.spinning || (s.ruleOrder === 'random' && this.dealBusy) ? 'Kural seçiliyor…' : tightName(c)}`);
    this.rulePillT.setFontSize(this.rulePillT.text.length > 22 ? 17 : 20);
    if (this.rulePillRound !== g.roundNumber) {
      if (this.rulePillRound >= 0 && this.ruleCollapsed) this.pulseRulePill();
      this.rulePillRound = g.roundNumber;
    }
    if (s.extraTile) this.ruleExtra.setTexture(tileKey(s.extraTile));

    // rakipler
    for (let seat = 1; seat < 4; seat++) {
      if (!s.players[seat].isBot) this.oyuncuydu.add(seat);
      // dağıtmada sıra halkası yok (§34 GORSEL 3. bölüm)
      const active = (s.phase === 'draw' || s.phase === 'action') && s.current === seat && !this.dealBusy;
      const thinking =
        this.ctrl.presence[seat] === false && !s.players[seat].isBot
          ? 'bağlantı koptu · bot oynuyor'
          : s.phase === 'claim' && s.claim!.queue[0] === seat
            ? 'yan taşı düşünüyor…'
            : '';
      this.seats[seat].update(s.players[seat], active, s.mode, thinking, liveScore(s, seat));
      // online süre halkası: sırası (ya da yan taş sorusu) gelen bağlı insan rakipte (§26 G3)
      const claimTurn = s.phase === 'claim' && s.claim!.queue[0] === seat;
      const human = this.ctrl.online && !s.players[seat].isBot && this.ctrl.presence[seat] !== false && !this.paused;
      const key = human && (active || claimTurn) ? (claimTurn ? `c${s.claim!.tile.id}` : `t${this.actStamp[seat]}`) : '';
      if (key !== this.ringKey[seat]) {
        this.ringKey[seat] = key;
        const total = s.phase === 'action' ? TURN_MS : CLAIM_MS; // yan taş kararları kısa
        this.seats[seat].setTimer(key ? this.turnClockStart(seat, total) : null, total);
      }
    }

    this.moveGifts();

    // deste
    if (this.odak && this.railShift) this.deckCount.setY(ODAK.countLiftY);
    else this.deckCount.setY(DECK_COUNT_Y - (this.railShift && this.staged.length > 0 && !this.floorStage() ? RAIL_LIFT.countDy : 0));
    this.deckCount.setText(`${s.deck.length}`).setVisible(!this.dealBusy);
    this.updateClaimClosed();
    // bekleyen yığınlar: ortada ≤2 taş kalınca sıradaki alttan girer (D6, D7); yığın beşli varınca kalınlaşır (§71)
    const reduced = motionReduced();
    if (!this.dealBusy && this.waiting.update(s.deck.length, !this.dealing && !reduced, () => this.pile.arrive(reduced))) this.pile.hold();
    this.pile.set(s.deck.length, !this.dealBusy);
    this.deckGlow.clear();
    if (this.myDraw) {
      this.deckGlow.lineStyle(4, UI.gold, 1);
      this.deckGlow.strokeCircle(DECK.x, DECK.y, 58);
      this.deckGlow.fillStyle(UI.gold, 0.12);
      this.deckGlow.fillCircle(DECK.x, DECK.y, 58);
    }

    // sıra sende mi?
    const myTurn = (s.phase === 'draw' || s.phase === 'action') && s.current === 0 && !this.dealBusy;
    this.rackGlow.clear();
    this.turnGlow.setVisible(myTurn);
    this.glowOn = myTurn;
    this.paintRackGlow();
    this.waiting?.tuck(this.railK);
    if (myTurn && (!this.wasMyTurn || this.actStamp[0] !== this.myTurnStamp)) {
      this.turnTotal = s.phase === 'draw' ? CLAIM_MS : TURN_MS; // yandan al / ortadan çek kararı kısa
      this.turnStartedAt = this.turnClockStart(0, this.turnTotal); // sunucu her hamlemden sonra süreyi yeniden kurar
      this.clockShown = -1;
    }
    this.myTurnStamp = this.actStamp[0];
    const turnSeat = s.phase === 'draw' || s.phase === 'action' ? s.current : -1;
    if (turnSeat >= 0 && turnSeat !== this.lastTurnSeat) {
      this.slideTurnLight(this.lastTurnSeat, turnSeat);
      this.lastTurnSeat = turnSeat;
    }
    // sıra sana geçtiği an ses + titreşim; elin ilk hamlesinde de ("action": başlayan oyuncu taş atar)
    if (myTurn && !this.wasMyTurn) {
      sfx.turn();
      haptic(HAPTIC.medium);
      if (this.sikayetKutusu && this.overlayKind === 'player') this.closeOverlay(); // şikâyet oyunu bekletmez; gönderildiyse sonucu bildirimle gelir
    }
    this.wasMyTurn = myTurn;

    // puanım sağ üstteki puan butonunda; kural durumu kural kartında
    // el içinde yazılan cezalar (işlek, okeyi alınan) hemen görünür (N6)
    this.buttons.scores.setLabel(`${liveScore(s, 0)}`);
    this.updateRuleState();

    this.updateButtons();
    this.updateStatus();
    this.updateOverlays();
  }

  private setStatus(text: string, tone: 'info' | 'turn' | 'kopuk') {
    this.statusText = text;
    this.statusShort = shortStatus(text);
    this.statusTone = tone;
    this.layoutStatus();
  }

  private updateStatus() {
    // dağıtmada yönlendirme şeridi gizli (ipucu hapı işini görür)
    const kopuk = this.netDown;
    this.statusBox.setVisible((!this.dealBusy || kopuk) && !this.noticeOn && !(this.tutorial?.seritsiz() && this.time.now >= this.noteUntil));
    if (kopuk) {
      // kendi bağlantım koptu: yeniden bağlanana dek bu yazar (yönlendirmenin anlamı yok)
      if (this.paused) this.statusBox.setDepth(3950).setVisible(!this.noticeOn && !this.stepUsed() && this.overlayKind === 'none');
      else this.statusBox.setDepth(175);
      this.setStatus(this.paused ? 'Bağlantın koptu' : 'Bağlantın koptu · yerine bot oynuyor', 'kopuk');
      return;
    }
    if (this.dealBusy) return;
    if (this.time.now < this.noteUntil) return;
    this.statusBox.setDepth(175);
    if (this.paused) {
      // durma penceresinin karartması üstünde; rayda taş varken şeridin yeri pencereye denk gelir: gizli
      this.statusBox.setDepth(3950).setVisible(!this.noticeOn && !this.stepUsed() && this.overlayKind === 'none');
      this.setStatus('Beklerken ıstakanı dizebilirsin', 'info');
      return;
    }
    if (this.spinning) {
      this.setStatus('Bu elin kuralı seçiliyor…', 'info');
      return;
    }
    const s = this.s;
    const me = this.me;
    const c = this.ctrl.game.contract;
    if (s.phase === 'draw' && s.current === 0) {
      this.setStatus((s.pendingDiscard ? 'Sıra sende · ortadan çek ya da soldaki taşı al' : 'Sıra sende · ortadan çek') + this.turnClock(), 'turn');
    } else if (s.phase === 'action' && s.current === 0) {
      let t: string;
      if (this.doubleOkeyReady()) t = 'Elinde iki okey kaldı! Ortaya sürükle ya da "Çift Okey!"';
      else if (me.hand.length === 1 && me.opened) t = me.hand[0].joker ? 'Son taş okey! Ortaya vur → okeyle bit' : 'Son taş! Ortaya vur ve bit → "Bitir!"';
      else if (this.tutorial?.stageOnly()) t = this.staged.length ? 'Perin kendi alanında · bu bölümde yere indirmiyoruz' : 'Işıklı taşları seç, kendi alanına sürükle';
      // §54 K1 (A): hazırlık varken durum (hazır / açılmadı / yere inmedi) şeridin ya da yerdeki alanın etiketinde;
      // burada yalnız yapılacak iş (§47 G9)
      else if (this.layReady()) t = `"${this.layLabel()}"a bas`;
      else if (this.staged.length && !me.openedThisTurn && c.mode !== 'eldenBitme') t = this.layWait();
      else if (c.mode === 'ciftEli') t = me.opened ? (me.openedThisTurn ? 'Çiftler açıldı! Diğer perler sonraki sırada · bir taş at' : 'Çift, seri, küt diz · işle · taş at') : `Tam ${CIFT_OPEN_PAIRS} çiftle aç ("Öner") ya da taş at`;
      else if (c.mode === 'eldenBitme') t = this.eldenPartition() ? 'Elin hazır! "Elden Bit"e bas' : 'El tek seferde bitmiyor · bir taş at ("Öner" ıstakayı diz)';
      else if (c.mode !== 'normal') t = 'Tek seferde açabiliyorsan "Öner" · yoksa bir taş at';
      else if (!me.opened) t = `Sadece kuralı aç (${tightName(c)}) ya da taş at`;
      else if (me.openedThisTurn) t = 'Kural açıldı! Fazlalıklar sonraki sırada · bir taş at';
      else if (ciftHand(c)) t = 'Çift, seri, küt diz · işle · taş at';
      else t = 'Per diz · taş seçip pere dokunarak işle · taş at';
      this.setStatus(t + this.turnClock(), 'turn');
    } else if (s.phase === 'claim') {
      this.setStatus(
        s.claim!.queue[0] === 0
          ? s.claim!.pair
            ? 'Çifti sende! Atılan taşı alıyor musun?'
            : 'Yan taşı istiyor musun?'
          : s.claim!.pair
            ? `${dative(s.players[s.claim!.queue[0]].name)} soruluyor: çifti onda…`
            : s.current === 0
            ? 'Diğerlerine soruluyor, sonra ortadan çekeceksin…'
            : 'Yan taş isteniyor mu…',
        'info',
      );
    } else if (s.phase === 'draw' || s.phase === 'action') {
      this.setStatus(`${s.players[s.current].name} oynuyor…`, 'info');
    } else {
      this.setStatus('El bitti', 'info');
    }
  }

  /** Sönük oyun düğmesine basıldı: nedeni bugünkü uyarı şeridinde tek satır (ses ve titreşim düğmenin kendisinde). */
  private sonukSoyle(k: MasaDugmesi) {
    const c = this.ctrl.game.contract;
    // öğreticide atma ve gösterim bölümü kapalıysa öğreticinin kendi sözü geçer
    const ders = !this.tutorial || !this.myAction ? null
      : k === 'discard' ? this.tutorial.guard({ type: 'discard', tileId: -1 })
      : k === 'lay' && this.tutorial.stageOnly() ? this.tutorial.guard({ type: 'lay', melds: [] })
      : null;
    const neden = ders ?? sonukNeden(k, {
      oyunda: !this.dealBusy && this.s.phase !== 'roundOver' && this.s.phase !== 'gameOver',
      sira: this.myAction,
      cek: this.myDraw,
      yan: !!this.s.pendingDiscard,
      secili: this.selected.size,
      hazir: this.staged.length,
      buSiraAcildi: !!this.me.openedThisTurn,
      cift: c.mode === 'ciftEli' && !this.me.opened,
    });
    if (neden) showNotice(this, 'warn', neden, { place: 'table' });
  }

  private updateButtons() {
    const b = this.buttons;
    const c = this.ctrl.game.contract;
    const me = this.me;
    const elden = c.mode === 'eldenBitme';
    // Elden Bitme'de yere dizme yok: "Per Ekle" / "Geri Al" gizli, "Elden Bit" eli kendisi böler
    b.group.setVisible(!elden);
    b.cancel.setVisible(!elden);
    b.group.setLabel(ciftHand(c) && ((c.mode === 'ciftEli' && !me.opened) || this.selected.size === 2) ? 'Çift Ekle' : 'Per Ekle').setEnabled(this.selected.size >= 2);
    b.cancel.setEnabled(this.staged.length > 0);
    if (elden) {
      const ready = this.myAction && this.s.phase === 'action' && !!this.eldenPartition();
      b.lay.setLabel(this.layLabel()).setColor(UI.green).setEnabled(this.myAction && this.s.phase === 'action');
      b.lay.setCall(ready);
    } else {
      const demo = !!this.tutorial?.stageOnly(); // öğreticinin gösterim bölümü: yere inme yok
      // hazırlananlar inemiyorsa yeşil ve ışıklı değil, gri: dokununca yine nedenini söyler
      const ready = this.layReady();
      b.lay
        .setLabel(this.layLabel())
        .setColor(ready || !this.staged.length ? UI.green : UI.slate)
        .setEnabled(this.myAction && this.staged.length > 0 && !me.openedThisTurn && !demo);
      b.lay.setCall(ready);
    }
    const dbl = this.doubleOkeyReady();
    const lastTile = this.me.hand.length === 1 || dbl;
    b.discard
      .setLabel(dbl ? 'Çift Okey!' : lastTile ? 'Bitir!' : 'Taş At')
      .setColor(lastTile ? UI.green : UI.red)
      .setEnabled(this.myAction && (this.selected.size === 1 || lastTile));
    b.discard.setCall(this.myAction && lastTile);
    b.hint.setEnabled(this.s.phase !== 'roundOver' && this.s.phase !== 'gameOver');
    // dağıtmada oyun düğmeleri soluk ve kapalı
    if (this.dealBusy) for (const k of ['group', 'lay', 'cancel', 'discard', 'hint', 'sort'] as const) b[k].setEnabled(false).setCall(false);
    else b.sort.setEnabled(true);
  }

  // ================================================================ pencereler

  private closeOverlay() {
    this.finishView?.destroy();
    this.finishView = null;
    this.claimBar = null;
    this.claimShown = '';
    this.sikayetKutusu = false;
    this.overlayTimers.forEach((t) => (t instanceof Phaser.Tweens.Tween ? t.remove() : t.remove(false)));
    this.overlayTimers = [];
    if (this.overlay) {
      popOut(this, this.overlay);
    }
    this.overlay = null;
    this.overlayKind = 'none';
    if (this.noticeOn) relayoutNotice(this);
  }

  /** Ortalanmış pencere; dim=true ise arkayı karartır ve tıklamayı keser. */
  /** panelli = false: içerik kendi zeminini çizer (K21 puan tablosu kâğıdı). */
  private openOverlay(kind: OverlayKind, w: number, h: number, dim: boolean, cy = GAME_H / 2, panelli = true): Phaser.GameObjects.Container {
    this.closeOverlay();
    this.closeEmoteTray();
    const c = this.add.container(0, 0).setDepth(4000);
    if (dim) {
      const r = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
      c.add(r);
    }
    if (panelli) {
      const g = this.add.graphics();
      panel(g, GAME_W / 2 - w / 2, cy - h / 2, w, h, 22, 0x0c2c21, 0.98, UI.gold, 0.9);
      c.add(g);
    }
    c.setAlpha(0);
    // Tek pencere açılışı (§26 G5): karartma solar, panel ve içerik hafifçe büyür (popIn). İçerik
    // çağıran tarafından hemen eklenir; açılış bir sonraki karede, içerik yerleştikten sonra yapılır.
    if (dim) this.time.delayedCall(0, () => c.active && popIn(this, c));
    else this.tweens.add({ targets: c, alpha: 1, duration: dur(DUR.base), ease: EASE.out });
    this.overlay = c;
    this.overlayKind = kind;
    if (this.noticeOn) relayoutNotice(this);
    return c;
  }

  private updateOverlays() {
    const s = this.s;
    if (s.phase === 'claim' && this.paused) return; // oyun durdu: istek penceresi oyun sürünce açılır
    if (s.phase === 'claim' && s.claim!.queue[0] === 0) {
      // sürdürme: kural kartı ortadayken bekler, kart yerine inince açılır (slideRuleIntro)
      if (claimPromptWaits(this.introPhase, this.ctrl.online)) return;
      // yokken istek çözülüp başka taş için yenisi açıldıysa pencere eski taşı göstermesin (K29 devamı)
      if (this.overlayKind !== 'claim' || this.claimShown !== claimKey(s)) this.showClaimPrompt();
    } else if (this.overlayKind === 'claim') {
      this.closeOverlay();
    }
    if ((s.phase === 'roundOver' || s.phase === 'gameOver') && this.roundShown < s.history.length) {
      this.roundShown = s.history.length;
      if (this.odulYok) kopukOyunuKapat(gameKey(s));
      this.pencereYolda = !this.tutorial;
      this.sonTastanSonra(this.resultDelay, () => {
        this.pencereYolda = false;
        if (this.tutorial) this.tutorial.complete();
        else this.showRoundResult();
      });
    }
  }

  private showClaimPrompt() {
    const s = this.s;
    const cl = s.claim!;
    const cx = GAME_W / 2;
    const cy = this.tutorial ? 350 : DECK.y; // öğreticide anlatım kutusunun altında (kutu okunabilsin)
    const c = this.openOverlay('claim', 470, 176, false, cy);
    c.add(this.add.image(cx - 170, cy - 2, tileKey(cl.tile)).setScale(0.66));
    // uzun ad (16, testte 32 karakter) kartın sağ iç kenarını (24 px) aşmaz: önce küçülür, sonra ad "…" ile kısalır, ek kalır
    const fromName = s.players[cl.from].name;
    const ek = possessive(fromName).slice(fromName.length);
    const fromT = txt(this, cx - 112, cy - 70, `${fromName}${ek} taşı`, 20, '#fff', 900);
    const fromMax = cx + 235 - 24 - (cx - 112);
    while (fromT.width > fromMax && Number.parseFloat(String(fromT.style.fontSize)) > 15) fromT.setFontSize(Number.parseFloat(String(fromT.style.fontSize)) - 1);
    for (let n = fromName.length - 1; n > 0 && fromT.width > fromMax; n--) fromT.setText(`${fromName.slice(0, n).trimEnd()}…${ek} taşı`);
    c.add(fromT);
    c.add(
      txt(
        this,
        cx - 112,
        cy - 40,
        cl.pair
          ? 'ÇİFTİ SENDE! Sıradakinden önce sen alırsın:\nyan taş + ortadan 1 taş (+2 taş).'
          : 'Sıradaki almadı. İstersen yan taşı\nortadan 1 taşla birlikte alırsın (+2 taş).',
        14,
        cl.pair ? UI.goldHex : UI.muted,
        cl.pair ? 900 : 700,
      ),
    );
    const answer = (want: boolean) => {
      if (this.overlayKind !== 'claim') return;
      this.closeOverlay();
      this.humanAct({ type: 'claim', want });
    };
    c.add(new Button(this, cx + 10, cy + 42, 130, 50, cl.pair ? 'ÇİFTİ BENDE' : 'İSTE', () => answer(true), UI.green, cl.pair ? 15 : 19));
    this.claimYesRect = { x: cx + 10 - 65, y: cy + 42 - 25, w: 130, h: 50 };
    c.add(new Button(this, cx + 158, cy + 42, 130, 50, 'PAS', () => answer(false), UI.red, 19));
    const bar = this.add.graphics();
    c.add(bar);
    const prog = { v: 1 };
    this.claimShown = claimKey(s);
    const draw = () => {
      bar.clear();
      bar.fillStyle(0xffffff, 0.12);
      bar.fillRoundedRect(cx - 215, cy + 76, 430, 6, 3);
      bar.fillStyle(prog.v > 0.3 ? UI.gold : UI.red, 1);
      bar.fillRoundedRect(cx - 215, cy + 76, 430 * prog.v, 6, 3);
    };
    draw();
    c.setScale(0.92);
    c.setPosition((GAME_W / 2) * 0.08, cy * 0.08);
    this.tweens.add({ targets: c, scale: 1, x: 0, y: 0, duration: 220, ease: 'Back.easeOut' });
    sfx.pop();
    haptic(HAPTIC.medium);
    // öğreticide süre yok (oyuncu acele etmeden okusun)
    if (!this.tutorial) {
      const run = (from: number, ms: number) => {
        prog.v = from;
        const tw = this.tweens.add({ targets: prog, v: 0, duration: ms, onUpdate: draw, onComplete: () => answer(false) });
        this.overlayTimers.push(tw);
        return tw;
      };
      let tw = run(1, CLAIM_SECONDS * 1000);
      this.claimBar = { prog, resync: (v, ms) => { tw.remove(); tw = run(v, ms); draw(); } };
      this.syncClaimBar();
    }
  }

  /** İstek penceresinin süre çubuğu (online): sunucunun kalan süresine göre; arka plandan dönüşte de. */
  private claimBar: { prog: { v: number }; resync: (v: number, ms: number) => void } | null = null;
  private claimShown = '';

  private syncClaimBar() {
    const bar = this.claimBar;
    if (!bar || this.overlayKind !== 'claim' || !this.ctrl.online) return;
    const c = (this.ctrl as { clock?: { round: number; phase: string; seat: number; endsAt: number } | null }).clock;
    if (!c || c.phase !== 'claim' || c.seat !== 0 || c.round !== this.s.roundIndex) return;
    const ms = Math.max(0, c.endsAt - Date.now());
    const v = Math.min(1, ms / (CLAIM_SECONDS * 1000));
    if (Math.abs(bar.prog.v - v) > 0.04) bar.resync(v, ms);
  }

  /** El başı şeridinin ekranda kalma süresi (rastgele modda çark döndüğü için daha uzun). */
  private get bannerMs() {
    return this.s.ruleOrder === 'random' ? 3300 : 2500;
  }

  /** Rastgele modda kural adı çark gibi döner, yavaşlayıp gerçek kurala oturur. */
  private spinContract(
    nameT: Phaser.GameObjects.Text,
    descT: Phaser.GameObjects.Text | TasliYazi,
    finalName: string,
    startAt = 420,
    finalColor: string = UI.goldHex,
    done?: () => void,
  ) {
    descT.setAlpha(0);
    nameT.setText('Kural seçiliyor…');
    this.spinning = true;
    this.updateHud();
    const names = CONTRACTS.map((c) => c.name);
    const steps = [70, 70, 75, 80, 90, 100, 115, 135, 160, 195, 240];
    let t = startAt;
    let prev = '';
    steps.forEach((d, i) => {
      t += d;
      const last = i === steps.length - 1;
      this.time.delayedCall(t, () => {
        if (!nameT.active) {
          this.spinning = false;
          return;
        }
        if (last) {
          nameT.setText(finalName).setColor(finalColor);
          this.spinning = false;
          this.updateHud();
          done?.();
          this.tweens.add({ targets: nameT, scale: { from: 1.25, to: 1 }, duration: 260, ease: 'Back.easeOut' });
          this.tweens.add({ targets: descT, alpha: 1, duration: 250 });
          sfx.pop();
          return;
        }
        let n = names[Math.floor(Math.random() * names.length)];
        if (n === prev) n = names[(names.indexOf(n) + 1) % names.length];
        prev = n;
        nameT.setText(n);
        sfx.select();
      });
    });
  }

  private showRoundResult() {
    // n42-balon: masadaki konuşma balonları pencerenin altında kalmasın: pencere açılırken söner
    for (const b of this.seatBubbles) {
      const c = b.c;
      if (!c?.active) continue;
      this.tweens.killTweensOf(c);
      this.tweens.add({ targets: c, alpha: 0, duration: dur(140), onComplete: () => c.destroy() });
      b.c = null;
    }
    const s = this.s;
    const r = s.history[s.history.length - 1];
    if (!r) return;
    const cx = GAME_W / 2;
    const W = 880;
    const H = s.mode === 'team' ? 660 : 620;
    const top = GAME_H / 2 - H / 2;
    const c = this.openOverlay('round', W, H, true);
    const roundNo = this.ctrl.game.roundNumber;
    c.add(header(this, cx, top, `EL ${roundNo} · ${resultName(s, r, s.history.length - 1).toLocaleUpperCase('tr')}`));
    const title =
      r.winner === null ? 'Ortada taş kalmadı' : r.winner === 0 ? 'Eli sen bitirdin!' : `${s.players[r.winner].name} eli bitirdi`;
    c.add(
      txt(this, cx, top + 54, title, 30, r.winner === 0 ? UI.goldHex : '#ffffff', 900)
        .setOrigin(0.5)
        .setStroke('#06191b', 6),
    );

    // --- çarpan şeridi: nasıl bitildi × hangi el = toplam çarpan
    const m = r.multiplier;
    if (r.winner !== null && r.finishType) {
      this.multiplierStrip(c, cx, top + 106, r);
      const team = s.mode === 'team';
      const fin = FINISH_BONUS * m;
      const expl =
        m > 1
          ? `${team ? 'Bitiren takım' : 'Bitiren'}: ${FINISH_BONUS} × ${m} = ${fin}  ·  ${team ? 'karşı takımın' : 'diğerlerinin'} el cezası ×${m}`
          : `${team ? 'Bitiren takım' : 'Bitiren'}: ${FINISH_BONUS}  ·  elde kalan taşlar olduğu gibi yazılır`;
      c.add(txt(this, cx, top + 153, expl, 15, UI.muted, 800).setOrigin(0.5));
    } else {
      c.add(txt(this, cx, top + 106, noWinnerLine(r, resultName(s, r, s.history.length - 1)), 17, UI.cream, 800).setOrigin(0.5));
      // §74: deste bitti — masanın son hâli (bitiren şeridi olmadan aynı pencere)
      if (!this.mode.preview) c.add(new Button(this, cx, top + 143, 200, 34, 'Masayı gör ›', () => this.openFinishView(), UI.slate, 16));
    }

    // --- tablo (§26 E1–E3): toplam puana göre sıralı (düşük üstte), sıra no ve önceki ele göre ▲▼;
    // takım modunda takım blokları. Sütunlar: Istaka · Elde kalan (kendi cezası) · Eşiyle bu el (takım) · Toplam.
    const team = s.mode === 'team';
    const x0 = cx - 410;
    const hy = top + 176;
    // Bu elde ek ceza yazıldıysa "Cezalar" sütunu açılır: tür tür, elde kalanın çarpanından ayrı.
    const cezali = !!r.extraParts;
    const X = !cezali
      ? { rack: x0 + 286, own: team ? x0 + 560 : x0 + 610, ceza: 0, mate: x0 + 672, total: x0 + 770 }
      : team
        ? { rack: x0 + 252, own: x0 + 468, ceza: x0 + 592, mate: x0 + 705, total: x0 + 780 }
        : { rack: x0 + 286, own: x0 + 510, ceza: x0 + 646, mate: 0, total: x0 + 770 };
    if (cezali) c.add(txt(this, X.ceza, hy, 'Cezalar', 14, UI.muted, 900).setOrigin(0.5));
    c.add(txt(this, X.rack + 75, hy, 'Istaka', 14, UI.muted, 900).setOrigin(0.5));
    c.add(txt(this, X.own, hy, 'Elde kalan', 14, UI.muted, 900).setOrigin(0.5));
    if (team) c.add(txt(this, X.mate, hy, 'Eşiyle bu el', 14, UI.muted, 900).setOrigin(0.5));
    c.add(txt(this, X.total, hy, 'Toplam', 14, UI.muted, 900).setOrigin(0.5));
    // Her satır (takımda her blok) kendi kabında: önceki sıradan yeni sırasına kayar (§26 G4).
    // C/G o an çizilen satırın kabı ve çizimi; yardımcılar bunlara ekler.
    let C: Phaser.GameObjects.Container = c;
    let G = this.add.graphics();
    c.add(G);
    const newRow = () => {
      C = this.add.container(0, 0);
      c.add(C);
      G = this.add.graphics();
      C.add(G);
      return C;
    };
    const hasPrev = s.history.length > 1;
    // El sonu hareketleri (§26 G4): pencere açıldıktan sonra başlar; "Animasyon: az"da hepsi anında.
    const animate = decorative();
    const T0 = 380; // satır kayması ve sayma bu kadar sonra başlar (pencere açılışı bitsin)
    const ROW_SLIDE = 300;
    const COUNT = 500;
    const slide = (box: Phaser.GameObjects.Container, dy: number) => {
      if (!animate || !dy || !hasPrev) return;
      box.y += dy; // önceki sırasının yerinde başlar (göreli: pencere açılışı konumu kaydırır)
      if (dy > 0) c.bringToTop(box); // yükselen satır inenlerin üstünden geçer
      this.overlayTimers.push(this.tweens.add({ targets: box, y: `-=${dy}`, delay: T0, duration: ROW_SLIDE, ease: 'Cubic.easeInOut' }));
    };
    const signed = (v: number) => `${v > 0 ? '+' : ''}${v}`;
    const countUp = (t: Phaser.GameObjects.Text, from: number, to: number, show: (v: number) => string) => {
      if (!animate || from === to) return;
      t.setText(show(from));
      this.overlayTimers.push(
        this.tweens.addCounter({
          from,
          to,
          delay: T0,
          duration: COUNT,
          ease: EASE.out,
          onUpdate: (tw) => t.active && t.setText(show(Math.round(tw.getValue() ?? to))),
          onComplete: () => t.active && t.setText(show(to)),
        }),
      );
    };
    // oyuncunun bu elde kendi yazdığı ve hesabı (§74 penceresi de aynı hesabı gösterir: view/finishPlan)
    const pill = (x: number, y: number, d: number, calc: string, red: boolean) => {
      const pc = d < 0 ? 0x21a957 : d > 0 ? 0xe8483c : 0x3d5f63;
      G.fillStyle(0x06191b, 1);
      G.fillRoundedRect(x - 50, y - 26, 100, 36, 18);
      G.fillStyle(pc, 1);
      G.fillRoundedRect(x - 48, y - 24, 96, 32, 16);
      const dt = txt(this, x, y - 8, signed(d), 20, '#ffffff', 900).setOrigin(0.5);
      C.add(dt);
      countUp(dt, 0, d, signed);
      // takım satırı daha alçak: hesap yazısı satırın alt çizgisine değmesin
      if (calc) C.add(txt(this, x, y + (team ? 18 : 20), calc, 13, red ? UI.redHex : UI.muted, 900).setOrigin(0.5));
    };
    const rankMark = (x: number, y: number, rank: number, prevRank: number) => {
      C.add(txt(this, x, y - (hasPrev && prevRank !== rank ? 7 : 0), `${rank}`, 20, rank === 1 ? UI.goldHex : UI.cream, 900).setOrigin(0.5));
      if (hasPrev && prevRank !== rank) {
        const up = rank < prevRank;
        C.add(txt(this, x, y + 13, up ? '▲' : '▼', 14, up ? UI.greenHex : UI.redHex, 900).setOrigin(0.5));
      }
    };
    // toplam: önceki toplamdan yeni toplama sayar
    const totalText = (x: number, y: number, score: number, delta: number, size: number) => {
      const t = txt(this, x, y, `${score}`, size, UI.goldHex, 900).setOrigin(0.5).setStroke('#06191b', 4);
      C.add(t);
      countUp(t, score - delta, score, (v) => `${v}`);
    };
    const order = <T,>(items: T[], total: (x: T) => number, now: (x: T) => number) => {
      const cur = [...items].sort((a, b) => total(a) - total(b) || now(a) - now(b));
      const prev = [...items].sort((a, b) => total(a) - now(a) - (total(b) - now(b)));
      return cur.map((x, k) => ({ x, rank: k + 1, prevRank: prev.indexOf(x) + 1 }));
    };
    const playerRow = (i: number, y: number, h: number, indent: number, rank?: { rank: number; prevRank: number }) => {
      const p = s.players[i];
      const win = r.winner !== null && (team ? teamOf(i) === teamOf(r.winner) : i === r.winner);
      const isWinner = i === r.winner;
      const rx0 = x0 + indent;
      G.fillStyle(0x06191b, win ? 0.85 : 0.6);
      G.fillRoundedRect(rx0, y - h / 2, 820 - indent, h, 18);
      G.lineStyle(isWinner ? 3 : 2, isWinner ? UI.gold : team ? TEAMS[teamOf(i)].color : win ? 0x21a957 : UI.stroke, isWinner ? 1 : team ? 0.55 : win ? 0.8 : 0.25);
      G.strokeRoundedRect(rx0, y - h / 2, 820 - indent, h, 18);
      if (rank) rankMark(rx0 + 22, y, rank.rank, rank.prevRank);
      const ax = rx0 + (rank ? 62 : 34);
      const col = p.color ?? [0x3b8fe6, 0xd9534f, 0x8e5bd6, 0xe0962a][i % 4];
      // seçili çerçeve (kozmetik; K11 ile herkesinki görünür)
      C.add(avatar(this, G, ax, y, 19, col, p.avatar ?? adHarfi(p.name), this.frameOf(i)));
      if (p.owner) C.add(ownerSeal(this, ax - 15, y - 15, 7));
      if (ciftOkeyOn(p.ciftOkey)) C.add(ciftOkeySeal(this, ax - 15, y + 15, 8, undefined, !!ciftOkeyOn(p.ciftOkeyMor)));
      if (isWinner) {
        G.fillStyle(0x06191b, 1);
        star8(G, ax + 18, y + 17, 12, 0.72);
        G.fillStyle(UI.gold, 1);
        star8(G, ax + 18, y + 17, 10, 0.72);
        // puanlar yerine oturunca bitirenin yıldızından küçük kıvılcım (12 parçacık)
        if (animate) this.overlayTimers.push(this.time.delayedCall(T0 + COUNT, () => this.sparkBurst(ax + 18, y + 17, 12, 0.5)));
      }
      const nx = ax + 32;
      C.add(fitName(txt(this, nx, y - 9, '', 19, isWinner ? UI.goldHex : '#ffffff', 900).setOrigin(0, 0.5), p.name, (p.hand.length ? X.rack : nx + 300) - nx - 12, 19));
      const subline = isWinner ? 'BİTİRDİ' : p.hand.length ? `${p.hand.length} taş kaldı` : '';
      C.add(txt(this, nx, y + 13, subline, 13, isWinner ? UI.goldHex : UI.muted, 900).setOrigin(0, 0.5));
      // elde kalan taşlar: ıstaka simgesi (taşlar sırtı dönük); dokununca o oyuncunun ıstakası
      if (p.hand.length) {
        const rx = X.rack;
        // K11: o oyuncunun ıstakası
        C.add(rackImage(this, this.rackOf(i), rx, y - 24, 150, 30, [], 7));
        const n = Math.min(p.hand.length, 15);
        for (let k = 0; k < n; k++) C.add(this.add.image(rx + 11 + k * 9.2, y - 9, 'tile-back').setScale(0.1));
        C.add(txt(this, rx + 75, y + 17, `${p.hand.length} taş · Istakayı gör ›`, 14, UI.goldHex, 900).setOrigin(0.5));
        const z = this.add.zone(rx + 75, y, 170, h).setInteractive({ useHandCursor: true });
        C.add(z);
        pressable(z, () => this.showRackView(i), 12);
      } else if (isWinner && r.finishType) {
        // §74: bitirenin satırında "Biten el" hücresi (bitiren taş(lar), kat); dokununca tek pencere
        const rx = X.rack;
        G.fillStyle(0x06191b, 1).fillRoundedRect(rx - 2, y - 26, 154, 34, 10);
        G.fillStyle(0x0f4a3a, 1).fillRoundedRect(rx, y - 24, 150, 30, 9);
        G.lineStyle(2, UI.gold, 1).strokeRoundedRect(rx, y - 24, 150, 30, 9);
        C.add(this.add.image(rx + 20, y - 9, icon('trophy')).setDisplaySize(20, 20).setTint(UI.gold));
        const fin = s.finishTiles;
        fin.forEach((t, k) => C.add(this.add.image(rx + 75 + (k - (fin.length - 1) / 2) * 23, y - 10, tileKey(t)).setScale(0.18)));
        if (m > 1) {
          G.fillStyle(UI.gold, 1).fillRoundedRect(rx + 112, y - 20, 32, 22, 11);
          C.add(inkCenterY(txt(this, rx + 128, 0, `×${m}`, 13, '#3a2600', 900).setOrigin(0.5), y - 9));
        }
        C.add(txt(this, rx + 75, y + 17, 'Biten el · gör ›', 14, UI.goldHex, 900).setOrigin(0.5));
        const z = this.add.zone(rx + 75, y, 170, h).setInteractive({ useHandCursor: true });
        C.add(z);
        pressable(z, () => this.openFinishView(), 12);
      }
      const cz = penaltyRows(r, i, team);
      if (cz) {
        pill(X.own, y, cz.hand, cz.calc, false);
        cz.rows.forEach((x, k) =>
          C.add(txt(this, X.ceza, y + (k - (cz.rows.length - 1) / 2) * 17, `${x.name}  +${x.amount}`, 13, UI.redHex, 900).setOrigin(0.5)),
        );
        if (!cz.rows.length) C.add(txt(this, X.ceza, y, '–', 16, UI.muted, 900).setOrigin(0.5));
      } else {
        const pt = seatPoints(r, i, team);
        pill(X.own, y, pt.own, pt.calc, pt.extra);
      }
      if (!team) totalText(X.total, y, p.score, r.deltas[i], 24);
    };

    if (!team) {
      const ranked = order([0, 1, 2, 3], (i) => s.players[i].score, (i) => r.deltas[i]);
      ranked.forEach(({ x: i, rank, prevRank }, k) => {
        const box = newRow();
        playerRow(i, top + 220 + k * 72, 62, 0, { rank, prevRank });
        slide(box, (prevRank - rank) * 72);
      });
    } else {
      // takım blokları: başlık (rozet, ad, sıra, eşiyle bu el, toplam) + iki oyuncu
      const ranked = order([0, 1], (t) => s.players[t].score, (t) => r.deltas[t]);
      ranked.forEach(({ x: t, rank, prevRank }, k) => {
        const by0 = top + 196 + k * 166;
        const box = newRow();
        const tm = TEAMS[t];
        G.fillStyle(tm.color, 0.22);
        G.fillRoundedRect(x0, by0, 820, 34, 14);
        G.lineStyle(2, tm.color, 0.8);
        G.strokeRoundedRect(x0, by0, 820, 34, 14);
        rankMark(x0 + 22, by0 + 17, rank, prevRank);
        C.add(teamBadge(this, x0 + 56, by0 + 17, t, 11));
        const names = s.players.filter((p) => teamOf(p.seat) === t).map((p) => p.name).join(' + ');
        C.add(fitName(txt(this, x0 + 76, by0 + 17, '', 16, tm.hex, 900).setOrigin(0, 0.5), `${tm.name}${t === 0 ? ' (sen)' : ''} · ${names}`, 560, 16));
        const d = r.deltas[t];
        const md = txt(this, X.mate, by0 + 17, signed(d), 19, d < 0 ? UI.greenHex : d > 0 ? UI.redHex : '#ffffff', 900).setOrigin(0.5);
        C.add(md);
        countUp(md, 0, d, signed);
        totalText(X.total, by0 + 17, s.players[t].score, d, 22);
        s.players
          .map((p) => p.seat)
          .filter((i) => teamOf(i) === t)
          .forEach((i, j) => playerRow(i, by0 + 72 + j * 62, 56, 24));
        slide(box, (prevRank - rank) * 166);
      });
    }

    // dipnot iki satır: ikincisi düğmeye değmesin
    const noteT = txt(this, cx, top + H - (team ? 112 : 122), roundNote(r, team), 15, UI.muted, 800, { align: 'center', wordWrap: { width: 800 } }).setOrigin(0.5);
    c.add(noteT);
    const last = s.phase === 'gameOver';
    const by = top + H - 56; // N41: alt sıra düğmelerinin dudağı pencere kenarından 24 px yukarıda biter (merkez = alt kenar − 24 − yükseklik/2)
    if (this.mode.preview) {
      const pv = this.mode.preview;
      c.add(new Button(this, cx - 135, by, 240, 60, 'Yeniden Dene', () => this.scene.restart({ mode: 'solo', preview: pv }), UI.slate, 21));
      c.add(new Button(this, cx + 135, by, 240, 60, 'Önizlemeler', () => this.scene.start('preview'), UI.green, 21));
      return;
    }
    let hazirYaz = () => {};
    const nextBtn = new Button(this, cx, by, 280, 64, last ? 'Sonuçlar' : 'Sonraki El', () => {
      if (last) this.showFinal();
      else if (this.ctrl instanceof OnlineController && this.ctrl.nextReady) {
        sfx.select();
        this.ctrl.hazirCevir();
        hazirYaz();
      } else this.humanAct({ type: 'nextRound' });
    }, UI.green, 24).setIcon(icon(last ? 'trophy' : 'play'), 30);
    c.add(nextBtn);
    // K8 N18 A: online el sonunda yeni el sunucuda kendiliğinden başlar; düğmede kalan saniye, son 5 sn amber
    // Sonraki el bağlı herkes hazır verince 3-2-1 ile başlar (hazır veren yeniden basıp vazgeçebilir);
    // maçta süre de işler, kurulan odada hazır vermeyen eli istediği kadar inceler.
    const oc = this.ctrl instanceof OnlineController ? this.ctrl : null;
    if (!last && oc && (oc.nextReady || oc.nextAt)) {
      let label = '';
      let color = -1;
      let info = '';
      const tick = () => {
        if (!nextBtn.active || oc.game.state.phase !== 'roundOver') return;
        const d = oc.hazirDurumu();
        const v = nextRoundView(d.ready, d.go, oc.presence, oc.game.state.players, d.leftMs);
        if (v.label !== label) nextBtn.setLabel((label = v.label));
        const col = v.tone === 'wait' ? UI.slate : v.tone === 'amber' ? 0xf59e0b : UI.green;
        if (col !== color) nextBtn.setColor((color = col));
        if (v.info !== info) noteT.setText((info = v.info) || roundNote(r, team)).setColor(v.info ? UI.goldHex : UI.muted);
      };
      hazirYaz = tick;
      tick();
      const ev = this.time.addEvent({ delay: 250, loop: true, callback: tick });
      nextBtn.once('destroy', () => ev.remove());
    }
    // Güncelleme bildirimi (§36 B1/B3): el bitince, puan notunun yerine altın satır + Güncelle.
    // "Sonraki El" ertelemektir; bildirim sonraki el sonunda yeniden çıkar. Oyun sonunda (Sonuçlar)
    // çıkmaz: kürsü ve ödül ikiye katlama atlanmasın, "masana dönersin" de doğru olmazdı — oyuncu
    // menüye dönünce kart görünür.
    if (!last) {
      let shown = false;
      const showUpdate = () => {
        if (shown || !c.active) return;
        shown = true;
        noteT.setVisible(false);
        // pencere açılınca (popIn) içerik iç kaba taşınır ve koordinatlar kayar: yeni parçalar
        // düğmeyle aynı kaba, düğmenin o anki konumuna göre yerleşir (bildirim sonradan da gelebilir)
        const host = nextBtn.parentContainer ?? c;
        const ox = nextBtn.x - cx;
        const oy = nextBtn.y - by;
        nextBtn.x += 150;
        const line = txt(this, 0, top + H - 100 + oy, 'Yeni sürüm hazır · birkaç saniyede masana dönersin', 22, '#ffd36b', 900).setOrigin(0, 0.5);
        const sp = this.add.image(0, top + H - 102 + oy, icon('sparkle')).setScale(30 / 96).setTint(UI.gold);
        const lx = cx + ox - (line.width + 36) / 2;
        sp.setX(lx + 15);
        line.setX(lx + 36);
        host.add([sp, line, new Button(this, cx + ox - 150, by + oy, 250, 64, 'Güncelle', () => this.updateFromRoundEnd(), UI.amber, 24)]);
      };
      if (updatePending()) showUpdate();
      const off = onUpdate(showUpdate);
      c.once('destroy', off);
      void checkUpdate();
    }
  }

  /**
   * El sonunda Güncelle (§36 B4): botlu oyunda kayıt yazılır ve açılınca kaldığı elden sürer;
   * online oyunda oturum (sessionStorage) aynı odaya ve koltuğa döndürür (§29).
   */
  private updateFromRoundEnd() {
    const local = !this.ctrl.online && !this.tutorial && !this.mode.preview;
    this.input.enabled = false; // yeniden yükleme sürerken ikinci basış olmasın
    applyUpdate({
      resume: local,
      beforeReload: () => {
        if (local) writeSave(this.ctrl.game.state);
      },
    });
  }

  /**
   * El sonunda bir oyuncunun ıstakası: taşlar oyuncunun dizdiği gibi (online'da sunucudan gelen
   * dizilim; botlarda per gruplarına göre). Sonuç ekranının üstünde açılır, dokununca kapanır.
   */
  /** Koltuğun ıstakası (K11): kendin için profildeki seçim, diğerleri için kartla gelen. */
  private rackOf(seat: number): string | undefined {
    return seat === 0 ? withThemePreview(profile()).rackTheme : this.s.players[seat]?.card?.rack;
  }

  /** Koltuğun çerçevesi (K11, §37 B5): kendin için profildeki seçim, diğerleri için kartla gelen. */
  private frameOf(seat: number): string {
    return seat === 0 ? withThemePreview(profile()).frame : (this.s.players[seat]?.card?.frame ?? 'frame-yok');
  }

  /** §74 "Biten el" tek pencere: el sonu tablosunun üstünde; el sonu penceresi kapanınca o da kapanır. */
  private finishView: Phaser.GameObjects.Container | null = null;
  private openFinishView() {
    const r = this.s.history[this.s.history.length - 1];
    if (!r || this.finishView?.active) return;
    if (!this.mode.vitrin) sfx.select();
    this.finishView = showFinishView(this, {
      state: this.s,
      result: r,
      roundNo: this.ctrl.game.roundNumber,
      rackOf: (seat) => this.rackOf(seat),
      rackOrder: (seat) => {
        const p = this.s.players[seat];
        const own = seat === 0 ? toRackLayout(this.slots) : (this.ctrl.racks?.[seat] ?? null);
        return flatRack(rackRows(p.hand, own));
      },
      onClose: () => (this.finishView = null),
    });
  }

  private showRackView(seat: number): Phaser.GameObjects.Container | undefined {
    const p = this.s.players[seat];
    if (!p?.hand.length) return;
    if (!this.mode.vitrin) sfx.select();
    // dizilim: kendi ıstakam aynen (eklenti dahil); online'da sunucudan gelen; yoksa per gruplarına göre
    const own = seat === 0 ? toRackLayout(this.slots) : (this.ctrl.racks?.[seat] ?? null);
    const rows = rackRows(p.hand, own);
    const step = rows.length > 2; // eklentide (üçüncü sıra) taş var (§39 A4)
    const cols = Math.max(...rows.map((r) => r.length));
    const c = this.add.container(0, 0).setDepth(4600);
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive();
    c.add(dim);
    const W = 980;
    const H = 330 + (step ? 88 : 0);
    const cx = GAME_W / 2;
    const top = GAME_H / 2 - H / 2;
    const g = this.add.graphics();
    panel(g, cx - W / 2, top, W, H, 22, 0x0c2c21, 0.98, UI.gold, 0.9);
    c.add(g);
    c.add(header(this, cx, top, `${p.name.toLocaleUpperCase('tr')} · ISTAKA`));
    const known = seat === 0 || !!this.ctrl.racks?.[seat];
    const note = known ? '' : p.isBot ? ' · bot: perlere göre dizili' : ' · dizilimi gelmedi, perlere göre dizildi';
    // K11: o oyuncunun ıstakası (herkes görür)
    const rackId = this.rackOf(seat);
    c.add(txt(this, cx, top + 44, `${p.hand.length} taş kaldı${note} · ıstaka: ${rackName(rackId)}`, 15, UI.muted, 800).setOrigin(0.5, 0));
    // ıstaka tahtası (eklentide taş varsa altında, rayın koyu ahşabıyla üçüncü sıra; taşlar tam görünür)
    const bw = W - 60;
    if (step) {
      g.fillStyle(0x2a1406, 1);
      g.fillRoundedRect(cx - bw / 2, top + 250, bw, 104, 14);
      g.fillStyle(0x6b3f1b, 1);
      g.fillRoundedRect(cx - bw / 2 + 5, top + 255, bw - 10, 94, 12);
      g.fillStyle(0x5a3a1c, 1);
      g.fillRect(cx - bw / 2 + 5, top + 346, bw - 10, 4);
    }
    c.add(rackImage(this, rackId, cx - bw / 2, top + 76, bw, 190, [92, 178], 14));
    const pitch = Math.min(60, (bw - 30) / cols);
    const sc = Math.min(RACK.scale, (pitch - 2) / (TILE_W - 8));
    const x0 = cx - (cols * pitch) / 2 + pitch / 2;
    rows.forEach((row, r) =>
      row.forEach((id, col) => {
        const t = id === null ? undefined : p.hand.find((h) => h.id === id);
        if (t) c.add(this.add.image(x0 + col * pitch, top + 126 + r * 88, tileKey(t)).setScale(sc));
      }),
    );
    c.add(txt(this, cx, top + H - 34, 'Kapatmak için dokun', 14, UI.muted, 800).setOrigin(0.5));
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 150 });
    const close = () => this.tweens.add({ targets: c, alpha: 0, duration: 120, onComplete: () => c.destroy() });
    onTap(dim, close);
    const z = this.add.zone(cx, GAME_H / 2, W, H).setInteractive();
    c.add(z);
    onTap(z, close);
    return c;
  }

  /** Ucuz kutlama: tek patlamalık kıvılcım (en çok `n` parçacık), pencerelerin üstünde; kendini siler. */
  private sparkBurst(x: number, y: number, n: number, scale = 0.7) {
    if (!decorative()) return;
    const p = this.add.particles(0, 0, 'spark', {
      speed: { min: 90, max: 260 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 450, max: 850 },
      scale: { start: scale, end: 0 },
      gravityY: 220,
      blendMode: 'ADD',
      tint: [0xffffff, 0xffe9a8, 0xffd56b],
      emitting: false,
    });
    p.setDepth(4001);
    p.explode(Math.min(n, 24), x, y);
    this.time.delayedCall(1000, () => p.destroy());
  }

  /** "[okey taşları] Okey ile bitiş ×2 · Çift Eli ×2 = ×4" rozet şeridi. */
  private multiplierStrip(c: Phaser.GameObjects.Container, cx: number, y: number, r: RoundResult) {
    const ft = r.finishType!;
    const parts: { label: string; mult: number; jokers: number; color: number }[] = [
      { label: FINISH_NAMES[ft], mult: FINISH_MULT[ft], jokers: ft === 'ciftOkey' ? 2 : ft === 'okey' ? 1 : 0, color: ft === 'normal' ? UI.stroke : UI.gold },
    ];
    if (r.ciftEli) parts.push({ label: 'Çift Eli', mult: 2, jokers: 0, color: 0xc39bff });
    const chipH = 46;
    const labels = parts.map((p) => txt(this, 0, y, p.label, 17, '#ffffff', 900).setOrigin(0, 0.5));
    const widths = parts.map((p, i) => 20 + p.jokers * 26 + (p.jokers ? 8 : 0) + labels[i].width + 56);
    const opW = 34;
    const totalW = 100;
    const full = widths.reduce((a, b) => a + b, 0) + opW * parts.length + totalW;
    let x = cx - full / 2;
    const g = this.add.graphics();
    c.add(g);
    parts.forEach((p, i) => {
      if (i > 0) c.add(txt(this, x - opW / 2, y, '·', 28, UI.muted, 900).setOrigin(0.5));
      const w = widths[i];
      g.fillStyle(0x06191b, 1);
      g.fillRoundedRect(x - 2, y - chipH / 2 - 2, w + 4, chipH + 4, 22);
      g.fillStyle(0x184a50, 1);
      g.fillRoundedRect(x, y - chipH / 2, w, chipH, 20);
      g.lineStyle(2.5, p.color, 1);
      g.strokeRoundedRect(x + 1, y - chipH / 2 + 1, w - 2, chipH - 2, 19);
      let tx = x + 16;
      for (let k = 0; k < p.jokers; k++) c.add(this.add.image(tx + 11 + k * 26, y, 'tile-joker').setScale(0.3).setAngle(k ? 6 : -6));
      tx += p.jokers * 26 + (p.jokers ? 8 : 0);
      labels[i].setX(tx);
      c.add(labels[i]);
      c.add(txt(this, x + w - 14, y, `×${p.mult}`, 21, p.mult > 1 ? UI.goldHex : UI.muted, 900).setOrigin(1, 0.5));
      x += w + opW;
    });
    c.add(txt(this, x - opW / 2, y, '=', 26, UI.muted, 900).setOrigin(0.5));
    // toplam çarpan: safran rozet (×1'de sade)
    // rozet kendi kabında: çarpan varsa (okey ×2, çift okey ×4, Çift Eli) şeride "damga" gibi iner (§26 G4)
    const m = r.multiplier;
    const tx = x + totalW / 2;
    const st = this.add.container(tx, y);
    c.add(st);
    const sg = this.add.graphics();
    st.add(sg);
    sg.fillStyle(0x06191b, 1);
    star8(sg, 0, 0, 38, 0.8);
    sg.fillStyle(m > 1 ? 0xbd6d06 : 0x123c41, 1);
    star8(sg, 0, 0, 34, 0.8);
    sg.fillStyle(m > 1 ? UI.gold : 0x1c5158, 1);
    star8(sg, 0, -3, 34, 0.8);
    st.add(txt(this, 0, 0, `×${m}`, 28, m > 1 ? '#5a3300' : UI.cream, 900).setOrigin(0.5));
    if (m > 1 && decorative()) {
      st.setScale(2.6).setAlpha(0).setAngle(-16);
      this.overlayTimers.push(
        this.tweens.add({
          targets: st,
          scale: 1,
          alpha: 1,
          angle: -4,
          delay: 260,
          duration: 230,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            if (!st.active) return;
            sfx.stamp();
            haptic(HAPTIC.medium);
            // basılan mürekkep halkası + hafif sekme
            const ring = this.add.graphics();
            ring.lineStyle(4, UI.gold, 0.9);
            ring.strokeCircle(0, 2, 42);
            st.addAt(ring, 0);
            this.tweens.add({ targets: ring, scale: 1.7, alpha: 0, duration: 420, ease: EASE.out, onComplete: () => ring.destroy() });
            this.tweens.add({ targets: st, scale: 1.08, duration: 70, yoyo: true, ease: EASE.out });
          },
        }),
      );
    }
  }

  // ================================================================ okeyle bitiş kutlaması

  /**
   * Okeyle bitiş kutlaması — dört kademe, her biri farklı görünür ve duyulur:
   *  okey            : altın ışınlar, dönerek büyüyen tek okey, fanfar (×2)
   *  çift okey       : iki okey iki yandan çarpışır, şok dalgası, harf harf başlık, altın yağmuru, gong + büyük fanfar (×4)
   *  + Çift Eli      : mor-altın kraliyet teması, çarpan damgası gözle görülür ikiye katlanır (×4 / ×8), ek patlamalar
   */
  private okeyCelebration(winner: number, double: boolean, mult: number, ciftEli = false) {
    const cx = GAME_W / 2;
    const cy = 300;
    const c = this.add.container(0, 0).setDepth(3800);
    const total = this.celebrationMs(double, ciftEli);
    const royal = ciftEli;
    const gold = 0xffd56b;
    const accent = royal ? 0xc28cf0 : 0xfff1c2;

    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, royal ? 0x12051f : 0x000000, 1).setOrigin(0).setAlpha(0);
    c.add(dim);
    this.tweens.add({ targets: dim, alpha: double ? 0.84 : 0.74, duration: 260 });
    // K9: el bitti, ipucu şeridi (STATUS, y 475) bayatladı ve karartmanın arkasından alt yazının (y 494) altında seçiliyordu;
    // kutlama süresince söner, sonra geri gelir
    this.tweens.add({ targets: this.statusBox, alpha: 0, duration: 200 });
    this.time.delayedCall(total, () => this.statusBox?.active && this.statusBox.setAlpha(1));

    // ışın huzmeleri: çift okeyde iki katman ters yönde döner
    const rayLayer = (n: number, colA: number, colB: number, alphaA: number, width: number) => {
      const g = this.add.graphics({ x: cx, y: cy });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        g.fillStyle(i % 2 ? colA : colB, i % 2 ? alphaA : alphaA * 0.6);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a - width) * 800, Math.sin(a - width) * 800);
        g.lineTo(Math.cos(a + width) * 800, Math.sin(a + width) * 800);
        g.closePath();
        g.fillPath();
      }
      g.setScale(0.1).setAlpha(0);
      c.add(g);
      return g;
    };
    const rays = rayLayer(18, gold, accent, 0.16, 0.09);
    this.tweens.add({ targets: rays, scale: 1, alpha: 1, duration: 420, delay: double ? 520 : 0, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: rays, angle: 60, duration: total, ease: 'Linear' });
    if (double) {
      const rays2 = rayLayer(12, royal ? 0xe9c8ff : 0xffe39a, gold, 0.12, 0.05);
      this.tweens.add({ targets: rays2, scale: 1.1, alpha: 1, duration: 520, delay: 560, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: rays2, angle: -80, duration: total, ease: 'Linear' });
    }

    // hale
    const halo = this.add.graphics({ x: cx, y: cy });
    halo.fillStyle(royal ? 0xb07ae0 : gold, 0.25);
    halo.fillCircle(0, 0, double ? 170 : 120);
    halo.fillStyle(0xffe9a8, 0.3);
    halo.fillCircle(0, 0, double ? 110 : 80);
    halo.setScale(0);
    c.add(halo);
    this.tweens.add({ targets: halo, scale: 1, duration: 500, delay: double ? 520 : 0, ease: 'Back.easeOut' });
    this.tweens.add({ targets: halo, scale: 1.12, duration: 700, delay: 1000, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });

    const burst = this.add.particles(0, 0, 'spark', {
      speed: { min: 180, max: 640 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 700, max: 1500 },
      scale: { start: 0.9, end: 0 },
      gravityY: 260,
      blendMode: 'ADD',
      tint: royal ? [0xffffff, 0xe0b8ff, 0xffd56b] : [0xffffff, 0xffe9a8, 0xffd56b],
      emitting: false,
    });
    burst.setDepth(3801);
    this.time.delayedCall(total + 200, () => burst.destroy());

    if (!double) {
      // --- tek okey: dönerek büyür
      const img = this.add.image(cx, cy, 'tile-joker').setScale(0).setAngle(-540);
      c.add(img);
      // §63 D1: parıltı preFX değil, arkada tuval dokusu
      attachTileGlow(this, img, tileGlowKey(this, royal ? 0xd6a8ff : gold, 18, 1.3, 3));
      this.tweens.add({ targets: img, scale: 1.3, angle: 0, duration: 750, delay: 120, ease: 'Back.easeOut' });
      this.tweens.add({ targets: img, y: cy - 10, duration: 900, delay: 900, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
      this.time.delayedCall(520, () => {
        burst.explode(110, cx, cy);
        this.time.delayedCall(1300, () => burst.explode(60, cx + Phaser.Math.Between(-220, 220), cy - 80));
        this.cameras.main.flash(260, 255, 225, 140);
        this.cameras.main.shake(320, 0.004);
      });
      if (ciftEli) sfx.fanfareRoyal();
      else sfx.fanfare();
    } else {
      // --- çift okey: iki okey iki yandan hızla gelip ortada çarpışır, geri sekip yan yana durur
      for (const side of [-1, 1]) {
        const img = this.add.image(cx + side * 760, cy, 'tile-joker').setScale(1.15).setAngle(side * 30);
        c.add(img);
        attachTileGlow(this, img, tileGlowKey(this, royal ? 0xd6a8ff : gold, 20, 1.35, 3));
        this.tweens.add({ targets: img, x: cx + side * 34, angle: side * 8, duration: 460, delay: 60, ease: 'Cubic.easeIn' });
        this.tweens.add({ targets: img, x: cx + side * 92, angle: side * 7, scale: 1.35, duration: 520, delay: 540, ease: 'Back.easeOut' });
        this.tweens.add({ targets: img, y: cy - 12, duration: 800, delay: 1200, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
      }
      sfx.doubleOkey(royal);
      this.time.delayedCall(520, () => {
        // şok dalgası halkaları
        for (let k = 0; k < 3; k++) {
          const ring = this.add.graphics({ x: cx, y: cy }).setDepth(3802);
          ring.lineStyle(10 - k * 2, k === 1 && royal ? 0xd6a8ff : 0xfff1c2, 0.9);
          ring.strokeCircle(0, 0, 40);
          ring.setScale(0.4);
          this.tweens.add({ targets: ring, scale: 9 + k * 3, alpha: 0, duration: 800 + k * 160, delay: k * 110, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
        }
        burst.explode(200, cx, cy);
        this.cameras.main.flash(380, 255, 240, 190);
        this.cameras.main.shake(520, 0.012);
        haptic(HAPTIC.celebrate);
        // havai fişekler
        const fw = royal ? 6 : 4;
        for (let k = 0; k < fw; k++) {
          this.time.delayedCall(700 + k * 380, () => burst.explode(70, cx + Phaser.Math.Between(-470, 470), Phaser.Math.Between(90, 250)));
        }
      });
      // altın yağmuru
      this.time.delayedCall(900, () => {
        const rain = this.add.particles(0, -30, 'coin', {
          x: { min: 0, max: GAME_W },
          speedY: { min: 220, max: 420 },
          speedX: { min: -40, max: 40 },
          rotate: { min: 0, max: 360 },
          scale: { min: 0.22, max: 0.4 },
          lifespan: 2600,
          frequency: 45,
          quantity: royal ? 3 : 2,
        });
        rain.setDepth(3799);
        this.time.delayedCall(1900, () => rain.stop());
        this.time.delayedCall(total, () => rain.destroy());
      });
    }

    // --- başlık
    const name = this.s.players[winner]?.name ?? '';
    const titleY = cy + 132;
    const titleStr = double ? 'ÇİFT OKEY!' : 'OKEYLE BİTTİ!';
    const titleStyle = { stroke: royal ? '#3b0f5c' : '#5a3a00', strokeThickness: double ? 12 : 10 };
    const titleColor = royal ? '#ffe28a' : '#ffd56b';
    if (double) {
      // harf harf damga gibi iner
      const size = 74;
      const probe = txt(this, 0, 0, titleStr, size, titleColor, 900, titleStyle);
      const fullW = probe.width;
      probe.destroy();
      let x = cx - fullW / 2;
      [...titleStr].forEach((ch, i) => {
        const l = txt(this, 0, titleY, ch, size, titleColor, 900, titleStyle).setOrigin(0, 0.5);
        const w = l.width;
        l.setX(x).setAlpha(0).setScale(2.4).setShadow(0, 6, 'rgba(0,0,0,0.6)', 12);
        c.add(l);
        this.tweens.add({ targets: l, alpha: 1, scale: 1, duration: 200, delay: 1000 + i * 70, ease: 'Cubic.easeIn' });
        this.tweens.add({ targets: l, y: titleY - 8, duration: 500, delay: 1700 + i * 60, yoyo: true, ease: 'Sine.easeInOut' });
        x += w - titleStyle.strokeThickness;
      });
    } else {
      const title = txt(this, cx, titleY, titleStr, 56, titleColor, 900, titleStyle).setOrigin(0.5).setScale(0).setShadow(0, 6, 'rgba(0,0,0,0.6)', 12);
      c.add(title);
      this.tweens.add({ targets: title, scale: 1, duration: 420, delay: 560, ease: 'Back.easeOut' });
    }
    const how = `${double ? 'Çift okey ×4' : 'Okey ×2'}${ciftEli ? ' · Çift Eli ×2' : ''}`;
    const sub = txt(this, cx, titleY + 62, `${bitirdiYazi(winner, name)} · ${how} → cezalar ×${mult}`, 22, '#ffffff', 900).setOrigin(0.5).setAlpha(0);
    c.add(sub);
    this.tweens.add({ targets: sub, alpha: 1, duration: 300, delay: double ? 1800 : 900 });

    // --- çarpan damgası: Çift Eli'nde önce bitiş çarpanı basılır, sonra ikiye katlanır
    const baseMult = ciftEli ? mult / 2 : mult;
    const stampAt = double ? 1500 : 1150;
    const stamp = txt(this, cx + 330, cy - 80, `×${baseMult}`, double ? 96 : 84, '#ffd56b', 900, { stroke: '#5a3a00', strokeThickness: 12 })
      .setOrigin(0.5)
      .setAngle(-12)
      .setAlpha(0)
      .setShadow(0, 6, 'rgba(0,0,0,0.6)', 12);
    c.add(stamp);
    this.tweens.add({
      targets: stamp,
      alpha: 1,
      scale: { from: 3, to: 1 },
      duration: 320,
      delay: stampAt,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        this.cameras.main.shake(160, 0.006);
        sfx.stamp();
      },
    });

    if (ciftEli) {
      // mor kraliyet şeridi soldan süzülür; ardından damga ikiye katlanır
      const rib = this.add.container(-300, cy - 190);
      const rg = this.add.graphics();
      panel(rg, -150, -26, 300, 52, 12, 0x3b1f5c, 1, 0xc28cf0, 1);
      rib.add([rg, txt(this, 0, 0, 'ÇİFT ELİ · ×2', 26, '#f3dcff', 900).setOrigin(0.5)]);
      c.add(rib);
      this.tweens.add({ targets: rib, x: cx, duration: 520, delay: stampAt + 200, ease: 'Back.easeOut' });
      this.time.delayedCall(stampAt + 950, () => {
        if (!stamp.active) return;
        stamp.setText(`×${mult}`).setColor('#f6dcff').setStroke('#3b0f5c', 12);
        this.tweens.add({ targets: stamp, scale: { from: 2.2, to: 1.15 }, angle: { from: 8, to: -12 }, duration: 420, ease: 'Back.easeOut' });
        stamp.setShadow(0, 0, '#d6a8ff', 14, true, true); // §63 D1: preFX yerine tuvalde gölge-parıltı
        burst.explode(double ? 140 : 90, cx + 330, cy - 80);
        this.cameras.main.flash(240, 220, 180, 255);
        this.cameras.main.shake(260, double ? 0.01 : 0.007);
        sfx.doubleUp();
        haptic(HAPTIC.celebrate);
      });
    }

    haptic(HAPTIC.celebrate);
    this.time.delayedCall(total - 500, () => this.tweens.add({ targets: c, alpha: 0, duration: 450, onComplete: () => c.destroy() }));
  }

  /** Kutlamanın süresi (sonuç penceresi bundan sonra açılır). */
  private celebrationMs(double: boolean, ciftEli: boolean) {
    return (double ? 5000 : 3900) + (ciftEli ? 1000 : 0);
  }

  // ================================================================ profil / ödüller

  private gorevBekleme = new GorevBekleme<TaskDef>();
  /** El bitti, kartı sonuç penceresiyle birlikte çıkacak görevler. */
  private gorevSirasi = new GorevSirasi<TaskDef>();
  private gorevGorunen: TaskDef | string | null = null;
  private gorevKap: Phaser.GameObjects.Container | null = null;
  /** Oyun sonunda görev kartlarından sonra aynı yerde çıkan bilgi (günlük Pass sınırı). */
  private bilgiSirasi = bilgiSirasi();

  /** Görev kartı el ve oyun sonu penceresiyle (ve oradan açılan Tablo'yla) durur; "Biten el" onu örter, o sırada bekler. */
  private gorevKartiBak() {
    const { phase } = this.s;
    const pencere = ['round', 'final', 'scores'].includes(this.overlayKind) && (phase === 'roundOver' || phase === 'gameOver') && !this.finishView?.active;
    const an = this.time.now;
    const gorev = this.gorevSirasi.bak(an, pencere);
    const bilgi = this.bilgiSirasi.bak(an, pencere && !gorev);
    const t = gorev ?? bilgi;
    // okunacak kadar göründü: bugün bir daha çıkmaz
    if (bilgi && !this.bilgiSirasi.kalan(an).length) sinirGoruldu('pass');
    if (t === this.gorevGorunen) return;
    this.gorevGorunen = t;
    if (this.gorevKap) gorevKartiSondur(this, this.gorevKap);
    this.gorevKap = !t ? null : typeof t === 'string' ? bilgiKarti(this, t) : gorevKarti(this, t.text);
  }

  /** Oyundaki olaylardan istatistik, XP, Küt Puanı ve rozet üretir. */
  private track(e: GameEvent) {
    // §82: özel elli oyunun tamamı sayılmaz (istatistik, rozet, görev, KP, XP, pass)
    if (isCustomGame(this.s)) return;
    const p = profile();
    const st = p.stats;
    const badges: (Badge | null)[] = [];
    const tasks: TaskDef[] = [];
    const contract = this.ctrl.game.contract;
    // Seri Galip: başka bir oyun başladıysa önceki yarım kalmıştır (seri bozulur). Sürdürülen oyunun anahtarı aynıdır.
    const key = gameKey(this.s);
    if (this.trackedKey !== key) {
      this.trackedKey = key;
      this.islekThisGame = readIslek(key);
      refreshTasks();
      this.gorevBasta = gorevBasi(key, gorevIzi(p));
      if (p.openGame !== key) {
        if (p.openGame) st.winStreak = 0;
        p.openGame = key;
      }
    }
    if (e.type === 'roundEnd') {
      st.roundsPlayed++;
      const h = this.s.history[this.s.history.length - 1];
      const won = !!h && h.winner === 0;
      const okey = won && (h.finishType === 'okey' || h.finishType === 'ciftOkey');
      const cs = contractStat(contract.name);
      cs.played++;
      tasks.push(...record('roundPlayed'));
      if (won) {
        st.roundsWon++;
        cs.won++;
        tasks.push(...record('roundWon'));
        if (okey) {
          st.okeyFinishes++;
          tasks.push(...record('okeyFinish'));
        }
        if (h.finishType === 'ciftOkey') {
          st.ciftOkeyFinishes++;
          badges.push(award('ciftOkey'));
          if (contract.mode === 'ciftEli') badges.push(award('legend'));
        }
        if (okey && contract.mode === 'ciftEli') badges.push(award('ciftEliOkey'));
        if (okey && contract.mode === 'eldenBitme') badges.push(award('eldenOkey'));
        if (++this.roundsWonThisGame >= 3) badges.push(award('hatTrick'));
        if (contract.mode === 'eldenBitme') {
          st.eldenBitmeWins++;
          badges.push(award('eldenBitme'));
          tasks.push(...record('eldenBitmeWin'));
        } else if (contract.mode === 'ciftEli') {
          st.ciftEliWins++;
          badges.push(award('ciftEli'));
          tasks.push(...record('ciftEliWin'));
        }
        badges.push(award('roundWin'));
        if (okey) badges.push(award('okeyFinish'));
      }
      // el arasında KP ve XP verilmez: hepsi oyun bitince, tek seferde (gameEnd → gameReward)
      // §72 B: bot oyununda el pass puanı (çevrimiçinde sunucu sayar)
      if (!this.ctrl.online) passBotPoints(PASS.hand + (okey ? PASS.okey : 0), key);
    } else if (e.type === 'open' && e.seat === 0) {
      contractStat(contract.name).opened++;
      tasks.push(...record('opened'));
    } else if (e.type === 'lay' && e.seat === 0) {
      tasks.push(...record('meldLaid'));
    } else if (e.type === 'addToMeld' && e.seat === 0) {
      tasks.push(...record('tileAdded'));
    } else if (e.type === 'swapJoker' && e.seat === 0 && e.target !== undefined && this.ctrl.game.isOpponent(0, e.target)) {
      st.jokersTaken++;
      badges.push(award('jokerThief'));
      tasks.push(...record('jokerTaken'));
    } else if (e.type === 'islek' && e.seat === 0) {
      st.islekPenalties++;
      this.islekThisGame++;
      writeIslek(key, this.islekThisGame);
    } else if (e.type === 'gameEnd') {
      const s = this.s;
      const my = s.players[0].score;
      const place = s.mode === 'team' ? (my <= s.players[1].score ? 0 : 2) : s.players.filter((x) => x.seat !== 0 && x.score < my).length;
      const oc = this.ctrl instanceof OnlineController ? this.ctrl : null;
      // çoğu kopuk geçen oyun sayılmaz: galibiyet eklenmez, seri olduğu gibi kalır (kopukSonu.ts)
      if (!oc?.odulYok) this.biteniSay(place, my, badges, tasks);
      delete p.openGame;
      clearIslek();
      const all = endReward(s.history, place, { online: !!this.ctrl.online, okeyMail: oc?.okeyMail, okeyXp: oc?.okeyXp, ciftOkey: oc?.ciftOkey, ciftEliOkey: oc?.ciftEliOkey, okeySinir: oc?.okeySinir, odulYok: oc?.odulYok, botOkey: botOkeyReward() });
      // internetsiz bot oyunu (K36): KP günün toplamına yazılır, internet gelince posta kutusuna düşer; XP hemen
      const pay = this.ctrl.online ? null : botKp(all.kp + all.okeyKp);
      const mailed = !!pay && pay.now !== all.kp + all.okeyKp;
      const r = mailed ? mailedReward(all, pay.later) : all;
      const now = mailed ? 0 : r.kp + r.okeyKp;
      const xpOnce = p.xp;
      const g = grant(now, r.xp);
      // online oyunda puanı sunucu yazar ve bildirir; bildirmediyse (özel eller, misafir, eski sunucu) satır çıkmaz
      const pass = this.ctrl.online ? (oc?.passPts ?? 0) : passBotPoints(PASS.game + (place === 0 ? PASS.first : 0), key);
      const sayac = [seviyeSayaci(xpOnce, r.xp), passSayaci(passToplam(pass, !!this.ctrl.online), pass), gorevSayaci(p, this.gorevBasta)].filter((x): x is Sayac => !!x);
      this.finalGain = { ...r, sayac, level: g.levelUp ?? 0, levelKp: g.kp - now, mailed, pass, doubled: false, shown: false, cardShown: false };
      const sinir = sinirMetni('pass', oc?.passSinir);
      if (sinir) this.bilgiSirasi.ekle([sinir]);
    }
    badges.push(...checkBadges());
    saveProfile();
    badges.filter((b): b is Badge => !!b).forEach((b, i) => this.time.delayedCall(1500 + i * 2800, () => showBadge(this, b)));
    // görev tamamlandı: kısa kart (ödül Profil → Görevler'den alınır)
    // el ortasında tamamlanan görev el bitince bildirilir (gorevBekleme): elin ortasında kart çıkmaz
    this.gorevSirasi.ekle(this.gorevBekleme.olay(e.type, tasks));
  }

  /** Biten oyunun sayaçları, görevleri ve rozetleri. */
  private biteniSay(place: number, my: number, badges: (Badge | null)[], tasks: TaskDef[]) {
    const s = this.s;
    const st = profile().stats;
    st.gamesPlayed++;
    tasks.push(...record('gameDone'));
    if (place === 0) {
      st.gamesWon++;
      badges.push(award('firstWin'));
      tasks.push(...record('gameWon'));
      if (s.mode === 'team') st.teamWins++;
      if (s.length === 'short') badges.push(award('shortWin'));
      if (s.length === 'special') badges.push(award('specialWin'));
      if (this.ctrl.online) st.onlineWins++;
    }
    // Temiz Masa ve Seri Galip (kademeleri checkBadges verir)
    if (this.islekThisGame === 0) st.cleanGames++;
    st.winStreak = place === 0 ? st.winStreak + 1 : 0;
    st.bestScore = st.bestScore === null ? my : Math.min(st.bestScore, my);
    if (this.ctrl.online) {
      st.onlineGames++;
      badges.push(award('online'));
    }
  }

  /** Oyunun çoğunu kopuk geçirdim: ödül şeridinin yerinde nedeni yazar. */
  private get odulYok(): boolean {
    return this.ctrl instanceof OnlineController && this.ctrl.odulYok === true;
  }

  /**
   * Okeyle bitiş ödül kartı: Sonuçlar'dan önce, yalnız ödülü kazanana. "Devam"a, karartmaya dokununca ya da 8 sn sonra
   * oyun sonu penceresine geçer (kart onu kalıcı örtmez). Tutarlar sunucudan (okeyMail/okeyXp/ciftOkey), adetle katlanmış.
   */
  private showOkeyCard(card: OkeyCard) {
    const W = CARD_W;
    const H = okeyCardHeight(card);
    const cx = GAME_W / 2;
    const top = GAME_H / 2 - H / 2;
    const c = this.openOverlay('final', W, H, true);
    const sinir = sinirMetni('okey', card.sinir);
    if (sinir) sinirGoruldu('okey');
    this.overlayTimers.push(...drawOkeyCard(this, c, card, cx, top, sinir));
    let gone = false;
    const next = () => {
      if (gone || this.overlay !== c) return;
      gone = true;
      sfx.select();
      this.showFinal();
    };
    c.add(new Button(this, cx, top + H - 54, 240, 60, 'Devam', next, UI.green, 22).setIcon(icon('play'), 26));
    const dim = c.list[0] as Phaser.GameObjects.Rectangle;
    this.overlayTimers.push(this.time.delayedCall(700, () => dim.on('pointerdown', next)));
    this.overlayTimers.push(this.time.delayedCall(8000, next));
    if (card.cift && decorative()) this.overlayTimers.push(this.time.delayedCall(260, () => this.sparkBurst(cx, top + 250, 40, 0.8)));
    if (card.cift) sfx.fanfare();
    else sfx.win();
  }

  /** Bu oyunda yediğim işlek cezası (Temiz Masa rozeti için; sürdürülen oyunda oyunIzi'nden okunur). */
  private islekThisGame = 0;
  /** Sayaçların okunduğu oyunun anahtarı (oyunIzi.gameKey). */
  private trackedKey = '';
  /** Görevlerin bu oyunun başındaki ilerlemesi (oyun sonu sayacı için). */
  private gorevBasta: Record<string, number> = {};
  /** Bu oyunda bitirdiğim el sayısı (Üçleme rozeti için). */
  private roundsWonThisGame = 0;

  /** Maç Ara maçının sonu: "Yeniden ara" ile iki sıra düğme. Kürsü alçalır, altındakiler yukarı kayar, pencere biraz uzar. */
  private get ikiSira(): boolean {
    return !!this.ctrl.online && !!this.mode.match;
  }

  /** Ödül şeridinin yeri ve boyuyla neden satırı; bağlıyken okeyle bitirdiği elin ödülü varsa altında yazar. */
  private odulYokSeridi(c: Phaser.GameObjects.Container, cx: number, ry: number) {
    const fg = this.finalGain;
    const g = this.add.graphics();
    g.fillStyle(0x06191b, 0.85);
    g.fillRoundedRect(cx - 330, ry - 30, 660, 60, 26);
    g.lineStyle(2, UI.stroke, 1);
    g.strokeRoundedRect(cx - 330, ry - 30, 660, 60, 26);
    const alt = fg ? [okeyRewardLine(fg, KP, fg.levelKp > 0), fg.levelKp ? `Seviye ${fg.level}: ${fmt(fg.levelKp)} ${KP}` : ''].filter(Boolean).join(' · ') : '';
    const t = fitText(txt(this, 0, alt ? ry - 11 : ry, '', 19, UI.cream, 800).setOrigin(0, 0.5), ODUL_YOK_METNI, 580, 19, 15, false);
    const sol = cx - (t.width + 34) / 2;
    t.setX(sol + 34);
    g.fillStyle(0x4cc0b2, 1);
    g.fillCircle(sol + 12, t.y, 12);
    c.add([g, txt(this, sol + 12, t.y - 1, 'i', 17, '#ffffff', 900).setOrigin(0.5), t]);
    if (alt) c.add(fitText(txt(this, cx, ry + 14, '', 16, UI.goldHex, 800).setOrigin(0.5), alt, 580, 16, 13));
    if (!fg || fg.shown) return;
    fg.shown = true;
    if (fg.levelKp) this.time.delayedCall(500, () => showGain(this, { kp: fg.levelKp, xp: 0, levelUp: fg.level || undefined, badges: [] }, cx - 298, ry));
  }

  /** Oyun sonu penceresinin yüksekliği. */
  private get sonucH(): number {
    return this.ikiSira ? 656 : 640;
  }

  /**
   * Oyun sonu: okey taşından kürsü. Basamaklar üzerinde dev 1-2-3 yazan taşlar (renkleri
   * taşlardaki gibi: kırmızı 1, mavi 2, siyah 3); oyuncular avatarlarıyla basamakların üstünde.
   */
  private showFinal() {
    // okey ödülünü kazanana önce ödül kartı (bir kez); kart kapanınca bu pencere açılır
    const fc = this.finalGain;
    if (fc?.card && !fc.cardShown) {
      fc.cardShown = true;
      return this.showOkeyCard(fc.card);
    }
    const RISE_RAYS = 420; // ışınlar birinci basamak yükselince belirir
    const s = this.s;
    const cx = GAME_W / 2;
    const ikiSira = this.ikiSira;
    const W = 900;
    const H = this.sonucH;
    const top = GAME_H / 2 - H / 2;
    const c = this.openOverlay('final', W, H, true);
    type Entry = { name: string; sub: string; score: number; mine: boolean; avatar: string; color: number };
    const seatColor = (i: number) => s.players[i].color ?? [0x3b8fe6, 0xd9534f, 0x8e5bd6, 0xe0962a][i % 4];
    const entries: Entry[] =
      s.mode === 'solo'
        ? s.players.map((p) => ({ name: p.name, sub: '', score: p.score, mine: p.seat === 0, avatar: p.avatar ?? adHarfi(p.name), color: seatColor(p.seat) }))
        : [0, 1].map((t) => {
            const ps = s.players.filter((p) => teamOf(p.seat) === t);
            return {
              name: t === 0 ? 'Takım A' : 'Takım B',
              sub: ps.map((p) => p.name).join(' + '),
              score: ps[0].score,
              mine: t === 0,
              avatar: t === 0 ? 'A' : 'B',
              color: TEAMS[t].color,
            };
          });
    entries.sort((a, b) => a.score - b.score);
    const won = entries[0].mine;
    if (won) sfx.win();
    c.add(header(this, cx, top, won ? 'KAZANDIN!' : 'OYUN BİTTİ', won ? UI.gold : UI.stroke));
    const myPlace = entries.findIndex((e) => e.mine) + 1;
    c.add(
      txt(this, cx, top + 50, won ? 'En düşük puanla birinci oldun' : `${myPlace}. oldun · ${s.history.length} el oynandı`, 19, UI.cream, 800).setOrigin(0.5),
    );

    // kürsü
    // kazanım sayaçları varken kürsü onlara yer açar (eşlide altında takım adları da var)
    const sayac = this.finalGain?.sayac ?? [];
    const baseY = top + (!sayac.length ? 400 : s.mode === 'solo' ? 382 : 356) - (ikiSira ? 41 : 0);
    const steps = entries.length >= 3 ? [1, 0, 2] : [1, 0]; // ekrandaki sıra: 2. · 1. · 3.
    const stepX = entries.length >= 3 ? [-220, 0, 220] : [-130, 130];
    const dar = sayac.length > 0 && s.mode !== 'solo';
    const stepH = ikiSira && dar ? [90, 78, 78] : ikiSira || dar ? [116, 92, 82] : [150, 112, 82];
    const numColor = ['#d23b3b', '#2f6fd6', '#262626'];
    const team = s.mode !== 'solo';
    // isim basamağın (çerçevesinin) tepesinden, avatar isimden ayrı durur (§68: yazı/simge birbirine değmez)
    const avR = (place: number) => (place === 0 ? 40 : 34);
    const nameAt = (place: number, framed: boolean) => baseY - stepH[place] - (framed ? 30 : 24);
    const avatarAt = (place: number, framed: boolean) => nameAt(place, framed) - 14 - avR(place) - 8;
    if (won) {
      // birincinin arkasında yavaş dönen safran ışık
      const rays = this.add.graphics({ x: cx + stepX[steps.indexOf(0)], y: avatarAt(0, team) });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        rays.fillStyle(UI.gold, i % 2 ? 0.16 : 0.08);
        rays.slice(0, 0, 210, a - 0.13, a + 0.13, false);
        rays.fillPath();
      }
      c.addAt(rays, 2); // karartma ve panelin üstünde, kürsünün altında
      this.overlayTimers.push(this.tweens.add({ targets: rays, angle: 360, duration: 24000, repeat: -1 }));
      if (decorative() && !this.finalAnimated) {
        rays.setAlpha(0);
        this.overlayTimers.push(this.tweens.add({ targets: rays, alpha: 1, delay: 260 + RISE_RAYS, duration: 400 }));
      }
    }
    // Kürsü yükselir (§26 G4): önce 3., sonra 2., en son 1. basamak aşağıdan büyür; oyuncular
    // basamağın tepesinde yükselir; birinci yerine oturunca ucuz kıvılcım (≤24 parçacık).
    // Yalnız ilk açılışta (Tablo'dan dönünce anında); "Animasyon: az"da hepsi anında.
    const rise = decorative() && !this.finalAnimated;
    this.finalAnimated = true;
    const RISE = 420;
    const riseAt = (place: number) => 260 + (entries.length >= 3 ? [300, 150, 0][place] : [150, 0][place]);
    steps.forEach((place, k) => {
      const e = entries[place];
      if (!e) return;
      const x = cx + stepX[k];
      const h = stepH[place];
      const w = 176;
      // §68: takım modunda kendi takımının basamağı kalın altın çerçeveli (uzaktan seçilir)
      const framed = team && e.mine;
      const sg = this.add.graphics();
      c.add(sg);
      const drawStep = (cur: number) => {
        sg.clear();
        if (cur < 24) return;
        if (framed) {
          sg.fillStyle(0x06191b, 1);
          sg.fillRoundedRect(x - w / 2 - 9, baseY - cur - 9, w + 18, cur + 10 + 18, 29);
          sg.fillStyle(UI.gold, 1);
          sg.fillRoundedRect(x - w / 2 - 7, baseY - cur - 7, w + 14, cur + 10 + 14, 27);
        }
        creamTile(sg, x - w / 2, baseY - cur, w, cur, 20, 10);
      };
      drawStep(h);
      // rakam basamağın üst yüzü ile puan yazısının arasında, ikisine de değmez (alçak 3. basamakta biraz yukarıda)
      const num = txt(this, x, baseY - h / 2 - (h < 100 ? 14 : 10), String(place + 1), Math.round(h * 0.55), numColor[place], 900).setOrigin(0.5);
      c.add(num);
      // oyuncu: avatar + isim + puan (kendi kabında; basamağın tepesiyle birlikte yükselir)
      const grp = this.add.container(0, 0);
      c.add(grp);
      const ag = this.add.graphics();
      grp.add(ag);
      const nameY = nameAt(place, framed);
      const ay = avatarAt(place, framed);
      ag.fillStyle(0x06191b, 1);
      ag.fillCircle(x, ay, place === 0 ? 40 : 34);
      ag.fillStyle(e.color, 1);
      ag.fillCircle(x, ay, place === 0 ? 36 : 30);
      ag.fillStyle(0xffffff, 0.2);
      ag.fillCircle(x, ay - 9, place === 0 ? 22 : 18);
      grp.add(avatarFace(this, x, ay, place === 0 ? 34 : 29, e.avatar));
      if (e.mine) {
        const tagY = ay - avR(place) - 15; // avatarın 4 birim üstünde
        const tag = txt(this, x, tagY, team ? 'SENİN TAKIMIN' : 'SEN', 14, '#5a3300', 900).setOrigin(0.5);
        const tw = Math.max(56, Math.ceil(tag.width) + 22);
        ag.fillStyle(0x06191b, 1);
        ag.fillRoundedRect(x - tw / 2 - 2, tagY - 11, tw + 4, 22, 11);
        ag.fillStyle(UI.gold, 1);
        ag.fillRoundedRect(x - tw / 2, tagY - 9, tw, 18, 9);
        grp.add(tag);
      }
      grp.add(fitName(txt(this, x, nameY, '', 19, e.mine ? UI.goldHex : '#ffffff', 900).setOrigin(0.5).setStroke('#06191b', 4), e.name, 190, 19));
      const score = txt(this, x, baseY - 20, `${e.score} puan`, 15, '#4d6b68', 900).setOrigin(0.5);
      c.add(score);
      // §68 C: oyuncu adları basamağın altındaki boş alanda kendi bandında (basamağa ve rakama binmez);
      // kendi takımın takım renginde dolu bant + beyaz yazı, rakip açık bej bant + koyu kahve yazı
      const fades: (Phaser.GameObjects.Text | Phaser.GameObjects.Graphics)[] = [score];
      if (e.sub) {
        const maxW = 216; // iki basamak arası 260: bantlar arasında ≥44 boşluk kalır
        const bandTop = baseY + 31; // basamak çerçevesinin ≥10 altında
        const bt = txt(this, x, 0, e.sub, 16, e.mine ? '#ffffff' : '#5a4630', 900).setOrigin(0.5).setAlign('center');
        // uzun adlar (online) küçülmek yerine "+"dan iki satıra bölünür; o da sığmazsa küçülür
        if (bt.width > maxW - 28 && e.sub.includes(' + ')) bt.setText(e.sub.replace(' + ', ' +\n')).setFontSize(15).setLineSpacing(-3);
        if (bt.width > maxW - 28) {
          // yine sığmıyorsa: 13 px, uzun ad kendi satırında "…" ile kısalır (K8 N11)
          const names = e.sub.split(' + ');
          bt.setFontSize(13);
          bt.setText(names.map((n, k) => (k < names.length - 1 ? `${fitName(bt, n, maxW - 28 - 14, 13).text} +` : fitName(bt, n, maxW - 28, 13).text)).join('\n'));
        }
        const bh = Math.max(34, Math.ceil(bt.displayHeight) + 10);
        const bandY = bandTop + bh / 2;
        bt.setY(bandY);
        const bw = Math.min(maxW, Math.max(150, Math.ceil(bt.displayWidth) + 28));
        const bg = this.add.graphics();
        bg.fillStyle(0x06191b, 1);
        bg.fillRoundedRect(x - bw / 2 - 2, bandTop - 2, bw + 4, bh + 4, 19);
        bg.fillStyle(e.mine ? TEAMS[0].color : 0xe9dcc0, 1);
        bg.fillRoundedRect(x - bw / 2, bandTop, bw, bh, 17);
        if (e.mine) {
          bg.lineStyle(2, UI.gold, 1);
          bg.strokeRoundedRect(x - bw / 2, bandTop, bw, bh, 17);
        }
        c.add([bg, bt]);
        fades.push(bg, bt);
      }
      if (!rise) return;
      // başlangıç: basamak yok, sayı ve oyuncu tabanda gizli (konumlar göreli: pencere açılışı kaydırır)
      drawStep(0);
      num.setAlpha(0).setScale(0.6);
      num.y += h / 2;
      grp.setAlpha(0);
      grp.y += h;
      fades.forEach((o) => o.setAlpha(0));
      const delay = riseAt(place);
      const ease = 'Back.easeOut';
      this.overlayTimers.push(
        this.tweens.addCounter({
          from: 0,
          to: 1,
          delay,
          duration: RISE,
          ease,
          onUpdate: (tw) => sg.active && drawStep(h * (tw.getValue() ?? 1)),
          onComplete: () => {
            if (!sg.active) return;
            drawStep(h);
            if (place === 0) this.sparkBurst(x, ay, 24, 0.75);
          },
        }),
        this.tweens.add({ targets: num, y: `-=${h / 2}`, alpha: 1, scale: 1, delay, duration: RISE, ease }),
        this.tweens.add({ targets: grp, y: `-=${h}`, delay, duration: RISE, ease }),
        this.tweens.add({ targets: grp, alpha: 1, delay, duration: DUR.base, ease: EASE.out }),
        this.tweens.add({ targets: fades, alpha: 1, delay: delay + RISE - 120, duration: DUR.base }),
      );
    });
    if (entries[3]) {
      const e = entries[3];
      c.add(
        txt(this, cx, baseY + 34, `4.  ${((t) => { const n = t.text; t.destroy(); return n; })(fitName(txt(this, 0, 0, '', 18, '#fff', 900), e.name, 300))} · ${e.score} puan`, 18, e.mine ? UI.goldHex : UI.cream, 900)
          .setOrigin(0.5)
          .setStroke('#06191b', 4),
      );
    }

    // ödül şeridi
    const fg = this.finalGain;
    const ry = top + H - (ikiSira ? 181 : 122);
    if (this.odulYok) this.odulYokSeridi(c, cx, ry);
    else if (fg) {
      const rg = this.add.graphics();
      rg.fillStyle(0x06191b, 0.85);
      rg.fillRoundedRect(cx - 330, ry - 30, 660, 60, 26);
      rg.lineStyle(2, UI.gold, 0.6);
      rg.strokeRoundedRect(cx - 330, ry - 30, 660, 60, 26);
      c.add(rg);
      const mail = fg.mailed ? fg.kp + fg.okeyKp : 0;
      if (mail) c.add(zarfCiz(this, cx - 298, ry - 2, 40));
      else if (fg.mailed) c.add(this.add.image(cx - 298, ry - 1, icon('star')).setScale(0.36));
      else c.add(this.add.image(cx - 298, ry, 'coin').setScale(0.6));
      // okeyle biten ellerin (ve seviyenin) ödülü derecenin altında ayrı kısa satır
      const seviye = fg.levelKp ? `Seviye ${fg.level}: ${fmt(fg.levelKp)} ${KP}` : '';
      const odul = fg.mailed
        ? mail
          ? `${KP}, internet gelince posta kutuna düşer`
          : `İnternetsiz günlük ${KP} sınırı doldu`
        : [okeyRewardLine(fg, KP, fg.levelKp > 0), seviye].filter(Boolean).join(' · ');
      if (odul) c.add(fitText(txt(this, cx - 270, ry + 14, '', 16, UI.goldHex, 800).setOrigin(0, 0.5), odul, 345, 16, 13));
      const rt = txt(this, cx - 270, odul ? ry - 11 : ry, fg.mailed && !mail ? `+${fg.xp} XP` : `+${fmt(mail || fg.kp)} ${KP}   +${fg.xp} XP`, 22, '#ffffff', 900).setOrigin(0, 0.5).setStroke('#06191b', 4);
      c.add(rt);
      // internetsizken alt satır KP'nin yerini söyler: seviye ödülü (hemen verildi) üst satırın sağında
      const lt = fg.mailed && seviye ? fitText(txt(this, rt.x + rt.width + 12, ry - 10, '', 15, UI.goldHex, 800).setOrigin(0, 0.5), seviye, 345 - rt.width - 12, 15, 13) : null;
      if (lt) c.add(lt);
      const sigdir = () => fitText(rt, rt.text, 345 - (lt?.active ? lt.width + 12 : 0), 22, 14, false); // "2 kat ✓" eklenince sığsın
      sigdir();
      const dbl = new Button(this, cx + 200, ry, 230, 50, fg.kp ? `2 Kat · +${fmt(fg.kp)}` : '2 Kat', async () => {
        if (fg.doubled) return;
        if (!fg.kp) return showNotice(this, 'info', `Günlük sınır doldu, bu oyunda katlanacak ${KP} yok.`);
        if (netYok(this)) return;
        const ok = await playRewardedVideo(this, `+${fmt(fg.kp)} ${KP}`);
        if (!ok) return;
        fg.doubled = true;
        showGain(this, grant(fg.kp));
        // internetsiz biten oyunda asıl ödül postada, katı hesapta: toplam tek sayı gibi yazılmaz
        lt?.destroy();
        rt.setText(fg.mailed ? `${rt.text}  · 2 kat ✓` : `+${fmt(fg.kp * 2)} ${KP}   +${fg.xp} XP  · 2 kat ✓`);
        sigdir();
        dbl.setEnabled(false);
      }, UI.green, 18);
      dbl.setIcon(icon('video'), 24).setEnabled(!fg.doubled);
      if (!fg.kp) dbl.setColor(NET_GRI).setAlpha(NET_SOLUK);
      else if (!fg.doubled) netButton(dbl, () => !fg.doubled && dbl.setColor(UI.green).setShine('video', '2×'));
      c.add(dbl);
      if (!fg.shown) {
        fg.shown = true;
        // tek kutlama: jetonlar ödül şeridinden uçar (XP şeritte yazar)
        this.time.delayedCall(500, () => showGain(this, { kp: (fg.mailed ? 0 : fg.kp + fg.okeyKp) + fg.levelKp, xp: 0, levelUp: fg.level || undefined, badges: [] }, cx - 298, ry));
      }
    }

    if (isCustomGame(s)) {
      // §82: ödül şeridinin yerinde neden ödül olmadığı yazar
      c.add(txt(this, cx, top + H - 122, 'Özel elli oyun: istatistik, rozet, görev ve sıralamaya sayılmadı', 18, '#cfe6ff', 800).setOrigin(0.5));
    }

    // online masada kaybettin: video izle, giriş ücretinin bir kısmı geri (oyun başına bir kez, günde üç); altında kalan hak
    const half = this.ctrl.online ? refundableFee() : 0;
    if (half > 0) {
      const rx = cx + W / 2 - 150;
      const hak = txt(this, rx, top + 86, '', 15, UI.cream, 800).setOrigin(0.5);
      let alindi = false;
      const yaz = () => {
        const n = refundsLeft();
        hak.setText(n ? `Bugün ${n} iade hakkın ${alindi ? 'kaldı' : 'var'}` : `Bugünkü ${REFUND_DAILY} iade hakkın bitti`);
        rb.setLabel(alindi ? 'İade alındı ✓' : n ? `Ücret iadesi · +${fmt(half)}` : 'Ücret iadesi');
        return n;
      };
      const ciz = () => {
        const n = yaz();
        if (alindi) rb.setColor(UI.amber).setEnabled(false).setAlpha(0.42);
        else if (n) rb.setColor(UI.amber).setAlpha(1).setShine('video'); // "2×" etiketi burada yanlış anlam verir: yalnız ışık
        else rb.setShine(null).setColor(NET_GRI).setAlpha(NET_SOLUK);
      };
      const rb = new Button(this, rx, top + 44, 260, 50, '', async () => {
        if (!refundsLeft()) {
          ciz();
          return showNotice(this, 'info', `Günde ${REFUND_DAILY} kez iade alabilirsin; hakkın gece yarısı yenilenir.`);
        }
        if (netYok(this)) return;
        const ok = await playRewardedVideo(this, `+${fmt(half)} ${KP} iade`);
        if (!ok) return;
        const got = claimHalfRefund();
        alindi = got > 0;
        if (got) showGain(this, { kp: got, xp: 0, badges: [] });
        if (rb.active) ciz();
      }, UI.amber, 16);
      rb.setIcon(icon('video'), 22);
      netButton(rb, ciz);
      yaz(); // internet yokken de tutar ve hak okunur
      c.add([rb, hak]);
    }

    // kazanımlar sırayla: KP kutusu (kürsüyle birlikte) → sayaçlar → parça kutusu; boş yere dokununca hepsi hemen görünür
    const sayBasla = rise ? 260 + 300 + RISE : 0;
    const sayim: Phaser.Tweens.Tween[] = [];
    const sayBitir = sayac.length ? kazanimCiz(this, c, sayac, cx, top + (ikiSira ? 391 : 436), rise ? sayBasla : null, sayim) : null;
    const kutuBitir = this.oyunKutu || this.kutuYok ? this.kutuKosesi(c, rise ? sayBasla + sayac.length * KAZANIM.adim : 0) : null;
    this.overlayTimers.push(...sayim);
    if (rise)
      (c.list[0] as Phaser.GameObjects.Rectangle).on('pointerdown', () => {
        sayBitir?.();
        kutuBitir?.();
      });

    // butonlar: yeni oyun / lobi · puan tablosu · menü
    const by = top + H - 55; // N41: alt sıra düğmelerinin dudağı pencere kenarından 24 px yukarıda biter (merkez = alt kenar − 24 − yükseklik/2)
    if (ikiSira) {
      // üst sıra ödül şeridi genişliğinde (660), ikisi de pencerenin ortasına göre; yeşil yalnız ana düğme
      const [w1, w2, h, ara] = [323, 200, 54, 14];
      const y2 = top + H - 24 - h / 2;
      const y1 = y2 - h - 10;
      const x = (w: number, sag: boolean) => cx + ((sag ? 1 : -1) * (w + ara)) / 2;
      const tekrar = new Button(this, x(w1, false), y1, w1, h, 'Yeniden ara', () => this.yenidenAra(), UI.green, 22).setIcon(icon('play'), 26);
      c.add(netButton(tekrar, () => tekrar.setColor(UI.green)));
      c.add(new Button(this, x(w1, true), y1, w1, h, 'Lobiye Dön', () => this.scene.start('lobby', {}), UI.slate, 22).setIcon(icon('globe'), 28));
      c.add(new Button(this, x(w2, false), y2, w2, h, 'Tablo', () => this.showScores(() => this.showFinal()), UI.blue, 19).setIcon(icon('list'), 28));
      c.add(new Button(this, x(w2, true), y2, w2, h, 'Menü', () => this.exitToMenu(), UI.slate, 19).setIcon(icon('back'), 24));
      return;
    }
    if (this.ctrl.online) {
      c.add(new Button(this, cx - 190, by, 250, 62, 'Lobiye Dön', () => this.scene.start('lobby', {}), UI.green, 21).setIcon(icon('globe'), 28));
    } else {
      c.add(
        new Button(this, cx - 190, by, 250, 62, 'Yeni Oyun', () => this.scene.restart({ mode: this.s.mode, ruleOrder: this.s.ruleOrder, length: this.s.length ?? 'full', ...(isCustomGame(this.s) ? { customOrder: this.s.contractOrder, customContracts: this.s.customContracts } : {}) } satisfies TableData), UI.green, 21).setIcon(
          icon('play'),
          28,
        ),
      );
    }
    c.add(new Button(this, cx + 30, by, 160, 62, 'Tablo', () => this.showScores(() => this.showFinal()), UI.blue, 20).setIcon(icon('list'), 26));
    c.add(new Button(this, cx + 210, by, 170, 62, 'Menü', () => this.exitToMenu(), UI.slate, 20).setIcon(icon('back'), 24));
  }

  /**
   * Oyun sonu penceresinin sol üst köşesi (K15): "Kutu kazandın · Aç", sağdaki "Ücret iadesi"nin aynası. Açılınca
   * yerinde sonuç kalır. Açılmadan çıkılırsa kutu ana menüde bekler. Kutu verilemediyse aynı yerde nedeni
   * yazar (basılmaz). `bekle`: kürsü ve sayaçlar bitsin diye geçen süre. Dönen: beklemeden gösterir.
   */
  private kutuKosesi(c: Phaser.GameObjects.Container, bekle: number): () => void {
    const k = this.oyunKutu;
    const x = GAME_W / 2 - 450 + 150;
    const y = GAME_H / 2 - this.sonucH / 2 + 44;
    // pencere açılırken nesneler iç kaba taşınır (popIn): köşe kendi kabında durur
    const ic = this.add.container(0, 0);
    const kap = c.list.find((o): o is Phaser.GameObjects.Container => o instanceof Phaser.GameObjects.Container && o.x === GAME_W / 2 && o.y === GAME_H / 2 && o !== c);
    if (kap) ic.setPosition(-GAME_W / 2, -GAME_H / 2);
    (kap ?? c).add(ic);
    const satir = (yazi: string, renk: string, kalin: 800 | 900) => {
      const g = this.add.graphics();
      g.fillStyle(0x06191b, 0.85).fillRoundedRect(x - 130, y - 22, 260, 44, 22);
      ic.add([g, kapaliKutu(this, x - 98, y, 40), fitText(txt(this, x - 68, y, '', 16, renk, kalin).setOrigin(0, 0.5), yazi, 180, 16, 13)]);
    };
    const ciz = () => {
      ic.removeAll(true);
      if (!k) return satir(this.kutuYok ?? '', UI.cream, 800);
      const s = k.sonuc;
      if (s) {
        const ad = s.tur === 'biten' ? null : THEMES.find((t) => t.id === s.esya)?.name;
        const yazi = s.tur === 'parca' ? `${ad} · ${s.sayi}/${PARCA_GEREK}` : `+${fmt(s.kp)} ${KP}`;
        return satir(yazi, UI.goldHex, 900);
      }
      const b = new Button(this, x, y, 260, 50, 'Kutu kazandın · Aç', () => kutuAc(this, { id: k.id, masada: true, bitince: (r) => {
        if (!r) return;
        k.sonuc = r;
        if (ic.active) ciz();
      } }), UI.amber, 16);
      b.setIcon(kapaliDoku(this), 34);
      ic.add(b);
    };
    ciz();
    if (!bekle) return () => {};
    ic.setAlpha(0);
    const tw = this.tweens.add({ targets: ic, alpha: 1, delay: bekle, duration: DUR.base, ease: EASE.out });
    this.overlayTimers.push(tw);
    return () => {
      tw.remove();
      if (ic.active) ic.setAlpha(1);
    };
  }

  /**
   * Puan tablosu, K21 C "kahvehane çetelesi": kraft kâğıda kurşun kalemle tutulmuş çetele. Her el bir satır;
   * elin kazananı kırmızı kalemle kutulu, süren elin cezaları taralı satırda. back verilirse "Geri" ona döner.
   * El yazısı (Caveat) yalnız başlıkta ve "Toplam"da; rakamlar, adlar, kural adları Nunito.
   */
  private showScores(back?: () => void) {
    if (!back && (this.overlayKind === 'round' || this.overlayKind === 'final' || this.overlayKind === 'claim')) return;
    if (!back && this.overlayKind === 'scores') {
      this.closeOverlay();
      return;
    }
    const s = this.s;
    const cx = GAME_W / 2;
    const W = 900;
    const H = 660;
    const top = GAME_H / 2 - H / 2;
    const left = cx - W / 2;
    const c = this.openOverlay('scores', W, H, true, GAME_H / 2, false);
    const team = s.mode === 'team';
    const seatsFor = team ? [0, 1] : [0, 1, 2, 3];
    const colW = team ? 210 : 112;
    const colX = (i: number) => cx - 40 + i * colW + colW / 2 + (team ? 10 : 0);
    const rowRight = colX(seatsFor.length - 1) + colW / 2;
    const headY = top + (team ? 88 : 96);
    const headLine = headY + (team ? 30 : 17);
    const rowTop = top + (team ? 134 : 124);
    const rowH = 28;
    const live = s.phase === 'draw' || s.phase === 'action' || s.phase === 'claim';
    // süren el: bu elde şimdiden yazılan cezalar (işlek, okeyi alınan) ayrı satırda; toplam bunları içerir (N6)
    const pend = seatsFor.map((seat) => liveScore(s, seat) - s.players[seat].score);
    const pendRow = live && pend.some((v) => v !== 0);
    const rows = Math.max(s.history.length + (pendRow ? 1 : 0), 1);
    const totalY = rowTop + rows * rowH + 10;
    const jit = wobble(7);
    const HAND = { fontFamily: HAND_FONT, padding: { right: HAND_PAD } };

    // kâğıt + kurşun kalem sütun çizgileri + başlık altı çizgisi
    const g = this.add.graphics();
    paper(g, jit, left, top, W, H);
    seatsFor.forEach((_, i) => i && handLine(g, jit, colX(i) - colW / 2, headY - 18, colX(i) - colW / 2, totalY + 20, 1.6, CETELE.pencil, 0.55, 0));
    handLine(g, jit, colX(0) - colW / 2 - 70, headY - 18, colX(0) - colW / 2 - 70, totalY + 20, 1.6, CETELE.pencil, 0.55, 0);
    handLine(g, jit, left + 24, headLine, rowRight, headLine, 2, CETELE.pencil, 0.7); // uçlar Toplam çizgileriyle bir
    if (team) handLine(g, jit, colX(1) - colW / 2, headY - 26, colX(1) - colW / 2, totalY + 22, 2.4, CETELE.inkN, 0.45, 0.8);
    const marks = this.add.graphics();
    c.add([g, marks]);

    // başlık (el yazısı, hafif eğik), altı kırmızı kalemle çizili; yanında biten el sayısı kadar çentik
    const titleG = this.add.graphics();
    const title = txt(this, left + 92, top + 50, 'PUAN TABLOSU', 40, CETELE.ink, 700, HAND).setOrigin(0, 0.5).setAngle(-2);
    const titleW = () => title.width - HAND_PAD; // el yazısı harfleri kendi genişliğinden taşar: sağda pay bırakılır, ölçüye girmez
    const placeTitle = () => {
      titleG.clear();
      const tj = wobble(11);
      handLine(titleG, tj, left + 90, top + 72, left + 92 + titleW() + 6, top + 68, 3, CETELE.redN, 0.75, 1.6);
      tally(titleG, tj, left + 92 + titleW() + 36, top + 50, s.history.length);
    };
    placeTitle();
    // ilk açılışta Caveat henüz yüklenmediyse yedek yazıyla çizilir; yüklenince ölçüler yenilenir
    const onHand: (() => void)[] = [() => (title.style.update(true), placeTitle())];
    if (!handFontReady()) void loadHandFont().then(() => title.active && onHand.forEach((f) => f()));
    c.add([titleG, title]);
    const g0 = this.ctrl.game;
    const total = s.ruleOrder === 'random' ? '' : ` · ${g0.totalRounds} el`;
    c.add(txt(this, left + W - 30, top + 50, `${team ? 'Eşli' : 'Tekli'} oyun${total}`, 15, CETELE.ink2, 800).setOrigin(1, 0.5));

    // başlık satırı
    const noX = left + 52;
    const nameX = left + 76;
    const elHead = txt(this, left + 30, headY, 'El', 15, CETELE.ink2, 900).setOrigin(0, 0.5);
    c.add(elHead);
    c.add(txt(this, nameX, headY, 'Kural', 15, CETELE.ink2, 900).setOrigin(0, 0.5));
    seatsFor.forEach((seat, i) => {
      if (!team) return void c.add(onBase(fitName(txt(this, colX(i), headY, '', 15, i === 0 ? CETELE.red : CETELE.ink, 900).setOrigin(0.5), s.players[seat].name, colW - 10, 15), elHead));
      const ht = txt(this, colX(i) + 12, headY - 8, `Takım ${'AB'[i]}`, 17, CETELE.team[i], 900).setOrigin(0.5);
      const members = s.players.filter((_, p) => teamOf(p) === i).map((p) => p.name);
      c.add([ht, teamBadge(this, colX(i) + 12 - ht.width / 2 - 18, headY - 8, i, 10), fitName(txt(this, colX(i), headY + 14, '', 14, CETELE.ink2, 800).setOrigin(0.5), members.join(' · '), colW - 14, 14)]);
    });

    // biten eller
    s.history.forEach((r, ri) => {
      const y = rowTop + ri * rowH;
      const nums = seatsFor.map((seat, i) => {
        const d = r.deltas[seat];
        const winner = r.winner !== null && (team ? teamOf(r.winner) === seat : r.winner === seat);
        const t = txt(this, colX(i), y, `${d > 0 ? '+' : ''}${d}`, 17, d < 0 ? CETELE.good : CETELE.ink, 900).setOrigin(0.5);
        // kırmızı kalem halkası: rakamın mürekkep ortasında; sütun çizgilerine ve üst/alt satıra değmez
        if (winner) penOval(marks, colX(i), baseOf(t) - 17 * 0.36, Math.min(t.width / 2 + 13, colW / 2 - 7), rowH / 2 - 1.5, ri);
        return t;
      });
      c.add(onBase(txt(this, noX, y, `${ri + 1}.`, 16, CETELE.ink2, 800).setOrigin(1, 0.5), nums[0]));
      c.add(onBase(txt(this, nameX, y, resultName(s, r, ri, true), 16, CETELE.ink, 800).setOrigin(0, 0.5), nums[0]));
      if (roundMult(r)) c.add(onBase(txt(this, cx - 56, y, roundMult(r), 14, CETELE.red, 900).setOrigin(1, 0.5), nums[0]));
      c.add(nums);
    });
    // süren el
    if (pendRow) {
      const ri = s.history.length;
      const y = rowTop + ri * rowH;
      hatch(marks, left + 24, y - rowH / 2, rowRight - left - 24, rowH); // uçlar Toplam çizgileriyle bir
      const nums = pend.map((d, i) => txt(this, colX(i), y, d ? `+${d}` : '–', 17, d ? CETELE.red : CETELE.ink2, 900).setOrigin(0.5));
      c.add(onBase(txt(this, noX, y, `${ri + 1}.`, 16, CETELE.ink2, 800).setOrigin(1, 0.5), nums[0]));
      const nm = onBase(txt(this, nameX, y, g0.contract.custom ? (g0.contract.short ?? g0.contract.name) : g0.contract.name, 16, CETELE.ink, 800).setOrigin(0, 0.5), nums[0]);
      c.add([nm, onBase(txt(this, nm.x + nm.width + 8, y, 'sürüyor · ceza', 14, CETELE.red, 900).setOrigin(0, 0.5), nums[0]), ...nums]);
    }
    if (!s.history.length && !pendRow) c.add(txt(this, nameX, rowTop, 'Henüz biten el yok', 17, CETELE.ink2, 800).setOrigin(0, 0.5));

    // toplam: üstte ve altta kalın kalem çizgisi
    handLine(marks, jit, left + 24, totalY - 21, rowRight, totalY - 21, 2.4, CETELE.inkN, 0.8);
    handLine(marks, jit, left + 24, totalY + 20, rowRight, totalY + 20, 2.4, CETELE.inkN, 0.8);
    const totals = seatsFor.map((seat, i) => txt(this, colX(i), totalY, `${liveScore(s, seat)}`, 21, CETELE.ink, 900).setOrigin(0.5));
    const totalT = onBase(txt(this, left + 30, totalY, 'Toplam', 28, CETELE.ink, 700, HAND).setOrigin(0, 0.5), totals[0]);
    onHand.push(() => (totalT.style.update(true), totalT.setY(totalY), onBase(totalT, totals[0])));
    c.add([totalT, ...totals]);
    c.add(txt(this, rowRight, totalY + 34, 'Düşük puan iyidir', 14, CETELE.ink2, 800).setOrigin(1, 0.5));
    c.add(
      new Button(this, cx, top + H - 38, 200, 56, back ? 'Geri' : 'Kapat', () => (back ? back() : this.closeOverlay()), UI.slate, 20).setIcon(
        icon(back ? 'back' : 'close'),
        22,
      ),
    );
  }

  /** Online'da 15–11 sn arası durum satırında süre; son 10 sn uyarı rozeti sayar (süre dolarsa sunucu otomatik oynar). */
  private turnClock(): string {
    const left = this.turnLeft();
    return left !== null && left <= 15 && left > 10 ? ` · ⏱ ${left} sn` : '';
  }

  private turnLeft(): number | null {
    if (!this.ctrl.online || !this.turnStartedAt || !this.wasMyTurn || this.paused) return null;
    const total = this.turnTotal / 1000;
    return Math.min(total, Math.max(0, total - Math.floor((Date.now() - this.turnStartedAt) / 1000)));
  }

  /**
   * Sıra süresinin başladığı an: sunucu el başında ROUND_HOLD_MS bekler ve o sırada gelen sıraların
   * süresine kalan beklemeyi ekler. Halka bu ana kadar boş durur, sonra sunucuyla aynı anda dolar.
   */
  private turnClockStart(seat: number, total: number): number {
    // sunucu kalan süreyi bildirdiyse (geri yüklenen oda, yeniden bağlanma) halka onunla başlar
    const c = (this.ctrl as { clock?: { round: number; phase: string; seat: number; endsAt: number } | null }).clock;
    const s = this.ctrl.game.state;
    if (c && c.round === s.roundIndex && c.phase === s.phase && c.seat === seat) return c.endsAt - total;
    return Math.max(Date.now(), this.roundHoldUntil);
  }

  /** Süre rozeti görünür mü (son 10 saniye). */
  private clockBadgeOn(): boolean {
    const left = this.turnLeft();
    return left !== null && left <= (this.turnTotal < TURN_MS ? 5 : 10); // kısa kararda rozet yalnız son 5 sn
  }

  private clockBadge: Phaser.GameObjects.Container | null = null;
  private clockShown = -1;

  /**
   * Son 10 saniye: ıstakanın sağ üstünde uyarı rozeti geri sayar (amber). Son 5 saniyede kırmızı,
   * her saniye büyüyüp küçülür, tık sesi ve titreşim; ıstaka çerçevesi kızarır.
   */
  private updateClockBadge() {
    const left = this.turnLeft();
    // yazı da ("· 11 sn" düşer) aynı anda yenilenir: şerit tek kez kayar
    if (this.statusBadge !== this.clockBadgeOn()) {
      this.updateStatus();
      this.layoutStatus();
    }
    if (left === null || !this.clockBadgeOn()) {
      this.clockBadge?.setVisible(false);
      this.showRailTag();
      this.clockShown = -1;
      return;
    }
    if (!this.clockBadge) {
      const nb = this.add.container(RACK.board.x + RACK.board.w - 40, RACK.board.y - 4).setDepth(190);
      nb.add([this.add.graphics(), txt(this, 0, 2, '', 26, '#fff', 900).setOrigin(0.5), txt(this, 0, -40, '', 13, '#fff', 900).setOrigin(0.5).setStroke('#06191b', 4)]);
      this.clockBadge = nb;
    }
    // ifade tepsisi açıkken rozetin "ACELE ET!" yazısı tepsinin alt boşluğuna denk gelir: üstte kalsın
    const b = this.clockBadge.setVisible(true).setDepth(this.emoteTray?.active ? 3210 : 190);
    // bölme açıkken rozet taşın üstüne binmesin: ıstakanın sağında, boş çuhada
    const kk = this.stepOpen ? 0.8 : 1;
    if (this.stepOpen) b.setPosition(986, 462);
    else b.setPosition(RACK.board.x + RACK.board.w - 40, RACK.board.y - 4);
    if (!this.tweens.isTweening(b)) b.setScale(kk);
    this.showRailTag();
    if (left === this.clockShown) return;
    this.clockShown = left;
    const urgent = left <= 5;
    const [g, t, cap] = b.list as [Phaser.GameObjects.Graphics, Phaser.GameObjects.Text, Phaser.GameObjects.Text];
    const r = urgent ? 32 : 26;
    g.clear();
    g.fillStyle(0x06191b, 1);
    g.fillCircle(0, 0, r + 4);
    g.fillStyle(urgent ? 0xd93a3a : 0xe0962a, 1);
    g.fillCircle(0, 0, r);
    // küçük uyarı üçgeni (sağ üstte)
    g.fillStyle(0x06191b, 1);
    g.fillTriangle(r - 2, -r - 10, r + 14, -r + 14, r - 18, -r + 14);
    g.fillStyle(0xf5c451, 1);
    g.fillTriangle(r - 2, -r - 6, r + 10, -r + 11, r - 14, -r + 11);
    g.fillStyle(0x06191b, 1);
    g.fillRect(r - 3, -r - 1, 2.5, 6);
    g.fillRect(r - 3, -r + 7, 2.5, 2.5);
    t.setText(`${left}`).setFontSize(urgent ? 32 : 26);
    // bölme açıkken rozet 0,8 katında: yazısı yine 13 birim görünsün, yuvarlağa değmesin
    cap.setText(urgent ? 'ACELE ET!' : 'SÜRE').setFontSize(this.stepOpen ? 16.5 : 13).setY(-r - (this.stepOpen ? 20 : 18));
    if (urgent) {
      this.tweens.add({ targets: b, scale: { from: 1.35 * kk, to: kk }, duration: 380, ease: 'Back.easeOut' });
      sfx.tok();
      haptic(HAPTIC.medium);
      this.rackGlow.clear();
      const rb = RACK.board;
      this.rackGlow.lineStyle(5, 0xd93a3a, 0.95);
      this.rackGlow.strokeRoundedRect(rb.x - 3, this.rackTop() - 3, rb.w + 6, rb.y + rb.h - this.rackTop() + 6, 22);
    } else if (left === 10) this.tweens.add({ targets: b, scale: { from: 0.4, to: kk }, duration: 260, ease: 'Back.easeOut' });
  }

  /** Android geri tuşu: açık küçük pencereyi kapatır, yoksa oyun menüsünü açar (doğrudan çıkmaz). */
  onBack(): boolean {
    if (this.sekme?.acik()) return true; // koltuk başka sekmede: oyuncu düğmelerden seçer
    if (parcaGeri(this)) return true;
    if (this.tutorial && ogreticiGeri(this)) return true;
    if (this.mode.vitrin) return false; // vitrin: geri tuşu mağaza penceresini kapatır
    if (this.odak && this.overlayKind === 'none') {
      this.setOdak(false);
      return true;
    }
    if (this.overlayKind === 'menu' || this.overlayKind === 'scores' || this.overlayKind === 'player') this.closeOverlay();
    else if (this.overlayKind === 'none') this.showGameMenu();
    return true;
  }

  /** Oyun içi menü: dört ayar, satırlar, maçtan çık (onaylı); görünümü Ayarlar penceresiyle aynı (ui/oyunMenu.ts). */
  private showGameMenu() {
    if (this.overlayKind === 'round' || this.overlayKind === 'final' || this.overlayKind === 'claim') return;
    if (this.overlayKind === 'menu') {
      this.closeOverlay();
      return;
    }
    // online oyunu durdurma satırı (Durdur / Oyunu Durdur) ve altında açıklaması
    const oc = this.ctrl instanceof OnlineController ? this.ctrl : null;
    const row = oc ? pauseMenuRow(oc.pauseCan, { paused: !!oc.pause, humans: this.humansOn().length }) : null;
    if (row) hideNotice(this); // "Oyun durmadı" bildirimi bu satırın üstüne gelirdi
    oyunMenusu(
      this,
      {
        degisti: () => this.ayarDegisti(),
        kapat: () => this.closeOverlay(),
        // öğretici takılırsa: hazır eli baştan kur
        ogretici: this.tutorial ? () => void this.scene.restart(ogreticiMasasi(ogreticiTuru(this.mode.tutorial), this.mode.tutorialSection)) : undefined,
        cik: () => this.confirmExit(),
        durdur:
          row && oc
            ? {
                row,
                run: () => {
                  this.closeOverlay();
                  oc.pauseOp(row.op);
                },
              }
            : undefined,
        // test oyuncusu (§50)
        test: profile().tester ? () => void this.testAraclari() : undefined,
      },
      (h, cy) => {
        const c = this.openOverlay('menu', OYUN_MENU_W, h, true, cy, false);
        this.closeOnOutside(c, OYUN_MENU_W, h, cy);
        return c;
      },
    );
  }

  private async testAraclari() {
    const r = await unlockTesterTools(this);
    if (r !== 'ok' || !this.scene.isActive()) return;
    showTesterTools(this, () => undefined, {
      depth: 4500,
      table: {
        local: testOyunu(this.ctrl),
        online: this.ctrl.online,
        // eli değiştiren araçlardan önce: seçim ve şeritteki taşlar ıstakaya döner
        hazirla: () => {
          if (this.dealBusy || this.dealing || this.introPhase) return 'El başlıyor: birazdan dene';
          this.selected.clear();
          this.staged = [];
          return null;
        },
      },
    });
  }

  /**
   * Pencerenin dışına (karartmaya) dokununca kapanır; panelin kendisine dokunmak kapatmaz.
   * Oyun içi menü ve çıkış onayı için (dışarı dokunmak = Vazgeç).
   */
  /** Oyun içinde oyuncunun profil penceresi (koltuğuna dokununca; kendiminki ☰ altındaki simgeden). Dışarı dokununca ya da "Kapat" ile kapanır. */
  private showPlayerCard(seat: number) {
    if (this.overlayKind !== 'none' && this.overlayKind !== 'player') return; // el sonu, istek vb. açıkken açılmaz
    const s = this.s;
    const p = s.players[seat];
    if (!p) return;
    if (!this.mode.vitrin) sfx.select();
    // solda oyuncu ve bu oyun, sağda görünümünün vitrini (ıstaka, taş, taş arkası, masa örtüsü)
    const W = 880;
    const H = 498;
    const cx = GAME_W / 2;
    const cy = GAME_H / 2 - 10;
    const top = cy - H / 2;
    const c = this.openOverlay('player', W, H, true, cy);
    this.closeOnOutside(c, W, H, cy);
    // §72 A set ışıltısı: beşi takılı usta seti (yalnız kendi kartımda; şimdilik sunucuya gitmez)
    const glowSet = seat === 0 && this.frameOf(0) === profile().frame ? wornUstaSet() : undefined;
    // avatar köşeden 70 px içeride: ışığın dış kenarı 54 + 12 + 3 = 69, kartın içinde kalır
    if (glowSet) c.add(setGlow(this, glowSet, cx - W / 2 + 70, top + 70, 54, 12));
    const g = this.add.graphics();
    c.add(g);
    const col = p.color ?? [0x3b8fe6, 0xd9534f, 0x8e5bd6, 0xe0962a][seat % 4];
    c.add(avatar(this, g, cx - W / 2 + 70, top + 70, 40, col, p.avatar ?? adHarfi(p.name), this.frameOf(seat)));
    // galibiyet serisi: resmin sağ üstünde, addan önce biter
    const seri = masaSerisi(p, this.mode.vitrin ? null : galibiyetSerisi());
    const seriHap = seriIsareti(this, cx - W / 2 + 123, top + 37, 13, seri?.simdi, 'sag');
    if (seriHap) c.add(seriHap);
    // sağ üst köşe hediye düğmesine ayrıldı: ad ve haplar oraya girmez
    const sag = cx + W / 2 - 200;
    const nameT = fitText(txt(this, cx - W / 2 + 128, top + 40, p.name, 28, '#fff', 900), p.name, sag - (cx - W / 2 + 128), 28, 16, false);
    c.add(nameT);
    // haftalık çift okey rozeti: avatarın sol altında; adın yanında (yapımcı hapından sonra) yer varsa süre hapı
    const cift = ciftOkeyOn(p.ciftOkey);
    if (cift) c.add(ciftOkeySeal(this, cx - W / 2 + 70 - 31, top + 70 + 31, 14, cift, !!ciftOkeyOn(p.ciftOkeyMor)));
    let pillX = nameT.x + nameT.width + 12;
    if (p.owner) {
      // §64: yapımcı — avatarda mühür, adın yanında hap (yer varsa)
      c.add(ownerSeal(this, cx - W / 2 + 70 - 31, top + 70 - 31, 12, true));
      const px = pillX;
      const fs = ownerPillWidth(this, 22, 13) <= sag - px ? 13 : 12; // hap kaybolmasın: 13 sığmayan uzun adda eski boy
      if (px + ownerPillWidth(this, 22, fs) <= sag) {
        c.add(ownerPill(this, px, top + 57, 22, fs));
        pillX = px + ownerPillWidth(this, 22, fs) + 8;
      }
    }
    if (cift) {
      const lab = ciftOkeyLabel(cift, true);
      const fs = ciftOkeyPillWidth(this, lab, 22, 13) <= sag - pillX ? 13 : 12;
      if (pillX + ciftOkeyPillWidth(this, lab, 22, fs) <= sag) c.add(ciftOkeyPill(this, pillX, top + 57, lab, cift, 22, fs));
    } else if (glowSet) {
      // set şeridi adın yanında (yer varsa; yoksa yalnız ışıltı)
      const rb = setRibbon(this, glowSet, nameT.x + nameT.width + 12, top + 57);
      if (nameT.x + nameT.width + 12 + (rb.getData('w') as number) <= sag) c.add(rb);
      else rb.destroy();
    }
    const partner = seat !== 0 && s.mode === 'team' && teamOf(seat) === teamOf(0);
    const kind = p.isBot ? 'Bot' : partner ? 'Takım arkadaşın' : 'Oyuncu';
    // botun kartı yalnız ıstakasını taşır (K11): istatistik gösterilmez
    // kendi kartım güncel profilden: oyun başında gönderilen kart eskimiş ya da (eski kayıtta) hiç olmayabilir
    const card = seat === 0 && !this.mode.vitrin ? playerCard() : p.card;
    const human = card && !p.isBot ? card : undefined;
    const lvl = human ? `Seviye ${human.level}` : '';
    const x0 = cx - W / 2 + 28; // sol sütun
    const lw = 296;
    const by = top + 128; // başlığın altı
    const sub = txt(this, cx - W / 2 + 128, top + 80, [kind, lvl].filter(Boolean).join(' · '), 18, UI.muted, 800);
    c.add(sub);
    if (s.mode === 'team') {
      const t = teamOf(seat);
      c.add(teamBadge(this, cx - W / 2 + 102, top + 102, t, 12));
      c.add(txt(this, sub.x + sub.width + 12, top + 80, TEAMS[t].name, 18, TEAMS[t].hex, 900));
    }
    // kart: seviye / rozet / oyun / galibiyet (bot ise yalnız bu oyun)
    const won = s.history.filter((h) => h.winner === seat).length;
    const cells: [string, string][] = human
      ? [
          ['Rozet', `${human.badges}`],
          ['Oyun', `${human.games}`],
          ['Galibiyet', `${human.wins}`],
          ['Oran', human.games ? `%${Math.round((human.wins / human.games) * 100)}` : '—'],
          // sunucu seriyi yazdıysa iki kutu daha
          ...(seri ? ([['Seri', `${seri.simdi}`], ['En yüksek', `${seri.en}`]] as [string, string][]) : []),
        ]
      : p.isBot
        ? [
            ['Tür', 'Bilgisayar'],
            ['Zorluk', 'Normal'],
          ]
        : []; // kartı gelmemiş oyuncu: yalnız bu oyun
    // ikişerli kutular; seriyle altı kutu üçerli: iki sıra kalır, vitrin ve "BU OYUN" yerinden oynamaz
    const su = cells.length > 4 ? 3 : 2;
    const cw = (lw - 8 * (su - 1)) / su;
    cells.forEach(([k, v], i) => {
      const x = x0 + (i % su) * (cw + 8);
      const y = by + Math.floor(i / su) * 76;
      g.fillStyle(0x06191b, 0.7);
      g.fillRoundedRect(x, y, cw, 68, 14);
      c.add(txt(this, x + cw / 2, y + 9, k, 14, UI.muted, 900).setOrigin(0.5, 0));
      c.add(fitText(txt(this, x + cw / 2, y + 45, v, 24, UI.goldHex, 900).setOrigin(0.5), v, cw - (su === 3 ? 16 : 24), 24, 17, false));
    });
    // bu oyun: kutuların altında kalan yer (botta tek sıra kutu var, bilgiler alt alta)
    const gy = by + Math.ceil(cells.length / su) * 76;
    const gh = by + 268 - gy;
    g.fillStyle(0x06191b, 0.7);
    g.fillRoundedRect(x0, gy, lw, gh, 14);
    c.add(txt(this, x0 + lw / 2, gy + 12, 'BU OYUN', 14, UI.muted, 900).setOrigin(0.5, 0));
    const got = this.giftCount[seat]; // yalnız bu masadaki hediyeler
    const now = [`${p.score} puan`, `${won} el bitirdi`, p.opened ? 'Bu elde açtı ✓' : 'Bu elde açmadı', `Elinde ${p.hand.length} taş`];
    const lines = gh > 150 ? now : [now.slice(0, 2).join('  ·  '), now.slice(2).join('  ·  ')];
    if (got) lines.push(`${got} hediye aldı`);
    lines.forEach((l, i) => c.add(fitText(txt(this, x0 + lw / 2, gy + 34 + ((gh - 44) * (i + 0.5)) / lines.length, l, 18, UI.cream, 800).setOrigin(0.5), l, lw * 0.88, 18, 14, false)));
    // görünümü: kendi seçimlerim profilden, başkasınınki kartından (botta ve eski kartta ücretsiz başlangıç görünümü)
    const mine = seat === 0 ? withThemePreview(profile()) : null;
    const look: Gorunum = mine
      ? { rack: mine.rackTheme, tile: mine.tileTheme, back: mine.backTheme, felt: mine.feltTheme }
      : { rack: this.rackOf(seat) ?? DEFAULT_RACK, tile: p.card?.tile ?? 'tile-klasik', back: p.card?.back ?? 'back-cini', felt: p.card?.felt ?? 'felt-yesil' };
    const vitrin = gorunumVitrini(this, look, x0 + lw + 20, by, W - 56 - lw - 20, 268);
    c.add(vitrin);
    // hediye: online masada, başkasına, sunucu biliyorsa
    if (seat !== 0 && this.ctrl.online && this.gifts && !this.mode.preview)
      c.add(new Button(this, cx + W / 2 - 104, top + 60, 152, 52, 'Hediye', () => this.openGiftPicker(seat), UI.amber, 18).setIcon(icon('gift'), 24));
    // §54 K9: ifadelerini sustur (yalnız bu oyun, yalnız bu ekranda); ifadeler açıksa ve başkasıysa
    const canMute = seat !== 0 && emotesOn() && !this.mode.tutorial && !this.mode.preview;
    c.add(new Button(this, canMute ? cx + 110 : cx, top + H - 52, 200, 56, 'Kapat', () => this.closeOverlay(), UI.slate, 19));
    if (canMute) {
      const mute = new Button(this, cx - 110, top + H - 52, 200, 56, '', () => {
        if (this.mutedSeats.has(seat)) this.mutedSeats.delete(seat);
        else this.mutedSeats.add(seat);
        paintMute();
      }, UI.slate, 17);
      const paintMute = () => {
        const on = this.mutedSeats.has(seat);
        mute.setLabel(on ? 'İfadeleri aç' : 'İfadeleri sustur').setIcon(icon(on ? 'sound' : 'mute'), 22);
      };
      paintMute();
      c.add(mute);
    }
    if (!this.mode.preview && koltukSikayeti({ acik: this.sikayet, online: this.ctrl.online, koltuk: seat, bot: p.isBot, oyuncuydu: this.oyuncuydu.has(seat) }))
      kartSikayeti(this, c, {
        x: cx - W / 2,
        y: top + H - 52,
        kutu: { x: x0 + lw + 20, y: by - 24, w: W - 56 - lw - 20, h: 292 },
        vitrin,
        edildi: this.sikayetEdilen.has(seat),
        sustur: canMute,
        gonder: (neden) => bildirKoltuk(seat, neden),
        acildi: (acik) => (this.sikayetKutusu = acik),
        sonuc: (h, kapali) => {
          if (h.ad === 'gitti') this.sikayetEdilen.add(seat);
          if (!kapali || !this.sys.isActive()) return;
          if (h.ad === 'gitti') showNotice(this, 'success', 'Şikâyetin alındı', { place: 'table' });
          else if (h.ad === 'hata') showNotice(this, 'info', `Şikâyetin gönderilemedi: ${h.mesaj}`, { place: 'table' });
        },
      });
    haptic(HAPTIC.light);
  }

  private closeOnOutside(c: Phaser.GameObjects.Container, w: number, h: number, cy = GAME_H / 2) {
    const dim = c.list.find((o) => o instanceof Phaser.GameObjects.Rectangle) as Phaser.GameObjects.Rectangle | undefined;
    if (!dim) return;
    const block = this.add.zone(GAME_W / 2, cy, w, h).setInteractive();
    c.addAt(block, c.getIndex(dim) + 1);
    // menüyü açan dokunuşun parmak kalkışı kapatmasın: basış da karartmada başlamalı
    let downHere = false;
    dim.on('pointerdown', () => (downHere = true));
    dim.on('pointerup', () => {
      if (downHere && this.overlay === c) this.closeOverlay();
      downHere = false;
    });
  }

  private showEconomyNotices() {
    for (const n of takeEconomyNotices()) {
      const t = tableName(n.table);
      if (n.kind === 'fee') showNotice(this, 'info', `Masa ücreti${t ? ` (${t})` : ''} · pot kazananın`, { place: 'table', amount: `−${fmt(n.amount)} ${KP}` });
      else if (n.kind === 'pot') {
        showGain(this, { kp: n.amount, xp: 0, badges: [] });
        showNotice(this, 'success', `Pot senin! +${fmt(n.amount)} ${KP}`, { place: 'table' });
      } else if (n.kind === 'refund') showNotice(this, 'success', `Maç bozuldu: masa ücretin iade edildi (+${fmt(n.amount)} ${KP})`, { place: 'table' });
    }
  }

  /** Online maç sürerken çıkan ceza alır; botlu oyunda, öğreticide ve oyun bitmişse ceza yok. */
  private get leaveIsPenalized() {
    return this.ctrl.online && this.s.phase !== 'gameOver';
  }

  /** Maç bulmayla kurulan maçta ilk el bitmedi mi (çıkarsa maç bozulur: C6). */
  private get inFirstHand() {
    return !!this.mode.match && this.ctrl.online && this.s.history.length === 0 && this.s.phase !== 'roundOver' && this.s.phase !== 'gameOver';
  }

  private confirmExit() {
    let durum: CikisDurumu;
    if (this.leaveIsPenalized && penaltyExempt()) durum = { tur: 'muaf' };
    else if (this.inFirstHand && firstHandLeaveFree()) durum = { tur: 'ilkEl' };
    else if (this.leaveIsPenalized) {
      const pen = leavePenalty();
      durum = { tur: 'ceza', kp: `${pen.kp} ${KP}`, dk: pen.min };
    } else durum = { tur: this.tutorial ? 'ogretici' : 'botlu' };
    cikisOnayi(this, { ogretici: !!this.tutorial, bilgi: cikisBilgisi(durum), cik: () => this.leaveMatch(), vazgec: () => this.closeOverlay() }, (h, cy) => {
      const c = this.openOverlay('menu', CIKIS_ONAY_W, h, true, cy, false);
      this.closeOnOutside(c, CIKIS_ONAY_W, h, cy);
      return c;
    });
  }

  private leaveMatch() {
    // botlu oyundan bilerek çıkış: yarım oyun kaydı silinir ("ilerlemen kaybolur")
    if (!this.ctrl.online && !this.tutorial && !this.mode.preview) clearSave();
    if (this.inFirstHand) {
      const pen = recordFirstHandLeave();
      if (pen) this.registry.set('leavePenalty', pen);
    } else if (this.leaveIsPenalized) {
      const pen = recordLeave();
      this.registry.set('leavePenalty', pen);
    }
    this.exitToMenu();
  }

  /** Biten Maç Ara maçından aynı tür ve masayla yeni arama: menüye dönülür, arama orada başlar (denetimler menüdeki gibi). */
  private yenidenAra() {
    if (netYok(this)) return;
    this.registry.set(TEKRAR_KEY, sonArama(this.s.masa?.seviye));
    this.exitToMenu();
  }

  /** Menüye dön: online'da odadan çıkılır (koltuğu bot devralır). */
  private exitToMenu() {
    if (this.ctrl.online) connection.leave();
    this.scene.start('menu');
  }
}
