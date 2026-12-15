// Elle çalıştırılır, yalnız yerel (workerd). §82 Faz 2: özel elli oda uçtan uca.
//   1) apps/worker içinde: npx wrangler dev -c ../../wrangler.jsonc --local --port <kapı> --var "ALLOWED_ORIGINS:" --persist-to <geçici dizin>
//      (köken listesi yalnız YERELDE boşaltılır: Node soketi Origin yollamaz; köken taklit edilmez)
//   2) depo kökünde:      npx tsx apps/worker/test-local-ozel-el.ts ws://127.0.0.1:<kapı>
// Hesap açmaz, gizli değer kullanmaz. Özel elli oda kurar, eski istemci (caps yok) benzetimini dener,
// iki yeni istemciyle (ikisi de bot mantığıyla oynar) tek özel ellik oyunu sonuna kadar oynatır.
import { Action, CAP_CUSTOM, CUSTOM_BASE, ClientMsg, CustomContract, Game, ServerMsg, decideBotAction } from '@kut/core';

const BASE = process.argv[2] ?? 'ws://127.0.0.1:8787';
const OZEL: CustomContract = { reqs: [{ kind: 'cift', size: 2 }, { kind: 'cift', size: 2 }, { kind: 'kut', size: 3 }] };
const CAPS = [CAP_CUSTOM];
const out: string[] = [];
let bad = 0;
const ok = (cond: boolean, label: string, extra = '') => {
  out.push(`${cond ? 'OK  ' : 'HATA'} ${label}${extra ? ' · ' + extra : ''}`);
  if (!cond) bad++;
};

class C {
  msgs: ServerMsg[] = [];
  onMsg?: (m: ServerMsg) => void;
  private waiters: { pred: (m: ServerMsg) => boolean; res: (m: ServerMsg) => void }[] = [];
  private constructor(private ws: WebSocket) {
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data)) as ServerMsg;
      this.msgs.push(m);
      this.onMsg?.(m);
      this.waiters = this.waiters.filter((w) => (w.pred(m) ? (w.res(m), false) : true));
    };
  }
  static open(query: string) {
    return new Promise<C>((res, rej) => {
      const ws = new WebSocket(`${BASE}/ws?${query}`);
      const c = new C(ws);
      ws.onopen = () => res(c);
      ws.onerror = () => rej(new Error('bağlanılamadı: ' + query));
    });
  }
  send(m: ClientMsg | Record<string, unknown>) {
    this.ws.send(JSON.stringify(m));
  }
  wait<T extends ServerMsg['t']>(t: T, pred: (m: Extract<ServerMsg, { t: T }>) => boolean = () => true, ms = 15_000) {
    type M = Extract<ServerMsg, { t: T }>;
    const p = (m: ServerMsg) => m.t === t && pred(m as M);
    const found = this.msgs.find(p);
    if (found) return Promise.resolve(found as M);
    return new Promise<M>((res, rej) => {
      const timer = setTimeout(() => rej(new Error('beklenen mesaj gelmedi: ' + t)), ms);
      this.waiters.push({ pred: p, res: (m) => (clearTimeout(timer), res(m as M)) });
    });
  }
  close() {
    this.ws.close();
  }
}
const errorOf = async (c: C) => (await c.wait('error')).message;

// 1) caps bildirmeyen istemci özel elli oda kuramaz; geçersiz tanım reddedilir
const k1 = await C.open('new=1');
k1.send({ t: 'create', name: 'Eski', mode: 'solo', ruleOrder: 'classic', rules: [CUSTOM_BASE], custom: [OZEL] });
ok(/özel el/.test(await errorOf(k1)), 'caps yok: özel elli oda kurulamaz');
const k2 = await C.open('new=1');
k2.send({ t: 'create', name: 'Bozuk', mode: 'solo', ruleOrder: 'classic', custom: [{ reqs: [{ kind: 'kut', size: 9 }] }], caps: CAPS });
ok(/geçersiz/.test(await errorOf(k2)), 'geçersiz tanım: oda kurulamaz');

// 2) yeni istemci kurar; lobi tanımı yankılar
const a = await C.open('new=1');
a.send({ t: 'create', name: 'Ali', mode: 'solo', ruleOrder: 'classic', rules: [CUSTOM_BASE], custom: [OZEL], caps: CAPS });
const joined = await a.wait('joined');
const lobby = (await a.wait('lobby', (m) => !!m.lobby.custom)).lobby;
ok(JSON.stringify(lobby.custom) === JSON.stringify([OZEL]), 'lobi özel el tanımını yankılar');
ok(JSON.stringify(lobby.picked) === JSON.stringify([CUSTOM_BASE]), 'seçili eller 100 numarasını taşır', JSON.stringify(lobby.picked));
const code = joined.code;

// 3) eski istemci katılamaz; yenisi girer; eski istemci jetonla da dönemez
const eski = await C.open('code=' + code);
eski.send({ t: 'join', code, name: 'Eski' });
ok(/özel el/.test(await errorOf(eski)), 'caps yok: odaya katılamaz');
const b = await C.open('code=' + code);
b.send({ t: 'join', code, name: 'Banu', caps: CAPS });
const jb = await b.wait('joined');
ok(jb.seat === 1, 'caps var: odaya girer', 'koltuk ' + jb.seat);
const donen = await C.open('code=' + code);
donen.send({ t: 'rejoin', code, token: jb.token });
ok(/özel el/.test(await errorOf(donen)), 'caps yok: jetonla geri dönemez');
// (geri dönme denemesi Banu'nun bağlantısını düşürmemeli)
b.send({ t: 'ping' });
await b.wait('pong');
ok(true, 'reddedilen geri dönüş oturan oyuncuyu düşürmedi');

// 4) tek özel ellik oyun sonuna kadar (iki insan + iki bot; insanlar bot mantığıyla oynar)
let acts = 0;
for (const c of [a, b]) {
  c.onMsg = (m) => {
    if (m.t !== 'state') return;
    const s = m.view;
    const mine = (s.phase === 'claim' && s.claim!.queue[0] === 0) || ((s.phase === 'draw' || s.phase === 'action') && s.current === 0);
    if (!mine) return;
    const action: Action = decideBotAction(Game.fromState(s), 0);
    acts++;
    setTimeout(() => c.send({ t: 'act', action }), 1);
  };
}
a.send({ t: 'start' });
const first = await a.wait('state');
ok(JSON.stringify(first.view.contractOrder) === JSON.stringify([CUSTOM_BASE]), 'oyun özel elle kuruldu', JSON.stringify(first.view.contractOrder));
ok(JSON.stringify(first.view.customContracts) === JSON.stringify([OZEL]), 'görünüm tanımı taşıyor');
const end = await a.wait('state', (m) => m.view.phase === 'gameOver', 240_000);
ok(end.view.history.length === 1, 'oyun bitti: 1 el oynandı', `hamle ${acts}`);
ok(end.view.history[0].custom === true, 'el sonucu "özel" işaretli');
const opened = end.view.melds.length;
out.push(`BİLGİ el sonunda masadaki per sayısı: ${opened}; puanlar: ${end.view.players.map((p) => p.score).join(' / ')}`);
const endB = await b.wait('state', (m) => m.view.phase === 'gameOver');
ok(endB.view.players[3].score === end.view.players[0].score, 'iki oyuncu aynı puanları görüyor');

for (const c of [k1, k2, a, eski, b, donen]) c.close();
console.log(out.join('\n'));
console.log(bad ? `${bad} HATA` : 'hepsi geçti');
process.exit(bad ? 1 : 0);
