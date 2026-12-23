import { OFFLINE_KP, POSTA, type GeneralMail, type MailKind, type MailView, type PostaLink, type Receipt } from '@kut/core';
import { type Gain, grant, profile, saveProfile } from './profile';
import { markSeen, seen } from './balon';
import { kutuGeldi } from './parca';

/**
 * Posta kutusu, istemci mantığı (N23; docs/POSTA-PLAN.md). Ekran yok: ekran bu dosyadaki işlevleri çağırır.
 *
 * - Kutu, profil yanıtıyla gelir (account.ts); son kopya cihazda durur, çevrimdışıyken o okunur.
 * - KP yalnız burada eklenir: ödülün kimliği `grantsDone`da yoksa KP + kimlik aynı kayıtta yazılır. Sunucu fişi bu
 *   profil buluta yazılınca kapatır; o ana dek fiş her okumada yeniden gelir.
 * - Kutu ekranı açılana kadar (`enablePosta` çağrılmadıysa) davet ödülü eskisi gibi kendiliğinden uygulanır.
 */

const KEY = 'kut-posta';
/** Tek ödülde en çok KP (en büyüğü: günlerce biriken internetsiz oyun ödülü). */
const KP_MAX = Math.max(1000, OFFLINE_KP.day * OFFLINE_KP.days);
const OFFLINE = 'Bağlantı gerekli, ödülün burada bekliyor.';

interface Cached {
  /** Kutunun sahibi (genel liste hesaptan bağımsızdır). */
  id: string | null;
  mail: MailView | null;
  v: number;
  list: GeneralMail[];
}

interface Net {
  id(): string | null;
  api(method: string, path: string, body?: unknown): Promise<{ status: number; body: Record<string, unknown> } | null>;
  /** Profili hemen buluta yazar (fişler kapansın). */
  flush(): Promise<void>;
  /** Buluttakini yeniden okur. */
  refresh(): Promise<void>;
}

let net: Net | null = null;
export function bindPosta(n: Net) {
  net = n;
}

/** Profili hemen buluta yazar (hediye: sunucu yeni kazanılan KP'yi görsün). */
export async function flushProfile(): Promise<void> {
  await net?.flush();
}

let box: Cached = load();
let screen = false;
/** Bu oturumda kartı gösterilmiş ödüller (profil çakışmasından sonra yeniden uygulanırsa kart ikinci kez çıkmaz). */
const shown = new Set<string>();
/** Bu oturumda silinen ödüllü mesajlar (`hesap:mesaj`): yolda olan eski bir okuma onları geri getirmesin. */
const dropped = new Set<string>();
const listeners = new Set<() => void>();

function load(): Cached {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Cached | null;
    if (c && typeof c.v === 'number' && Array.isArray(c.list)) return { id: c.id ?? null, mail: cleanView(c.mail), v: c.v, list: c.list };
  } catch {
    /* bozuk */
  }
  return { id: null, mail: null, v: 0, list: [] };
}

function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify(box));
  } catch {
    /* depolama yok */
  }
}

function changed() {
  for (const l of [...listeners]) l();
}

function cleanView(raw: unknown): MailView | null {
  const m = raw as MailView | null;
  return m && typeof m === 'object' && Array.isArray(m.items) && Array.isArray(m.receipts) && Array.isArray(m.gen) && typeof m.since === 'number' ? m : null;
}

/** Bu hesabın kutusu (başka hesabın kopyası asla gösterilmez). */
const view = (): MailView | null => (net && box.id !== null && box.id === net.id() ? box.mail : null);
const isDone = (id: string) => !!profile().grantsDone?.includes(id);

/** Kutu ekranı hazır: davet ödülü artık kendiliğinden uygulanmaz, AL ile alınır; KP'li kod kutuya düşer. */
export function enablePosta(on = true) {
  screen = on;
}

/** Kutu ekranı var mı (kutu henüz okunmamış olabilir). */
export function postaScreen(): boolean {
  return screen;
}

/** Kutu ekranı açık ve sunucu destekliyor (hediye kodu buna göre istenir). */
export function postaActive(): boolean {
  return screen && view() !== null;
}

/** Kutu değişti (yeni mesaj, alınan ödül, okundu); dönen işlev dinlemeyi bırakır. */
export function onPosta(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

// ------------------------------------------------------------------ account.ts'in çağırdıkları

/** Profil okuma yolu: elimizdeki genel liste sürümüyle; `parca`: kutulu mesajı tanıyoruz (eski sunucu yok sayar). */
export function profilePath(): string {
  return `/v1/profile?posta=${box.v}&parca=1`;
}

export interface AppliedReward {
  id: string;
  kp: number;
  title: string;
  text: string;
  gain: Gain;
}

/** KP'yi bir kez ekler (kimlik + KP aynı kayıtta). Daha önce eklendiyse null. */
function applyReward(r: Receipt): Gain | null {
  const p = profile();
  if (isDone(r.id)) return null;
  p.grantsDone = [...(p.grantsDone ?? []), r.id].slice(-50);
  return grant(Math.max(0, Math.min(KP_MAX, Math.floor(r.kp))));
}

/**
 * Profil yanıtındaki kutu: kopya saklanır, açık fişler uygulanır. Sunucu eskiyse (alan yok) null döner ve
 * çağıran eski `grants` yolunu kullanır. Dönen liste: kartı gösterilecek ödüller.
 */
export function applyMailReply(id: string, body: Record<string, unknown>): AppliedReward[] | null {
  const mail = cleanView(body.mail);
  if (!mail) return null;
  const g = body.genel as { v?: unknown; list?: unknown } | undefined;
  box = { id, mail, ...(g && typeof g.v === 'number' && Array.isArray(g.list) ? { v: g.v, list: g.list as GeneralMail[] } : { v: box.v, list: box.list }) };
  store();
  const todo: Receipt[] = [...mail.receipts];
  // ekran gelene kadar: davet ödülü AL beklemez. Sunucu, kimliği taşıyan profil yazılınca kapatır (ayrı onay yok).
  if (!screen) for (const x of mail.items) if (x.k === 'davet' && x.kp && !x.taken) todo.push({ id: x.id, kp: x.kp });
  const out: AppliedReward[] = [];
  // `grantsDone` son 50 kimliği tutar: kapanmamış ödül bundan az kalmalı, kalanlar sonraki okumada
  for (const r of todo.slice(0, POSTA.openMax)) {
    if (!r || typeof r.id !== 'string' || typeof r.kp !== 'number' || !Number.isFinite(r.kp)) continue;
    const gain = applyReward(r);
    if (!gain || shown.has(r.id)) continue;
    shown.add(r.id);
    const from = mail.items.find((x) => x.id === r.id) ?? box.list.find((x) => x.id === r.id);
    out.push({ id: r.id, kp: r.kp, title: from?.title ?? 'Ödül', text: from?.text ?? 'Ödülün hesabına eklendi', gain });
  }
  changed();
  return out;
}

/** Hesap bu cihazdan çıktı / silindi: kutunun kopyası kalmaz (genel liste kişisel değil, kalır). */
export function forgetPosta() {
  box = { ...box, id: null, mail: null };
  shown.clear();
  store();
  changed();
}

// ------------------------------------------------------------------ kutu

export interface PostaRow {
  id: string;
  kind: 'hosgeldin' | 'genel' | MailKind;
  title: string;
  text: string;
  at: number;
  /** Mesajdaki ödül (bu hesap alamıyorsa yoktur). */
  kp?: number;
  /** Mesajda parça kutusu var (K15): "Kutuyu aç" ile alınır. */
  kutu?: true;
  /** al: alınabilir · alindi · yok: ödülsüz mesaj */
  reward: 'al' | 'alindi' | 'yok';
  read: boolean;
  /** Genel mesajın kalan günü (en az 1). */
  daysLeft?: number;
  link?: PostaLink;
}

/** Hoş geldin mesajı (metin istemcide; hediyeyi sunucu herkese bir kez verir). */
export const WELCOME_TEXT = { title: "Küt'e hoş geldin!", text: `Yenilikler, hediyeler ve davet ödüllerin artık burada. İlk hediyen: ${POSTA.welcome.kp} KP.` };

/** Kutudaki mesajlar, yeniden eskiye. Bağlantı gerekmez (son kopya). */
export function postaList(now = Date.now()): PostaRow[] {
  const m = view();
  const s = seen();
  const row = (x: { id: string; title: string; text: string; at: number; kp?: number; kutu?: true }, kind: PostaRow['kind'], taken: boolean, more: Partial<PostaRow> = {}): PostaRow => ({
    id: x.id,
    kind,
    title: x.title,
    text: x.text,
    at: x.at,
    ...(x.kp ? { kp: x.kp } : {}),
    ...(x.kutu ? { kutu: true as const } : {}),
    reward: !x.kp && !x.kutu ? 'yok' : taken ? 'alindi' : 'al',
    read: s.mail.includes(x.id),
    ...more,
  });
  const rows: PostaRow[] = (m?.items ?? []).map((x) => row(x, x.k, !!x.taken || isDone(x.id)));
  for (const g of box.list) {
    if (g.off || now >= g.until) continue;
    // ödülü yalnız mesajdan önce açılmış hesap alır; ötekiler mesajı ödülsüz görür
    const own = !!m && m.since <= g.at;
    rows.push(row({ ...g, kp: own ? g.kp : undefined }, 'genel', !!m?.gen.includes(g.id) || isDone(g.id), { daysLeft: Math.max(1, Math.ceil((g.until - now) / 86_400_000)), ...(g.link ? { link: g.link } : {}) }));
  }
  const w = POSTA.welcome;
  rows.push(row({ id: w.id, ...WELCOME_TEXT, at: m?.since ?? 0, kp: w.kp }, 'hosgeldin', !!m?.gen.includes(w.id) || isDone(w.id)));
  // alınmamış ödül yalnız sunucuda silinince gizlenir (cihazdaki gizleme listesi yetmez)
  const gone = (id: string) => !!m?.gone?.includes(id) || dropped.has(`${net?.id()}:${id}`);
  return rows.filter((r) => (r.reward === 'al' ? !gone(r.id) : !s.hide.includes(r.id))).sort((a, b) => b.at - a.at);
}

/** Posta balonu: alınacak ödül sayısı, yoksa okunmamış mesaj varsa nokta. */
export function postaBalon(): number | 'nokta' {
  const rows = postaList();
  return rows.filter((r) => r.reward === 'al').length || (rows.some((r) => !r.read) ? 'nokta' : 0);
}

/** Listeden kalkmış mesajların kimlikleri taşınmaz. Kutu henüz okunmadıysa dokunulmaz. */
function mark(key: 'mail' | 'hide', ids: string[]) {
  const s = seen();
  const add = ids.filter((id) => !s[key].includes(id));
  if (!add.length) return;
  const m = view();
  const live = m && new Set([POSTA.welcome.id, ...m.items.map((x) => x.id), ...box.list.map((x) => x.id)]);
  markSeen({ [key]: [...s[key].filter((id) => !live || live.has(id)), ...add].slice(-120) });
  changed();
}

export function readMail(id: string) {
  mark('mail', [id]);
}

export type HideResult =
  /** Silindi. late: ödülü silmeden hemen önce alınmış olanlar (KP'si hesaba geçer). */
  | { ok: true; deleted: string[]; late: string[] }
  /** Hiçbir şey silinmedi: içinde alınmamış ödül var; ekran sorar, sonra `{ rewards: true }` ile yeniden çağırır. */
  | { ok: false; confirm: Odul }
  | { ok: false; message: string };

/** Alınmamış ödüller: kaç mesaj, toplam kaç KP; kutulu mesaj varsa kaç kutu. */
export interface Odul {
  count: number;
  kp: number;
  kutu?: number;
}

/** Silinecekler arasındaki alınmamış ödüller (onay sorusu için). */
export function unclaimedIn(ids: string | string[]): Odul {
  const set = new Set([ids].flat());
  const rows = postaList().filter((r) => set.has(r.id) && r.reward === 'al');
  const kutu = rows.filter((r) => r.kutu).length;
  return { count: rows.length, kp: rows.reduce((n, r) => n + (r.kp ?? 0), 0), ...(kutu ? { kutu } : {}) };
}

/**
 * Mesaj(lar)ı siler. Alınmamış ödül varsa `rewards: true` olmadan hiçbir şey silinmez. Ödüllü silme sunucuda
 * kalıcıdır (öbür cihazlarda da gider, KP verilmez) ve bağlantı ister; ötekiler çevrimdışı da silinir.
 */
export async function hideMail(ids: string | string[], o: { rewards?: boolean } = {}): Promise<HideResult> {
  const all = [...new Set([ids].flat())];
  await Promise.all(all.map((id) => taking.get(id))); // süren AL önce bitsin
  const rows = postaList().filter((r) => all.includes(r.id));
  const loss = rows.filter((r) => r.reward === 'al').map((r) => r.id);
  if (loss.length && !o.rewards) return { ok: false, confirm: unclaimedIn(loss) };
  const late: string[] = [];
  if (loss.length) {
    const off = { ok: false as const, message: 'Bağlantı gerekli: ödüllü mesaj internet olmadan silinemez.' };
    if (!net) return off;
    if (!net.id()) await net.refresh(); // hesap henüz yok: önce açılır
    const me = net.id();
    const r = me ? await net.api('POST', '/v1/posta/sil', { ids: loss }) : null;
    if (!r || net.id() !== me) return off;
    if (r.status === 404) return { ok: false, message: 'Sunucu bunu henüz desteklemiyor.' };
    if (r.status !== 200 || !Array.isArray(r.body.taken)) return { ok: false, message: String(r.body.error ?? 'Mesaj silinemedi.') };
    late.push(...loss.filter((id) => (r.body.taken as unknown[]).includes(id)));
    for (const id of loss) if (!late.includes(id)) dropped.add(`${me}:${id}`);
    if (late.length) void net.refresh(); // başka cihazda alınan KP buraya da insin
  }
  // sunucuda silinenler gizleme listesine yazılmaz (ek profil yazması yok)
  mark('hide', rows.map((r) => r.id).filter((id) => late.includes(id) || !loss.includes(id)));
  changed();
  return { ok: true, deleted: rows.map((r) => r.id), late };
}

export type TakeResult =
  | { ok: true; kp: number; gain: Gain }
  /** Kutulu mesaj alındı: kutu bekleyenlere eklendi, açılmadı. */
  | { ok: true; kutu: string }
  /** Daha önce alınmış (başka cihazda); KP eklenmedi. */
  | { ok: true; already: true }
  | { ok: false; message: string };

const taking = new Map<string, Promise<TakeResult>>();

/** AL. Aynı mesaj için süren istek varsa onun sonucu döner (çift dokunma). Ağ yoksa ödül sunucuda bekler. */
export function takeMail(id: string): Promise<TakeResult> {
  const cur = taking.get(id);
  if (cur) return cur;
  const p = take(id).finally(() => taking.delete(id));
  taking.set(id, p);
  return p;
}

async function take(id: string, retry = true): Promise<TakeResult> {
  if (!net) return { ok: false, message: OFFLINE };
  if (!net.id()) await net.refresh(); // hesap henüz yok: önce açılır
  const me = net.id();
  const r = me ? await net.api('POST', '/v1/posta/al', { id }) : null;
  if (!r || net.id() !== me) return { ok: false, message: OFFLINE };
  const receipt = r.body.receipt as Receipt | undefined;
  if (r.status === 200 && receipt && typeof receipt.id === 'string' && typeof receipt.kp === 'number') {
    const gain = applyReward(receipt);
    shown.add(receipt.id);
    taken(id);
    return gain ? { ok: true, kp: receipt.kp, gain } : { ok: true, already: true };
  }
  if (r.status === 200 && typeof r.body.kutu === 'string') {
    // `already`: kutu başka cihazda alınmış; açılmış da olabilir, listeye sunucudan gelir
    if (!r.body.already) kutuGeldi(r.body.kutu, 'hos');
    taken(id);
    void net.refresh();
    return { ok: true, kutu: r.body.kutu };
  }
  if (r.status === 200 && r.body.already) {
    taken(id);
    void net.refresh(); // KP'li profil bulutta: buraya da insin
    return { ok: true, already: true };
  }
  if (r.status === 409 && r.body.reason === 'sync' && retry) {
    await net.flush();
    return take(id, false);
  }
  if (r.status === 410) void net.refresh();
  if (r.status === 404 && r.body.error === 'Bulunamadı.') return { ok: false, message: 'Sunucu bunu henüz desteklemiyor.' };
  return { ok: false, message: String(r.body.error ?? 'Ödül alınamadı.') };
}

/** Kopyada alındı işareti (sunucunun sonraki yanıtı zaten böyle gelir). */
function taken(id: string) {
  const m = view();
  if (m) {
    const own = m.items.some((x) => x.id === id);
    box = { ...box, mail: { ...m, items: m.items.map((x) => (x.id === id ? { ...x, taken: true as const } : x)), gen: own || m.gen.includes(id) ? m.gen : [...m.gen, id] } };
    store();
  }
  mark('mail', [id]);
  changed();
}

// ------------------------------------------------------------------ yapımcı (yetki sunucuda)

export interface GeneralDraft {
  title: string;
  text: string;
  kp?: number;
  days?: number;
  link?: PostaLink;
  /** Form açılınca üretilir: aynı gönderim iki kez giderse ikinci mesaj açılmaz. */
  key: string;
}

type OwnerResult<T> = ({ ok: true } & T) | { ok: false; message: string; field?: string };

async function owner<T>(method: string, path: string, body: unknown, pick: (b: Record<string, unknown>) => T): Promise<OwnerResult<T>> {
  const r = net?.id() ? await net.api(method, path, body) : null;
  if (!r) return { ok: false, message: 'Sunucuya ulaşılamadı, internetini kontrol et.' };
  if (r.status < 200 || r.status > 299) return { ok: false, message: String(r.body.error ?? 'İşlem yapılamadı.'), ...(typeof r.body.field === 'string' ? { field: r.body.field } : {}) };
  return { ok: true, ...pick(r.body) };
}

/** Süresi dolmamış genel mesajlar (geri çekilenler `off`). */
export const ownerMails = () => owner('GET', '/v1/owner/posta', undefined, (b) => ({ list: (b.list as GeneralMail[]) ?? [] }));
export const sendOwnerMail = (d: GeneralDraft) => owner('POST', '/v1/owner/posta', d, (b) => ({ mail: b.mail as GeneralMail }));
export const offOwnerMail = (id: string) => owner('POST', '/v1/owner/posta/off', { id }, () => ({}));
