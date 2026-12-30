/**
 * Kendi kendine oynama kodu derlemede var mı (deneme APK'sı / yayın ayrımı).
 *   node paket-denetle.mjs yok <dist>   yayın derlemesi: bulunursa 1 döner
 *   node paket-denetle.mjs var <dist>   deneme derlemesi: bulunmazsa 1 döner
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const IZ = '__kutOyna';

/** İzi taşıyan dosyalar; hiç .js yoksa hata (boş klasör "temiz" sayılmasın). */
export function izliDosyalar(dist) {
  const js = readdirSync(dist, { recursive: true }).map(String).filter((f) => /\.(m?js|html)$/.test(f));
  if (!js.some((f) => f.endsWith('js'))) throw new Error('Derlemede betik bulunamadı.');
  return js.filter((f) => readFileSync(join(dist, f), 'utf8').includes(IZ));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , kip, dist] = process.argv;
  if (!['var', 'yok'].includes(kip) || !dist) throw new Error('Kullanım: paket-denetle.mjs var|yok <dist>');
  const bulunan = izliDosyalar(dist);
  const tamam = (bulunan.length > 0) === (kip === 'var');
  console.log(tamam ? `Tamam: kendi kendine oynama kodu ${kip}.` : `::error::${kip === 'yok' ? `Yayın derlemesinde kendi kendine oynama kodu var: ${bulunan.join(', ')}` : 'Deneme derlemesinde kendi kendine oynama kodu yok (kendiOyna.ts ve main.ts satırı gerekli).'}`);
  process.exitCode = tamam ? 0 : 1;
}
