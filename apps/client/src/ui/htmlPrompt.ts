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
function shield(el: HTMLElement) {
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

function unshield() {
  openCount = Math.max(0, openCount - 1);
  if (!openCount) inputGuard(false);
}

/**
 * Telefon klavyesiyle yazı girmek için küçük HTML penceresi (Phaser'da yerleşik metin kutusu yok).
 * Tuvalin üstünde ortalanır; Tamam/Enter ile değeri, İptal/Esc ile null döner.
 * Açıkken oyunun girdisi kapalıdır (arkadaki butonlara basılmaz).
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
  /**
   * Canlı denetim (§61 oyun adı): yazma durunca (500 ms) çağrılır. Sonuç kutunun altında yazar;
   * ok değilse Tamam kapalıdır ve öneriler düğme olarak çıkar (dokununca kutuya yazılır).
   * muted: kırmızı değil soluk yazı (ör. "şu anki adın").
   */
  check?: (v: string) => Promise<{ ok: boolean; text?: string; suggestions?: string[]; muted?: boolean }>;
  /** Düğmelerin altında küçük kural satırı. */
  foot?: string;
}): Promise<string | null> {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.style.cssText =
      'position:fixed;inset:0;z-index:50;display:flex;overflow-y:auto;background:rgba(0,0,0,.55);font-family:Nunito,"Segoe UI",Arial,sans-serif';
    const box = document.createElement('form');
    box.style.cssText =
      `margin:auto;background:#0c2c21;border:2px solid #f5c451;border-radius:18px;padding:${opts.check ? '14px 18px 12px' : '18px 18px 16px'};width:min(${opts.check ? 420 : 360}px,86vw);box-sizing:border-box;box-shadow:0 10px 30px rgba(0,0,0,.5);color:#f6eeda`;
    // canlı denetimli pencere telefonda (yatay, 375 px) sığsın: daha az boşluk; yine de taşarsa kaydırılır
    const h = document.createElement('div');
    h.textContent = opts.title;
    h.style.cssText = 'font-weight:900;font-size:18px;color:#f5c451;margin-bottom:12px;text-align:center';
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
    input.style.cssText +=
      ';width:100%;box-sizing:border-box;font:800 22px Nunito,Arial,sans-serif;padding:10px 12px;border-radius:12px;border:2px solid #2f6b51;background:#082018;color:#fff;outline:none';
    const row = document.createElement('div');
    row.style.cssText = `display:flex;gap:10px;margin-top:${opts.check ? 10 : 14}px`;
    const btn = (label: string, primary: boolean) => {
      const b = document.createElement('button');
      b.type = primary ? 'submit' : 'button';
      b.textContent = label;
      b.style.cssText = `flex:1;font:900 17px Nunito,Arial,sans-serif;padding:12px;border-radius:12px;border:0;color:${primary ? '#1b1405' : '#fff'};background:${primary ? '#f5c451' : '#31574a'}`;
      return b;
    };
    const cancel = btn('İptal', false);
    const ok = btn(opts.okLabel ?? 'Tamam', true);
    row.append(cancel, ok);
    box.append(h);
    if (opts.note) {
      const n = document.createElement('div');
      n.textContent = opts.note;
      n.style.cssText = 'font-weight:800;font-size:14px;color:#a9d2cb;margin:-4px 0 12px;text-align:center';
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
      ok.style.opacity = on ? '1' : '.45';
    };
    if (opts.check) {
      status.style.cssText = 'min-height:20px;margin-top:6px;font-weight:800;font-size:14px;line-height:1.25;text-align:center;color:#a9d2cb';
      chips.style.cssText = 'display:flex;gap:8px;justify-content:center;margin-top:6px';
      box.append(status, chips);
      setOk(false);
    }
    box.append(row);
    if (opts.foot) {
      const f = document.createElement('div');
      f.textContent = opts.foot;
      f.style.cssText = 'font-weight:800;font-size:12.5px;color:#7fa9a2;margin-top:8px;text-align:center';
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
      if (timer) clearTimeout(timer);
      if (!v.trim()) return;
      timer = setTimeout(async () => {
        const r = await opts.check!(v.trim()).catch(() => ({ ok: true, text: '' }) as { ok: boolean; text?: string; suggestions?: string[]; muted?: boolean });
        if (my !== seq || finished) return;
        status.textContent = r.text ?? '';
        status.style.color = r.ok ? '#6fe39a' : r.muted ? '#a9d2cb' : '#ff8a7a';
        setOk(r.ok);
        for (const sgg of r.suggestions ?? []) {
          const c = document.createElement('button');
          c.type = 'button';
          c.textContent = sgg;
          c.style.cssText = 'flex:1 1 0;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:900 15px Nunito,Arial,sans-serif;padding:8px 6px;min-height:44px;border-radius:12px;border:2px solid #2f6b51;background:#082018;color:#fff';
          c.onclick = () => {
            input.value = sgg;
            runCheck();
            input.focus();
          };
          chips.append(c);
        }
      }, 500);
    };
    input.addEventListener('input', runCheck);
    wrap.append(box);
    document.body.append(wrap);
    shield(wrap);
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
  });
}

/** Paylaşma: telefonda sistem paylaşım menüsü, değilse panoya kopyalar. */
export async function shareLink(title: string, text: string, url: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return 'shared';
    }
  } catch {
    /* kullanıcı vazgeçti ya da desteklenmiyor */
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
