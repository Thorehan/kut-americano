// Elle çalıştırılır, yalnız yerel (workerd). Misafirin online maç hakkı uçtan uca: dört misafir bir el oynar, hak düşer.
//   depo kökünde: wrangler dev -c wrangler.jsonc --local --port <kapı> --persist-to <geçici dizin> --var ALLOWED_ORIGINS: \
//                   --var AUTH_PEPPER:yerel --var MISAFIR_MAC:1 --var GOOGLE_KORU:1   (ya da --var GIRIS:1 --var DEV_MAIL:1)
//   sonra:        node apps/worker/test-local-misafir.mjs http://127.0.0.1:<kapı> [kapali]
//   kapali: MISAFIR_MAC verilmeden ya da hiçbir kayıt yolu açık değilken
const BASE = process.argv[2] ?? 'http://127.0.0.1:8787';
let bad = 0;
const ok = (c, l) => (console.log((c ? 'OK   ' : 'HATA ') + l), c || bad++);
const call = async (m, p, t) => (await fetch(BASE + p, { method: m, headers: t ? { authorization: `Bearer ${t}` } : {} })).json();
const sock = (p) =>
  new Promise((res, rej) => {
    const ws = new WebSocket(BASE.replace(/^http/, 'ws') + p);
    const got = [];
    const s = { ws, got, on: null, send: (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)) };
    s.until = async (pred, ms) => {
      for (const end = Date.now() + ms; Date.now() < end && !got.some(pred); ) await new Promise((r) => setTimeout(r, 20));
      return got.find(pred) ?? {};
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      got.push(m);
      s.on?.(m);
    };
    ws.onerror = () => rej(new Error("bağlanılamadı: " + p));
    ws.onopen = () => res(s);
  });
const first = async (path, m) => {
  const s = await sock(path);
  s.send(m);
  const r = await s.until((x) => ['queued', 'matchFailed', 'joined', 'error'].includes(x.t), 5000);
  s.ws.close();
  return r;
};
const CREATE = { t: 'create', name: 'A', mode: 'solo', ruleOrder: 'classic' };
const guest = async () => (await call('POST', '/v1/account')).token;
const caps = (await call('GET', '/v1/surum')).protokol;
if (process.argv[3] === 'kapali') {
  const p = await call('GET', '/v1/profile', await guest());
  ok(!caps.includes('misafirMac') && !('misafir' in p) && !('guestGames' in p), 'sınır yok: sürümde ve profilde iz yok');
  ok((await first('/mm', { t: 'queue', name: 'A' })).t === 'queued', 'anahtarsız misafir sıraya girer');
} else {
  ok(caps.includes('misafirMac'), 'sürüm: misafirMac var');
  const ts = await Promise.all([0, 1, 2, 3].map(guest));
  const left = async (t) => (await call('GET', '/v1/profile', t)).misafir?.left;
  ok((await left(ts[0])) === 1, 'profil: 1 hak');
  const noKey = await first('/mm', { t: 'queue', name: 'A' });
  ok(noKey.t === 'matchFailed' && !noKey.reason, 'anahtarsız istek: ' + noKey.message);
  const mm = await Promise.all(ts.map(() => sock('/mm')));
  mm.forEach((s, i) => s.send({ t: 'queue', name: `P${i}`, table: 'caylak', acc: ts[i] }));
  await Promise.all(mm.map((s) => s.until((m) => m.t === 'match', 8000)));
  mm.forEach((s) => s.send({ t: 'accept' }));
  const ready = await Promise.all(mm.map((s) => s.until((m) => m.t === 'matchReady', 8000)));
  const play = await Promise.all(ready.map(() => sock(`/ws?code=${ready[0].code}`)));
  // en yalın oyun: çek, son taşı at; isteme
  play.forEach((s, i) => {
    s.on = (m) => {
      const v = m.view;
      if (m.t !== 'state' || v.current !== 0) return;
      const hand = v.players[0].hand;
      if (v.phase === 'draw') s.send({ t: 'action', action: { type: 'drawDeck' } });
      else if (v.phase === 'claim') s.send({ t: 'action', action: { type: 'claim', want: false } });
      else if (v.phase === 'action') for (const x of [...hand].sort(() => Math.random() - 0.5).slice(0, 1)) s.send({ t: 'action', action: { type: 'discard', tileId: x.id } });
    };
    s.send({ t: 'join', code: ready[i].code, name: `P${i}`, ticket: ready[i].ticket });
  });
  await play[0].until((m) => m.t === 'state', 25_000);
  ok((await left(ts[0])) === 1, 'ilk el sürerken hak düşmez');
  const over = await play[0].until((m) => m.t === 'state' && m.view.phase === 'roundOver', 400_000);
  ok(over.t === 'state', 'ilk el bitti');
  await new Promise((r) => setTimeout(r, 500));
  ok((await Promise.all(ts.map(left))).every((n) => n === 0), 'dördünün de hakkı düştü');
  const no = await first('/mm', { t: 'queue', name: 'P0', acc: ts[0] });
  ok(no.reason === 'kayit' && no.misafir?.limit === 1 && no.misafir.left === 0, 'Maç Ara kayıt ister: ' + no.message);
  ok((await first('/ws?new=1', CREATE)).t === 'joined', 'arkadaş odası açık');
  for (const s of [...mm, ...play]) s.ws.close();
}
console.log(bad ? `${bad} HATA` : 'hepsi geçti');
process.exit(bad ? 1 : 0);
