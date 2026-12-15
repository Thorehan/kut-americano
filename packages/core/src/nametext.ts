/**
 * Oyun adı metin kuralları (İstişare §61 Faz A): karşılaştırma anahtarı, ad kuralları, ayrılmış adlar,
 * uygunsuz ad süzgeci, boş ad önerileri. Saf işlevler (sunucu ve istemci aynı kuralı kullanır).
 */

export const NAME_MIN = 3;
export const NAME_MAX = 16;
/** K8 N11: test oyuncularının ad sınırı (kullanıcı kararı: 32 karakter). */
export const NAME_MAX_TESTER = 32;

/** Sunucunun verdiği varsayılan ad ("Oyuncu 48213"); oyuncu bu kalıbı kendisi seçemez. */
export const DEFAULT_NAME_RE = /^oyuncu\d*$/;
/** Kayıtta önerilen ad ("kutoyuncu4561"); anahtar biçiminde. */
export const SUGGESTED_NAME_RE = /^kutoyuncu\d{4,6}$/;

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
const OWNER_EXACT = new Set(['thorehan', 'torehan', 'yapimci', 'kurucu', 'sahip', 'kutyapimci', 'kutsahip', 'kutsahibi', 'kutkurucu', 'oyunsahibi', 'oyunyapimci']);
// "kutsahib": "Küt Sahibi" ve "Küt Sahibi 2" de (kuru sayımda görüldü; "kutsahip" yalnız -p ile yakalıyordu)
const OWNER_PREFIX = ['thorehan', 'yapimci', 'kutyapimci', 'kutsahip', 'kutsahib', 'kutkurucu', 'kutunsahib', 'oyunsahibi', 'oyununsahib', 'oyunyapimci'];

/**
 * Uygunsuz ad süzgeci (temel liste; kullanıcı adıyla ortak). Kısa kökler yanlış eşleşmesin diye
 * üç liste: uzun kökler anahtarın içinde aranır; kısa olanlar yalnız sözcüğün tamamıyla, bir kısmı da
 * sözcük başında (izin listesindeki gerçek sözcükler hariç) eşleşir. §64 R3: benzer rakam/harf
 * (S1kerim, 0rospu), harf tekrarı (Siiktir) ve harflere bölme (A m k) de yakalanır.
 */
const BAD_INSIDE = [
  'orospu',
  'orosbu',
  'oruspu',
  'orspu',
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
  'kaltak',
  'surtuk',
  'tasak',
  'tassak',
  'pickurusu',
  'gerizekali',
  'bacini',
  'fuck',
  'shit',
  'bitch',
  'whore',
  'slut',
  'nigger',
  'nigga',
  'porno',
  'hitler',
];
const BAD_WORD = new Set(['amk', 'amq', 'aq', 'mk', 'mq', 'sg', 'sik', 'got', 'oc', 'pic', 'am', 'sex', 'seks', 'anan', 'anani', 'pezo', 'fck', 'fuk', 'sht', 'cunt', 'dick']);
/** Sözcük başında da aranan kısa kökler ve onlarla başlayan gerçek sözcükler (yanlış eşleşmesin). */
const BAD_START = ['sik', 'göt', 'got', 'piç', 'pic', 'amk', 'amq'];
const BAD_START_OK = ['sikke', 'siklon', 'gotik', 'gotham', 'picas', 'picco', 'pichu', 'picnik'];
const BAD_INSIDE_KEYS = BAD_INSIDE.map((w) => nameKey(w));
/** Sadeleştirilmiş anahtarla da aranan kökler: harf tekrarı içermeyenler ("nigger" → "niger" gibi yanlış eşleşme olmasın). */
const BAD_INSIDE_FOLDED = BAD_INSIDE_KEYS.filter((w) => foldKey(w) === w);

/** Sözcük anahtarları: rakamsız hâli ve (harf içeriyorsa) benzer rakamlar harfe çevrilmiş, tekrarı sadeleşmiş hâli. */
function wordKeys(w: string): string[] {
  const plain = nameKey(w.replace(/\d+/g, ''));
  if (!/[a-z]/.test(nameKey(w))) return plain ? [plain] : [];
  return [...new Set([plain, foldKey(w)].filter(Boolean))];
}

/**
 * Türkçe harfleri koruyan sözcük anahtarı (ı ≠ i, ö ≠ o): sözcük başı denetiminde "Sıkı", "Göktürk"
 * gibi gerçek sözcükler kök sanılmasın. Benzer rakamlar harfe çevrilir, tekrarlar sadeleşir.
 */
function trKey(w: string): string {
  return w
    .replace(/I/g, 'ı')
    .replace(/İ/g, 'i')
    .toLowerCase()
    .replace(/[0-9qwx]/g, (c) => LOOK[c] ?? c)
    .replace(/[^a-zçğıöşü]/g, '')
    .replace(/(.)\1+/g, '$1');
}

export function isBadName(s: string): boolean {
  const key = nameKey(s);
  const folded = foldKey(s);
  if (BAD_INSIDE_KEYS.some((w) => key.includes(w)) || BAD_INSIDE_FOLDED.some((w) => folded.includes(w))) return true;
  const parts = s.split(/[\s_.]+/).filter(Boolean);
  // harflere bölünmüş yazım: ardışık tek harfli parçalar birleştirilir ("A m k" → "amk")
  const joined: string[] = [];
  let run = '';
  for (const p of parts) {
    if ([...p].length === 1) run += p;
    else {
      if (run.length > 1) joined.push(run);
      run = '';
    }
  }
  if (run.length > 1) joined.push(run);
  const words = [...parts, ...joined];
  if (words.flatMap(wordKeys).some((k) => BAD_WORD.has(k))) return true;
  // sözcük başı: izin listesindeki gerçek sözcük (yazıldığı ya da sadeleşmiş hâliyle) atlanır ("Sikke" → "sike")
  return words.some((w) => {
    if (!/[A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]/.test(w)) return false; // yalnız rakam: "Ali 907" kök sayılmaz
    const k = trKey(w);
    if ([nameKey(w), k].some((x) => BAD_START_OK.some((ok) => x.startsWith(ok)))) return false;
    return BAD_START.some((bs) => k.startsWith(bs));
  });
}

export interface NameCheckOpts {
  /** İsteyen hesap oyunun yapımcısı (sunucu OWNER_IDS'ten bilir): yapımcı adlarını alabilir. */
  owner?: boolean;
  /** Test oyuncusu (sunucu hesap kaydından bilir): ad sınırı NAME_MAX_TESTER. */
  tester?: boolean;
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
  const max = opts.tester ? NAME_MAX_TESTER : NAME_MAX;
  if ([...name].length < NAME_MIN || [...name].length > max) return opts.tester ? { ok: false as const, problem: 'length' as const, message: `Ad ${NAME_MIN}–${max} karakter olmalı` } : bad('length');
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

/** İlk ad ekranının önerisi: "kutoyuncu" + 4 hane (denemeler arttıkça 5 ve 6). */
export function suggestedName(attempt = 0, rnd: () => number = Math.random): string {
  const lo = 10 ** (attempt < 3 ? 3 : attempt < 6 ? 4 : 5);
  return `kutoyuncu${lo + Math.floor(rnd() * 9 * lo)}`;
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

// ---------------------------------------------------------------- tamlayan eki (K32 klipte görüldü)

/** Sayının okunuşunun son ünlüsü ve ünlüyle bitip bitmediği (1 bir, 2 iki, 10 on, 40 kırk, 100 yüz, 1000 bin…). */
function numberTail(digits: string): { vowel: string; endsVowel: boolean } {
  const n = digits.replace(/^0+(?=\d)/, '');
  const ones: Record<string, [string, boolean]> = { '0': ['ı', false], '1': ['i', false], '2': ['i', true], '3': ['ü', false], '4': ['ö', false], '5': ['e', false], '6': ['ı', true], '7': ['i', true], '8': ['i', false], '9': ['u', false] };
  const tens: Record<string, [string, boolean]> = { '1': ['o', false], '2': ['i', true], '3': ['u', false], '4': ['ı', false], '5': ['i', true], '6': ['ı', false], '7': ['i', false], '8': ['e', false], '9': ['a', false] };
  if (n === '0') return { vowel: 'ı', endsVowel: false };
  const last = n[n.length - 1];
  if (last !== '0') return { vowel: ones[last][0], endsVowel: ones[last][1] };
  const ten = n.length >= 2 ? n[n.length - 2] : '0';
  if (ten !== '0') return { vowel: tens[ten][0], endsVowel: tens[ten][1] };
  // yüz (100, 200…) ya da bin (1000…)
  if (n.length >= 3 && n[n.length - 3] !== '0') return { vowel: 'ü', endsVowel: false };
  return { vowel: 'i', endsVowel: false };
}

/** Adın son ünlüsü ve ünlüyle bitip bitmediği (sayıyla bitiyorsa okunuşuna göre). */
function nameTail(name: string): { vowel: string; endsVowel: boolean } {
  const m = /(\d+)$/.exec(name);
  if (m) return numberTail(m[1]);
  const low = name.toLocaleLowerCase('tr');
  const vs = low.match(/[aeıioöuü]/g);
  return { vowel: vs ? vs[vs.length - 1] : 'i', endsVowel: /[aeıioöuü]$/.test(low) };
}

/** Ada kesme işaretiyle yönelme eki: Lale'ye, Çınar'a, Martı'ya, Bot 3'e, Bot 2'ye. */
export function dative(name: string): string {
  const t = name.trimEnd();
  const { vowel, endsVowel } = nameTail(t);
  const h = 'aıou'.includes(vowel) ? 'a' : 'e';
  return `${t}'${endsVowel ? 'y' : ''}${h}`;
}

/**
 * Ada kesme işaretiyle tamlayan (ilgi) eki: Lale'nin, Çınar'ın, Martı'nın, Ortak'ın, Bot 2'nin, Ayşe'nin.
 * Ünlü uyumu son ünlüye göre; ünlüyle biten adda kaynaştırma "n". Harfsiz/ünlüsüz adda "'in".
 */
export function possessive(name: string): string {
  const t = name.trimEnd();
  const { vowel, endsVowel } = nameTail(t);
  const h = vowel === 'a' || vowel === 'ı' ? 'ı' : vowel === 'e' || vowel === 'i' ? 'i' : vowel === 'o' || vowel === 'u' ? 'u' : 'ü';
  return `${t}'${endsVowel ? 'n' : ''}${h}n`;
}
