/**
 * Online maç bulma (İstişare §15 C1/C2). Platformdan bağımsız: Cloudflare'de tek bir
 * MatchmakerDO, yerelde Node sunucusu aynı sınıfı kullanır.
 *
 * Akış: oyuncu sıraya girer → 4 kişi bulununca herkese "maç bulundu" sorulur (Kabul/Reddet,
 * ~10 sn) → herkes kabul ederse sunucu bir maç odası hazırlar ve her oyuncuya bilet verir;
 * oyuncular odaya biletle bağlanır, oyun kendiliğinden başlar. Reddeden/cevap vermeyen
 * sıradan çıkar; kabul edenler sıranın başına döner.
 * Az oyuncu: sırada en az `minHumans` kişi `botFillMs` kadar beklediyse eksik koltuklara bot oturur.
 */
import { PlayerCard, cleanCard } from './game';
import { cleanAvatar } from './yuzler';
import { NAME_MAX_TESTER } from './nametext';
import type { MasaView } from './masa';
import { seriAlan, type SeriAlan, type SeriView } from './seri';
import type { GuestView } from './misafir';
import { type EslesmeEk, KADRO_TUTMA_MS, type KadroDefteri, kadroOyuncusu, kadroSec } from './kadroAyar';
import type { KadroAdlari } from './kadroAd';
import { type KadroTempo, kadroSure } from './kadro';
import { secureRand } from './rng';

export interface MatchPlayer {
  name: string;
  avatar?: string;
  color?: number;
  card?: PlayerCard;
}

/** Odaya giden oyuncu. `guest`: hakkından sayılacak misafir hesabı (sunucu doğruladı; oyunculara gitmez). */
export interface RoomPlayer extends MatchPlayer {
  guest?: string;
  /** Eşleşme kadrosundan oturan oyuncunun tarzı (kadro.ts; oyunculara gitmez). */
  kadro?: number;
  /** Kadro oyuncusunun galibiyet serisi; gerçek oyuncununkini oda hesaptan alır. */
  seri?: SeriView;
}

export interface MatchSeat extends MatchPlayer, SeriAlan {
  /** null: henüz cevap yok. */
  accepted: boolean | null;
  bot?: boolean;
}

/** Online maç türü: kısa (5 el) · tam (15 el) · yalnız Elden Bitme · yalnız Çift Eli. */
export type MatchPref = 'short' | 'full' | 'elden' | 'cift';
export const MATCH_PREFS: MatchPref[] = ['short', 'full', 'elden', 'cift'];

/** Online masa seviyeleri: giriş ücreti (KP). Pot (girişlerin toplamı) en iyi dereceyi alan oyuncunundur. */
export type TableId = 'caylak' | 'esnaf' | 'usta' | 'aga';
export const TABLES: { id: TableId; name: string; fee: number }[] = [
  { id: 'caylak', name: 'Çaylak', fee: 100 },
  { id: 'esnaf', name: 'Esnaf', fee: 500 },
  { id: 'usta', name: 'Usta', fee: 2000 },
  { id: 'aga', name: 'Ağa', fee: 10000 },
];

/**
 * Sonradan eklenen masalar. Ayrı listede dururlar: `TABLES`ı çizen istemci sunucu duyurmadan (`CAP_EK_MASA`) dört masa
 * görür, geri alınırsa da kayıtlardaki kimlikler zararsızca durur. Adları yalnız burada yazar.
 */
export type EkMasaId = 'ustabasi' | 'pasa';
export type MasaId = TableId | EkMasaId;
export interface MasaTanimi {
  id: MasaId;
  name: string;
  fee: number;
}
export const EK_MASALAR: (MasaTanimi & { id: EkMasaId })[] = [
  { id: 'ustabasi', name: 'Ustabaşı', fee: 5000 },
  { id: 'pasa', name: 'Paşa', fee: 25000 },
];

/** Bütün masalar, ücret sırasıyla (küçükten büyüğe). */
export const TUM_MASALAR: readonly MasaTanimi[] = [...TABLES, ...EK_MASALAR].sort((a, b) => a.fee - b.fee);

export const ekMasaMi = (t: unknown): t is EkMasaId => EK_MASALAR.some((x) => x.id === t);

/** EK_MASA ayarı: 'dur' ek masaları kapatır (duyurulmaz, sıraya alınmaz); başka her değer ya da yokluğu açık demek. */
export const ekMasaAcik = (raw: unknown): boolean => String(raw ?? '').trim() !== 'dur';

export function cleanTable(t: unknown): MasaId {
  return TUM_MASALAR.some((x) => x.id === t) ? (t as MasaId) : 'caylak';
}

export function tableFee(t: MasaId): number {
  return TUM_MASALAR.find((x) => x.id === t)?.fee ?? 0;
}

export function cleanPref(p: unknown): MatchPref {
  return MATCH_PREFS.includes(p as MatchPref) ? (p as MatchPref) : 'short';
}

/** Maç türünün oyun ayarı (oda bu ayarla açılır). */
export function prefGameOptions(pref: MatchPref): { length: 'short' | 'full'; fixedOrder?: number[] } {
  if (pref === 'full') return { length: 'full' };
  if (pref === 'elden') return { length: 'full', fixedOrder: [13, 13, 13, 13] };
  if (pref === 'cift') return { length: 'full', fixedOrder: [14, 14, 14, 14] };
  return { length: 'short' };
}

export type MMClientMsg =
  | { t: 'queue'; name: string; avatar?: string; color?: number; card?: PlayerCard; pref?: MatchPref; table?: MasaId; /** Bkz. protocol.ts create.acc. */ acc?: string }
  | { t: 'accept' }
  | { t: 'decline' }
  | { t: 'leaveQueue' }
  | { t: 'ping' };

export type MMServerMsg =
  | { t: 'queued'; waiting: number }
  | { t: 'match'; seats: MatchSeat[]; you: number; msLeft: number }
  | { t: 'matchReady'; code: string; ticket: string }
  | { t: 'matchFailed'; requeued: boolean; message: string; reason?: 'kayit'; /** Misafirin maç hakkı bitti (misafir.ts); yoksa kayıt baştan şart. */ misafir?: GuestView }
  /** İstenen masa bu hesaba kilitli (masa.ts); sıraya alınmadı. Ek masa (EkMasaId) da gelebilir; yalnız onu isteyen istemciye gider. Eski istemci yalnız `message`ı gösterir. */
  | { t: 'matchFailed'; requeued: false; message: string; reason: 'kilit'; table: MasaId; masa: MasaView }
  | { t: 'pong' };

export interface MMClient {
  send(msg: MMServerMsg): void;
}

export interface MatchTiming {
  /** Kabul/Reddet süresi. */
  acceptMs: number;
  /** Sırada bu kadar bekleyen varsa (ve en az minHumans kişi) eksik koltuklar botla dolar. */
  botFillMs: number;
  minHumans: number;
  /** Sıra kontrolü aralığı. */
  tickMs: number;
}

export const DEFAULT_MATCH_TIMING: MatchTiming = { acceptMs: 10_000, botFillMs: 30_000, minHumans: 2, tickMs: 1000 };

/** Maç odası açar; her insan oyuncu için bir bilet döner (sırası players ile aynı). `tempo`: masada kadro oyuncusu varsa süreleri. */
export type CreateMatchRoom = (players: RoomPlayer[], pref: MatchPref, table: MasaId, tempo?: KadroTempo) => Promise<{ code: string; tickets: string[] }>;

interface Entry extends RoomPlayer {
  client: MMClient;
  /** Kapının doğruladığı hesap; yalnız SIRA_TEK açıkken. Bellekte durur, odaya ve oyunculara gitmez. */
  acct?: string;
  since: number;
  /** Boş koltukların eşleşme kadrosundan dolacağı an (ayar kapalıyken ya da bu arama seçilmediyse yok). */
  ekAt?: number;
  pref: MatchPref;
  table: MasaId;
}

interface Pending {
  pref: MatchPref;
  table: MasaId;
  entries: Entry[];
  accepted: (boolean | null)[];
  bots: number;
  /** Eşleşme kadrosundan oturanlar (yalnız varsa). */
  kadro?: { uyeler: string[]; players: (RoomPlayer & { kadro: number })[]; hazir: boolean[]; timers: ReturnType<typeof setTimeout>[]; tempo: KadroTempo };
  deadline: number;
  starting: boolean;
}

const SEATS = 4;

/** Aynı hesap başka bir yerden sıraya girince önceki aramaya gider. */
export const SIRA_BASKA_YER = 'Bu hesapla başka bir yerde maç aranıyor. Buradaki arama durdu.';

export class Matchmaker {
  queue: Entry[] = [];
  pending: Pending[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private createRoom: CreateMatchRoom,
    private timing: MatchTiming = DEFAULT_MATCH_TIMING,
    private now: () => number = () => Date.now(),
    /** Eşleşme kadrosu ayarı (kadroAyar.ts); null: kapalı. */
    private ek: () => EslesmeEk | null = () => null,
  ) {}

  /** Kadro adlarının kullanımı; sunucu kabı kalıcı kılmak isterse okur, yükler ve değişince haber alır. */
  defter: KadroDefteri = {};
  onDefter: ((d: KadroDefteri) => void) | null = null;
  /** Kadronun görünen adları (kadroAd.ts); verilmezse ayardaki adlar olduğu gibi görünür. */
  adlar: KadroAdlari | null = null;

  /** Oda kapandı: oradaki kadro adları boşa çıkar. `sure`: oda kapanmadı ama masada bağlı kimse yok, en geç bu kadar sonra. */
  birak(oda: string, sure = 0) {
    let n = 0;
    for (const x of Object.values(this.defter)) if (x.oda === oda) {
      if (sure) x.bitis = Math.min(x.bitis ?? 0, this.now() + sure);
      else {
        delete x.oda;
        delete x.bitis;
      }
      n++;
    }
    if (n) this.onDefter?.(this.defter);
  }

  /** Bu arama kadrodan dolacaksa anı; değilse undefined. */
  private ekZamani(table: MasaId): number | undefined {
    const ek = this.ek();
    if (!ek || !ek.masalar.includes(table) || secureRand() >= ek.oran) return undefined;
    return this.now() + ek.bekle[0] + (ek.bekle[1] - ek.bekle[0]) * secureRand();
  }

  /** Hesabın önceki araması biter, yenisi geçerli olur: kopup dönen oyuncu eski bağlantısına takılmaz. Kurulmakta olan maça dokunulmaz. */
  private tekYer(acct: string) {
    const eski = [...this.queue, ...this.pending.flatMap((p) => (p.starting ? [] : p.entries))].filter((e) => e.acct === acct);
    for (const { client } of eski) {
      this.remove(client);
      client.send({ t: 'matchFailed', requeued: false, message: SIRA_BASKA_YER });
    }
  }

  /** `guest`: kapının doğruladığı, hakkından sayılacak misafir hesabı · `acct`: sırada tek yeri olacak hesap (QueueGate) · `seri`: hesabın galibiyet serisi. */
  handle(client: MMClient, msg: MMClientMsg, guest?: string, acct?: string, seri?: SeriView) {
    switch (msg.t) {
      case 'ping':
        client.send({ t: 'pong' });
        return;
      case 'queue': {
        if (this.find(client)) return;
        if (acct) this.tekYer(acct);
        this.queue.push({ client, since: this.now(), pref: cleanPref(msg.pref), table: cleanTable(msg.table), ...cleanPlayer(msg), guest, acct, seri, ekAt: this.ekZamani(cleanTable(msg.table)) });
        if (this.ek()?.masalar.includes(cleanTable(msg.table))) void this.adlar?.denetle();
        this.broadcastQueue();
        this.tick();
        this.ensureTimer();
        return;
      }
      case 'leaveQueue':
        this.remove(client);
        return;
      case 'accept':
      case 'decline': {
        const p = this.pending.find((x) => x.entries.some((e) => e.client === client));
        if (!p || p.starting) return;
        const i = p.entries.findIndex((e) => e.client === client);
        if (msg.t === 'decline') return this.fail(p, i, 'Biri maçı reddetti, sıraya geri döndün.');
        if (p.accepted[i]) return; // yinelenen kabulde gereksiz yayın yapılmaz
        p.accepted[i] = true;
        this.sendMatch(p);
        this.baslat(p);
        return;
      }
    }
  }

  /** Bağlantı koptu: sıradan çıkar; maç sorusundaysa reddetmiş sayılır. */
  disconnect(client: MMClient) {
    this.remove(client);
  }

  /** Sıradaki bir kişiyi çıkarır (kendi isteği ya da kopma). */
  private remove(client: MMClient) {
    const qi = this.queue.findIndex((e) => e.client === client);
    if (qi >= 0) {
      this.queue.splice(qi, 1);
      this.broadcastQueue();
    }
    const p = this.pending.find((x) => x.entries.some((e) => e.client === client));
    if (p && !p.starting) this.fail(p, p.entries.findIndex((e) => e.client === client), 'Bir oyuncu ayrıldı, sıraya geri döndün.');
    this.stopTimerIfIdle();
  }

  private find(client: MMClient): boolean {
    return this.queue.some((e) => e.client === client) || this.pending.some((p) => p.entries.some((e) => e.client === client));
  }

  /** Sırayı kontrol et: maç kur, süresi dolan soruları kapat. */
  tick() {
    const now = this.now();
    for (const p of [...this.pending]) {
      if (!p.starting && now >= p.deadline) {
        const late = p.accepted.findIndex((a) => a !== true);
        this.fail(p, late, 'Herkes zamanında kabul etmedi, sıraya geri döndün.', true);
      }
    }
    // her maç türü kendi sırasında eşleşir
    for (const pref of MATCH_PREFS) for (const { id: table } of TUM_MASALAR) {
      const take = (n: number) => {
        const out: Entry[] = [];
        for (const e of this.queue) if (e.pref === pref && e.table === table && out.length < n) out.push(e);
        this.queue = this.queue.filter((e) => !out.includes(e));
        return out;
      };
      while (this.queue.filter((e) => e.pref === pref && e.table === table).length >= SEATS) this.propose(take(SEATS), 0);
      const same = this.queue.filter((e) => e.pref === pref && e.table === table);
      const eski = same.length >= this.timing.minHumans && now - same[0].since >= this.timing.botFillMs;
      const kadro = same.length && (eski || same.some((e) => e.ekAt !== undefined && now >= e.ekAt)) ? this.kadroAl(same, table) : null;
      if (kadro) this.propose(take(same.length), 0, kadro);
      else if (eski) {
        const got = take(same.length);
        this.propose(got, SEATS - got.length);
      }
    }
    this.stopTimerIfIdle();
  }

  /** Boş koltuklar için kadro oyuncuları; ayar kapalıysa, masa listede değilse ya da boşta yeterli ad yoksa null. */
  private kadroAl(entries: readonly Entry[], table: MasaId): Pending['kadro'] | null {
    const ek = this.ek();
    if (!ek || !ek.masalar.includes(table)) return null;
    const now = this.now();
    const uyeler = kadroSec(ek, this.defter, SEATS - entries.length, entries.map((e) => e.name), now, secureRand, this.adlar);
    if (!uyeler) return null;
    for (const u of uyeler) this.defter[u.ad] = { son: now, bitis: now + KADRO_TUTMA_MS };
    this.onDefter?.(this.defter);
    return { uyeler: uyeler.map((u) => u.ad), players: uyeler.map((u) => kadroOyuncusu({ ...u, ad: this.adlar?.ad(u) ?? u.ad, asil: u.ad }, ek.artis, now)), hazir: uyeler.map(() => false), timers: [], tempo: ek.tempo };
  }

  /** Kadro oyuncuları "maç bulundu"da farklı anlarda hazır olur; kabul süresini aşmaz. */
  private kadroHazirla(p: Pending) {
    const k = p.kadro;
    const ek = this.ek();
    if (!k) return;
    k.timers = k.players.map((_, i) =>
      setTimeout(() => {
        if (!this.pending.includes(p) || p.starting) return;
        k.hazir[i] = true;
        this.sendMatch(p);
        this.baslat(p);
      }, Math.min(kadroSure(ek?.hazir ?? [0, 0], 1, 0.5, secureRand), this.timing.acceptMs * 0.8)),
    );
  }

  private kadroBirak(p: Pending) {
    if (!p.kadro) return;
    p.kadro.timers.forEach(clearTimeout);
    for (const ad of p.kadro.uyeler) if (this.defter[ad]) this.defter[ad] = { son: this.defter[ad].son };
    this.onDefter?.(this.defter);
  }

  /** Herkes kabul ettiyse maçı kurar. */
  private baslat(p: Pending) {
    if (!p.starting && p.accepted.every((a) => a) && (p.kadro?.hazir.every(Boolean) ?? true)) void this.launch(p);
  }

  private propose(entries: Entry[], bots: number, kadro?: NonNullable<Pending['kadro']>) {
    const p: Pending = { pref: entries[0].pref, table: entries[0].table, entries, accepted: entries.map(() => null), bots, deadline: this.now() + this.timing.acceptMs, starting: false, ...(kadro ? { kadro } : {}) };
    this.pending.push(p);
    this.sendMatch(p);
    this.kadroHazirla(p);
    this.broadcastQueue();
  }

  private sendMatch(p: Pending) {
    const seats: MatchSeat[] = [
      ...p.entries.map((e, i) => ({ name: e.name, avatar: e.avatar, color: e.color, accepted: p.accepted[i], ...seriAlan(e.seri) })),
      ...(p.kadro?.players ?? []).map((k, i) => ({ name: k.name, avatar: k.avatar, color: k.color, accepted: p.kadro!.hazir[i] || null, ...seriAlan(k.seri) })),
      ...Array.from({ length: p.bots }, () => ({ name: 'Bot', avatar: '🤖', accepted: true, bot: true })),
    ];
    const msLeft = Math.max(0, p.deadline - this.now());
    p.entries.forEach((e, you) => e.client.send({ t: 'match', seats, you, msLeft }));
  }

  /**
   * Maç sorusu başarısız: `who` (reddeden / cevap vermeyen) sıradan çıkar. Zaman aşımında
   * kabul etmeyen herkes çıkar. Kabul edenler sıranın başına döner (bekleme süreleri korunur).
   */
  private fail(p: Pending, who: number, message: string, timeout = false) {
    this.pending = this.pending.filter((x) => x !== p);
    this.kadroBirak(p);
    const back: Entry[] = [];
    p.entries.forEach((e, i) => {
      const out = timeout ? p.accepted[i] !== true : i === who;
      if (out) e.client.send({ t: 'matchFailed', requeued: false, message: timeout ? 'Süre doldu, sıradan çıktın.' : 'Maçı reddettin.' });
      else {
        back.push(p.kadro ? { ...e, ekAt: this.ekZamani(p.table) } : e);
        e.client.send({ t: 'matchFailed', requeued: true, message });
      }
    });
    this.queue.unshift(...back);
    this.broadcastQueue();
    this.ensureTimer();
  }

  private async launch(p: Pending) {
    p.starting = true;
    try {
      const { code, tickets } = await this.createRoom(
        [...p.entries.map(({ name, avatar, color, card, guest }) => ({ name, avatar, color, card, ...(guest ? { guest } : {}) })), ...(p.kadro?.players ?? [])],
        p.pref,
        p.table,
        ...(p.kadro ? [p.kadro.tempo] : []),
      );
      if (p.kadro) {
        for (const ad of p.kadro.uyeler) if (this.defter[ad]) this.defter[ad].oda = code;
        this.onDefter?.(this.defter);
      }
      p.entries.forEach((e, i) => e.client.send({ t: 'matchReady', code, ticket: tickets[i] }));
    } catch {
      this.kadroBirak(p);
      p.entries.forEach((e) => e.client.send({ t: 'matchFailed', requeued: true, message: 'Masa kurulamadı, sıraya geri döndün.' }));
      this.queue.unshift(...p.entries);
    }
    this.pending = this.pending.filter((x) => x !== p);
    this.broadcastQueue();
  }

  private broadcastQueue() {
    // her oyuncuya kendi maç türünün sırasındaki kişi sayısı
    for (const e of this.queue) e.client.send({ t: 'queued', waiting: this.queue.filter((x) => x.pref === e.pref && x.table === e.table).length });
  }

  private ensureTimer() {
    if (this.timer || (!this.queue.length && !this.pending.length)) return;
    this.timer = setInterval(() => this.tick(), this.timing.tickMs);
  }

  private stopTimerIfIdle() {
    if (this.timer && !this.queue.length && !this.pending.length) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const p of this.pending) p.kadro?.timers.forEach(clearTimeout);
  }
}

function cleanPlayer(m: { name?: unknown; avatar?: unknown; color?: unknown; card?: unknown }): MatchPlayer {
  const name =
    String(m.name ?? '')
      .replace(/[\u0000-\u001f<>]/g, '')
      .trim()
      .slice(0, NAME_MAX_TESTER) || 'Oyuncu'; // K8 N11: oda doğrulanmamış adı yine 16'ya keser
  const avatar = cleanAvatar(m.avatar);
  const color = typeof m.color === 'number' && Number.isInteger(m.color) && m.color >= 0 && m.color <= 0xffffff ? m.color : undefined;
  return { name, avatar, color, card: cleanCard(m.card) };
}

/** Maç odaları kısa (5 el, sıralı) oynanır: yabancılarla 15 el (~50 dk) uzun. */
export const MATCH_LENGTH = 'short' as const;
/** Maç bulunduktan sonra odaya bağlanmak için süre; gelmeyenin yerine bot oynar. */
export const MATCH_JOIN_MS = 20_000;
