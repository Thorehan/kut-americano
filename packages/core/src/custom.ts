import { CONTRACTS, CUSTOM_BASE, CUSTOM_MAX_HANDS, Contract, CustomContract, Requirement, hasCift } from './contracts';
import { mulberry32, shuffle } from './rng';
import { canOpenContract } from './solver';
import { createTileSet } from './tiles';

/**
 * Özel eller (§82): oda kurucusunun kendi kuralı. Tanım yalnız veridir (istek listesi); ad, kısa ad ve
 * açıklama tanımdan üretilir, serbest metin yoktur. Hazır 15 kural (CONTRACTS) ve dizinleri değişmez.
 */

/** Açılışta yere inen toplam taş sınırı: el 14 taş, açan bir taş atmak zorunda. */
export const CUSTOM_MAX_TILES = 14;
/** Bir tanımda en çok bu kadar istek satırı (tür + boy + adet; aynı tür ve boy tek satırdır). */
export const CUSTOM_MAX_ROWS = 4;
/** Özel elde açılışta tek seri en çok bu kadar taş (sonraki dizmelerde MAX_SERI_LAY geçerlidir). */
export const CUSTOM_MAX_SERI = 7;
/** Ad bundan uzunsa dar yerlerde (kural kartı, şerit) kısa biçim kullanılır. */
export const CUSTOM_NAME_LONG = 26;

/** Bir istek satırı: aynı tür ve boydan `count` per. */
export interface CustomRow {
  kind: Requirement['kind'];
  size: number;
  count: number;
}

export type CustomProblemCode = 'bicim' | 'bos' | 'tur' | 'boy' | 'satir' | 'tas';

/**
 * `sameAs`: tanım hazır bir kuralla (CONTRACTS dizini) aynı istekleri istiyorsa o kuralın numarası.
 * Engel değildir (tanım yine "özel" sayılır); arayüz "bu, hazır X eliyle aynı" uyarısı gösterebilsin diye.
 */
export type CustomCheck =
  | { ok: true; def: CustomContract; sameAs?: number }
  | { ok: false; code: CustomProblemCode; text: string };

const reqsKey = (reqs: readonly Requirement[]): string =>
  reqs
    .map((r) => r.kind + r.size)
    .sort()
    .join('+');

/**
 * Tanımla aynı istekleri isteyen hazır kuralın numarası (sıra önemsiz); yoksa -1.
 * Yalnız normal eller karşılaştırılır: Çift Eli ve Elden Bitme'nin kendi kipleri var (5 çiftlik özel el Çift Eli değildir, ×1).
 */
export function customSameAs(def: CustomContract): number {
  const key = reqsKey(def.reqs);
  return CONTRACTS.findIndex((c) => c.mode === 'normal' && !c.custom && reqsKey(c.reqs) === key);
}

/** Tanımın satırları: aynı tür + boy birleşir, ilk görüldüğü sıra korunur. */
export function customRows(def: CustomContract): CustomRow[] {
  const rows: CustomRow[] = [];
  for (const r of def.reqs) {
    const row = rows.find((x) => x.kind === r.kind && x.size === r.size);
    if (row) row.count++;
    else rows.push({ kind: r.kind, size: r.size, count: 1 });
  }
  return rows;
}

/** Açılışta inen toplam taş. */
export function customTileCount(def: CustomContract): number {
  return def.reqs.reduce((n, r) => n + r.size, 0);
}

/**
 * Tanımı doğrular ve düzgün biçime getirir (aynı tür + boy yan yana, ilk görülme sırasıyla).
 * Geçersizse neden kodu ve oyuncuya gösterilecek metin döner. Ağdan/kayıttan gelen veri için güvenlidir.
 */
export function validateCustomContract(raw: unknown): CustomCheck {
  const bad = (code: CustomProblemCode, text: string): CustomCheck => ({ ok: false, code, text });
  const list = raw && typeof raw === 'object' ? (raw as { reqs?: unknown }).reqs : undefined;
  if (!Array.isArray(list)) return bad('bicim', 'Özel el tanımı okunamadı.');
  if (list.length === 0) return bad('bos', 'En az bir istek ekle.');
  // 14 taş sınırı en çok 7 per demek; daha uzun liste zaten geçersiz (ağdan gelen şişirilmiş veri de burada kesilir)
  if (list.length > CUSTOM_MAX_TILES / 2) return bad('tas', `Açılış en çok ${CUSTOM_MAX_TILES} taş olabilir (bir taş atman gerekir). Bir isteği küçült ya da sil.`);
  const reqs: Requirement[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') return bad('bicim', 'Özel el tanımı okunamadı.');
    const { kind, size } = item as { kind?: unknown; size?: unknown };
    if (kind !== 'kut' && kind !== 'seri' && kind !== 'cift') return bad('tur', 'İstek türü Küt, Seri ya da Çift olmalı.');
    if (typeof size !== 'number' || !Number.isInteger(size)) return bad('boy', 'İstek boyu tam sayı olmalı.');
    if (kind === 'kut' && (size < 3 || size > 4)) return bad('boy', 'Küt 3 ya da 4 taş olur.');
    if (kind === 'seri' && size < 3) return bad('boy', 'Seri en az 3 taş olur.');
    if (kind === 'seri' && size > CUSTOM_MAX_SERI) return bad('boy', `Seri en çok ${CUSTOM_MAX_SERI} taş olabilir.`);
    if (kind === 'cift' && size !== 2) return bad('boy', 'Çift 2 taş olur.');
    reqs.push({ kind, size });
  }
  const rows = customRows({ reqs });
  if (rows.length > CUSTOM_MAX_ROWS) return bad('satir', `En çok ${CUSTOM_MAX_ROWS} istek satırı olabilir.`);
  const total = customTileCount({ reqs });
  if (total > CUSTOM_MAX_TILES) {
    return bad('tas', `Açılış ${total} taş: en çok ${CUSTOM_MAX_TILES} olabilir (bir taş atman gerekir). Bir isteği küçült ya da sil.`);
  }
  const def: CustomContract = { reqs: rows.flatMap((r) => Array.from({ length: r.count }, () => ({ kind: r.kind, size: r.size }))) };
  const same = customSameAs(def);
  return same >= 0 ? { ok: true, def, sameAs: same } : { ok: true, def };
}

/**
 * Bir oyunun/odanın özel el listesini doğrular. Biri bile geçersizse ya da sınır aşılırsa null:
 * el numaraları (CUSTOM_BASE + i) dizine bağlı olduğundan geçersiz tanım sessizce atılmaz.
 * Boş liste [] döner.
 */
export function cleanCustomContracts(raw: unknown): CustomContract[] | null {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw) || raw.length > CUSTOM_MAX_HANDS) return null;
  const out: CustomContract[] = [];
  for (const item of raw) {
    const c = validateCustomContract(item);
    if (!c.ok) return null;
    out.push(c.def);
  }
  return out;
}

// ------------------------------------------------------------ ad üretimi

const COUNT_WORDS: Record<number, string> = { 2: 'İki', 3: 'Üç', 4: 'Dört' };
/** 3'lü · 4'lü · 5'li · 6'lı · 7'li */
const SIZE_SUFFIX: Record<number, string> = { 3: "'lü", 4: "'lü", 5: "'li", 6: "'lı", 7: "'li" };
const KIND_NAMES = { kut: 'Küt', seri: 'Seri', cift: 'Çift' } as const;
const KIND_SHORT = { kut: 'K', seri: 'S', cift: 'Ç' } as const;

function rowName(r: CustomRow): string {
  if (r.kind === 'cift') return `${r.count} Çift`;
  const one = `${r.size}${SIZE_SUFFIX[r.size] ?? "'li"} ${KIND_NAMES[r.kind]}`;
  return r.count === 1 ? one : `${COUNT_WORDS[r.count] ?? r.count} ${one}`;
}

function rowShort(r: CustomRow): string {
  if (r.kind === 'cift') return `${r.count}Ç`;
  return `${r.count > 1 ? r.count + '×' : ''}${r.size}${KIND_SHORT[r.kind]}`;
}

/** Tam ad: "2 Çift + İki 3'lü Küt". */
export function customName(def: CustomContract): string {
  return customRows(def).map(rowName).join(' + ');
}

/** Kısa ad: "2Ç + 2×3K" · "2Ç + 4K + 5S + 3S". */
export function customShortName(def: CustomContract): string {
  return customRows(def).map(rowShort).join(' + ');
}

/** Dar yerde gösterilecek ad: tam ad `max` harfi aşıyorsa kısa biçim. */
export function customLabel(def: CustomContract, max = CUSTOM_NAME_LONG): string {
  const name = customName(def);
  return name.length > max ? customShortName(def) : name;
}

/** El başında ve kural kutusunda görünen açıklama. */
export function customDescription(def: CustomContract): string {
  const rows = customRows(def);
  const total = customTileCount(def);
  const single = rows.length === 1 && rows[0].count === 1;
  const head = single ? `${rowName(rows[0])} aç (${total} taş).` : `${rows.map(rowName).join(', ')}: hepsini aynı anda aç (${total} taş).`;
  return hasCift(def) ? `${head} Çift: aynı renk, aynı sayı. Sonra çift de dizebilirsin; atılan taşın eşi sendeyse +1 taşla al.` : head;
}

/** Tanımdan oynanabilir kural (mode 'normal': açılır, sonra dizilir/işlenir). */
export function customContract(def: CustomContract): Contract {
  return { name: customName(def), short: customShortName(def), mode: 'normal', reqs: def.reqs.map((r) => ({ ...r })), description: customDescription(def), custom: true };
}

/** Kural numarasından kural: 0–14 hazır, CUSTOM_BASE + i özel. Bilinmiyorsa undefined. */
export function contractAt(index: number, customs?: readonly CustomContract[]): Contract | undefined {
  if (index >= CUSTOM_BASE) {
    const def = customs?.[index - CUSTOM_BASE];
    return def ? customContract(def) : undefined;
  }
  return CONTRACTS[index];
}

// ------------------------------------------------------------ zorluk kestirimi

export type CustomLevel = 'kolay' | 'orta' | 'zor' | 'cokZor';
export const CUSTOM_LEVEL_NAMES: Record<CustomLevel, string> = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor', cokZor: 'Çok zor' };

/** Yüzdeden (0–100) zorluk: ≥60 Kolay · 25–60 Orta · 8–25 Zor · <8 Çok zor. */
export function customLevel(percent: number): CustomLevel {
  return percent >= 60 ? 'kolay' : percent >= 25 ? 'orta' : percent >= 8 ? 'zor' : 'cokZor';
}

export interface DifficultyOptions {
  /** Benzetilen dağıtım sayısı (canlı önizleme için 400: hata payı ≈ ±2,5 puan). */
  samples?: number;
  /** Tohum; verilmezse tanımdan türetilir (aynı tanım → aynı sonuç). */
  seed?: number;
  /** Kaç çekişe kadar bakılır. */
  draws?: number;
  jokerCount?: number;
}

export interface Difficulty {
  /** `draws` çekiş içinde açılabilen dağıtımların yüzdesi (0–100, bir ondalık). */
  percent: number;
  /** Dağıtımda hazır gelenlerin yüzdesi (çekişsiz). */
  dealtPercent: number;
  level: CustomLevel;
  label: string;
  samples: number;
}

function reqSeed(reqs: readonly Requirement[]): number {
  let h = 2166136261;
  for (const r of reqs) {
    h = Math.imul(h ^ (r.kind === 'kut' ? 1 : r.kind === 'seri' ? 2 : 3), 16777619);
    h = Math.imul(h ^ r.size, 16777619);
  }
  return h >>> 0;
}

/**
 * Zorluk kestirimi (saf, tohumlu): rastgele dağıtımlarda eldeki 14 taş + `draws` çekilen taştan
 * istek karşılanabiliyor mu. Atış ve taş isteme hesaba katılmaz → oran bir üst sınırdır; hazır
 * kurallarla aynı ölçekte karşılaştırma içindir. Oyun kuralını etkilemez, yalnız bilgi etiketidir.
 */
export function customDifficulty(reqs: readonly Requirement[], opts: DifficultyOptions = {}): Difficulty {
  const samples = Math.max(1, Math.floor(opts.samples ?? 400));
  const draws = Math.max(0, Math.floor(opts.draws ?? 10));
  const rand = mulberry32(opts.seed ?? reqSeed(reqs));
  const set = createTileSet(opts.jokerCount ?? 2);
  let dealt = 0;
  let open = 0;
  for (let i = 0; i < samples; i++) {
    const deck = shuffle(set, rand);
    if (canOpenContract(deck.slice(0, 14), reqs)) {
      dealt++;
      open++;
    } else if (draws > 0 && canOpenContract(deck.slice(0, 14 + draws), reqs)) open++;
  }
  const pct = (n: number) => Math.round((1000 * n) / samples) / 10;
  const percent = pct(open);
  const level = customLevel(percent);
  return { percent, dealtPercent: pct(dealt), level, label: CUSTOM_LEVEL_NAMES[level], samples };
}
