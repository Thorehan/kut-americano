import Phaser from 'phaser';
import { GAME_W } from '../layout';
import { txt } from './text';
import { motionReduced } from './tokens';

/**
 * Uyarı bileşeni (İstişare §38, seçenek A "koyu kart"; docs/GORSEL.md "Uyarı bileşeni").
 * Oyundaki ve ana ekrandaki bütün uyarılar bu tek kartla çıkar:
 * - koyu zemin, tür renginde kalın çerçeve, solda renkli daire içinde simge, beyaz ve büyük yazı;
 * - dört tür: uyarı (turuncu "!"), ceza (kırmızı "!", kaybedilen miktar önde büyük), bilgi (turkuaz "i"),
 *   başarı (yeşil "✓"). Tür çağrıdan gelir, metinden çıkarılmaz;
 * - yer: masada yönlendirme şeridinin hemen üstü, menü/lobi/profilde üst çubuğun altı (her ekranda aynı yer);
 *   lobideki küçük onaylar ("Link kopyalandı", "Kod: …") basılan düğmenin yanında, aynı görünümün küçüğüyle;
 * - davranış: kısa giriş (uyarı ve cezada hafif sallanma), metnin uzunluğuna göre 2,5–5 sn, dokununca kapanır;
 *   aynı anda tek uyarı (yenisi eskisinin yerini alır, ama eskisi en az MIN_MS görünür: hiçbiri kaybolmaz);
 *   aynı uyarı yinelenirse süre uzar. Azaltılmış animasyonda yalnız belirme/solma.
 * Ses ve titreşim çağıranda kalır (bugünkü gibi).
 */
export type NoticeKind = 'warn' | 'penalty' | 'info' | 'success';

export interface NoticeOpts {
  /** Ceza: metnin önünde büyük yazılan miktar ("+50", "−100 KP"). */
  amount?: string;
  /** 'table': masada şeridin üstü · 'top' (varsayılan): üst çubuğun altı. */
  place?: 'table' | 'top';
  /** Küçük onay: bu noktanın (basılan düğmenin) yanında, küçük kart. Tek uyarı kuralı bunu bağlamaz. */
  at?: { x: number; y: number };
  /** Varsayılan derinlik yerine (ör. pencerelerin üstünde kalsın). */
  depth?: number;
  /** 'top' yerleşimde kartın merkez y'si (varsayılan: üst çubuğun altı). Logoya binmemesi gereken haberler için. */
  y?: number;
}

const KIND: Record<NoticeKind, { color: number; icon: string }> = {
  warn: { color: 0xe8743b, icon: '!' },
  penalty: { color: 0xd8433a, icon: '!' },
  info: { color: 0x4cc0b2, icon: 'i' },
  success: { color: 0x2e9a5c, icon: '✓' },
};

const BG = 0x06191b;
/** Masada kartın alt kenarı: yönlendirme şeridinin (STATUS y=475, yükseklik 40) hemen üstü. */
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

const slots = new WeakMap<Phaser.Scene, { main: Slot; at: Slot }>();

function slotsOf(scene: Phaser.Scene) {
  let s = slots.get(scene);
  if (!s) {
    const mk = (): Slot => ({ c: null, key: '', kind: null, shownAt: 0, timer: null, queue: [], queueTimer: null });
    s = { main: mk(), at: mk() };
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
  const slot = slotsOf(scene)[opts.at ? 'at' : 'main'];
  const key = `${kind}|${opts.amount ?? ''}|${text}`;
  const now = scene.time.now;
  // aynı uyarı yineleniyor: yenisini açma, süreyi uzat (uyarı/cezada yine hafifçe sallan)
  if (slot.c?.active && slot.key === key && !slot.queue.length) {
    slot.timer?.remove(false);
    slot.timer = scene.time.delayedCall(noticeMs(text), () => close(scene, slot));
    if (!motionReduced() && (kind === 'warn' || kind === 'penalty')) shake(scene, slot.c);
    return;
  }
  // eskisi çok kısa göründüyse yenisi biraz bekler (hiçbir uyarı kaybolmaz)
  const wait = slot.c?.active ? slot.shownAt + MIN_MS - now : 0;
  if (wait > 0 || slot.queue.length) {
    if (!slot.queue.some((q) => `${q.kind}|${q.opts.amount ?? ''}|${q.text}` === key)) slot.queue.push({ kind, text, opts });
    if (!slot.queueTimer) slot.queueTimer = scene.time.delayedCall(Math.max(wait, 0), () => drain(scene, slot));
    return;
  }
  open(scene, slot, { kind, text, opts }, key);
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

/**
 * Ekrandaki ana kartı (metni `text` olan) devral: kendi kapanma zamanlayıcısı durur, kart artık uyarı
 * sisteminin değildir; çağıran onu dönüştürür ve yok eder (§46: kart → kalıcı sayaç). Kart yoksa
 * (kullanıcı dokunup kapattı ya da başka uyarı yerini aldı) null.
 */
export function takeNotice(scene: Phaser.Scene, text: string): { c: Phaser.GameObjects.Container; w: number; h: number } | null {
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

function build(scene: Phaser.Scene, item: Item): Phaser.GameObjects.Container {
  const { kind, text, opts } = item;
  const k = KIND[kind];
  const small = !!opts.at;
  const fs = small ? 20 : 25;
  const r = small ? 15 : 20;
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
  g.fillStyle(k.color, 1);
  g.fillCircle(icx, 0, r);
  const ic = txt(scene, icx, -1, k.icon, small ? 20 : 26, '#ffffff', 900).setOrigin(0.5);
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

function hex(n: number) {
  return `#${n.toString(16).padStart(6, '0')}`;
}
