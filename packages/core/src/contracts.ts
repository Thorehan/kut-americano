import type { MsgPart } from './mesaj';
import { COLORS, type Color } from './tiles';

/** normal: kural açılır, sonra dizilir/işlenir · eldenBitme: tüm el tek seferde · ciftEli: çiftlerle tek seferde, puan ×2 */
export type ContractMode = 'normal' | 'eldenBitme' | 'ciftEli';

export interface Requirement {
  /** cift yalnız özel ellerde (§82): aynı renk + aynı sayı iki taş, boy her zaman 2. */
  kind: 'kut' | 'seri' | 'cift';
  /** Açılışta per tam olarak kaç taş olmalı (fazlalık o sırada yere inemez). */
  size: number;
}

export interface Contract {
  name: string;
  mode: ContractMode;
  reqs: Requirement[];
  description: string;
  /** Örneği olan elde açıklamanın taşları ayrı parça olan biçimi (mesaj.ts): masadaki kural kartı taş resmi çizer. */
  descriptionParts?: MsgPart[];
  /** Özel el (§82): oda kurucusunun tanımı; CONTRACTS dizisinde yoktur. */
  custom?: true;
  /** Özel elin kısa adı ("2Ç + 2×3K"); uzun ad sığmayan yerlerde. */
  short?: string;
}

/** Özel el tanımı (§82): yalnız veri; ad ve açıklama tanımdan üretilir (custom.ts). */
export interface CustomContract {
  reqs: Requirement[];
}

/** contractOrder'da özel el numarası: CUSTOM_BASE + customContracts dizini. 0–14 hazır kurallardır. */
export const CUSTOM_BASE = 100;
/** Bir odada/oyunda en çok bu kadar özel el tanımı. */
export const CUSTOM_MAX_HANDS = 15;

export function isCustomIndex(i: number): boolean {
  return i >= CUSTOM_BASE;
}

/** Bu el çift isteyen (karma) özel el mi: Çift Eli'nin sonradan çift dizme ve "çifti bende" kuralları geçerli olur. */
export function hasCift(c: Pick<Contract, 'reqs'>): boolean {
  return c.reqs.some((r) => r.kind === 'cift');
}

const kut = (size: number): Requirement => ({ kind: 'kut', size });
const seri = (size: number): Requirement => ({ kind: 'seri', size });

const example = (lead: string, stones: MsgPart[]): MsgPart[] => [`${lead} (ör. `, ...stones, ').'];
const kutOf = (value: number, colors: readonly Color[]): MsgPart[] => colors.map((color) => ({ color, value }));
const seriOf = (color: Color, from: number, to: number): MsgPart[] => Array.from({ length: to - from + 1 }, (_, i) => ({ color, value: from + i }));

/**
 * 15 kural (İstişare §2). Bu dizinin sırası DEĞİŞMEZ: kayıtlı oyunlar, istatistikler ve rastgele oranlar
 * dizine bağlıdır. Tam oyunun oynanış sırası FULL_ORDER'dadır (§28 C3). Açıklamalar el başında ve sol
 * üstteki kural kutusunda görünür.
 */
export const CONTRACTS: readonly Contract[] = [
  { name: "3'lü Küt", mode: 'normal', reqs: [kut(3)], description: 'Aynı sayıdan 3 farklı renk taş aç (ör. kırmızı 7 · sarı 7 · mavi 7).', descriptionParts: example('Aynı sayıdan 3 farklı renk taş aç', kutOf(7, ['red', 'yellow', 'blue'])) },
  { name: "3'lü Seri", mode: 'normal', reqs: [seri(3)], description: 'Aynı renkten 3 ardışık taş aç (ör. mavi 4-5-6).', descriptionParts: example('Aynı renkten 3 ardışık taş aç', seriOf('blue', 4, 6)) },
  { name: "3'lü Küt + 3'lü Seri", mode: 'normal', reqs: [kut(3), seri(3)], description: "Bir 3'lü küt ve bir 3'lü seriyi aynı anda aç." },
  { name: "4'lü Küt", mode: 'normal', reqs: [kut(4)], description: 'Aynı sayıdan dört rengin hepsini aç (ör. 9 · 9 · 9 · 9).', descriptionParts: example('Aynı sayıdan dört rengin hepsini aç', kutOf(9, COLORS)) },
  { name: "4'lü Seri", mode: 'normal', reqs: [seri(4)], description: 'Aynı renkten 4 ardışık taş aç (ör. sarı 8-9-10-11).', descriptionParts: example('Aynı renkten 4 ardışık taş aç', seriOf('yellow', 8, 11)) },
  { name: "4'lü Küt + 3'lü Seri", mode: 'normal', reqs: [kut(4), seri(3)], description: "Bir 4'lü küt ve bir 3'lü seriyi aynı anda aç (7 taş)." },
  { name: "4'lü Seri + 3'lü Küt", mode: 'normal', reqs: [seri(4), kut(3)], description: "Bir 4'lü seri ve bir 3'lü kütü aynı anda aç (7 taş)." },
  { name: "4'lü Küt + 4'lü Seri", mode: 'normal', reqs: [kut(4), seri(4)], description: "Bir 4'lü küt ve bir 4'lü seriyi aynı anda aç." },
  { name: "İki 4'lü Küt", mode: 'normal', reqs: [kut(4), kut(4)], description: "İki ayrı 4'lü kütü aynı anda aç (8 taş)." },
  { name: "İki 4'lü Seri", mode: 'normal', reqs: [seri(4), seri(4)], description: "İki ayrı 4'lü seriyi aynı anda aç (8 taş)." },
  { name: "5'li Seri", mode: 'normal', reqs: [seri(5)], description: 'Aynı renkten 5 ardışık taş aç (ör. kırmızı 3-4-5-6-7).', descriptionParts: example('Aynı renkten 5 ardışık taş aç', seriOf('red', 3, 7)) },
  { name: "5'li Seri + 3'lü Küt", mode: 'normal', reqs: [seri(5), kut(3)], description: "Bir 5'li seri ve bir 3'lü kütü aynı anda aç (8 taş)." },
  { name: "5'li Seri + 4'lü Küt", mode: 'normal', reqs: [seri(5), kut(4)], description: "Bir 5'li seri ve bir 4'lü kütü aynı anda aç (9 taş)." },
  { name: 'Elden Bitme', mode: 'eldenBitme', reqs: [], description: 'Hiç açmadan, tüm elini tek seferde küt/seri olarak dizip bit.' },
  { name: 'Çift Eli', mode: 'ciftEli', reqs: [], description: 'Tam 5 çiftle aç; sonra çift, seri, küt diz ve işle. Atılan taşın eşi sendeyse +1 taşla al. ×2' },
];

// ------------------------------------------------------------ oyun uzunluğu

/** short: 5 el (mobilde kısa oturum) · full: 15 el · special: yalnız özel eller (4 el) */
export type GameLength = 'short' | 'full' | 'special';

/** Kısa oyunda el sayısı. */
export const SHORT_ROUNDS = 5;

const idx = (name: string) => {
  const i = CONTRACTS.findIndex((c) => c.name === name);
  if (i < 0) throw new Error('kural yok: ' + name);
  return i;
};

/** Kısa + Sıralı: kolaydan zora 5 el, sonda Çift Eli (×2). */
export const SHORT_ORDER: readonly number[] = [
  idx("3'lü Küt"),
  idx("3'lü Seri"),
  idx("4'lü Küt + 3'lü Seri"),
  idx("5'li Seri"),
  idx('Çift Eli'),
];

/** Tam oyun (Sıralı): 13 normal el kolaydan zora, sonra Çift Eli (14.), en son Elden Bitme (15.) — §28 C1. */
export const FULL_ORDER: readonly number[] = [
  ...CONTRACTS.map((_, i) => i).filter((i) => CONTRACTS[i].mode === 'normal'),
  idx('Çift Eli'),
  idx('Elden Bitme'),
];

/** Bir kuralın tam oyundaki oynanış sırası (0 tabanlı). Seçili eller bu sırayla oynanır. */
export function playRank(contract: number): number {
  return FULL_ORDER.indexOf(contract);
}

/** Özel eller modu (kısa modun bir türü): Çift Eli ve Elden Bitme sırayla, 4 el (§28 C2). */
export const SPECIAL_ORDER: readonly number[] = [idx('Çift Eli'), idx('Elden Bitme'), idx('Çift Eli'), idx('Elden Bitme')];
export const SPECIAL_ROUNDS = SPECIAL_ORDER.length;

// ------------------------------------------------------------ arkadaş odası: serbest el sırası (§28 B)

/** Serbest sırada (gelişmiş el seçimi) toplam el sınırı: tam oyundaki el sayısı (§28 B3). */
export const ORDER_MAX = CONTRACTS.length;
/** Test oyuncusu kurucu, oda için toplam sınırı en fazla buna çıkarabilir (§28 B3). */
export const ORDER_MAX_TESTER = 30;

/**
 * Serbest el sırasını doğrular: geçerli kural numaraları, tekrar ve serbest sıra serbest; en fazla
 * `max` el (fazlası kesilir). Boş ya da geçersizse null. Tek bir el için ayrı sınır yoktur.
 * customCount: odadaki özel el tanımı sayısı (§82); verilmezse özel el numaraları (100+) atılır.
 */
export function cleanOrder(list: unknown, max: number = ORDER_MAX, customCount = 0): number[] | null {
  if (!Array.isArray(list)) return null;
  const ok = list.filter((i): i is number => validContractIndex(i, customCount)).slice(0, Math.max(1, Math.floor(max)));
  return ok.length ? ok : null;
}

/** Geçerli kural numarası mı: 0–14 hazır kural ya da CUSTOM_BASE + i (i < customCount; §82). */
export function validContractIndex(i: unknown, customCount = 0): i is number {
  if (typeof i !== 'number' || !Number.isInteger(i)) return false;
  return (i >= 0 && i < CONTRACTS.length) || (i >= CUSTOM_BASE && i < CUSTOM_BASE + customCount);
}

/** Bu uzunlukta kaç el oynanır. */
export function roundsFor(length: GameLength): number {
  return length === 'short' ? SHORT_ROUNDS : length === 'special' ? SPECIAL_ROUNDS : CONTRACTS.length;
}

// ------------------------------------------------------------ rastgele mod

/** classic: 15 el sırayla (FULL_ORDER) · random: her elin kuralı aşağıdaki oranlarla rastgele seçilir */
export type RuleOrder = 'classic' | 'random';

/**
 * Rastgele modda her kuralın seçilme ağırlığı (toplam 100 → doğrudan yüzde).
 * Kolay kurallar biraz daha sık, özel eller (Elden Bitme, Çift Eli) daha seyrek gelir.
 */
export const RANDOM_WEIGHTS: readonly number[] = [9, 9, 8, 7, 7, 7, 7, 6, 6, 6, 6, 6, 5, 6, 5];

/** Aynı kural en fazla bu kadar kez gelebilir. */
export const RANDOM_MAX_REPEAT = 2;

/**
 * Rastgele mod için el sırası üretir: ağırlıklı seçim, aynı kural art arda gelmez
 * ve bir oyunda en fazla RANDOM_MAX_REPEAT kez gelir. İlk el dahil her el her kural olabilir.
 */
export function randomContractOrder(rand: () => number, rounds = CONTRACTS.length): number[] {
  const order: number[] = [];
  const count = CONTRACTS.map(() => 0);
  for (let r = 0; r < rounds; r++) {
    const prev = order[order.length - 1];
    let pool = CONTRACTS.map((_, i) => i).filter((i) => i !== prev && count[i] < RANDOM_MAX_REPEAT);
    if (!pool.length) pool = CONTRACTS.map((_, i) => i).filter((i) => i !== prev);
    const total = pool.reduce((a, i) => a + RANDOM_WEIGHTS[i], 0);
    let x = rand() * total;
    let pick = pool[pool.length - 1];
    for (const i of pool) {
      x -= RANDOM_WEIGHTS[i];
      if (x < 0) {
        pick = i;
        break;
      }
    }
    order.push(pick);
    count[pick]++;
  }
  return order;
}
