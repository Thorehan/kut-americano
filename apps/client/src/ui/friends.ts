import Phaser from 'phaser';
import type { InviteRoom, PublicCard, ReferralView } from '@kut/core';
import { NAME_MAX_TESTER, ciftOkeyOn } from '@kut/core';
import { GAME_W, GAME_H, UI } from '../layout';
import { Button } from './Button';
import { DAVET_DERINLIK, DAVET_H } from '../view/davetKarti';
import { ustaIpucu } from './anlatici';
import { MESAJ_NOT, kisiPenceresi, mesajEkrani } from './arkadasMesaj';
import { fitName, header, panel, popIn, popOut, txt } from './text';
import { icon } from './icons';
import { avatar } from './hud';
import { bildirRef } from '../net/destek';
import { sikayetAcik, sikayetPenceresi } from './sikayet';
import { ownerPill, ownerSeal } from './ownerMark';
import { ciftOkeySeal } from './ciftOkeyRozet';
import { noticeMs, showNotice } from './notice';
import { promptText, shareLink } from './htmlPrompt';
import { paylasAdresi } from '../paylasAdresi';
import { KP, profile } from '../profile';
import {
  FriendRow,
  Invite,
  blockPlayer,
  friendRows,
  friendsAvailable,
  inviteFriend,
  onFriends,
  refreshFriends,
  removeFriend,
  renewCode,
  respond,
  sendRequest,
  setFriendSettings,
  socialView,
  withdraw,
} from '../net/friends';
import { hazirAyar, hazirMesajlar, onHazir } from '../net/hazirmesaj';

/**
 * Arkadaşlar penceresi (§54 K8 Faz A): Arkadaşlar · İstekler · Ekle.
 * §61 Faz A: Ekle'de oyun adıyla ekleme; arkadaş kodu ekranda yok, yerine davet bağlantısı (`?davet=`).
 * - mode 'menu': satırda "⋯" (Arkadaşlıktan çıkar, Şikâyet et, Engelle).
 * - mode 'room': bekleme odasından açılır; çevrimiçi (menüde / odada) arkadaşta "Çağır".
 * Hazır mesajlar sunucuda açıksa 'menu' kipinde liste solda, seçili arkadaşla konuşma sağda (arkadasMesaj.ts).
 * Ölçüler: satır 84, düğmelerin dokunma alanı en az 86 dünya px (≥44 CSS px, §48).
 */

const X0 = 70;
const Y0 = 36;
const W = 1140;
const H = 648;
const RX = X0 + 24;
const RW = W - 48;
const RH = 84;
const PER_PAGE = 4;
const DOT: Record<FriendRow['state'], number> = { on: 0x4cd07d, room: 0x4cd07d, game: 0xffc845, off: 0x7d8f8c };
const AV_COLORS = [0x3b8fe6, 0xd9534f, 0x8e5bd6, 0xe0962a];

type Tab = 'list' | 'requests' | 'add';

export interface FriendsOpts {
  mode: 'menu' | 'room';
  /** Oda kipinde çağrıya giden oda özeti. */
  room?: InviteRoom;
  tab?: Tab;
  /** Davet bağlantısındaki kod (`?davet=` / eski `?arkadas=`): Ekle sekmesi "istek gönder" ile açılır. */
  prefill?: string;
  depth?: number;
  onClose?: () => void;
}

function ago(t: number): string {
  const m = Math.max(1, Math.round((Date.now() - t) / 60_000));
  if (m < 60) return `${m} dk önce`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} saat önce`;
  return `${Math.round(h / 24)} gün önce`;
}

function stateText(f: FriendRow): string {
  return f.state === 'room' ? 'Çevrimiçi · bekleme odasında' : f.state === 'on' ? 'Çevrimiçi · menüde' : f.state === 'game' ? 'Oyunda' : 'Çevrimdışı';
}

const stateColor = (f: FriendRow) => (f.state === 'off' ? UI.muted : f.state === 'game' ? '#ffd98a' : UI.greenHex);

export function openFriends(scene: Phaser.Scene, opts: FriendsOpts): { close: () => void; geri: () => boolean; c: Phaser.GameObjects.Container } {
  const c = scene.add.container(0, 0).setDepth(opts.depth ?? 1000);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.6).setOrigin(0).setInteractive();
  c.add(dim);
  const g = scene.add.graphics();
  panel(g, X0, Y0, W, H, 26, UI.panel, 0.99, UI.stroke, 1);
  c.add(g);
  c.add(header(scene, X0 + W / 2, Y0, opts.mode === 'room' ? 'ARKADAŞINI ÇAĞIR' : 'ARKADAŞLAR'));
  const body = scene.add.container(0, 0);
  c.add(body);
  let tab: Tab = opts.tab ?? 'list';
  let page = 0;
  let invite = (opts.prefill ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  /** Ekle: yazılan oyun adı ve son sonuç satırı. */
  let nameIn = '';
  let result: { ok: boolean; text: string } | null = null;
  let menu: Phaser.GameObjects.Container | null = null;
  let onay: Phaser.GameObjects.Container | null = null;
  let yaziKapat: (() => void) | null = null;
  let busy = false;
  let sikayet = false;
  void sikayetAcik().then((v) => (sikayet = v));
  const invited = new Map<string, number>();

  const close = () => {
    off();
    offMesaj();
    menu?.destroy();
    popOut(scene, c, () => opts.onClose?.());
  };
  /** Android geri tuşu: önce üstteki (ad kutusu, "⋯" menüsü, onay, "Tümü"), yoksa pencere. Kapanırken gelen basış yutulur. */
  const geri = (): boolean => {
    if (!c.active) return false;
    if (yaziKapat) yaziKapat();
    else if (menu?.active) {
      menu.destroy();
      menu = null;
    } else if (onay?.active) popOut(scene, onay);
    else if (!(tab === 'list' && mesajli() && mesajlar.geri())) close();
    return true;
  };
  c.add(new Button(scene, X0 + W - 10, Y0 + 10, 46, 46, '', close, UI.red).setIcon(icon('close'), 22).setHitSize(86, 86));

  /** Bildirim pencerenin alt bilgi satırında (sekmelerin ve satırların üstüne binmesin). */
  // Bildirim dipnotla aynı yerde çıkar: görünürken dipnot gizlenir, bildirim kalkınca geri gelir (§52).
  let footerTxt: Phaser.GameObjects.Text | null = null;
  let footerHideUntil = 0;
  const note = (kind: 'success' | 'info' | 'warn', msg: string) => {
    footerHideUntil = scene.time.now + noticeMs(msg) + 500;
    footerTxt?.setAlpha(0);
    scene.time.delayedCall(noticeMs(msg) + 520, () => {
      if (footerTxt?.active && scene.time.now >= footerHideUntil) scene.tweens.add({ targets: footerTxt, alpha: 1, duration: 180 });
    });
    showNotice(scene, kind, msg, { at: { x: X0 + W / 2, y: Y0 + H - 30 } });
  };
  const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => (body.add(o), o);
  const hit = (b: Button, w: number, h = 86) => b.setHitSize(w, h);

  const face = (x: number, y: number, r: number, card: PublicCard | null, i: number, owner = false, kap = body) => {
    const add = (o: Phaser.GameObjects.GameObject) => kap.add(o);
    const ag = scene.add.graphics();
    add(ag);
    const look = card?.avatar ?? (card?.name ?? '?').slice(0, 1).toLocaleUpperCase('tr');
    add(avatar(scene, ag, x, y, r, card?.color ?? AV_COLORS[i % 4], look));
    // §64: yapımcı mührü (işareti sunucu kimlikten koyar)
    if (owner) add(ownerSeal(scene, x - r * 0.78, y - r * 0.78, 9));
    // haftalık çift okey rozeti avatarın sol altında (kartta sunucunun yazdığı bitiş anı)
    const cift = ciftOkeyOn(card?.ciftOkey);
    if (cift) add(ciftOkeySeal(scene, x - r * 0.78, y + r * 0.72, 9, cift, !!ciftOkeyOn(card?.ciftOkeyMor)));
  };
  const rowBg = (y: number, i: number) => {
    const rg = scene.add.graphics();
    rg.fillStyle(i % 2 === 0 ? 0x0a2427 : 0x0c2c21, 1).fillRoundedRect(RX, y, RW, RH, 14);
    add(rg);
  };
  const nameLine = (y: number, card: PublicCard | null, prev?: string, owner = false) => {
    const n = add(fitName(txt(scene, RX + 100, y + 14, '', 22, '#fff', 900), card?.name ?? 'Oyuncu', RW - 100 - 230, 22));
    if (!card) return;
    let lx = n.x + n.width + 12;
    if (owner) lx += (add(ownerPill(scene, lx, y + 28, 20, 13)).getData('width') as number) + 10;
    const lv = add(txt(scene, lx, y + 18, `Seviye ${card.level}`, 15, UI.goldHex, 900));
    // §61: ad değiştiren arkadaş 14 gün eski adıyla da görünür
    if (prev) add(txt(scene, lv.x + lv.width + 10, y + 18, `· eski adı: ${prev}`, 15, UI.muted, 800));
  };
  const badge = (x: number, y: number, n: number) => {
    const bg = scene.add.graphics();
    bg.fillStyle(0x06191b, 1).fillCircle(x, y, 14);
    bg.fillStyle(0xe8483c, 1).fillCircle(x, y, 12);
    add(bg);
    add(txt(scene, x, y + 0.5, String(n), 13, '#fff', 900).setOrigin(0.5));
  };

  /** "⋯" altında küçük seçim listesi. */
  const moreMenu = (x: number, y: number, items: { label: string; color: number; fn: () => void }[]) => {
    menu?.destroy();
    const m = scene.add.container(0, 0).setDepth(c.depth + 5);
    menu = m;
    const shield = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.001).setOrigin(0).setInteractive();
    shield.on('pointerup', () => {
      m.destroy();
      menu = null;
    });
    m.add(shield);
    const mw = 300;
    const mh = items.length * 70 + 20;
    const mx = Math.min(x - mw + 30, GAME_W - mw - 10);
    // Pencerenin altından taşacaksa düğmenin üstüne açılır (çerçeveye/dipnota binmesin).
    const my = y + 30 + mh <= Y0 + H - 12 ? y + 30 : Math.max(Y0 + 12, y - 30 - mh);
    const mg = scene.add.graphics();
    panel(mg, mx, my, mw, mh, 18, 0x0c2c21, 0.99, UI.stroke, 1);
    m.add(mg);
    items.forEach((it, i) => {
      const b = new Button(scene, mx + mw / 2, my + 45 + i * 70, mw - 24, 60, it.label, () => {
        m.destroy();
        menu = null;
        it.fn();
      }, it.color, 18).setHitSize(mw - 24, 70);
      m.add(b);
    });
  };

  const confirm = (title: string, text: string, okLabel: string, fn: () => void) => {
    if (!c.active || c.getData('closing')) return; // kişi penceresi sönerken geri tuşuyla kapandı
    const m = scene.add.container(0, 0).setDepth(c.depth + 10);
    onay = m;
    m.add(scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.5).setOrigin(0).setInteractive());
    const cw = 560;
    const ch = 250;
    const cx = GAME_W / 2;
    const cy = GAME_H / 2;
    const mg = scene.add.graphics();
    panel(mg, cx - cw / 2, cy - ch / 2, cw, ch, 22, UI.panel, 0.99, UI.gold, 1);
    m.add(mg);
    m.add(header(scene, cx, cy - ch / 2, title));
    m.add(txt(scene, cx, cy - 40, text, 19, UI.cream, 800, { align: 'center', wordWrap: { width: cw - 60 } }).setOrigin(0.5));
    m.add(new Button(scene, cx - 130, cy + 60, 220, 62, 'Vazgeç', () => popOut(scene, m), UI.slate, 19).setHitSize(220, 86));
    m.add(new Button(scene, cx + 130, cy + 60, 220, 62, okLabel, () => {
      popOut(scene, m);
      fn();
    }, UI.red, 19).setHitSize(220, 86));
    popIn(scene, m);
  };

  const engelle = (ref: string, ad: string, arkadas: boolean) =>
    confirm('ENGELLE', arkadas ? `${ad} engellensin mi? Arkadaşlıktan çıkar; senden haberi olmaz, istek ve çağrı gönderemez.` : `${ad} engellensin mi? Senden haberi olmaz.`, 'Engelle', () => void run(blockPlayer(ref)));
  const sikayetEt = (ref: string, ad: string, arkadas: boolean) =>
    sikayetPenceresi(scene, { depth: c.depth + 10, ad, gonder: (neden) => bildirRef(ref, neden), engelle: () => c.active && engelle(ref, ad, arkadas) });
  /** Üç nokta menüsünün satırı; özellik kapalıyken boş. */
  const sikayetSatiri = (ref: string, ad: string, arkadas: boolean) => (sikayet ? [{ label: 'Şikâyet et', color: UI.slate, fn: () => sikayetEt(ref, ad, arkadas) }] : []);
  const cikar = (f: FriendRow) => confirm('ARKADAŞLIKTAN ÇIKAR', `${f.card?.name ?? 'Oyuncu'} arkadaş listenden çıkarılsın mı?`, 'Çıkar', () => void run(removeFriend(f.ref)));

  /** Sunucu işi: düğmeler bu sırada tekrar basılmaz; sonuç uyarı kartıyla. */
  const run = async (p: Promise<{ ok: boolean; message?: string }>, success?: string) => {
    if (busy) return;
    busy = true;
    const r = await p;
    busy = false;
    if (!c.active) return;
    if (!r.ok) note('warn', (r as { message: string }).message);
    else if (success) note('success', success);
    draw();
  };

  const tabs = () => {
    const v = socialView();
    const counts = [v?.friends.length ?? 0, v?.incoming.length ?? 0];
    const defs: { key: Tab; label: string; ic: 'team' | 'list' | 'plus' }[] = [
      { key: 'list', label: `Arkadaşlar · ${counts[0]}`, ic: 'team' },
      { key: 'requests', label: `İstekler · ${counts[1] + (v?.outgoing.length ?? 0)}`, ic: 'list' },
      { key: 'add', label: 'Ekle', ic: 'plus' },
    ];
    const bw = 250;
    defs.forEach((d, i) => {
      const cx = X0 + W / 2 + (i - 1) * (bw + 10);
      const b = new Button(scene, cx, Y0 + 74, bw, 56, d.label, () => {
        if (tab === d.key) return;
        tab = d.key;
        page = 0;
        draw();
      }, UI.slate, 19).setIcon(icon(d.ic), 22);
      b.setSelected(tab === d.key, UI.slate);
      add(hit(b, bw, 86));
      if (d.key === 'requests' && counts[1]) badge(cx + bw / 2 - 6, Y0 + 48, counts[1]);
    });
  };

  const footer = (text: string) => {
    footerTxt = txt(scene, X0 + W / 2, Y0 + H - 30, text, 15, UI.muted, 800).setOrigin(0.5);
    if (scene.time.now < footerHideUntil) footerTxt.setAlpha(0);
    add(footerTxt);
  };

  /** Sayfa düğmeleri (4 satırdan fazlası). */
  const pager = (n: number) => {
    const pages = Math.max(1, Math.ceil(n / PER_PAGE));
    page = Phaser.Math.Clamp(page, 0, pages - 1);
    if (pages <= 1) return;
    const y = Y0 + H - 74;
    const prev = new Button(scene, X0 + W / 2 - 110, y, 64, 48, '', () => {
      page--;
      draw();
    }, UI.slate).setIcon(icon('back'), 22);
    const next = new Button(scene, X0 + W / 2 + 110, y, 64, 48, '', () => {
      page++;
      draw();
    }, UI.slate).setIcon(icon('play'), 22);
    prev.setEnabled(page > 0);
    next.setEnabled(page < pages - 1);
    add(hit(prev, 110, 70));
    add(hit(next, 110, 70));
    add(txt(scene, X0 + W / 2, y, `${page + 1} / ${pages}`, 18, UI.cream, 900).setOrigin(0.5));
  };

  const empty = (title: string, sub: string, btn?: { label: string; fn: () => void }) => {
    add(txt(scene, X0 + W / 2, Y0 + 250, title, 26, '#fff', 900).setOrigin(0.5));
    add(txt(scene, X0 + W / 2, Y0 + 296, sub, 18, UI.muted, 800, { align: 'center', wordWrap: { width: 800 } }).setOrigin(0.5, 0));
    if (btn) add(hit(new Button(scene, X0 + W / 2, Y0 + 410, 300, 64, btn.label, btn.fn, UI.green, 20).setIcon(icon('plus'), 24), 300));
  };

  // ---------------------------------------------------------------- sekmeler

  /** Hazır mesajlar yalnız menüde ve sunucuda açıkken; yoksa pencere mesajsız hâliyle çizilir. */
  const mesajli = () => (opts.mode === 'menu' ? hazirMesajlar() : null);
  const durum = (f: FriendRow) => ({ yazi: stateText(f), renk: stateColor(f), nokta: DOT[f.state] });
  const mesajlar = mesajEkrani(scene, {
    govde: body,
    yuz: face,
    durum,
    uyar: (m) => note('warn', m),
    ciz: () => draw(),
    canli: () => c.active && !c.getData('closing'),
    kisi: (f, i) => {
      const ad = f.card?.name ?? 'Oyuncu';
      kisiPenceresi(scene, {
        depth: c.depth + 8,
        f,
        i,
        durum: durum(f),
        yuz: (kap, x, y, r) => face(x, y, r, f.card, i, !!f.owner, kap),
        sikayet: sikayet ? () => sikayetEt(f.ref, ad, true) : undefined,
        engelle: () => engelle(f.ref, ad, true),
        cikar: () => cikar(f),
      });
    },
  });

  const drawList = () => {
    const rows = friendRows();
    if (!rows.length) {
      empty('Henüz arkadaşın yok', 'Arkadaşını oyun adıyla ekle ya da davet bağlantını paylaş.', {
        label: 'Arkadaş Ekle',
        fn: () => {
          tab = 'add';
          draw();
        },
      });
      footer(opts.mode === 'room' ? 'Çağrı 10 dk geçerli' : 'En çok 100 arkadaş');
      return;
    }
    if (mesajli()) {
      mesajlar.ciz(rows);
      footer(MESAJ_NOT);
      return;
    }
    pager(rows.length);
    rows.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE).forEach((f, i) => {
      const y = Y0 + 126 + i * (RH + 8); // satır başına sabit: "⋯" menüsü kendi satırında açılır
      rowBg(y, i);
      face(RX + 50, y + RH / 2, 28, f.card, i, !!f.owner);
      const dg = scene.add.graphics();
      dg.fillStyle(0x06191b, 1).fillCircle(RX + 72, y + RH / 2 + 22, 9);
      dg.fillStyle(DOT[f.state], 1).fillCircle(RX + 72, y + RH / 2 + 22, 7);
      add(dg);
      nameLine(y, f.card, f.prev, !!f.owner);
      add(txt(scene, RX + 100, y + 46, stateText(f), 17, stateColor(f), 800));
      const bx = RX + RW - 60;
      const more = new Button(scene, bx, y + RH / 2, 60, 60, '⋯', () =>
        moreMenu(bx, y + RH / 2, [
          {
            label: 'Arkadaşlıktan çıkar',
            color: UI.slate,
            fn: () => cikar(f),
          },
          ...sikayetSatiri(f.ref, f.card?.name ?? 'Oyuncu', true),
          { label: 'Engelle', color: UI.red, fn: () => engelle(f.ref, f.card?.name ?? 'Oyuncu', true) },
        ]), UI.slate, 26);
      add(hit(more, 86, 86));
      if (opts.mode === 'room' && opts.room) {
        const sent = invited.get(f.ref);
        if (sent && Date.now() - sent < 120_000) add(txt(scene, bx - 150, y + RH / 2, 'Çağrıldı ✓', 18, UI.greenHex, 900).setOrigin(0.5));
        else if (f.state === 'on' || f.state === 'room') {
          const b = new Button(scene, bx - 150, y + RH / 2, 180, 60, 'Çağır', async () => {
            if (busy) return;
            busy = true;
            const r = await inviteFriend(f.ref, opts.room!);
            busy = false;
            if (!c.active) return;
            if (r.ok) invited.set(f.ref, Date.now());
            const why =
              r.reason === 'rate' ? 'Aynı arkadaşa 2 dakikada bir çağrı' : r.reason === 'off' ? 'Arkadaşın şu an çağrı almıyor' : r.reason === 'offline' ? 'Arkadaşın çevrimdışı' : 'Çağrı gönderilemedi';
            note(r.ok ? 'success' : 'info', r.ok ? `${f.card?.name ?? 'Arkadaşın'} çağrıldı` : why);
            draw();
          }, UI.green, 19).setIcon(icon('plus'), 22);
          add(hit(b, 180, 86));
        } else add(txt(scene, bx - 150, y + RH / 2, f.state === 'game' ? 'oyunda' : 'çevrimdışı', 16, UI.muted, 800).setOrigin(0.5));
      }
    });
    footer(opts.mode === 'room' ? "Çağrı 10 dk geçerli · aynı arkadaşa 2 dk'da bir" : 'Önce çevrimiçi olanlar · en çok 100 arkadaş');
  };

  const drawRequests = () => {
    const v = socialView();
    const items = [...(v?.incoming ?? []).map((r) => ({ kind: 'in' as const, ...r })), ...(v?.outgoing ?? []).map((r) => ({ kind: 'out' as const, ...r }))];
    if (!items.length) {
      empty('Bekleyen istek yok', 'Gelen ve gönderdiğin istekler burada görünür.');
      footer('İstek 14 gün sonra kendiliğinden düşer');
      return;
    }
    pager(items.length);
    items.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE).forEach((r, i) => {
      const y = Y0 + 126 + i * (RH + 8);
      rowBg(y, i);
      face(RX + 50, y + RH / 2, 28, r.card, i, !!r.owner);
      nameLine(y, r.card, undefined, !!r.owner);
      add(txt(scene, RX + 100, y + 46, r.kind === 'in' ? `Sana istek gönderdi · ${ago(r.at)}` : `Gönderdin · bekliyor · ${ago(r.at)}`, 17, UI.muted, 800));
      const bx = RX + RW - 60;
      if (r.kind === 'in') {
        add(hit(new Button(scene, bx, y + RH / 2, 60, 60, '⋯', () =>
          moreMenu(bx, y + RH / 2, [
            ...sikayetSatiri(r.ref, r.card?.name ?? 'Oyuncu', false),
            { label: 'Engelle', color: UI.red, fn: () => engelle(r.ref, r.card?.name ?? 'Oyuncu', false) },
          ]), UI.slate, 26), 86));
        add(hit(new Button(scene, bx - 150, y + RH / 2, 180, 60, 'Kabul', () => void run(respond(r.ref, true), 'Artık arkadaşsınız'), UI.green, 19).setIcon(icon('check'), 22), 180));
        add(hit(new Button(scene, bx - 340, y + RH / 2, 180, 60, 'Reddet', () => void run(respond(r.ref, false)), UI.slate, 19), 180));
      } else {
        add(hit(new Button(scene, RX + RW - 130, y + RH / 2, 220, 60, 'Geri çek', () => void run(withdraw(r.ref)), UI.slate, 18), 220));
      }
    });
    footer('İstek 14 gün sonra kendiliğinden düşer · reddettiğin kişiye söylenmez');
  };

  /** İstek gönder (ad ya da davet kodu); sonuç ad kutusunun altında yazar (§61 n-1b / n-1c). */
  const sendTo = async (to: { name: string } | { code: string }) => {
    if (busy) return;
    busy = true;
    const r = await sendRequest(to);
    busy = false;
    if (!c.active) return;
    if (r.ok) {
      const card = r.body.card;
      const who = card ? `${card.name} (Seviye ${card.level})` : 'oyuncu';
      result = { ok: true, text: r.body.state === 'friends' ? `✓ Artık arkadaşsınız: ${who}` : `✓ İstek gitti: ${who}` };
      if ('code' in to) invite = '';
    } else result = { ok: false, text: r.message };
    draw();
  };

  const drawAdd = () => {
    const v = socialView();
    const cx = X0 + W / 2;
    const bx0 = X0 + 60;
    const bw = W - 120;
    const bg = scene.add.graphics();
    bg.fillStyle(0x06191b, 0.75).fillRoundedRect(bx0, Y0 + 110, bw, 196, 24);
    bg.fillStyle(0x06191b, 0.75).fillRoundedRect(bx0, Y0 + 318, bw, 180, 24);
    add(bg);
    const resultLine = (y: number, hint: string) => {
      if (result) add(txt(scene, cx, y, result.text, result.ok ? 20 : 18, result.ok ? UI.greenHex : '#ff8a7a', 900).setOrigin(0.5));
      else add(txt(scene, cx, y, hint, 16, UI.muted, 800).setOrigin(0.5));
    };

    if (invite) {
      // davet bağlantısıyla gelen: tek dokunuşla istek (adla istek kapalı olsa da)
      add(txt(scene, cx, Y0 + 122, 'DAVET BAĞLANTISIYLA GELDİN', 15, UI.goldHex, 900).setOrigin(0.5, 0));
      add(txt(scene, cx, Y0 + 156, 'Bağlantıyı paylaşan oyuncuya arkadaşlık isteği gönderilsin mi?', 19, UI.cream, 800).setOrigin(0.5, 0));
      add(hit(new Button(scene, cx - 150, Y0 + 222, 250, 60, 'Vazgeç', () => {
        invite = '';
        result = null;
        draw();
      }, UI.slate, 19), 250));
      add(hit(new Button(scene, cx + 150, Y0 + 222, 250, 60, 'İstek Gönder', () => void sendTo({ code: invite }), UI.green, 20).setIcon(icon('plus'), 24), 250));
      resultLine(Y0 + 278, 'Arkadaşın kabul edince listende görünür');
    } else {
      add(txt(scene, cx, Y0 + 122, 'ADIYLA EKLE', 15, UI.muted, 900).setOrigin(0.5, 0));
      const fx = X0 + 150;
      const fw = 560;
      const fy = Y0 + 148;
      const ig = scene.add.graphics();
      ig.fillStyle(0x06191b, 0.85).fillRoundedRect(fx, fy, fw, 64, 16);
      ig.lineStyle(2, result ? (result.ok ? UI.green : 0xe0574a) : nameIn ? UI.gold : UI.stroke, 1).strokeRoundedRect(fx, fy, fw, 64, 16);
      add(ig);
      add(txt(scene, fx + 20, fy + 32, nameIn || 'Arkadaşının oyun adı', 24, nameIn ? '#ffffff' : '#6f938c', 800).setOrigin(0, 0.5));
      const ask = async () => {
        const t = await promptText({ title: 'ARKADAŞININ OYUN ADI', value: nameIn, placeholder: 'ör. Kerem 07', maxLength: NAME_MAX_TESTER, okLabel: 'İstek Gönder', iptal: (f) => (yaziKapat = f) });
        yaziKapat = null;
        if (t === null || !c.active) return;
        nameIn = t.trim().slice(0, 16);
        result = null;
        if (nameIn) await sendTo({ name: nameIn });
        else draw();
      };
      const zone = scene.add.zone(fx + fw / 2, fy + 32, fw, 86).setInteractive({ useHandCursor: true });
      zone.on('pointerup', () => void ask());
      add(zone);
      const send = new Button(scene, fx + fw + 140, fy + 32, 250, 64, 'İstek Gönder', () => (nameIn ? void sendTo({ name: nameIn }) : void ask()), UI.green, 20).setIcon(icon('plus'), 24);
      send.setEnabled(!!nameIn);
      add(hit(send, 250));
      resultLine(Y0 + 244, 'Adı tam yaz: büyük/küçük harf, boşluk ve Türkçe harf fark etmez (kerem07 = Kerem 07)');
      add(txt(scene, cx, Y0 + 278, `Senin adın: ${profile().name} · arkadaşların seni bu adla ekler`, 16, UI.cream, 800).setOrigin(0.5));
    }

    // davet bağlantısı (§61 A-5): hesaba özgü, yenilenebilir; ad ve kimlik içermez
    const code = v?.code ?? '';
    const link = paylasAdresi('davet', code);
    // §61 Faz B (n-1): yeni sunucu davet bölümünü gönderir; eski sunucuda bugünkü yazılar
    const ref = (v as (typeof v & { referral?: ReferralView }) | null)?.referral;
    add(txt(scene, cx, Y0 + 330, ref ? 'DAVET ET · İKİNİZ DE KP KAZANIN' : 'DAVET BAĞLANTIN', 15, UI.goldHex, 900).setOrigin(0.5, 0));
    add(
      txt(
        scene,
        cx,
        Y0 + 358,
        ref
          ? `Bağlantınla gelen yeni oyuncu ${ref.need} online oyun bitirince: sen +${ref.kp.inviter} ${KP}, o +${ref.kp.invitee} ${KP}`
          : 'Bağlantını açan arkadaşın sana tek dokunuşla istek gönderir',
        18,
        UI.cream,
        800,
      ).setOrigin(0.5, 0),
    );
    add(hit(new Button(scene, cx - 280, Y0 + 428, 260, 58, 'Davet Et', async () => {
      if (!code) return;
      const msg = ref
        ? `Küt'e gel, ${ref.need} online oyun bitirince ikimiz de ${KP} kazanalım! Oyun adım: ${profile().name}`
        : `Küt'te arkadaş olalım! Oyun adım: ${profile().name}`;
      const r = await shareLink('Küt: Kural Okey', msg, link);
      if (r === 'cancelled') return;
      note(r === 'failed' ? 'info' : 'success', r === 'copied' ? 'Bağlantı kopyalandı' : r === 'shared' ? 'Paylaşıldı' : 'Paylaşılamadı · Bağlantıyı Kopyala\'yı dene');
    }, UI.blue, 19).setIcon(icon('globe'), 22), 260));
    add(hit(new Button(scene, cx, Y0 + 428, 260, 58, 'Bağlantıyı Kopyala', async () => {
      if (!code) return;
      const ok = await navigator.clipboard?.writeText(link).then(() => true, () => false);
      note(ok ? 'success' : 'info', ok ? 'Bağlantı kopyalandı' : 'Kopyalanamadı');
    }, UI.slate, 17).setIcon(icon('clipboard'), 22), 260));
    add(hit(new Button(scene, cx + 280, Y0 + 428, 260, 58, 'Yenile', () =>
      confirm('BAĞLANTIYI YENİLE', 'Yeni bağlantı alınca eskisiyle istek gönderilemez. Arkadaşların listende kalır.', 'Yenile', () => void run(renewCode(), 'Yeni bağlantın hazır')), UI.slate, 18).setIcon(icon('dice'), 22), 260));
    add(txt(scene, cx, Y0 + 470, ref ? referralLine(ref) : 'Bağlantı yalnız sana özgü · "Adla istek al" kapalıyken de çalışır', 15, UI.muted, 800).setOrigin(0.5, 0));

    // gizlilik (§K8 karar 5: çevrimiçi durumu varsayılan açık, buradan gizlenir; §61 A-4 adla istek)
    const hidden = !!v?.hidden;
    const noInv = !!v?.noInvites;
    const byName = v?.byName !== false;
    const mesaj = mesajli();
    if (mesaj) {
      const ayar = (i: number, ad: string, acik: boolean, p: () => Promise<{ ok: boolean; message?: string }>) =>
        add(hit(new Button(scene, cx + (i - 1.5) * 268, Y0 + 548, 260, 56, `${ad}: ${acik ? 'Açık' : 'Kapalı'}`, () => void run(p()), acik ? UI.green : UI.slate, 18), 260, 76));
      ayar(0, 'Çevrimiçi görün', !hidden, () => setFriendSettings({ hidden: !hidden }));
      ayar(1, 'Adla istek al', byName, () => setFriendSettings({ byName: !byName }));
      ayar(2, 'Çağrı al', !noInv, () => setFriendSettings({ noInvites: !noInv }));
      ayar(3, 'Mesaj al', !mesaj.kapali, () => hazirAyar(!mesaj.kapali));
    } else {
      const tw = 340;
      add(hit(new Button(scene, cx - tw - 12, Y0 + 548, tw, 56, `Çevrimiçi görün: ${hidden ? 'Kapalı' : 'Açık'}`, () => void run(setFriendSettings({ hidden: !hidden })), hidden ? UI.slate : UI.green, 18), tw, 76));
      add(hit(new Button(scene, cx, Y0 + 548, tw, 56, `Adla istek al: ${byName ? 'Açık' : 'Kapalı'}`, () => void run(setFriendSettings({ byName: !byName })), byName ? UI.green : UI.slate, 18), tw, 76));
      add(hit(new Button(scene, cx + tw + 12, Y0 + 548, tw, 56, `Çağrı al: ${noInv ? 'Kapalı' : 'Açık'}`, () => void run(setFriendSettings({ noInvites: !noInv })), noInv ? UI.slate : UI.green, 18), tw, 76));
    }
    footer(`Günde en çok ${v?.limits.requestsPerDay ?? 20} istek · istek göndermek için en az bir oyun bitirmiş ol`);
  };

  let cizimde = false;
  const draw = () => {
    cizimde = true;
    ciz();
    cizimde = false;
  };
  const ciz = () => {
    body.removeAll(true);
    menu?.destroy();
    menu = null;
    const ok = friendsAvailable();
    if (ok === false || !socialView()) {
      add(txt(scene, X0 + W / 2, Y0 + 260, ok === false ? 'Arkadaşlar yakında' : 'Yükleniyor…', 28, '#fff', 900).setOrigin(0.5));
      add(
        txt(scene, X0 + W / 2, Y0 + 310, ok === false ? 'Sunucu güncellenince burada arkadaşlarını göreceksin.' : 'Sunucuya bağlanılıyor', 18, UI.muted, 800).setOrigin(0.5, 0),
      );
      return;
    }
    tabs();
    if (tab === 'list') drawList();
    else if (tab === 'requests') drawRequests();
    else drawAdd();
  };

  const off = onFriends(() => c.active && !busy && draw());
  // çizim konuşmayı okundu sayar ve bunu duyurur: o sırada yeniden çizilmez; İstekler sekmesinde mesaj bilgisi yok
  const offMesaj = onHazir(() => c.active && !cizimde && !busy && opts.mode === 'menu' && tab !== 'requests' && draw());
  scene.events.once('shutdown', () => {
    off();
    offMesaj();
  });
  draw();
  void refreshFriends();
  popIn(scene, c);
  if (opts.mode === 'menu') ustaIpucu(scene, 'arkadaslar', { kap: c });
  return { close, geri, c };
}

/** Çağrı kartı (§K8 ekran 5): "Ayşe seni odasına çağırıyor · Tekli · Kısa · 2/4 kişi · 9:42", Katıl, ×. */
export function inviteCard(scene: Phaser.Scene, inv: Invite, y0: number, onJoin: (code: string) => void, onDismiss: () => void): Phaser.GameObjects.Container {
  const w = 620;
  const hh = DAVET_H;
  const x0 = GAME_W / 2 - w / 2;
  const c = scene.add.container(0, 0).setDepth(DAVET_DERINLIK);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x0, y0 + 6, w, hh, 22);
  g.fillStyle(0x0c2c21, 0.98).fillRoundedRect(x0, y0, w, hh, 22);
  g.lineStyle(3, UI.gold, 1).strokeRoundedRect(x0, y0, w, hh, 22);
  c.add(g);
  c.add(scene.add.zone(x0, y0, w, hh).setOrigin(0).setInteractive()); // kartın boş yerine dokunmak alttaki pencereye geçmez
  const ag = scene.add.graphics();
  c.add(ag);
  c.add(avatar(scene, ag, x0 + 52, y0 + hh / 2, 28, inv.card?.color ?? 0x3b8fe6, inv.card?.avatar ?? (inv.card?.name ?? '?').slice(0, 1).toLocaleUpperCase('tr')));
  // Başlık Katıl düğmesine binmez (§52): sığmazsa önce "odasına" düşer, sonra yazı küçülür, en son ad kısalır.
  const maxW = w - 150 - 75 - 98 - 14;
  let name = (inv.card?.name ?? 'Arkadaşın').slice(0, 16);
  const title = txt(scene, x0 + 98, y0 + 14, `${name} seni odasına çağırıyor`, 21, '#fff', 900);
  const fits = () => title.width <= maxW;
  if (!fits()) title.setText(`${name} seni çağırıyor`);
  for (let fs = 20; !fits() && fs >= 17; fs--) title.setFontSize(fs);
  while (!fits() && name.length > 3) {
    name = name.slice(0, -1);
    title.setText(`${name.trimEnd()}… seni çağırıyor`);
  }
  c.add(title);
  const info = `${inv.room.mode === 'team' ? 'Eşli' : 'Tekli'} · ${inv.room.length === 'full' ? 'Tam' : 'Kısa'} · ${inv.room.n}/4 kişi`;
  const sub = txt(scene, x0 + 98, y0 + 48, info, 16, UI.muted, 800);
  c.add(sub);
  const tick = () => {
    const left = Math.max(0, inv.exp - Date.now());
    if (!left) {
      onDismiss();
      return;
    }
    const s = Math.ceil(left / 1000);
    sub.setText(`${info} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  };
  tick();
  const ev = scene.time.addEvent({ delay: 1000, loop: true, callback: tick });
  c.once('destroy', () => ev.remove());
  c.add(new Button(scene, x0 + w - 150, y0 + hh / 2, 150, 60, 'Katıl', () => onJoin(inv.room.code), UI.green, 20).setIcon(icon('play'), 22).setHitSize(150, 86));
  c.add(new Button(scene, x0 + w - 36, y0 + hh / 2, 48, 48, '', onDismiss, UI.slate).setIcon(icon('close'), 20).setHitSize(70, 86));
  return c;
}

/**
 * §61 Faz B davet bölümünün alt satırı: davetle geldiysen ilerlemen; değilse aylık sayaç (n-1). Davet eden
 * henüz uygun değilse (hesap 7 günlük değil ya da 3 online oyun yok) ödülün ne zaman açılacağı.
 */
export function referralLine(r: ReferralView): string {
  if (r.by && !r.by.done) return `${r.by.name || 'Davet eden'} seni davet etti · ${r.by.games}/${r.need} online oyun · bitince sen +${r.kp.invitee} ${KP}`;
  const wait = r.waiting ? ` · ${r.waiting} davet ${r.need} oyun bekliyor` : '';
  if (!r.eligible) return `Ödüller sen ${r.need} online oyun bitirince açılır (hesap en az 7 günlük)${wait}`;
  if (r.left === 0 && r.total >= 50) return `${r.total} ödüllü davet tamamlandı · tavan doldu`;
  return `Bu ay ${r.month} davet tamamlandı · ${r.left} hak kaldı${wait}`;
}
