import { siraUyarisi } from './siraUyari';

export type MasaDugmesi = 'group' | 'cancel' | 'lay' | 'discard';

export interface SonukHal {
  /** El sürüyor: taş dağıtılmıyor, el bitmedi. */
  oyunda: boolean;
  /** Sıra bende ve taş çekildi. */
  sira: boolean;
  /** Sıra bende, taş çekilmedi. */
  cek: boolean;
  /** Soldaki taş da alınabilir. */
  yan: boolean;
  secili: number;
  /** Hazırlanmış per sayısı. */
  hazir: number;
  buSiraAcildi: boolean;
  /** Çift Eli açılmadan önce: yalnız çift dizilir. */
  cift: boolean;
}

/** Sönük oyun düğmesine basınca çıkan tek satır; null: söylenecek bir şey yok. */
export function sonukNeden(d: MasaDugmesi, h: SonukHal): string | null {
  if (!h.oyunda) return null;
  if (d === 'group') return h.cift ? 'Önce çift olacak iki taşı seç.' : 'Önce per olacak taşları seç.';
  if (d === 'cancel') return h.cift ? 'Geri alınacak çift yok.' : 'Geri alınacak per yok.';
  if (!h.sira) return siraUyarisi(d === 'discard' ? 'at' : 'bitir', h);
  if (d === 'discard') return h.secili > 1 ? 'Atmak için tek taş seç.' : 'Önce atacağın taşı seç.';
  if (h.buSiraAcildi) return 'Kuralı açtığın sırada başka per inmez.';
  return `Önce taşları seç, ${h.cift ? 'Çift' : 'Per'} Ekle'ye bas.`;
}
