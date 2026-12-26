import { parcaView } from './parca';

/** Oyun sonunda kazandığı kutuyu açmadan ayrılan oyuncuya, geldiği ekranda bir kez gösterilen satır. */
export const KUTU_NOTU = 'Kutun menüde seni bekliyor';

let kalan: string | null = null;

/** Masadan, kutu açılmadan çıkıldı. */
export function kutuBirakildi(id: string) {
  kalan = id;
}

/** Gösterilecek satır; bir kez verilir. Kutu bu arada açıldıysa null. */
export function kutuNotuAl(): string | null {
  const id = kalan;
  kalan = null;
  return id && parcaView()?.kutular.some((k) => k.id === id) ? KUTU_NOTU : null;
}
