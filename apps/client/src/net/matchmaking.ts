import { MMClientMsg, MMServerMsg, MatchPref, TableId } from '@kut/core';
import { SERVER_URLS } from './connection';

/**
 * Maç bulma sırası bağlantısı (sunucuda /mm). Sıradayken açık kalır; maç hazır olunca
 * kapanır ve oyuncu biletle maç odasına geçer (LobbyScene). Asıl adres açılamazsa yedeğe geçer.
 */
export type QueueEvent =
  | { kind: 'queued'; waiting: number }
  | Extract<MMServerMsg, { t: 'match' }>
  | Extract<MMServerMsg, { t: 'matchReady' }>
  | Extract<MMServerMsg, { t: 'matchFailed' }>
  | { kind: 'closed' };

type Listener = (e: QueueEvent) => void;

const OPEN_TIMEOUT_MS = 6000;

export class MatchQueue {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private urlIndex = 0;
  private ping: ReturnType<typeof setInterval> | null = null;
  /** Sıraya girildiği an (sayaç için). */
  since = 0;
  active = false;
  private me: { name: string; avatar?: string; color?: number } | null = null;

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
  table: TableId = 'caylak';

  join(me: { name: string; avatar?: string; color?: number }, pref: MatchPref = 'short', table: TableId = 'caylak') {
    if (this.active) return;
    this.active = true;
    this.me = me;
    this.pref = pref;
    this.table = table;
    this.since = Date.now();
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
      opened = true;
      clearTimeout(timeout);
      this.send({ t: 'queue', ...this.me!, pref: this.pref, table: this.table });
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
      // açılamadıysa sıradaki adresi dene; açık bağlantı koptuysa sıradan düşülür
      if (!opened && this.urlIndex + 1 < SERVER_URLS.length) {
        this.urlIndex++;
        this.open();
      } else this.fail();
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
