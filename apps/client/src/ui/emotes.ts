import Phaser from 'phaser';
import { EMOTES } from '@kut/core';
import { Button } from './Button';
import { panel, txt } from './text';
import { UI } from '../layout';
import { profile, saveProfile } from '../profile';
import { dur, EASE } from './tokens';
import { sfx } from '../sfx';
import { MAX_FAVS, toggleFav, visibleFavs } from './favori';
import { WINTER_SHORT, winterImage } from './kisCiz';
import { ikiSatir, oyuncununSozleri, sozSekmeleri, sozSutunu } from '../passSoz';
import { TRAY_ART_IDS, emoteArt, makeEmote, type EmoteArt } from './emoteArt';
import { sekmeDokun } from './sekmeDokun';

/** Masada hazır ifadeler (§54 K9): Ayarlar'daki "İfadeler" kapalıysa düğme gizlenir, gelenler gösterilmez. */
export function emotesOn(): boolean {
  return profile().showEmotes !== false;
}

/** İfade balonu rengi: krem (oyun olaylarının renkli balonlarından ayrılır). */
export const EMOTE_BUBBLE = 0xfff8ea;

/**
 * Tepsi yeri: masa keçesinin içinde, koltuk kartlarının arasında (sağ kenar 1120). Üstteki atılan taş yığınına
 * (y ≤ 78) ve ekran kenarına binmez. En uzun hâli de 434'te biter: altındaki durum yazısı ("Sıra sende", süre;
 * üst kenarı ≈453) ve ıstaka hep görünür. Karartma yok (§62, §52 ilkesi). İki sekmede de yer ve genişlik aynı.
 */
const TRAY = { x: 156, y: 82, w: 964, pad: 24 };
const EDGE = 24;
const GAP = 8;
const INNER = TRAY.w - 2 * EDGE;
/** Favori satırı (en üstte, iki sekmede aynı): 5 eş yuva. */
const FAV_H = 58;
const FAV_W = (INNER - (MAX_FAVS - 1) * GAP) / MAX_FAVS;
/** Sekme düğmeleri (İfadeler · Sözler, sözler sığmazsa Pass sözleri); açık kalan sekme bir sonraki açılışta da gelir. */
const TAB = { w: 150, h: 46 };
let lastTab: 'ifade' | 'soz' | 'pass' = 'ifade';
/** Sözler: üç satır; sütun sayısı `sozSutunu`. */
const SAY_H = 56;
const sayW = (n: number) => (INNER - (sozSutunu(n) - 1) * GAP) / sozSutunu(n);

interface Cell {
  id: string;
  art: EmoteArt | null;
  /** Söz; ya da çizimi olmayan (yeni ay) pass tepkisinin emojisi. */
  text: string;
  say: boolean;
}

/** Altın yıldız (favori düğmesi) ve köşe rozetleri: dolu = favoride, boş = değil. Bir kez çizilir. */
function starTexture(scene: Phaser.Scene, kind: 'dugme' | 'dolu' | 'bos'): string {
  const key = `fav-${kind}`;
  if (scene.textures.exists(key)) return key;
  const S = 96;
  const t = scene.textures.createCanvas(key, S, S)!;
  const x = t.getContext();
  if (kind !== 'dugme') {
    x.fillStyle = '#06191b';
    x.beginPath();
    x.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2);
    x.fill();
  }
  const R = kind === 'dugme' ? 44 : 31;
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 ? R * 0.48 : R;
    x.lineTo(S / 2 + Math.cos(a) * r, S / 2 + 2 + Math.sin(a) * r);
  }
  x.closePath();
  x.lineJoin = 'round';
  x.lineWidth = kind === 'dugme' ? 6 : 7;
  x.strokeStyle = kind === 'bos' ? '#b9d2d0' : UI.goldHex;
  x.fillStyle = UI.goldHex;
  if (kind !== 'bos') x.fill();
  x.stroke();
  t.refresh();
  return key;
}

/**
 * İfade tepsisi (K22, K13): en üstte favoriler (varsa), altında iki sekme. İfadeler: çizimli emote hücreleri
 * (taşçık + adı) ve sahibinin Pass tepkileri; 9'a kadar tek sıra, fazlası iki sıra. Sözler: 16 hazır söz
 * (emojisiz). Favoriden, ifadeden ya da sözden seçince ya da dışına dokununca kapanır.
 * "Favoriler" düğmesi düzenlemeyi açar: dokunmak favoriye ekler / çıkarır, masaya bir şey GİTMEZ ve tepsi
 * kapanmaz; "Bitti" ya da dışına dokunmak düzenlemeyi bitirir.
 * waitMs > 0 ise (10 sn'de 3 doldu) düğmeler soluk ve kalan süre yazılır; seçim yapılmaz (düzenleme yapılır).
 */
export function openEmoteTray(scene: Phaser.Scene, onPick: (id: string) => void, waitMs: () => number): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0).setDepth(3200);
  // dışına dokunmak kapatır (karartmasız, şeffaf alan)
  const outside = scene.add.zone(0, 0, 1280, 720).setOrigin(0).setInteractive();
  let down = false;
  outside.on('pointerdown', () => (down = true));
  outside.on('pointerup', () => {
    if (!down) return;
    down = false;
    if (edit) setEdit(false);
    else close();
  });
  c.add(outside);
  const known = new Set(EMOTES.map((e) => e.id));
  // §72 B: pass'te kazanılan ay tepkileri yalnız sahibinde (eşya "emote-<id>")
  const owned = profile().ownedThemes;
  const cells: Cell[] = [
    ...TRAY_ART_IDS.filter((id) => known.has(id)).map((id) => ({ id, art: emoteArt(id), text: '', say: false })),
    ...EMOTES.filter((e) => e.pass && e.kind === 'emoji' && owned.includes(`emote-${e.id}`)).map((e) => ({ id: e.id, art: null, text: e.text, say: false })),
  ];
  // herkesin sözleri, sonda Pass'te kazanılanlar (Selam, Tebrikler ve Eyvah! iki sekmede de var; kimlik aynı, seçilince taşçık oynar)
  const says: Cell[] = oyuncununSozleri(owned).map((e) => ({ id: e.id, art: null, text: e.text, say: true }));
  const sekme = sozSekmeleri(says);
  if (lastTab === 'pass' && !sekme.pass.length) lastTab = 'soz';
  // iki sekmede de olan kimlik favoride çizimiyle görünür
  const byId = new Map([...says, ...cells].map((e) => [e.id, e]));
  const usable = new Set(byId.keys());

  let edit = false;
  let fullUntil = 0;
  let body: Phaser.GameObjects.Container | null = null;
  /** Soluklaşanlar (bekleme süresinde). */
  let dim: { setAlpha(v: number): unknown }[] = [];
  /** Köşe yıldızları: favori çerçevelerinin üstünde kalsın diye en son eklenir. */
  let stars: Phaser.GameObjects.Image[] = [];
  let hint: Phaser.GameObjects.Text | null = null;
  let warn: Phaser.GameObjects.Container | null = null;
  // çizimin taşan süsleri (Şaşırma ışığı, Alkış konfetisi) hücrenin içinde kalsın: hücre biçiminde maske
  const shape = scene.make.graphics({}, false);
  const mask = shape.createGeometryMask();
  c.once('destroy', () => {
    mask.destroy();
    shape.destroy();
  });

  const pick = (id: string) => {
    if (edit) {
      const r = toggleFav(profile().favEmotes, id, usable);
      if (r.full) {
        sfx.error();
        fullUntil = scene.time.now + 1800;
        return paint();
      }
      fullUntil = 0;
      profile().favEmotes = r.list;
      saveProfile();
      return render();
    }
    if (waitMs() > 0) return void sfx.error();
    sfx.select();
    onPick(id);
    close();
  };
  function setEdit(on: boolean) {
    edit = on;
    fullUntil = 0;
    render();
  }

  /** Bir yuva: düğme + çizim ya da söz; düzenlemede köşesinde yıldız. big: adı yazılı büyük hücre. */
  const slot = (e: Cell, cx: number, cy: number, w: number, h: number, big: boolean, fav: boolean) => {
    const fs = e.say ? fontFor(scene, e.text, w - 16) : 18;
    // en küçük boyda da sığmayan söz iki satıra bölünür (düğmenin kendi yazısı tek satırlık)
    const bol = fs === null;
    const b = new Button(scene, cx, cy, w, h, e.say && !bol ? e.text : '', () => pick(e.id), UI.slate, fs ?? 18);
    b.setHitSize(w + GAP, h + GAP);
    body!.add(b);
    dim.push(b);
    const add = (o: Phaser.GameObjects.GameObject) => {
      body!.add(o);
      dim.push(o as unknown as { setAlpha(v: number): unknown });
    };
    if (bol) add(txt(scene, cx, cy - 2, ikiSatir(e.text), 15, '#ffffff', 900).setOrigin(0.5).setAlign('center').setLineSpacing(-2).setStroke('#123f43', 3));
    if (!e.say) {
      const k = h / 92;
      if (e.art) {
        // taşçık durgun bir karede, adı altta; dokunuşu düğme alır (çizim etkileşimsiz)
        shape.fillStyle(0xffffff, 1);
        shape.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 14);
        add(makeEmote(scene, e.art, cx, cy - (big ? 8 : 2) * k, (big ? 0.72 : 0.95) * k, { t: e.art.trayT ?? 0.3, word: false }).setMask(mask));
      } else {
        // Küt Pass ay tepkileri (K13): çizim; çizimi olmayan (yeni ay) emojisiyle
        const ph = (big ? 68 : 84) * k;
        add(winterImage(scene, e.id, cx, cy - (big ? 8 : 2) * k, ph) ?? txt(scene, cx, cy - 4 * k, e.text, Math.round(30 * k), '#ffffff', 900).setOrigin(0.5));
      }
      // adı: pass tepkisinde altın
      if (big) add(txt(scene, cx, cy + 37 * k, e.art ? e.art.name : (WINTER_SHORT[e.id] ?? 'Pass'), 14, e.art ? UI.cream : UI.goldHex, 900).setOrigin(0.5));
    }
    if (!edit) return;
    // sözde ve favori satırında yıldız tam köşede: sözün son harfine binmez
    const [dx, dy, boy] = big && !e.say ? [12, 10, 28] : [6, 4, 24];
    stars.push(scene.add.image(cx + w / 2 - dx, cy - h / 2 + dy, starTexture(scene, fav ? 'dolu' : 'bos')).setDisplaySize(boy, boy));
  };

  function render() {
    body?.destroy();
    shape.clear();
    dim = [];
    stars = [];
    body = scene.add.container(0, 0);
    c.add(body);
    const favs = visibleFavs(profile().favEmotes, usable);
    const left = TRAY.x + EDGE;
    const right = TRAY.x + TRAY.w - EDGE;
    const favRow = edit || favs.length > 0;
    const tabY = TRAY.y + TRAY.pad + (favRow ? FAV_H + GAP : 0);
    const top = tabY + TAB.h + GAP;
    const soz = lastTab !== 'ifade';
    const list = lastTab === 'ifade' ? cells : sekme[lastTab];
    const one = !soz && list.length <= 9;
    const cols = soz ? sozSutunu(list.length) : one ? 9 : Math.max(6, Math.ceil(list.length / 2));
    const w = soz ? sayW(list.length) : (INNER - (cols - 1) * GAP) / cols;
    const h = soz ? SAY_H : one ? 96 : 88;
    const rows = Math.ceil(list.length / cols);
    const H = top - TRAY.y + rows * (h + GAP) - GAP + EDGE;
    const g = scene.add.graphics();
    panel(g, TRAY.x, TRAY.y, TRAY.w, H, 20, UI.panel, 0.98, UI.stroke, 1);
    // tepsinin kendisine dokunmak kapatmaz
    body.add([g, scene.add.zone(TRAY.x, TRAY.y, TRAY.w, H).setOrigin(0).setInteractive()]);

    if (favRow) {
      const fy = TRAY.y + TRAY.pad + FAV_H / 2;
      const rim = scene.add.graphics();
      const empty = scene.add.graphics();
      body.add(empty);
      for (let i = 0; i < MAX_FAVS; i++) {
        const cx = left + FAV_W / 2 + i * (FAV_W + GAP);
        if (i < favs.length) {
          slot(byId.get(favs[i])!, cx, fy, FAV_W, FAV_H, false, true);
          rim.lineStyle(2, UI.gold, 0.9).strokeRoundedRect(cx - FAV_W / 2, fy - FAV_H / 2, FAV_W, FAV_H, 18);
        } else if (edit) {
          empty.fillStyle(0x06191b, 0.35).fillRoundedRect(cx - FAV_W / 2, fy - FAV_H / 2, FAV_W, FAV_H, 18);
          empty.lineStyle(2, 0x6f9a9c, 0.9).strokeRoundedRect(cx - FAV_W / 2, fy - FAV_H / 2, FAV_W, FAV_H, 18);
          body.add(txt(scene, cx, fy, 'boş', 15, '#b9d2d0', 800).setOrigin(0.5));
        }
      }
      body.add(rim);
    }

    const tabs = sekme.pass.length ? (['ifade', 'soz', 'pass'] as const) : (['ifade', 'soz'] as const);
    tabs.forEach((t, i) => {
      const b = new Button(scene, left + TAB.w / 2 + i * (TAB.w + GAP), tabY + TAB.h / 2, TAB.w, TAB.h, t === 'ifade' ? 'İfadeler' : t === 'soz' ? 'Sözler' : 'Pass sözleri', () => {
        lastTab = t;
        render();
      }, UI.slate, 18);
      b.setSelected(t === lastTab, UI.slate);
      const d = sekmeDokun(TAB.w, TAB.h, GAP, favRow ? GAP / 2 : TRAY.pad);
      b.setHitSize(d.w, d.h, d.dy);
      body!.add(b);
    });
    const bw = edit ? 130 : 164;
    const fb = new Button(scene, right - bw / 2, tabY + TAB.h / 2, bw, TAB.h, edit ? 'Bitti' : 'Favoriler', () => setEdit(!edit), edit ? UI.green : UI.slate, 18);
    if (!edit) fb.setIcon(starTexture(scene, 'dugme'), 22);
    const fd = sekmeDokun(bw, TAB.h, GAP, favRow ? GAP / 2 : TRAY.pad);
    fb.setHitSize(fd.w, fd.h, fd.dy);
    body.add(fb);
    // sekmelerle düğmenin arası: bekleme süresi, düzenleme yönergesi ya da "En fazla 5 favori"
    const hx = left + tabs.length * (TAB.w + GAP) + 10;
    hint = txt(scene, hx, tabY + TAB.h / 2, '', 17, UI.cream, 800).setOrigin(0, 0.5);
    const wt = txt(scene, 0, 0, `En fazla ${MAX_FAVS} favori`, 18, '#ffffff', 900).setOrigin(0.5);
    const wg = scene.add.graphics();
    const ww = wt.width + 48;
    wg.fillStyle(0x06191b, 1).fillRoundedRect(-ww / 2, -20, ww, 40, 20);
    wg.lineStyle(2, 0xe8743b, 1).strokeRoundedRect(-ww / 2, -20, ww, 40, 20);
    warn = scene.add.container(hx + ww / 2, tabY + TAB.h / 2, [wg, wt]);
    body.add([hint, warn]);

    list.forEach((e, i) => slot(e, left + w / 2 + (i % cols) * (w + GAP), top + h / 2 + Math.floor(i / cols) * (h + GAP), w, h, true, favs.includes(e.id)));
    body.add(stars);
    paint(favs.length);
  }

  let count = 0;
  function paint(n = count) {
    count = n;
    const wait = edit ? 0 : waitMs();
    dim.forEach((o) => o.setAlpha(wait > 0 ? 0.5 : 1));
    const full = edit && scene.time.now < fullUntil;
    warn?.setVisible(full);
    hint?.setVisible(!full).setColor(edit ? UI.cream : UI.goldHex);
    hint?.setText(edit ? `Favorine dokun · ${count}/${MAX_FAVS}` : wait > 0 ? `${Math.ceil(wait / 1000)} sn bekle` : '');
  }
  render();
  const tick = scene.time.addEvent({ delay: 250, loop: true, callback: () => paint() });
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: dur(140), ease: EASE.out });
  function close() {
    if (!c.active || c.getData('closing')) return;
    c.setData('closing', true);
    tick.remove();
    scene.tweens.add({ targets: c, alpha: 0, duration: dur(120), onComplete: () => c.destroy() });
  }
  c.setData('close', close);
  return c;
}

/** Söz düğmesinin yazı boyu: 18'den başlar, sığana kadar küçülür (en az 14; kısaltma yok). 14'te de sığmıyorsa null. */
function fontFor(scene: Phaser.Scene, text: string, maxW: number): number | null {
  const t = txt(scene, 0, 0, text, 18, '#ffffff', 900).setStroke('#000000', 4);
  let fs = 18;
  while (t.width > maxW && fs > 14) t.setFontSize(--fs);
  const sigdi = t.width <= maxW;
  t.destroy();
  return sigdi ? fs : null;
}
