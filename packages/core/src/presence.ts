/**
 * Çevrimiçi durum ve çağrılar (§54 K8 Faz A). Taşıma bağımsız: Worker'da tek PresenceDO
 * (Hibernation API; her bağlantının durumu bağlantı ekinde, bellekte değil), yerelde Node `ws`.
 *
 * - İstemci uygulama görünürken tek bağlantı açar, ilk mesaj `hello` (jeton). Sunucu jetonu hesap
 *   kaydında bir kez doğrular; bağlantı ekine hesap kimliği, arkadaşlar (kimlik + ortak ref) ve
 *   ayarlar yazılır. Depoya yazma yok.
 * - Çevrimiçi = o hesabın açık bir bağlantısı var. Arkadaşlara yalnız ref ile bildirilir.
 * - Çağrı: yalnız arkadaşa, alıcı çevrimiçiyse ve "Çağrı alma" kapalıysa. Kalıcı değil (bilerek);
 *   oyundaki alıcı kartı oyun bitince görür (istemci bekletir, süresi dolmuşsa göstermez).
 * - Canlı tutma: `{"t":"ping"}` → `{"t":"pong"}`; Worker'da otomatik yanıtla (nesneyi uyandırmaz).
 */
import type { HazirNotice } from './hazirmesaj';
import type { PresenceInfo, PublicCard, RequestNotice } from './social';

export type Where = 'menu' | 'room' | 'game';
const WHERES: Where[] = ['menu', 'room', 'game'];

export const INVITE_TTL_MS = 10 * 60_000;
export const INVITE_SAME_FRIEND_MS = 2 * 60_000;
export const INVITES_PER_HOUR = 30;
/** Aynı kişinin yeni isteği bu süre içinde kart açmaz, yalnız listeye düşer. */
export const REQUEST_QUIET_MS = 10 * 60_000;
export const PRESENCE_PING = '{"t":"ping"}';
export const PRESENCE_PONG = '{"t":"pong"}';

/** Çağrıda görünen oda özeti (istemcinin söylediği; temizlenir). */
export interface InviteRoom {
  code: string;
  mode: 'solo' | 'team';
  length: 'full' | 'short';
  /** Odadaki gerçek oyuncu sayısı (1–4). */
  n: number;
}

export type PresenceClientMsg =
  /** again: ulaşmamış olabilecek çağrılar yeniden gönderilsin (istemci kapattığı çağrıyı kendi eler). */
  | { t: 'hello'; token: string; where?: Where; card?: unknown; again?: 1 }
  | { t: 'where'; where: Where }
  | { t: 'refresh' }
  | { t: 'invite'; ref: string; room: InviteRoom }
  | { t: 'ping' };

export type PresenceServerMsg =
  | { t: 'ready'; online: { ref: string; where: Where; card: PublicCard | null }[] }
  | { t: 'status'; ref: string; where: Where | null; card?: PublicCard | null }
  | { t: 'invite'; ref: string; card: PublicCard | null; room: InviteRoom; exp: number }
  | { t: 'inviteResult'; ref: string; ok: boolean; reason?: 'offline' | 'off' | 'rate' | 'notFriend' }
  /** Arkadaşlık isteği geldi (kayıt listede hazır). quiet: kart gösterilmesin, yalnız liste yenilensin. */
  | ({ t: 'friendRequest'; quiet?: 1 } & RequestNotice)
  /** Arkadaştan hazır mesaj (kayda yazıldı; eski istemci yok sayar). */
  | ({ t: 'hazirMesaj' } & HazirNotice)
  | { t: 'error'; message: string; fatal?: boolean }
  | { t: 'pong' };

/** Bağlantı eki (Worker'da serializeAttachment; en çok 16 KB — 100 arkadaş ≈ 4 KB). */
export interface PresenceAtt extends PresenceInfo {
  where: Where;
  /** Gönderdiğim çağrılar: son bir saatin anları ve arkadaş başına son an. */
  sentAt: number[];
  lastTo: Record<string, number>;
  /** Şu anki odama süren çağrılarım (alıcının ref'i → oda, bitiş); odadan çıkınca silinir. */
  open?: Record<string, { room: InviteRoom; exp: number }>;
  /** Bana kart olarak gösterilen son istekler (gönderen → an). */
  asked?: Record<string, number>;
}

export interface PresenceSocket {
  att(): PresenceAtt | null;
  setAtt(a: PresenceAtt): void;
  send(m: PresenceServerMsg): void;
  close(code?: number, reason?: string): void;
}

export interface PresenceDeps {
  /** Açık bütün bağlantılar. */
  sockets(): Iterable<PresenceSocket>;
  /** Jeton → hesap bilgisi (geçersizse null). `card` gelirse hesaba yazılır. */
  hello(token: string, card: unknown): Promise<PresenceInfo | null>;
  /** Kimliği belli hesabın güncel bilgisi (arkadaş listesi değişince). */
  info(id: string): Promise<PresenceInfo | null>;
  now?: () => number;
}

export function cleanInviteRoom(r: unknown): InviteRoom | null {
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>;
  const code = typeof o.code === 'string' ? o.code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) : '';
  if (code.length < 4) return null;
  const n = typeof o.n === 'number' && Number.isFinite(o.n) ? Math.max(1, Math.min(4, Math.floor(o.n))) : 1;
  return { code, mode: o.mode === 'team' ? 'team' : 'solo', length: o.length === 'full' ? 'full' : 'short', n };
}

export class PresenceHub {
  /**
   * Çağrı sınırları hesaba bağlı: bağlantı kapanıp yeniden açılınca ya da ikinci cihazdan sıfırlanmaz.
   * Bellekte tutulur (Worker'da nesne uyanıkken); ayrıca her bağlantının ekinde (uykuda da kalır).
   */
  private limits = new Map<string, { sentAt: number[]; lastTo: Record<string, number> }>();

  constructor(private deps: PresenceDeps) {}

  /** Hesabın çağrı geçmişi: bellek + açık bağlantılarının ekleri birleşik (en sıkı olan). */
  private limitsOf(id: string, now: number) {
    const sentAt = new Set<number>(this.limits.get(id)?.sentAt ?? []);
    const lastTo: Record<string, number> = { ...this.limits.get(id)?.lastTo };
    for (const s of this.socketsOf(id)) {
      const a = s.att()!;
      for (const t of a.sentAt) sentAt.add(t);
      for (const [r, t] of Object.entries(a.lastTo)) lastTo[r] = Math.max(lastTo[r] ?? 0, t);
    }
    return {
      sentAt: [...sentAt].filter((t) => now - t < 3_600_000).sort((x, y) => x - y),
      lastTo: Object.fromEntries(Object.entries(lastTo).filter(([, t]) => now - t < INVITE_SAME_FRIEND_MS)),
    };
  }

  private now() {
    return this.deps.now?.() ?? Date.now();
  }

  /** Bu hesabın açık bağlantıları. */
  private socketsOf(id: string): PresenceSocket[] {
    const out: PresenceSocket[] = [];
    for (const s of this.deps.sockets()) if (s.att()?.id === id) out.push(s);
    return out;
  }

  /** Görünür (gizli değil) bağlantısı varsa yeri; yoksa null. */
  private whereOf(id: string): { where: Where; card: PublicCard | null } | null {
    let best: PresenceAtt | null = null;
    for (const s of this.socketsOf(id)) {
      const a = s.att()!;
      if (a.hidden) return null;
      // birden çok cihaz: oyun > oda > menü
      if (!best || WHERES.indexOf(a.where) > WHERES.indexOf(best.where)) best = a;
    }
    return best ? { where: best.where, card: best.card } : null;
  }

  /** Arkadaşlarıma (açık bağlantılarına) benim durumumu bildir. */
  private announce(me: PresenceAtt) {
    const st = this.whereOf(me.id);
    for (const f of me.friends)
      for (const s of this.socketsOf(f.id)) s.send({ t: 'status', ref: f.ref, where: st?.where ?? null, card: st ? me.card : undefined });
  }

  /**
   * Arkadaşlarımın açık bağlantıları beni tanısın: arkadaşlık onlar bağlıyken, ben bağlı değilken kurulmuş
   * olabilir (kabul, davet bağlantısı). Yoksa beni çevrimiçi görür ama çağrısı "arkadaş değil" diye döner.
   */
  private linkFriends(me: PresenceInfo) {
    for (const { id, ref } of me.friends)
      for (const s of this.socketsOf(id)) {
        const a = s.att()!;
        if (!a.friends.some((f) => f.id === me.id)) s.setAtt({ ...a, friends: [...a.friends, { id: me.id, ref }] });
      }
  }

  /** Bağlantım ölüyken gönderilmiş çağrılar (sunucu bunu fark edemez, "gitti" der): yeniden bağlanınca iletilir. */
  private resend(sock: PresenceSocket, me: PresenceInfo) {
    const now = this.now();
    for (const { id, ref } of me.friends)
      for (const s of this.socketsOf(id)) {
        const a = s.att()!;
        const o = a.open?.[ref];
        if (o && o.exp > now && a.friends.some((f) => f.id === me.id)) sock.send({ t: 'invite', ref, card: a.card, room: o.room, exp: o.exp });
      }
  }

  private onlineFor(me: PresenceAtt) {
    const online: { ref: string; where: Where; card: PublicCard | null }[] = [];
    for (const f of me.friends) {
      const st = this.whereOf(f.id);
      if (st) online.push({ ref: f.ref, where: st.where, card: st.card });
    }
    return online;
  }

  async message(sock: PresenceSocket, raw: string): Promise<void> {
    let msg: PresenceClientMsg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'ping') return sock.send({ t: 'pong' });
    const att = sock.att();
    if (msg.t === 'hello') {
      const info = await this.deps.hello(String(msg.token ?? ''), msg.card).catch(() => null);
      if (!info) {
        sock.send({ t: 'error', message: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.', fatal: true });
        sock.close(4001, 'auth');
        return;
      }
      const where = WHERES.includes(msg.where as Where) ? (msg.where as Where) : 'menu';
      const next: PresenceAtt = { ...info, where, sentAt: att?.sentAt ?? [], lastTo: att?.lastTo ?? {}, ...(att?.asked ? { asked: att.asked } : {}) };
      sock.setAtt(next);
      // hesabın öbür bağlantıları da güncel listeyi taşısın (eski listeyle kalan bağlantı çağrıyı geri çevirmesin)
      for (const s of this.socketsOf(next.id)) if (s !== sock) s.setAtt({ ...s.att()!, ...info });
      this.linkFriends(next);
      sock.send({ t: 'ready', online: this.onlineFor(next) });
      this.announce(next);
      if (msg.again === 1 && !next.noInvites) this.resend(sock, next);
      return;
    }
    if (!att) {
      sock.close(4001, 'auth');
      return;
    }
    switch (msg.t) {
      case 'where': {
        if (!WHERES.includes(msg.where)) return;
        if (msg.where === att.where) return;
        const next = { ...att, where: msg.where, open: undefined };
        sock.setAtt(next);
        this.announce(next);
        return;
      }
      case 'refresh': {
        // arkadaş listesi / ayarlar değişti: bilgiyi yenile; yeni ve çıkan arkadaşların bağlantıları da güncellenir
        const info = await this.deps.info(att.id).catch(() => null);
        if (!info) return;
        const before = new Map(att.friends.map((f) => [f.id, f.ref]));
        const next: PresenceAtt = { ...att, ...info };
        for (const s of this.socketsOf(att.id)) s.setAtt({ ...s.att()!, ...info });
        const after = new Map(next.friends.map((f) => [f.id, f.ref]));
        this.linkFriends(next);
        for (const [id] of before)
          if (!after.has(id))
            for (const s of this.socketsOf(id)) {
              const a = s.att()!;
              s.setAtt({ ...a, friends: a.friends.filter((f) => f.id !== att.id) });
            }
        sock.send({ t: 'ready', online: this.onlineFor(next) });
        this.announce(next);
        // çıkarılan arkadaşa artık görünmem
        for (const [id, ref] of before) if (!after.has(id)) for (const s of this.socketsOf(id)) s.send({ t: 'status', ref, where: null });
        return;
      }
      case 'invite': {
        const ref = String(msg.ref ?? '');
        const room = cleanInviteRoom(msg.room);
        const f = att.friends.find((x) => x.ref === ref);
        if (!f || !room) return sock.send({ t: 'inviteResult', ref, ok: false, reason: 'notFriend' });
        const now = this.now();
        const { sentAt, lastTo } = this.limitsOf(att.id, now);
        if (sentAt.length >= INVITES_PER_HOUR || now - (lastTo[ref] ?? 0) < INVITE_SAME_FRIEND_MS)
          return sock.send({ t: 'inviteResult', ref, ok: false, reason: 'rate' });
        const targets = this.socketsOf(f.id);
        if (!targets.length) return sock.send({ t: 'inviteResult', ref, ok: false, reason: 'offline' });
        const tAtt = targets[0].att()!;
        // alıcı beni engellemiş / arkadaşlıktan çıkarmışsa ya da çağrı almıyorsa: gönderene yalnız "olmadı"
        if (!tAtt.friends.some((x) => x.id === att.id)) return sock.send({ t: 'inviteResult', ref, ok: false, reason: 'notFriend' });
        if (tAtt.noInvites) return sock.send({ t: 'inviteResult', ref, ok: false, reason: 'off' });
        lastTo[ref] = now;
        sentAt.push(now);
        const exp = now + INVITE_TTL_MS;
        const live = Object.entries(att.open ?? {}).filter(([, o]) => o.exp > now);
        sock.setAtt({ ...att, sentAt, lastTo, open: { ...Object.fromEntries(live), [ref]: { room, exp } } });
        this.limits.set(att.id, { sentAt, lastTo });
        // bellek sınırsız büyümesin: saati dolmuş kayıtlar atılır
        if (this.limits.size > 2000)
          for (const [id, l] of this.limits) if (!l.sentAt.some((t) => now - t < 3_600_000)) this.limits.delete(id);
        for (const t of targets) t.send({ t: 'invite', ref, card: att.card, room, exp });
        sock.send({ t: 'inviteResult', ref, ok: true });
        return;
      }
    }
  }

  /**
   * `from` hesabının isteği `to` hesabının listesine yazıldı: açık bütün bağlantılarına bildir. Bağlı değilse
   * bir şey yapılmaz (istek listede bekler). İletiye gönderenin hesap kimliği yazılmaz.
   */
  request(to: string, from: string, n: RequestNotice) {
    const now = this.now();
    const socks = this.socketsOf(to);
    const quiet = socks.some((s) => now - (s.att()!.asked?.[from] ?? -Infinity) < REQUEST_QUIET_MS);
    for (const s of socks) {
      if (!quiet) {
        const a = s.att()!;
        const live = Object.entries(a.asked ?? {}).filter(([, t]) => now - t < REQUEST_QUIET_MS);
        s.setAtt({ ...a, asked: Object.fromEntries([...live.slice(-19), [from, now]]) });
      }
      s.send({ t: 'friendRequest', ref: n.ref, at: n.at, card: n.card, ...(n.owner ? { owner: true } : {}), ...(quiet ? { quiet: 1 } : {}) });
    }
  }

  /** Hazır mesaj `to` hesabının kaydına yazıldı: açık bağlantılarına bildir. */
  hazir(to: string, n: HazirNotice) {
    for (const s of this.socketsOf(to)) s.send({ t: 'hazirMesaj', ref: n.ref, m: n.m, at: n.at });
  }

  /**
   * Hesabın oturumları değişti (çıkış / yeni parola): bütün bağlantıları kapanır. Geçerli oturumlu
   * cihazlar kendiliğinden yeniden bağlanır; kapatılmış oturumun `hello`su reddedilir.
   */
  kick(id: string) {
    for (const s of this.socketsOf(id)) s.close(4002, 'resync');
  }

  /** Bağlantı kapandı: o hesabın başka bağlantısı yoksa arkadaşlara çevrimdışı. */
  close(sock: PresenceSocket, remaining: Iterable<PresenceSocket> = this.deps.sockets()) {
    const att = sock.att();
    if (!att) return;
    for (const s of remaining) if (s !== sock && s.att()?.id === att.id) return this.announceVia(att, remaining, sock);
    for (const f of att.friends) for (const s of remaining) if (s !== sock && s.att()?.id === f.id) s.send({ t: 'status', ref: f.ref, where: null });
  }

  /** Başka cihaz açık kaldı: güncel yeri bildir (kapanan bağlantı hariç). */
  private announceVia(att: PresenceAtt, all: Iterable<PresenceSocket>, gone: PresenceSocket) {
    const rest = [...all].filter((s) => s !== gone);
    const sub = new PresenceHub({ ...this.deps, sockets: () => rest });
    sub.announce(att);
  }
}
