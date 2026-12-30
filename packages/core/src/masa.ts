/**
 * Online masa kilidi. Çaylak hep açık; sonraki her masa "online seviye" VE bir önceki masada galibiyet ister.
 * Eşikler yalnız burada durur: sunucu "Maç Ara"da buradan denetler, istemci kilit kartını buradan yazar.
 *
 * - İki ölçüyü de sunucu sayar (AccountRecord.masa); yayından önceki oyunlar sayılmaz, herkes sıfırdan başlar.
 * - Sayılan oyun: eşleşmeyle kurulmuş masada, en az bir başka gerçek oyuncuyla başlayıp sonuna kadar oynanan.
 *   Botlarla oyun, arkadaş odası ve yarıda bırakılan oyun ilerletmez.
 * - Galibiyet: potu kazanmak (potu paylaşan herkes kazanmış sayılır). Üst masadaki galibiyet alt masanın koşuluna da sayılır.
 */
import { TUM_MASALAR, cleanTable, ekMasaMi, type EkMasaId, type MMClientMsg, type MMServerMsg, type MasaId, type TableId } from './match';
import { NEED_ACCOUNT } from './auth';
import type { SeriView } from './seri';
import { isPassYuzu, yuzAcik } from './yuzler';
import { GUEST_NO_ACCOUNT, GUEST_OVER, guestView } from './misafir';

export interface TableLock {
  /** Gereken online seviye (ekrandaki adı "Masa seviyesi"). */
  level: number;
  /** Bu masada ya da daha üstünde gereken galibiyet. */
  table: TableId;
  wins: number;
}

/** Masa → açılma koşulu; listede olmayan masa hep açıktır. */
export const TABLE_LOCKS: Partial<Record<MasaId, TableLock>> = {
  esnaf: { level: 5, table: 'caylak', wins: 3 },
  usta: { level: 10, table: 'esnaf', wins: 5 },
  ustabasi: { level: 13, table: 'usta', wins: 4 },
  aga: { level: 15, table: 'usta', wins: 8 },
  pasa: { level: 20, table: 'aga', wins: 10 },
};

/** Oyun sonu XP'si. İstemcideki profil seviyesiyle aynı sayılar (eşitliği apps/client/test/masaKilidi.test.ts denetler). */
export const ONLINE_XP = { place: [100, 50, 25, 10], handWon: 40, handLost: 10 } as const;

/** Bir online oyunun XP'si. `okeyXp`: okeyle bitirilen ellerin payı (okeyReward). */
export function onlineGameXp(g: { hands: number; won: number; place: number; okeyXp: number }): number {
  return (ONLINE_XP.place[g.place - 1] ?? 0) + g.won * ONLINE_XP.handWon + (g.hands - g.won) * ONLINE_XP.handLost + g.okeyXp;
}

/** Seviye n için gereken toplam XP: 0, 100, 300, 600, 1000… */
export function onlineXpForLevel(n: number): number {
  return (100 * (n - 1) * n) / 2;
}

export function onlineLevelOf(xp: number): number {
  let n = 1;
  while (onlineXpForLevel(n + 1) <= xp) n++;
  return n;
}

export interface TableCount {
  /** Biten oyun. */
  games: number;
  wins: number;
}

/** Hesap kaydındaki sayaç (yalnız sunucu yazar). */
export interface MasaData {
  xp: number;
  tables: Partial<Record<MasaId, TableCount>>;
  /** Son sayılan oyunun kimliği: aynı bildirim iki kez gelirse ikinci kez sayılmaz. */
  last?: string;
}

/** Oda → hesap: biten masa oyununun özeti. */
export interface MasaGame {
  id: string;
  table: MasaId;
  win: boolean;
  xp: number;
}

export function applyMasaGame(d: MasaData | undefined, g: MasaGame): MasaData {
  const cur = d?.tables[g.table] ?? { games: 0, wins: 0 };
  return {
    xp: Math.min(1e7, (d?.xp ?? 0) + g.xp),
    tables: { ...d?.tables, [g.table]: { games: Math.min(1e6, cur.games + 1), wins: Math.min(1e6, cur.wins + (g.win ? 1 : 0)) } },
    last: g.id,
  };
}

/** İstemciye giden sayılar (profil yanıtındaki `masa` ve kilitli masa yanıtı). */
export interface MasaView {
  xp: number;
  level: number;
  /** Ek masa yalnız orada oynanmışsa gelir; yoksa 0 sayılır (`ustGalibiyet`). */
  tables: Record<TableId, TableCount> & Partial<Record<EkMasaId, TableCount>>;
}

export function masaView(d: MasaData | undefined): MasaView {
  const xp = d?.xp ?? 0;
  return { xp, level: onlineLevelOf(xp), tables: Object.fromEntries(TUM_MASALAR.filter(({ id }) => !ekMasaMi(id) || d?.tables[id]).map(({ id }) => [id, d?.tables[id] ?? { games: 0, wins: 0 }])) as MasaView['tables'] };
}

export interface LockState {
  open: boolean;
  /** Koşullar ve bugünkü değerler; koşulsuz masada yok. */
  level?: { need: number; have: number };
  wins?: { table: TableId; need: number; have: number };
}

/** Masadaki ve daha üst masalardaki galibiyetlerin toplamı; sayacı olmayan masa 0 sayılır. */
export function ustGalibiyet(table: MasaId, v: Pick<MasaView, 'tables'>): number {
  return TUM_MASALAR.slice(TUM_MASALAR.findIndex((t) => t.id === table)).reduce((n, t) => n + (v.tables[t.id]?.wins ?? 0), 0);
}

/** Masanın kilit durumu; ekrandaki kart ve sunucudaki denetim aynı işlevi kullanır. */
export function tableLock(table: MasaId, v: MasaView): LockState {
  const l = TABLE_LOCKS[table];
  if (!l) return { open: true };
  const level = { need: l.level, have: v.level };
  const wins = { table: l.table, need: l.wins, have: ustGalibiyet(l.table, v) };
  return { open: level.have >= level.need && wins.have >= wins.need, level, wins };
}

/** Kilitli masa yanıtının yazısı: kilit kartını bilmeyen istemci bunu olduğu gibi gösterir. Yalnız eksik koşullar yazılır; koşul masasıyla arada masa varsa oradaki galibiyetin de sayıldığı söylenir. */
export function lockText(table: MasaId, v: MasaView): string {
  const name = (id: MasaId) => TUM_MASALAR.find((t) => t.id === id)!.name;
  const sira = (id: MasaId) => TUM_MASALAR.findIndex((t) => t.id === id);
  const { level, wins } = tableLock(table, v);
  const ust = !!wins && sira(table) - sira(wins.table) > 1;
  const miss = [
    ...(level && level.have < level.need ? [`masa seviyesi ${level.have}/${level.need}`] : []),
    ...(wins && wins.have < wins.need ? [`${name(wins.table)} ${ust ? 'masasında ya da üstünde galibiyet' : 'galibiyeti'} ${wins.have}/${wins.need}`] : []),
  ];
  return `${name(table)} masası kilitli: ${miss.join(' · ')} · Çaylak masasını seçebilirsin`;
}

/** Ek masalar kapatıldıysa (EK_MASA) onları hâlâ gösteren istemciye yanıt. */
export const EK_MASA_KAPALI = 'Bu masa şu an kapalı, başka bir masa seç.';

export const LOCK_CHECK_FAILED = 'Masa şu an denetlenemedi, biraz sonra yeniden dene.';

type Queue = Extract<MMClientMsg, { t: 'queue' }>;

/**
 * "Maç Ara" kapısı (bağlantı başına bir tane): giriş sistemi açıksa kayıtlı hesap, kilitli masada koşul aranır.
 * Misafir sınırı açıksa (`guests`) kayıt şartının yerine o geçer: hakkı kalan misafir de girer.
 * Pass'te kazanılan profil resmi hesapta yoksa iletiden düşer (kabul penceresinde başkaları görür); sıraya girişi engellemez.
 * Çaylak'ta bunların hiçbiri yokken hesap hiç okunmaz. Denetim sürerken gelen iletiler sırasını bekler;
 * bağlantı bu arada kapandıysa hiçbiri işlenmez. Hesap anahtarı sıraya geçmez.
 */
export class QueueGate {
  private chain: Promise<void> | null = null;

  constructor(
    private o: {
      /** Giriş sistemi açık: her masada kayıtlı hesap gerekir. */
      login: boolean;
      /** Misafirin maç hakkı (misafir.ts); 0: sınır yok. */
      guests?: number;
      /** Ek masalar açık mı (ekMasaAcik); verilmezse açık. */
      ekMasa?: boolean;
      /** Sırada hesap başına tek yer (SIRA_TEK): her masada hesap okunur. */
      tekYer?: boolean;
      /** Hesap anahtarı → kayıt durumu ve sayaçlar (tutmazsa null). */
      facts(token: string): Promise<{ id?: string; registered: boolean; masa?: MasaView; guestGames?: number; yuz?: string[]; seri?: SeriView } | null>;
      alive(): boolean;
      /** `guest`: maçı hakkından sayılacak misafir hesabı · `acct`: yalnız `tekYer` açıkken, doğrulanmış hesap · `seri`: hesap okunduysa. */
      run(m: MMClientMsg, guest?: string, acct?: string, seri?: SeriView): void;
      send(m: MMServerMsg): void;
    },
  ) {}

  receive(m: MMClientMsg): Promise<void> {
    const kapi = m.t === 'queue' && (this.o.login || !!this.o.guests || !!TABLE_LOCKS[cleanTable(m.table)]);
    const check = kapi || (m.t === 'queue' && (isPassYuzu(m.avatar) || !!this.o.tekYer));
    if (!check && !this.chain) {
      this.o.run(m);
      return Promise.resolve();
    }
    const job = (this.chain ?? Promise.resolve())
      .then(async () => {
        const go: { m: MMClientMsg; guest?: string; acct?: string; seri?: SeriView } | null = check ? await this.allowed(m as Queue, kapi) : { m };
        if (go && this.o.alive()) this.o.run(go.m, go.guest, go.acct, go.seri);
      })
      .catch((e) => console.error('mesaj hatası', e))
      .finally(() => {
        if (this.chain === job) this.chain = null;
      });
    this.chain = job;
    return job;
  }

  private async allowed(gelen: Queue, kapi: boolean): Promise<{ m: Queue; guest?: string; acct?: string; seri?: SeriView } | null> {
    let m = gelen;
    const table = cleanTable(m.table);
    if (ekMasaMi(table) && this.o.ekMasa === false) {
      if (this.o.alive()) this.o.send({ t: 'matchFailed', requeued: false, message: EK_MASA_KAPALI });
      return null;
    }
    let failed = false;
    const f = typeof m.acc === 'string' && m.acc ? await this.o.facts(m.acc).catch(() => ((failed = true), null)) : null;
    if (!this.o.alive()) return null;
    if (isPassYuzu(m.avatar) && !yuzAcik(m.avatar, f?.yuz)) m = { ...m, avatar: undefined };
    const acct = { ...(this.o.tekYer && f?.id ? { acct: f.id } : {}), ...(f?.seri ? { seri: f.seri } : {}) }; // hesap okunamadıysa arama yine sürer
    if (!kapi) return { m, ...acct };
    const no = (message: string, more: object = {}) => {
      this.o.send({ t: 'matchFailed', requeued: false, message, ...more });
      return null;
    };
    const limit = this.o.guests ?? 0;
    if (limit) {
      if (failed) return no(LOCK_CHECK_FAILED);
      if (!f) return no(GUEST_NO_ACCOUNT);
      const misafir = guestView(limit, f.guestGames);
      if (!f.registered && !misafir.left) return no(GUEST_OVER, { reason: 'kayit', misafir });
    } else if (this.o.login && !f?.registered) return no(NEED_ACCOUNT, { reason: 'kayit' });
    const go = limit && !f!.registered ? { m, guest: f!.id, ...acct } : { m, ...acct };
    if (!TABLE_LOCKS[table]) return go;
    if (failed) return no(LOCK_CHECK_FAILED);
    const masa = f?.masa ?? masaView(undefined);
    return tableLock(table, masa).open ? go : no(lockText(table, masa), { reason: 'kilit', table, masa });
  }
}
