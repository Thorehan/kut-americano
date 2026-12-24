import type Phaser from 'phaser';
import type { DestekTur } from '@kut/core';
import { UI } from '../layout';
import { mesajGonder, yeniAnahtar } from '../net/destek';
import { sfx } from '../sfx';
import { GIZLILIK_URL } from '../gizlilik';
import { type FormHata, MESAJ_MAX, SIL_NOT, TURLER, VERI_NOT, anahtarci, formHal, sayac, turOf } from './destekPlan';
import { alan, cip, dugme, kutu, pencere, yaz } from './destekOrtak';
import { icon } from './icons';
import { showNotice } from './notice';
import { onTap, txt } from './text';
import { uzunYazi } from './uzunYazi';

/** Yazılan gönderilene kadar durur: pencere kapanıp açılınca kaldığı yerden sürer (yalnız bellekte). */
let taslak: { tur: DestekTur | null; text: string } = { tur: null, text: '' };
let anahtar = anahtarci(yeniAnahtar);

const W = 912;
const PAD = 30;
const LINK = '#8fd6ff';
const SINIR_BEKLE_MS = 30_000;

/** YAPIMCIYA YAZ (Ayarlar › Yardım): konu, metin, gönder. Yanıt oyuncunun Posta kutusuna düşer. `hesabiSil`: silme onayını açar. */
export function openDestekForm(s: Phaser.Scene, hesabiSil: () => void) {
  let hata: FormHata | null = null;
  let busy = false;
  const p = pencere(s, 1100);

  const gonder = async () => {
    const { tur } = taslak;
    const text = taslak.text.trim();
    if (busy || !tur || !text) return;
    busy = true;
    hata = null;
    render();
    const r = await mesajGonder(tur, text, anahtar(`${tur}:${text}`));
    busy = false;
    if (r.ok) {
      taslak = { tur: null, text: '' };
      anahtar = anahtarci(yeniAnahtar);
      if (!s.sys.isActive()) return;
      if (!p.alive()) return showNotice(s, 'success', 'Mesajın ulaştı. Yanıt gelirse Posta kutuna düşer.');
      p.close();
      sfx.select();
      return ulasti(s);
    }
    const h: FormHata = { message: r.message, status: r.status };
    hata = h;
    // sınır kısa süreli de olabilir (aynı ağdan çok istek): düğme bir süre sonra yeniden açılır
    if (r.status === 429)
      s.time.delayedCall(SINIR_BEKLE_MS, () => {
        if (hata !== h) return;
        hata = { message: h.message };
        if (p.alive()) render();
      });
    if (p.alive()) render();
    else if (s.sys.isActive()) showNotice(s, 'warn', 'Mesajın gönderilemedi. Yazdıkların formda duruyor.');
  };

  const yazdir = async () => {
    if (busy) return;
    const was = taslak.text;
    const v = await uzunYazi(s, { baslik: taslak.tur ? turOf(taslak.tur).ad : 'Mesajın', value: was, max: MESAJ_MAX });
    if (v === was) return;
    taslak.text = v.trim() ? v : '';
    hata = null;
    render();
  };

  const render = () => {
    const veri = taslak.tur === 'veri';
    const h = veri ? 664 : 604;
    p.ciz(W, h, 'YAPIMCIYA YAZ', (c, x0, y0) => {
      const x = x0 + PAD;
      const w = W - 2 * PAD;
      let cx = x;
      for (const t of TURLER) {
        cip(s, c, cx + t.w / 2, y0 + 84, t.w, 68, t.ad, taslak.tur === t.tur, () => {
          if (busy || taslak.tur === t.tur) return;
          sfx.select();
          taslak.tur = t.tur;
          hata = null;
          render();
        }, t.ic);
        cx += t.w + 10;
      }
      let ty = y0 + 136;
      if (veri) {
        const not = (y: number, t: string, en: number) => txt(s, x + 4, y, t, 22, UI.cream, 800, { wordWrap: { width: en }, lineSpacing: 3 });
        c.add(not(ty + 38, SIL_NOT, w - 252).setOrigin(0, 0.5));
        dugme(s, c, x + w - 110, ty + 38, 220, 76, 'Hesabı sil', () => {
          if (busy) return;
          p.close();
          hesabiSil();
        }, UI.red, 25);
        ty += 88;
        const n = not(ty, VERI_NOT, w - 8);
        c.add(n);
        ty = Math.round(ty + n.height + 14);
      }
      const by = y0 + h - 244;
      alan(s, c, x, ty, w, by - 18 - ty, { text: taslak.text, placeholder: taslak.tur ? 'Buraya yaz.' : 'Konuyu seç, sonra buraya yaz.', sayac: sayac(taslak.text, MESAJ_MAX), yaz: true, run: () => void yazdir() });
      const g = s.add.graphics();
      c.add(g);
      kutu(g, x, by, w, 96, 0x0a2023);
      yaz(s, c, x + 24, by + 30, 'Parolanı ya da telefon numaranı yazma.', 25, UI.goldHex);
      yaz(s, c, x + 24, by + 66, 'Oyunun sürümü ve cihaz türü de gider.', 22, UI.muted, 0, 800);
      const l = yaz(s, c, x + w - 24, by + 48, 'Gizlilik metni ›', 24, LINK, 1);
      const lz = s.add.zone(l.x - l.width / 2, l.y, l.width + 32, 92).setInteractive({ useHandCursor: true });
      onTap(lz, () => void window.open(GIZLILIK_URL, '_blank', 'noopener'));
      c.add(lz);

      const hal = formHal(taslak.tur, taslak.text, hata, busy);
      const my = y0 + h - 84;
      if (hal.uyari) {
        kutu(g, x, my - 40, 520, 84, 0x4a3410, 16, UI.gold, 2);
        const u = txt(s, x + 24, my + 2, hal.uyari, 23, UI.goldHex, 900, { wordWrap: { width: 476 }, lineSpacing: 2 }).setOrigin(0, 0.5);
        while (u.height > 72 && parseInt(String(u.style.fontSize)) > 18) u.setFontSize(parseInt(String(u.style.fontSize)) - 1);
        c.add(u);
      } else yaz(s, c, x + 4, my + 4, 'Yanıt gelirse Posta kutuna düşer.', 23, UI.cream, 0, 800);
      dugme(s, c, x + w - 150, my, 300, 80, hal.dugme, () => void gonder(), UI.green, 28).setEnabled(hal.acik);
    });
  };
  render();
}

function ulasti(s: Phaser.Scene) {
  const p = pencere(s, 1100);
  p.ciz(720, 380, 'MESAJIN ULAŞTI', (c, x, y) => {
    const g = s.add.graphics();
    g.fillStyle(0x06191b, 1).fillCircle(x + 360, y + 100, 44);
    g.fillStyle(0x2e9a5c, 1).fillCircle(x + 360, y + 100, 42);
    c.add([g, s.add.image(x + 360, y + 100, icon('check')).setDisplaySize(50, 50)]);
    yaz(s, c, x + 360, y + 180, 'Teşekkürler, okuyacağız.', 30, '#ffffff', 0.5);
    yaz(s, c, x + 360, y + 222, 'Yanıt gelirse Posta kutuna düşer.', 24, UI.cream, 0.5, 800);
    dugme(s, c, x + 360, y + 310, 300, 76, 'Tamam', p.close, UI.green, 27);
  });
}
