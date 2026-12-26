/**
 * HTML pencereleri açıkken oyunun girdisini kapatır. Phaser dokunuşları pencere (window) düzeyinde
 * de dinler: telefonda HTML kutusuna dokunmak arkadaki oyun butonlarına da basıyordu.
 * main.ts bu kancayı oyunun girdisine bağlar.
 */
let inputGuard: (open: boolean) => void = () => {};
let openCount = 0;
export function setPromptInputGuard(fn: (open: boolean) => void) {
  inputGuard = fn;
}

/** HTML katmanındaki dokunma/fare olaylarının oyuna (window dinleyicilerine) ulaşmasını engeller. */
export function shield(el: HTMLElement) {
  for (const type of ['touchstart', 'touchend', 'touchmove', 'touchcancel', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'wheel']) {
    el.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  }
  for (const type of ['keydown', 'keyup']) el.addEventListener(type, (e) => e.stopPropagation());
  openCount++;
  inputGuard(true);
}

/** Şu an bir HTML penceresi (şifre, hediye kodu…) açık mı. */
export function promptOpen(): boolean {
  return openCount > 0;
}

export function unshield() {
  openCount = Math.max(0, openCount - 1);
  if (!openCount) inputGuard(false);
}

// K20: pencere oyunun diliyle giydirilir — panel() + header() (ui/text.ts) ve Button FINISHES (ui/Button.ts) değerleri.
export const FONT = 'Nunito,"Segoe UI",Arial,sans-serif';
type Finish = { top: string; bottom: string; lip: string };
export const FIN: Record<'green' | 'slate' | 'red', Finish> = {
  green: { top: '#5fe08a', bottom: '#21a957', lip: '#11743a' },
  slate: { top: '#3d8f94', bottom: '#256a70', lip: '#123f43' },
  red: { top: '#ff8a7a', bottom: '#e8483c', lip: '#a52a22' },
};

/** Oyunun 8 köşeli çini yıldızı, CSS arka planı olarak. */
export function star(color: string, place: string): string {
  let d = '';
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const r = i % 2 === 0 ? 9 : 5.6;
    d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(2) + ' ' + (Math.sin(a) * r).toFixed(2);
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-10 -10 20 20'><path fill='${color}' d='${d}Z'/></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") no-repeat ${place}`;
}

/** Oyun düğmesi: üst-alt degrade, parlaklık bandı, köşe yıldızı, 5 px dudak. */
export function buttonCss(f: Finish, h: number, size: number): string {
  return (
    `height:${h}px;min-width:0;box-sizing:border-box;font:900 ${size}px ${FONT};line-height:${h}px;color:#fff;border:0;border-radius:16px;padding:0 10px;` +
    `background:${star('rgba(255,255,255,0.16)', 'right 10px top 9px / 18px 18px')},linear-gradient(180deg,rgba(255,255,255,.5) 0,rgba(255,255,255,.06) 40%,rgba(255,255,255,0) 41%),linear-gradient(180deg,${f.top},${f.bottom});` +
    `box-shadow:inset 0 0 0 1.2px rgba(255,255,255,.35),0 0 0 2px rgba(10,20,22,.55),0 5px 0 ${f.lip},0 5px 0 2px rgba(10,20,22,.55),0 8px 10px rgba(0,0,0,.4);` +
    `text-shadow:0 2px 0 rgba(0,0,0,.25);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer`
  );
}

/**
 * N41b: etiketin yanlarında kontur payı. Başlık şeridindeki 6 px kontur harfin 3 px dışına taşar; etiket
 * `overflow:hidden` (… kısaltması için) olduğundan ilk ve son harfin dış konturu düz kesiliyordu ("HEDİYE KODU"da
 * H'nin solu, U'nun sağı). Eşit iç pay + aynı kadar eksi kenar: yerleşim ve ortalama değişmez.
 */
const LABEL_INK_PAD = 4;

/** Yazı tek satırlık bir etikete (span) konur; ortalaması kutunun yüzüne göre ölçülüp ayarlanır (centerInk). */
export function label(text: string): HTMLSpanElement {
  const s = document.createElement('span');
  s.textContent = text;
  s.style.cssText =
    `position:relative;display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:top;` +
    `padding:0 ${LABEL_INK_PAD}px;margin:0 -${LABEL_INK_PAD}px`;
  return s;
}

const TR_MARKS: Record<string, string> = { Ç: 'C', Ş: 'S', Ğ: 'G', İ: 'I', Ü: 'U', Ö: 'O', ç: 'c', ş: 's', ğ: 'g', ü: 'u', ö: 'o' };
let measureCtx: CanvasRenderingContext2D | null = null;

/**
 * Yazının görünen mürekkebini taşıyıcının yüzünde (faceTop..faceTop+faceH) dikeyde ve yatayda ortalar.
 * CSS satır kutusu iniş payı da ayırdığı için büyük harfler yukarıda kalıyordu (K20 görüntüsündeki "SON ONAY").
 * Taban çizgisi DOM'dan (sıfır boyutlu işaretle), mürekkep yazı tipinden (measureText) ölçülür;
 * Türkçe harf işaretleri (Ç, Ş, İ…) gövdeyi kaydırmasın diye dikeyde işaretsiz hâliyle hesaplanır.
 * Yatayda harflerin yan boşlukları eşit olmadığı için (T, A, İ…) mürekkep kutusu kaydırılır; kesilen (…) yazıya dokunulmaz.
 */
/**
 * Ortalama ilkesi (istişare, K20 denetimi): yan yana duran kardeş yazılar (düğmeler, çipler) ortak taban çizgisini
 * paylaşır → dikeyde büyük harf yüksekliğine (cap) göre ortalanır; kuyruk (p, y, g) ve Türkçe işaretler sayılmaz.
 * Tek başına duran yazıda (başlık şeridi) mürekkep ortası (ink) geçerli.
 */
export function centerInk(el: HTMLSpanElement, face: HTMLElement, faceTop = 0, faceH = face.clientHeight, mode: 'cap' | 'ink' = 'cap') {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  if (!measureCtx || !el.isConnected) return;
  el.style.top = '0px';
  el.style.left = '0px';
  const cs = getComputedStyle(el);
  measureCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  measureCtx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
  const plain = (el.textContent ?? '').replace(/[ÇŞĞİÜÖçşğüö]/g, (c) => TR_MARKS[c] ?? c);
  const m = measureCtx.measureText(plain);
  const mark = document.createElement('span');
  mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
  el.append(mark);
  const base = mark.getBoundingClientRect().top;
  mark.remove();
  const capH = measureCtx.measureText('H').actualBoundingBoxAscent;
  const inkMid = mode === 'cap' ? base - capH / 2 : base + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2;
  const fr = face.getBoundingClientRect();
  const scale = fr.height / (face.offsetHeight || fr.height || 1); // pencere ölçekliyse (zoom) DOM pikseline çevir
  const want = fr.top + (face.clientTop + faceTop + faceH / 2) * scale;
  el.style.top = `${Math.round(((want - inkMid) / scale) * 2) / 2}px`;
  if (el.scrollWidth > el.clientWidth + 1) return;
  const full = measureCtx.measureText(el.textContent ?? '');
  const er = el.getBoundingClientRect();
  const left = er.left + (er.width - full.width) / 2; // inline-block: içerik genişliği = yazı
  const inkMidX = left + (full.actualBoundingBoxRight - full.actualBoundingBoxLeft) / 2;
  const wantX = fr.left + fr.width / 2;
  el.style.left = `${Math.round(((wantX - inkMidX) / scale) * 2) / 2}px`;
}

/**
 * N41 iç boşluk ilkesi: pencere içindeki her yazı ve denetim kenardan en az 24 px (telefon tuvalinde 16 px);
 * bir yazı satırı pencerenin iç genişliğinin en çok %88'i; tek kelimelik dul satır yok.
 * Dar ekranda (genişlik < 420) yanlar, kısa ekranda (yükseklik < 500, yatay telefon) alt 16 px.
 */
export const PAD_X = 24;
export const PAD_PHONE = 16;
export const LINE_MAX = 0.88;
/** Düğmenin görünen alt kenarı yüzün 7 px altında: 5 px dudak + 2 px koyu hat (buttonCss). */
const LIP = 7;

/**
 * Çok satırlı yazıyı dengeler: satır sayısı değişmeden genişliği en aza indirir (satırlar eşit boya yaklaşır,
 * son satırda tek kelime kalmaz). Eski WebView'larda text-wrap: balance olmadığı için elle (Android 87+).
 */
export function balanceLines(el: HTMLElement, maxW: number) {
  el.style.width = '';
  el.style.maxWidth = `${Math.floor(maxW)}px`;
  const lines = () => lineCount(el);
  const n = lines();
  if (n <= 1) return;
  let lo = Math.floor(maxW / n);
  let hi = Math.floor(maxW);
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    el.style.width = `${mid}px`;
    if (lines() > n) lo = mid + 1;
    else hi = mid;
  }
  el.style.width = `${hi}px`;
}

/** Yazının satır sayısı (kelime kutularının farklı üst kenarları). */
export function lineCount(el: HTMLElement): number {
  const tops = new Set<number>();
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let t = w.nextNode(); t; t = w.nextNode()) {
    const re = /\S+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t.textContent ?? ''))) {
      const r = document.createRange();
      r.setStart(t, m.index);
      r.setEnd(t, m.index + m[0].length);
      const b = r.getClientRects()[0];
      if (b) tops.add(Math.round(b.top));
    }
  }
  return tops.size;
}

/**
 * Telefon klavyesiyle yazı girmek için küçük HTML penceresi (Phaser'da yerleşik metin kutusu yok).
 * Tuvalin üstünde ortalanır; Tamam/Enter ile değeri, İptal/Esc ile null döner.
 * Açıkken oyunun girdisi kapalıdır (arkadaki butonlara basılmaz).
 * Görünüm oyunun pencere diliyle aynı (K20): turkuaz panel, safran başlık şeridi, dudaklı düğmeler, oluk giriş.
 */
export function promptText(opts: {
  title: string;
  value?: string;
  placeholder?: string;
  maxLength?: number;
  upper?: boolean;
  okLabel?: string;
  /** Başlığın altında küçük açıklama (ör. bedeli). */
  note?: string;
  /** Şifre alanı (yazılanlar gizli). */
  password?: boolean;
  /** Geri alınamaz eylem (hesap silme): ana düğme kırmızı. */
  danger?: boolean;
  /**
   * Canlı denetim (§61 oyun adı): yazma durunca (500 ms) çağrılır. Sonuç kutunun altında yazar;
   * ok değilse Tamam kapalıdır ve öneriler düğme olarak çıkar (dokununca kutuya yazılır).
   * muted: kırmızı değil soluk yazı (ör. "şu anki adın").
   */
  check?: (v: string) => Promise<{ ok: boolean; text?: string; suggestions?: string[]; muted?: boolean }>;
  /** Düğmelerin altında küçük kural satırı. */
  foot?: string;
  /** Pencereyi dışarıdan iptal eden işlev (Android geri tuşu). */
  iptal?: (kapat: () => void) => void;
}): Promise<string | null> {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    // üst boşluk 26 px: klavye açıkken (görünen yükseklik ~190 px) kaydırılınca başlık şeridi kesilmesin
    wrap.style.cssText = `position:fixed;inset:0;z-index:50;display:flex;overflow-y:auto;background:rgba(0,0,0,.6);padding:26px 0 12px;box-sizing:border-box;font-family:${FONT}`;
    const box = document.createElement('form');
    // N41: yanlar 24 px (dar ekranda 16); alt boşluk son öğenin görünen kenarından (düğmede dudak dahil) 24 px (kısa ekranda 16)
    const padX = innerWidth < 420 ? PAD_PHONE : PAD_X;
    const padB0 = innerHeight < 500 ? PAD_PHONE : PAD_X;
    const padB = opts.foot ? padB0 : padB0 + LIP - 6; // düğme satırının 6 px alt payı zaten var
    // panel(): koyu dış hat + turkuaz kenar + üst ışık bandı + köşe yıldızları
    box.style.cssText =
      `position:relative;margin:auto;box-sizing:border-box;width:min(${opts.check ? 420 : 360}px,86vw);padding:${opts.check ? 32 : 36}px ${padX}px ${padB}px;color:#fff4dc;` +
      `background:${star('rgba(76,192,178,.55)', 'left 10px top 10px / 11px 11px')},${star('rgba(76,192,178,.55)', 'right 10px top 10px / 11px 11px')},linear-gradient(180deg,rgba(255,255,255,.06) 0,rgba(255,255,255,.06) 30%,rgba(255,255,255,0) 30%),#113a3f;` +
      'border:2.5px solid #4cc0b2;border-radius:20px;box-shadow:0 0 0 3px #06191b,0 9px 0 rgba(0,0,0,.32),0 14px 30px rgba(0,0,0,.45)';
    // canlı denetimli pencere telefonda (yatay, 375 px) sığsın: daha az boşluk; yine de taşarsa kaydırılır
    // header(): safran şerit panelin üst kenarına oturur; yüz 38 px + 6 px dudak, iki ucunda beyaz yıldız
    const h = document.createElement('div');
    const hText = label(opts.title.toLocaleUpperCase('tr'));
    h.append(hText);
    h.style.cssText =
      'position:absolute;left:50%;top:0;transform:translate(-50%,-50%);min-width:200px;max-width:calc(100% - 24px);height:44px;padding:0 54px;box-sizing:border-box;' +
      `font:900 22px ${FONT};line-height:38px;color:#fff;-webkit-text-stroke:6px #7a4a00;paint-order:stroke fill;text-align:center;letter-spacing:.3px;white-space:nowrap;border-radius:20px;` +
      `background:${star('rgba(255,255,255,.8)', 'left 15px top 12px / 14px 14px')},${star('rgba(255,255,255,.8)', 'right 15px top 12px / 14px 14px')},linear-gradient(180deg,rgba(255,255,255,.35) 0,rgba(255,255,255,.35) 30%,rgba(255,255,255,0) 31%),linear-gradient(180deg,#ffc845 0,#ffc845 38px,#bd6d06 38px);` +
      'box-shadow:0 0 0 2px #06191b';
    const input = document.createElement('input');
    input.value = opts.value ?? '';
    input.placeholder = opts.placeholder ?? '';
    input.maxLength = opts.maxLength ?? 16;
    input.autocomplete = 'off';
    if (opts.password) input.type = 'password';
    input.spellcheck = false;
    if (opts.upper) {
      input.autocapitalize = 'characters';
      input.style.textTransform = 'uppercase';
      // kısa oda kodu geniş aralıklı; uzun kodlar (hediye kodu) kutuya sığsın
      input.style.letterSpacing = (opts.maxLength ?? 16) > 8 ? '1px' : '6px';
      input.style.textAlign = 'center';
    }
    // oyundaki oluk: koyu iç, ince turkuaz kenar, krem yazı, altın imleç
    input.style.cssText +=
      `;width:100%;height:52px;box-sizing:border-box;font:800 22px ${FONT};padding:0 12px;border-radius:14px;border:2px solid #2a6a70;background:#06191b;box-shadow:inset 0 3px 0 rgba(0,0,0,.45);color:#fff4dc;caret-color:#ffc845;outline:none`;
    const row = document.createElement('div');
    row.style.cssText = `display:flex;gap:14px;margin-top:${opts.check ? 12 : 16}px;padding-bottom:6px`;
    const centered: { el: HTMLSpanElement; face: HTMLElement }[] = [{ el: hText, face: h }];
    const texts: HTMLElement[] = [];
    // yazı satırı en çok iç genişliğin %88'i (iç genişlik: kenar çizgilerinin arası) ve dengeli bölünür
    const fitTexts = () => {
      const inner = box.clientWidth;
      for (const t of texts) if (t.textContent) balanceLines(t, Math.min(inner * LINE_MAX, inner - 2 * padX));
    };
    const btn = (text: string, primary: boolean) => {
      const b = document.createElement('button');
      b.type = primary ? 'submit' : 'button';
      const l = label(text);
      b.append(l);
      b.style.cssText = buttonCss(primary ? FIN[opts.danger ? 'red' : 'green'] : FIN.slate, 52, 18) + (primary ? ';flex:1' : ';flex:0 0 128px');
      centered.push({ el: l, face: b });
      return b;
    };
    const cancel = btn('İptal', false);
    const ok = btn(opts.okLabel ?? 'Tamam', true);
    row.append(cancel, ok);
    box.append(h);
    if (opts.note) {
      const n = document.createElement('div');
      n.textContent = opts.note;
      n.style.cssText = 'font-weight:800;font-size:14px;line-height:1.3;color:#a9d2cb;margin:-4px auto 12px;text-align:center';
      texts.push(n);
      box.append(n);
    }
    box.append(input);
    // canlı denetim satırı ve öneriler (§61)
    const status = document.createElement('div');
    const chips = document.createElement('div');
    let okEnabled = !opts.check;
    const setOk = (on: boolean) => {
      okEnabled = on;
      ok.disabled = !on;
      ok.style.opacity = on ? '1' : '.5';
      ok.style.filter = on ? '' : 'saturate(.6)';
      ok.style.cursor = on ? 'pointer' : 'default';
    };
    if (opts.check) {
      status.style.cssText = 'min-height:20px;margin:6px auto 0;font-weight:800;font-size:14px;line-height:1.25;text-align:center;color:#a9d2cb';
      texts.push(status);
      chips.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px 8px;justify-content:center;margin-top:6px';
      box.append(status, chips);
      setOk(false);
    }
    box.append(row);
    if (opts.foot) {
      const f = document.createElement('div');
      f.textContent = opts.foot;
      f.style.cssText = 'font-weight:800;font-size:12.5px;line-height:1.3;color:#7fa9a2;margin:8px auto 0;text-align:center';
      texts.push(f);
      box.append(f);
    }
    let seq = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const runCheck = () => {
      if (!opts.check) return;
      const v = input.value;
      const my = ++seq;
      setOk(false);
      chips.replaceChildren();
      status.style.color = '#a9d2cb';
      status.textContent = v.trim() ? 'Denetleniyor…' : '';
      fitTexts();
      if (timer) clearTimeout(timer);
      if (!v.trim()) return;
      timer = setTimeout(async () => {
        const r = await opts.check!(v.trim()).catch(() => ({ ok: true, text: '' }) as { ok: boolean; text?: string; suggestions?: string[]; muted?: boolean });
        if (my !== seq || finished) return;
        status.textContent = r.text ?? '';
        fitTexts();
        status.style.color = r.ok ? '#6fe39a' : r.muted ? '#a9d2cb' : '#ff8a7a';
        setOk(r.ok);
        for (const sgg of r.suggestions ?? []) {
          const c = document.createElement('button');
          c.type = 'button';
          const l = label(sgg);
          c.append(l);
          c.style.cssText = buttonCss(FIN.slate, 44, 15) + ';flex:1 1 auto'; // uzun öneri tam yazılır, sığmazsa alt satıra iner
          c.onclick = () => {
            input.value = sgg;
            runCheck();
            input.focus();
          };
          chips.append(c);
          centerInk(l, c);
        }
      }, 500);
    };
    input.addEventListener('input', runCheck);
    wrap.append(box);
    document.body.append(wrap);
    shield(wrap);
    // şerit panelden geniş olmasın: panel en az şerit + 60 px (ekranın %92'sini geçmez)
    const need = hText.scrollWidth + 108 + 60; // yazının kendi genişliği + şeridin iki yan boşluğu (54 + 54)
    if (box.getBoundingClientRect().width < need) box.style.width = `min(${need}px, 92vw)`;
    // ana düğme yazısı sığmazsa önce küçülür (18 → 15 px), sonra üç nokta
    const okL = ok.firstElementChild as HTMLSpanElement;
    for (let fs = 18; okL.scrollWidth > okL.clientWidth + 1 && fs > 15; fs--) ok.style.fontSize = `${fs - 1}px`;
    // hâlâ sığmıyorsa pencere genişler: düğme yazısı "…" ile kısalmasın (kullanıcı kuralı)
    const over = okL.scrollWidth - okL.clientWidth;
    if (over > 1) box.style.width = `min(${Math.ceil(box.offsetWidth + over + 4)}px, 94vw)`;
    // yazılar yüzlerinde ortalanır: başlık şeridinde yalnız 38 px'lik yüz (dudak hariç), düğmelerde tüm yüz
    const center = () => {
      fitTexts();
      for (const c of centered) c.face === h ? centerInk(c.el, h, 0, 38, 'ink') : centerInk(c.el, c.face);
    };
    center();
    void document.fonts?.ready.then(() => !finished && center());
    setTimeout(() => input.focus(), 30);

    let finished = false;
    if (opts.check) runCheck();
    const done = (v: string | null) => {
      if (finished) return;
      finished = true;
      wrap.remove();
      unshield();
      resolve(v);
    };
    box.onsubmit = (e) => {
      e.preventDefault();
      if (!okEnabled) return;
      const v = input.value.trim();
      done(v ? (opts.upper ? v.toUpperCase() : v) : null);
    };
    cancel.onclick = () => done(null);
    wrap.onclick = (e) => {
      if (e.target === wrap) done(null);
    };
    input.onkeydown = (e) => {
      if (e.key === 'Escape') done(null);
    };
    opts.iptal?.(() => done(null));
  });
}

/** Paylaşma: telefonda sistem paylaşım menüsü, o yoksa panoya kopyalar. Menüde vazgeçilirse ('cancelled') hiçbir şey yapılmaz. */
export async function shareLink(title: string, text: string, url: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return 'shared';
    }
  } catch (e) {
    if ((e as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
    /* desteklenmiyor: kopyala */
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
