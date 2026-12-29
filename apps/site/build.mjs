// Küt: Kural Okey içerik sitesi (§78) — düz sayfa üretici.
// src/<sayfa>.html parçalarına ortak üst çubuk, alt bilgi, "Hemen oyna" kutusu ve alt çubuğu ekleyip
// public/ altına yazar; sitemap.xml ve robots.txt de üretilir. Bağımlılık yok: `node apps/site/build.mjs`.
// public/ depoya üretilmiş hâliyle girer; yayın hattının ayrıca derleme yapması gerekmez.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OYUN, adresDenetle, oyunAdresi } from './adres.mjs';
import { renderParca } from './sahne.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SITE = 'https://kuralokey.com';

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
  // kural sayfası değil: üst menüde ve "sonraki sayfa"larda yok, yalnız alt bilgide
  { slug: 'hesap-silme', src: 'hesap-silme', name: 'Hesabını silmek' },
];

/** "Sonraki sayfa" bağlantılarındaki başlık ve alt yazı. */
const CARD = {
  'kut-nasil-oynanir': ['Küt nasıl oynanır', 'Adım adım bütün kurallar'],
  'kut-elleri': ['Eller', '15 el ve açmak için gerekenler'],
  'kut-puan-hesaplama': ['Puan hesaplama', 'Bitiş, katlar, cezalar'],
  'kutte-okey-ve-yaygin-yanlislar': ['Okey ve yaygın yanlışlar', 'Gösterge, sahte okey, 12-13-1'],
  'esli-kut': ['Eşli Küt', 'Takım oyunu nasıl işler'],
  'kut-terimleri': ['Terimler', 'Per, işlek, istek, açmak…'],
  'sik-sorulanlar': ['Sık sorulanlar', 'Kurallar, ödüller, hediyeler'],
  'kutte-ne-var-ne-yok': ["Küt'te ne var, ne yok", 'Bir bakışta kısa liste'],
};

/** Sosyal medya hesapları (hepsi "kuralokey"; 2026-12-14'te dördü de açılıp "Küt: Kural Okey" olduğu denetlendi).
 *  Simgeler elle çizilmiş sade SVG (marka dosyası, gömme kod, izleyici yok). sameAs: JSON-LD'deki aynı liste. */
export const SOSYAL = [
  { ad: 'Instagram', url: 'https://www.instagram.com/kuralokey/',
    svg: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="0.6" fill="currentColor"/>' },
  { ad: 'TikTok', url: 'https://www.tiktok.com/@kuralokey',
    svg: '<path d="M13.2 3.9v12.2a3.9 3.9 0 1 1-3.9-3.9"/><path d="M13.2 3.9c.5 3 2.6 5 5.6 5.2"/>' },
  { ad: 'YouTube', url: 'https://www.youtube.com/@kuralokey',
    svg: '<rect x="2.8" y="5.5" width="18.4" height="13" rx="4"/><path d="M10.2 9.3v5.4l4.6-2.7z" fill="currentColor"/>' },
  { ad: 'X', url: 'https://x.com/kuralokey',
    svg: '<path d="M5 4.5l14 15M19 4.5l-14 15"/>' },
];

/** Paylaşım görseli (public/paylasim.jpg, 1200×630; üretim: tools/paylasim.mjs) ve açıklaması. */
const PAYLASIM_ALT = 'Yeşil keçe üstünde K, Ü, T taşları; yanında "Küt: Kural Okey", "15 el, her elde farklı kural." ve kuralokey.com';

/** Ana sayfadaki yapılandırılmış veri: site ve kuruluş (sosyal hesaplar sameAs'te). */
const SITE_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE}/#site`, url: `${SITE}/`, name: 'Küt: Kural Okey', alternateName: 'Küt', inLanguage: 'tr', publisher: { '@id': `${SITE}/#kurulus` } },
    { '@type': 'Organization', '@id': `${SITE}/#kurulus`, name: 'Küt: Kural Okey', url: `${SITE}/`, sameAs: SOSYAL.map((s) => s.url) },
  ],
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
    <a class="play-alan" href="${OYUN}"><span class="play">Hemen oyna</span></a>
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
    <nav class="sosyal" aria-label="Sosyal medya">
      ${SOSYAL.map((s) => `<a href="${s.url}" target="_blank" rel="me noopener" aria-label="${s.ad} (yeni sekmede açılır)" title="${s.ad}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">${s.svg}</svg></a>`).join('\n      ')}
    </nav>
    <nav aria-label="Site haritası">${CHIPS.map((s) => link(s, cur, CARD[s][0])).join('')}${link('hesap-silme', cur)}</nav>
    <div>Küt: Kural Okey · tarayıcıda&nbsp;oynanır.</div>
  </div>
</footer>
<div class="dock"><a class="play" href="${OYUN}">Hemen oyna</a></div>`;
}

function tail(page) {
  if (!page.next) return '';
  return `
    <div class="cta-box">
      <b>Kuralları oyunda dene</b>
      <span>Küt: Kural Okey bu kurallarla çalışır: geçersiz per yere inmez, 12-13-1 dizilmez.</span>
      <a class="play" href="${OYUN}">Hemen oyna</a>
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

/**
 * Son satırda tek kelime kalmasın: paragraf, madde ve başlıkların son iki kelimesi bölünmez boşlukla bağlanır
 * (kaynakta elle `&nbsp;` yazmaya gerek kalmaz; yazılmışsa olduğu gibi kalır). Dört kelimeden kısa metne,
 * içinde liste ya da paragraf olan maddeye ve <script> içine dokunulmaz.
 */
export function sonSatir(html) {
  const bagla = (hepsi, ac, etiket, ic, kapa) => {
    if (/<(?:p|li|ul|ol|div|table|h[1-6])\b/.test(ic)) return hepsi;
    const parca = ic.split(/(<[^>]*>)/); // tek sıradakiler etiket
    const kelime = ic.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().split(/\s+/).length;
    if (kelime < 4) return hepsi;
    let sonra = false; // sağda en az bir kelime var mı
    for (let i = parca.length - 1; i >= 0; i--) {
      if (i % 2) continue;
      const m = parca[i].match(/^([\s\S]*?)(\s*)$/);
      const [govde, bosluk] = [m[1], m[2]];
      if (sonra && bosluk) {
        parca[i] = `${govde}&nbsp;`;
        break;
      }
      if (!govde) continue;
      const k = govde.search(/(?:\s+|&nbsp;)(?:(?!&nbsp;)\S)+$/);
      if (k >= 0) {
        parca[i] = govde.slice(0, k) + govde.slice(k).replace(/^\s+/, '&nbsp;') + bosluk;
        break;
      }
      sonra = true;
    }
    return ac + parca.join('') + kapa;
  };
  return html
    .split(/(<script\b[\s\S]*?<\/script>)/)
    .map((x, i) => (i % 2 ? x : x.replace(/(<(p|li|h[1-3])(?:\s[^>]*)?>)([\s\S]*?)(<\/\2>)/g, bagla)))
    .join('');
}

/**
 * Sayı dizisi (1-2-3, 12-13-1, 1–13) satır sonunda çizgiden bölünmesin: metindeki dizi `.dizi` ile sarılır.
 * Kural örneği satırlarına (`kural-yazi`: her per zaten kendi kutusunda), etiketlere ve <script> içine dokunulmaz.
 */
export function diziBolunmez(html) {
  const sar = (hepsi, ac, etiket, ic, kapa) =>
    ac.includes('kural-yazi')
      ? hepsi
      : ac + ic.split(/(<[^>]*>)/).map((x, i) => (i % 2 ? x : x.replace(/\d+(?:[-–]\d+)+/g, '<span class="dizi">$&</span>'))).join('') + kapa;
  return html
    .split(/(<script\b[\s\S]*?<\/script>)/)
    .map((x, i) => (i % 2 ? x : x.replace(/(<(p|li|h[1-3]|small|span)(?:\s[^>]*)?>)([\s\S]*?)(<\/\2>)/g, sar)))
    .join('');
}

export function render(page) {
  const { meta, body: kaynak } = readPart(page.src);
  const raw = oyunAdresi(kaynak, `src/${page.src}.html`);
  // <!--sahne:KİMLİK-->, <!--serit:eller-->, <!--istaka:dizilir--> yerine oynatılan parça (sahne.mjs); durum CSS'i <head> içine
  const sahneCss = [];
  // sürükleme betiği olan sahne: <html class="surukle"> ilk boyamadan önce konur (ipucu satırı sonradan eklenip sayfayı kaydırmasın)
  let sahneJs = false;
  const body = raw.replace(/<!--(sahne|serit|istaka|ornek):([\w-]+)-->/g, (_, tur, id) => {
    const s = renderParca(tur, id);
    if (s.css) sahneCss.push(s.css);
    if (s.js) sahneJs = true;
    return s.html;
  });
  // yapılandırılmış veri: ana sayfada site + kuruluş; öbür sayfalarda görünen "Ana sayfa › …" satırından yol (BreadcrumbList)
  const bc = body.match(/<div class="breadcrumb"><a href="\/">([^<]+)<\/a> › ([^<]+)<\/div>/);
  const ld = page.slug === '' ? SITE_LD : bc && {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [[bc[1], '/'], [bc[2], href(page.slug)]].map(([name, u], k) => ({ '@type': 'ListItem', position: k + 1, name, item: `${SITE}${u}` })),
  };
  // "Hemen oyna" kutusu ve sonraki sayfalar makalenin sonuna (</article> öncesi)
  const main = diziBolunmez(sonSatir(page.next ? body.replace(/\n\s*<\/article>/, `${tail(page)}\n  </article>`) : body));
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
<meta property="og:image" content="${SITE}/paylasim.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(PAYLASIM_ALT)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@kuralokey">
<meta name="theme-color" content="#0f4a44">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/nunito-latin-ext-900-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ''}${sahneCss.length ? `\n<style>\n${sahneCss.join('\n')}\n</style>` : ''}${sahneJs ? `\n<script>if(window.PointerEvent)document.documentElement.classList.add('surukle')</script>\n<script src="/sahne.js" defer onerror="document.documentElement.classList.remove('surukle')"></script>` : ''}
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
  adresDenetle(join(ROOT, 'public', '_redirects'));
  for (const p of PAGES) writeFileSync(join(ROOT, 'public', `${p.src}.html`), render(p));
  writeFileSync(join(ROOT, 'public', '404.html'), render({ slug: '404', src: '404' }).replace(/<link rel="canonical"[^>]*>\n/, '<meta name="robots" content="noindex">\n').replace(/<meta property="og:url"[^>]*>\n/, ''));
  writeFileSync(
    join(ROOT, 'public', 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map((p) => `  <url><loc>${SITE}${href(p.slug)}</loc></url>`).join('\n')}\n</urlset>\n`,
  );
  writeFileSync(join(ROOT, 'public', 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log(`${PAGES.length} sayfa + 404, sitemap.xml, robots.txt yazıldı (apps/site/public).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) build();
