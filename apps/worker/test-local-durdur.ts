// Elle çalıştırılır, yalnız yerel (workerd). Online oyunu durdurma uçtan uca; sunucu oyun durmuşken yeniden başlatılır.
// Üç adım, her birinden önce sunucu aynı geçici dizinle yeniden başlar (apps/worker içinde):
//   npx wrangler dev -c ../../wrangler.jsonc --local --port <kapı> --var "ALLOWED_ORIGINS:" --var "OWNER_IDS:<kimlik>" --persist-to <geçici dizin>
//   npx tsx apps/worker/test-local-durdur.ts <kapı> hesap <dosya>    → yerel hesap açar, kimliği yazar (OWNER_IDS için)
//   npx tsx apps/worker/test-local-durdur.ts <kapı> durdur <dosya>   → oda, oylama, yapımcı durdurması
//   npx tsx apps/worker/test-local-durdur.ts <kapı> surdur <dosya>   → yeniden başlayan sunucuda duran oda sürer
// Gizli değer kullanmaz; geçici dosya (yerel jetonlar) iş bitince silinmelidir.
import { readFileSync, writeFileSync } from 'node:fs';
import { Action, CAP_PAUSE, ClientMsg, Game, PAUSE_MAX_MS, READY_COUNTDOWN_MS, ServerMsg, decideBotAction } from '@kut/core';

const [PORT, STEP, FILE] = process.argv.slice(2);
type St = Extract<ServerMsg, { t: 'state' }>;
const CAPS = [CAP_PAUSE];
let bad = 0;
const ok = (cond: boolean, label: string, extra = '') => {
  console.log(`${cond ? 'OK  ' : 'HATA'} ${label}${extra ? ' · ' + extra : ''}`);
  if (!cond) bad++;
};
class C {
  msgs: ServerMsg[] = [];
  private play = false;
  private constructor(private ws: WebSocket) {
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data)) as ServerMsg;
      this.msgs.push(m);
      if (this.play && m.t === 'state' && !m.pause) this.move(m);
    };
  }
  static open(query: string) {
    return new Promise<C>((res, rej) => {
      const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws?${query}`);
      const c = new C(ws);
      ws.onopen = () => res(c);
      ws.onerror = () => rej(new Error('bağlanılamadı: ' + query));
    });
  }
  /** Bot mantığıyla oynamayı açar / kapatır. */
  auto(on: boolean) {
    this.play = on;
    if (on && !this.st.pause) this.move(this.st);
  }
  private move(m: St) {
    const s = m.view;
    if (!((s.phase === 'claim' && s.claim!.queue[0] === 0) || ((s.phase === 'draw' || s.phase === 'action') && s.current === 0))) return;
    const action: Action = decideBotAction(Game.fromState(s), 0);
    setTimeout(() => this.send({ t: 'act', action }), 1);
  }
  send(m: ClientMsg) {
    this.ws.send(JSON.stringify(m));
  }
  get st() {
    return this.msgs.filter((m): m is St => m.t === 'state').at(-1)!;
  }
  async until(cond: (c: C) => boolean, what: string, ms = 20_000) {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 20))) if (cond(this)) return;
    throw new Error('beklenen olmadı: ' + what);
  }
}
const got = (t: ServerMsg['t']) => (c: C) => c.msgs.some((m) => m.t === t);
const errs = (c: C) => c.msgs.flatMap((m) => (m.t === 'error' ? [m.message] : []));
const joined = (c: C) => c.msgs.find((m) => m.t === 'joined') as Extract<ServerMsg, { t: 'joined' }>;

if (STEP === 'hesap') {
  const r = (await (await fetch(`http://127.0.0.1:${PORT}/v1/account`, { method: 'POST' })).json()) as { token: string };
  writeFileSync(FILE, JSON.stringify({ acc: r.token }));
  writeFileSync(FILE + '.id', r.token.split('.')[0]);
  const caps = ((await (await fetch(`http://127.0.0.1:${PORT}/v1/surum`)).json()) as { protokol: string[] }).protokol;
  ok(caps.includes(CAP_PAUSE), 'sürüm ucu durdurma desteğini bildiriyor', caps.join(', '));
} else if (STEP === 'durdur') {
  const { acc } = JSON.parse(readFileSync(FILE, 'utf8')) as { acc: string };
  const a = await C.open('new=1');
  a.send({ t: 'create', name: 'Ali', mode: 'team', ruleOrder: 'classic', caps: CAPS });
  await a.until(got('joined'), 'oda');
  const code = joined(a).code;
  a.send({ t: 'tester', token: acc });
  await a.until((c) => c.msgs.some((m) => m.t === 'lobby' && m.lobby.seats[0].owner === true), 'yapımcı doğrulaması');
  const b = await C.open('code=' + code);
  b.send({ t: 'join', code, name: 'Banu', caps: CAPS });
  const e = await C.open('code=' + code);
  e.send({ t: 'join', code, name: 'Eski' });
  await Promise.all([b, e].map((c) => c.until(got('joined'), 'katılma')));
  a.send({ t: 'start' });
  await Promise.all([a, b, e].map((c) => c.until(got('state'), 'oyun')));
  ok(a.st.pauseCan?.stop === true && b.st.pauseCan?.stop === false && e.st.pauseCan === undefined, 'haklar: yapımcı durdurur, oyuncu ister, eski istemci alanı görmez');
  b.send({ t: 'pause', op: 'stop' });
  await b.until((c) => errs(c).length > 0, 'ret');
  ok(!b.st.pause, 'yetkisiz durdurma reddedildi', errs(b).at(-1));
  b.send({ t: 'pause', op: 'ask' });
  await a.until((c) => !!c.st.pauseVote, 'oylama');
  ok(a.st.pauseVote!.need === 2 && !a.st.pause, 'oylama açıldı, oyun sürüyor', 'gereken 2');
  a.send({ t: 'pause', op: 'yes' });
  await b.until((c) => !!c.st.pause, 'durma');
  ok(b.st.pause!.by === 0 && Math.abs(b.st.pause!.left! - PAUSE_MAX_MS) < 1000, 'oylamayla durdu', `kalan ${b.st.pause!.left} ms`);
  e.send({ t: 'act', action: { type: 'drawDeck' } });
  await e.until((c) => errs(c).length > 0, 'eski istemci reddi');
  ok(errs(e).at(-1) === 'Oyun durduruldu.', 'eski istemcinin hamlesi reddedildi');
  const t0 = Date.now();
  a.send({ t: 'pause', op: 'ready' });
  b.send({ t: 'pause', op: 'ready' });
  await b.until((c) => !c.st.pause, 'erken başlama');
  ok(Math.abs(Date.now() - t0 - READY_COUNTDOWN_MS) < 800, 'herkes hazır: 3-2-1 ile başladı', `${Date.now() - t0} ms`);
  const d0 = a.st.view.deck.length;
  for (const c of [a, b, e]) c.auto(true);
  await a.until((c) => c.st.view.deck.length < d0 - 3, 'birkaç hamle', 60_000);
  for (const c of [a, b, e]) c.auto(false);
  // Sıra bağlı bir insana gelsin: donan süre onun süresi. turnLeft'e bakılmaz: hamleden sonraki yayın süre
  // kurulmadan gider, kimse oynamazsa alan gelmez. Yoldaki hamle sırayı değiştirmesin diye kısa bekleme.
  await new Promise((r) => setTimeout(r, 300));
  await a.until(({ st: { view: v } }) => (v.phase === 'draw' || v.phase === 'action') && !v.players[v.current].isBot, 'insan sırası', 60_000);
  a.send({ t: 'pause', op: 'stop' });
  await b.until((c) => !!c.st.pause, 'yapımcı durdurması');
  ok(b.st.pause!.staff && b.st.pause!.left === undefined && b.st.pause!.turn! > 0, 'yapımcı süresiz durdurdu, insanın süresi dondu', `donan sıra ${b.st.pause!.turn} ms`);
  const v = b.st.view;
  writeFileSync(FILE, JSON.stringify({ acc, code, ta: joined(a).token, tb: joined(b).token, turn: b.st.pause!.turn, view: JSON.stringify([v.phase, v.current, v.deck.length, v.melds, v.players.map((p) => [p.hand.length, p.discards])]) }));
  await new Promise((r) => setTimeout(r, 500)); // kaydın yazılması
} else {
  const f = JSON.parse(readFileSync(FILE, 'utf8')) as { code: string; ta: string; tb: string; turn?: number; view: string };
  const b = await C.open('code=' + f.code);
  b.send({ t: 'rejoin', code: f.code, token: f.tb, caps: CAPS });
  await b.until(got('state'), 'dönüş');
  const v = b.st.view;
  ok(!!b.st.pause?.staff && b.st.pause.turn === f.turn, 'sunucu yeniden başladı: oda hâlâ durmuş, donan süre aynı', `${f.turn} ms`);
  ok(JSON.stringify([v.phase, v.current, v.deck.length, v.melds, v.players.map((p) => [p.hand.length, p.discards])]) === f.view, 'masa aynı');
  ok((b.st.pause?.left ?? 0) > 100_000, 'yapımcı yokken 2 dakika bekleniyor', `${b.st.pause?.left} ms`);
  ok(b.st.pauseCan?.team === 1 && b.st.pauseCan.round, 'kullanılan haklar korunmuş');
  const a = await C.open('code=' + f.code);
  a.send({ t: 'rejoin', code: f.code, token: f.ta, caps: CAPS });
  await b.until((c) => !!c.st.pause && c.st.pause.left === undefined, 'yapımcı döndü');
  ok(true, 'yapımcı dönünce durma yeniden süresiz');
  a.send({ t: 'pause', op: 'go' });
  await b.until((c) => !c.st.pause, 'başlama');
  ok(true, 'yapımcı başlattı: oyun sürüyor');
  const mark = (c: C) => JSON.stringify([c.st.view.phase, c.st.view.current, c.st.view.deck.length, c.st.view.roundIndex]);
  const seen = new Set([mark(b)]);
  for (const c of [a, b]) c.auto(true);
  await b.until((c) => seen.add(mark(c)).size > 6, 'oyunun ilerlemesi', 90_000);
  ok(true, 'hamleler ilerliyor', [...seen].join(' → '));
}
console.log(bad ? `${bad} HATA` : 'hepsi geçti');
process.exit(bad ? 1 : 0);
