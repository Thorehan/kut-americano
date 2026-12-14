// Paylaşım görseli (og:image) üretici: tools/paylasim.html → public/paylasim.jpg (1200×630, JPEG %92; PNG keçe geçişinde 300 KB'ı aşıyordu).
// build.mjs'e bağlı değil (o bağımlılıksız kalır); görsel depoya üretilmiş hâliyle girer. Görünüm değişince elle çalıştırılır:
//   node apps/site/tools/paylasim.mjs
// Yerel Chrome gerekir (başsız açılır, CDP ile çekilir). Başka yerdeyse: CHROME=<yol> node apps/site/tools/paylasim.mjs
// Dosya 300 KB'ı geçerse hata verir (paylaşım servisleri büyük görseli geç ya da hiç çekmez).
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, 'public', 'paylasim.jpg');
const CHROME = process.env.CHROME || ({
  win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
}[process.platform] ?? 'google-chrome');
const PORT = 9400 + Math.floor(Math.random() * 400);
const ud = mkdtempSync(join(tmpdir(), 'kut-paylasim-'));
const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
  `--user-data-dir=${ud}`, `--remote-debugging-port=${PORT}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let target;
  for (let i = 0; i < 75 && !target; i++) {
    await sleep(200);
    try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page'); } catch {}
  }
  if (!target) throw new Error(`Chrome açılmadı (${CHROME})`);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  let id = 0;
  const wait = new Map();
  let loaded = false;
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } else if (m.method === 'Page.loadEventFired') loaded = true;
  });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    wait.set(i, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(join(ROOT, 'tools', 'paylasim.html')).href });
  for (let i = 0; i < 100 && !loaded; i++) await sleep(50);
  const r = await send('Runtime.evaluate', {
    expression: "document.fonts.ready.then(()=>[...document.fonts].filter(f=>f.status==='loaded').length)", awaitPromise: true, returnByValue: true });
  if (!r.result.value) throw new Error('Nunito yüklenmedi (public/fonts)');
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } });
  writeFileSync(OUT, Buffer.from(data, 'base64'));
  ws.close();
  const kb = statSync(OUT).size / 1024;
  if (kb > 300) throw new Error(`paylasim.jpg ${kb.toFixed(0)} KB (sınır 300 KB)`);
  console.log(`public/paylasim.jpg yazıldı: 1200×630, ${kb.toFixed(0)} KB`);
} finally {
  ch.kill();
  await sleep(300);
  try { rmSync(ud, { recursive: true, force: true }); } catch {}
}
