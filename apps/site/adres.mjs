// Oyunun adresi: sitede yazıldığı tek yer. Sayfa kaynaklarında {{OYUN}} yer tutucusu kullanılır (build.mjs değiştirir).
// `public/_redirects` elle yazılır; adres orada da aynı olmalı, yoksa derleme durur (`adresDenetle`).
import { readFileSync } from 'node:fs';

/** Sonunda `/` olmalı. */
export const OYUN = 'https://thorehan.github.io/kut-americano/';

/** Oyunun bugünkü, eski ve sonraki alan adları: sayfa kaynağına elle yazılmaz. */
const ELLE = /(?:thorehan\.github\.io|oyna\.kuralokey\.com)/;

/** Sayfa kaynağındaki yer tutucuyu adresle değiştirir; elle yazılmış oyun adresi görürse durur. */
export function oyunAdresi(metin, dosya) {
  if (ELLE.test(metin)) throw new Error(`${dosya}: oyun adresi elle yazılmış; yerine {{OYUN}} kullan (adres.mjs).`);
  return metin.replaceAll('{{OYUN}}', OYUN);
}

/** Kısa bağlantılar oyuna mı gidiyor: dört kuralın hedefi tam olarak beklenen adres olmalı. */
export function adresDenetle(yol) {
  if (!OYUN.startsWith('https://') || !OYUN.endsWith('/')) throw new Error(`adres.mjs: OYUN "https://" ile başlayıp "/" ile bitmeli (${OYUN}).`);
  const kurallar = new Map(
    readFileSync(yol, 'utf8').split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#')).map((s) => s.split(/\s+/)).map(([kaynak, hedef, kod]) => [kaynak, `${hedef} ${kod}`]),
  );
  for (const ad of ['oda', 'davet'])
    for (const son of ['', '/']) {
      const kaynak = `/${ad}/:kod${son}`;
      const beklenen = `${OYUN}?${ad}=:kod 302`;
      if (kurallar.get(kaynak) !== beklenen) throw new Error(`_redirects: "${kaynak}" kuralı "${kurallar.get(kaynak) ?? 'yok'}"; beklenen "${beklenen}" (adres.mjs).`);
    }
  for (const [kaynak, hedef] of kurallar) if (/^https?:/.test(hedef) && !hedef.startsWith(OYUN)) throw new Error(`_redirects: "${kaynak}" başka bir adrese gidiyor (${hedef}).`);
}
