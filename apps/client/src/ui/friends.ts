import Phaser from 'phaser';
import type { InviteRoom, PublicCard } from '@kut/core';
import { GAME_W, GAME_H, UI } from '../layout';
import { Button } from './Button';
import { header, panel, popIn, popOut, txt } from './text';
import { icon } from './icons';
import { avatar } from './hud';
import { noticeMs, showNotice } from './notice';
import { promptText, shareLink } from './htmlPrompt';
import {
  FriendRow,
  Invite,
  blockPlayer,
  friendRows,
  friendsAvailable,
  inviteFriend,
  onFriends,
  prettyCode,
  refreshFriends,
  removeFriend,
  renewCode,
  respond,
  sendRequest,
  setFriendSettings,
  socialView,
  withdraw,
} from '../net/friends';

/**
 * Arkadaşlar penceresi (§54 K8 Faz A): Arkadaşlar · İstekler · Ekle.
 * - mode 'menu': satırda "⋯" (Arkadaşlıktan çıkar, Engelle).
 * - mode 'room': bekleme odasından açılır; çevrimiçi (menüde / odada) arkadaşta "Çağır".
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
  /** Ekle sekmesinde kod kutusuna yazılı gelir (paylaşılan bağlantıdan). */
  prefill?: string;
  depth?: number;
  onClose?: () => void;
}

function ago(t: number): string {
  const m = Math.max(1, Math.round((Date.now() - t) / 60_000));
  if (m < 60) return `${m} dk önce`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} sa önce`;
  return `${Math.round(h / 24)} gün önce`;
}

function stateText(f: FriendRow): string {
  return f.state === 'room' ? 'Çevrimiçi · bekleme odasında' : f.state === 'on' ? 'Çevrimiçi · menüde' : f.state === 'game' ? 'Oyunda' : 'Çevrimdışı';
}

export function openFriends(scene: Phaser.Scene, opts: FriendsOpts): { close: () => void; c: Phaser.GameObjects.Container } {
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
  let prefill = opts.prefill ?? '';
  let menu: Phaser.GameObjects.Container | null = null;
  let busy = false;
  const invited = new Map<string, number>();

  const close = () => {
    off();
    menu?.destroy();
    popOut(scene, c, () => opts.onClose?.());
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

  const face = (x: number, y: number, r: number, card: PublicCard | null, i: number) => {
    const ag = scene.add.graphics();
    add(ag);
    const look = card?.avatar ?? (card?.name ?? '?').slice(0, 1).toUpperCase();
    add(avatar(scene, ag, x, y, r, card?.color ?? AV_COLORS[i % 4], look));
  };
  const rowBg = (y: number, i: number) => {
    const rg = scene.add.graphics();
    rg.fillStyle(i % 2 === 0 ? 0x0a2427 : 0x0c2c21, 1).fillRoundedRect(RX, y, RW, RH, 14);
    add(rg);
  };
  const nameLine = (y: number, card: PublicCard | null) => {
    const n = add(txt(scene, RX + 100, y + 14, card?.name ?? 'Oyuncu', 22, '#fff', 900));
    if (card) add(txt(scene, n.x + n.width + 12, y + 18, `Sv ${card.level}`, 15, UI.goldHex, 900));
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
    const m = scene.add.container(0, 0).setDepth(c.depth + 10);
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

  const drawList = () => {
    const rows = friendRows();
    if (!rows.length) {
      empty('Henüz arkadaşın yok', 'Arkadaş kodunu paylaş ya da arkadaşının kodunu yaz.', {
        label: 'Arkadaş Ekle',
        fn: () => {
          tab = 'add';
          draw();
        },
      });
      footer(opts.mode === 'room' ? 'Çağrı 10 dk geçerli' : 'En çok 100 arkadaş');
      return;
    }
    pager(rows.length);
    rows.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE).forEach((f, i) => {
      const y = Y0 + 126 + i * (RH + 8); // satır başına sabit: "⋯" menüsü kendi satırında açılır
      rowBg(y, i);
      face(RX + 50, y + RH / 2, 28, f.card, i);
      const dg = scene.add.graphics();
      dg.fillStyle(0x06191b, 1).fillCircle(RX + 72, y + RH / 2 + 22, 9);
      dg.fillStyle(DOT[f.state], 1).fillCircle(RX + 72, y + RH / 2 + 22, 7);
      add(dg);
      nameLine(y, f.card);
      add(txt(scene, RX + 100, y + 46, stateText(f), 17, f.state === 'off' ? UI.muted : f.state === 'game' ? '#ffd98a' : UI.greenHex, 800));
      const bx = RX + RW - 60;
      const more = new Button(scene, bx, y + RH / 2, 60, 60, '⋯', () =>
        moreMenu(bx, y + RH / 2, [
          {
            label: 'Arkadaşlıktan çıkar',
            color: UI.slate,
            fn: () => confirm('ARKADAŞLIKTAN ÇIKAR', `${f.card?.name ?? 'Oyuncu'} arkadaş listenden çıkarılsın mı?`, 'Çıkar', () => void run(removeFriend(f.ref))),
          },
          {
            label: 'Engelle',
            color: UI.red,
            fn: () => confirm('ENGELLE', `${f.card?.name ?? 'Oyuncu'} engellensin mi? Arkadaşlıktan çıkar; senden haberi olmaz, istek ve çağrı gönderemez.`, 'Engelle', () => void run(blockPlayer(f.ref))),
          },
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
      face(RX + 50, y + RH / 2, 28, r.card, i);
      nameLine(y, r.card);
      add(txt(scene, RX + 100, y + 46, r.kind === 'in' ? `Sana istek gönderdi · ${ago(r.at)}` : `Gönderdin · bekliyor · ${ago(r.at)}`, 17, UI.muted, 800));
      const bx = RX + RW - 60;
      if (r.kind === 'in') {
        add(hit(new Button(scene, bx, y + RH / 2, 60, 60, '⋯', () =>
          moreMenu(bx, y + RH / 2, [
            { label: 'Engelle', color: UI.red, fn: () => confirm('ENGELLE', `${r.card?.name ?? 'Oyuncu'} engellensin mi? Senden haberi olmaz.`, 'Engelle', () => void run(blockPlayer(r.ref))) },
          ]), UI.slate, 26), 86));
        add(hit(new Button(scene, bx - 150, y + RH / 2, 180, 60, 'Kabul', () => void run(respond(r.ref, true), 'Artık arkadaşsınız'), UI.green, 19).setIcon(icon('check'), 22), 180));
        add(hit(new Button(scene, bx - 340, y + RH / 2, 180, 60, 'Reddet', () => void run(respond(r.ref, false)), UI.slate, 19), 180));
      } else {
        add(hit(new Button(scene, RX + RW - 130, y + RH / 2, 220, 60, 'Geri çek', () => void run(withdraw(r.ref)), UI.slate, 18), 220));
      }
    });
    footer('İstek 14 gün sonra kendiliğinden düşer · reddettiğin kişiye söylenmez');
  };

  const drawAdd = () => {
    const v = socialView();
    const cx = X0 + W / 2;
    const bg = scene.add.graphics();
    bg.fillStyle(0x06191b, 0.75).fillRoundedRect(X0 + 60, Y0 + 124, W - 120, 176, 24);
    bg.fillStyle(0x06191b, 0.75).fillRoundedRect(X0 + 60, Y0 + 314, W - 120, 196, 24);
    add(bg);
    add(txt(scene, cx, Y0 + 148, 'SENİN ARKADAŞ KODUN', 15, UI.muted, 900).setOrigin(0.5));
    const code = v?.code ?? '';
    add(txt(scene, cx, Y0 + 196, code ? prettyCode(code) : '…', 50, UI.goldHex, 900).setOrigin(0.5).setStroke('#06191b', 6));
    const link = `${location.origin}${location.pathname}?arkadas=${code}`;
    add(hit(new Button(scene, cx - 240, Y0 + 260, 220, 60, 'Paylaş', async () => {
      if (!code) return;
      const r = await shareLink('Küt: Kural Okey', `Küt'te arkadaş olalım! Kodum: ${prettyCode(code)}`, link);
      note(r === 'failed' ? 'info' : 'success', r === 'copied' ? 'Bağlantı kopyalandı' : r === 'shared' ? 'Paylaşıldı' : `Kodun: ${prettyCode(code)}`);
    }, UI.blue, 19).setIcon(icon('globe'), 22), 220));
    add(hit(new Button(scene, cx, Y0 + 260, 220, 60, 'Kopyala', async () => {
      if (!code) return;
      const ok = await navigator.clipboard?.writeText(code).then(() => true, () => false);
      note(ok ? 'success' : 'info', ok ? 'Kod kopyalandı' : `Kodun: ${prettyCode(code)}`);
    }, UI.slate, 19).setIcon(icon('clipboard'), 22), 220));
    add(hit(new Button(scene, cx + 240, Y0 + 260, 220, 60, 'Yenile', () =>
      confirm('KODU YENİLE', 'Yeni kod alınca eski kodla istek gönderilemez. Arkadaşların listende kalır.', 'Yenile', () => void run(renewCode(), 'Yeni kodun hazır')), UI.slate, 18).setIcon(icon('dice'), 22), 220));

    add(txt(scene, cx, Y0 + 338, 'ARKADAŞININ KODU', 15, UI.muted, 900).setOrigin(0.5));
    const ig = scene.add.graphics();
    ig.fillStyle(0x0c2c21, 1).fillRoundedRect(cx - 230, Y0 + 358, 460, 70, 18);
    ig.lineStyle(2, prefill ? UI.gold : UI.stroke, 0.8).strokeRoundedRect(cx - 230, Y0 + 358, 460, 70, 18);
    add(ig);
    add(txt(scene, cx, Y0 + 393, prefill ? prettyCode(prefill) : '_ _ _ _ · _ _ _ _', 34, prefill ? '#ffffff' : '#6f938c', 900).setOrigin(0.5));
    const zone = scene.add.zone(cx, Y0 + 393, 460, 86).setInteractive({ useHandCursor: true });
    zone.on('pointerup', async () => {
      const t = await promptText({ title: 'ARKADAŞININ KODU', value: prefill, placeholder: 'K7Q2M9XA', maxLength: 12, upper: true, okLabel: 'Tamam' });
      if (t === null || !c.active) return;
      prefill = t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      draw();
    });
    add(zone);
    const send = new Button(scene, cx, Y0 + 470, 300, 60, 'İstek Gönder', async () => {
      if (prefill.length !== 8) {
        note('info', 'Kod 8 harf olmalı');
        return;
      }
      const code8 = prefill;
      await run(
        sendRequest(code8).then((r) => {
          if (r.ok) prefill = '';
          return r.ok ? { ok: true, message: '' } : r;
        }),
        'İstek gönderildi',
      );
    }, UI.green, 21).setIcon(icon('plus'), 24);
    send.setEnabled(prefill.length === 8);
    add(hit(send, 300));

    // gizlilik (§K8 karar 5: çevrimiçi durumu varsayılan açık, buradan gizlenir)
    const hidden = !!v?.hidden;
    const noInv = !!v?.noInvites;
    add(hit(new Button(scene, cx - 200, Y0 + 556, 380, 56, `Çevrimiçi görün: ${hidden ? 'Kapalı' : 'Açık'}`, () => void run(setFriendSettings({ hidden: !hidden })), hidden ? UI.slate : UI.green, 18), 380, 76));
    add(hit(new Button(scene, cx + 200, Y0 + 556, 380, 56, `Çağrı al: ${noInv ? 'Kapalı' : 'Açık'}`, () => void run(setFriendSettings({ noInvites: !noInv })), noInv ? UI.slate : UI.green, 18), 380, 76));
    footer(`Günde en çok ${v?.limits.requestsPerDay ?? 20} istek · istek göndermek için en az bir oyun bitirmiş ol`);
  };

  const draw = () => {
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
  scene.events.once('shutdown', off);
  draw();
  void refreshFriends();
  popIn(scene, c);
  return { close, c };
}

/** Çağrı kartı (§K8 ekran 5): "Ayşe seni odasına çağırıyor · Tekli · Kısa · 2/4 kişi · 9:42", Katıl, ×. */
export function inviteCard(scene: Phaser.Scene, inv: Invite, y0: number, onJoin: (code: string) => void, onDismiss: () => void): Phaser.GameObjects.Container {
  const w = 620;
  const hh = 88;
  const x0 = GAME_W / 2 - w / 2;
  const c = scene.add.container(0, 0).setDepth(950);
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x0, y0 + 6, w, hh, 22);
  g.fillStyle(0x0c2c21, 0.98).fillRoundedRect(x0, y0, w, hh, 22);
  g.lineStyle(3, UI.gold, 1).strokeRoundedRect(x0, y0, w, hh, 22);
  c.add(g);
  const ag = scene.add.graphics();
  c.add(ag);
  c.add(avatar(scene, ag, x0 + 52, y0 + hh / 2, 28, inv.card?.color ?? 0x3b8fe6, inv.card?.avatar ?? (inv.card?.name ?? '?').slice(0, 1).toUpperCase()));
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
  const info = `${inv.room.mode === 'team' ? 'Takım' : 'Tekli'} · ${inv.room.length === 'full' ? 'Tam' : 'Kısa'} · ${inv.room.n}/4 kişi`;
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
