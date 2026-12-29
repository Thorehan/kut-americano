import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

/**
 * Sürüm kimliği (İstişare §36 A1): commit kısa kimliği + derleme zamanı.
 * KUT_BUILD_ID verilirse commit kimliği yerine o kullanılır (yerelde iki derlemeyle güncelleme denemesi için).
 * Cloudflare derlemesi commit'i WORKERS_CI_COMMIT_SHA ile verir.
 */
function commitHash(): string {
  if (process.env.KUT_BUILD_ID) return process.env.KUT_BUILD_ID;
  if (/^[0-9a-f]{40}$/.test(process.env.WORKERS_CI_COMMIT_SHA ?? '')) return process.env.WORKERS_CI_COMMIT_SHA!.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'dev';
  } catch {
    return 'dev';
  }
}

const builtAt = new Date().toISOString();
const BUILD = { id: `${commitHash()}-${Date.parse(builtAt).toString(36)}`, builtAt };

/**
 * Site köküne `version.json` yazar (§36 A2): açık sekmeler bunu önbelleksiz çekip kendi gömülü
 * kimlikleriyle karşılaştırır. Geliştirme sunucusunda da aynı içerikle sunulur.
 */
function versionFile(): Plugin {
  const body = JSON.stringify(BUILD);
  return {
    name: 'kut-version-json',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: body });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || req.url.split('?')[0] !== '/version.json') return next();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      });
    },
  };
}

/**
 * Yüklenebilir web uygulaması (K34): manifesti ve simgeleri `src/pwa/` altından okuyup derleme köküne
 * SABİT adlarla yazar (`manifest.webmanifest`, `pwa/*.png`) ve index.html'e bağlantılarını ekler.
 * `public/` kullanılmaz. Manifest kökte durduğu için start_url / scope "./" alt yolda da doğru çözülür.
 * Service worker YOK (kurulum için gerekmiyor; sürüm güncellemesi version.json düzeniyle aynen sürer).
 * KUT_HEDEF=native (Capacitor derlemesi): hiçbir şey yazılmaz, bağlantı eklenmez.
 */
const PWA_DIR = fileURLToPath(new URL('./src/pwa/', import.meta.url));
const PWA_ICONS = ['icon-192.png', 'icon-512.png', 'maskable-192.png', 'maskable-512.png', 'apple-touch-icon.png'];
function pwaFiles(): Plugin {
  const off = process.env.KUT_HEDEF === 'native';
  const files = (): [string, string][] => [
    ['manifest.webmanifest', PWA_DIR + 'manifest.webmanifest'],
    ...PWA_ICONS.map((n): [string, string] => [`pwa/${n}`, PWA_DIR + n]),
  ];
  return {
    name: 'kut-pwa',
    generateBundle() {
      if (off) return;
      for (const [name, path] of files()) {
        if (!existsSync(path)) this.error(`PWA dosyası yok: ${path} (simgeler: tools/icons.html?kaydet=pwa)`);
        this.emitFile({ type: 'asset', fileName: name, source: readFileSync(path) });
      }
    },
    transformIndexHtml() {
      if (off) return [];
      return [
        { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './pwa/apple-touch-icon.png' }, injectTo: 'head' },
      ];
    },
    configureServer(server) {
      if (off) return;
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0];
        const hit = files().find(([name]) => url === '/' + name);
        if (!hit || !existsSync(hit[1])) return next();
        res.setHeader('Content-Type', hit[0].endsWith('.png') ? 'image/png' : 'application/manifest+json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(readFileSync(hit[1]));
      });
    },
  };
}

/**
 * Cloudflare'in okuduğu başlık dosyası (wrangler.jsonc). Adında içerik özeti olan dosyalar uzun süre saklanır; geri kalan
 * her açılışta sorulur. version.json'ı eski adres de okur (yeni adres açık mı). GitHub Pages bu dosyayı yok sayar.
 */
function baslikDosyasi(): Plugin {
  return {
    name: 'kut-basliklar',
    generateBundle() {
      if (process.env.KUT_HEDEF === 'native') return;
      const source = ['/*', '  X-Content-Type-Options: nosniff', '/assets/*', '  Cache-Control: public, max-age=31536000, immutable', '/version.json', '  Cache-Control: no-store', '  Access-Control-Allow-Origin: *', ''].join('\n');
      this.emitFile({ type: 'asset', fileName: '_headers', source });
    },
  };
}

/** Oyunla dağıtılan yazı tiplerinin lisans metinleri (OFL, metnin yazı tipiyle birlikte dağıtılmasını ister). Uygulamaya da girer. */
function yaziTipiLisanslari(): Plugin {
  return {
    name: 'kut-yazi-tipi-lisanslari',
    generateBundle() {
      const nunito = createRequire(import.meta.url).resolve('@fontsource/nunito/LICENSE');
      const caveat = fileURLToPath(new URL('./src/fonts/Caveat-OFL.txt', import.meta.url));
      const source = [['Nunito', nunito], ['Caveat', caveat]].map(([ad, yol]) => `==== ${ad} ====\n\n${readFileSync(yol, 'utf8').trim()}\n`).join('\n\n');
      this.emitFile({ type: 'asset', fileName: 'yazi-tipi-lisanslari.txt', source });
    },
  };
}

// base './' sayesinde build çıktısı GitHub Pages alt klasöründe de çalışır.
export default defineConfig({
  base: './',
  server: { port: 5173 },
  build: { chunkSizeWarningLimit: 2000 },
  define: {
    __APP_VERSION__: JSON.stringify(BUILD.id),
    __APP_BUILT_AT__: JSON.stringify(BUILD.builtAt),
  },
  plugins: [versionFile(), pwaFiles(), baslikDosyasi(), yaziTipiLisanslari()],
});
