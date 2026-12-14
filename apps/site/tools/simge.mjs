// Site simgesi üretici (kullanıcı kararı 2026-12-14: "Krem taş üstünde okey"). Kaynak çizimler:
//   tools/simge/okey.svg     tam çizim: oyundaki okey çiçeği, 8 yaprak (apps/client/src/textures.ts drawRosette oranları)
//   tools/simge/okey-16.svg  16 px için sade çizim: 6 yaprak (8 yaprak 16 px'te yeşil halkaya dönüşüyor)
// Çıktılar (public/): favicon.svg (tam çizim), favicon.ico (16 sade + 32 ve 48 tam, PNG katmanlı),
//   apple-touch-icon.png (180×180, saydamlık yok: yeşil keçe zemin üstünde aynı taş; köşeyi iOS yuvarlar).
// build.mjs'e bağlı değil; çizim değişince elle çalıştırılır: node apps/site/tools/simge.mjs
// Yerel Chrome gerekir (başsız açılır, CDP ile çekilir). Başka yerdeyse: CHROME=<yol> node apps/site/tools/simge.mjs
import { spawn } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(ROOT, 'tools', 'simge');
const PUB = join(ROOT, 'public');
const CHROME = process.env.CHROME || ({
  win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
}[process.platform] ?? 'google-chrome');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dataUrl = (f) => `data:image/svg+xml;base64,${readFileSync(join(SRC, f)).toString('base64')}`;

/** Sayfa: px×px, saydam zemin; isteğe bağlı keçe zemin ve iç boşluk. */
const sayfa = (svg, px, { kece = false, pay = 0 } = {}) => `<!doctype html><html><body style="margin:0;width:${px}px;height:${px}px;overflow:hidden;background:${kece
  ? 'radial-gradient(circle at 50% 42%,#2f9a72 0%,#1d6f52 55%,#0d3b2e 100%)' : 'transparent'}">
<img src="${dataUrl(svg)}" style="display:block;width:${px - 2 * pay}px;height:${px - 2 * pay}px;margin:${pay}px"></body></html>`;

/** ICO: başlık + dizin, her katman PNG olarak gömülü (Vista'dan beri bütün tarayıcılar okur). */
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let off = head.length;
  pngs.forEach(({ px, buf }, i) => {
    const e = 6 + 16 * i;
    head[e] = px; head[e + 1] = px; head[e + 2] = 0; head[e + 3] = 0;
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(buf.length, e + 8); head.writeUInt32LE(off, e + 12);
    off += buf.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.buf)]);
}

const PORT = 9400 + Math.floor(Math.random() * 400);
const ud = mkdtempSync(join(tmpdir(), 'kut-simge-'));
const ch = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${ud}`, `--remote-debugging-port=${PORT}`, 'about:blank'], { stdio: 'ignore' });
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
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    wait.set(i, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  await send('Page.enable');
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  /** html'i px×px çizer, PNG döndürür. */
  async function cek(html, px) {
    await send('Emulation.setDeviceMetricsOverride', { width: px, height: px, deviceScaleFactor: 1, mobile: false });
    await send('Runtime.evaluate', { expression: `document.open();document.write(${JSON.stringify(html)});document.close()` });
    const ok = await send('Runtime.evaluate', { expression: "document.images[0].decode().then(()=>1)", awaitPromise: true, returnByValue: true });
    if (ok.result.value !== 1) throw new Error('çizim yüklenmedi');
    const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: px, height: px, scale: 1 } });
    return Buffer.from(data, 'base64');
  }
  const katman = [
    { px: 16, buf: await cek(sayfa('okey-16.svg', 16), 16) },
    { px: 32, buf: await cek(sayfa('okey.svg', 32), 32) },
    { px: 48, buf: await cek(sayfa('okey.svg', 48), 48) },
  ];
  writeFileSync(join(PUB, 'favicon.ico'), ico(katman));
  // iPhone: saydamlık olmamalı; keçe zemin, taş ortada (iOS köşeyi keser, kenar boşluğu bu yüzden geniş)
  writeFileSync(join(PUB, 'apple-touch-icon.png'), await cek(sayfa('okey.svg', 180, { kece: true, pay: 24 }), 180));
  copyFileSync(join(SRC, 'okey.svg'), join(PUB, 'favicon.svg'));
  ws.close();
  console.log('public/favicon.ico (16 sade, 32, 48), favicon.svg, apple-touch-icon.png (180) yazıldı');
} finally {
  ch.kill();
  await sleep(300);
  try { rmSync(ud, { recursive: true, force: true }); } catch {}
}
