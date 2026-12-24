import Phaser from 'phaser';
import type { PostaLink } from '@kut/core';
import { GAME_H, GAME_W, UI } from '../layout';
import { type Odul, type PostaRow, hideMail, onPosta, postaList, readMail, takeMail, unclaimedIn } from '../posta';
import { sfx } from '../sfx';
import { Button } from './Button';
import { ustaIpucu } from './anlatici';
import { ustaYarim } from './ustaCiz';
import { balonCiz, zarfCiz } from './balonCiz';
import { type IconName, icon } from './icons';
import { flyKp } from './kpFly';
import { showNotice } from './notice';
import { kapaliKutu } from './parcaCiz';
import { kutuAc } from './parcaKutusu';
import { fitText, header, onTap, panel, popIn, popOut, txt } from './text';

/**
 * Posta kutusu penceresi (N23, onaylı tasarım): solda mesaj listesi, sağda okunan mesaj.
 * - Ödül yalnız "Al" / "Hepsini al" ile gelir. Alınmamış ödüllü mesaj iki ayrı onayla silinir.
 * - "Seç": mesajlar işaretlenir, birlikte silinir. "Okunanları sil": hediyesi kalmamış okunmuşlar.
 */

const X0 = 130;
const Y0 = 72;
const W = 1020;
const H = 596;
const LX = X0 + 28;
const LW = 376;
const TOP = Y0 + 46;
const ROW = 82;
const STEP = 90;
const PER_PAGE = 4;
const RX = LX + LW + 20;
const RW = X0 + W - 28 - RX;
const RH = H - 46 - 28;
/** Ana düğmenin ortası ("Hepsini al" / "Sil"). */
const MAIN_Y = Y0 + H - 28 - 28;
const SITE = 'https://kuralokey.com';

const LOOK: Record<PostaRow['kind'], [IconName, number]> = {
  hosgeldin: ['star', 0xe0a020],
  davet: ['team', 0x2f8f57],
  kod: ['gift', 0x8a52d6],
  sira: ['trophy', 0xd9822b],
  bilgi: ['download', 0x2f7fd0],
  genel: ['download', 0x2f7fd0],
};
const LINK: Record<PostaLink, [string, IconName, number]> = {
  ogretici: ['Öğretici', 'cap', UI.amber],
  kurallar: ['Kurallar', 'book', UI.blue],
  magaza: ['Mağaza', 'shop', 0x5b3f8f],
  gorevler: ['Görevler', 'check', 0x2f8f57],
  site: ['Site', 'globe', UI.slate],
};

/** "+100 KP · 1 kutu" (olmayanı yazılmaz). */
const odulYazi = (kp: number, kutu = 0, arti = '+') => [kp ? `${arti}${kp} KP` : '', kutu ? `${kutu} kutu` : ''].filter(Boolean).join(' · ');
const look = (m: PostaRow): [IconName, number] => (m.kutu || (m.kind === 'genel' && m.kp) ? ['gift', 0x8a52d6] : LOOK[m.kind]);
const readDone = (m: PostaRow) => m.read && m.reward !== 'al';

/** Tek satıra sığmayan başlık: en çok iki satır (bölünecek boşluk yoksa harften bölünür). */
function wrapTitle(t: Phaser.GameObjects.Text, w: number): Phaser.GameObjects.Text {
  t.setLineSpacing(-2).setMaxLines(2).setWordWrapWidth(w, true);
  // satırlar dengelensin: ikinci satırda tek kelime kalmaz
  for (let k = w - 10; k > w * 0.55 && t.getWrappedText().length <= 2; k -= 10) {
    t.setWordWrapWidth(k, true);
    if (t.getWrappedText().length > 2) return t.setWordWrapWidth(k + 10, true);
  }
  return t;
}

/** "Bugün" / "Dün" / "12 Aralık". */
export function mailDay(at: number, now = Date.now()): string {
  if (!at) return 'Bugün';
  const day = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const n = Math.round((day(now) - day(at)) / 86_400_000);
  return n <= 0 ? 'Bugün' : n === 1 ? 'Dün' : new Date(at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
}
const when = (m: PostaRow) => mailDay(m.at) + (m.daysLeft ? ` · ${m.daysLeft} gün kaldı` : '');

export interface PostaOpts {
  /** Mesajdaki düğme (site dışında): pencere kapanır, menü ilgili ekranı açar. */
  onLink: (l: Exclude<PostaLink, 'site'>) => void;
  /** KP değişti: menüdeki sayaç yenilensin. */
  onKp: () => void;
  onClose?: () => void;
  /** Bu mesajla açıl (yeni düşen hediye); liste henüz gelmediyse gelince okunur. */
  select?: string;
}

interface AskButton {
  label: string;
  color: number;
  act?: () => void;
}

/** Küçük onay penceresi; düğmeye basınca kapanır. */
function ask(s: Phaser.Scene, title: string, text: string, buttons: AskButton[], strong = '') {
  const c = s.add.container(0, 0).setDepth(1100);
  c.add(s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive());
  const w = buttons.length > 2 ? 720 : 600;
  const body = txt(s, GAME_W / 2, 0, text, 18, UI.cream, 800, { align: 'center', wordWrap: { width: w - 80 }, lineSpacing: 7 }).setOrigin(0.5, 0);
  const top = strong ? 92 : 52;
  const h = top + body.height + 28 + 58 + 32;
  const y = GAME_H / 2 - h / 2;
  const g = s.add.graphics();
  panel(g, GAME_W / 2 - w / 2, y, w, h, 22, UI.panel, 1, UI.amber, 1);
  c.add([g, header(s, GAME_W / 2, y, title, UI.amber), body.setY(y + top)]);
  if (strong) c.add(txt(s, GAME_W / 2, y + 48, strong, 22, UI.goldHex, 900).setOrigin(0.5, 0));
  const bw = (w - 48 - 14 * (buttons.length - 1)) / buttons.length;
  buttons.forEach((b, i) =>
    c.add(
      new Button(s, GAME_W / 2 - w / 2 + 24 + bw / 2 + i * (bw + 14), y + h - 32 - 29, bw, 58, b.label, () => {
        popOut(s, c);
        b.act?.();
      }, b.color, 18),
    ),
  );
  popIn(s, c);
}

export function openPosta(s: Phaser.Scene, opts: PostaOpts): { c: Phaser.GameObjects.Container; close: () => void } {
  const root = s.add.container(0, 0).setDepth(1000);
  root.add(s.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.62).setOrigin(0).setInteractive());
  const hold = s.add.container(0, 0);
  root.add(hold);

  let sel: string | null = null;
  let page = 0;
  let part = 0;
  let busy = false;
  /** "Seç" açıkken işaretliler. */
  let marks: Set<string> | null = null;

  const close = () => {
    off();
    popOut(s, root, opts.onClose);
  };
  const alive = () => root.active && !root.getData('closing');

  const pick = (id: string) => {
    sel = id;
    part = 0;
    readMail(id); // değiştiyse onPosta yeniden çizer
    render();
  };

  /** (x, y): basılan düğme; alınan KP jeton olarak oradan KP balonuna uçar (K38), miktar balonun altında yazar. */
  const take = async (ids: string[], x = GAME_W / 2, y = GAME_H / 2) => {
    if (busy || !ids.length) return;
    busy = true;
    render();
    let kp = 0;
    let already = false;
    const kutular: string[] = [];
    let error = '';
    for (const id of ids) {
      const r = await takeMail(id);
      if (!r.ok) {
        error = r.message;
        break;
      }
      if ('kp' in r) kp += r.kp;
      else if ('kutu' in r) kutular.push(r.kutu);
      else already = true;
    }
    busy = false;
    if (s.sys.isActive()) {
      if (kp) {
        sfx.win();
        flyKp(s, kp, x, y, 48); // 48: yazı pencerenin üst çizgisine değmez; balon eski sayıdan başlar; onKp'den önce
        opts.onKp();
      }
      // tek kutulu mesaj: kutu hemen ortaya gelir · "Hepsini al": kutular ana menüdeki kartta bekler
      if (kutular.length && ids.length === 1) kutuAc(s, { id: kutular[0], bitince: opts.onKp });
      else if (kutular.length) showNotice(s, 'success', `${kutular.length === 1 ? 'Kutun' : `${kutular.length} kutun`} ana menüdeki Parça kutusu'nda bekliyor`);
      if (error) showNotice(s, 'warn', kp ? `+${kp} KP alındı, kalanı alınamadı: ${error}` : error);
      else if (!kp && already) showNotice(s, 'info', 'Bu ödül daha önce alınmış');
    }
    if (alive()) render();
  };

  const remove = async (ids: string[], rewards = false) => {
    if (busy || !ids.length) return;
    busy = true;
    const r = await hideMail(ids, rewards ? { rewards: true } : {});
    busy = false;
    if (!alive()) return;
    if (!r.ok && 'confirm' in r) return warnRewards(ids, r.confirm);
    if (!r.ok) showNotice(s, 'warn', r.message);
    else {
      marks = null;
      sfx.select();
      if (r.late.length) showNotice(s, 'info', `${r.late.length} mesajın ödülü daha önce alınmıştı: KP hesabında`);
      else showNotice(s, 'success', r.deleted.length > 1 ? `${r.deleted.length} mesaj silindi` : 'Mesaj silindi');
    }
    render();
  };

  /** Ödüllü silme: iki ayrı onay (hesap silmedeki gibi). */
  const warnRewards = (ids: string[], k: Odul) => {
    const first: AskButton = { label: 'Önce ödülleri al', color: UI.green, act: () => void take(postaList().filter((m) => ids.includes(m.id) && m.reward === 'al').map((m) => m.id)) };
    const lost = `${k.count} mesajda toplam ${odulYazi(k.kp, k.kutu, '')} silinecek`;
    ask(s, 'ÖDÜL SİLİNECEK', 'Bu mesajlarda almadığın ödül var. Silersen ödül de gider.', [
      { label: 'Vazgeç', color: UI.slate },
      first,
      {
        label: 'Yine de sil',
        color: UI.red,
        act: () =>
          ask(s, 'EMİN MİSİN?', 'Silinen ödül geri getirilemez.', [{ label: 'Vazgeç', color: UI.slate }, first, { label: 'Kalıcı olarak sil', color: UI.red, act: () => void remove(ids, true) }], lost),
      },
    ], lost);
  };

  /** Toplu silme: ödül varsa doğrudan ödül onayları, yoksa tek soru. */
  const removeMany = (ids: string[]) => {
    const k = unclaimedIn(ids);
    if (k.count) return warnRewards(ids, k);
    ask(s, 'MESAJLAR SİLİNSİN Mİ?', `${ids.length} mesaj kutundan silinecek.`, [
      { label: 'Vazgeç', color: UI.slate },
      { label: 'Sil', color: UI.red, act: () => void remove(ids) },
    ]);
  };

  const link = (l: PostaLink) => {
    if (l === 'site') return void window.open(SITE, '_blank', 'noopener');
    close();
    opts.onLink(l);
  };

  let body: Phaser.GameObjects.Container | null = null;
  const box = (x: number, y: number, w: number, h: number, a: number, on = false) => {
    const g = s.add.graphics();
    g.fillStyle(0x06191b, a).fillRoundedRect(x, y, w, h, 14);
    if (on) g.lineStyle(2.5, UI.gold, 1).strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, 13);
    body!.add(g);
  };
  const disc = (x: number, y: number, r: number, m: PostaRow) => {
    const [ic, col] = look(m);
    const g = s.add.graphics();
    g.fillStyle(0x06191b, 0.6).fillCircle(x, y + 2, r);
    g.fillStyle(col, 1).fillCircle(x, y, r);
    body!.add([g, s.add.image(x, y, icon(ic)).setDisplaySize(r * 1.15, r * 1.15)]);
  };

  const drawRow = (m: PostaRow, i: number) => {
    const y = TOP + i * STEP;
    const on = !marks && m.id === sel;
    const dim = readDone(m);
    box(LX, y, LW, ROW, on ? 0.85 : dim ? 0.35 : 0.6, on || !!marks?.has(m.id));
    if (marks) {
      const g = s.add.graphics();
      g.lineStyle(3, marks.has(m.id) ? UI.gold : UI.stroke, 1).strokeRoundedRect(LX + 25, y + ROW / 2 - 15, 30, 30, 8);
      body!.add(g);
      if (marks.has(m.id)) body!.add(s.add.image(LX + 40, y + ROW / 2, icon('check')).setDisplaySize(22, 22));
    } else {
      disc(LX + 40, y + ROW / 2, 24, m);
      const b = balonCiz(s, LX + 58, y + ROW / 2 - 18, m.read ? 0 : 'nokta');
      if (b) body!.add(b);
    }
    const x = LX + 76;
    const w = LW - 76 - 16;
    // uzun başlık (en çok 40 harf) kartın dışına taşmaz: 13 px'te de sığmazsa iki satıra bölünür, alttakiler biraz iner
    const head = fitText(txt(s, x, y + 9, '', 18, dim ? UI.muted : '#ffffff', 900), m.title, w, 18, 13, false);
    const two = head.width > w;
    if (two) wrapTitle(head, w).setY(y + 4);
    body!.add(head);
    // önizleme: metnin ilk satırı (tamamı sağda okunur)
    body!.add(fitText(txt(s, x, y + (two ? 37 : 33), '', two ? 13 : 14, dim ? UI.muted : UI.cream, 700), m.text.split('\n')[0], w, two ? 13 : 14, 13));
    body!.add(txt(s, x, y + (two ? 57 : 56), when(m), 13, UI.muted, 800));
    if (m.reward === 'al' && m.kutu) body!.add(kapaliKutu(s, LX + LW - 16 - 22, y + 62, 44));
    else if (m.reward === 'al') {
      const ry = y + (two ? 66 : 63);
      const t = txt(s, LX + LW - 16, ry, `+${m.kp}`, 17, UI.goldHex, 900).setOrigin(1, 0.5);
      body!.add([t, s.add.image(t.x - t.width - 15, ry, 'coin').setDisplaySize(20, 20)]);
    } else if (m.reward === 'alindi') body!.add(txt(s, LX + LW - 16, y + 64, 'Alındı ✓', 14, UI.greenHex, 900).setOrigin(1, 0.5));
    const z = s.add.zone(LX, y, LW, ROW).setOrigin(0).setInteractive({ useHandCursor: true });
    onTap(z, () => {
      sfx.select();
      if (!marks) return pick(m.id);
      if (!marks.delete(m.id)) marks.add(m.id);
      render();
    });
    body!.add(z);
  };

  const drawTools = (rows: PostaRow[], pages: number) => {
    const py = TOP + PER_PAGE * STEP + 20;
    if (pages > 1) {
      const go = (d: number) => () => {
        page = Phaser.Math.Clamp(page + d, 0, pages - 1);
        render();
      };
      body!.add(new Button(s, LX + 60, py, 120, 38, '‹', go(-1), UI.slate, 22).setEnabled(page > 0).setHitSize(120, 48));
      body!.add(txt(s, LX + LW / 2, py, `${page + 1} / ${pages}`, 16, UI.cream, 900).setOrigin(0.5));
      body!.add(new Button(s, LX + LW - 60, py, 120, 38, '›', go(1), UI.slate, 22).setEnabled(page < pages - 1).setHitSize(120, 48));
    }
    const ty = py + 49;
    const half = (LW - 10) / 2;
    const tool = (i: number, t: string, fn: () => void, on = true) => body!.add(new Button(s, LX + half / 2 + i * (half + 10), ty, half, 44, t, fn, UI.slate, 16).setEnabled(on && !busy));
    const sum = rows.filter((m) => m.reward === 'al');
    if (marks) {
      tool(0, 'Vazgeç', () => {
        marks = null;
        render();
      });
      const all = marks.size === rows.length;
      tool(1, all ? 'Hiçbirini seçme' : 'Tümünü seç', () => {
        marks = new Set(all ? [] : rows.map((m) => m.id));
        render();
      });
      const n = marks.size;
      body!.add(new Button(s, LX + LW / 2, MAIN_Y, LW, 56, n ? `Seçilenleri sil · ${n}` : 'Silinecekleri seç', () => removeMany([...marks!]), UI.red, 19).setEnabled(n > 0 && !busy));
      return;
    }
    const done = rows.filter(readDone);
    tool(0, 'Seç', () => {
      marks = new Set();
      render();
    }, rows.length > 0);
    tool(1, 'Okunanları sil', () => removeMany(done.map((m) => m.id)), done.length > 0);
    if (sum.length) {
      const toplam = odulYazi(sum.reduce((n, m) => n + (m.kp ?? 0), 0), sum.filter((m) => m.kutu).length);
      body!.add(new Button(s, LX + LW / 2, MAIN_Y, LW, 56, busy ? 'Alınıyor…' : `Hepsini al · ${toplam}`, () => void take(sum.map((m) => m.id), LX + LW / 2, MAIN_Y), UI.green, 19).setEnabled(!busy));
    } else body!.add(txt(s, LX + LW / 2, MAIN_Y, 'Bekleyen hediye yok', 15, UI.muted, 800).setOrigin(0.5));
  };

  const drawMail = (m: PostaRow) => {
    box(RX, TOP, RW, RH, 0.45);
    disc(RX + 48, TOP + 50, 28, m);
    const head = fitText(txt(s, RX + 92, TOP + 20, '', 25, '#ffffff', 900), m.title, RW - 92 - 24, 25, 17, false);
    if (head.width > RW - 92 - 24) wrapTitle(head, RW - 92 - 24).setY(TOP + 11);
    body!.add(head);
    body!.add(txt(s, RX + 92, TOP + 58, when(m), 15, UI.muted, 800));
    const by = TOP + RH - 24 - 27;
    const links: PostaLink[] = m.kind === 'hosgeldin' ? ['ogretici', 'kurallar', 'site'] : m.link ? [m.link] : [];
    const bw = (RW - 48 - 24) / 3;
    links.forEach((l, i) => {
      const [t, ic, col] = LINK[l];
      body!.add(new Button(s, RX + 24 + bw / 2 + i * (bw + 12), by, bw, 54, t, () => link(l), col, 18).setIcon(icon(ic), 24));
    });
    // "Mesajı sil": düğme satırında yer yoksa başlığın altında, tarihin karşısında
    const full = links.length === 3;
    const del = txt(s, RX + RW - 24, full ? TOP + 67 : by, 'Mesajı sil', 16, '#8fd3ff', 900).setOrigin(1, 0.5);
    const line = s.add.graphics();
    line.fillStyle(0x8fd3ff, 0.55).fillRect(del.x - del.width, del.y + 11, del.width, 1.5);
    const dz = s.add.zone(del.x - del.width / 2, del.y, del.width + 24, 48).setInteractive({ useHandCursor: true });
    onTap(dz, () => void remove([m.id]));
    body!.add([line, del, dz]);

    let end = by - 27 - 18;
    if (m.reward !== 'yok') {
      const hy = end - 92;
      box(RX + 24, hy, RW - 48, 92, 0.8);
      body!.add(m.kutu ? kapaliKutu(s, RX + 72, hy + 46, 72) : s.add.image(RX + 72, hy + 46, 'coin').setDisplaySize(52, 52));
      body!.add(txt(s, RX + 112 + (m.kutu ? 10 : 0), hy + 18, m.kutu ? 'Parça kutusu' : `+${m.kp} KP`, 24, UI.goldHex, 900));
      body!.add(txt(s, RX + 112 + (m.kutu ? 10 : 0), hy + 54, m.reward === 'al' ? 'Bir kez alınır' : 'Hesabına eklendi', 15, UI.muted, 800));
      if (m.reward === 'al') body!.add(new Button(s, RX + RW - 24 - 16 - 85, hy + 45, 170, 60, busy ? '…' : m.kutu ? 'Kutuyu aç' : 'Al', () => void take([m.id], RX + RW - 24 - 16 - 85, hy + 45), UI.green, 22).setEnabled(!busy));
      else body!.add(txt(s, RX + RW - 48, hy + 46, 'Alındı ✓', 18, UI.greenHex, 900).setOrigin(1, 0.5));
      end = hy - 18;
    }
    // metin: 19'dan 16'ya iner; yine sığmazsa parçalara bölünür ("Devamı")
    const y = TOP + 104;
    const t = txt(s, RX + 24, y, m.text, 19, UI.cream, 800, { wordWrap: { width: RW - 48 }, lineSpacing: 8 });
    for (let fs = 18; fs >= 16 && t.height > end - y; fs--) t.setFontSize(fs);
    body!.add(t);
    if (t.height <= end - y) return;
    const lines = t.getWrappedText(m.text);
    const per = Math.max(1, Math.floor((end - y - 44) / (t.height / lines.length)));
    const parts = Math.ceil(lines.length / per);
    part = Math.min(part, parts - 1);
    t.setWordWrapWidth(null).setText(lines.slice(part * per, (part + 1) * per).join('\n'));
    const last = part === parts - 1;
    body!.add(new Button(s, RX + 24 + 75, end - 18, 150, 38, last ? '‹ Başa dön' : 'Devamı ›', () => {
      part = last ? 0 : part + 1;
      render();
    }, UI.slate, 16).setHitSize(150, 48));
    body!.add(txt(s, RX + 24 + 168, end - 18, `${part + 1} / ${parts}`, 15, UI.muted, 800).setOrigin(0, 0.5));
  };

  const render = () => {
    if (!alive()) return;
    const rows = postaList();
    body?.destroy();
    body = s.add.container(0, 0);
    hold.add(body);
    const g = s.add.graphics();
    panel(g, X0, Y0, W, H, 22, UI.panel, 0.99, UI.stroke, 1);
    body.add([g, header(s, GAME_W / 2, Y0, 'POSTA KUTUSU'), new Button(s, X0 + W - 8, Y0 + 8, 46, 46, '', close, UI.red).setIcon(icon('close'), 22).setHitSize(86, 86)]);
    if (marks) for (const id of [...marks]) if (!rows.some((m) => m.id === id)) marks.delete(id);
    const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    page = Math.min(page, pages - 1);
    rows.slice(page * PER_PAGE, (page + 1) * PER_PAGE).forEach(drawRow);
    drawTools(rows, pages);
    const cur = rows.find((m) => m.id === sel) ?? null;
    if (cur) drawMail(cur);
    else {
      box(RX, TOP, RW, RH, 0.45);
      const cx = RX + RW / 2;
      if (rows.length) {
        body.add(zarfCiz(s, cx, TOP + RH / 2 - 24, 56).setAlpha(0.35));
        body.add(txt(s, cx, TOP + RH / 2 + 30, 'Okumak için soldan bir mesaj seç', 18, UI.muted, 800).setOrigin(0.5));
      } else {
        body.add(ustaYarim(s, cx, TOP + 52, 310));
        body.add(txt(s, cx, TOP + 396, 'Kutun boş.', 29, '#ffffff', 900).setOrigin(0.5));
        body.add(txt(s, cx, TOP + 436, 'Haber gelirse seni burada bekler.', 24, UI.muted, 800).setOrigin(0.5));
      }
    }
  };

  const off = onPosta(() => {
    const m = opts.select && sel === opts.select ? postaList().find((r) => r.id === sel) : null;
    if (m && !m.read) return readMail(m.id); // okundu sayılınca buraya yeniden gelir ve çizer
    render();
  });
  s.events.once('shutdown', off);
  const rows0 = postaList();
  const first = rows0.find((m) => m.id === opts.select) ?? (opts.select ? null : rows0[0]);
  sel = first?.id ?? opts.select ?? null;
  if (first) readMail(first.id);
  render();
  popIn(s, root);
  ustaIpucu(s, 'posta', { kap: root });
  return { c: root, close };
}
