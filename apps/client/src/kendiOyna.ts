import type Phaser from 'phaser';
import { type Action, type Game, decideBotAction } from '@kut/core';
import type { TableData } from './scenes/MenuScene';

/**
 * Cihaz testi: oyun bir Botlarla Oyna Kısa oyununu baştan sona kendisi oynar, durumu `window.__kutOyna`ya yazar.
 * YALNIZ `VITE_KENDI_OYNA` ile yapılan deneme derlemesinde bulunur (main.ts'teki tek satır); yayın derlemelerine bu dosya
 * hiç girmez (test/kendiOyna.test.ts). Hamleler oyuncunun yolundan (`humanAct`), pencereler kendi düğmelerinden geçer.
 */
interface Durum {
  surum: 1;
  durum: 'basliyor' | 'oynuyor' | 'bitti' | 'hata';
  asama: string;
  /** Biten el · oyundaki el · oyunda yapılan bütün hamleler (botlar dahil). */
  el: number;
  toplamEl: number;
  hamle: number;
  hatalar: string[];
}

/** Masa sahnesinin kullanılan yanı (üyeleri özeldir). */
interface Masa extends Phaser.Scene {
  ctrl?: { game: Game; testFast?: boolean };
  overlayKind: string;
  dealBusy: boolean;
  humanAct(a: Action): boolean;
}

const ADIM_MS = 250;
/** Hamleden, açılan pencereden ve sonuç ekranından önceki bekleme: ekran görülsün. */
const HAMLE_MS = 600;
const PENCERE_MS = 2500;
const SONUC_MS = 3500;
/** Menüde bu kadar pencere çıkmazsa masaya geçilir. */
const MENU_SAKIN_MS = 3000;
/** Beklenen şey bu sürede olmazsa hata yazılır. */
const GEC_MS = 20_000;
const MENU_EN_COK_MS = 90_000;

/** Sunucuya ulaşılamaması hata değildir: deneme derlemesinin sunucu adresi bilerek çözülmez. */
const AG = /failed to fetch|networkerror|network error|load failed|err_name|err_internet|websocket/i;

type Oge = Phaser.GameObjects.GameObject & { list?: Oge[]; label?: { text?: string }; isEnabled?: boolean };

/** Ekrandaki düğme, yazısıyla. */
function dugme(s: Phaser.Scene, yazi: string): Oge | null {
  const ara = (l: Oge[]): Oge | null => {
    for (const o of l) {
      if (!o.active) continue;
      if (o.label?.text === yazi && o.isEnabled) return o;
      const ic = o.list && ara(o.list);
      if (ic) return ic;
    }
    return null;
  };
  return ara(s.children.list as Oge[]);
}

/** Usta'nın karşılaması ya da ipucu balonu açıksa onu kapatan iş. */
const ustaKapat = (s: Phaser.Scene): (() => void) | null => {
  const c = s.children.list.find((o) => o.active && !o.getData('closing') && o.getData('ustaKapat'));
  return c ? (c.getData('ustaKapat') as () => void) : null;
};

export function basla(game: Phaser.Game): void {
  const d: Durum = { surum: 1, durum: 'basliyor', asama: 'aciliyor', el: 0, toplamEl: 0, hamle: 0, hatalar: [] };
  (window as unknown as { __kutOyna: Durum }).__kutOyna = d;
  const hata = (m: string) => {
    if (d.hatalar.length < 20) d.hatalar.push(m.slice(0, 300));
  };
  const sayfaHatasi = (x: unknown, yer = '') => {
    const m = x instanceof Error ? `${x.name}: ${x.message}` : String(x);
    if (!AG.test(m)) hata(m + yer);
  };
  window.addEventListener('error', (e) => sayfaHatasi(e.error ?? e.message, e.lineno ? ` (${e.lineno}:${e.colno})` : ''));
  window.addEventListener('unhandledrejection', (e) => sayfaHatasi(e.reason));

  const ilk = Date.now();
  /** Aynı şey ne zamandır bekleniyor: ad değişince baştan başlar. */
  let beklenen = '';
  let beklenenAn = ilk;
  const suredir = (ad: string) => {
    if (ad !== beklenen) {
      beklenen = ad;
      beklenenAn = Date.now();
    }
    return Date.now() - beklenenAn;
  };
  const bas = (b: Oge) => {
    beklenen = '';
    b.emit('pointerdown');
    b.emit('pointerup');
  };
  const dur = (sonuc: 'bitti' | 'hata', neden?: string) => {
    if (neden) hata(neden);
    d.durum = sonuc;
    clearInterval(saat);
  };

  let masaAcildi = 0;
  let oyun: Game | null = null;

  /** Oyunun her hamlesi sayılır, reddedilen hamle (botlarınki de) hatalara yazılır. */
  const izle = (g: Game) => {
    oyun = g;
    const asil = g.act.bind(g);
    g.act = (koltuk, a) => {
      const evre = g.state.phase;
      const r = asil(koltuk, a);
      if (r.ok) d.hamle++;
      else hata(`Hamle reddedildi: koltuk ${koltuk}, ${a.type}, ${evre}, el ${g.state.history.length + 1}: ${r.error}`);
      return r;
    };
  };

  function menuAdimi() {
    if (masaAcildi) {
      if (oyun) return dur('hata', 'Masa oyun bitmeden kapandı');
      if (Date.now() - masaAcildi > GEC_MS) dur('hata', 'Masa açılmadı');
      return;
    }
    if (Date.now() - ilk > MENU_EN_COK_MS) return dur('hata', `Menü geçilemedi: ${d.asama}`);
    if (!game.scene.isActive('menu')) return;
    const menu = game.scene.getScene('menu');
    const gizlilik = dugme(menu, 'Okudum, devam');
    const usta = gizlilik ? null : ustaKapat(menu);
    if (gizlilik || usta) {
      d.asama = gizlilik ? 'gizlilik' : 'karsilama';
      if (suredir(d.asama) < PENCERE_MS) return;
      if (gizlilik) bas(gizlilik);
      else {
        beklenen = '';
        usta!();
      }
      return;
    }
    d.asama = 'menu';
    if (suredir('menu') < MENU_SAKIN_MS) return;
    masaAcildi = Date.now();
    menu.scene.start('table', { mode: 'solo', length: 'short' } satisfies TableData);
  }

  function elSonu(m: Masa, g: Game) {
    const son = g.state.phase === 'gameOver';
    if (m.overlayKind === 'final') {
      d.asama = 'sonuc';
      // okey ödül kartı da aynı türdedir: Sonuçlar'ın kendisi "Tablo" düğmesinden bilinir
      if (dugme(m, 'Tablo')) {
        if (suredir('sonuc') >= SONUC_MS) dur('bitti');
      } else if (suredir('odul') > GEC_MS) dur('hata', 'Sonuçlar ekranı açılmadı');
      return;
    }
    d.asama = 'elSonu';
    const b = m.overlayKind === 'round' ? dugme(m, son ? 'Sonuçlar' : 'Sonraki El') : null;
    if (b) {
      if (suredir(`el ${d.el}`) >= PENCERE_MS) bas(b);
    } else if (suredir(`pencere ${d.el}`) > GEC_MS) {
      if (son) return dur('hata', 'Oyun sonu penceresi açılmadı');
      hata(`El sonu penceresi açılmadı: el ${d.el}`);
      beklenen = '';
      m.humanAct({ type: 'nextRound' });
    }
  }

  function masaAdimi(m: Masa) {
    const g = m.ctrl!.game;
    if (g !== oyun) {
      izle(g);
      m.ctrl!.testFast = true;
    }
    const s = g.state;
    d.durum = 'oynuyor';
    d.el = s.history.length;
    d.toplamEl = s.lastRound - s.firstRound + 1;
    if (s.phase === 'roundOver' || s.phase === 'gameOver') return elSonu(m, g);
    d.asama = 'masa';
    const istek = s.phase === 'claim';
    const benim = istek ? s.claim!.queue[0] === 0 : s.current === 0;
    if (m.dealBusy || !benim) {
      const kapat = ustaKapat(m);
      if (kapat && suredir('ipucu') >= PENCERE_MS) {
        beklenen = '';
        kapat();
      }
      return;
    }
    const gecen = suredir(`hamle ${d.hamle}`);
    if (gecen < HAMLE_MS || (istek && m.overlayKind !== 'claim' && gecen < GEC_MS)) return;
    beklenen = '';
    if (m.humanAct(decideBotAction(g, 0))) return;
    // reddedildi (hatalara yazıldı): botların yedek hamlesi
    const el = s.players[0].hand;
    m.humanAct(istek ? { type: 'claim', want: false } : s.phase === 'draw' ? { type: 'drawDeck' } : { type: 'discard', tileId: (g.legalDiscards(0)[0] ?? el[0]).id });
  }

  const saat = setInterval(() => {
    try {
      const m = game.scene.isActive('table') ? (game.scene.getScene('table') as Masa) : null;
      if (m?.ctrl) masaAdimi(m);
      else menuAdimi();
    } catch (e) {
      sayfaHatasi(e);
      dur('hata');
    }
  }, ADIM_MS);
}
