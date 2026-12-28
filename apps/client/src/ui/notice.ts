import Phaser from 'phaser';
import { GAME_W } from '../layout';
import { NoticeStack } from './noticeStack';
import { TasliYazi } from './tasliYazi';
import { txt } from './text';
import { tasVar } from '../view/tasliYazi';
import { motionReduced } from './tokens';
import { SERIT, kisaUyari } from './masaBildirim';

/**
 * Uyarı bileşeni (İstişare §38, seçenek A "koyu kart"; docs/GORSEL.md "Uyarı bileşeni").
 * Oyundaki ve ana ekrandaki bütün uyarılar bu tek kartla çıkar:
 * - koyu zemin, tür renginde kalın çerçeve, solda renkli daire içinde simge, beyaz ve büyük yazı;
 * - dört tür: uyarı (turuncu "!"), ceza (kırmızı "!", kaybedilen miktar önde büyük), bilgi (turkuaz "i"),
 *   başarı (yeşil "✓"). Tür çağrıdan gelir, metinden çıkarılmaz;
 * - yer: menü/lobi/profilde üst çubuğun altı (masada §66 şeridi, aşağıda);
 *   lobideki küçük onaylar ("Link kopyalandı", "Kod: …") basılan düğmenin yanında, aynı görünümün küçüğüyle;
 * - davranış: kısa giriş (uyarı ve cezada hafif sallanma), metnin uzunluğuna göre 2,5–5 sn, dokununca kapanır;
 *   aynı anda tek uyarı (yenisi eskisinin yerini alır, ama eskisi en az MIN_MS görünür: hiçbiri kaybolmaz);
 *   aynı uyarı yinelenirse süre uzar. Azaltılmış animasyonda yalnız belirme/solma.
 * Ses ve titreşim çağıranda kalır (bugünkü gibi).
 *
 * Ana menü (`stackNotices`): tek kart yerine yığın. En eski üstte, yeni gelen beklemeden altına çıkar (ana menüde yer iki karta yeter);
 * üstteki sönünce alttakiler bir basamak yukarı kayar. Yeri: alt yazı ile alt çubuk arasındaki boş bant (logoya,
 * düğmelere binmez); pencere açıkken ekranın en üstü (pencerenin düğmelerini örtmesin).
 *
 * §66 masa uyarıları (`place: 'table'`): kart yerine ince şerit, yönlendirme şeridinin yerinde
 * (docs/ui-cila/uyarilar-66/PLAN.md, aday A):
 * - dokunma alanı yok: altındaki pere/yuvaya dokunmak hamleyi yapar; kapatmak için dokunmak gerekmez;
 * - 2,5–4 sn'de kendiliğinden söner (150 ms belirme, 180 ms sönme; kayma/büyüme/sallanma yok);
 * - sakin görünüm (ui/masaBildirim.ts `SERIT`): soluk zemin ve çerçeve, tür rengi yalnız simgede, cümle kısa (`kisaUyari`);
 * - yapılamayan hamle uyarısı sıra beklemez, eskisinin yerine hemen geçer; ceza/bilgi/başarı kendi
 *   aralarında en az MIN_MS kuralını korur (kaybolmasınlar); başarılı hamle uyarıyı siler (hideNotice);
 * - yeri ve yazı boyu sahneden gelir (setNoticeHost): ray açıkken durum yazısının boş yer arayıcısı;
 *   şerit görünürken yönlendirme yazısı gizlenir, sönünce geri gelir.
 */
export type NoticeKind = 'warn' | 'penalty' | 'info' | 'success';

export interface NoticeOpts {
  /** Ceza: metnin önünde büyük yazılan miktar ("+50", "−100 KP"). */
  amount?: string;
  /** 'table': masada şeridin üstü · 'top' (varsayılan): üst çubuğun altı. */
  place?: 'table' | 'top';
  /** Küçük onay: bu noktanın (basılan düğmenin) yanında, küçük kart. Tek uyarı kuralı bunu bağlamaz. */
  at?: { x: number; y: number };
  /**
   * Açık pencerenin içinde ince kart: `kap` pencerenin kabı, `y` kartın ortası. Yığına girmez, sıra beklemez (yenisi
   * eskisinin yerini hemen alır); pencere kapanınca onunla gider.
   */
  pencere?: { kap: Phaser.GameObjects.Container; y: number };
  /** Varsayılan derinlik yerine (ör. pencerelerin üstünde kalsın). */
  depth?: number;
  /** 'top' yerleşimde kartın merkez y'si (varsayılan: üst çubuğun altı). Logoya binmemesi gereken haberler için. */
  y?: number;
  /** Kart (menü): renkli ✓ dairesi yerine h yüksekliğinde çizim (ör. kazanılan ay tepkisi). */
  pic?: (scene: Phaser.Scene, x: number, y: number, h: number) => Phaser.GameObjects.GameObject;
}

const KIND: Record<NoticeKind, { color: number; icon: string }> = {
  warn: { color: 0xe8743b, icon: '!' },
  penalty: { color: 0xd8433a, icon: '!' },
  info: { color: 0x4cc0b2, icon: 'i' },
  success: { color: 0x2e9a5c, icon: '✓' },
};

const BG = 0x06191b;
/** Masada kartın alt kenarı (§66 öncesi; masa uyarıları artık şerit, bkz. buildStrip). */
export const NOTICE_TABLE_BOTTOM = 450;
/** Menü, lobi, profil: kartın üst kenarı üst çubuğun hemen altında. */
export const NOTICE_TOP = 80;
/** Bir uyarı en az bu kadar görünür; daha erken gelen farklı uyarı sıraya girer. */
const MIN_MS = 1100;

interface Item {
  kind: NoticeKind;
  text: string;
  opts: NoticeOpts;
}

interface Slot {
  c: Phaser.GameObjects.Container | null;
  key: string;
  kind: NoticeKind | null;
  shownAt: number;
  timer: Phaser.Time.TimerEvent | null;
  queue: Item[];
  queueTimer: Phaser.Time.TimerEvent | null;
}

const slots = new WeakMap<Phaser.Scene, { main: Slot; at: Slot; pencere: Slot }>();

/** Masa şeridinin yerini veren sahne (TableScene): yönlendirme şeridinin yeri ve onu gizleme/geri getirme. */
export interface NoticeHost {
  /**
   * Şeridin merkezi, yazı boyu ve (gerekirse) en çok genişliği; `measure(fs, maxW)` o boyda ve o genişliğe
   * sarılmış şeridin genişliğini/yüksekliğini verir. Dar yerde şerit 2–3 satıra sarılabilir.
   */
  spot(measure: (fs: number, maxW?: number) => { w: number; h: number }): { x: number; y: number; fs: number; maxW?: number };
  /** Şerit göründü (true) / söndü (false): yönlendirme yazısı gizlenir / geri gelir. */
  shown(on: boolean): void;
}

const hosts = new WeakMap<Phaser.Scene, NoticeHost>();

/** Masa şeridinin yerini sahne verir (§66). Sahne kapanınca kayıt silinir. */
export function setNoticeHost(scene: Phaser.Scene, host: NoticeHost): void {
  hosts.set(scene, host);
  scene.events.once('shutdown', () => hosts.delete(scene));
}

/** Masa şeridi: en çok 790 genişlik (x 245–1035: atma yuvaları dışarıda), yazı 22, tek satırda 40 yükseklik. */
const STRIP_MAX_W = 790;
const STRIP_FS = 22;
const STRIP_H = 40;
/** Masa şeridinin ekranda kalacağı süre: 2,5–4 sn. */
export function stripMs(text: string): number {
  return Phaser.Math.Clamp(2500 + text.length * 30, 2500, 4000);
}

function slotsOf(scene: Phaser.Scene) {
  let s = slots.get(scene);
  if (!s) {
    const mk = (): Slot => ({ c: null, key: '', kind: null, shownAt: 0, timer: null, queue: [], queueTimer: null });
    s = { main: mk(), at: mk(), pencere: mk() };
    slots.set(scene, s);
    // sahne yeniden açılınca eski kartlar yok olmuştur: kayıt da sıfırlansın
    scene.events.once('shutdown', () => slots.delete(scene));
  }
  return s;
}

/** Uyarının ekranda kalacağı süre: metnin uzunluğuna göre 2,5–5 sn. */
export function noticeMs(text: string): number {
  return Phaser.Math.Clamp(2500 + text.length * 30, 2500, 5000);
}

/** Uyarı göster (tek giriş noktası). */
export function showNotice(scene: Phaser.Scene, kind: NoticeKind, text: string, opts: NoticeOpts = {}): void {
  if (opts.place === 'table' && !opts.at) text = kisaUyari(text);
  const slot = slotsOf(scene)[opts.pencere ? 'pencere' : opts.at ? 'at' : 'main'];
  const key = `${kind}|${opts.amount ?? ''}|${text}`;
  const now = scene.time.now;
  if (opts.place === 'table' && !opts.at) return showStrip(scene, slot, { kind, text, opts }, key);
  const pile = piles.get(scene);
  if (pile && !opts.at && !opts.pencere) return pile.push({ kind, text, opts }, key);
  // aynı uyarı yineleniyor: yenisini açma, süreyi uzat (uyarı/cezada yine hafifçe sallan)
  if (slot.c?.active && slot.key === key && !slot.queue.length) {
    slot.timer?.remove(false);
    slot.timer = scene.time.delayedCall(noticeMs(text), () => close(scene, slot));
    if (!motionReduced() && (kind === 'warn' || kind === 'penalty')) shake(scene, slot.c);
    return;
  }
  if (opts.pencere) return open(scene, slot, { kind, text, opts }, key);
  // eskisi çok kısa göründüyse yenisi biraz bekler (hiçbir uyarı kaybolmaz)
  const wait = slot.c?.active ? slot.shownAt + MIN_MS - now : 0;
  if (wait > 0 || slot.queue.length) {
    if (!slot.queue.some((q) => `${q.kind}|${q.opts.amount ?? ''}|${q.text}` === key)) slot.queue.push({ kind, text, opts });
    if (!slot.queueTimer) slot.queueTimer = scene.time.delayedCall(Math.max(wait, 0), () => drain(scene, slot));
    return;
  }
  open(scene, slot, { kind, text, opts }, key);
}

/** §66 masa şeridi: uyarı sıra beklemez; ceza/bilgi/başarı kendi aralarında en az MIN_MS görünür. */
function showStrip(scene: Phaser.Scene, slot: Slot, item: Item, key: string) {
  const { kind, text } = item;
  if (slot.c?.active && slot.key === key) {
    slot.timer?.remove(false);
    slot.timer = scene.time.delayedCall(stripMs(text), () => close(scene, slot));
    if (SERIT.sallanir && !motionReduced() && (kind === 'warn' || kind === 'penalty')) shake(scene, slot.c);
    return;
  }
  const curKind = slot.c?.active ? slot.kind : null;
  const young = curKind !== null && curKind !== 'warn' && scene.time.now - slot.shownAt < MIN_MS;
  // önceki yapılamayan hamle uyarısı sırada bekliyorsa artık geçersiz: yenisi gelir
  if (kind === 'warn') slot.queue = slot.queue.filter((q) => q.kind !== 'warn');
  if (young || (kind !== 'warn' && slot.queue.length)) {
    if (!slot.queue.some((q) => `${q.kind}|${q.opts.amount ?? ''}|${q.text}` === key)) slot.queue.push(item);
    if (!slot.queueTimer) slot.queueTimer = scene.time.delayedCall(Math.max(slot.shownAt + MIN_MS - scene.time.now, 0), () => drain(scene, slot));
    return;
  }
  open(scene, slot, item, key);
}

/** Ray açılıp kapanınca (durum yazısı yer değiştirince) masa şeridi de yeni yerine geçer. */
export function relayoutNotice(scene: Phaser.Scene): void {
  const c = slots.get(scene)?.main.c;
  if (!c?.active || !c.getData('strip')) return;
  placeStrip(scene, c);
}

/**
 * Yapılamayan hamle uyarısını hemen kaldır (ör. ardından başarılı bir hamle geldi). Yalnız "uyarı" türü
 * kalkar: aynı hamlenin doğurduğu ceza/bilgi/başarı kartları (işlek cezası gibi) yerinde kalır.
 */
export function hideNotice(scene: Phaser.Scene): void {
  const s = slots.get(scene);
  if (!s) return;
  s.main.queue = s.main.queue.filter((q) => q.kind !== 'warn');
  if (s.main.kind === 'warn') close(scene, s.main);
}

/** Ana menü yığınında uyarı ya da ceza kartı görünüyor, sönüyor ya da sırada mı (bilgi ve başarı kartları sayılmaz). */
export function menuUyarisiVar(scene: Phaser.Scene): boolean {
  return piles.get(scene)?.uyariVar() ?? false;
}

/** Üstteki uyarı kartı ekranda mı ya da sırada bekleyen var mı. */
export function noticeOpen(scene: Phaser.Scene): boolean {
  const m = slots.get(scene)?.main;
  return !!m && (!!m.c?.active || m.queue.length > 0);
}

/**
 * Ekrandaki ana kartı (metni `text` olan) devral: kendi kapanma zamanlayıcısı durur, kart artık uyarı
 * sisteminin değildir; çağıran onu dönüştürür ve yok eder (§46: kart → kalıcı sayaç). Kart yoksa
 * (kullanıcı dokunup kapattı ya da başka uyarı yerini aldı) null.
 */
export function takeNotice(scene: Phaser.Scene, text: string): { c: Phaser.GameObjects.Container; w: number; h: number } | null {
  const pile = piles.get(scene);
  if (pile) return pile.take(text);
  const slot = slots.get(scene)?.main;
  const c = slot?.c;
  if (!slot || !c?.active || !slot.key.endsWith(`|${text}`)) return null;
  slot.timer?.remove(false);
  slot.timer = null;
  slot.c = null;
  slot.key = '';
  slot.kind = null;
  scene.tweens.killTweensOf(c);
  c.each((o: Phaser.GameObjects.GameObject) => o.input && o.disableInteractive());
  const hit = c.getData('hit') as Phaser.GameObjects.Zone;
  // sıradaki uyarı varsa beklemesin
  if (slot.queue.length && !slot.queueTimer) slot.queueTimer = scene.time.delayedCall(0, () => drain(scene, slot));
  return { c, w: hit.width, h: hit.height };
}

function drain(scene: Phaser.Scene, slot: Slot) {
  slot.queueTimer = null;
  const next = slot.queue.shift();
  if (!next) return;
  open(scene, slot, next, `${next.kind}|${next.opts.amount ?? ''}|${next.text}`);
  if (slot.queue.length) slot.queueTimer = scene.time.delayedCall(MIN_MS, () => drain(scene, slot));
}

function close(scene: Phaser.Scene, slot: Slot) {
  slot.timer?.remove(false);
  slot.timer = null;
  const c = slot.c;
  slot.c = null;
  slot.key = '';
  slot.kind = null;
  if (!c?.active) return;
  scene.tweens.killTweensOf(c);
  c.each((o: Phaser.GameObjects.GameObject) => o.input && o.disableInteractive());
  scene.tweens.add({ targets: c, alpha: 0, duration: 180, onComplete: () => c.destroy() });
  if (c.getData('strip')) hosts.get(scene)?.shown(false);
}

function shake(scene: Phaser.Scene, c: Phaser.GameObjects.Container) {
  const x0 = c.getData('x0') as number;
  scene.tweens.add({ targets: c, x: x0 + 6, duration: 45, yoyo: true, repeat: 3, onComplete: () => c.setX(x0) });
}

function open(scene: Phaser.Scene, slot: Slot, item: Item, key: string) {
  const prev = slot.c;
  if (prev?.active) {
    slot.timer?.remove(false);
    scene.tweens.killTweensOf(prev);
    scene.tweens.add({ targets: prev, alpha: 0, duration: 120, onComplete: () => prev.destroy() });
  }
  if (item.opts.place === 'table' && !item.opts.at) {
    // §66 masa şeridi: dokunma alanı yok, yalnız solma
    const c = buildStrip(scene, item);
    slot.c = c;
    slot.key = key;
    slot.kind = item.kind;
    slot.shownAt = scene.time.now;
    slot.timer = scene.time.delayedCall(stripMs(item.text), () => close(scene, slot));
    hosts.get(scene)?.shown(true);
    c.setAlpha(0);
    scene.tweens.add({ targets: c, alpha: 1, duration: 150 });
    if (SERIT.sallanir && !motionReduced() && (item.kind === 'warn' || item.kind === 'penalty')) scene.time.delayedCall(150, () => c.active && shake(scene, c));
    return;
  }
  // masa şeridinin yerine kart geçiyorsa yönlendirme yazısı geri gelsin
  if (prev?.getData('strip')) hosts.get(scene)?.shown(false);
  const c = build(scene, item);
  slot.c = c;
  slot.key = key;
  slot.kind = item.kind;
  slot.shownAt = scene.time.now;
  slot.timer = scene.time.delayedCall(noticeMs(item.text), () => close(scene, slot));
  // dokununca kapanır; sürükleme sürerken dokunuşu yutmaz (bırakma kartın altına da düşebilir)
  const hit = c.getData('hit') as Phaser.GameObjects.Zone;
  hit.on('pointerdown', () => {
    const dragging = scene.input.manager.pointers.some((p) => scene.input.getDragState(p) > 0);
    if (dragging || slot.c !== c) return;
    close(scene, slot);
    if (slot.queue.length && !slot.queueTimer) slot.queueTimer = scene.time.delayedCall(0, () => drain(scene, slot));
  });

  const reduced = motionReduced();
  const y0 = c.y;
  if (reduced) {
    c.setAlpha(0);
    scene.tweens.add({ targets: c, alpha: 1, duration: 120 });
    return;
  }
  c.setAlpha(0).setScale(0.94).setY(y0 + 12);
  scene.tweens.add({ targets: c, alpha: 1, scale: 1, y: y0, duration: 200, ease: 'Back.easeOut' });
  if (item.kind === 'warn' || item.kind === 'penalty') scene.time.delayedCall(200, () => c.active && shake(scene, c));
}

/**
 * §66 masa şeridi: yuvarlak köşeli ince şerit, soluk zemin ve ince soluk çerçeve (`SERIT`), tür renginde küçük simge; ceza
 * miktarı önde ve tür renginde (kırmızı). Tek satırda 40, iki satırda sıkı satır aralığıyla ≈60 yükseklik.
 * Dokunma alanı yok. Yeri ve yazı boyu sahneden (NoticeHost); yoksa yönlendirme şeridinin yeri.
 */
function buildStrip(scene: Phaser.Scene, item: Item): Phaser.GameObjects.Container {
  const { kind, text, opts } = item;
  const k = { icon: KIND[kind].icon, color: SERIT.renk[kind] };
  const g = scene.add.graphics();
  const ic = txt(scene, 0, -1, k.icon, 18, '#ffffff', 900).setOrigin(0.5);
  const amount = opts.amount ? txt(scene, 0, -1, opts.amount, 26, hex(k.color), 900).setOrigin(0, 0.5) : null;
  // yazıda taş varsa (`{k7}`) küçük taş resmiyle çizilir; şerit tek satırda yine 40
  const t = tasVar(text)
    ? new TasliYazi(scene, 0, 0, text, { size: STRIP_FS, color: '#ffffff', weight: 800, kat: 1.35, maxW: 600 }).setOrigin(0, 0.5)
    : txt(scene, 0, 0, text, STRIP_FS, '#ffffff', 800, { wordWrap: { width: 600, useAdvancedWrap: true }, lineSpacing: -3 }).setOrigin(0, 0.5);
  const parts: Phaser.GameObjects.GameObject[] = [g, ic, t];
  if (amount) parts.push(amount);
  const c = scene.add.container(GAME_W / 2, 475, parts).setDepth(opts.depth ?? 4100);
  // yazı boyuna göre ölç ve çiz; ölçü (w, h) yer arayıcıya gider
  const lay = (fs: number, maxW = STRIP_MAX_W) => {
    fs = Math.min(fs, SERIT.yaziEnCok);
    const r = Math.round(fs * 0.6);
    const pad = 12;
    const gap = 9;
    ic.setFontSize(Math.round(fs * 0.8));
    amount?.setFontSize(fs + 4);
    t.setFontSize(fs);
    const left = pad + r * 2 + gap + (amount ? amount.width + gap : 0);
    if (t instanceof TasliYazi) t.setWordWrapWidth(maxW - left - pad - 4);
    else t.setWordWrapWidth(maxW - left - pad - 4, true);
    const w = Math.min(maxW, left + t.width + pad + 4);
    const h = t.height > fs * 1.6 ? Math.round(t.height + 6) : STRIP_H;
    g.clear();
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(-w / 2, -h / 2 + 3, w, h, Math.min(h / 2, 20));
    g.fillStyle(SERIT.zemin, SERIT.zeminAlfa);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, Math.min(h / 2, 20));
    g.lineStyle(SERIT.cerceveKalin, SERIT.cerceve, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, Math.min(h / 2, 20));
    const icx = -w / 2 + pad + r;
    g.fillStyle(k.color, 1);
    g.fillCircle(icx, 0, r);
    ic.setPosition(icx, -1);
    let x = icx + r + gap;
    if (amount) {
      amount.setPosition(x, -1);
      x += amount.width + gap;
    }
    t.setPosition(x, 0);
    c.setData('w', w).setData('h', h);
    return { w, h };
  };
  c.setData('strip', lay);
  placeStrip(scene, c);
  return c;
}

function placeStrip(scene: Phaser.Scene, c: Phaser.GameObjects.Container) {
  const lay = c.getData('strip') as (fs: number, maxW?: number) => { w: number; h: number };
  const host = hosts.get(scene);
  const spot: { x: number; y: number; fs: number; maxW?: number } = host ? host.spot(lay) : { x: GAME_W / 2, y: 475, fs: STRIP_FS };
  const { w } = lay(spot.fs, spot.maxW);
  const x = Phaser.Math.Clamp(spot.x, w / 2 + 8, GAME_W - w / 2 - 8);
  scene.tweens.killTweensOf(c);
  c.setPosition(x, spot.y).setData('x0', x).setAlpha(1);
}

function build(scene: Phaser.Scene, item: Item): Phaser.GameObjects.Container {
  const { kind, text, opts } = item;
  if (opts.pencere) {
    const { kap, y } = opts.pencere;
    const p = buildPiled(scene, item, PENCERE_H).setY(y);
    kap.add(p);
    return p;
  }
  const k = KIND[kind];
  const small = !!opts.at;
  const fs = small ? 20 : 25;
  const r = small ? 15 : opts.pic ? 22 : 20;
  const pad = small ? 12 : 16;
  const maxW = small ? 520 : 780;
  const minH = small ? 48 : 62;
  const gap = small ? 10 : 12;

  const amount = opts.amount ? txt(scene, 0, 0, opts.amount, small ? 26 : 34, hex(k.color), 900).setOrigin(0, 0.5) : null;
  const left = pad + r * 2 + gap + (amount ? amount.width + gap : 0);
  const maxText = maxW - left - pad - 6;
  const t = txt(scene, 0, 0, text, fs, '#ffffff', 800, {
    wordWrap: { width: maxText, useAdvancedWrap: true },
    lineSpacing: 2,
  }).setOrigin(0, 0.5);
  const w = Math.min(maxW, left + t.width + pad + 6);
  const h = Math.max(minH, t.height + (small ? 18 : 26));

  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35);
  g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 16);
  g.fillStyle(BG, 0.97);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, 16);
  g.lineStyle(3, k.color, 1);
  g.strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
  const icx = -w / 2 + pad + r;
  if (!opts.pic) g.fillStyle(k.color, 1).fillCircle(icx, 0, r);
  const ic = opts.pic?.(scene, icx, 0, r * 2.1) ?? txt(scene, icx, -1, k.icon, small ? 20 : 26, '#ffffff', 900).setOrigin(0.5);
  let x = icx + r + gap;
  if (amount) {
    amount.setPosition(x, -1);
    x += amount.width + gap;
  }
  t.setPosition(x, 0);
  const hit = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  const parts: Phaser.GameObjects.GameObject[] = [g, ic, t, hit];
  if (amount) parts.push(amount);

  let cx = GAME_W / 2;
  let cy: number;
  let depth: number;
  if (opts.at) {
    cx = opts.at.x;
    cy = opts.at.y;
    depth = 3000;
  } else if (opts.place === 'table') {
    cy = NOTICE_TABLE_BOTTOM - h / 2;
    // öğreticinin karartması (1500) ve kutusu (3200) ile el sonu pencerelerinin (4000) üstünde okunur
    depth = 4100;
  } else {
    cy = opts.y ?? NOTICE_TOP + h / 2;
    depth = 4500;
  }
  cx = Phaser.Math.Clamp(cx, w / 2 + 8, GAME_W - w / 2 - 8);
  const c = scene.add.container(cx, cy, parts).setDepth(opts.depth ?? depth);
  c.setData('hit', hit).setData('x0', cx);
  return c;
}

// ---------------------------------------------------------------- ana menü yığını

/** Boş bant: alt yazının altı (479) ile alt şeridin üstü (585) arası. İki kart sığar (34 + 4 + 34, ikişer satırsa 53 + 4 + 34); üçüncü sırasını bekler. */
const PILE_TOP = 485;
/** Pencere açıkken: ekranın en üstü (kararmış üst çubuğun önü; pencere başlığı ve düğmeleri açıkta kalır). */
const PILE_TOP_MODAL = 6;
const PILE_MAX_H = 96;
const PILE_H = 34;
/** Pencerenin içindeki kart (`pencere`): dar bantta üstünde ve altında 4 boşluk kalsın. */
export const PENCERE_H = 32;
/** İki yan kartın arası (x 245–1035). */
const PILE_MAX_W = 790;
const PILE_SLIDE_MS = 240;
const TAKE_GRACE_MS = 100;

const piles = new WeakMap<Phaser.Scene, Pile>();

/** Bu sahnede uyarılar yığın olur (yalnız ana menü). `modalOpen`: ekranı karartan pencere açık mı. */
export function stackNotices(scene: Phaser.Scene, modalOpen: () => boolean): void {
  piles.set(scene, new Pile(scene, modalOpen));
  scene.events.once('shutdown', () => piles.delete(scene));
}

class Pile {
  private readonly stack = new NoticeStack<{ c: Phaser.GameObjects.Container; item: Item }>(MIN_MS, PILE_MAX_H);
  private timer: Phaser.Time.TimerEvent | null = null;
  private watch: Phaser.Time.TimerEvent | null = null;
  private top = PILE_TOP;
  /** Sönmekte olan uyarı ya da ceza kartı. */
  private sonen: Phaser.GameObjects.Container | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly modalOpen: () => boolean,
  ) {}

  push(item: Item, key: string) {
    const ms = noticeMs(item.text);
    const old = this.stack.repeat(key, ms, this.scene.time.now);
    if (old) {
      if (old !== 'queued' && !motionReduced() && loud(item)) shake(this.scene, old.data.c);
      return this.arm();
    }
    const c = buildPiled(this.scene, item);
    c.setVisible(false);
    (c.getData('hit') as Phaser.GameObjects.Zone).on('pointerdown', () => {
      const e = this.stack.remove((x) => x.data.c === c);
      if (e) this.fade(e.data);
      this.run();
    });
    this.stack.add(key, ms, c.getData('h') as number, { c, item });
    this.run();
  }

  uyariVar(): boolean {
    return !!this.sonen?.active || [...this.stack.shown, ...this.stack.queue].some((e) => loud(e.data.item));
  }

  /** §46: kartı devret (kart → kalıcı sayaç); alttakiler yukarı kayar. */
  take(text: string): { c: Phaser.GameObjects.Container; w: number; h: number } | null {
    const e = this.stack.remove((x) => x.data.item.text === text);
    if (!e) return null;
    const { c } = e.data;
    const shown = c.visible && c.active;
    if (shown) this.freeze(c);
    else c.destroy();
    this.run();
    return shown ? { c, w: c.getData('w') as number, h: c.getData('h') as number } : null;
  }

  private freeze(c: Phaser.GameObjects.Container) {
    this.scene.tweens.killTweensOf(c);
    c.each((o: Phaser.GameObjects.GameObject) => o.input && o.disableInteractive());
  }

  private fade({ c, item }: { c: Phaser.GameObjects.Container; item: Item }) {
    if (loud(item)) this.sonen = c;
    this.freeze(c);
    this.scene.tweens.add({ targets: c, alpha: 0, duration: 180, onComplete: () => c.destroy() });
  }

  /** Süresi dolanları söndür, sıradakini al, kalanları yerine kaydır. */
  private run() {
    const { out, in: enter } = this.stack.step(this.scene.time.now);
    for (const e of out) this.fade(e.data);
    if (!this.watch) this.top = this.modalOpen() ? PILE_TOP_MODAL : PILE_TOP;
    this.place(new Set(enter.map((e) => e.data.c)));
    this.arm();
  }

  private place(fresh = new Set<Phaser.GameObjects.Container>(), jump = false) {
    const tops = this.stack.tops();
    const reduced = motionReduced();
    this.stack.shown.forEach((e, i) => {
      const { c, item } = e.data;
      const y = this.top + tops[i] + e.h / 2;
      if (fresh.has(c)) {
        c.setVisible(true).setAlpha(0).setY(reduced ? y : y + 14);
        c.setData('y', y);
        this.scene.tweens.add({ targets: c, alpha: 1, duration: reduced ? 120 : 200 });
        if (reduced) return;
        this.scene.tweens.add({ targets: c, y, duration: PILE_SLIDE_MS, ease: 'Cubic.easeOut' });
        if (loud(item)) this.scene.time.delayedCall(220, () => c.active && shake(this.scene, c));
        return;
      }
      if (c.getData('y') === y) return;
      c.setData('y', y);
      if (reduced || jump) {
        // kayma yok: yerinde belirir (solma)
        this.scene.tweens.killTweensOf(c);
        c.setPosition(c.getData('x0') as number, y).setAlpha(0);
        this.scene.tweens.add({ targets: c, alpha: 1, duration: 120 });
      } else this.scene.tweens.add({ targets: c, y, duration: PILE_SLIDE_MS, ease: 'Cubic.easeInOut' });
    });
  }

  private arm() {
    this.timer?.remove(false);
    const at = this.stack.nextAt();
    // dolma anından biraz sonra bakılır: §46 devralması (timedStrip, aynı sürede) kart daha ekrandayken yetişsin
    const wait = at === null ? 0 : Math.max(at - this.scene.time.now, 0) + (this.stack.queue.length ? 0 : TAKE_GRACE_MS);
    this.timer = at === null ? null : this.scene.time.delayedCall(wait, () => this.run());
    // kart görünürken pencere açılır/kapanırsa yığın yer değiştirir (pencerenin düğmelerini örtmesin)
    if (at === null) {
      this.watch?.remove(false);
      this.watch = null;
    } else this.watch ??= this.scene.time.addEvent({ delay: 60, loop: true, callback: () => this.follow() });
  }

  private follow() {
    const top = this.modalOpen() ? PILE_TOP_MODAL : PILE_TOP;
    if (top === this.top) return;
    this.top = top;
    this.place(undefined, true);
  }
}

const loud = (i: Item) => i.kind === 'warn' || i.kind === 'penalty';

/** Yığın kartı: aynı görünümün küçüğü. Yazı tek satıra sığana dek 20'den 16'ya iner, sığmazsa iki satır. */
function buildPiled(scene: Phaser.Scene, item: Item, sabitH?: number): Phaser.GameObjects.Container {
  const { kind, text, opts } = item;
  const k = KIND[kind];
  const r = opts.pic ? 17 : 12;
  const pad = 10;
  const gap = 9;
  const amount = opts.amount ? txt(scene, 0, 0, opts.amount, 22, hex(k.color), 900).setOrigin(0, 0.5) : null;
  const left = pad + r * 2 + gap + (amount ? amount.width + gap : 0);
  const room = PILE_MAX_W - left - pad - 6;
  const t = txt(scene, 0, 0, text, 20, '#ffffff', 800).setOrigin(0, 0.5);
  for (let fs = 19; t.width > room && fs >= 16; fs--) t.setFontSize(fs);
  // iki satır dengeli bölünür (son satırda tek kelime kalmasın)
  if (t.width > room) t.setLineSpacing(-3).setWordWrapWidth(Math.min(room, t.width / 2 + 70), true);
  const w = Math.ceil(left + t.width + pad + 6);
  const h = sabitH ?? Math.max(PILE_H, Math.ceil(t.height) + 8);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35);
  g.fillRoundedRect(-w / 2, -h / 2 + 2, w, h, 12);
  g.fillStyle(BG, 0.97);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
  g.lineStyle(2.5, k.color, 1);
  g.strokeRoundedRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2, 11);
  const icx = -w / 2 + pad + r;
  if (!opts.pic) g.fillStyle(k.color, 1).fillCircle(icx, 0, r);
  const ic = opts.pic?.(scene, icx, 0, r * 1.8) ?? txt(scene, icx, -1, k.icon, 17, '#ffffff', 900).setOrigin(0.5);
  let x = icx + r + gap;
  if (amount) {
    amount.setPosition(x, -1);
    x += amount.width + gap;
  }
  t.setPosition(x, 0);
  // dokunma alanı yalnız kartın kendisi (aradaki boşluk ve kartın dışı alttakine geçer)
  const hit = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  const c = scene.add.container(GAME_W / 2, 0, [g, ic, t, hit, ...(amount ? [amount] : [])]).setDepth(opts.depth ?? 4500);
  return c.setData('hit', hit).setData('x0', GAME_W / 2).setData('w', w).setData('h', h).setData('notice', true);
}

function hex(n: number) {
  return `#${n.toString(16).padStart(6, '0')}`;
}
