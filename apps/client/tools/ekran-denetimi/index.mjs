#!/usr/bin/env node
// K25a yayın öncesi ekran denetimi: `npm run ekran-denetimi`
// 1) oyunu deneme kipinde derler (VITE_E2E=1, geçici klasöre) ve yerelde sunar,
// 2) sistemdeki Chrome/Edge'i başsız açar, cihaz matrisindeki her boyutta oyunun ekranlarını gezer,
// 3) kesilme, bindirme, ortalama, en küçük yazı ve dokunma hedefini ölçer; CPU 4×/6× yavaşlatmayla başarımı,
//    derlenmiş dosyalarda iOS 15 / eski Android uyumunu tarar; rapor yazar. Eşik aşılırsa çıkış kodu 1.
// Seçenekler: --hizli (4 cihaz) · --cihaz a,b · --durum a,b · --basarim-yok · --uyum-yok · --goruntu
//             --url http://… (derleme/sunucu yerine çalışan sunucu; __game açık olmalı) · --cikti <klasör>
//             --basarim-uyari (başarım bütçesi raporlanır ama çıkış kodunu belirlemez)
//             --taban-yaz (bu koşunun ekran bulgularını bilinen.json'a yazar; sonraki koşular yalnız YENİ bulguda 1 döner)
// Taban çizgisi: bilinen.json'daki ekran bulguları (tür|durum|öğe) raporda "bilinen" diye ayrılır, çıkış kodunu
// belirlemez. Bilinen bir bulgu yeni bir cihazda çıkarsa yeni sayılmaz (öğe aynı); yeni öğe/durum yeni sayılır.
// deploy.yml'ye bağlı DEĞİLDİR (K25a kararı); elle ya da yayın öncesi çalıştırılır.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tarayiciAc } from './cdp.mjs';
import { AG, BUTCE, CIHAZLAR, ESIK } from './matris.mjs';
import { uyumTara } from './uyum.mjs';

const BURASI = dirname(fileURLToPath(import.meta.url));
const ISTEMCI = resolve(BURASI, '../..');
const arg = process.argv.slice(2);
const bayrak = (a) => arg.includes(a);
const deger = (a) => {
  const i = arg.indexOf(a);
  return i >= 0 ? arg[i + 1] : null;
};
const CIKTI = resolve(deger('--cikti') ?? join(BURASI, 'rapor'));
const HIZLI = ['iphone-mini', 'ipad-9', 'android-kucuk', 'masaustu-720'];
const secilen = deger('--cihaz')?.split(',') ?? (bayrak('--hizli') ? HIZLI : null);
const cihazlar = secilen ? CIHAZLAR.filter((c) => secilen.includes(c.kisa)) : CIHAZLAR;
const SAYFA = readFileSync(join(BURASI, 'sayfa.js'), 'utf8');
const TABAN = join(BURASI, 'bilinen.json');
const bilinen = (() => {
  try {
    return new Set(JSON.parse(readFileSync(TABAN, 'utf8')).bulgular);
  } catch {
    return new Set();
  }
})();
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(...a);

const UA = {
  iosTel: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Safari/605.1.15',
  andTel: 'Mozilla/5.0 (Linux; Android 9; SM-A505F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  andTab: 'Mozilla/5.0 (Linux; Android 9; SM-T510) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
};
const uaFor = (c) => (c.platform === 'ios' ? (c.oran === '4:3' || c.oran === '3:2' ? UA.ipad : UA.iosTel) : c.platform === 'android' ? (c.w >= 1200 ? UA.andTab : UA.andTel) : null);

// ------------------------------------------------------------------ derleme + sunucu

function calistir(args, env = {}) {
  return new Promise((res, rej) => {
    const p = spawn(process.execPath, args, { cwd: ISTEMCI, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let o = '';
    p.stdout.on('data', (d) => (o += d));
    p.stderr.on('data', (d) => (o += d));
    p.on('exit', (c) => (c === 0 ? res(o) : rej(new Error('komut başarısız:\n' + o.slice(-2000)))));
  });
}

async function sunucuKur() {
  const req = createRequire(join(ISTEMCI, 'package.json'));
  const vite = join(dirname(req.resolve('vite/package.json')), 'bin', 'vite.js');
  const dist = mkdtempSync(join(tmpdir(), 'kut-denetim-dist-'));
  log('· derleniyor (VITE_E2E=1) →', dist);
  await calistir([vite, 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'warn'], { VITE_E2E: '1' });
  const port = 5317 + Math.floor(Math.random() * 400);
  const p = spawn(process.execPath, [vite, 'preview', '--outDir', dist, '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: ISTEMCI, stdio: 'ignore' });
  const url = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(url)).ok) break;
    } catch {}
    await bekle(150);
  }
  return {
    url,
    dist,
    kapat: () => {
      p.kill();
      try {
        rmSync(dist, { recursive: true, force: true });
      } catch {}
    },
  };
}

// ------------------------------------------------------------------ sayfa işlemleri

async function cihazKur(sayfa, c) {
  const mobil = c.platform !== 'masaustu';
  await sayfa.send('Emulation.setDeviceMetricsOverride', {
    width: c.w,
    height: c.h,
    deviceScaleFactor: c.dpr,
    mobile: mobil,
    screenWidth: c.w,
    screenHeight: c.h,
    screenOrientation: mobil ? { type: 'landscapePrimary', angle: 90 } : { type: 'landscapePrimary', angle: 0 },
  });
  await sayfa.send('Emulation.setTouchEmulationEnabled', { enabled: mobil, maxTouchPoints: mobil ? 5 : 1 });
  const ua = uaFor(c);
  await sayfa.send('Emulation.setUserAgentOverride', { userAgent: ua ?? '' });
}

async function ac(sayfa, url, origin) {
  await sayfa.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' });
  await sayfa.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    try {
      if (await sayfa.ev('!!(window.__denetim && window.__denetim.hazir())', 5000)) return true;
    } catch {}
    await bekle(150);
  }
  throw new Error('oyun 60 sn içinde açılmadı');
}

// ------------------------------------------------------------------ ana akış

async function main() {
  const t0 = Date.now();
  mkdirSync(CIKTI, { recursive: true });
  const url0 = deger('--url');
  const sunucu = url0 ? { url: url0, dist: null, kapat: () => {} } : await sunucuKur();
  const origin = new URL(sunucu.url).origin;
  const { sayfa, kapat, yol } = await tarayiciAc();
  log('· tarayıcı:', yol);
  const hatalar = []; // yakalanmamış istisnalar (kusur)
  const konsol = []; // console.error (bilgi: ör. sunucu yokken bağlantı denemeleri)
  let cihazAdi = '';
  await sayfa.send('Page.enable');
  await sayfa.send('Runtime.enable');
  await sayfa.send('Performance.enable');
  sayfa.on('Runtime.exceptionThrown', (p) => hatalar.push({ cihaz: cihazAdi, metin: (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text ?? '').split('\n')[0] }));
  sayfa.on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') konsol.push({ cihaz: cihazAdi, metin: p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300) });
  });
  await sayfa.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.__denetimEsik=${JSON.stringify(ESIK)};(function(){var f=function(){var b=document.getElementById('boot');if(b&&b.classList.contains('done')){window.__acilisMs=performance.now();return;}setTimeout(f,20)};setTimeout(f,20)})();\n${SAYFA}`,
  });

  const sonuc = { tarih: new Date().toISOString(), url: sunucu.url, cihazlar: [], basarim: [], uyum: [], hatalar, konsol };
  let gpu = null;
  const durumSecim = deger('--durum')?.split(',');

  for (const c of cihazlar) {
    cihazAdi = c.kisa;
    log(`· ${c.ad} (${c.w}×${c.h} @${c.dpr})`);
    await cihazKur(sayfa, c);
    const kayit = { ...c, durumlar: {} };
    try {
      await ac(sayfa, sunucu.url, origin);
      gpu ??= await sayfa.ev('__denetim.bilgi()');
      const durumlar = (await sayfa.ev('__denetim.durumlar')).filter((d) => !durumSecim || durumSecim.includes(d));
      for (const d of durumlar) {
        try {
          kayit.durumlar[d] = await sayfa.ev(`(async () => { await __denetim.git(${JSON.stringify(d)}); return __denetim.olc(); })()`, 60000);
          if (bayrak('--goruntu')) {
            const g = await sayfa.send('Page.captureScreenshot', { format: 'jpeg', quality: 72 });
            mkdirSync(join(CIKTI, 'goruntu', c.kisa), { recursive: true });
            writeFileSync(join(CIKTI, 'goruntu', c.kisa, d + '.jpg'), Buffer.from(g.data, 'base64'));
          }
        } catch (e) {
          kayit.durumlar[d] = { acilamadi: String(e.message).slice(0, 300) };
          // sayfa takıldıysa yeniden aç
          try {
            await ac(sayfa, sunucu.url, origin);
          } catch {}
        }
      }
    } catch (e) {
      kayit.hata = String(e.message);
    }
    sonuc.cihazlar.push(kayit);
  }

  // başarım: orta (CPU 4×) ve düşük (CPU 6×) Android
  if (!bayrak('--basarim-yok')) {
    for (const [sinif, b] of Object.entries(BUTCE)) {
      const c = CIHAZLAR.find((x) => x.kisa === (sinif === 'orta' ? 'android-20-9' : 'android-kucuk'));
      cihazAdi = 'basarim-' + sinif;
      log(`· başarım: ${sinif} (CPU ${b.cpu}×, ${c.ad})`);
      const r = { sinif, cihaz: c.ad, cpu: b.cpu, butce: b };
      try {
        await cihazKur(sayfa, c);
        await sayfa.send('Network.enable');
        await sayfa.send('Network.setCacheDisabled', { cacheDisabled: true });
        await sayfa.send('Network.emulateNetworkConditions', { offline: false, ...AG });
        await sayfa.send('Emulation.setCPUThrottlingRate', { rate: b.cpu });
        await ac(sayfa, sunucu.url, origin);
        for (let i = 0; i < 100 && r.ilkAcilisMs == null; i++) {
          r.ilkAcilisMs = await sayfa.ev('window.__acilisMs == null ? null : Math.round(window.__acilisMs)');
          if (r.ilkAcilisMs == null) await bekle(200);
        }
        await sayfa.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
        r.menu = await sayfa.ev('(async () => { await __denetim.git("menu"); return __denetim.kare(3000); })()', 90000);
        r.dagitim = await sayfa.ev('(async () => { const c = __game.scene.getScenes(true)[0]; c.scene.start("table", { mode: "solo", seed: 44 }); await new Promise(r => setTimeout(r, 300)); return __denetim.kare(4000); })()', 90000);
        r.masa = await sayfa.ev('(async () => { await __denetim.git("masa-tekli"); return __denetim.kare(5000); })()', 120000);
        const m = await sayfa.send('Performance.getMetrics');
        const v = Object.fromEntries(m.metrics.map((x) => [x.name, x.value]));
        r.bellekMB = Math.round((v.JSHeapUsedSize ?? 0) / 1048576);
        r.dom = v.Nodes;
      } catch (e) {
        r.hata = String(e.message).slice(0, 300);
      }
      await sayfa.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await sayfa.send('Network.setCacheDisabled', { cacheDisabled: false }).catch(() => {});
      sonuc.basarim.push(r);
    }
  }

  if (!bayrak('--uyum-yok') && sunucu.dist) sonuc.uyum = uyumTara(sunucu.dist);
  sonuc.gpu = gpu;
  await kapat();
  sunucu.kapat();
  sonuc.sureSn = Math.round((Date.now() - t0) / 1000);

  const { md, kusur, anahtarlar } = rapor(sonuc);
  if (bayrak('--taban-yaz')) {
    writeFileSync(TABAN, JSON.stringify({ not: 'K25a/K27 taban çizgisi: bilinen ekran bulguları (tür|durum|öğe). npm run ekran-denetimi -- --taban-yaz ile yenilenir.', tarih: sonuc.tarih, bulgular: [...anahtarlar].sort() }, null, 1) + '\n');
    log(`· taban çizgisi yazıldı: ${TABAN} (${anahtarlar.size} bulgu)`);
  }
  writeFileSync(join(CIKTI, 'rapor.json'), JSON.stringify(sonuc, null, 1));
  writeFileSync(join(CIKTI, 'rapor.md'), md);
  log('\n' + md.split('\n## ')[0]);
  log(`· rapor: ${join(CIKTI, 'rapor.md')}`);
  process.exitCode = kusur ? 1 : 0;
}

// ------------------------------------------------------------------ rapor

function rapor(s) {
  const n = s.cihazlar.length;
  const grup = new Map(); // tür|durum|ne → { tür, durum, ne, ayrinti, cihaz: Set }
  const ekle = (tur, durum, ne, ayrinti, cihaz) => {
    const k = tur + '|' + durum + '|' + ne;
    if (!grup.has(k)) grup.set(k, { tur, durum, ne, ayrinti, cihaz: new Set(), en: ayrinti });
    const g = grup.get(k);
    g.cihaz.add(cihaz);
    if (tur === 'dokunma' && ayrinti.min < g.en.min) g.en = ayrinti;
  };
  const satirC = [];
  for (const c of s.cihazlar) {
    let minCss = null;
    for (const [d, o] of Object.entries(c.durumlar)) {
      if (o.acilamadi) {
        ekle('açılamadı', d, o.acilamadi, {}, c.kisa);
        continue;
      }
      for (const x of o.kesilme) ekle('kesilme', d, x.ne + ' — ' + x.neden, x, c.kisa);
      for (const x of o.bindirme) ekle('bindirme', d, x.a + ' × ' + x.b, x, c.kisa);
      for (const x of o.ortalama) ekle('ortalama', d, x.ne, x, c.kisa);
      for (const x of o.kucukYazi) ekle('küçük yazı', d, x.ne, x, c.kisa);
      for (const x of o.icBosluk ?? []) ekle('iç boşluk', d, x.ne + (x.neden ? ' — ' + x.neden : ''), x, c.kisa);
      for (const x of o.dul ?? []) ekle('dul satır', d, x.ne, x, c.kisa);
      for (const x of o.kontur ?? []) ekle('kontur kırpılması', d, x.ne, x, c.kisa);
      const esik = ESIK.dokunma[c.platform];
      if (esik) for (const x of o.dokunma) if (Math.min(x.w, x.h) < esik - 0.05) ekle('dokunma', d, x.ne, { w: x.w, h: x.h, min: Math.min(x.w, x.h), esik }, c.kisa);
      if (o.minYazi && (minCss == null || o.minYazi.css < minCss.css)) minCss = { ...o.minYazi, durum: d };
    }
    if (c.hata) ekle('açılamadı', '—', c.hata, {}, c.kisa);
    const ilk = Object.values(c.durumlar).find((o) => o.tuval);
    satirC.push(`| ${c.ad} | ${c.w}×${c.h} @${c.dpr} | ${c.oran} | ${c.platform} | ${ilk ? ilk.tuval[2] + '×' + ilk.tuval[3] : '—'} | ${ilk ? ilk.k : '—'} | ${minCss ? `${minCss.css} (${minCss.px} px, ${minCss.durum})` : '—'} | ${ESIK.dokunma[c.platform] ?? '—'} |`);
  }
  const hepsi = [...grup.values()];
  // öğe adındaki değişken etiketler (avatar emojisi, KP/puan sayısı) koşudan koşuya değişir: harfsiz etiket "…",
  // sayılar "#" olur; yoksa aynı bulgu her koşuda yeni sayılırdı
  const norm = (ne) => ne.replace(/"([^"]*)"/g, (_, t) => (/\p{L}/u.test(t) ? `"${t.replace(/\d[\d.,]*/g, '#')}"` : '"…"'));
  const anahtar = (g) => g.tur + '|' + g.durum + '|' + norm(g.ne);
  hepsi.forEach((g) => (g.bilinen = g.tur !== 'açılamadı' && bilinen.has(anahtar(g))));
  const yeni = hepsi.filter((g) => !g.bilinen);
  const say = (t) => hepsi.filter((g) => g.tur === t).length;
  const sayYeni = (t) => yeni.filter((g) => g.tur === t).length;
  const basarimUyari = bayrak('--basarim-uyari');
  const basarimKusur = s.basarim.filter((b) => b.butce.zorunlu && !basarimUyari && (b.hata || b.masa?.fps < b.butce.masaFps || b.ilkAcilisMs > b.butce.ilkAcilisMs || b.bellekMB > b.butce.bellekMB));
  const uyumKirar = s.uyum.filter((u) => u.tur === 'kırar');
  const turler = ['açılamadı', 'kesilme', 'bindirme', 'ortalama', 'küçük yazı', 'dokunma', 'iç boşluk', 'dul satır', 'kontur kırpılması'];
  const kusur = yeni.length > 0 || basarimKusur.length > 0 || uyumKirar.length > 0 || s.hatalar.length > 0;
  const L = [];
  L.push(`# Ekran denetimi — ${kusur ? '✗ eşik aşıldı (çıkış kodu 1)' : '✓ temiz'}`);
  L.push('');
  L.push(`${s.tarih} · ${n} cihaz · ${s.sureSn} sn · ${s.gpu?.gpu ?? ''}`);
  L.push('');
  L.push(`- ${turler.map((t) => `${t}: ${say(t)}`).join(' · ')}`);
  L.push(`- yeni (taban çizgisinde olmayan): ${turler.map((t) => `${t}: ${sayYeni(t)}`).join(' · ')}${bilinen.size ? '' : ' — bilinen.json yok, hepsi yeni sayıldı'}`);
  L.push(`- başarım bütçesi aşımı (CPU 4×): ${basarimKusur.length}${basarimUyari ? ' (--basarim-uyari: çıkış kodunu belirlemez)' : ''} · uyum "kırar": ${uyumKirar.length} · sayfa hatası: ${s.hatalar.length}`);
  L.push('');
  L.push('## Cihaz matrisi');
  L.push('');
  L.push('| Cihaz | CSS görünüm | Oran | Platform | Tuval (CSS) | CSS/dünya px | En küçük yazı (CSS px) | Dokunma eşiği (CSS px) |');
  L.push('|---|---|---|---|---|---|---|---|');
  L.push(...satirC);
  L.push('');
  L.push(`Eşikler: ortalama ≤ ${ESIK.ortalama} px · en küçük yazı ${ESIK.enKucukYazi} dünya px · dokunma iOS ${ESIK.dokunma.ios} pt / Android ${ESIK.dokunma.android} dp · bindirme > ${ESIK.bindirme} px · iç boşluk pencerede ≥ ${ESIK.icBosluk.pencere} (HTML telefonda ${ESIK.icBosluk.telefon}), kartta yan ≥ ${ESIK.icBosluk.kartYan} / üst-alt ≥ ${ESIK.icBosluk.kartDikey}, satır ≤ %${Math.round(ESIK.icBosluk.satir * 100)} · dul satır yok.`);
  for (const t of turler) {
    const g = hepsi.filter((x) => x.tur === t).sort((a, b) => b.cihaz.size - a.cihaz.size || a.durum.localeCompare(b.durum));
    if (!g.length) continue;
    L.push('');
    L.push(`## ${t} (${g.length})`);
    L.push('');
    L.push('| Durum | Öğe | Ölçü | Cihaz | Taban |');
    L.push('|---|---|---|---|---|');
    for (const x of g) {
      const a = x.tur === 'dokunma' ? `${x.en.w}×${x.en.h} CSS px (eşik ${x.en.esik})` : x.tur === 'ortalama' ? `dx ${x.ayrinti.dx} · dy ${x.ayrinti.dy}` : x.tur === 'bindirme' ? `${x.ayrinti.w}×${x.ayrinti.h} px` : x.tur === 'küçük yazı' ? `${x.ayrinti.px} px (${x.ayrinti.css} CSS)` : x.tur === 'iç boşluk' ? (x.ayrinti.oran ? `%${x.ayrinti.oran} (eşik %${x.ayrinti.esik}) · ${x.ayrinti.kap}` : `yan ${x.ayrinti.yan ?? '—'} · üst-alt ${x.ayrinti.dikey ?? '—'} (eşik ${x.ayrinti.esik}) · ${x.ayrinti.kap}`) : x.tur === 'dul satır' ? `son satır "${x.ayrinti.son}"` : x.tur === 'kontur kırpılması' ? `${x.ayrinti.kenar} kenar` : x.ayrinti.kutu ? x.ayrinti.kutu.join(', ') : '';
      L.push(`| ${x.durum} | ${x.ne.replace(/\|/g, '/')} | ${a} | ${x.cihaz.size === n ? 'hepsi' : [...x.cihaz].join(', ')} | ${x.bilinen ? 'bilinen' : '**yeni**'} |`);
    }
  }
  L.push('');
  L.push('## Başarım');
  L.push('');
  if (!s.basarim.length) L.push('(atlandı)');
  else {
    L.push('| Sınıf | Cihaz | CPU | İlk açılış (ms) | Menü fps | Dağıtım fps (p95 ms) | Masa fps (p95 ms) | Bellek (MB) | Bütçe | Sonuç |');
    L.push('|---|---|---|---|---|---|---|---|---|---|');
    for (const b of s.basarim) {
      const ok = !b.hata && b.masa?.fps >= b.butce.masaFps && b.ilkAcilisMs <= b.butce.ilkAcilisMs && b.bellekMB <= b.butce.bellekMB;
      L.push(`| ${b.sinif} | ${b.cihaz} | ${b.cpu}× | ${b.ilkAcilisMs ?? '—'} | ${b.menu?.fps ?? '—'} | ${b.dagitim ? `${b.dagitim.fps} (${b.dagitim.p95})` : '—'} | ${b.masa ? `${b.masa.fps} (${b.masa.p95})` : '—'} | ${b.bellekMB ?? '—'} | ≥${b.butce.masaFps} fps · ≤${b.butce.ilkAcilisMs} ms · ≤${b.butce.bellekMB} MB${b.butce.zorunlu ? '' : ' (uyarı)'} | ${b.hata ? '✗ ' + b.hata : ok ? '✓' : b.butce.zorunlu ? '✗' : '⚠'} |`);
    }
    L.push('');
    L.push(`Ağ: ${Math.round((AG.downloadThroughput * 8) / 1048576)} Mbit/sn, ${AG.latency} ms gecikme, önbelleksiz (yalnız ilk açılışta). Çizici: ${s.gpu?.gpu ?? '?'} — başsız tarayıcıda yazılım çizimi (SwiftShader) çıkarsa kare hızı gerçek cihazdan kötümser olur; CPU yavaşlatma yalnız ana iş parçacığını yavaşlatır.`);
  }
  L.push('');
  L.push('## Uyum taraması (iOS 15.0 · Chrome 87)');
  L.push('');
  if (!s.uyum.length) L.push('Derlenmiş dosyalarda iOS 15.0\'da olmayan özellik bulunmadı (ya da tarama atlandı).');
  else {
    L.push('| Özellik | Tür | Safari | Chrome | Dosya | Adet | Örnek |');
    L.push('|---|---|---|---|---|---|---|');
    for (const u of s.uyum) L.push(`| ${u.ozellik} | ${u.tur} | ${u.safari} | ${u.chrome} | ${u.dosya} | ${u.adet} | \`${u.ornek.replace(/[|`]/g, ' ')}\` |`);
  }
  if (s.hatalar.length) {
    L.push('');
    L.push(`## Sayfa hataları (${s.hatalar.length})`);
    L.push('');
    const say2 = new Map();
    for (const h of s.hatalar) say2.set(h.metin, (say2.get(h.metin) ?? []).concat(h.cihaz));
    for (const [m, c] of say2) L.push(`- ${m.replace(/\n/g, ' ')} — ${[...new Set(c)].join(', ')}`);
  }
  if (s.konsol.length) {
    L.push('');
    L.push(`## Konsol hata iletileri (bilgi, ${s.konsol.length})`);
    L.push('');
    const say3 = new Map();
    for (const h of s.konsol) say3.set(h.metin, (say3.get(h.metin) ?? []).concat(h.cihaz));
    for (const [m, c] of [...say3].slice(0, 20)) L.push(`- ${m.replace(/\n/g, ' ')} — ${[...new Set(c)].length} cihaz`);
  }
  return { md: L.join('\n') + '\n', kusur, anahtarlar: new Set(hepsi.filter((g) => g.tur !== 'açılamadı').map(anahtar)) };
}

main().catch((e) => {
  console.error('ekran denetimi çalışamadı:', e);
  process.exitCode = 2;
});
