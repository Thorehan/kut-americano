import { execSync } from 'node:child_process';
import { defineConfig, type Plugin } from 'vite';

/**
 * Sürüm kimliği (İstişare §36 A1): commit kısa kimliği + derleme zamanı.
 * KUT_BUILD_ID verilirse commit kimliği yerine o kullanılır (yerelde iki derlemeyle güncelleme denemesi için).
 */
function commitHash(): string {
  if (process.env.KUT_BUILD_ID) return process.env.KUT_BUILD_ID;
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

// base './' sayesinde build çıktısı GitHub Pages alt klasöründe de çalışır.
export default defineConfig({
  base: './',
  server: { port: 5173 },
  build: { chunkSizeWarningLimit: 2000 },
  define: {
    __APP_VERSION__: JSON.stringify(BUILD.id),
    __APP_BUILT_AT__: JSON.stringify(BUILD.builtAt),
  },
  plugins: [versionFile()],
});
