// Küt: Kural Okey içerik sitesi (§78) — düz sayfa üretici.
// src/<sayfa>.html parçalarına ortak üst çubuk, alt bilgi, "Hemen oyna" kutusu ve alt çubuğu ekleyip
// public/ altına yazar; sitemap.xml ve robots.txt de üretilir. Bağımlılık yok: `node apps/site/build.mjs`.
// public/ depoya üretilmiş hâliyle girer; yayın hattının ayrıca derleme yapması gerekmez.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderParca } from './sahne.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SITE = 'https://kuralokey.com';
/** Oyunun adresi değişmez (§58). */
export const GAME = 'https://thorehan.github.io/kut-americano/';

/** Sayfalar: adres (slug), kısa ad (menü), kart alt yazısı, sonraki iki sayfa. */
export const PAGES = [
  { slug: '', src: 'index', name: 'Ana sayfa' },
  { slug: 'kut-nasil-oynanir', src: 'kut-nasil-oynanir', name: 'Nasıl oynanır', next: ['kut-elleri', 'kut-puan-hesaplama'] },
  { slug: 'kut-elleri', src: 'kut-elleri', name: 'Eller', next: ['kut-puan-hesaplama', 'kutte-okey-ve-yaygin-yanlislar'] },
  { slug: 'kut-puan-hesaplama', src: 'kut-puan-hesaplama', name: 'Puan', next: ['esli-kut', 'sik-sorulanlar'] },
  { slug: 'kutte-okey-ve-yaygin-yanlislar', src: 'kutte-okey-ve-yaygin-yanlislar', name: 'Okey ve yanlışlar', next: ['kut-nasil-oynanir', 'kutte-ne-var-ne-yok'] },
  { slug: 'esli-kut', src: 'esli-kut', name: 'Eşli', next: ['kut-puan-hesaplama', 'kut-terimleri'] },
  { slug: 'kut-terimleri', src: 'kut-terimleri', name: 'Terimler', next: ['sik-sorulanlar', 'kut-nasil-oynanir'] },
  { slug: 'sik-sorulanlar', src: 'sik-sorulanlar', name: 'Sorular', next: ['kut-nasil-oynanir', 'kutte-okey-ve-yaygin-yanlislar'] },
  { slug: 'kutte-ne-var-ne-yok', src: 'kutte-ne-var-ne-yok', name: 'Ne var, ne yok', next: ['kutte-okey-ve-yaygin-yanlislar', 'kut-elleri'] },
];

/** "Sonraki sayfa" bağlantılarındaki başlık ve alt yazı. */
const CARD = {
  'kut-nasil-oynanir': ['Küt nasıl oynanır', 'Adım adım bütün kurallar'],
  'kut-elleri': ['Eller', '15 el ve açmak için gerekenler'],
  'kut-puan-hesaplama': ['Puan hesaplama', 'Bitiş, katlar, cezalar'],
  'kutte-okey-ve-yaygin-yanlislar': ['Okey ve yaygın yanlışlar', 'Gösterge, sahte okey, 12-13-1'],
  'esli-kut': ['Eşli Küt', 'Takım oyunu nasıl işler'],
  'kut-terimleri': ['Terimler', 'Per, işlek, istek, açmak…'],
  'sik-sorulanlar': ['Sık sorulanlar', 'Kısa cevaplar'],
  'kutte-ne-var-ne-yok': ["Küt'te ne var, ne yok", 'Bir bakışta kısa liste'],
};

/** Üst çubuktaki kısa menü (geniş ekran) ve telefondaki kaydırmasız çipler. */
const NAV = ['kut-nasil-oynanir', 'kut-elleri', 'kut-puan-hesaplama', 'kutte-okey-ve-yaygin-yanlislar', 'sik-sorulanlar'];
const CHIPS = ['kut-nasil-oynanir', 'kut-elleri', 'kut-puan-hesaplama', 'kutte-okey-ve-yaygin-yanlislar', 'esli-kut', 'kut-terimleri', 'sik-sorulanlar', 'kutte-ne-var-ne-yok'];

const href = (slug) => (slug ? `/${slug}` : '/');
const nameOf = (slug) => PAGES.find((p) => p.slug === slug).name;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const link = (slug, cur, label = nameOf(slug)) => `<a href="${href(slug)}"${slug === cur ? ' aria-current="page"' : ''}>${label}</a>`;

function header(cur) {
  return `<header class="top">
  <div class="top-in">
    <a class="logo" href="/" aria-label="Küt: Kural Okey ana sayfa">
      <span class="logo-tiles"><span>K</span><span>Ü</span><span>T</span></span>
      <span class="logo-name">KURAL OKEY</span>
    </a>
    <nav class="nav" aria-label="Sayfalar">
      ${NAV.map((s) => link(s, cur)).join('\n      ')}
    </nav>
    <a class="play" href="${GAME}">Hemen oyna</a>
  </div>
  <nav class="chips" aria-label="Sayfalar">
    ${CHIPS.map((s) => link(s, cur)).join('\n    ')}
  </nav>
</header>`;
}

function footer(cur) {
  return `<footer class="foot">
  <div class="wrap">
    <div class="imza" aria-hidden="true"><div class="kut-buyuk"><span>K</span><span>Ü</span><span>T</span></div><b>KURAL OKEY</b></div>
    <nav>${CHIPS.map((s) => link(s, cur, CARD[s][0])).join('')}</nav>
    <div>Küt: Kural Okey · tarayıcıda indirmeden oynanır.</div>
  </div>
</footer>
<div class="dock"><a class="play" href="${GAME}">Hemen oyna · indirme yok</a></div>`;
}

function tail(page) {
  if (!page.next) return '';
  return `
    <div class="cta-box">
      <b>Kuralları oyunda dene</b>
      <span>Küt: Kural Okey bu kurallarla çalışır: geçersiz per yere inmez, 12-13-1 dizilmez.</span>
      <a class="play" href="${GAME}">Hemen oyna · indirme yok</a>
    </div>
    <nav class="next" aria-label="Sonraki sayfalar">
      ${page.next.map((s) => `<a href="${href(s)}">${CARD[s][0]}<small>${CARD[s][1]}</small></a>`).join('\n      ')}
    </nav>`;
}

/** Parçanın ilk satırı: <!--{"title":…,"description":…}--> */
function readPart(src) {
  const raw = readFileSync(join(ROOT, 'src', `${src}.html`), 'utf8');
  const m = raw.match(/^<!--(\{.*\})-->\n/);
  if (!m) throw new Error(`${src}: başlık satırı yok`);
  return { meta: JSON.parse(m[1]), body: raw.slice(m[0].length).trimEnd() };
}

export function render(page) {
  const { meta, body: raw } = readPart(page.src);
  // <!--sahne:KİMLİK-->, <!--serit:eller-->, <!--istaka:dizilir--> yerine oynatılan parça (sahne.mjs); durum CSS'i <head> içine
  const sahneCss = [];
  // sürükleme betiği olan sahne: <html class="surukle"> ilk boyamadan önce konur (ipucu satırı sonradan eklenip sayfayı kaydırmasın)
  // dokunmatik ekranda (pointer: coarse) <html class="dokun"> da konur: sürüklemeli adımların düğmesi gizlenir (sahne.js fare / klavye görünce geri açar)
  let sahneJs = false;
  const body = raw.replace(/<!--(sahne|serit|istaka):([\w-]+)-->/g, (_, tur, id) => {
    const s = renderParca(tur, id);
    if (s.css) sahneCss.push(s.css);
    if (s.js) sahneJs = true;
    return s.html;
  });
  // "Hemen oyna" kutusu ve sonraki sayfalar makalenin sonuna (</article> öncesi)
  const main = page.next ? body.replace(/\n\s*<\/article>/, `${tail(page)}\n  </article>`) : body;
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
<link rel="canonical" href="${SITE}${href(page.slug)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="tr_TR">
<meta property="og:site_name" content="Küt: Kural Okey">
<meta property="og:title" content="${esc(meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:url" content="${SITE}${href(page.slug)}">
<meta name="theme-color" content="#0f4a44">
<link rel="preload" href="/fonts/nunito-latin-ext-900-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">${sahneCss.length ? `\n<style>\n${sahneCss.join('\n')}\n</style>` : ''}${sahneJs ? `\n<script>if(window.PointerEvent&&!matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('surukle');if(matchMedia('(pointer: coarse)').matches)document.documentElement.classList.add('dokun')}</script>\n<script src="/sahne.js" defer onerror="document.documentElement.classList.remove('surukle','dokun')"></script>` : ''}
</head>
<body ontouchstart="">
${header(page.slug)}

${main}

${footer(page.slug)}
</body>
</html>
`;
}

function build() {
  for (const p of PAGES) writeFileSync(join(ROOT, 'public', `${p.src}.html`), render(p));
  writeFileSync(join(ROOT, 'public', '404.html'), render({ slug: '404', src: '404' }).replace(/<link rel="canonical"[^>]*>\n/, '<meta name="robots" content="noindex">\n'));
  writeFileSync(
    join(ROOT, 'public', 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map((p) => `  <url><loc>${SITE}${href(p.slug)}</loc></url>`).join('\n')}\n</urlset>\n`,
  );
  writeFileSync(join(ROOT, 'public', 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log(`${PAGES.length} sayfa + 404, sitemap.xml, robots.txt yazıldı (apps/site/public).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) build();
