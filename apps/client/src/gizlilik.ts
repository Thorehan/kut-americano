import { accountId } from './account';
import { gizlilikGorulduYaz, gorulenGizlilik } from './net/gizlilikKayit';
import type { IconName } from './ui/icons';
import { yeniOyuncu } from './ustaIpucu';

/** Gizlilik bilgilendirmesinin kuralları (çizim: ui/gizlilikWin.ts). Bilgilendirmedir, onay istemez. */

/** Metnin adresi. Metin yayınlandığı gün `GIZLILIK_YAYINDA` true olur: bilgilendirme, Ayarlar satırı ve mesaj formu birlikte açılır. */
export const GIZLILIK_URL = 'https://kuralokey.com/gizlilik';
export const GIZLILIK_YAYINDA: boolean = false;

export interface GizlilikSatir {
  ic: IconName;
  renk: number;
  ad: string;
  alt: string;
}

/** Kısa bilgi; sitedeki metinle aynı şeyi söyler. */
export const KISA: GizlilikSatir[] = [
  { ic: 'user', renk: 0x3b8fe6, ad: 'Rastgele bir hesap kimliği ve oyun adın', alt: 'Seni tanımak için. Oyun adını diğer oyuncular da görür.' },
  { ic: 'trophy', renk: 0xe0962a, ad: 'Oyundaki ilerlemen ve arkadaş listen', alt: 'Kaldığın yerden sürdürmen için. Kayıtlar yurt dışındaki sunucularda işlenir.' },
  { ic: 'shield', renk: 0x2e9a5c, ad: 'Oynamak için ad-soyad, e-posta ya da telefon istenmez', alt: "Hesabını istediğin zaman Ayarlar'dan silebilirsin." },
];
/** Veri sorumlusunun adı, sitedeki metinle aynı. Metin yayınlanmadan depoya yazılmaz; `GIZLILIK_YAYINDA` ile birlikte doldurulur. */
export const SORUMLU_AD: string = '';

/** Metnin sürümü: tutulan bilgi ya da kullanım amacı değişince artar (yazım düzeltmesinde artmaz), değişen `DEGISEN`e yazılır. */
export const GIZLILIK_SURUM = 1;
export const DEGISEN: Record<number, GizlilikSatir[]> = {};

/** ilk: yeni oyuncu, her şeyden önce · eski: metinden önce oynamış oyuncu · yeni: metin değişti. */
export type GizlilikHal = 'ilk' | 'eski' | 'yeni';

export function gizlilikHali(o: { yayinda: boolean; gorulen: number; surum: number; yeniOyuncu: boolean }): GizlilikHal | null {
  if (!o.yayinda || o.gorulen >= o.surum) return null;
  return o.gorulen > 0 ? 'yeni' : o.yeniOyuncu ? 'ilk' : 'eski';
}

/** Son görülenden sonra değişenler, en yenisi başta; pencereye üçü sığar, tamamı sitede. */
export const degisenler = (gorulen: number, liste = DEGISEN): GizlilikSatir[] =>
  Object.keys(liste)
    .map(Number)
    .filter((s) => s > gorulen)
    .sort((a, b) => b - a)
    .flatMap((s) => liste[s])
    .slice(0, 3);

/** Görülen sürüm tek yerde durur: net/gizlilikKayit.ts (cihaz ve hesap). */
export const gorulenSurum = gorulenGizlilik;
/** Düğmeye basıldı: cihaza yazılır, bekleyen yeni hesap açılır. */
export const gizlilikGoruldu = (surum = GIZLILIK_SURUM) => gizlilikGorulduYaz(surum);

export const siradakiGizlilik = (): GizlilikHal | null =>
  gizlilikHali({ yayinda: GIZLILIK_YAYINDA, gorulen: gorulenSurum(), surum: GIZLILIK_SURUM, yeniOyuncu: !accountId() || yeniOyuncu() });
