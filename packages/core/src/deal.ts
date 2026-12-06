import { SEATS } from './game';

/**
 * Oynanabilir dağıtma (İstişare §34, §44 D1–D12). Bütünüyle görseldir: eller ve deste el başında
 * çekirdekte belirlenir; dağıtma yalnız animasyonun temposunu sürer. Sunucu (Room) ve yerel oyun
 * (LocalController) aynı küçük durum makinesini kullanır.
 *
 * Akış: el başında masada yığınlar hazırlanır (`prepMs`), sonra dağıtan iki kez dokunur:
 * 1. dokunuş → sırayla herkese 5 + 5 taş (fazlalık doğrudan başlayana), 2. dokunuş → sırayla 4'er taş.
 * Dağıtan hazırdan sonra `readyMs` içinde dokunmazsa, ya da iki dokunuş arasında `gapMs` geçerse,
 * kalanı kendiliğinden dağıtılır. Bot, bağlı olmayan oyuncu ya da ayarı kapalı oyuncu için hep otomatik.
 */
export const DEAL_MS = {
  /** Toplanma + ters dönme + karıştırma + yığınların dizilmesi (§44 D2). */
  prep: 1500,
  /** Hazırdan sonra ilk dokunuşu bekleme (§34 C5). */
  ready: 5000,
  /** İki dokunuş arası bekleme (§44 D9). */
  gap: 2000,
  /** 1. dokunuşun animasyonu (sırayla 5 + 5, fazlalık). */
  step1: 1100,
  /** 2. dokunuşun animasyonu (sırayla 4). */
  step2: 400,
  /** Artanların ortaya ve ıstakaların arkasına yerleşmesi. */
  rest: 350,
  /** Otomatik dağıtmanın tamamı (iki adım arada beklemeden). */
  auto: 2000,
  /** Art arda dokunuşlar arasında en kısa süre (fazlası düşer). */
  tapGap: 80,
} as const;

/** Dağıtmadaki adım sayısı (iki dokunuş). */
export const DEAL_STEPS = 2;

export interface DealState {
  /** Dağıtan: başlayanın sıra yönünde bir öncesi (başlayan dağıtanın sağında, §34 C1). */
  dealer: number;
  /** Başlayan: fazlalık taşı alır, 15 taşla başlar. */
  starter: number;
  /** Tamamlanan dokunuş sayısı (0–2). 2 = dağıtma bitti. */
  step: number;
  /** Kalan adımlar kendiliğinden oynandı (süre doldu, bot, ayar kapalı). */
  auto: boolean;
  /** Dokunulmazsa kalanın kendiliğinden dağıtılacağı an (ms, yerel saat). */
  until: number;
  /** Son kabul edilen dokunuşun anı. */
  lastTap: number;
  /** 1. adımın başladığı an (2. adımın animasyonu ondan sonra gelir). */
  step1At: number;
  /** Otomatiğin devraldığı adım (0: hepsi otomatik, 1: yalnız 2. adım); otomatik değilse -1. */
  autoFrom: number;
  /** Süre katsayısı (testlerde küçültülür; oyunda 1). */
  scale: number;
}

/** Ağ ve görünüm için: koltuklar alıcının görünümüne çevrilmiş, süre kalan ms olarak (saat farkı olmasın). */
export interface DealInfo {
  dealer: number;
  starter: number;
  step: number;
  auto: boolean;
  /** Kendiliğinden dağıtmaya kalan süre (ms); bittiyse 0. */
  left: number;
}

export const dealerOf = (starter: number) => (starter + SEATS - 1) % SEATS;

/**
 * Yeni el başında dağıtma. `byHand`: dağıtan dokunarak dağıtacak (bağlı insan ve ayarı açık);
 * değilse hemen otomatik.
 */
export function newDeal(starter: number, byHand: boolean, now: number, scale = 1): DealState {
  const d: DealState = { dealer: dealerOf(starter), starter, step: 0, auto: false, until: now + (DEAL_MS.prep + DEAL_MS.ready) * scale, lastTap: -Infinity, step1At: 0, autoFrom: -1, scale };
  if (!byHand) dealAuto(d, now);
  return d;
}

export const dealDone = (d: DealState | null) => !d || d.step >= DEAL_STEPS;

/** Kalan adımları kendiliğinden oynat. */
export function dealAuto(d: DealState, now: number) {
  if (d.step >= DEAL_STEPS) return;
  if (d.step === 0) d.step1At = Math.max(now, d.until - DEAL_MS.ready * d.scale);
  d.autoFrom = d.step;
  d.step = DEAL_STEPS;
  d.auto = true;
  d.until = now;
}

/**
 * Dağıtanın dokunuşu. all: kalanı hemen otomatik (ayarı kapalı oyuncu). Kabul edilirse true;
 * dağıtma bittiyse ya da çok sık dokunulduysa false (sessizce düşer).
 */
export function dealTap(d: DealState, now: number, all = false): boolean {
  if (d.step >= DEAL_STEPS) return false;
  if (all) {
    dealAuto(d, now);
    return true;
  }
  if (now - d.lastTap < DEAL_MS.tapGap * d.scale) return false;
  // hazırlık (yığınların dizilmesi) bitmeden gelen dokunuş düşer
  if (d.step === 0 && now < d.until - DEAL_MS.ready * d.scale) return false;
  d.lastTap = now;
  if (d.step === 0) d.step1At = now;
  d.step++;
  d.until = d.step < DEAL_STEPS ? now + (DEAL_MS.step1 + DEAL_MS.gap) * d.scale : now;
  return true;
}

/**
 * Dağıtma bittiğinde ekranda kalan animasyonun süresi (ms): oyuncular bu süre boyunca sekansı izler;
 * sonra el başı kural duyurusu gelir. Otomatikte hazırlık bitmeden bittiyse hazırlık da sayılır.
 */
export function dealTail(d: DealState, now: number): number {
  if (d.auto && d.autoFrom === 0) {
    const start = Math.max(now, d.step1At);
    return start - now + (DEAL_MS.auto + DEAL_MS.rest) * d.scale;
  }
  const step2Start = Math.max(now, d.step1At + DEAL_MS.step1 * d.scale);
  return step2Start - now + (DEAL_MS.step2 + DEAL_MS.rest) * d.scale;
}

/** Alıcının görünümü: koltuk `seat` 0 olur. */
export function dealInfoFor(d: DealState, seat: number, now: number): DealInfo {
  const rot = (x: number) => (x - seat + SEATS) % SEATS;
  return { dealer: rot(d.dealer), starter: rot(d.starter), step: d.step, auto: d.auto, left: Math.max(0, d.until - now) };
}
