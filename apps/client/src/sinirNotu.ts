import { trDayNum } from '@kut/core';

/**
 * Sunucunun günlük ödül sınırı bir oyunun Pass puanını ya da okeyle bitirme ödülünü azalttığında gösterilen metinler
 * (state iletisindeki passSinir / okeySinir). Her biri günde bir kez gösterilir; gün İstanbul takvimidir.
 * Alanlar yalnız sunucu ayarı açıkken gelir: gelmezse hiçbir şey yazılmaz.
 */
export const SINIR_METNI = {
  pass: 'Bugün bu oyunlardan alabileceğin Pass puanı doldu. Yarın yeniden kazanırsın.',
  okey: 'Bugünkü okeyle bitirme ödülün doldu. Yarın yeniden kazanırsın.',
} as const;
export type SinirTuru = keyof typeof SINIR_METNI;

const KEY = 'kut-sinir';
/** Metnin en son gösterildiği gün. */
let gorulen: Partial<Record<SinirTuru, number>> | null = null;

function oku(): Partial<Record<SinirTuru, number>> {
  if (gorulen) return gorulen;
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    gorulen = v && typeof v === 'object' ? v : {};
  } catch {
    gorulen = {};
  }
  return gorulen;
}

/** Bu oyunun sonunda gösterilecek metin; sınır işlemediyse ya da metin bugün gösterildiyse null. */
export function sinirMetni(tur: SinirTuru, sinir: boolean | undefined, now = Date.now()): string | null {
  return sinir === true && oku()[tur] !== trDayNum(now) ? SINIR_METNI[tur] : null;
}

export function sinirGoruldu(tur: SinirTuru, now = Date.now()) {
  const g = oku();
  if (g[tur] === trDayNum(now)) return;
  g[tur] = trDayNum(now);
  try {
    localStorage.setItem(KEY, JSON.stringify(gorulen));
  } catch {
    /* depolama yok: bu oturumda hatırlanır */
  }
}
