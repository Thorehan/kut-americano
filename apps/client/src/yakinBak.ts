/**
 * Deneme ayarı (Ayarlar, varsayılan kapalı, yalnız bu cihazda): perlere basılı tutunca yakından bakma ve iki
 * parmakla odak kipi. Kapalıyken masa bu özellik hiç yokmuş gibi davranır (TableScene.deneme).
 */
const KEY = 'kut-yakin-bak';

export function yakinBakOn(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setYakinBak(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // depolama kapalı: ayar bu cihazda tutulamaz, kapalı sayılır
  }
}
