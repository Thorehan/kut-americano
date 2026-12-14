// K31: ilk açılışın CPU profili. Denetimdeki başarım ölçümüyle aynı koşul (hızlı 4G, önbelleksiz, CPU 4×),
// küçültülmemiş derlemeyle (işlev adları okunur). Yalnız ölçer; kusur saymaz.
//   node tools/ekran-denetimi/acilis-profili.mjs [--cpu 4] [--cikti profil.json]
// Çıktı: açılış süresi, kaynakların iniş zamanları, öz süreye ve kapsayan süreye göre en pahalı işlevler.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tarayiciAc } from './cdp.mjs';
import { AG } from './matris.mjs';

const ISTEMCI = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (ad, varsayilan) => {
  const i = process.argv.indexOf(ad);
  return i > 0 ? process.argv[i + 1] : varsayilan;
};
const CPU = Number(arg('--cpu', '4'));
const CIKTI = arg('--cikti', null);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

function calistir(args, env = {}) {
  return new Promise((res, rej) => {
    const p = spawn(process.execPath, args, { cwd: ISTEMCI, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let o = '';
    p.stdout.on('data', (d) => (o += d));
    p.stderr.on('data', (d) => (o += d));
    p.on('exit', (c) => (c === 0 ? res(o) : rej(new Error('komut başarısız:\n' + o.slice(-2000)))));
  });
}

const req = createRequire(join(ISTEMCI, 'package.json'));
const vite = join(dirname(req.resolve('vite/package.json')), 'bin', 'vite.js');
const dist = mkdtempSync(join(tmpdir(), 'kut-acilis-dist-'));
console.log('· derleniyor (küçültülmeden) →', dist);
await calistir([vite, 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'warn', '--minify', 'false'], { VITE_E2E: '1' });
const port = 5717 + Math.floor(Math.random() * 200);
const srv = spawn(process.execPath, [vite, 'preview', '--outDir', dist, '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: ISTEMCI, stdio: 'ignore' });
const url = `http://127.0.0.1:${port}/`;
for (let i = 0; i < 100; i++) {
  try {
    if ((await fetch(url)).ok) break;
  } catch {}
  await bekle(100);
}

const { sayfa, kapat } = await tarayiciAc();
try {
  await sayfa.send('Page.enable');
  await sayfa.send('Network.enable');
  await sayfa.send('Network.setCacheDisabled', { cacheDisabled: true });
  await sayfa.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 360, deviceScaleFactor: 3, mobile: true });
  await sayfa.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(function(){var f=function(){var b=document.getElementById('boot');if(b&&b.classList.contains('done')){window.__acilisMs=performance.now();return;}setTimeout(f,20)};setTimeout(f,20)})();`,
  });
  await sayfa.send('Network.emulateNetworkConditions', { offline: false, ...AG });
  await sayfa.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await sayfa.send('Profiler.enable');
  await sayfa.send('Profiler.setSamplingInterval', { interval: 200 });
  await sayfa.send('Profiler.start');
  await sayfa.send('Page.navigate', { url });
  let ms = null;
  for (let i = 0; i < 150 && ms == null; i++) {
    await bekle(200);
    ms = await sayfa.ev('window.__acilisMs == null ? null : Math.round(window.__acilisMs)').catch(() => null);
  }
  const { profile } = await sayfa.send('Profiler.stop');
  await sayfa.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const kaynak = await sayfa.ev(
    `performance.getEntriesByType('resource').map(e=>[e.name.split('/').pop().slice(0,60), Math.round(e.startTime), Math.round(e.responseEnd), e.encodedBodySize])`,
  );
  // öz süre ve kapsayan süre (aynı işlev yığında iç içeyse yalnız en dıştaki sayılır)
  const dugum = new Map(profile.nodes.map((n) => [n.id, { ...n, oz: 0 }]));
  for (let i = 0; i < profile.samples.length; i++) dugum.get(profile.samples[i]).oz += (profile.timeDeltas[i] ?? 0) / 1000;
  const toplam = (n) => (n.top ??= n.oz + (n.children ?? []).reduce((a, c) => a + toplam(dugum.get(c)), 0));
  for (const n of dugum.values()) toplam(n);
  const ad = (n) => `${n.callFrame.functionName || '(adsız)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`;
  const oz = new Map();
  for (const n of dugum.values()) oz.set(ad(n), (oz.get(ad(n)) ?? 0) + n.oz);
  const kapsayan = new Map();
  const gez = (n, yigin) => {
    const k = ad(n);
    if (!yigin.has(k)) kapsayan.set(k, (kapsayan.get(k) ?? 0) + n.top);
    const y2 = new Set(yigin).add(k);
    for (const c of n.children ?? []) gez(dugum.get(c), y2);
  };
  gez(dugum.get(profile.nodes[0].id), new Set());
  const ilk = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, Math.round(v)]);
  const sonuc = { cpu: CPU, ilkAcilisMs: ms, kaynak, oz: ilk(oz, 30), kapsayan: ilk(kapsayan, 60) };
  if (CIKTI) writeFileSync(CIKTI, JSON.stringify(sonuc, null, 1));
  console.log(`İlk açılış (CPU ${CPU}×): ${ms} ms`);
  console.log('Öz süre (ms):');
  for (const [k, v] of sonuc.oz.slice(0, 15)) console.log(`  ${String(v).padStart(6)}  ${k}`);
  console.log('Kapsayan süre (ms):');
  for (const [k, v] of sonuc.kapsayan.slice(0, 30)) console.log(`  ${String(v).padStart(6)}  ${k}`);
} finally {
  await kapat();
  srv.kill();
  try {
    rmSync(dist, { recursive: true, force: true });
  } catch {}
}
