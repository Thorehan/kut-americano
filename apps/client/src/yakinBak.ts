/**
 * "Yakından bakma" ayarı (Ayarlar → Oyun, varsayılan açık, yalnız bu cihazda): perlere basılı tutunca yakından
 * bakma ve iki parmakla odak kipi. Kapalıyken ve öğreticide masa bu özellik hiç yokmuş gibi davranır
 * (TableScene.yakin). Kayıt: '1' açık · '0' oyuncu kapattı · yok = seçilmedi, açık.
 */
const KEY = 'kut-yakin-bak';
/** Yalnız cihaza yazılamadıysa: seçim bu oturumda burada durur. */
let secim: boolean | null = null;

export function yakinBakOn(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v !== null) return v !== '0';
  } catch {
    // depolama kapalı: oturumdaki seçim
  }
  return secim ?? true;
}

export function setYakinBak(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
    secim = null; // kayıt cihazda: sonradan silinirse "seçilmedi" (açık) sayılır
  } catch {
    secim = on; // depolama kapalı: ayar yalnız bu oturumda tutulur
  }
}

/** Pere uzun basınca yakından bakma açılır mı: yalnız elde seçili taş yokken. Seçili taş varsa basış, uzun da olsa taşı pere işler. */
export function uzunBasisBakar(seciliTas: number): boolean {
  return seciliTas === 0;
}
