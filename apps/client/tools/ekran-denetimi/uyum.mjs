// K25a uyum taraması: derlenmiş oyunda (dist) iOS 15.0 / eski Android WebView'de olmayan JS ve CSS özellikleri.
// Söz dizimi Vite'ın hedefiyle (es2020 · safari14 · chrome87) zaten indirilir; burada yalnız çalışma anı API'leri
// ve CSS bakılır. "kırar": yoksa TypeError → ekran donar; "görünüm": tarayıcı kuralı yok sayar.
// Tek başına: `node uyum.mjs <dist>` (bulut testinde derlemeden sonra koşar; "kırar" varsa 1 döner).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const JS = [
  { ad: 'Array/String .at()', re: /\.at\(\s*-?[\w$]/g, safari: '15.4', chrome: '92', tur: 'kırar' },
  { ad: 'structuredClone', re: /\bstructuredClone\(/g, safari: '15.4', chrome: '98', tur: 'kırar' },
  { ad: 'Object.hasOwn', re: /\bObject\.hasOwn\(/g, safari: '15.4', chrome: '93', tur: 'kırar' },
  { ad: 'findLast / findLastIndex', re: /\.findLast(Index)?\(/g, safari: '15.4', chrome: '97', tur: 'kırar' },
  { ad: 'toSorted / toReversed / toSpliced', re: /\.to(Sorted|Reversed|Spliced)\(/g, safari: '16', chrome: '110', tur: 'kırar' },
  { ad: 'Object.groupBy / Map.groupBy', re: /\b(Object|Map)\.groupBy\(/g, safari: '17.4', chrome: '117', tur: 'kırar' },
  { ad: 'Promise.withResolvers', re: /\bPromise\.withResolvers\(/g, safari: '17.4', chrome: '119', tur: 'kırar' },
  { ad: 'Array.fromAsync', re: /\bArray\.fromAsync\(/g, safari: '16.4', chrome: '121', tur: 'kırar' },
  { ad: 'crypto.randomUUID', re: /\.randomUUID\(/g, safari: '15.4', chrome: '92', tur: 'kırar' },
  { ad: 'AbortSignal.timeout', re: /\bAbortSignal\.timeout\(/g, safari: '16', chrome: '103', tur: 'kırar' },
  { ad: 'BroadcastChannel', re: /\bnew BroadcastChannel\(/g, safari: '15.4', chrome: '54', tur: 'kırar' },
  { ad: 'OffscreenCanvas', re: /\bnew OffscreenCanvas\(/g, safari: '16.4', chrome: '69', tur: 'kırar' },
  { ad: 'requestIdleCallback', re: /\brequestIdleCallback\(/g, safari: 'yok', chrome: '47', tur: 'kırar' },
  { ad: 'düzenli ifade geriye bakış (?<= (?<!', re: /\(\?<[=!]/g, safari: '16.4', chrome: '62', tur: 'kırar' },
  { ad: 'sınıf static bloğu', re: /\bstatic\s*\{/g, safari: '16.4', chrome: '94', tur: 'kırar' },
  { ad: 'canvas roundRect', re: /\.roundRect\(/g, safari: '16', chrome: '99', tur: 'kırar' },
  { ad: 'canvas createConicGradient', re: /\.createConicGradient\(/g, safari: '16.1', chrome: '99', tur: 'kırar' },
  { ad: 'navigator.wakeLock', re: /\bwakeLock\b/g, safari: '16.4', chrome: '84', tur: 'denetim' },
];
const CSS = [
  { ad: ':has()', re: /:has\(/g, safari: '15.4', chrome: '105', tur: 'görünüm' },
  { ad: 'dvh / svh / lvh', re: /\d(dvh|svh|lvh)\b/g, safari: '15.4', chrome: '108', tur: 'görünüm' },
  { ad: '@container', re: /@container\b/g, safari: '16', chrome: '105', tur: 'görünüm' },
  { ad: 'color-mix()', re: /color-mix\(/g, safari: '16.2', chrome: '111', tur: 'görünüm' },
  { ad: 'text-wrap', re: /text-wrap\s*:/g, safari: '17.4', chrome: '114', tur: 'görünüm' },
  { ad: 'backdrop-filter (önek yok)', re: /(?<!-webkit-)backdrop-filter\s*:/g, safari: '18 (öneksiz)', chrome: '76', tur: 'görünüm' },
  { ad: 'overscroll-behavior', re: /overscroll-behavior\s*:/g, safari: '16', chrome: '63', tur: 'görünüm' },
  { ad: ':focus-visible', re: /:focus-visible/g, safari: '15.4', chrome: '86', tur: 'görünüm' },
  { ad: 'accent-color', re: /accent-color\s*:/g, safari: '15.4', chrome: '93', tur: 'görünüm' },
];

function dosyalar(kok) {
  const out = [];
  const gez = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) gez(p);
      else if (['.js', '.css', '.html'].includes(extname(p))) out.push(p);
    }
  };
  gez(kok);
  return out;
}

function korumali(s, m) {
  const ad = /([\w$]+)\($/.exec(m[0])?.[1];
  if (!ad) return false;
  const once = s.slice(Math.max(0, m.index - 60), m.index + m[0].length);
  return new RegExp(`\\b([\\w$]+)\\.${ad}\\s*(\\?|&&)\\s*\\1\\.${ad}\\($`).test(once);
}

/** dist klasörünü tarar; her bulgu: özellik, en düşük sürüm, dosya, örnek bağlam. */
export function uyumTara(dist) {
  const bulgu = [];
  for (const f of dosyalar(dist)) {
    const s = readFileSync(f, 'utf8');
    const kurallar = extname(f) === '.js' ? JS : extname(f) === '.css' ? CSS : [...CSS, ...JS];
    for (const k of kurallar) {
      k.re.lastIndex = 0;
      // önce varlığına bakılan çağrı (`w.x?w.x(...)`, `w.x&&w.x(...)`) eski tarayıcıda atlanır: sayılmaz
      const m = [...s.matchAll(k.re)].filter((x) => !korumali(s, x));
      if (!m.length) continue;
      const i = m[0].index;
      bulgu.push({ ozellik: k.ad, tur: k.tur, safari: k.safari, chrome: k.chrome, dosya: f.slice(dist.length + 1).replace(/\\/g, '/'), adet: m.length, ornek: s.slice(Math.max(0, i - 50), i + 40).replace(/\s+/g, ' ') });
    }
  }
  return bulgu;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = resolve(process.argv[2] ?? 'dist');
  if (!dosyalar(dist).some((f) => f.endsWith('.js'))) throw new Error(`derlenmiş oyun yok: ${dist}`);
  const kiran = uyumTara(dist).filter((b) => b.tur === 'kırar');
  for (const b of kiran) console.log(`${b.ozellik} (Safari ${b.safari}, Chrome ${b.chrome}) · ${b.dosya} · ${b.adet} yer · ${b.ornek}`);
  console.log(kiran.length ? 'Desteklenen en eski tarayıcılarda (iOS 15.0, Chrome 87) olmayan komut var.' : 'Uyum taraması temiz (iOS 15.0, Chrome 87).');
  process.exitCode = kiran.length ? 1 : 0;
}
