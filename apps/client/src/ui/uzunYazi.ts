import type Phaser from 'phaser';
import { FIN, FONT, buttonCss, centerInk, label, shield, unshield } from './htmlPrompt';
import { kirp, sayac } from './destekPlan';
import { parcaPencere } from './parcaGeri';

export interface UzunYazi {
  baslik: string;
  value: string;
  max: number;
  placeholder?: string;
  /** Yalnız okunur (uzun mesajın tamamı). */
  oku?: boolean;
}

/**
 * Çok satırlı yazı alanı: telefonda klavyenin üstünde kalan yere oturur, bilgisayarda ortadadır. Nasıl kapanırsa
 * kapansın (Bitti, Esc, dışına dokunma, Android geri) yazılan kaybolmaz: son hâli döner.
 */
export function uzunYazi(scene: Phaser.Scene, o: UzunYazi): Promise<string> {
  return new Promise((resolve) => {
    const phone = innerHeight < 500 || matchMedia('(pointer: coarse)').matches;
    const wrap = document.createElement('div');
    wrap.style.cssText = `position:fixed;left:0;right:0;top:0;height:100%;z-index:50;display:flex;justify-content:center;align-items:${phone ? 'flex-start' : 'center'};background:rgba(0,0,0,.6);padding:6px 0;box-sizing:border-box;font-family:${FONT}`;
    const box = document.createElement('div');
    box.style.cssText = 'box-sizing:border-box;width:min(760px,94vw);display:flex;flex-direction:column;gap:6px;padding:10px 16px 16px;color:#fff4dc;background:linear-gradient(180deg,#153f44,#0e2f33);border:2.5px solid #4cc0b2;border-radius:20px;box-shadow:0 0 0 3px #06191b,0 14px 30px rgba(0,0,0,.45)';
    const head = document.createElement('div');
    head.style.cssText = `display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex:none;font:900 17px/1.3 ${FONT}`;
    const ad = document.createElement('span');
    ad.textContent = o.baslik;
    ad.style.color = '#ffcf5a';
    const say = document.createElement('span');
    say.style.cssText = 'font-weight:800;font-size:14px;color:#a9d2cb;white-space:nowrap';
    head.append(ad, say);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:14px;align-items:flex-end;flex:1;min-height:0';
    const ta = document.createElement('textarea');
    ta.value = o.value;
    ta.placeholder = o.placeholder ?? '';
    ta.readOnly = !!o.oku;
    ta.setAttribute('aria-label', o.baslik);
    // 16 px'ten küçük alanda iPhone sayfayı büyütür
    ta.style.cssText = `flex:1;min-width:0;height:100%;box-sizing:border-box;resize:none;outline:0;padding:8px 14px;border-radius:14px;border:2px solid ${o.oku ? '#2a6a70' : '#f6bd3a'};background:#06191b;color:#fff4dc;caret-color:#f6bd3a;font:800 17px/1.35 ${FONT};user-select:text;-webkit-user-select:text`;
    const b = document.createElement('button');
    b.type = 'button';
    const l = label(o.oku ? 'Kapat' : 'Bitti');
    b.append(l);
    b.style.cssText = `${buttonCss(o.oku ? FIN.slate : FIN.green, 48, 18)};flex:0 0 104px;margin-bottom:7px`;
    row.append(ta, b);
    box.append(head, row);
    wrap.append(box);

    let bitti = false;
    const count = () => (say.textContent = o.oku ? '' : sayac(ta.value, o.max));
    const layout = () => {
      const vv = window.visualViewport;
      const h = vv?.height ?? innerHeight;
      wrap.style.top = `${vv ? Math.max(0, vv.offsetTop) : 0}px`;
      wrap.style.height = `${h}px`;
      box.style.height = `${Math.min(h - 12, phone ? 260 : 340)}px`;
      centerInk(l, b);
    };
    const done = () => {
      if (bitti) return;
      bitti = true;
      birak();
      window.visualViewport?.removeEventListener('resize', layout);
      window.visualViewport?.removeEventListener('scroll', layout);
      window.removeEventListener('resize', layout);
      wrap.remove();
      unshield();
      resolve(ta.value);
    };
    const birak = parcaPencere(scene, done);
    ta.addEventListener('input', (e) => {
      // birleşik yazımın (Türkçe / tahminli klavye) ortasında metne dokunulmaz
      if (!(e as InputEvent).isComposing && kirp(ta.value, o.max) !== ta.value) ta.value = kirp(ta.value, o.max);
      count();
    });
    ta.addEventListener('compositionend', () => {
      ta.value = kirp(ta.value, o.max);
      count();
    });
    wrap.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') done();
    });
    wrap.onclick = (e) => {
      if (e.target === wrap) done();
    };
    b.onclick = done;
    document.body.append(wrap);
    shield(wrap);
    window.visualViewport?.addEventListener('resize', layout);
    window.visualViewport?.addEventListener('scroll', layout);
    window.addEventListener('resize', layout);
    count();
    layout();
    void document.fonts?.ready.then(() => !bitti && layout());
    if (!o.oku) {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
  });
}
