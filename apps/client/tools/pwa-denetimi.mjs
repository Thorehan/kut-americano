// K34: derlenmiş web oyununun "yüklenebilir uygulama" ölçütlerini başsız Chrome / Edge ile denetler.
// Bağımlılık ve indirme yok. Önce `npm run build`, sonra:  node apps/client/tools/pwa-denetimi.mjs
// dist/ yerel bir sunucuda yayındaki gibi ALT YOL altında (/kut-americano/) sunulur; localhost güvenli köken sayılır.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tarayiciAc } from './ekran-denetimi/cdp.mjs';

const DIST = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const ALT = '/kut-americano/';
const TUR = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.webp': 'image/webp', '.jpg': 'image/jpeg' };

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('dist/index.html yok: önce npm run build');
  process.exit(2);
}
const sunucu = createServer((req, res) => {
  const yol = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (!yol.startsWith(ALT)) return res.writeHead(404).end();
  const dosya = normalize(join(DIST, yol.slice(ALT.length) || 'index.html'));
  if (!dosya.startsWith(DIST) || !existsSync(dosya) || !statSync(dosya).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TUR[extname(dosya)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(readFileSync(dosya));
});
await new Promise((r) => sunucu.listen(0, '127.0.0.1', r));
const kok = `http://localhost:${sunucu.address().port}${ALT}`;

const satirlar = [];
let hata = 0;
const yaz = (ok, ad, ek = '') => {
  satirlar.push(`${ok ? 'OK  ' : 'HATA'} ${ad}${ek ? ' · ' + ek : ''}`);
  if (!ok) hata++;
};
const bilgi = (ad, ek) => satirlar.push(`BİLGİ ${ad} · ${ek}`);

const { sayfa, kapat, yol } = await tarayiciAc();
try {
  await sayfa.send('Page.enable');
  // kurulum istemi olayı sayfa açılırken gelebilir: betikten önce dinleyici
  await sayfa.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__bip = 0; addEventListener("beforeinstallprompt", () => window.__bip++);' });
  await sayfa.send('Page.navigate', { url: kok });
  await new Promise((r) => setTimeout(r, 4000));

  const m = await sayfa.send('Page.getAppManifest');
  yaz(!!m.url && m.url === kok + 'manifest.webmanifest', 'manifest bağlı ve kökte', m.url || 'yok');
  yaz(!(m.errors ?? []).length, 'manifest ayrıştırma hatasız', (m.errors ?? []).map((e) => e.message).join(' | '));
  const veri = m.data ? JSON.parse(m.data) : {};
  yaz(veri.name === 'Küt: Kural Okey' && veri.short_name === 'Küt', 'ad / kısa ad', `${veri.name} / ${veri.short_name}`);
  yaz(new URL(veri.start_url, m.url).href === kok && new URL(veri.scope, m.url).href === kok, 'start_url ve scope alt yola çözülüyor', `${new URL(veri.start_url ?? '', m.url).href}`);
  yaz(['fullscreen', 'standalone', 'minimal-ui'].includes(veri.display), 'display kurulabilir değerde', veri.display);
  yaz(veri.orientation === 'landscape', 'yatay', veri.orientation);
  for (const ic of veri.icons ?? []) {
    const u = new URL(ic.src, m.url).href;
    const boy = await sayfa.ev(`new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth + 'x' + i.naturalHeight); i.onerror = () => r('yüklenmedi'); i.src = ${JSON.stringify(u)}; })`);
    yaz(boy === ic.sizes, `simge ${ic.src} (${ic.purpose})`, boy);
  }
  const amac = (p, s) => (veri.icons ?? []).some((i) => i.purpose === p && i.sizes === s);
  yaz(amac('any', '192x192') && amac('any', '512x512'), '192 ve 512 simge (any)');
  yaz(amac('maskable', '192x192') && amac('maskable', '512x512'), '192 ve 512 simge (maskable, ayrı kayıt)');
  const apple = await sayfa.ev(`(async () => { const l = document.querySelector('link[rel="apple-touch-icon"]'); if (!l) return 'yok'; const r = await fetch(l.href); return r.status + ' ' + r.headers.get('content-type'); })()`);
  yaz(apple === '200 image/png', 'apple-touch-icon', apple);

  const k = await sayfa.send('Page.getInstallabilityErrors');
  const hatalar = (k.installabilityErrors ?? []).map((e) => e.errorId);
  yaz(hatalar.length === 0, 'Chrome kurulabilirlik hatası yok (Page.getInstallabilityErrors)', hatalar.join(', '));

  const sw = await sayfa.ev(`navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then((r) => r.length) : -1`);
  yaz(sw === 0, 'service worker kayıtlı değil', String(sw));
  const surum = await sayfa.ev(`fetch('version.json', { cache: 'no-store' }).then((r) => r.json()).then((j) => typeof j.id === 'string' && typeof j.builtAt === 'string')`);
  yaz(surum === true, 'version.json yerinde');

  // kurulum istemi: Chrome kullanıcı etkileşimi ister; bir dokunuş benzetilir ve beklenir
  await sayfa.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 200, y: 200, button: 'left', clickCount: 1 });
  await sayfa.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 200, y: 200, button: 'left', clickCount: 1 });
  let bip = 0;
  for (let i = 0; i < 70 && !bip; i++) {
    await new Promise((r) => setTimeout(r, 500));
    bip = await sayfa.ev('window.__bip');
  }
  bilgi('beforeinstallprompt (service worker olmadan, başsız tarayıcı, 35 sn)', bip ? `GELDİ (${bip})` : 'gelmedi');
} finally {
  await kapat();
  sunucu.close();
}
console.log(`tarayıcı: ${yol}\nadres: ${kok}`);
console.log(satirlar.join('\n'));
console.log(hata ? `${hata} HATA` : 'hepsi geçti');
process.exit(hata ? 1 : 0);
