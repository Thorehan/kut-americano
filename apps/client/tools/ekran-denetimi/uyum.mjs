// K25a uyum taraması: derlenmiş oyunda (dist) iOS 15.0 / eski Android WebView'de olmayan JS ve CSS özellikleri.
// Söz dizimi Vite'ın hedefiyle (es2020 · safari14 · chrome87) zaten indirilir; burada yalnız çalışma anı API'leri
// ve CSS bakılır. "kırar": yoksa TypeError → ekran donar; "görünüm": tarayıcı kuralı yok sayar.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const JS = [
  { ad: 'Array/String .at()', re: /\.at\(\s*-?\d/g, safari: '15.4', chrome: '92', tur: 'kırar' },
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

/** dist klasörünü tarar; her bulgu: özellik, en düşük sürüm, dosya, örnek bağlam. */
export function uyumTara(dist) {
  const bulgu = [];
  for (const f of dosyalar(dist)) {
    const s = readFileSync(f, 'utf8');
    const kurallar = extname(f) === '.js' ? JS : extname(f) === '.css' ? CSS : [...CSS, ...JS];
    for (const k of kurallar) {
      k.re.lastIndex = 0;
      const m = [...s.matchAll(k.re)];
      if (!m.length) continue;
      const i = m[0].index;
      bulgu.push({ ozellik: k.ad, tur: k.tur, safari: k.safari, chrome: k.chrome, dosya: f.slice(dist.length + 1).replace(/\\/g, '/'), adet: m.length, ornek: s.slice(Math.max(0, i - 50), i + 40).replace(/\s+/g, ' ') });
    }
  }
  return bulgu;
}
