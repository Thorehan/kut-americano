import Phaser from 'phaser';
import { OWNER_REMOVE_PATH, type OwnerRemovePreview } from '@kut/core';
import { accountApi } from '../account';
import { GAME_H, GAME_W, UI } from '../layout';
import { sfx } from '../sfx';
import { Button } from './Button';
import { promptText } from './htmlPrompt';
import { icon } from './icons';
import { avatar } from './hud';
import { fitText, header, onTap, panel, popIn, popOut, txt } from './text';

/**
 * N40: ESKİ HESABI SİL (yalnız yapımcı; TEST ARAÇLARI › Test Oyuncuları). Cihazından düşmüş bir hesabı
 * ADIYLA siler. Üç adım: (1) ad yazılır → sunucudan önizleme · (2) önizleme kartı (ad, kısa kimlik,
 * oluşturma / son görülme, oyun, test oyuncusu mu, arkadaş) · (3) adı yeniden yazarak onay → silme.
 * 404'te sunucunun döndürdüğü kayıtlı yazılış öneri düğmesi olur. Hata durumları ayrı metin; hiçbir
 * hata "silindi" sanılmaz. Tam kimlik ve gizli anahtar hiçbir yerde gösterilmez (sunucu da göndermez).
 */
type Step = { kind: 'name'; name: string; error?: string; suggest?: string } | { kind: 'preview'; p: OwnerRemovePreview } | { kind: 'done'; p: OwnerRemovePreview };

const date = (ms: number) => (ms > 0 ? new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

/** Sunucu yanıtını oyuncuya yazılacak metne çevirir (null = çevrimdışı). */
export function removeErrorText(r: { status: number; body: Record<string, unknown> } | null): string {
  if (!r) return 'Sunucuya ulaşılamadı. Hiçbir şey silinmedi.';
  const msg = typeof r.body.error === 'string' ? r.body.error : '';
  if (r.status === 401) return 'Oturumun doğrulanamadı (hesabına ulaşılamadı). Hiçbir şey silinmedi.';
  if (r.status === 403) return msg || 'Yetki yok: sunucu bu hesabı yapımcı olarak tanımadı.';
  if (r.status === 404) return msg || 'Bu adla kayıtlı hesap yok.';
  if (r.status === 400) return msg || 'Geçersiz istek.';
  return `Sunucu hatası (${r.status}). Hiçbir şey silinmedi.`;
}

export function showOwnerRemove(scene: Phaser.Scene, depth: number, onRemoved?: () => void) {
  const c = scene.add.container(0, 0).setDepth(depth);
  const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 0.55).setOrigin(0).setInteractive();
  c.add(dim);
  const W = 780;
  const H = 488;
  const x0 = GAME_W / 2 - W / 2;
  const y0 = GAME_H / 2 - H / 2 + 10;
  c.add(scene.add.zone(GAME_W / 2, y0 + H / 2, W, H).setInteractive());
  const g = scene.add.graphics();
  panel(g, x0, y0, W, H, 22, UI.panel, 0.99, UI.red, 1);
  c.add(g);
  c.add(header(scene, GAME_W / 2, y0, 'ESKİ HESABI SİL', UI.red));
  let busy = false;
  const close = () => !busy && popOut(scene, c);
  onTap(dim, close);
  c.add(new Button(scene, x0 + W - 8, y0 + 8, 46, 46, '', close, UI.slate).setIcon(icon('close'), 22).setHitSize(86, 86));
  // adım göstergesi: 1 Ad · 2 Önizleme · 3 Onay
  const steps = scene.add.container(0, 0);
  const body = scene.add.container(0, 0);
  c.add([steps, body]);
  const paintSteps = (at: number) => {
    steps.removeAll(true);
    const sg = scene.add.graphics();
    steps.add(sg);
    ['Ad', 'Önizleme', 'Onay'].forEach((l, i) => {
      const x = GAME_W / 2 + (i - 1) * 190;
      const on = i + 1 === at;
      const past = i + 1 < at;
      sg.fillStyle(on ? UI.red : past ? 0x2a5a52 : 0x06191b, on ? 1 : 0.85).fillRoundedRect(x - 82, y0 + 46, 164, 34, 17);
      steps.add(txt(scene, x, y0 + 63, `${past ? '✓' : i + 1} ${l}`, 16, on ? '#ffffff' : UI.muted, 900).setOrigin(0.5));
    });
  };
  const bottom = y0 + H - 70;
  const inner = { l: x0 + 28, r: x0 + W - 28 };

  const askName = async (start: string) => {
    if (busy) return;
    const v = await promptText({ title: 'ESKİ HESABI SİL', note: 'Silinecek hesabın oyun adı (kayıtlı yazılışıyla)', value: start, placeholder: 'Oyun adı', maxLength: 24, okLabel: 'Önizle' });
    if (v === null || !c.active) return;
    void lookup(v.trim());
  };
  const lookup = async (name: string) => {
    if (!name) return show({ kind: 'name', name, error: 'Silinecek hesabın adını yaz.' });
    busy = true;
    show({ kind: 'name', name, error: 'Sunucuya soruluyor…' });
    const r = await accountApi('POST', OWNER_REMOVE_PATH, { name });
    busy = false;
    if (!c.active) return;
    const p = r?.status === 200 ? (r.body.preview as OwnerRemovePreview | undefined) : undefined;
    if (p) return show({ kind: 'preview', p });
    sfx.error();
    const suggest = r?.status === 404 && typeof r.body.display === 'string' ? r.body.display : undefined;
    show({ kind: 'name', name, error: removeErrorText(r), suggest });
  };
  const confirmRemove = async (p: OwnerRemovePreview) => {
    if (busy) return;
    const v = await promptText({
      title: 'KALICI OLARAK SİL',
      note: `Onay için adı aynen yaz: ${p.name}`,
      placeholder: p.name,
      maxLength: 24,
      okLabel: 'Kalıcı olarak sil',
      danger: true,
      check: async (s) => (s.trim() === p.name ? { ok: true } : { ok: false, text: 'Ad aynen yazılmalı (büyük/küçük harf dahil)', muted: true }),
    });
    if (v === null || !c.active) return;
    busy = true;
    const r = await accountApi('POST', OWNER_REMOVE_PATH, { name: p.name, confirm: v.trim() });
    busy = false;
    if (!c.active) return;
    const removed = r?.status === 200 && r.body.ok === true ? ((r.body.removed as OwnerRemovePreview | undefined) ?? p) : null;
    if (removed) {
      sfx.select();
      onRemoved?.();
      return show({ kind: 'done', p: removed });
    }
    sfx.error();
    show({ kind: 'preview', p }, removeErrorText(r));
  };

  const card = (p: OwnerRemovePreview, y: number) => {
    const cg = scene.add.graphics();
    cg.fillStyle(0x06191b, 0.7).fillRoundedRect(inner.l, y, inner.r - inner.l, 156, 16);
    body.add(cg);
    body.add(avatar(scene, cg, inner.l + 52, y + 50, 30, 0x3a6a8a, p.name.slice(0, 1).toLocaleUpperCase('tr') || '?'));
    const n = txt(scene, inner.l + 100, y + 36, p.name, 24, '#ffffff', 900).setOrigin(0, 0.5);
    fitText(n, p.name, 360, 24, 16);
    body.add(n);
    body.add(txt(scene, inner.l + 100, y + 66, p.short, 17, UI.muted, 900).setOrigin(0, 0.5));
    if (p.tester) body.add(txt(scene, inner.r - 22, y + 36, 'TEST OYUNCUSU', 15, '#c9a8ff', 900).setOrigin(1, 0.5));
    const cols: [string, string][] = [
      ['OLUŞTURULDU', date(p.createdAt)],
      ['SON GÖRÜLME', date(p.updatedAt)],
      ['OYUN', String(p.games)],
      ['ARKADAŞ', String(p.friends)],
    ];
    const cw = (inner.r - inner.l - 44) / cols.length;
    cols.forEach(([k, v], i) => {
      const x = inner.l + 22 + cw * i + cw / 2;
      body.add(txt(scene, x, y + 106, k, 13, UI.muted, 900).setOrigin(0.5));
      body.add(txt(scene, x, y + 132, v, 19, UI.cream, 900).setOrigin(0.5));
    });
  };

  const show = (s: Step, error?: string) => {
    body.removeAll(true);
    if (s.kind === 'name') {
      paintSteps(1);
      body.add(txt(scene, GAME_W / 2, y0 + 112, 'Cihazından düşmüş bir hesabı adıyla silersin.', 19, UI.cream, 800).setOrigin(0.5, 0));
      body.add(txt(scene, GAME_W / 2, y0 + 142, 'Ad, kayıtlı yazılışıyla (büyük/küçük harf dahil) yazılmalı.', 16, UI.muted, 800).setOrigin(0.5, 0));
      // ad alanı: dokununca yazı kutusu açılır
      const field = new Button(scene, GAME_W / 2, y0 + 222, 460, 64, s.name || 'Oyuncunun adını yaz', () => void askName(s.name), 0x06191b, 21).setIcon(icon('edit'), 22).setHitSize(470, 84);
      body.add(field);
      if (s.error) body.add(txt(scene, GAME_W / 2, y0 + 284, s.error, 17, s.error.endsWith('…') ? UI.muted : UI.redHex, 800, { align: 'center', wordWrap: { width: W - 96 } }).setOrigin(0.5, 0));
      if (s.suggest) {
        const sug = s.suggest;
        body.add(
          new Button(scene, GAME_W / 2, y0 + 340, 360, 54, `Kayıtlı yazılış: ${sug}`, () => void lookup(sug), UI.blue, 18).setHitSize(370, 76),
        );
      }
      body.add(new Button(scene, GAME_W / 2 - 150, bottom, 260, 64, 'Vazgeç', close, UI.slate, 19).setHitSize(270, 88));
      const go = new Button(scene, GAME_W / 2 + 150, bottom, 260, 64, 'Önizle', () => (s.name ? void lookup(s.name) : void askName('')), UI.blue, 19).setHitSize(270, 88);
      body.add(go);
      return;
    }
    if (s.kind === 'preview') {
      paintSteps(2);
      card(s.p, y0 + 102);
      body.add(
        txt(scene, GAME_W / 2, y0 + 276, 'Hesap, ilerlemesi ve arkadaşlıkları kalıcı olarak silinir.\nAd hemen boşa çıkar. Geri alınamaz.', 17, UI.redHex, 800, { align: 'center', lineSpacing: 6 }).setOrigin(0.5, 0),
      );
      if (error) body.add(txt(scene, GAME_W / 2, y0 + 336, error, 16, UI.muted, 800, { align: 'center', wordWrap: { width: W - 96 } }).setOrigin(0.5, 0));
      body.add(new Button(scene, GAME_W / 2 - 150, bottom, 260, 64, '‹ Başka ad', () => show({ kind: 'name', name: s.p.name }), UI.slate, 19).setHitSize(270, 88));
      body.add(new Button(scene, GAME_W / 2 + 150, bottom, 260, 64, 'Silmeye geç ›', () => void confirmRemove(s.p), UI.red, 19).setHitSize(270, 88));
      return;
    }
    paintSteps(4);
    card(s.p, y0 + 102);
    body.add(txt(scene, GAME_W / 2, y0 + 286, `✓ ${s.p.name} silindi · ad boşa çıktı`, 21, UI.greenHex, 900).setOrigin(0.5, 0));
    body.add(txt(scene, GAME_W / 2, y0 + 320, 'İşlem yapımcı kaydına yazıldı (kısa kimlikle).', 16, UI.muted, 800).setOrigin(0.5, 0));
    body.add(new Button(scene, GAME_W / 2, bottom, 260, 64, 'Kapat', close, UI.slate, 19).setHitSize(270, 88));
  };
  show({ kind: 'name', name: '' });
  popIn(scene, c);
  return c;
}
