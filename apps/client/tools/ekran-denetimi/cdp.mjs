// K25a: bağımlılıksız küçük Chrome DevTools Protocol istemcisi. Sistemdeki Chrome / Edge / Chromium
// başsız açılır; indirme yok (Node 22+ yerleşik WebSocket). Yol KUT_TARAYICI ile verilebilir.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ADAYLAR = [
  process.env.KUT_TARAYICI,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

export function tarayiciYolu() {
  const y = ADAYLAR.find((p) => existsSync(p));
  if (!y) throw new Error('Chrome/Edge bulunamadı. KUT_TARAYICI=<yol> ile verin.');
  return y;
}

/** Başsız tarayıcıyı açar; { sayfa, kapat } döner. sayfa: send/on/eval. */
export async function tarayiciAc() {
  const yol = tarayiciYolu();
  const profil = mkdtempSync(join(tmpdir(), 'kut-denetim-'));
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profil}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--enable-unsafe-swiftshader',
    'about:blank',
  ];
  const p = spawn(yol, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsTarayici = await new Promise((res, rej) => {
    let buf = '';
    const t = setTimeout(() => rej(new Error('tarayıcı açılmadı (15 sn)')), 15000);
    p.stderr.on('data', (d) => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(t);
        res(m[1]);
      }
    });
    p.on('exit', (c) => rej(new Error('tarayıcı kapandı: ' + c)));
  });
  const port = new URL(wsTarayici).port;
  let hedef = null;
  for (let i = 0; i < 50 && !hedef; i++) {
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    hedef = list.find((t) => t.type === 'page');
    if (!hedef) await new Promise((r) => setTimeout(r, 100));
  }
  const sayfa = await baglan(hedef.webSocketDebuggerUrl);
  const kapat = async () => {
    try {
      sayfa.close();
    } catch {}
    p.kill();
    await new Promise((r) => setTimeout(r, 300));
    try {
      rmSync(profil, { recursive: true, force: true });
    } catch {}
  };
  return { sayfa, kapat, yol };
}

async function baglan(url) {
  const ws = new WebSocket(url);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = () => rej(new Error('CDP bağlantısı kurulamadı'));
  });
  let id = 0;
  const bekleyen = new Map();
  const dinleyen = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && bekleyen.has(m.id)) {
      const b = bekleyen.get(m.id);
      bekleyen.delete(m.id);
      if (m.error) b.rej(new Error(m.error.message));
      else b.res(m.result);
    } else if (m.method) for (const f of dinleyen.get(m.method) ?? []) f(m.params);
  };
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const i = ++id;
      bekleyen.set(i, { res, rej });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const on = (method, f) => {
    if (!dinleyen.has(method)) dinleyen.set(method, []);
    dinleyen.get(method).push(f);
  };
  /** Sayfada ifade çalıştırır (await edilir), değeri JSON olarak döner. */
  const ev = async (expression, zaman = 60000) => {
    const r = await Promise.race([
      send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('sayfa yanıt vermedi: ' + expression.slice(0, 80))), zaman)),
    ]);
    if (r.exceptionDetails) throw new Error('sayfa hatası: ' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
    return r.result.value;
  };
  return { send, on, ev, close: () => ws.close() };
}
