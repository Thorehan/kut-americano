/**
 * Oyun adı metin kuralları (İstişare §61 Faz A): karşılaştırma anahtarı, ad kuralları, ayrılmış adlar,
 * uygunsuz ad süzgeci, boş ad önerileri. Saf işlevler (sunucu ve istemci aynı kuralı kullanır).
 */

export const NAME_MIN = 3;
export const NAME_MAX = 16;

/** Sunucunun verdiği varsayılan ad ("Oyuncu 48213"); oyuncu bu kalıbı kendisi seçemez. */
export const DEFAULT_NAME_RE = /^oyuncu\d*$/;

const FOLD: Record<string, string> = { ı: 'i', ß: 'ss', æ: 'ae', ø: 'o', œ: 'oe', đ: 'd', ł: 'l' };

/**
 * Karşılaştırma anahtarı: Türkçe küçük harf (I→ı, İ→i), Türkçe/aksanlı harfler sadeleşir
 * (ı→i, ö→o, ü→u, ş→s, ç→c, ğ→g, é→e), harf ve rakam dışındakiler (boşluk, _, .) atılır.
 * "Kerem 07" = "kerem07" = "KEREM_07" = "Kérem07".
 */
export function nameKey(s: string): string {
  return s
    .replace(/[Iİ]/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ıßæøœđł]/g, (c) => FOLD[c] ?? c)
    .replace(/[^a-z0-9]/g, '');
}

/** Benzer görünen rakam/harfler (taklit ve süzgeç için, §64 R4/R3): 0→o, 1→i, 3→e, 4→a, 5→s, 7→t, 8→b, 9→g, q→k, w→v, x→ks. */
const LOOK: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g', q: 'k', w: 'v', x: 'ks' };

/**
 * Sadeleştirilmiş anahtar: karşılaştırma anahtarı + benzer rakam/harf eşlemesi + ardışık aynı harf teke
 * iner. "Th0rehan" = "Thorehann" = "thorehan". Yalnız denetim içindir; ad dizini `nameKey` kullanır.
 */
export function foldKey(s: string): string {
  return nameKey(s)
    .replace(/[0-9qwx]/g, (c) => LOOK[c] ?? c)
    .replace(/(.)\1+/g, '$1');
}

/** Boşlukları toparlar: baş/son boşluk atılır, çift boşluk teke iner. */
export function tidyName(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

const LETTER = 'A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû';
const ALLOWED_RE = new RegExp(`^[${LETTER}0-9 _]+$`);
const LETTER_RE = new RegExp(`[${LETTER}]`, 'g');

/** Ayrılmış adlar (anahtar). Oyuncu + sayı yalnız sunucunun verdiği varsayılandır. */
const RESERVED_EXACT = new Set([
  'kut',
  'kutokey',
  'kuralokey',
  'kutkuralokey',
  'destek',
  'kutdestek',
  'yonetici',
  'yonetim',
  'admin',
  'administrator',
  'moderator',
  'mod',
  'sistem',
  'system',
  'support',
  'resmi',
  'official',
  'oyuncu',
  'bot',
  'misafir',
]);
const RESERVED_PREFIX = ['admin', 'yonetici', 'moderator', 'kutdestek', 'kutresmi', 'kutekibi'];
const RESERVED_RE = [DEFAULT_NAME_RE, /^bot\d*$/];

/**
 * Yapımcıya ayrılmış adlar (§64 R4): yalnız OWNER_IDS'teki hesap alabilir (sunucu `owner` ile denetler).
 * Taklitler sadeleştirilmiş anahtarla yakalanır (Th0rehan, Thorehann, Thor ehan, Thorehan07).
 */
const OWNER_EXACT = new Set(['thorehan', 'torehan', 'yapimci', 'kurucu', 'sahip', 'kutyapimci', 'kutsahip', 'kutkurucu', 'oyunsahibi', 'oyunyapimci']);
const OWNER_PREFIX = ['thorehan', 'yapimci', 'kutyapimci', 'kutsahip', 'kutkurucu', 'oyunsahibi', 'oyunyapimci'];

/**
 * Uygunsuz ad süzgeci (temel liste; kullanıcı adıyla ortak). Kısa kökler yanlış eşleşmesin diye
 * iki liste: uzun kökler anahtarın içinde aranır, kısa olanlar yalnız sözcüğün tamamıyla eşleşir.
 */
const BAD_INSIDE = [
  'orospu',
  'orosbu',
  'oruspu',
  'yarrak',
  'yarak',
  'amcik',
  'aminako',
  'aminak',
  'amina',
  'sikis',
  'sikik',
  'siktir',
  'sikerim',
  'sikeyim',
  'sikim',
  'gavat',
  'pezevenk',
  'kahpe',
  'ibne',
  'pust',
  'yavsak',
  'serefsiz',
  'fuck',
  'shit',
  'bitch',
  'nigger',
  'nigga',
  'porno',
  'hitler',
];
const BAD_WORD = new Set(['amk', 'aq', 'sik', 'got', 'oc', 'pic', 'mk', 'am', 'sex', 'seks']);

export function isBadName(s: string): boolean {
  const key = nameKey(s);
  if (BAD_INSIDE.some((w) => key.includes(nameKey(w)))) return true;
  const words = s.split(/[\s_]+/).map((w) => nameKey(w.replace(/\d+/g, '')));
  return words.some((w) => BAD_WORD.has(w));
}

export interface NameCheckOpts {
  /** İsteyen hesap oyunun yapımcısı (sunucu OWNER_IDS'ten bilir): yapımcı adlarını alabilir. */
  owner?: boolean;
}

export function isReservedName(s: string, opts: NameCheckOpts = {}): boolean {
  const key = nameKey(s);
  if (RESERVED_RE.some((r) => r.test(key))) return true;
  const keys = [key, foldKey(s)];
  const hit = (exact: Set<string>, prefix: string[]) => keys.some((k) => exact.has(k) || prefix.some((p) => k.startsWith(p)));
  if (hit(RESERVED_EXACT, RESERVED_PREFIX)) return true;
  return !opts.owner && hit(OWNER_EXACT, OWNER_PREFIX);
}

export type NameProblem = 'length' | 'chars' | 'letters' | 'reserved' | 'bad';

export const NAME_PROBLEM_TEXT: Record<NameProblem, string> = {
  length: `Ad ${NAME_MIN}–${NAME_MAX} karakter olmalı`,
  chars: 'Yalnız harf, rakam, boşluk ve _ kullanılabilir',
  letters: 'Adda en az 2 harf olmalı',
  reserved: 'Bu ad ayrılmış — başka bir ad seç',
  bad: 'Bu ad uygun değil — başka bir ad seç',
};

/** Oyuncunun seçtiği ad kurallara uyuyor mu (boşluklar toparlanmış adla döner). */
export function checkNameText(raw: string, opts: NameCheckOpts = {}): { ok: true; name: string } | { ok: false; problem: NameProblem; message: string } {
  const name = tidyName(raw);
  const bad = (problem: NameProblem) => ({ ok: false as const, problem, message: NAME_PROBLEM_TEXT[problem] });
  if ([...name].length < NAME_MIN || [...name].length > NAME_MAX) return bad('length');
  if (!ALLOWED_RE.test(name)) return bad('chars');
  if ((name.match(LETTER_RE) ?? []).length < 2) return bad('letters');
  if (isReservedName(name, opts)) return bad('reserved');
  if (isBadName(name)) return bad('bad');
  return { ok: true, name };
}

/** Sunucunun verdiği varsayılan ad: Oyuncu + 5 hane (denemeler arttıkça 6 hane). */
export function defaultName(attempt = 0, rnd: () => number = Math.random): string {
  const digits = attempt < 3 ? 5 : 6;
  const lo = 10 ** (digits - 1);
  return `Oyuncu ${lo + Math.floor(rnd() * 9 * lo)}`;
}

/**
 * Alınmış ada benzeyen boş ad adayları (sunucu bunlardan boş olanları seçer). Ad 16 karakteri
 * geçmesin diye kök gerekirse kısaltılır.
 */
export function nameCandidates(raw: string, rnd: () => number = Math.random): string[] {
  const base0 = tidyName(raw).replace(/[^A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû0-9 _]/g, '').trim() || 'Okeyci';
  const fit = (suffix: string) => {
    const room = NAME_MAX - [...suffix].length;
    return [...base0].slice(0, room).join('').trimEnd() + suffix;
  };
  const r2 = () => String(10 + Math.floor(rnd() * 90));
  const r3 = () => String(100 + Math.floor(rnd() * 900));
  const out = [fit(` ${r2()}`), fit(' TR'), fit(`_${r2()}`), fit(` ${r3()}`), fit(' Usta'), fit(`${r2()}`), fit(` ${r2()}`), fit(`_${r3()}`)];
  const seen = new Set<string>();
  return out.filter((n) => {
    const k = nameKey(n);
    if (seen.has(k) || !checkNameText(n).ok) return false;
    seen.add(k);
    return true;
  });
}
