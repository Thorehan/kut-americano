import type { BildirNeden } from '@kut/core';
import type { DestekSonuc } from '../net/destek';

/** Şikâyetin durum kuralları (çizim: sikayet.ts). Sonuç her koltukta aynıdır; ekran başka bir şey göstermez. */

/** Düğmelerin sırası; adları destekPlan.ts `NEDENLER`de. */
export const SIRA: BildirNeden[] = ['ad', 'taciz', 'bekletme', 'hile', 'diger'];

export type SikayetHal = { ad: 'sec' } | { ad: 'bekle'; neden: BildirNeden } | { ad: 'gitti'; neden: BildirNeden } | { ad: 'hata'; neden: BildirNeden; mesaj: string };

export interface Akis {
  hal: () => SikayetHal;
  sec: (neden: BildirNeden) => void;
  yeniden: () => void;
}

/** Nedene dokununca gönderir; gönderilirken ve gittikten sonra ikinci kez göndermez. */
export function sikayetAkisi(gonder: (neden: BildirNeden) => Promise<DestekSonuc>, degisti: (h: SikayetHal) => void): Akis {
  let hal: SikayetHal = { ad: 'sec' };
  const koy = (h: SikayetHal) => degisti((hal = h));
  const yolla = async (neden: BildirNeden) => {
    koy({ ad: 'bekle', neden });
    const r = await gonder(neden).catch((): DestekSonuc => ({ ok: false, message: 'Şu an gönderilemedi, biraz sonra yeniden dene.' }));
    koy(r.ok ? { ad: 'gitti', neden } : { ad: 'hata', neden, mesaj: r.message });
  };
  return {
    hal: () => hal,
    sec: (neden) => void (hal.ad === 'sec' && yolla(neden)),
    yeniden: () => void (hal.ad === 'hata' && yolla(hal.neden)),
  };
}

/** Masada düğme: online masada, başkasının koltuğunda; oyundan çıkıp yerine bot geçen oyuncuda da durur. */
export const koltukSikayeti = (o: { acik: boolean; online: boolean; koltuk: number; bot: boolean; oyuncuydu: boolean }): boolean => o.acik && o.online && o.koltuk !== 0 && (!o.bot || o.oyuncuydu);
