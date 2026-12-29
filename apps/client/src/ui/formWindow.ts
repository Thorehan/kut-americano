import { FIN, FONT, balanceLines, buttonCss, centerInk, label, shield, star, unshield } from './htmlPrompt';

/**
 * Giriş ekranlarının HTML penceresi: oyunun pencere diliyle (htmlPrompt ile aynı panel, şerit, düğmeler), birden
 * çok alanlı gerçek bir <form>. Alanlar gerçek giriş alanıdır: parola yöneticisi, yapıştırma ve e-posta kodu
 * önerisi çalışır. Yazılanlar hiçbir yere kaydedilmez.
 *
 * Yazılar hiçbir yerde "…" ile kısaltılmaz (kullanıcı kuralı): önce yazı küçülür, yetmezse düğme ve pencere genişler.
 *
 * Telefonda klavye açılınca (görünen yükseklik < 300 px) form tek alana iner: başlık küçülür, yalnız yazılan alan
 * ve yanında "İleri" görünür. Alanlar kaldırılmaz, gizlenir; değerler ve klavyenin ‹ › tuşları çalışmayı sürdürür.
 */

export type Tone = 'ok' | 'er' | 'al' | 'mut';
const TONE: Record<Tone, string> = { ok: '#7fe0a4', er: '#ff9d90', al: '#ffcf5a', mut: '#a9d2cb' };
/** Düz yazı ya da renkli / kalın parça. */
export type Piece = string | { t: string; tone?: Tone; b?: boolean };

export interface FieldOpts {
  name: string;
  label: string;
  hint?: string;
  type?: 'text' | 'email' | 'password';
  value?: string;
  placeholder?: string;
  autocomplete: string;
  max?: number;
  /** Alanın sağındaki küçük eylem (parolada kendiliğinden "Göster"). */
  action?: { label: string; run: (f: Field) => void };
  /** Gönderirken / İleri'de denetim: hata metni ya da null. */
  valid?: (v: string) => string | null;
  /** Yazma durunca (500 ms) canlı denetim. ok değilse gönderilmez. */
  live?: (v: string) => Promise<{ ok: boolean; text: string }>;
}

export interface Field {
  readonly o: FieldOpts;
  readonly input: HTMLInputElement;
  value(): string;
  set(v: string): void;
  hint(text: string, tone?: Tone): void;
}

const CSS = `
.kg{position:fixed;left:0;right:0;top:0;height:100%;z-index:50;display:flex;overflow-y:auto;background:rgba(0,0,0,.6);padding:26px 0 12px;box-sizing:border-box;font:800 15px/1.32 ${FONT};color:#fff4dc}
.kg *{box-sizing:border-box}
.kg form{position:relative;margin:auto;padding:38px 24px 24px;border:2.5px solid #4cc0b2;border-radius:20px;box-shadow:0 0 0 3px #06191b,0 9px 0 rgba(0,0,0,.32),0 14px 30px rgba(0,0,0,.45);
background:${star('rgba(76,192,178,.55)', 'left 10px top 10px / 11px 11px')},${star('rgba(76,192,178,.55)', 'right 10px top 10px / 11px 11px')},linear-gradient(180deg,rgba(255,255,255,.06) 0,rgba(255,255,255,.06) 52px,rgba(255,255,255,0) 53px),linear-gradient(180deg,#153f44,#0e2f33)}
.kg .bas{position:absolute;left:50%;top:0;transform:translate(-50%,-50%);height:44px;padding:0 44px;font:900 21px/38px ${FONT};color:#fff;-webkit-text-stroke:6px #7a4a00;paint-order:stroke fill;white-space:nowrap;border-radius:20px;width:max-content;
background:${star('rgba(255,255,255,.8)', 'left 14px top 12px / 14px 14px')},${star('rgba(255,255,255,.8)', 'right 14px top 12px / 14px 14px')},linear-gradient(180deg,rgba(255,255,255,.35) 0,rgba(255,255,255,.35) 15px,rgba(255,255,255,0) 16px),linear-gradient(180deg,#f6bd3a 0,#f6bd3a 38px,#b36a12 38px);box-shadow:0 0 0 2px #06191b}
.kg .ic{display:flex;gap:16px;align-items:stretch}.kg .ana{flex:1;min-width:0;display:flex;flex-direction:column;gap:12px}
.kg p{margin:0 auto;text-align:center}.kg b{font-weight:900}
.kg .yan{width:214px;flex:none;background:#0a2428;border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:14px;font-size:14px;color:#cfe8e2}
.kg .yan b{display:block;font-size:16px}
.kg .ust{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:14px;margin-bottom:4px}
.kg .ust label{font:900 15px ${FONT};flex:none}.kg .ust span{text-align:right}
.kg .oluk{position:relative;display:flex;align-items:center;height:46px;border-radius:14px;border:2px solid #2a6a70;background:#06191b;box-shadow:inset 0 3px 0 rgba(0,0,0,.45)}
.kg .oluk:focus-within{border-color:#f6bd3a}.kg .kotu .oluk{border-color:#e8635a}
.kg input{flex:1;min-width:0;height:100%;border:0;outline:0;background:none;color:#fff4dc;caret-color:#f6bd3a;font:800 19px ${FONT};padding:0 14px}
.kg input::placeholder{color:#5f8d8b;opacity:1}.kg input::-ms-reveal{display:none}
.kg input:-webkit-autofill{-webkit-text-fill-color:#fff4dc;-webkit-box-shadow:inset 0 0 0 60px #0d2c30;border-radius:12px}
.kg .lnk{background:none;border:0;padding:0;font:800 15px ${FONT};color:#8fd3ff;text-decoration:underline;text-underline-offset:3px;cursor:pointer;position:relative;white-space:nowrap}
.kg .lnk::after{content:"";position:absolute;left:-12px;right:-12px;top:-13px;bottom:-13px}
.kg .oluk .lnk{font-size:14px;margin-right:14px;flex:none}.kg .lnk[disabled]{color:#a9d2cb;text-decoration:none;cursor:default}
.kg .lnks{display:flex;flex-wrap:wrap;row-gap:14px;justify-content:space-around;gap:24px;margin-top:4px;padding-bottom:2px}
.kg .lnks.uc{gap:8px;flex-wrap:nowrap}.kg .lnks.uc .lnk{font-size:14px}.kg .lnks.uc .lnk::after{left:-4px;right:-4px}
.kg .dgm{display:flex;gap:14px;margin-top:4px;padding-bottom:7px}
.kg button[disabled]{cursor:default}.kg .sol{opacity:.5;filter:saturate(.6)}
.kg .yada{display:flex;align-items:center;gap:12px;color:#a9d2cb;font-size:14px;line-height:16px}.kg .yada::before,.kg .yada::after{content:"";flex:1;height:2px;border-radius:2px;background:#2a6a70}
.kg .sagl{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:44px;margin:2px auto 0;max-width:100%}.kg .sagl.yatay{flex-direction:row;gap:14px;margin:0;min-height:40px}
.kg .yedek{font-size:14px;color:#a9d2cb}.kg .yedek .lnk{font-size:14px}.kg .yedek .lnk::after{top:-9px;bottom:-17px}
.kg .cip{display:flex;justify-content:center;gap:10px;flex-wrap:wrap}.kg .cip span{background:#0a2428;border-radius:12px;padding:8px 14px;font-size:16px;font-weight:900}
.kg .krt{display:flex;gap:14px}.kg .krt div{flex:1;background:#0a2428;border-radius:14px;padding:14px 16px;border:2px solid #2a6a70}.kg .krt b{display:block;font-size:16px;margin-bottom:4px}.kg .krt span{display:block}
.kg .yer{position:relative}.kg .yer .ana{visibility:hidden}.kg .yer .orta{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;align-items:center}
.kg .kod{position:relative;display:flex;gap:8px;justify-content:center;width:max-content;margin:0 auto}
.kg .kod i{font:900 26px/50px ${FONT};width:46px;height:54px;border-radius:13px;border:2px solid #2a6a70;background:#06191b;text-align:center}
.kg .kod i.on{border-color:#f6bd3a}.kg .kotu .kod i{border-color:#e8635a}
.kg .kod input{position:absolute;inset:0;width:100%;opacity:0;font-size:16px;letter-spacing:30px;cursor:text}
.kg .ikili{display:flex;gap:14px}.kg .ikili .f{min-width:0}.kg .msj:empty{display:none}.kg .kbas,.kg .iler{display:none}
.kg.tel form{padding:32px 20px 16px}.kg.tel .bas{height:38px;font:900 18px/33px ${FONT};
background:linear-gradient(180deg,rgba(255,255,255,.35) 0,rgba(255,255,255,.35) 13px,rgba(255,255,255,0) 14px),linear-gradient(180deg,#f6bd3a 0,#f6bd3a 33px,#b36a12 33px)}
.kg.tel{font-size:14px;padding:22px 0 8px}.kg.tel .ana{gap:9px}.kg.tel .oluk{height:44px}.kg.tel .yan{width:200px;padding:12px;gap:10px}
.kg.ufak{padding:20px 0 4px}.kg.ufak form{padding:24px 16px 8px}.kg.ufak .ana{gap:6px}.kg.ufak .oluk{height:38px}.kg.ufak .ust{margin-bottom:2px}.kg.ufak .yan{width:186px;padding:10px;font-size:13px}.kg.ufak .dgm{margin-top:2px}.kg.ufak .dgm button{height:40px!important;line-height:40px!important}.kg.ufak .krt div{padding:8px 12px}.kg.ufak .lnks{margin-top:0}
.kg.tel.dar:not(.ufak) .ana{gap:5px}.kg.tel.dar{padding-bottom:0}.kg.tel.dar .sagl{min-height:40px;margin:0 auto}.kg.tel.dar .dgm,.kg.tel.dar .lnks{margin-top:0}.kg.tel.dar .yada{line-height:14px}
.kg.kisa{padding:8px 0 0}.kg.kisa form{margin:0 auto auto;width:min(640px,94vw)!important;padding:10px 18px 12px;background:linear-gradient(180deg,#153f44,#0e2f33)}
.kg.kisa .bas,.kg.kisa .yan,.kg.kisa .ana>*:not(.f):not(.msj):not(.ikili),.kg.kisa .f:not(.acik) .ust,.kg.kisa .f:not(.acik) .lnk{display:none}
.kg.kisa .f:not(.acik){position:absolute;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none}
.kg.kisa .kbas{display:flex;justify-content:space-between;gap:12px;margin-bottom:6px;color:#a9d2cb}.kg.kisa .kbas b{font-size:16px;color:#ffcf5a}
.kg.kisa .ana{gap:6px;padding-right:126px;min-height:68px}.kg.kisa .msj{order:-1;margin:0;text-align:left;width:auto!important}
.kg.kisa .iler{display:block;position:absolute;right:18px;bottom:17px;min-width:112px}
`;

let styled = false;
/** Açık form pencereleri (en üstteki sonda): Android geri tuşu en üsttekine gider. */
const open: FormWindow<unknown>[] = [];

/** Android geri tuşu: açık form varsa onun "geri"si çalışır. Form yoksa false. */
export function formBack(): boolean {
  const w = open[open.length - 1];
  if (!w) return false;
  w.back();
  return true;
}

const pieces = (el: HTMLElement, ps: Piece[]) => {
  el.replaceChildren(
    ...ps.map((p) => {
      if (typeof p === 'string') return p === '\n' ? document.createElement('br') : document.createTextNode(p);
      const s = document.createElement(p.b ? 'b' : 'span');
      s.textContent = p.t;
      if (p.tone) s.style.color = TONE[p.tone];
      return s;
    }),
  );
  return el;
};
const div = (cls: string, ...kids: (HTMLElement | string)[]) => {
  const d = document.createElement('div');
  d.className = cls;
  d.append(...kids);
  return d;
};

/** Etiketin "…" kısaltması kapanır: sığdırma `fitFaces`in işi. */
const whole = (l: HTMLSpanElement) => {
  l.style.maxWidth = 'none';
  l.style.overflow = 'visible';
  l.style.textOverflow = 'clip';
  return l;
};
const FACE_PAD = 10;

let nid = 0;

export class FormWindow<T> {
  readonly wrap = div('kg');
  readonly form = document.createElement('form');
  /** Alanların sütunu (yanında açıklama kutusu olabilir). */
  readonly main = div('ana');
  readonly fields: Field[] = [];
  /** Geri / Esc / Android geri. Verilmezse kapanmaz (seçim zorunlu). */
  onBack: (() => void) | null = null;
  private faces: { el: HTMLSpanElement; face: HTMLElement }[] = [];
  private msgEl = document.createElement('p');
  private step = document.createElement('span');
  private next = this.button('İleri ›', 'green', () => this.advance());
  private submitBtn: HTMLButtonElement | null = null;
  private submitLabel = '';
  private run: (() => Promise<void> | void) | null = null;
  private active: Field | null = null;
  private working = false;
  private finished = false;
  private texts: HTMLElement[] = [];
  private bads = new Set<Field>();
  private titleL: HTMLSpanElement;
  private titleEl: HTMLDivElement;

  constructor(
    title: string,
    w: { d: number; t: number },
    private resolve: (v: T) => void,
  ) {
    if (!styled) {
      styled = true;
      const st = document.createElement('style');
      st.textContent = CSS;
      document.head.append(st);
    }
    this.phone();
    this.form.noValidate = true;
    this.form.style.width = `min(${innerHeight < 500 ? w.t : w.d}px,92vw)`;
    this.titleL = label(title.toLocaleUpperCase('tr'));
    whole(this.titleL);
    this.titleEl = div('bas', this.titleL);
    const kb = document.createElement('b');
    kb.textContent = title;
    this.msgEl.className = 'msj';
    this.next.classList.add('iler');
    this.next.style.height = '44px';
    this.next.style.lineHeight = '44px';
    this.form.append(this.titleEl, div('kbas', kb, this.step), div('ic', this.main), this.next);
    this.wrap.append(this.form);
    this.form.onsubmit = (e) => {
      e.preventDefault();
      if (this.compact() && this.active !== this.fields[this.fields.length - 1]) this.advance();
      else void this.submit();
    };
    this.wrap.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.back();
    });
  }

  // ------------------------------------------------------------ içerik

  text(ps: Piece[], small = false): HTMLElement {
    const p = pieces(document.createElement('p'), ps);
    if (small) p.style.color = TONE.mut;
    this.main.append(p);
    this.texts.push(p);
    return p;
  }

  /** `text` ile konan satırın yazısını değiştirir; boş yazıda satır kalkar. */
  retext(el: HTMLElement, ps: Piece[]) {
    pieces(el, ps);
    el.style.display = el.textContent ? '' : 'none';
    this.fit();
  }

  /** Kopyalanacak adres: yazılmaz, dokununca bütünü seçilir. */
  address(): HTMLInputElement {
    const i = document.createElement('input');
    i.type = 'text';
    i.readOnly = true;
    i.setAttribute('aria-label', 'Bağlantı');
    i.style.fontSize = '15px';
    i.onclick = () => i.select();
    this.main.append(div('oluk', i));
    return i;
  }

  chips(list: string[]) {
    this.main.append(div('cip', ...list.map((t) => pieces(document.createElement('span'), [t]))));
  }

  /** `yer`in kurduğu içerik kadar yer tutar ama onu göstermez; ortasında `ps` durur. Asıl pencere gelince boy değişmez. */
  bekleme(ps: Piece[], yer: () => void) {
    const n = this.main.childElementCount;
    yer();
    const bos = div('ana', ...(Array.from(this.main.children).slice(n) as HTMLElement[]));
    bos.setAttribute('aria-hidden', 'true');
    const p = this.text(ps);
    this.main.append(div('yer', bos, div('orta', p)));
  }

  cards(list: Piece[][]) {
    this.main.append(div('krt', ...list.map((ps) => pieces(div(''), ps))));
  }

  /** Formun solunda sürekli duran açıklama kutusu. */
  side(list: { title: string; tone: string; text: string }[], foot = '') {
    const s = div('yan');
    for (const x of list) {
      const b = document.createElement('b');
      b.textContent = x.title;
      b.style.color = x.tone;
      s.append(div('', b, x.text));
    }
    if (foot) {
      const f = div('', foot);
      f.style.marginTop = 'auto';
      s.append(f);
    }
    this.main.before(s);
  }

  field(o: FieldOpts): Field {
    const input = document.createElement('input');
    input.type = o.type ?? 'text';
    input.name = o.name;
    input.id = `kg-${o.name}-${++nid}`;
    input.value = o.value ?? '';
    input.placeholder = o.placeholder ?? '';
    input.autocomplete = o.autocomplete as AutoFill;
    input.autocapitalize = 'none';
    input.spellcheck = false;
    input.setAttribute('autocorrect', 'off');
    if (o.max) input.maxLength = o.max;
    const lb = document.createElement('label');
    lb.htmlFor = input.id;
    lb.textContent = o.label;
    const hint = pieces(document.createElement('span'), [o.hint ?? '']);
    hint.style.color = TONE.mut;
    const well = div('oluk', input);
    const box = div('f', div('ust', lb, hint), well);
    const f: Field = {
      o,
      input,
      value: () => (o.type === 'password' ? input.value : input.value.trim()),
      set: (v) => {
        input.value = v;
        input.dispatchEvent(new Event('input'));
      },
      hint: (t, tone = 'mut') => {
        hint.textContent = t;
        hint.style.color = TONE[tone];
      },
    };
    if (o.type === 'password') {
      const b = this.link('Göster', () => {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        b.textContent = show ? 'Gizle' : 'Göster';
        input.focus();
      });
      well.append(b);
    } else if (o.action) well.append(this.link(o.action.label, () => o.action!.run(f)));
    this.wire(f, box);
    this.main.append(box);
    return f;
  }

  /** Yeni parola ekranlarında parola yöneticisi doğru hesaba kaydetsin diye görünmeyen giriş adı. */
  hiddenUser(name: string) {
    const i = document.createElement('input');
    i.type = 'text';
    i.name = 'username';
    i.autocomplete = 'username';
    i.value = name;
    i.readOnly = true;
    i.tabIndex = -1;
    i.setAttribute('aria-hidden', 'true');
    i.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
    this.form.prepend(i);
  }

  /** Son eklenen iki alanı telefonda yan yana dizer (yükseklik kazanır). */
  pairOnPhone(a = 1, b = 1.3) {
    if (innerHeight >= 500) return;
    const [x, y] = Array.from(this.main.querySelectorAll<HTMLElement>('.f')).slice(-2);
    const row = div('ikili', x, y);
    x.style.flex = `${a} 1 0`;
    y.style.flex = `${b} 1 0`;
    this.main.append(row);
  }

  /** 6 haneli e-posta kodu: kutular gösterim, yazılan tek gerçek alan (yapıştırma ve kod önerisi çalışsın). */
  code(o: Pick<FieldOpts, 'name' | 'label'>, onFull: () => void): Field {
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.name = o.name;
    input.autocomplete = 'one-time-code';
    input.setAttribute('aria-label', o.label);
    const cells = Array.from({ length: 6 }, () => document.createElement('i'));
    const row = div('kod', ...cells, input);
    const box = div('f', row);
    const paint = () => {
      const v = input.value;
      const on = document.activeElement === input;
      cells.forEach((c, i) => {
        c.textContent = v[i] ?? '';
        c.className = on && i === Math.min(v.length, 5) ? 'on' : '';
      });
    };
    let last = '';
    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '').slice(0, 6);
      paint();
      if (input.value.length === 6 && input.value !== last) onFull();
      last = input.value;
    });
    input.addEventListener('focus', paint);
    input.addEventListener('blur', paint);
    const f: Field = {
      o: { ...o, autocomplete: 'one-time-code', valid: (v) => (v.length === 6 ? null : '6 haneli kodu yaz.') },
      input,
      value: () => input.value,
      set: (v) => {
        input.value = v;
        last = v;
        paint();
      },
      hint: () => {},
    };
    this.wire(f, box);
    this.main.append(box);
    return f;
  }

  private wire(f: Field, box: HTMLElement) {
    const { input, o } = f;
    this.fields.push(f);
    input.addEventListener('focus', () => {
      this.active = f;
      this.main.querySelectorAll('.f').forEach((x) => x.classList.toggle('acik', x === box));
      this.layout();
    });
    input.addEventListener('blur', () => setTimeout(() => this.layout(), 80));
    let seq = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const live = () => {
      const v = f.value();
      const my = ++seq;
      clearTimeout(timer);
      if (!o.live) return;
      this.bads.delete(f);
      const bad = v ? (o.valid?.(v) ?? null) : null;
      f.hint(v ? (bad ?? 'Denetleniyor…') : (o.hint ?? ''), bad ? 'er' : 'mut');
      if (!v || bad) return;
      timer = setTimeout(async () => {
        const r = await o.live!(v).catch(() => null);
        if (my !== seq || this.finished) return;
        f.hint(r?.text ?? '', r && !r.ok ? 'er' : 'ok');
        if (r && !r.ok) this.bads.add(f);
      }, 500);
    };
    input.addEventListener('input', () => {
      if (box.classList.contains('kotu')) {
        box.classList.remove('kotu');
        if (!o.live) f.hint(o.hint ?? '');
      }
      this.message('');
      live();
    });
    if (o.value && o.live) live();
    (f as Field & { box?: HTMLElement }).box = box;
  }

  /** Mesaj satırı alanların altında durur; düğmelerden önce çağrılır. */
  messageRow() {
    this.main.append(this.msgEl);
    this.texts.push(this.msgEl);
  }

  message(t: string, tone: Tone = 'er') {
    this.msgEl.textContent = t;
    this.msgEl.style.color = TONE[tone];
    if (t) this.fit();
  }

  /** Hata: kısa ise alanın üstünde, sığmazsa ya da alan yoksa mesaj satırında. */
  fail(t: string, f?: Field) {
    if (f) {
      const box = (f as Field & { box?: HTMLElement }).box!;
      box.classList.add('kotu');
      const hint = box.querySelector<HTMLElement>('.ust span');
      f.input.focus();
      if (hint) {
        const was = hint.textContent ?? '';
        f.hint(t, 'er');
        const line = hint.getClientRects()[0]?.height ?? 0;
        if (hint.scrollWidth <= hint.clientWidth + 1 && hint.offsetHeight < line * 1.6 && hint.offsetHeight < 26) return;
        f.hint(was);
      }
    }
    this.message(t);
  }

  link(t: string, run: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lnk';
    b.textContent = t;
    b.onmousedown = (e) => e.preventDefault(); // klavye kapanıp düğme kaymasın
    b.onclick = () => !this.working && run();
    return b;
  }

  links(...list: HTMLButtonElement[]): HTMLElement {
    const row = div(list.length > 2 ? 'lnks uc' : 'lnks', ...list);
    this.main.append(row);
    return row;
  }

  /** İki giriş yolu arasındaki "ya da" çizgisi. */
  or() {
    this.main.append(div('yada', 'ya da'));
  }

  button(t: string, color: 'green' | 'slate' | 'red', run: (() => void) | null, width = 0): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = run ? 'button' : 'submit';
    const l = whole(label(t));
    b.append(l);
    b.style.cssText = `${buttonCss(FIN[color], innerHeight < 500 ? 46 : 50, 18)};flex:${width ? `0 0 ${width}px` : '1 1 0'}`;
    b.onmousedown = (e) => e.preventDefault();
    if (run) b.onclick = () => !this.working && run();
    this.faces.push({ el: l, face: b });
    return b;
  }

  /** Düğmenin yazısını değiştirir (gönder düğmesinde kullanılmaz). */
  relabel(b: HTMLButtonElement, t: string) {
    (b.firstElementChild as HTMLElement).textContent = t;
    this.center();
  }

  buttons(...list: HTMLButtonElement[]) {
    this.main.append(div('dgm', ...list));
  }

  /** Gönder düğmesi: alanlar denetlenir, `run` sürerken pencere kilitlenir. */
  submitButton(t: string, run: () => Promise<void> | void, color: 'green' | 'red' = 'green'): HTMLButtonElement {
    const b = this.button(t, color, null);
    this.submitBtn = b;
    this.submitLabel = t;
    this.run = run;
    return b;
  }

  // ------------------------------------------------------------ davranış

  /** Alan geçerli mi; değilse hatayı gösterir. */
  private check(f: Field): boolean {
    const bad = f.o.valid?.(f.value()) ?? null;
    if (bad) this.fail(bad, f);
    else if (this.bads.has(f)) f.input.focus();
    return !bad && !this.bads.has(f);
  }

  private advance() {
    const i = this.active ? this.fields.indexOf(this.active) : 0;
    if (!this.check(this.fields[i])) return;
    const n = this.fields[i + 1];
    if (n) n.input.focus();
    else void this.submit();
  }

  async submit() {
    if (this.working || this.finished || !this.run) return;
    for (const f of this.fields) if (!this.check(f)) return;
    this.message('');
    this.setWorking(true);
    try {
      await this.run();
    } finally {
      if (!this.finished) this.setWorking(false);
    }
  }

  private setWorking(on: boolean) {
    this.working = on;
    const b = this.submitBtn;
    if (!b) return;
    b.classList.toggle('sol', on);
    (b.firstElementChild as HTMLElement).textContent = on ? 'Bekle…' : this.submitLabel;
    this.next.classList.toggle('sol', on);
    this.center();
  }

  /** Pencere dışında bir iş (Google / Apple bağlama) sürerken düğmeler ve geri çalışmaz. */
  lock(on: boolean) {
    this.working = on;
  }

  get locked(): boolean {
    return this.working;
  }

  back() {
    if (!this.working) this.onBack?.();
  }

  private phone() {
    this.wrap.classList.toggle('tel', innerHeight < 500);
    this.wrap.classList.toggle('ufak', innerHeight < 372); // en küçük telefonlar (568×320, 640×360)
  }

  private compact(): boolean {
    return this.wrap.classList.contains('kisa');
  }

  /** Klavye açık mı, pencere görünen alana otursun. */
  private layout = () => {
    if (this.finished) return;
    const vv = window.visualViewport;
    const h = vv?.height ?? innerHeight;
    this.wrap.style.top = `${vv ? Math.max(0, vv.offsetTop) : 0}px`;
    this.wrap.style.height = `${h}px`;
    const typing = this.fields.some((f) => f.input === document.activeElement);
    const was = this.compact();
    const now = typing && h < 300;
    if (now !== was) this.wrap.classList.toggle('kisa', now);
    if (now && this.active) {
      const i = this.fields.indexOf(this.active);
      const last = i === this.fields.length - 1;
      this.step.textContent = this.fields.length > 1 ? `${i + 1} / ${this.fields.length}` : '';
      (this.next.firstElementChild as HTMLElement).textContent = last ? this.submitLabel : 'İleri ›';
      this.wrap.scrollTop = 0;
    }
    if (now !== was || now) this.center();
    if (now !== was) this.fit();
  };

  private fit() {
    if (!this.wrap.isConnected || this.compact()) return;
    const w = this.main.clientWidth;
    for (const t of this.texts) if (t.textContent) balanceLines(t, w);
  }

  /** Başlık ve düğme yazıları tam sığsın: yazı 18 → 15 px küçülür, yetmezse pencere genişler (ekranın %96'sına dek). */
  private fitFaces() {
    const grow = (by: number) => {
      const was = this.form.offsetWidth;
      this.form.style.width = `min(${Math.ceil(was + by)}px,96vw)`;
      return this.form.offsetWidth > was;
    };
    if (!this.compact()) {
      const over = this.titleEl.offsetWidth + 2 * 24 - this.form.offsetWidth;
      if (over > 0) grow(over);
    }
    for (const { el, face } of this.faces) {
      if (!face.offsetParent || face === this.next) continue;
      const over = () => el.offsetWidth - 8 + 2 * FACE_PAD - face.clientWidth; // 8: etiketin kontur payı
      let fs = 18;
      face.style.fontSize = `${fs}px`;
      while (over() > 0 && fs > 15) face.style.fontSize = `${--fs}px`;
      for (let i = 0; i < 4 && over() > 0; i++) if (!grow(over() * 2)) break;
    }
    // klavye açıkken yanındaki düğme yazısı kadar geniş; alan kalan yeri alır
    this.main.style.paddingRight = this.compact() ? `${this.next.offsetWidth + 14}px` : '';
  }

  private center() {
    if (!this.wrap.isConnected) return;
    this.fitFaces();
    centerInk(this.titleL, this.titleEl, 0, this.wrap.classList.contains('tel') ? 33 : 38, 'ink');
    for (const c of this.faces) if (c.face.offsetParent) centerInk(c.el, c.face);
  }

  show(focus?: Field) {
    document.body.append(this.wrap);
    shield(this.wrap);
    open.push(this as FormWindow<unknown>);
    window.visualViewport?.addEventListener('resize', this.layout);
    window.visualViewport?.addEventListener('scroll', this.layout);
    window.addEventListener('resize', this.layout);
    this.layout();
    this.fit();
    this.center();
    void document.fonts?.ready.then(() => {
      if (this.finished) return;
      this.fit();
      this.center();
    });
    // telefonda klavye kendiliğinden açılmasın: önce form bütünüyle görünsün
    if (focus && !matchMedia('(pointer: coarse)').matches) setTimeout(() => focus.input.focus(), 30);
  }

  done(v: T) {
    if (this.finished) return;
    this.finished = true;
    open.splice(open.indexOf(this as FormWindow<unknown>), 1);
    window.visualViewport?.removeEventListener('resize', this.layout);
    window.visualViewport?.removeEventListener('scroll', this.layout);
    window.removeEventListener('resize', this.layout);
    this.fields.forEach((f) => f.o.type === 'password' && (f.input.value = ''));
    this.wrap.remove();
    unshield();
    this.resolve(v);
  }
}

/** Pencereyi kurar, gösterir; `build` ilk odaklanacak alanı döndürebilir. Sonuç `done(v)` ile gelir. */
export function formWindow<T>(title: string, w: { d: number; t: number }, build: (win: FormWindow<T>) => Field | void): Promise<T> {
  return new Promise((resolve) => {
    const win = new FormWindow<T>(title, w, resolve);
    const f = build(win);
    win.show(f ?? undefined);
  });
}
