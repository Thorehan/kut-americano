/**
 * Deneme APK'sını GitHub makinesindeki sanal Android telefonunda çalıştırır (.github/workflows/sanal-telefon.yml).
 *   node sanal.mjs <profil> <apk> <testApk> <ciktiKlasoru>
 * Oyun kendi kendine bir oyun oynar; ekran görüntüleri ve kayıtlar çıktı klasörüne yazılır. Hesap ve anahtar istemez.
 */
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Ekran, cihazın doğal yönüyle yazılır (telefon dik, tablet yatay); oyun yatay açılır. */
export const PROFILLER = {
  'eski-kucuk': { ad: 'Eski ve küçük telefon', api: 31, en: 720, boy: 1280, dpi: 320 },
  'uzun-telefon': { ad: 'Uzun ekranlı telefon', api: 34, en: 1080, boy: 2400, dpi: 420 },
  'yeni-tablet': { ad: 'Yeni tablet', api: 36, en: 1920, boy: 1200, dpi: 240 },
};
const PAKET = 'com.kuralokey.app';
const SURE_DK = 35;
const TAKILMA_SN = 90;
const GORUNTU_ARASI_MS = 20_000;

/** `am instrument -r` çıktısı → testin bildirdiği nesne ve geçip geçmediği. */
export function ciktiOku(cikti) {
  const s = String(cikti ?? '');
  const m = /^INSTRUMENTATION_STATUS: kutSonuc=(\{.*\})\s*$/m.exec(s);
  let sonuc = null;
  try {
    sonuc = m ? JSON.parse(m[1]) : null;
  } catch {
    /* bozuk satır: sonuç yok sayılır */
  }
  return { sonuc, gecti: /^OK \(1 test\)\s*$/m.test(s), coktu: /Process crashed|INSTRUMENTATION_FAILED|INSTRUMENTATION_ABORTED/.test(s) };
}

/** Koşu geçti mi; değilse sade nedenler. */
export function karar({ sonuc, gecti, coktu }, kayit = '') {
  const n = [];
  if (coktu) n.push('Uygulama oyun sırasında kapandı');
  if (kayit.includes(`ANR in ${PAKET}`)) n.push('Uygulama yanıt vermedi (ANR)');
  if (!sonuc) n.push('Test sonuç bildirmedi');
  else {
    if (sonuc.neden) n.push(sonuc.neden);
    if (sonuc.durum !== 'bitti') n.push(`Oyun bitmedi (aşama: ${sonuc.asama ?? '?'})`);
    else if (!(sonuc.toplamEl > 0) || sonuc.el !== sonuc.toplamEl) n.push(`Eller eksik: ${sonuc.el}/${sonuc.toplamEl}`);
    if (!Array.isArray(sonuc.hatalar)) n.push('Hata listesi yok');
    else if (sonuc.hatalar.length) n.push(`Sayfada ${sonuc.hatalar.length} hata`);
  }
  if (!gecti && !n.length) n.push('Android testi geçmedi');
  return n;
}

export function ozetYaz(profil, { sonuc }, nedenler) {
  const p = PROFILLER[profil];
  const s = sonuc ?? {};
  return [
    `### ${p.ad}: ${nedenler.length ? 'KALDI' : 'Geçti'}`,
    ...nedenler.map((n) => `- ${n}`),
    '',
    `| Android | Tarayıcı | Ekran | El | Hamle | Süre | En uzun durgunluk |`,
    '|---|---|---|---|---|---|---|',
    `| API ${p.api} | ${s.tarayici ?? '?'} | ${p.en}×${p.boy} (${s.ekran ?? '?'}) | ${s.el ?? '?'}/${s.toplamEl ?? '?'} | ${s.hamle ?? '?'} | ${s.sureSn ?? '?'} sn | ${s.enUzunDurgunSn ?? '?'} sn |`,
    ...(s.hatalar?.length ? ['', '```', ...s.hatalar.map((h) => String(h).replaceAll('```', "'''").slice(0, 300)), '```'] : []),
    '',
    '',
  ].join('\n');
}

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

async function calistir(profil, apk, testApk, cikti) {
  const p = PROFILLER[profil];
  if (!p) throw new Error(`Bilinmeyen profil. Seçenekler: ${Object.keys(PROFILLER).join(', ')}`);
  const sdk = process.env.ANDROID_HOME;
  if (!sdk) throw new Error('ANDROID_HOME yok.');
  mkdirSync(cikti, { recursive: true });
  const arac = (ad) => join(sdk, 'cmdline-tools', 'latest', 'bin', ad);
  const ADB = join(sdk, 'platform-tools', 'adb');
  const kos = (komut, args, ek = {}) => {
    const r = spawnSync(komut, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 600_000, ...ek });
    if (r.status !== 0) throw new Error(`${komut.split('/').pop()} ${args[0]} başarısız: ${String(r.stderr || r.stdout || r.error?.message).slice(-600)}`);
    return r.stdout;
  };
  const adb = (...a) => kos(ADB, a, { timeout: 240_000 });
  // olmazsa da sürsün diye (görüntü, kayıt)
  const dene = (...a) => spawnSync(ADB, a, { maxBuffer: 256 * 1024 * 1024, timeout: 60_000 });

  const imaj = `system-images;android-${p.api};google_apis;x86_64`;
  console.log(`${p.ad}: Android API ${p.api} hazırlanıyor`);
  spawnSync(arac('sdkmanager'), ['--licenses'], { input: 'y\n'.repeat(50) });
  kos(arac('sdkmanager'), ['--install', imaj, 'emulator', 'platform-tools'], { input: 'y\n'.repeat(20) });
  const evi = join(homedir(), '.android', 'avd');
  mkdirSync(evi, { recursive: true });
  const env = { ...process.env, ANDROID_AVD_HOME: evi };
  kos(arac('avdmanager'), ['create', 'avd', '--force', '-n', 'kut', '-k', imaj], { input: 'no\n', env });
  appendFileSync(join(evi, 'kut.avd', 'config.ini'), ['', `hw.lcd.width=${p.en}`, `hw.lcd.height=${p.boy}`, `hw.lcd.density=${p.dpi}`, 'hw.ramSize=4096', 'hw.cpu.ncore=4', 'hw.keyboard=yes', 'disk.dataPartition.size=4096M', ''].join('\n'));

  const emu = spawn(join(sdk, 'emulator', 'emulator'), ['-avd', 'kut', '-no-window', '-no-audio', '-no-boot-anim', '-no-snapshot', '-camera-back', 'none', '-gpu', 'swiftshader_indirect'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let emuYazi = '';
  let emuBitti = false;
  for (const a of [emu.stdout, emu.stderr]) a.on('data', (d) => (emuYazi += d));
  emu.on('exit', () => (emuBitti = true));
  emu.on('error', () => (emuBitti = true));

  let bitti = false;
  try {
    const son = Date.now() + 8 * 60_000;
    for (;;) {
      if (emuBitti || Date.now() > son) throw new Error(`Sanal telefon açılmadı: ${emuYazi.slice(-600)}`);
      if (String(dene('shell', 'getprop', 'sys.boot_completed').stdout).trim() === '1') break;
      await bekle(3000);
    }
    await bekle(20_000); // ilk açılış işleri
    adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
    adb('shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed');
    adb('shell', 'wm', 'dismiss-keyguard');
    adb('install', '-r', apk);
    adb('install', '-r', testApk);
    dene('logcat', '-c');
    console.log('Oyun başladı');

    const test = spawn(ADB, ['shell', 'am', 'instrument', '-w', '-r', '-e', 'sureDk', String(SURE_DK), '-e', 'takilmaSn', String(TAKILMA_SN), `${PAKET}.test/androidx.test.runner.AndroidJUnitRunner`]);
    let yazi = '';
    test.stdout.on('data', (d) => (yazi += d));
    test.stderr.on('data', (d) => (yazi += d));
    const testSonu = new Promise((r) => {
      test.on('exit', r);
      test.on('error', r);
    }).then(() => (bitti = true));
    const testBitis = Date.now() + (SURE_DK + 5) * 60_000;
    for (let i = 0; !bitti && Date.now() < testBitis; i++) {
      const g = dene('exec-out', 'screencap', '-p');
      if (g.stdout?.length > 1000) writeFileSync(join(cikti, `${String(i).padStart(3, '0')}.png`), g.stdout);
      await Promise.race([testSonu, bekle(GORUNTU_ARASI_MS)]);
    }
    if (!bitti) test.kill();

    writeFileSync(join(cikti, 'test.txt'), yazi);
    writeFileSync(join(cikti, 'logcat.txt'), dene('logcat', '-d', '-v', 'time').stdout ?? '');
    const okunan = ciktiOku(yazi);
    const nedenler = karar(okunan, readFileSync(join(cikti, 'logcat.txt'), 'utf8'));
    const ozet = ozetYaz(profil, okunan, nedenler);
    writeFileSync(join(cikti, 'ozet.md'), ozet);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, ozet);
    const kisa = JSON.stringify(okunan.sonuc ?? yazi.slice(-600)).slice(0, 1500);
    console.log(`::${nedenler.length ? 'error' : 'notice'} title=${p.ad}::${nedenler.length ? `KALDI: ${nedenler.join('; ')} · ` : 'Geçti · '}${kisa}`);
    return nedenler.length ? 1 : 0;
  } finally {
    dene('emu', 'kill');
    await bekle(3000);
    if (!emuBitti) emu.kill('SIGKILL');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let kod = 1;
  try {
    kod = await calistir(...process.argv.slice(2, 6));
  } catch (e) {
    console.log(`::error::${String(e instanceof Error ? e.message : e).replace(/\r?\n/g, ' ')}`);
  }
  process.exit(kod);
}
