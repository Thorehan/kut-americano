/**
 * Arka ray açıkken yönlendirme şeridine uzun yazıyla yer kalmazsa denenecek kısa karşılıklar, uzundan kısaya.
 * Süre (" · … sn") korunur; en sonda o da düşer. Kısası olmayan yazılarda liste boştur.
 */
const SHORT: [RegExp, string[]][] = [
  [/^Sıra sende · ortadan çek ya da/, ['Çek ya da soldaki taşı al', 'Ortadan çek']],
  [/^Sıra sende · ortadan çek/, ['Ortadan çek']],
  [/^(Per|Çift, seri, küt) diz ·/, ['Per diz · işle · taş at', 'Taş at']],
  [/^(Kural|Çiftler) açıld/, ['Açıldı · bir taş at', 'Taş at']],
  [/^(Sadece kuralı aç|Tam \d+ çiftle aç \()/, ['Kuralı aç ya da taş at', 'Aç ya da taş at']],
  [/^Tek seferde açabiliyorsan/, ['Aç ya da taş at']],
  [/^Elin hazır! "Elden Bit"e bas/, ['"Elden Bit"e bas']],
  [/^El tek seferde bitmiyor/, ['Taş at']],
  [/^Per tamam değil/, ['Per tamam değil', 'Per eksik']],
  [/^Kural tamam değil/, ['Kural tamam değil', 'Kural eksik']],
  [/^Tam \d+ çiftle açılır/, ['Fazlasını geri al']],
  [/^\d+\/\d+ (per|çift) hazır/, []], // aşağıda: sayı yazıdan gelir
  [/^Çifti sende!/, ['Alıyor musun?']],
  [/^Yan taşı istiyor musun/, ['İstiyor musun?']],
  [/ soruluyor/, ['Soruluyor…']],
  [/^Bağlantın koptu ·/, ['Bağlantın koptu']],
];

export function shortStatus(text: string): string[] {
  const clock = text.match(/ · [^·]*\d+ sn$/)?.[0] ?? '';
  const main = clock ? text.slice(0, -clock.length) : text;
  const ready = main.match(/^\d+\/\d+ (per|çift) hazır/)?.[0];
  const list = ready ? [ready] : (SHORT.find(([re]) => re.test(main))?.[1] ?? []);
  return clock ? [...list.map((t) => t + clock), ...list.slice(-1)] : list;
}
