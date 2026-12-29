import { reportNet } from './online';
import { MMClientMsg, MMServerMsg, MatchPlayer, MatchPref, MasaId } from '@kut/core';
import { accountToken, applyGuest, applyMasa } from '../account';
import { SERVER_URLS } from './connection';

/**
 * Maç bulma sırası bağlantısı (sunucuda /mm). Sıradayken açık kalır; maç hazır olunca
 * kapanır ve oyuncu biletle maç odasına geçer (LobbyScene). İlk bağlantı açılamazsa bir kez daha denenir.
 * Sıra sunucuda yalnız bellekte durur: açık bağlantı koparsa (ör. sunucu yeni sürüme geçti) istemci
 * kendiliğinden yeniden bağlanıp sıraya tekrar girer (Paket 0c).
 */
export type QueueEvent =
  | { kind: 'queued'; waiting: number }
  | Extract<MMServerMsg, { t: 'match' }>
  | Extract<MMServerMsg, { t: 'matchReady' }>
  | Extract<MMServerMsg, { t: 'matchFailed' }>
  /** Bağlantı koptu, sıraya yeniden giriliyor (açık maç sorusu düşer). */
  | { kind: 'reconnecting' }
  | { kind: 'closed' };

type Listener = (e: QueueEvent) => void;

const OPEN_TIMEOUT_MS = 6000;
/** Kopan sıra bağlantısı için en fazla bu kadar ardışık yeniden deneme (artan beklemeyle). */
const MAX_RETRIES = 6;

export class MatchQueue {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private urlIndex = 0;
  private ping: ReturnType<typeof setInterval> | null = null;
  /** Sıraya girildiği an (sayaç için). */
  since = 0;
  active = false;
  private me: MatchPlayer | null = null;
  /** Bu aramada bağlantı en az bir kez açıldı mı (açıldıysa kopunca yeniden denenir). */
  private everOpened = false;
  /** Açılamayan ilk bağlantıdan sonraki tek deneme yapıldı mı. */
  private ikinci = false;
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  on(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(e: QueueEvent) {
    for (const l of this.listeners) l(e);
  }

  /** Sıraya gir (bağlantıyı açar). */
  /** Aranan maç türü. */
  pref: MatchPref = 'short';

  /** Seçilen masa (giriş ücreti). */
  table: MasaId = 'caylak';

  join(me: MatchPlayer, pref: MatchPref = 'short', table: MasaId = 'caylak') {
    if (this.active) return;
    this.active = true;
    this.me = me;
    this.pref = pref;
    this.table = table;
    this.since = Date.now();
    this.everOpened = false;
    this.ikinci = false;
    this.retries = 0;
    this.open();
  }

  private open() {
    const base = SERVER_URLS[this.urlIndex] ?? SERVER_URLS[0];
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${base}/mm`);
    } catch {
      return this.fail();
    }
    this.ws = ws;
    const timeout = setTimeout(() => {
      if (ws.readyState !== WebSocket.OPEN) ws.close();
    }, OPEN_TIMEOUT_MS);
    let opened = false;
    ws.onopen = () => {
      reportNet(true);
      opened = true;
      this.everOpened = true;
      this.retries = 0;
      clearTimeout(timeout);
      // misafir hesap da anahtarını gönderir: sunucu masa kilidine ve misafirin maç hakkına oradan bakar
      const acc = accountToken();
      this.send({ t: 'queue', ...this.me!, pref: this.pref, table: this.table, ...(acc ? { acc } : {}) });
      this.ping = setInterval(() => this.send({ t: 'ping' }), 20_000);
    };
    ws.onmessage = (e) => {
      let m: MMServerMsg;
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.t === 'queued') this.emit({ kind: 'queued', waiting: m.waiting });
      else if (m.t === 'match' || m.t === 'matchReady') this.emit(m);
      else if (m.t === 'matchFailed') {
        if (m.reason === 'kilit') applyMasa(m.masa); // sayılar ekrandan yeni: kilit kartı da düzelsin
        if (m.reason === 'kayit' && m.misafir) applyGuest(m.misafir);
        this.emit(m);
        if (!m.requeued) this.stop();
      }
    };
    ws.onclose = () => {
      clearTimeout(timeout);
      if (this.ping) clearInterval(this.ping);
      this.ping = null;
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.active) return;
      // açılamadıysa hemen bir kez daha (birden çok adres varsa sıradakinde)
      if (!opened && !this.everOpened && !this.ikinci) {
        this.ikinci = true;
        this.urlIndex = (this.urlIndex + 1) % SERVER_URLS.length;
        this.open();
        return;
      }
      // açık bağlantı koptu (sunucu yeniden başladı vb.): bekleyip yeniden bağlan, sıraya tekrar gir
      if (this.everOpened && this.retries < MAX_RETRIES) {
        if (opened) this.emit({ kind: 'reconnecting' });
        const delay = Math.min(8000, 500 * 2 ** this.retries++);
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          if (this.active && !this.ws) this.open();
        }, delay);
        return;
      }
      this.fail();
    };
  }

  private fail() {
    this.active = false;
    this.emit({ kind: 'closed' });
  }

  private send(m: MMClientMsg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  accept() {
    this.send({ t: 'accept' });
  }

  decline() {
    this.send({ t: 'decline' });
  }

  /** Sıradan çık (bağlantı kapanır). */
  stop() {
    this.active = false;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.send({ t: 'leaveQueue' });
    const ws = this.ws;
    this.ws = null;
    if (this.ping) clearInterval(this.ping);
    this.ping = null;
    try {
      ws?.close();
    } catch {
      /* zaten kapalı */
    }
  }
}

/** Uygulama boyunca tek sıra (menü sahnesi yeniden açılsa da sürer). */
export const matchQueue = new MatchQueue();
