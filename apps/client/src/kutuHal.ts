import { type Balon, balon } from './balon';
import { PARCA_GEREK, gunKutusuVar, parcaView, toplananlar, videoGunu } from './parca';
import { postaList } from './posta';
import { DAILY_REWARDS, KP, dailyAvailable, profile } from './profile';
import type { IconName } from './ui/icons';

/** Ana menüdeki parça kutusu kartının ve kutu penceresindeki "nereden gelir" sırasının bugünkü hâli (çizim: ui/kutuKart.ts). */
export interface KartHal {
  yazi: string;
  /** Yapılacak iş var (açılacak kutu ya da birleştirilecek eşya): kart altın çerçeveli. */
  vurgu: boolean;
  rozet: Balon;
}

/** Açılmaya hazır kutular; KP ile kutu ancak hiçbiri kalmayınca alınır. */
export interface HazirKutu {
  sayi: number;
  /** Sıradaki kutu. `posta`: Posta'daki mesajın kimliği, kutu önce oradan alınır. */
  ilk: { id: string; posta: boolean };
  /** Hepsi Posta'da duruyor. */
  yalnizPosta: boolean;
}

/** Sıra: bekleyen bedava kutu, Posta'daki kutu, en son KP ile alınıp açılmamış kutu. Hazır kutu yoksa null. */
export function hazirKutu(): HazirKutu | null {
  const v = parcaView();
  if (!v) return null;
  const bekleyen = (kp: boolean) => v.kutular.filter((k) => (k.k === 'kp') === kp).map((k) => ({ id: k.id, posta: false }));
  const posta = postaList()
    .filter((m) => m.kutu && m.reward === 'al')
    .map((m) => ({ id: m.id, posta: true }));
  const sira = [...bekleyen(false), ...posta, ...bekleyen(true)];
  return sira.length ? { sayi: sira.length, ilk: sira[0], yalnizPosta: !v.kutular.length } : null;
}

/** null: mekanik kapalı, kart çizilmez. */
export function kartHal(): KartHal | null {
  if (!parcaView()) return null;
  const n = hazirKutu()?.sayi ?? 0;
  const rozet = n || (balon('parca') === 'nokta' ? 'nokta' : 0);
  if (n) return { yazi: n === 1 ? 'Kutun var · Aç' : `${n} kutun var · Aç`, vurgu: true, rozet };
  const esya = toplananlar();
  if (esya.some((x) => x.nos.length >= PARCA_GEREK)) return { yazi: 'Birleştir', vurgu: true, rozet };
  const g = videoGunu();
  const yazi = g ? (g.kutu ? 'Bugünkü kutun alındı' : `Bugün ${g.say}/${g.gerek} video`) : esya.length ? `${esya.length} eşya topluyorsun` : 'Topla, birleştir';
  return { yazi, vurgu: false, rozet };
}

export interface Kaynak {
  ic: IconName | 'coin';
  ad: string;
  durum: string;
  /** Bugünkü payı alındı. */
  tamam?: boolean;
}

const YOK = 'Şu an yok';

/** Günlük girişin bugünkü günü (1–7); bugünün ödülü alınmadıysa alınacak gün. */
function girisGunu(): number {
  return dailyAvailable()?.day ?? ((Math.max(1, profile().daily.streak) - 1) % DAILY_REWARDS.length) + 1;
}

/** Kutunun geldiği yerler. Sayılar sunucudan gelir; kapalı kaynakta "Şu an yok" yazar. */
export function kaynaklar(): Kaynak[] {
  const g = videoGunu();
  const gun = girisGunu();
  const al = parcaView()?.al;
  return [
    { ic: 'video', ad: 'Günün videoları', durum: g ? (g.kutu ? 'Bugünkü kutun alındı' : `Bugün ${g.say}/${g.gerek}`) : YOK, tamam: !!g?.kutu },
    { ic: 'check', ad: '7 günlük giriş', durum: gunKutusuVar(DAILY_REWARDS.length - gun) ? `Bugün ${gun}. gün` : YOK },
    { ic: 'globe', ad: 'Maç Ara sonu', durum: 'Kutu çıkabilir' },
    { ic: 'coin', ad: `${KP} ile`, durum: !al ? YOK : al.neden === 'bitti' ? 'Yeni eşyalar gelince' : al.kalan > 0 ? `Bu hafta ${al.kalan} hak` : 'Pazartesi yenilenir' },
  ];
}
