/**
 * Posta kutusu (N23; docs/POSTA-PLAN.md). Sunucudan bağımsız saf mantık: Worker (AccountDO) ve yerel Node
 * sunucusu aynı işlevleri kullanır.
 *
 * - Genel mesaj tek kayıtta durur (`posta:genel` adlı AccountDO), hesaplara kopyalanmaz. Özel mesaj hesabın
 *   kendi kaydındadır (`rec.mail`); davet ödülleri `rec.referral.grants`ta kalır ve mesaj gibi gösterilir.
 * - Ödül tam bir kez: AL sunucuda işaretlenir ve "fiş" ({ id, kp }) döner. İstemci KP'yi ekler, kimliği profildeki
 *   `grantsDone`a yazar. Fiş ANCAK bu kimliği taşıyan profil buluta yazılınca kapanır; o ana dek her okumada
 *   yeniden gelir (yanıt kaybı, 409 ve iki cihaz böyle çözülür).
 * - Alınmamış ödül hiçbir sınırla düşürülmez.
 *
 * Uç noktalar (JSON, Authorization: Bearer id.anahtar):
 *   POST /v1/posta/al { id }          → { receipt: { id, kp } } · { already: true } (kapanmış) · { kutu, parca } (parça kutusu)
 *   POST /v1/posta/sil { ids }        → { deleted, taken }  ödüllü mesajları ödülüyle birlikte kalıcı siler;
 *                                       taken: AL daha önce işlendi, KP verilir
 *   GET  /v1/owner/posta              → { v, list }                    (yalnız yapımcı)
 *   POST /v1/owner/posta { title, text, kp?, days?, link?, key? } → 201 { mail }
 *   POST /v1/owner/posta/off { id }   → { ok }
 *   GET  /v1/profile?posta=<sürüm>    → … mail: MailView, genel?: { v, list }  (parametresiz istek eskisi gibi)
 */
import { type AccountRecord, type AccountStore, type ApiResult, addOwnerLog, secretMatches } from './account';
import { okeyReward } from './ciftOkey';
import { type ParcaAyar, kutuEkle, parcaField } from './parca';
import { trDayNum } from './pass';

const DAY = 86_400_000;

export const POSTA = {
  titleMax: 40,
  textMax: 600,
  /** Yapımcının genel mesajındaki en çok KP (kullanıcı kararı). */
  kpMax: 500,
  /** Genel mesaj süresi: varsayılan ve en çok (kullanıcı kararı). */
  days: 30,
  liveMax: 20,
  sendsPerDay: 5,
  /** Profildeki `grantsDone` son 50 kimliği tutar: açık fiş bundan az kalmalı. */
  openMax: 40,
  /** Alınmış özel mesaj / ödülsüz özel mesaj bu kadar durur. */
  takenKeepMs: 7 * DAY,
  infoKeepMs: 60 * DAY,
  /** Özel mesaj sayısı (alınmamış ödüller bu sınıra girmez). */
  itemsMax: 60,
  /** Hoş geldin mesajının metni istemcidedir; hediyesi buradan alınır (herkese bir kez; kullanıcı kararı). */
  welcome: { id: 'hosgeldin', kp: 100 },
} as const;

/** Genel mesajdaki düğme yalnız bu yerlere gider (serbest adres yok). */
export const POSTA_LINKS = ['kurallar', 'ogretici', 'magaza', 'gorevler', 'site'] as const;
export type PostaLink = (typeof POSTA_LINKS)[number];

export interface GeneralMail {
  id: string;
  at: number;
  until: number;
  title: string;
  text: string;
  kp?: number;
  link?: PostaLink;
  /** Geri çekildi. */
  off?: true;
  /** Gönderim anahtarı: aynı gönderim iki kez gelirse ikinci mesaj açılmaz. */
  key?: string;
}

export interface GeneralData {
  /** Liste her değiştiğinde artar (istemci yalnız eskiyse listeyi alır). */
  v: number;
  list: GeneralMail[];
  /** Son 24 saatteki gönderimler. */
  sent: number[];
}

export type MailKind = 'davet' | 'kod' | 'sira' | 'bilgi';

export interface MailItem {
  id: string;
  k: MailKind;
  title: string;
  text: string;
  at: number;
  kp?: number;
  /** Ödülü KP değil parça kutusu (parca.ts): AL kutuyu bekleyenlere ekler. Kutuyu bilmeyen istemciye gösterilmez. */
  kutu?: true;
  /** AL'a basıldı (fiş açıldı) / KP'li profil buluta yazıldı. */
  taken?: number;
  closed?: number;
}

/** Alınmış genel ödül. `until` geçip fiş de kapanınca kayıttan düşer; hoş geldinde yoktur (hep kalır). */
export interface GenTaken {
  id: string;
  kp: number;
  at: number;
  until?: number;
  closed?: true;
  /** Oyuncu ödülü almadan sildi: KP verilmez, mesaj hiçbir cihazda görünmez (`closed` ile birlikte yazılır). */
  gone?: true;
}

export interface MailData {
  items?: MailItem[];
  gen?: GenTaken[];
}

export interface Receipt {
  id: string;
  kp: number;
}

export interface MailView {
  items: { id: string; k: MailKind; title: string; text: string; at: number; kp?: number; kutu?: true; taken?: true }[];
  /** Alınmış ama buluta henüz yazılmamış ödüller: istemci `grantsDone`da olmayanı uygular. */
  receipts: Receipt[];
  /** Alınmış genel ödüllerin kimlikleri. */
  gen: string[];
  /** Ödülü alınmadan silinmiş genel mesajlar ve hoş geldin: listede gösterilmez. */
  gone: string[];
  /** Hesabın açılışı: genel ödülü yalnız mesajdan önce açılmış hesap alır. */
  since: number;
}

const err = (status: number, message: string, extra: Record<string, unknown> = {}): ApiResult => ({ status, body: { error: message, ...extra } });
const DAVET_TITLE = 'Davet ödülü';

// ------------------------------------------------------------------ hesabın kutusu

/** Süresi geçenler düşer. Alınmamış ya da fişi açık ödül asla düşmez. */
function pruneMail(m: MailData, now: number): MailData {
  const keep = (x: MailItem) => (x.kp || x.kutu ? !x.closed || now - x.closed < POSTA.takenKeepMs : now - x.at < POSTA.infoKeepMs);
  let items = (m.items ?? []).filter(keep);
  let extra = items.length - POSTA.itemsMax;
  if (extra > 0) items = items.filter((x) => ((x.kp || x.kutu) && !x.closed ? true : extra-- <= 0));
  return { items, gen: (m.gen ?? []).filter((g) => !g.closed || g.until === undefined || now < g.until) };
}

export function openReceipts(rec: AccountRecord): Receipt[] {
  const open = [
    ...(rec.referral?.grants ?? []).filter((g) => g.taken),
    ...(rec.mail?.items ?? []).filter((x) => x.kp && x.taken && !x.closed),
    ...(rec.mail?.gen ?? []).filter((g) => !g.closed),
  ];
  return open.map((x) => ({ id: x.id, kp: x.kp! }));
}

/** `kutu`: istemci parça kutusunu biliyor ve özellik bu hesaba açık. */
export function mailView(rec: AccountRecord, now: number, kutu = false): MailView {
  const m = pruneMail(rec.mail ?? {}, now);
  const davet = (rec.referral?.grants ?? []).map((g) => ({ id: g.id, k: 'davet' as const, title: DAVET_TITLE, text: g.text, at: g.at, kp: g.kp, ...(g.taken ? { taken: true as const } : {}) }));
  const own = m.items!.filter((x) => kutu || !x.kutu).map(({ taken, closed, ...x }) => ({ ...x, ...(taken || closed ? { taken: true as const } : {}) }));
  return { items: [...davet, ...own].sort((a, b) => b.at - a.at), receipts: openReceipts(rec), gen: m.gen!.filter((g) => !g.gone).map((g) => g.id), gone: m.gen!.filter((g) => g.gone).map((g) => g.id), since: rec.createdAt };
}

/** Hesaba özel mesaj ekler (aynı kimlik ikinci kez eklenmez). */
export function addMail(rec: AccountRecord, item: Omit<MailItem, 'taken' | 'closed'>, now: number): AccountRecord {
  if (rec.mail?.items?.some((x) => x.id === item.id)) return rec;
  return { ...rec, mail: pruneMail({ ...rec.mail, items: [...(rec.mail?.items ?? []), item] }, now) };
}

// ------------------------------------------------------------------ okeyle bitiş ödülü (online)

/** Odanın bildirdiği okey ödülü: mesajın kimliği ve sayılan eller (cifts, okeys'e dahil). */
export interface OkeyMail {
  id: string;
  okeys: number;
  cifts?: number;
  /** cifts'in Çift Eli'nde olanları (çift okey payı 200). */
  eli?: number;
}

/** Biten oyunun okey ödülünü kutuya ekler; `enCok`: günlük sınırdan kalan KP (yoksa sınır yok). Tür `bilgi`: yayındaki kutu ekranı tanımadığı türü çizemez. */
export function addOkeyMail(rec: AccountRecord, { id, okeys, cifts = 0, eli = 0 }: OkeyMail, now: number, enCok = Infinity): AccountRecord {
  const kp = Math.min(okeyReward(okeys, cifts, eli).kp, enCok);
  if (!kp) return rec;
  const e = Math.min(cifts, eli);
  const n = [okeys > cifts ? `${okeys - cifts} eli okeyle` : '', cifts > e ? `${cifts - e} eli çift okeyle` : '', e ? `Çift Eli'nde ${e} eli çift okeyle` : ''].filter(Boolean).join(', ');
  return addMail(rec, { id, k: 'bilgi', title: 'Okeyle bitiş ödülü', text: `Online oyunda ${n} bitirdin: ${kp} KP kazandın.`, at: now, kp }, now);
}

/**
 * Buluta yazılan profil bir ödülün kimliğini taşıyorsa o ödül artık KP ile birlikte kayıtlıdır: fiş kapanır.
 * Eski istemcinin kendiliğinden uyguladığı davet ödülü de böyle kapanır. Değişiklik yoksa aynı nesne döner.
 */
export function closeReceipts(rec: AccountRecord, profile: unknown, now: number): AccountRecord {
  const raw = (profile as { grantsDone?: unknown } | null)?.grantsDone;
  const grants = rec.referral?.grants ?? [];
  if (!Array.isArray(raw) || !raw.length || (!grants.length && !rec.mail)) return rec;
  const done = new Set(raw.filter((x): x is string => typeof x === 'string'));
  const paid = grants.filter((g) => done.has(g.id));
  const items = rec.mail?.items ?? [];
  const gen = rec.mail?.gen ?? [];
  const hit = (x: { id: string; closed?: unknown }) => !x.closed && done.has(x.id);
  if (!paid.length && !items.some((x) => x.kp && hit(x)) && !gen.some(hit)) return rec;
  const mail = pruneMail(
    {
      items: [
        ...items.map((x) => (x.kp && hit(x) ? { ...x, taken: x.taken ?? now, closed: now } : x)),
        // davet ödülü: bekleyenlerden çıkar, kısa süre "alındı" diye görünür
        ...paid.map((g) => ({ id: g.id, k: 'davet' as const, title: DAVET_TITLE, text: g.text, at: g.at, kp: g.kp, taken: g.taken ?? now, closed: now })),
      ],
      gen: gen.map((g) => (hit(g) ? { ...g, closed: true as const } : g)),
    },
    now,
  );
  return { ...rec, mail, ...(paid.length ? { referral: { ...rec.referral!, grants: grants.filter((g) => !done.has(g.id)) } } : {}) };
}

// ------------------------------------------------------------------ internetsiz bot oyunu (K36; POSTA-PLAN §13)

/** Günde en çok KP ve geriye dönük gün sayısı, bugün dahil (kullanıcı kararı). */
export const OFFLINE_KP = { day: 300, days: 7 } as const;

/** Bir günün toplamı. d: İstanbul takvim günü (`trDayNum`). */
export interface OfflineDay {
  d: number;
  kp: number;
}

export interface OfflineReply {
  /** Günün şimdiye dek kutuya yazılan tutarı. */
  days: OfflineDay[];
  /** Artık değişmeyecek günler (bitmiş ya da sayılmayan): cihaz siler. */
  done: number[];
  /** Bu yazmada kutuya eklenen KP. */
  added: number;
}

/**
 * Cihazın bildirdiği gün toplamlarından daha önce yazılmamış kısmı kutuya ekler. Beyan doğrulanamaz: koruma
 * günlük sınırdır. Toplam geldiği için aynı paketin tekrarı bir şey eklemez; iki cihazda günün büyük toplamı geçerlidir.
 * Alınmamış internetsiz ödül mesajı varsa tutar ona eklenir. `id`: yeni mesaj açılırsa kimliği (`i:` ile başlar; tür
 * `bilgi`dir: yayındaki kutu ekranı tanımadığı türü çizemez).
 */
export function applyOffline(rec: AccountRecord, raw: unknown, id: string, now: number): { rec: AccountRecord; reply: OfflineReply } | null {
  if (!Array.isArray(raw)) return null;
  const today = trDayNum(now);
  const first = Math.max(today - OFFLINE_KP.days + 1, trDayNum(rec.createdAt));
  const paid = new Map((rec.offline ?? []).filter((x) => x.d >= first).map((x) => [x.d, x.kp]));
  const seen = new Set<number>();
  const done = new Set<number>();
  let added = 0;
  for (const x of raw.slice(0, 40) as (Partial<OfflineDay> | null)[]) {
    if (!x || !Number.isSafeInteger(x.d) || typeof x.kp !== 'number' || !Number.isFinite(x.kp)) continue;
    const d = x.d!;
    // yarın: cihaz saati biraz ileride olabilir, günü gelince sayılır; daha ilerisi hiç sayılmaz
    if (d === today + 1) continue;
    if (d < today) done.add(d);
    if (d < first || d > today) {
      done.add(d);
      continue;
    }
    seen.add(d);
    const had = paid.get(d) ?? 0;
    const total = Math.min(OFFLINE_KP.day, Math.floor(x.kp));
    if (total <= had) continue;
    paid.set(d, total);
    added += total - had;
  }
  const reply: OfflineReply = { days: [...seen].map((d) => ({ d, kp: paid.get(d) ?? 0 })), done: [...done], added };
  if (!added) return { rec, reply };
  const items = rec.mail?.items ?? [];
  const max = OFFLINE_KP.day * OFFLINE_KP.days;
  const open = items.find((x) => x.id.startsWith('i:') && !x.taken && !x.closed && x.kp! + added <= max);
  const kp = added + (open?.kp ?? 0);
  const mail: MailItem = { id: open?.id ?? id, k: 'bilgi', title: 'İnternetsiz oyun ödülü', text: `İnternetsiz oynadığın bot oyunundan ${kp} KP kazandın.`, at: now, kp };
  return {
    rec: { ...rec, offline: [...paid].map(([d, n]) => ({ d, kp: n })), mail: pruneMail({ ...rec.mail, items: [...items.filter((x) => x !== open), mail] }, now) },
    reply,
  };
}

export function postaOpOf(method: string, path: string): 'al' | 'sil' | null {
  if (method !== 'POST') return null;
  return path === '/v1/posta/al' ? 'al' : path === '/v1/posta/sil' ? 'sil' : null;
}

/** AL: özel mesajın, davet ödülünün, genel mesajın ya da hoş geldin hediyesinin ödülü. Tekrarı aynı fişi verir. */
export async function postaTake(
  store: AccountStore,
  secret: string,
  body: unknown,
  /** parca: parça kutularının ayarı (kutulu mesajın yanıtına görünüm eklenir). */
  env: { general(id: string): Promise<GeneralMail | null>; parca?: ParcaAyar | null },
  now = Date.now(),
  auth: (rec: AccountRecord, secret: string) => Promise<boolean> = (r, s) => secretMatches(r, s, now),
): Promise<ApiResult> {
  let rec = await store.load();
  if (!rec || !(await auth(rec, secret))) return err(401, 'Hesap bulunamadı.');
  // anahtar denetimi sırasında başka istek işlenmiş olabilir: kayıt yeniden okunur
  rec = await store.load();
  if (!rec) return err(401, 'Hesap bulunamadı.');
  const id = (body as { id?: unknown } | null)?.id;
  if (typeof id !== 'string' || !id || id.length > 60) return err(400, 'Bir şeyler ters gitti, oyunu kapatıp yeniden aç.');
  const give = (kp: number): ApiResult => ({ status: 200, body: { receipt: { id, kp } } });
  const already: ApiResult = { status: 200, body: { already: true } };
  const full = (r: AccountRecord) => (openReceipts(r).length + (r.kpFis?.length ?? 0) >= POSTA.openMax ? err(409, 'Önceki ödüllerin henüz kaydedilmedi, biraz sonra yeniden dene.', { reason: 'sync' }) : null);

  const grant = rec.referral?.grants?.find((g) => g.id === id);
  if (grant) {
    if (grant.taken) return give(grant.kp);
    const stop = full(rec);
    if (stop) return stop;
    await store.save({ ...rec, referral: { ...rec.referral!, grants: rec.referral!.grants!.map((g) => (g.id === id ? { ...g, taken: now } : g)) } });
    return give(grant.kp);
  }
  const item = rec.mail?.items?.find((x) => x.id === id);
  if (item?.kutu) {
    // kutu bir kez eklenir: ekleme ve kapanış aynı yazmada
    const kutu = `h:${id}`;
    if (item.closed) return { status: 200, body: { already: true, kutu, ...parcaField(rec, env.parca ?? null, now) } };
    const next: AccountRecord = { ...kutuEkle(rec, { id: kutu, k: 'hos', at: now }), mail: { ...rec.mail, items: rec.mail!.items!.map((x) => (x.id === id ? { ...x, taken: now, closed: now } : x)) } };
    await store.save(next);
    return { status: 200, body: { kutu, ...parcaField(next, env.parca ?? null, now) } };
  }
  if (item) {
    if (!item.kp) return err(400, 'Bu mesajda ödül yok.');
    if (item.closed) return already;
    if (item.taken) return give(item.kp);
    const stop = full(rec);
    if (stop) return stop;
    await store.save({ ...rec, mail: { ...rec.mail, items: rec.mail!.items!.map((x) => (x.id === id ? { ...x, taken: now } : x)) } });
    return give(item.kp);
  }
  // daha önce alınmış genel ödül: mesaj bu arada bitmiş olsa da fiş geçerlidir
  const had = (r: AccountRecord) => {
    const g = r.mail?.gen?.find((x) => x.id === id);
    return g ? (g.gone ? err(410, 'Bu mesaj silindi.', { reason: 'gone' }) : g.closed ? already : give(g.kp)) : null;
  };
  const before = had(rec);
  if (before) return before;
  let kp: number;
  let until: number | undefined;
  if (id === POSTA.welcome.id) kp = POSTA.welcome.kp;
  else {
    const g = await env.general(id);
    if (!g || g.off || now >= g.until) return err(410, 'Bu mesajın süresi doldu.', { reason: 'gone' });
    if (!g.kp) return err(400, 'Bu mesajda ödül yok.');
    if (rec.createdAt > g.at) return err(403, 'Bu hediye, mesajdan önce açılmış hesaplar için.', { reason: 'new' });
    kp = g.kp;
    until = g.until;
    // arada başka istek işlenmiş olabilir: kayıt yeniden okunur
    rec = await store.load();
    if (!rec) return err(401, 'Hesap bulunamadı.');
    const now2 = had(rec);
    if (now2) return now2;
  }
  const stop = full(rec);
  if (stop) return stop;
  await store.save({ ...rec, mail: pruneMail({ ...rec.mail, gen: [...(rec.mail?.gen ?? []), { id, kp, at: now, ...(until ? { until } : {}) }] }, now) });
  return give(kp);
}

/**
 * SİL: ödülü alınmamış mesajlar ödülleriyle birlikte kalıcı silinir (onayı ekran sorar). AL ile çakışırsa önce
 * işlenen geçerlidir: alınmış ödülün fişi durur ve kimliği `taken`da döner. Tekrarı zararsızdır.
 */
export async function postaDrop(
  store: AccountStore,
  secret: string,
  body: unknown,
  env: { generals(): Promise<GeneralMail[]> },
  now = Date.now(),
): Promise<ApiResult> {
  const first = await store.load();
  if (!first || !(await secretMatches(first, secret, now))) return err(401, 'Hesap bulunamadı.');
  const raw = (body as { ids?: unknown } | null)?.ids;
  if (!Array.isArray(raw) || !raw.length || raw.length > 100 || raw.some((x) => typeof x !== 'string' || !x || x.length > 60)) return err(400, 'Bir şeyler ters gitti, oyunu kapatıp yeniden aç.');
  const ids = new Set(raw as string[]);
  const own = new Set([POSTA.welcome.id, ...(first.referral?.grants ?? []).map((g) => g.id), ...(first.mail?.items ?? []).map((x) => x.id), ...(first.mail?.gen ?? []).map((g) => g.id)]);
  const list = [...ids].some((id) => !own.has(id)) ? await env.generals() : [];
  // arada başka istek (AL) işlenmiş olabilir: kayıt yeniden okunur, buradan sonrası kesintisizdir
  const rec = await store.load();
  if (!rec) return err(401, 'Hesap bulunamadı.');
  const grants = rec.referral?.grants ?? [];
  const items = rec.mail?.items ?? [];
  const gen = rec.mail?.gen ?? [];
  const taken = new Set([
    ...grants.filter((g) => g.taken).map((g) => g.id),
    ...items.filter((x) => (x.kp || x.kutu) && (x.taken || x.closed)).map((x) => x.id),
    ...gen.filter((g) => !g.gone).map((g) => g.id),
  ]);
  const drop = (id: string) => ids.has(id) && !taken.has(id);
  const gone: GenTaken[] = [];
  const add = (id: string, kp: number, until?: number) => {
    if (drop(id) && !gen.some((g) => g.id === id)) gone.push({ id, kp, at: now, ...(until ? { until } : {}), closed: true, gone: true });
  };
  add(POSTA.welcome.id, POSTA.welcome.kp);
  for (const g of list) if (g.kp && !g.off && now < g.until && rec.createdAt <= g.at) add(g.id, g.kp, g.until);
  const changed = gone.length > 0 || grants.some((g) => drop(g.id)) || items.some((x) => drop(x.id));
  if (changed)
    await store.save({
      ...rec,
      mail: pruneMail({ items: items.filter((x) => !drop(x.id)), gen: [...gen, ...gone] }, now),
      ...(grants.length ? { referral: { ...rec.referral!, grants: grants.filter((g) => !drop(g.id)) } } : {}),
    });
  return { status: 200, body: { deleted: [...ids].filter((id) => !taken.has(id)), taken: [...ids].filter((id) => taken.has(id)) } };
}

// ------------------------------------------------------------------ genel mesajlar

export function emptyGeneral(): GeneralData {
  return { v: 0, list: [], sent: [] };
}

/** Oyunculara giden liste: yayında olanlar (iç alanlar olmadan), yeniden eskiye. */
export function generalView(d: GeneralData, now: number): { v: number; list: GeneralMail[] } {
  const list = d.list.filter((m) => !m.off && now < m.until).map(({ key: _key, ...m }) => m);
  return { v: d.v, list: list.sort((a, b) => b.at - a.at) };
}

/** `?posta=<sürüm>`: istemcideki genel liste sürümü (yoksa 0). Parametre hiç yoksa null = eski istemci. */
export function postaVersion(q: string | null): number | null {
  if (q === null) return null;
  return /^\d{1,9}$/.test(q) ? Number(q) : 0;
}

/** Profil yanıtına genel liste: yalnız istemcideki sürüm eskiyse (liste okunamadıysa alan gitmez). */
export function generalFor(d: GeneralData | null, clientV: number, now: number): { genel?: { v: number; list: GeneralMail[] } } {
  return d && d.v > clientV ? { genel: generalView(d, now) } : {};
}

/** Düz yazı: denetim karakterleri atılır; gövdede satır sonu kalır (en çok iki tane art arda). */
export function plainText(raw: unknown, lines: boolean): string {
  if (typeof raw !== 'string') return '';
  const s = raw.replace(/\r\n?/g, '\n').replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g : /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ');
  return s.replace(/\n{3,}/g, '\n\n').trim();
}

/** Yeni genel mesaj (yetki çağıranda denetlenmiştir). */
export function createGeneral(d: GeneralData, input: unknown, id: string, now: number): { data: GeneralData; result: ApiResult } {
  const no = (status: number, message: string, field?: string) => ({ data: d, result: err(status, message, field ? { field } : {}) });
  const b = (input ?? {}) as Record<string, unknown>;
  const key = typeof b.key === 'string' && /^[\w-]{6,40}$/.test(b.key) ? b.key : undefined;
  const same = key && d.list.find((m) => m.key === key);
  if (same) return { data: d, result: { status: 200, body: { mail: same, already: true } } };
  const title = plainText(b.title, false);
  const text = plainText(b.text, true);
  if (!title || [...title].length > POSTA.titleMax) return no(400, `Başlık 1–${POSTA.titleMax} karakter olmalı.`, 'title');
  if (!text || [...text].length > POSTA.textMax) return no(400, `Metin 1–${POSTA.textMax} karakter olmalı.`, 'text');
  const kp = b.kp ?? 0;
  if (typeof kp !== 'number' || !Number.isInteger(kp) || kp < 0 || kp > POSTA.kpMax) return no(400, `KP 0–${POSTA.kpMax} arası tam sayı olmalı.`, 'kp');
  const days = b.days ?? POSTA.days;
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 1 || days > POSTA.days) return no(400, `Süre 1–${POSTA.days} gün olmalı.`, 'days');
  if (b.link !== undefined && !POSTA_LINKS.includes(b.link as PostaLink)) return no(400, 'Geçersiz bağlantı.', 'link');
  const list = d.list.filter((m) => now < m.until);
  if (list.filter((m) => !m.off).length >= POSTA.liveMax) return no(409, `Yayında en çok ${POSTA.liveMax} mesaj olabilir, önce birini geri çek.`);
  const sent = d.sent.filter((t) => now - t < DAY);
  if (sent.length >= POSTA.sendsPerDay) return no(429, `Günde en çok ${POSTA.sendsPerDay} mesaj gönderilebilir.`);
  const mail: GeneralMail = { id, at: now, until: now + days * DAY, title, text, ...(kp ? { kp } : {}), ...(b.link ? { link: b.link as PostaLink } : {}), ...(key ? { key } : {}) };
  return { data: { v: d.v + 1, list: [...list, mail], sent: [...sent, now] }, result: { status: 201, body: { mail } } };
}

/** Geri çekme: mesaj gizlenir, yeni AL durur; alınmış KP geri alınmaz. */
export function offGeneral(d: GeneralData, id: unknown): { data: GeneralData; result: ApiResult } {
  const m = d.list.find((x) => x.id === id);
  if (!m) return { data: d, result: err(404, 'Mesaj bulunamadı.') };
  const ok: ApiResult = { status: 200, body: { ok: true, title: m.title } };
  if (m.off) return { data: d, result: ok };
  return { data: { ...d, v: d.v + 1, list: d.list.map((x) => (x === m ? { ...x, off: true as const } : x)) }, result: ok };
}

export type OwnerPostaOp = 'list' | 'send' | 'off';

export function ownerPostaOpOf(method: string, path: string): OwnerPostaOp | null {
  if (path === '/v1/owner/posta') return method === 'GET' ? 'list' : method === 'POST' ? 'send' : null;
  return path === '/v1/owner/posta/off' && method === 'POST' ? 'off' : null;
}

/** Genel kaydın işlemleri (Worker'da `posta:genel` nesnesi; yerelde bellek). */
export interface GeneralStore {
  list(): Promise<GeneralData>;
  create(input: unknown): Promise<ApiResult>;
  off(id: unknown): Promise<ApiResult>;
}

/** Yapımcının genel mesaj işlemleri: yetki (OWNER_IDS + oturum), işlem, kendi kaydına satır. */
export async function ownerPosta(store: AccountStore, id: string, secret: string, ownerIds: readonly string[], op: OwnerPostaOp, body: unknown, general: GeneralStore, now = Date.now()): Promise<ApiResult> {
  if (!ownerIds.includes(id)) return err(403, 'Bunu yapma yetkin yok.');
  const rec = await store.load();
  if (!rec || !(await secretMatches(rec, secret, now))) return err(401, 'Hesap bulunamadı.');
  if (op === 'list') {
    const d = await general.list();
    return { status: 200, body: { v: d.v, list: d.list.filter((m) => now < m.until).sort((a, b) => b.at - a.at) } };
  }
  const r = op === 'send' ? await general.create(body) : await general.off((body as { id?: unknown } | null)?.id);
  const b = r.body as { mail?: GeneralMail; already?: boolean; title?: string };
  if (r.status < 300 && !b.already) {
    const cur = (await store.load()) ?? rec;
    const entry = { at: now, op: op === 'send' ? ('posta' as const) : ('postaOff' as const), name: b.mail?.title ?? b.title ?? '', short: b.mail ? `${b.mail.kp ?? 0} KP` : '' };
    await store.save(addOwnerLog(cur, entry));
  }
  return r;
}

/** Yeni genel mesaj kimliği (hesap ve davet kimlikleriyle çakışmaz). */
export function newGeneralId(now: number): string {
  const b = new Uint8Array(4);
  crypto.getRandomValues(b);
  return `d:${now.toString(36)}${Array.from(b, (x) => (x % 36).toString(36)).join('')}`;
}

/** Bellekte genel kayıt (yerel sunucu ve testler). */
export function memoryGeneral(now: () => number = Date.now) {
  let data = emptyGeneral();
  const put = (x: { data: GeneralData; result: ApiResult }) => ((data = x.data), x.result);
  return {
    list: async () => data,
    create: async (input: unknown) => put(createGeneral(data, input, newGeneralId(now()), now())),
    off: async (id: unknown) => put(offGeneral(data, id)),
    find: async (id: string) => data.list.find((m) => m.id === id) ?? null,
  };
}
