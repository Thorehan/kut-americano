import { ClientMsg, KAPANIS_TASINDI, ServerMsg } from '@kut/core';
import { reportNet } from './online';

/** Yayındaki oyun sunucusu (Cloudflare Worker + Durable Objects), kendi alan adımızda. Yedek adres yok. */
export const PROD_SERVER_URL = 'wss://api.kuralokey.com';

/** Bağlantı bu sürede açılmazsa (engelli/askıda ağ) sıradaki adres denenir. */
const OPEN_TIMEOUT_MS = 6000;

/**
 * Sunucu adresi önceliği:
 * 1. VITE_SERVER_URL (derleme sırasında verilirse)
 * 2. Yerelde (localhost / aynı ağdaki IP) ws://<adres>:2567 — Node geliştirme sunucusu
 * 3. Diğer her yerde (GitHub Pages vb.) yayındaki Cloudflare sunucusu
 */
function resolveServerUrls(): string[] {
  const env = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (env) return [env];
  const h = location.hostname;
  const local = h === 'localhost' || h === '127.0.0.1' || /^(\d{1,3}\.){3}\d{1,3}$/.test(h) || h.endsWith('.local');
  return local ? [`ws://${h}:2567`] : [PROD_SERVER_URL];
}

/** Denenecek sunucu adresleri, sırayla (bugün tek). */
export const SERVER_URLS = resolveServerUrls();
export const SERVER_URL = SERVER_URLS[0];

export interface Session {
  code: string;
  token: string;
  /** Maç Ara odası (biletle girildi): odaya dönülemezse ana menüye gidilir. */
  mac?: true;
}

export type ConnStatus = 'idle' | 'connecting' | 'open' | 'closed';
type Listener = (m: ServerMsg) => void;
type StatusListener = (s: ConnStatus) => void;

const SESSION_KEY = 'kut-session';

/**
 * Hangi odaya bağlanılacağı adreste söylenir: Cloudflare'de her oda ayrı bir
 * Durable Object olduğu için bağlantı doğrudan o odaya yönlendirilir.
 *   new  → yeni oda (kodu sunucu üretir)
 *   code → var olan oda
 */
export type Target = { kind: 'new' } | { kind: 'code'; code: string };

/**
 * İstemci yetenekleri (§82 Faz 2): sunucu, özel el tanımlı odaya yalnız CAP_CUSTOM ('ozelEl') bildiren
 * istemciyi alır. Liste ŞİMDİLİK BOŞ: özel eli çizen ekranlar (Faz 3) gelmeden bildirilirse istemci
 * tanımadığı el numarasında bozulur. Faz 3 ekranları hazır olunca `enableClientCap(CAP_CUSTOM)` çağrılır
 * (ilk bağlantıdan önce, ör. açılışta). Gizli izleme (SpectateScene) kendi soketini açar: oradaki
 * `spectate` iletisine `caps: clientCaps()` ayrıca eklenmelidir.
 */
const CAPS = new Set<string>();
export function enableClientCap(cap: string) {
  CAPS.add(cap);
}
export function clientCaps(): string[] {
  return [...CAPS];
}

/** Yalnız odaya giriş iletilerine eklenen yetenekler: gönderildiği andaki tercih (net/hediye.ts). */
let girisCaps: () => string[] = () => [];
export function bindJoinCaps(fn: () => string[]) {
  girisCaps = fn;
}

/**
 * Giriş sistemi açıkken odaya / sıraya giriş iletileri hesap anahtarını taşır (sunucu kayıtlı mı diye bakar).
 * account.ts bağlar; kayıtsız hesapta ya da giriş sistemi kapalıyken null döner ve alan hiç gitmez.
 */
let accKey: () => string | null = () => null;
export function bindAccountKey(fn: () => string | null) {
  accKey = fn;
}
export function withAccount<T extends object>(m: T): T & { acc?: string } {
  const acc = accKey();
  return acc ? { ...m, acc } : m;
}

/** Tek WebSocket bağlantısı; kopunca kendiliğinden yeniden bağlanır ve odaya geri döner. */
export class Connection {
  private target: Target | null = null;
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private statusListeners = new Set<StatusListener>();
  private retry = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private wanted = false;
  /** Şu an kullanılan adres (SERVER_URLS içinde); açılamayan bağlantıda sıradakine geçilir. */
  private urlIndex = 0;
  private queue: ClientMsg[] = [];
  /** Son sunucu mesajının zamanı (öne gelince yoklama için). */
  private lastRx = 0;
  /** Biletle girilmek istenen Maç Ara odasının kodu. */
  private biletli: string | null = null;
  status: ConnStatus = 'idle';
  private tasindiMi = false;
  private tasindiDinleyen = new Set<() => void>();

  get available(): boolean {
    return !!SERVER_URL;
  }

  get session(): Session | null {
    try {
      const s = sessionStorage.getItem(SESSION_KEY);
      return s ? (JSON.parse(s) as Session) : null;
    } catch {
      return null;
    }
  }

  private setSession(s: Session | null) {
    try {
      if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* depolama yok */
    }
  }

  clearSession() {
    this.setSession(null);
  }

  on(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onStatus(fn: StatusListener): () => void {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }

  /**
   * Koltuk başka bağlantıya geçti (ikinci sekme, başka cihaz): burada yeniden bağlanma durdu, gönderilenler atılır.
   * Oturum kaydı durur; `geriAl()` ya da yeni bir `openRoom` / `openNew` koltuğu buraya döndürür / başka odaya geçer.
   */
  get tasindi(): boolean {
    return this.tasindiMi;
  }

  /** Koltuk başka bağlantıya geçince bir kez çağrılır (durum 'closed' olduktan sonra). */
  onTasindi(fn: () => void): () => void {
    this.tasindiDinleyen.add(fn);
    return () => this.tasindiDinleyen.delete(fn);
  }

  /** Oyuncu istedi: koltuğu bu bağlantıya geri al. Taşınma yoksa ya da oturum silindiyse false. */
  geriAl(): boolean {
    const s = this.session;
    if (!this.tasindiMi || !s) return false;
    this.openRoom(s.code);
    return true;
  }

  private setStatus(s: ConnStatus) {
    this.status = s;
    for (const l of this.statusListeners) l(s);
  }

  /** Yeni oda kurmak için bağlan. */
  openNew() {
    this.retarget({ kind: 'new' });
  }

  /** Var olan odaya (katılma / geri dönme) bağlan. */
  openRoom(code: string) {
    this.retarget({ kind: 'code', code });
  }

  private retarget(t: Target) {
    const same = this.target && JSON.stringify(this.target) === JSON.stringify(t);
    this.target = t;
    this.tasindiMi = false; // oyuncunun kendi isteği
    if (this.ws && !same) {
      // başka odaya geçiliyor: eski bağlantıyı kapat, yenisini aç
      const old = this.ws;
      this.ws = null;
      old.onclose = null;
      old.close();
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.connect();
  }

  private url(): string | null {
    if (!SERVER_URL) return null;
    const t = this.target ?? (this.session ? ({ kind: 'code', code: this.session.code } as Target) : null);
    if (!t) return null;
    const base = SERVER_URLS[this.urlIndex % SERVER_URLS.length].replace(/\/+$/, '');
    return t.kind === 'new' ? `${base}/ws?new=1` : `${base}/ws?code=${encodeURIComponent(t.code)}`;
  }

  connect() {
    if (this.tasindiMi) return;
    this.wanted = true;
    const url = this.url();
    if (!url || this.ws || Date.now() < this.downUntil) return;
    this.setStatus('connecting');
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.scheduleRetry();
      return;
    }
    this.ws = ws;
    let opened = false;
    const failover = () => {
      if (SERVER_URLS.length > 1) this.urlIndex = (this.urlIndex + 1) % SERVER_URLS.length;
    };
    // Engelli ağlarda bağlantı hata vermeden askıda kalabilir: süre dolunca kapat, yedeği dene.
    const openTimer = setTimeout(() => {
      if (opened || this.ws !== ws) return;
      ws.onclose = null;
      ws.onerror = null;
      try {
        ws.close();
      } catch {
        /* zaten kapalı */
      }
      this.ws = null;
      failover();
      this.setStatus('closed');
      if (this.wanted) this.scheduleRetry(true);
    }, OPEN_TIMEOUT_MS);
    ws.onopen = () => {
      opened = true;
      clearTimeout(openTimer);
      this.retry = 0;
      this.setStatus('open');
      const s = this.session;
      // Aynı odaya dönülüyorsa koltuğu jetonla geri al
      if (s && this.target?.kind !== 'new' && (!this.target || this.target.code === s.code)) {
        this.rawSend({ t: 'rejoin', code: s.code, token: s.token });
      }
      const q = this.queue;
      this.queue = [];
      q.forEach((m) => this.rawSend(m));
      this.pingTimer = setInterval(() => this.rawSend({ t: 'ping' }), 25_000);
    };
    ws.onmessage = (e) => {
      reportNet(true);
      this.lastRx = Date.now();
      let m: ServerMsg;
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.t === 'joined') {
        // jetonla dönüşte de 'joined' gelir: işaret eski oturumdan taşınır
        const eski = this.session;
        const mac = this.biletli === m.code || (eski?.code === m.code && eski.mac);
        this.setSession({ code: m.code, token: m.token, ...(mac ? { mac: true as const } : {}) });
        this.target = { kind: 'code', code: m.code }; // yeniden bağlanırsa aynı odaya
        // dağıtma (§34): yeni sunucu bunu bilen istemciler için dağıtmayı oynatır; K23: her zaman kendiliğinden
        this.send({ t: 'dealPref', byHand: false });
      }
      if (m.t === 'left') this.setSession(null);
      if (m.t === 'error' && m.fatal) this.setSession(null);
      for (const l of this.listeners) l(m);
    };
    ws.onclose = (e) => {
      clearTimeout(openTimer);
      if (!opened) failover();
      this.ws = null;
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = null;
      if (e?.reason === KAPANIS_TASINDI) {
        // yeniden bağlanırsa iki sekme koltuğu birbirinden alıp durur
        this.wanted = false;
        this.tasindiMi = true;
        this.queue = [];
      }
      this.setStatus('closed');
      if (this.tasindiMi) for (const l of [...this.tasindiDinleyen]) l();
      else if (this.wanted) this.scheduleRetry();
    };
    ws.onerror = () => ws.close();
  }

  /**
   * Uygulama öne gelince (mobil 'resume', K30): bağlantı yoklanır ve uzlaştırılır.
   * Soket yoksa bekleme süresi atlanıp hemen bağlanılır. Açık görünüyorsa ping gider;
   * süre içinde sunucudan hiçbir şey gelmezse soket ölü sayılıp kapatılır. Yeniden
   * bağlanınca jetonla rejoin gider, sunucu masanın güncel durumunu yeniden yollar.
   */
  resumeCheck(timeoutMs = 4000) {
    if (!this.wanted || Date.now() < this.downUntil) return;
    const ws = this.ws;
    if (!ws) {
      if (this.retryTimer) clearTimeout(this.retryTimer);
      this.retryTimer = null;
      this.retry = 0;
      this.connect();
      return;
    }
    if (ws.readyState !== WebSocket.OPEN) return;
    const t0 = Date.now();
    this.rawSend({ t: 'ping' });
    setTimeout(() => {
      if (this.ws !== ws || this.lastRx >= t0) return;
      try {
        ws.close();
      } catch {
        /* zaten kapalı */
      }
    }, timeoutMs);
  }

  private scheduleRetry(fast = false) {
    if (this.retryTimer) return;
    const delay = fast ? 200 : Math.min(8000, 800 * 2 ** this.retry++);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.connect();
    }, delay);
  }

  private rawSend(m: ClientMsg) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    if (m.t === 'join') this.biletli = m.ticket ? m.code : null;
    else if (m.t === 'create') this.biletli = null;
    // §82: odaya giriş iletileri istemci yeteneklerini taşır (liste boşken alan hiç gitmez)
    const giris = m.t === 'create' || m.t === 'join' || m.t === 'rejoin';
    const caps = giris ? [...clientCaps(), ...girisCaps()] : clientCaps();
    const out = caps.length && (giris || m.t === 'spectate') ? { ...m, caps } : m;
    this.ws.send(JSON.stringify(m.t === 'create' || m.t === 'join' ? withAccount(out) : out));
  }

  /** Bağlantı açık değilse mesaj sıraya alınır ve açılınca gönderilir. */
  send(m: ClientMsg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.rawSend(m);
    else if (!this.tasindiMi) {
      this.queue.push(m);
      this.connect();
    }
  }

  /** Test aracının bağlantı kesmesi bu ana dek sürer (§50). */
  private downUntil = 0;

  /**
   * Test aracı (§50): bağlantıyı ms boyunca koparır, sonra kendiliğinden yeniden bağlanır (koltuğa
   * jetonla dönülür). Yalnız kendi bağlantını etkiler. Açık bağlantı yoksa false.
   */
  dropForTest(ms: number): boolean {
    const ws = this.ws;
    if (!ws || !this.wanted) return false;
    this.ws = null;
    ws.onclose = null;
    ws.close();
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
    this.setStatus('closed');
    this.downUntil = Date.now() + ms;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.downUntil = 0;
      this.connect();
    }, ms);
    return true;
  }

  /** Bağlantıyı kapat (yeniden bağlanma yok). */
  close() {
    this.wanted = false;
    this.tasindiMi = false;
    this.target = null;
    this.queue = [];
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onclose = null;
      ws.close();
    }
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
    this.setStatus('closed');
  }

  /** Odadan çık ve bağlantıyı kapat. */
  leave() {
    this.rawSend({ t: 'leave' });
    this.setSession(null);
    setTimeout(() => this.close(), 150);
  }
}

export const connection = new Connection();
