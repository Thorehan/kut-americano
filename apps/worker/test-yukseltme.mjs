// Eski hesap yükseltme denemesi: önceki sürüm yerel sunucuda (workerd) hesapları yazar, bu sürüm aynı kayıtları açar;
// sonra parça kutularının ve ücretli Pass yolunun kapalı / test / açık / dur kipleri denenir
// (adımlar: test-local-parca.mjs, test-local-ucretli.mjs); en sonda ilk oyuncu ödülü (test-local-ilk.mjs).
// Arada: önceki sürümün sakladığı sağlayıcı adresi bu sürümde siliniyor mu (test-local-adres.mjs).
// Arada: yalnız yapımcıya açık işler (test-local-yetki.mjs), günlük sayaçlar (test-local-sayac.mjs), genel istek sınırı (test-local-sinir.mjs),
// günlük ödül sınırı (test-local-odul.mjs).
// Bulutta "Aday testi" koşar; elle: node apps/worker/test-yukseltme.mjs [önceki sürüm, varsayılan origin/main]
// Sürüm AYNI klasörde değiştirilir: @kut/core bağlantısı klasöre göredir, yan yana kopyada eski sürüm yeni çekirdeği
// kullanırdı. Bu yüzden kaydedilmemiş değişiklik varken çalışmaz; bitince başlangıçtaki dala döner.
// Oranlar uydurmadır. Deneme kodu her koşuda rastgeledir; hesap anahtarları yalnız geçici dosyada durur, çıktıda gizlenir.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WIN = process.platform === 'win32';
const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PORT = 8797;
const ADRES = `http://127.0.0.1:${PORT}`;
const git = (...a) => execFileSync('git', a, { cwd: KOK, encoding: 'utf8' }).trim();
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const AYAR = JSON.stringify({
  dagilim: { seyrek: 60, nadir: 30, efsane: 10 }, tekrar: 10, kp: { seyrek: 50, nadir: 200, efsane: 500 }, acik: { seyrek: 2, nadir: 1, efsane: 1 },
  sira: [40, 30, 20, 10], gunluk: 2, bekleyen: 4, gunAra: 6, fiyat: 800, hafta: 1, video: { sayi: 5, ara: 0 },
});
const KOD = `yerel-${randomBytes(14).toString('hex')}`;
const SIFRE = `yerel-${randomBytes(14).toString('hex')}`;

if (git('status', '--porcelain', '--untracked-files=no')) {
  console.error('Kaydedilmemiş değişiklik var: önce commit.');
  process.exit(1);
}
const YENI = git('rev-parse', 'HEAD');
const DONUS = spawnSync('git', ['symbolic-ref', '--short', '-q', 'HEAD'], { cwd: KOK, encoding: 'utf8' }).stdout.trim() || YENI;
const ESKI = git('rev-parse', `${process.argv[2] ?? 'origin/main'}^{commit}`);

const dizin = mkdtempSync(join(tmpdir(), 'kut-yukseltme-'));
const BETIKLER = ['parca', 'ucretli', 'ilk', 'gizlilik', 'adres', 'yetki', 'sayac', 'sinir', 'ekmasa', 'masamac', 'kadro', 'odul', 'siratek', 'kpdefter', 'oyunsayi'];
const hesaplar = BETIKLER.map((b) => join(dizin, `${b}.json`));
for (const b of BETIKLER) copyFileSync(join(KOK, `apps/worker/test-local-${b}.mjs`), join(dizin, `${b}.mjs`)); // eski sürüme geçince dosya değişebilir

/** Hesap kimliği, anahtarı ve deneme kodu herkese açık kayda yazılmaz. */
function gizle(s) {
  const gizli = [KOD, SIFRE];
  for (const dosya of hesaplar) if (existsSync(dosya)) for (const h of Object.values(JSON.parse(readFileSync(dosya, 'utf8')))) if (h?.token) gizli.push(h.token, ...h.token.split('.'), h.id);
  return gizli.filter((x) => typeof x === 'string' && x.length > 5).sort((a, b) => b.length - a.length).reduce((t, x) => t.replaceAll(x, '***'), s);
}

function wranglerYolu() {
  for (let d = KOK; ; d = dirname(d)) {
    const y = join(d, 'node_modules/wrangler/bin/wrangler.js');
    if (existsSync(y)) return y;
    if (dirname(d) === d) throw new Error('wrangler bulunamadı (npm ci)');
  }
}

let sunucu = null;
async function kapat() {
  const s = sunucu;
  sunucu = null;
  if (!s || s.exitCode !== null) return;
  const bitti = new Promise((r) => s.once('exit', r));
  if (WIN) spawnSync('taskkill', ['/PID', String(s.pid), '/T', '/F']);
  else process.kill(-s.pid, 'SIGTERM');
  await Promise.race([bitti, bekle(10_000)]);
  if (!WIN) {
    try {
      process.kill(-s.pid, 'SIGKILL'); // kalan alt süreç
    } catch {
      /* hepsi kapanmış */
    }
  }
}

const acikMi = () => fetch(`${ADRES}/v1/surum`, { signal: AbortSignal.timeout(2000) }).then((r) => r.ok, () => false);

async function asama(ad, adim, vars = {}, kosan = ['parca', 'ucretli'], ortam = {}, giris = 'test-local-72-entry.ts') {
  console.log(`\n== ${ad}`);
  if (await acikMi()) throw new Error(`${PORT} kapısında başka bir sunucu açık`);
  let kayit = '';
  const v = Object.entries({ ALLOWED_ORIGINS: '', ...vars }).flatMap(([k, x]) => ['--var', `${k}:${x}`]);
  const s = spawn(process.execPath, [wranglerYolu(), 'dev', `apps/worker/${giris}`, '-c', 'wrangler.jsonc', '--local', '--port', String(PORT), '--inspector-port', String(PORT + 1), '--persist-to', join(dizin, 'depo'), ...v], {
    cwd: KOK, detached: !WIN, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  });
  sunucu = s;
  for (const a of [s.stdout, s.stderr]) a.on('data', (d) => (kayit += d));
  let tamam = false;
  try {
    const son = Date.now() + 120_000;
    let acik = false;
    while (!(acik = await acikMi()) && s.exitCode === null && Date.now() < son) await bekle(500);
    if (!acik) throw new Error('sunucu açılmadı');
    for (const b of kosan) {
      const r = spawnSync(process.execPath, [join(dizin, `${b}.mjs`), ADRES, adim, hesaplar[BETIKLER.indexOf(b)]], { encoding: 'utf8', timeout: 120_000, env: { ...process.env, YEREL_KOD: KOD, ...ortam } });
      process.stdout.write(gizle(`${r.stdout}${r.stderr}`));
      if (r.status !== 0) throw new Error(`"${ad}" aşaması geçmedi (${b})`);
    }
    tamam = true;
  } finally {
    await kapat();
    if (!tamam) console.log(`--- sunucu kaydının sonu\n${gizle(kayit).slice(-3000)}`);
  }
}

/** Bağımlılıklar iki sürümde farklıysa yeniden kurulur. */
function gec(surum, onceki) {
  git('checkout', '-q', '--detach', surum);
  if (spawnSync('git', ['diff', '--quiet', onceki, surum, '--', 'package-lock.json'], { cwd: KOK }).status !== 0) execFileSync('npm', ['ci'], { cwd: KOK, stdio: 'inherit', shell: WIN });
}

let hata = null;
try {
  console.log(`önceki sürüm ${ESKI.slice(0, 7)} → bu sürüm ${YENI.slice(0, 7)}`);
  gec(ESKI, YENI);
  // sahte anahtar seti: gerçek sağlayıcıya istek gitmez, sır yalnız bu koşunundur
  const ISTEMCI = '111-web.apps.googleusercontent.com';
  const GOOGLE = { GOOGLE_KORU: '1', DEV_MAIL: '1', AUTH_PEPPER: SIFRE, GOOGLE_CLIENT_IDS: ISTEMCI, GOOGLE_KEYS_URL: `http://127.0.0.1:${PORT + 2}/` };
  const SAHTE = { ISTEMCI, ANAHTAR_KAPISI: String(PORT + 2) };
  await asama('önceki sürüm hesapları yazar', 'yaz');
  await asama('önceki sürüm Google bağlar', 'yaz', GOOGLE, ['adres'], SAHTE);
  gec(YENI, ESKI);
  const P = (kip) => ({ PARCA: kip, PARCA_AYAR: AYAR, UCRETLI_PASS: kip });
  await asama('bu sürüm açar, ayarlar kapalı', 'bak');
  await asama('saklanmış sağlayıcı adresi silinir', 'bak', GOOGLE, ['adres'], SAHTE);
  await asama('ayarlar: test', 'test', { ...P('test'), TEST_KODU: KOD, TEST_SIFRESI: SIFRE });
  await asama('görüldü kaydı', 'ac', { GIZLILIK_KAYIT: '1' }, ['gizlilik'], { HESAPLAR: hesaplar[0] });
  await asama('görüldü kaydı kapalı', 'kapali', {}, ['gizlilik'], { HESAPLAR: hesaplar[0] });
  const { a: yapimci } = JSON.parse(readFileSync(hesaplar[0], 'utf8'));
  await asama('yapımcı yetkisi', 'bak', { TEST_KODU: KOD, TEST_SIFRESI: SIFRE, OWNER_IDS: yapimci.id }, ['yetki'], { YEREL_SIFRE: SIFRE, HESAPLAR: hesaplar[0] });
  await asama('ayarlar: 1', 'acik', P('1'));
  await asama('ayarlar: dur', 'dur', P('dur'));
  // öbür denemelerden sonra: yapımcının profilini değiştirir
  const S = (acik) => ({ OWNER_IDS: yapimci.id, ...(acik ? { GUNLUK_SAYAC: '1' } : {}) });
  for (const [ad, adim, acik] of [['kapalı', 'kapali', false], ['açık', 'ac', true], ['yeniden kapalı', 'kapali', false], ['yeniden açık', 'yine', true]]) await asama(`günlük sayaçlar: ${ad}`, adim, S(acik), ['sayac'], { HESAPLAR: hesaplar[0] });
  const gun = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  // değerler uydurmadır, yalnız bu deneme içindir
  const DENEME = { istek: [25, 900], hesap: [2, 900], baglanti: [3, 900], ileti: [5, 900] };
  for (const [ad, adim, x] of [['açık', 'acik', DENEME], ['izleme', 'izle', { ...DENEME, izle: true }], ['bozuk ayar', 'izle', { ...DENEME, istek: 'x' }]])
    await asama(`genel istek sınırı: ${ad}`, adim, { GENEL_SINIR: JSON.stringify(x) }, ['sinir'], { HESAPLAR: hesaplar[0] });
  for (const [ad, adim, x] of [['açık', 'acik', { ODUL_SINIR: '{"oda":50,"okey":70}' }], ['kapalı', 'kapali', {}], ['bozuk ayar', 'kapali', { ODUL_SINIR: '{"oda":50}' }]]) await asama(`günlük ödül sınırı: ${ad}`, adim, x, ['odul']);
  for (const [ad, adim, x] of [['açık', 'acik', { KP_DEFTER: '1' }], ['kapalı', 'kapali', {}]]) await asama(`KP hareketleri: ${ad}`, adim, x, ['kpdefter']);
  for (const [ad, adim, x] of [['açık', 'acik', { SIRA_TEK: '1' }], ['kapalı', 'kapali', {}]]) await asama(`sırada tek yer: ${ad}`, adim, x, ['siratek']);
  for (const [ad, adim, x] of [['açık', 'acik', {}], ['kapalı', 'dur', { EK_MASA: 'dur' }]]) await asama(`ek masalar: ${ad}`, adim, x, ['ekmasa']);
  // adlar ve süreler uydurmadır, yalnız bu deneme içindir
  const EK = { artis: [1, 1, 100], basla: '2026-01-01', bekle: [1500, 1500], oran: 1, masalar: ['caylak'], hazir: [100, 900], tempo: { ...Object.fromEntries(['istek', 'yan', 'cek', 'ac', 'isle', 'ara', 'at', 'bak', 'hazir', 'cikis'].map((k) => [k, [50, 200]])), hiz: [1, 1], kisi: 0.1, el: 0.1, uzun: [0.1, 2], an: [0.1, 1], son: 0, ust: 2000 } };
  const KADRO = JSON.stringify([1, 2, 3].map((n) => [`Örnek ${n}`, '🦊', 0x336699, 'rack-ceviz', 'frame-yok', 2, 9, 2, 0, n]));
  for (const [ad, adim, ek] of [['açık', 'acik', EK], ['bozuk ayar', 'kapali', { ...EK, oran: 'x' }]])
    await asama(`eşleşme kadrosu: ${ad}`, adim, { ESLESME_EK: JSON.stringify(ek), ESLESME_KADRO: KADRO, ESLESME_SERI: '2026-01-01' }, ['kadro']);
  await asama('gerçek Ustabaşı ve Paşa maçı', 'mac', {}, ['masamac'], {}, 'test-local-masamac-entry.ts');
  for (const [ad, adim, x] of [['bildirme açık', 'acik', { BILDIR: '1' }], ['bildirme kapalı', 'bildirimsiz', {}]])
    await asama(`günlük oyun sayıları: ${ad}`, adim, { OYUN_SAYI: '1', ...x }, ['oyunsayi'], {}, 'test-local-oyunsayi-entry.ts');
  await asama('ilk oyuncu ödülü', 'ilk', {
    UCRETLI_PASS: '1', ILK_ODUL: '1', ILK_ODUL_AYAR: JSON.stringify({ bas: gun(-3), son: gun(3), gun: 30, seviye: 3 }),
    ...GOOGLE,
  }, ['ilk'], SAHTE);
} catch (e) {
  hata = e;
} finally {
  await kapat();
  git('checkout', '-q', DONUS);
  rmSync(dizin, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
console.log(hata ? `\nHATA: ${gizle(String(hata.message))}` : '\nYükseltme denemesi geçti.');
process.exit(hata ? 1 : 0);
