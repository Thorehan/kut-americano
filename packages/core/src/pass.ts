/**
 * §72 B Küt Pass (ücretsiz yol). Sunucudan bağımsız saf mantık: Worker'daki AccountDO, yerel
 * sunucu ve istemci aynı kodu kullanır.
 *
 * - 30 kademe × 100 puan; ay İstanbul saatiyle (UTC+3, yaz saati yok) ayın 1'inde başlar.
 * - Puan: biten el +2, oyunu bitir +10, birinci +10, okeyle bitiş +5 (el başına), günlük görev +20
 *   (günde 3), haftalık görev +60 (haftada 3).
 * - Çevrimiçi oyun puanını sunucu sayar (oda → hesap; istemci çağıramaz).
 * - Bot oyunu ve görev puanı istemciden gelir (profil PUT'una eklenen `passEvents`), doğrulanamaz:
 *   H1 sunucu gününde en çok 120 bot puanı; H2 sunucu saatiyle hız sınırı (≈4 dakikada bir bot oyunu
 *   kadar). Olaylar "o günün toplamı / tamamlanan görevler kümesi" olarak gelir: tekrar gönderilmesi
 *   ikinci kez saymaz (idempotent).
 * - Pass bilgisi profilin dışındadır: profil bütün hâlde yazıldığı için eski bir istemcinin PUT'u
 *   pass'i silemez. Kazanılan eşyalar ayrıca kalıcı `passItems` listesinde tutulur.
 */

import type { UcretliView } from './ucretliPass';

export const PASS = {
  tiers: 30,
  step: 100,
  hand: 2,
  game: 10,
  first: 10,
  okey: 5,
  daily: 20,
  weekly: 60,
  dailyMax: 3,
  weeklyMax: 3,
  /** H1: bot oyunlarından sunucu gününde en çok. */
  botDayCap: 120,
  /** H2: kova (birikebilen en çok bot puanı) ve dolma hızı (4 dakikada 24 puan). */
  botBurst: 48,
  botRefillMs: 240_000 / 24,
} as const;

const DAY_MS = 86_400_000;
const TR_OFFSET_MS = 3 * 3_600_000;

/** İstanbul takvim günü (1970-01-01'den gün sayısı). */
export function trDayNum(now: number): number {
  return Math.floor((now + TR_OFFSET_MS) / DAY_MS);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Ayın anahtarı, İstanbul saatiyle: "2027-02". */
export function passMonthKey(now: number): string {
  const d = new Date(now + TR_OFFSET_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** Ayın bittiği an (ertesi ayın 1'i 00:00, İstanbul). */
export function passMonthEnd(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return Date.UTC(y, m, 1) - TR_OFFSET_MS;
}

/** Ayın başladığı an (1'i 00:00, İstanbul). */
export function passMonthStart(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return Date.UTC(y, m - 1, 1) - TR_OFFSET_MS;
}

/** İstemcinin gün anahtarı ("2027-2-14"; cihaz saati) → gün sayısı; geçersizse null. */
export function clientDayNum(key: unknown): number | null {
  if (typeof key !== 'string') return null;
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(key);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  if (back.getUTCDate() !== d) return null;
  return t / DAY_MS;
}

/** Gün sayısı → istemcinin anahtar biçimi ("2027-2-14"; görev seçiminin tohumu bu biçimdedir). */
export function dayKeyOf(dayNum: number): string {
  const d = new Date(dayNum * DAY_MS);
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
}

/** 1970-01-01 perşembe: pazartesiler gün sayısı % 7 === 4. */
const isMonday = (dayNum: number) => ((dayNum % 7) + 7) % 7 === 4;

/** İstanbul haftasının pazartesisi (gün sayısı). */
export function trWeekNum(now: number): number {
  const d = trDayNum(now);
  return d - ((((d - 4) % 7) + 7) % 7);
}

// ───────────────────────── görev havuzları (istemciyle ortak) ─────────────────────────

/** Günlük görev kimlikleri; sıra istemcideki `DAILY_TASKS` ile aynı olmalı (seçim sıraya bağlı). */
export const DAILY_TASK_IDS = ['d-rounds3', 'd-win1', 'd-open2', 'd-meld4', 'd-add4', 'd-game1', 'd-video1'] as const;
/** Haftalık görev kimlikleri; sıra istemcideki `WEEKLY_TASKS` ile aynı. */
export const WEEKLY_TASK_IDS = ['w-okey', 'w-games5', 'w-wins2', 'w-swap3', 'w-rounds25', 'w-elden', 'w-cift'] as const;

/** Tarihten türetilen sıra: o gün / hafta herkes için aynı n kimlik (indeks listesi). */
export function pickIndexes(length: number, key: string, n = 3): number[] {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const arr = Array.from({ length }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.slice(0, n);
}

/** O günün (istemci anahtarı "2027-2-14") günlük görevleri. */
export function dailyTaskIds(dayKey: string): string[] {
  return pickIndexes(DAILY_TASK_IDS.length, 'g' + dayKey).map((i) => DAILY_TASK_IDS[i]);
}

/** O haftanın (pazartesi anahtarı) haftalık görevleri. */
export function weeklyTaskIds(weekKey: string): string[] {
  return pickIndexes(WEEKLY_TASK_IDS.length, 'h' + weekKey).map((i) => WEEKLY_TASK_IDS[i]);
}

// ───────────────────────── ay temaları ve ödüller ─────────────────────────

export type PassPiece = 'tile' | 'back' | 'rack' | 'felt' | 'frame';
export const PASS_PIECE_NAME: Record<PassPiece, string> = { tile: 'Taş', back: 'Taş arkası', rack: 'Istaka', felt: 'Masa', frame: 'Çerçeve' };

export interface PassTheme {
  id: string;
  /** "Kış Masalı" */
  name: string;
  /** Ücretsiz yolun set parçaları (tema kimlikleri; istemcide THEMES'te). */
  set: Record<PassPiece, string>;
  /** Ücretli yolun seti: kendi adı ve ayrı eşyaları. Yalnız ücretli Pass'te verilir (`isPaidPassItem`). */
  paid: {
    name: string;
    set: Record<PassPiece, string>;
    /** Ay sözü verilen ücretli kademeler: kademe → EMOTES kimliği. */
    sozler?: Readonly<Record<number, string>>;
    /** Setin parçası olmayan eşyalar: kademe → eşya kimliği. Ödülün türü kimliğin başından anlaşılır (`ESYA_TURU`). */
    esyalar?: Readonly<Record<number, string>>;
    /** Ana ürün: `tiers` kademelerinin her biri bir ana parça verir, hepsi alınınca `item` açılır. Parça kutularıyla (parca.ts) ilgisi yoktur. */
    ana?: { item: string; tiers: readonly number[] };
  };
  /** 5 ve 15'te kazanılan ay tepkileri (EMOTES kimlikleri). */
  emotes: [string, string];
  /** Ücretsiz yolda KP'nin yanında söz de gelen kademeler: kademe → EMOTES kimliği. */
  sozler?: Readonly<Record<number, string>>;
  /** Ücretsiz yolda KP'nin yanında kalıcı eşya (profil resmi, çerçeve) da gelen kademeler: kademe → eşya kimliği. */
  ekler?: Readonly<Record<number, string>>;
  /** Ücretsiz yolda KP'nin yanında parça kutusu gelen kademeler (parça kutuları açıkken; parca.ts). */
  kutu?: readonly number[];
}

export const PASS_THEMES: Record<string, PassTheme> = {
  kis: {
    id: 'kis',
    name: 'Kış Masalı',
    set: { tile: 'tile-kis', back: 'back-kis', rack: 'rack-kis', felt: 'felt-kis', frame: 'frame-kis' },
    paid: {
      name: 'Kış Sarayı',
      set: { tile: 'tile-kis-ustun', back: 'back-kis-ustun', rack: 'rack-kis-ustun', felt: 'felt-kis-ustun', frame: 'frame-kis-ustun' },
      sozler: { 1: 'saraybizim', 2: 'saraya', 7: 'buzhamle', 11: 'cig', 17: 'kartopu', 23: 'kisuykusu' },
      esyalar: {
        5: 'frame-kis-cam',
        6: 'emote-usuyen',
        10: 'frame-kis-pars',
        13: 'frame-kis-isik',
        14: 'back-kis-ayaz',
        18: 'emote-salep',
        19: 'frame-kis-fener',
        22: 'frame-kis-atesbuz',
        25: 'frame-kis-kanat',
        26: 'felt-kis-gol',
        27: 'back-kis-yildiz',
        29: 'yuz-kis-sultani',
      },
      ana: { item: 'rack-kis-gol', tiers: [4, 8, 12, 16, 20, 24, 28] },
    },
    emotes: ['kardan', 'kartanesi'],
    sozler: { 8: 'soba', 11: 'elim', 17: 'kestane', 26: 'kartatili' },
    ekler: { 1: 'yuz-karbereli', 14: 'yuz-atkili', 20: 'frame-kis-orgu', 23: 'yuz-kestaneci' },
    kutu: [3, 9, 21, 27],
  },
  cemre: {
    id: 'cemre',
    name: 'Cemre',
    set: { tile: 'tile-cemre', back: 'back-cemre', rack: 'rack-cemre', felt: 'felt-cemre', frame: 'frame-cemre' },
    paid: {
      name: 'Badem Çiçeği',
      set: { tile: 'tile-cemre-ustun', back: 'back-cemre-ustun', rack: 'rack-cemre-ustun', felt: 'felt-cemre-ustun', frame: 'frame-cemre-ustun' },
      sozler: { 1: 'cicekgibi', 2: 'yeserdi', 7: 'nezle', 11: 'tomurcuk', 17: 'leylekgetirdi', 23: 'cicekactim' },
      esyalar: {
        5: 'frame-cemre-cig',
        6: 'emote-cicekveren',
        10: 'frame-cemre-kelebek',
        13: 'frame-cemre-kardelen',
        14: 'back-cemre-yagmur',
        18: 'emote-hapsiran',
        19: 'frame-cemre-kirlangic',
        22: 'frame-cemre-gokkusagi',
        25: 'frame-cemre-nergis',
        26: 'felt-cemre-dere',
        27: 'frame-cemre-uckor',
        29: 'back-cemre-leylek',
      },
      ana: { item: 'rack-cemre-kardelen', tiers: [4, 8, 12, 16, 20, 24, 28] },
    },
    emotes: ['filiz', 'cemre'],
    sozler: { 8: 'cemredustu', 11: 'buzlar', 17: 'elimisindi', 26: 'baharkapida' },
    ekler: { 1: 'yuz-yagmurluk', 14: 'yuz-cicekci', 20: 'frame-cemre-filiz', 23: 'yuz-bahcivan' },
    kutu: [3, 9, 21, 27],
  },
};

/** Yalnız ücretli Pass'te verilen bütün eşyalar: set, ay sözleri, set dışı eşyalar, ana ürün. */
export const PAID_ITEMS: ReadonlySet<string> = new Set(
  Object.values(PASS_THEMES).flatMap(({ paid }) => [...Object.values(paid.set), ...Object.values(paid.sozler ?? {}).map((e) => `emote-${e}`), ...Object.values(paid.esyalar ?? {}), ...(paid.ana ? [paid.ana.item] : [])]),
);

/**
 * Yalnız ücretli Pass'te verilen eşya: KP ile hiçbir yoldan alınmaz (mağaza, KP seti, parça havuzu), botlara
 * verilmez. İşaret kalıcıdır, ayın geçmesiyle kalkmaz: geçmiş ayın teması PASS_THEMES'ten silinmez.
 */
export function isPaidPassItem(id: string): boolean {
  return PAID_ITEMS.has(id);
}

/**
 * Hangi ay hangi tema (yılın ayı → tema; her yıl aynı ay yeniden kazanılabilir). Listede olmayan
 * ayda pass yoktur. İlk ay Ocak 2027 (İstişare §72 B kararı: Kış Masalı), ardından Şubat (Cemre); sonraki temalar ayrı karar.
 */
export const PASS_SCHEDULE: Record<number, string> = { 1: 'kis', 2: 'cemre' };

let previewTheme: string | null = null;
let previewPts = 0;
/** Yalnız yerel geliştirme sunucusu (görüntü/deneme): her ay bu temayla açık, yeni hesap `tier`. kademede başlar. Worker çağırmaz. */
export function setPassPreview(theme: string | null, tier = 0) {
  previewPts = Math.max(0, Math.min(PASS.tiers, Math.floor(tier) || 0)) * PASS.step;
  previewTheme = theme && PASS_THEMES[theme] ? theme : null;
}

export function passThemeOf(month: string): PassTheme | null {
  if (previewTheme) return PASS_THEMES[previewTheme];
  const m = Number(month.split('-')[1]);
  const id = PASS_SCHEDULE[m];
  return id ? (PASS_THEMES[id] ?? null) : null;
}

/** Sıradaki pass ayı (bu ay dahil değil); 12 ay içinde yoksa null. */
export function nextPassMonth(month: string): string | null {
  let [y, m] = month.split('-').map(Number);
  for (let i = 0; i < 12; i++) {
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
    if (PASS_SCHEDULE[m]) return `${y}-${pad(m)}`;
  }
  return null;
}

/** Kararlar §72 B: ücretsiz yolda parçalar 6 · 12 · 18 · 24 · 30; ücretli yolun seti 3 kademe önce. */
export const FREE_SET_TIERS: Record<number, PassPiece> = { 6: 'tile', 12: 'back', 18: 'rack', 24: 'felt', 30: 'frame' };
export const PAID_SET_TIERS: Record<number, PassPiece> = { 3: 'tile', 9: 'back', 15: 'rack', 21: 'felt', 30: 'frame' };

/** Ücretli yolda set dışı eşyanın türü. */
export type EsyaTuru = 'yuz' | 'cerceve' | 'arka' | 'masa' | 'ifade';
/** Eşya kimliğinin başı → ödülün türü ve adı. */
const ESYA_TURU: Readonly<Record<string, { tur: EsyaTuru; label: string }>> = {
  yuz: { tur: 'yuz', label: 'Profil resmi' },
  frame: { tur: 'cerceve', label: 'Çerçeve' },
  back: { tur: 'arka', label: 'Taş arkası' },
  felt: { tur: 'masa', label: 'Masa' },
  emote: { tur: 'ifade', label: 'Ay ifadesi' },
};

export type PassReward =
  /** KP'nin yanında gelen: `soz` ay sözü (`item` "emote-<id>"), `ek` profil resmi ya da çerçeve. Tür 'kp' kalır: eski istemci KP'yi ekler, alanı atlar. */
  | { kind: 'kp'; kp: number; soz?: { item: string; emote: string }; ek?: { item: string } }
  /** Set parçası: `item` tema kimliği, `piece` 1–5 (5 = set tamam). */
  | { kind: 'item'; item: string; slot: PassPiece; piece: number }
  /** Ay tepkisi: `item` "emote-<id>", `emote` EMOTES kimliği. */
  | { kind: 'emote'; item: string; emote: string }
  /** Pass yolu (yalnız gösterim; web'de "yakında"). */
  | {
      kind: 'paid';
      slot?: PassPiece;
      piece?: number;
      label: string;
      /** Set parçasında: ücretli setin adı ("Kış Sarayı") ve eşyanın kimliği. */
      set?: string;
      item?: string;
      /** `ucretliOdul`dan gelen ödülün türü; gösterim yazılarında (`paidReward`) yok. */
      tur?: 'set' | 'soz' | 'ana' | EsyaTuru;
      /** Sözde ve ifadede: EMOTES kimliği. */
      emote?: string;
      /** Ana parçada: kaçıncı parça (1'den) ve parçaların açtığı ürün. */
      no?: number;
      urun?: string;
      /** Ana parçada: bütün parçalar toplandı, ürün hesaba girdi. */
      tamam?: boolean;
    };

const pieceNo = (m: Record<number, PassPiece>, tier: number) =>
  Object.keys(m)
    .map(Number)
    .sort((a, b) => a - b)
    .indexOf(tier) + 1;

/** Ücretsiz yolun ödülü. */
export function freeReward(theme: PassTheme, tier: number): PassReward {
  const slot = FREE_SET_TIERS[tier];
  if (slot) return { kind: 'item', item: theme.set[slot], slot, piece: pieceNo(FREE_SET_TIERS, tier) };
  if (tier === 5) return { kind: 'emote', item: `emote-${theme.emotes[0]}`, emote: theme.emotes[0] };
  if (tier === 15) return { kind: 'emote', item: `emote-${theme.emotes[1]}`, emote: theme.emotes[1] };
  const kp = tier === 25 ? 400 : tier === 10 || tier === 20 ? 300 : tier < 10 ? 60 : tier < 20 ? 80 : 100;
  const soz = theme.sozler?.[tier];
  const ek = theme.ekler?.[tier];
  return { kind: 'kp', kp, ...(soz ? { soz: { item: `emote-${soz}`, emote: soz } } : {}), ...(ek ? { ek: { item: ek } } : {}) };
}

/** Pass yolunda içeriği henüz kararlaştırılmamış kademenin yazısı. */
export const PAID_SOON = 'İçeriği yakında açıklanır';

/** Ücretli set parçasının adı: "Kış Sarayı taşı". */
const PAID_PIECE_NAME: Record<PassPiece, string> = { tile: 'taşı', back: 'taş arkası', rack: 'ıstakası', felt: 'masası', frame: 'çerçevesi' };

/**
 * Pass yolu (gösterim): ücretli setin parçaları 3 · 9 · 15 · 21 · 30, adları ayın temasından; aradakiler ay ifadesi / profil resmi / söz ya da
 * `PAID_SOON`. Hiçbiri KP vermez; bu yolun ödülünü `ucretliAl` verir. Tema verilmezse yalnız parçanın türü yazar.
 */
export function paidReward(tier: number, theme?: PassTheme | null): PassReward {
  const slot = PAID_SET_TIERS[tier];
  if (slot) {
    const base = { kind: 'paid', slot, piece: pieceNo(PAID_SET_TIERS, tier) } as const;
    return theme ? { ...base, label: `${theme.paid.name} ${PAID_PIECE_NAME[slot]}`, set: theme.paid.name, item: theme.paid.set[slot] } : { ...base, label: PASS_PIECE_NAME[slot] };
  }
  if (tier % 3 === 0) return { kind: 'paid', label: tier % 6 === 0 ? 'Ay ifadesi' : 'Profil resmi' };
  if (tier % 3 === 2) return { kind: 'paid', label: 'Ay sözü' };
  return { kind: 'paid', label: PAID_SOON };
}

/**
 * Ücretli yolda kademenin gerçek ödülü (yol açıkken); içeriği hazır değilse null. Alma, geri alma ve görünüm buradan
 * okur. Yol kapalıyken ekran `paidReward` yazılarını gösterir.
 */
export function ucretliOdul(theme: PassTheme, tier: number): Extract<PassReward, { kind: 'paid' }> | null {
  const { sozler, esyalar, ana } = theme.paid;
  if (Object.prototype.hasOwnProperty.call(PAID_SET_TIERS, tier)) {
    const r = paidReward(tier, theme);
    return r.kind === 'paid' ? { ...r, tur: 'set' } : null;
  }
  const soz = sozler?.[tier];
  if (soz) return { kind: 'paid', tur: 'soz', label: 'Ay sözü', item: `emote-${soz}`, emote: soz };
  const item = esyalar?.[tier];
  if (item) {
    const [bas] = item.split('-', 1);
    return { kind: 'paid', ...ESYA_TURU[bas], item, ...(bas === 'emote' ? { emote: item.slice(6) } : {}) };
  }
  const no = (ana?.tiers.indexOf(tier) ?? -1) + 1;
  return ana && no ? { kind: 'paid', tur: 'ana', label: 'Ana parça', no, urun: ana.item } : null;
}

/** Temanın içeriği hazır, alınabilen ücretli kademeleri. */
export const ucretliKademeler = (theme: PassTheme): number[] => Array.from({ length: PASS.tiers }, (_, i) => i + 1).filter((t) => ucretliOdul(theme, t));

/** Ücretsiz yolun bütün eşyaları (parçalar, tepkiler, sözler, profil resimleri, çerçeve). */
export function themeItems(theme: PassTheme): string[] {
  return [...Object.values(theme.set), ...[...theme.emotes, ...Object.values(theme.sozler ?? {})].map((e) => `emote-${e}`), ...Object.values(theme.ekler ?? {})];
}

// ───────────────────────── kayıt ─────────────────────────

export interface PassData {
  /** Ay (İstanbul). */
  m: string;
  pts: number;
  /** Ücretsiz yolda alınan kademeler. */
  claimed: number[];
  /** Parça kutusu verilen kademeler (bu ay). */
  kutu?: number[];
  /** Bu ay çevrimiçi oyunlardan gelen puan (H3 için veri). */
  online: number;
  /** Bot puanının sayıldığı istemci günü ve o güne yazılan puan (idempotent toplam). */
  day: number;
  dayBot: number;
  /** H1: sunucu (İstanbul) günü ve o gün yazılan bot puanı, günlük görev sayısı. */
  sday: number;
  sBot: number;
  sDaily: number;
  /** Sunucu haftası (pazartesi) ve o hafta yazılan haftalık görev sayısı. */
  sweek: number;
  sWeekly: number;
  /** H2: kova. */
  tok: number;
  tokAt: number;
  /** Puanı yazılmış görevler: "d:<gün>:<id>" / "w:<hafta>:<id>" (son 9 gün). */
  done: string[];
}

export function emptyPass(now: number): PassData {
  return { m: passMonthKey(now), pts: previewPts, claimed: [], online: 0, day: 0, dayBot: 0, sday: 0, sBot: 0, sDaily: 0, sweek: 0, sWeekly: 0, tok: PASS.botBurst, tokAt: now, done: [] };
}

/**
 * Kayıttaki pass (yoksa boş). Ay değiştiyse puan ve alınan kademeler sıfırlanır; gün sınırları ve
 * sayılmış görevler kalır (ay dönümünde aynı günün görevi iki kez sayılmasın). Cron yok: ilk istekte.
 */
export function passOf(raw: PassData | undefined, now: number): PassData {
  const base = { ...emptyPass(now), ...(raw ?? {}) };
  const m = passMonthKey(now);
  if (base.m !== m) {
    const { kutu: _, ...rest } = base;
    return { ...rest, m, pts: 0, claimed: [], online: 0 };
  }
  return base;
}

export function tierOf(pts: number): number {
  return Math.max(0, Math.min(PASS.tiers, Math.floor(pts / PASS.step)));
}

export interface PassEvents {
  /** İstemcinin günü ("2027-2-14"). */
  day?: unknown;
  /** O günün bot oyunlarından gelen toplam puanı. */
  bot?: unknown;
  /** O gün tamamlanan günlük görevler. */
  tasks?: unknown;
  /** İstemcinin haftası (pazartesi, "2027-2-8"). */
  week?: unknown;
  /** O hafta tamamlanan haftalık görevler. */
  weeks?: unknown;
}

const idList = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length <= 24))].slice(0, 7) : []);

/**
 * Profil PUT'u ile gelen olaylar. Tekrar güvenli: bot puanı "o günün toplamı", görevler küme; daha
 * önce yazılan kısım yeniden sayılmaz. H1 (sunucu gününde 120) ve H2 (kova) burada uygulanır.
 * Pass'in olmadığı ayda puan yazılmaz.
 */
export function applyPassEvents(p0: PassData, ev: PassEvents | null | undefined, now: number): PassData {
  if (!ev || typeof ev !== 'object' || !passThemeOf(p0.m)) return p0;
  const p: PassData = { ...p0, done: [...p0.done] };
  const today = trDayNum(now);
  if (p.sday !== today) {
    p.sday = today;
    p.sBot = 0;
    p.sDaily = 0;
  }
  const week = trWeekNum(now);
  if (p.sweek !== week) {
    p.sweek = week;
    p.sWeekly = 0;
  }
  const add = (n: number) => {
    p.pts = Math.min(1e6, p.pts + n);
  };
  const day = clientDayNum(ev.day);
  // cihaz saati sunucunun gününden en çok bir gün farklı olabilir (saat dilimleri)
  if (day !== null && Math.abs(day - today) <= 1) {
    // bot puanı: yalnız ileri giden gün; geri giden gün sayılmaz
    if (day > p.day) {
      p.day = day;
      p.dayBot = 0;
    }
    const total = typeof ev.bot === 'number' && Number.isFinite(ev.bot) ? Math.max(0, Math.min(PASS.botDayCap, Math.floor(ev.bot))) : 0;
    if (day === p.day && total > p.dayBot) {
      p.tok = Math.min(PASS.botBurst, p.tok + Math.max(0, now - p.tokAt) / PASS.botRefillMs);
      p.tokAt = now;
      const n = Math.max(0, Math.min(total - p.dayBot, PASS.botDayCap - p.sBot, Math.floor(p.tok)));
      if (n > 0) {
        p.dayBot += n;
        p.sBot += n;
        p.tok -= n;
        add(n);
      }
    }
    const key = dayKeyOf(day);
    const pool = dailyTaskIds(key);
    for (const id of idList(ev.tasks)) {
      const k = `d:${day}:${id}`;
      if (p.sDaily >= PASS.dailyMax || !pool.includes(id) || p.done.includes(k)) continue;
      p.done.push(k);
      p.sDaily++;
      add(PASS.daily);
    }
  }
  const wk = clientDayNum(ev.week);
  // haftanın pazartesisi; bugünden en çok 8 gün önce, en çok 1 gün sonra
  if (wk !== null && isMonday(wk) && wk <= today + 1 && wk >= today - 8) {
    const pool = weeklyTaskIds(dayKeyOf(wk));
    for (const id of idList(ev.weeks)) {
      const k = `w:${wk}:${id}`;
      if (p.sWeekly >= PASS.weeklyMax || !pool.includes(id) || p.done.includes(k)) continue;
      p.done.push(k);
      p.sWeekly++;
      add(PASS.weekly);
    }
  }
  p.done = p.done.filter((k) => Number(k.split(':')[1]) >= today - 9);
  return p;
}

/** Sunucunun saydığı çevrimiçi oyun (oda → hesap). */
export interface PassGame {
  hands: number;
  /** 1 = birinci. */
  place: number;
  /** Bu oyuncunun okeyle (ya da çift okeyle) bitirdiği el sayısı. */
  okeys: number;
}

export function passGamePoints(g: PassGame): number {
  const hands = Math.max(0, Math.min(20, Math.floor(Number(g.hands) || 0)));
  const okeys = Math.max(0, Math.min(hands, Math.floor(Number(g.okeys) || 0)));
  return hands * PASS.hand + PASS.game + (g.place === 1 ? PASS.first : 0) + okeys * PASS.okey;
}

/** `n`: günlük sınırdan sonra kalan puan. `botGun`: verilirse puan o sunucu gününün bot puanına da yazılır. */
export function applyPassGame(p0: PassData, g: PassGame, n = passGamePoints(g), botGun?: number): PassData {
  if (!passThemeOf(p0.m)) return p0;
  if (botGun !== undefined) p0 = p0.sday === botGun ? { ...p0, sBot: p0.sBot + n } : { ...p0, sday: botGun, sBot: n, sDaily: 0 };
  return { ...p0, pts: Math.min(1e6, p0.pts + n), online: Math.min(1e6, p0.online + n) };
}

export type ClaimResult =
  | { ok: true; pass: PassData; items: string[]; reward: PassReward; already?: boolean }
  | { ok: false; status: number; error: string };

/** Ücretsiz yolda bir kademenin ödülünü al. Ücretli yol: ucretliPass.ts (`ucretliAl`); o kapalıyken buraya düşer. */
export function claimPass(p: PassData, items: string[], lane: unknown, tier: unknown): ClaimResult {
  const theme = passThemeOf(p.m);
  if (!theme) return { ok: false, status: 404, error: 'Bu ay pass yok.' };
  if (lane !== 'free') return { ok: false, status: 403, error: 'Pass yolu yakında.' };
  if (typeof tier !== 'number' || !Number.isInteger(tier) || tier < 1 || tier > PASS.tiers) return { ok: false, status: 400, error: 'Geçersiz kademe.' };
  const reward = freeReward(theme, tier);
  if (p.claimed.includes(tier)) return { ok: true, pass: p, items, reward, already: true };
  if (tierOf(p.pts) < tier) return { ok: false, status: 403, error: 'Bu kademeye daha ulaşmadın.' };
  const next = [...new Set([...items, ...odulEsyalari(reward)])];
  return { ok: true, pass: { ...p, claimed: [...p.claimed, tier].sort((a, b) => a - b) }, items: next, reward };
}

/** Ödülün `passItems`e giren eşyaları. */
function odulEsyalari(r: PassReward): string[] {
  if (r.kind === 'item' || r.kind === 'emote') return [r.item];
  return r.kind === 'kp' ? [r.soz, r.ek].flatMap((x) => (x ? [x.item] : [])) : [];
}

/**
 * Bu ay alınmış kademelerin eksik eşyaları: söz, resim ya da çerçeve kademeye sonradan eklendiyse profil okunurken bir kez tamamlanır.
 * Geçen ayın kademesi tamamlanmaz. Eksik yoksa aynı liste.
 */
export function eksikEsyalar(p: PassData, items: string[]): string[] {
  const theme = passThemeOf(p.m);
  const eksik = theme ? p.claimed.flatMap((t) => odulEsyalari(freeReward(theme, t))).filter((x) => !items.includes(x)) : [];
  return eksik.length ? [...items, ...eksik] : items;
}

/** İstemciye giden görünüm (GET / PUT yanıtı). */
export interface PassView {
  m: string;
  active: boolean;
  theme?: string;
  name?: string;
  pts: number;
  tier: number;
  claimed: number[];
  /** Kazanılmış bütün pass eşyaları (aylardan bağımsız, kalıcı). */
  items: string[];
  /** Ayın bittiği an. */
  ends: number;
  /** Bugün bot oyunlarından yazılan / sınır. */
  bot: number;
  botCap: number;
  /** KP'nin yanında parça kutusu gelen kademeler; bu hesapta kutu verilmiyorsa alan yok. */
  kutu?: readonly number[];
  /** Ücretli yol; özellik kapalıysa ya da bu hesaba görünmüyorsa alan yok (ucretliPass.ts). */
  paid?: UcretliView;
  /** Pass yoksa: sıradaki pass ayı. */
  next?: string;
}

export function passView(p: PassData, items: string[], now: number): PassView {
  const theme = passThemeOf(p.m);
  const base = { m: p.m, pts: p.pts, tier: tierOf(p.pts), claimed: p.claimed, items, ends: passMonthEnd(p.m), bot: p.sday === trDayNum(now) ? p.sBot : 0, botCap: PASS.botDayCap };
  if (!theme) {
    const next = nextPassMonth(p.m);
    return { ...base, active: false, pts: 0, tier: 0, claimed: [], ...(next ? { next } : {}) };
  }
  return { ...base, active: true, theme: theme.id, name: theme.name };
}
