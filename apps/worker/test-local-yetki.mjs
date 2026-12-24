// Yalnız yerel (workerd): süren oyunu izleme ve oda listesi yalnız yapımcı hesabında. test-yukseltme.mjs koşar;
// hesaplar önceki sürümün yazdıklarıdır (a: yapımcı, b: test oyuncusu).
import { readFileSync } from 'node:fs';
const [, , BASE] = process.argv;
const { YEREL_KOD, YEREL_SIFRE, HESAPLAR } = process.env;
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const call = async (p, t, b = {}) => {
  const r = await fetch(BASE + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify(b) });
  return { s: r.status, b: await r.json().catch(() => ({})) };
};
const bekle = async (c) => {
  for (let i = 0; i < 100 && !c(); i++) await new Promise((r) => setTimeout(r, 100));
};
const baglan = async (yol, ilk) => {
  const ws = new WebSocket(`${BASE.replace('http', 'ws')}/ws?${yol}`);
  const gelen = [];
  ws.onmessage = (e) => gelen.push(JSON.parse(String(e.data)));
  await new Promise((r, h) => ((ws.onopen = r), (ws.onerror = h)));
  ws.send(JSON.stringify(ilk));
  await bekle(() => gelen.length);
  return { ws, gelen };
};
const { a, b } = JSON.parse(readFileSync(HESAPLAR, 'utf8'));
const c = (await call('/v1/account')).b;
for (const x of [a, b]) await call('/v1/redeem', x.token, { code: YEREL_KOD });

const kurucu = await baglan('new=1', { t: 'create', name: 'Deneme', mode: 'solo', ruleOrder: 'classic', card: { level: 1, badges: 0, games: 0, wins: 0 } });
await bekle(() => kurucu.gelen.some((m) => m.code));
const code = kurucu.gelen.find((m) => m.code)?.code;
kurucu.ws.send(JSON.stringify({ t: 'start' }));
await bekle(() => kurucu.gelen.some((m) => m.t === 'state'));
ok(kurucu.gelen.some((m) => m.t === 'state'), 'oyun başladı');
const izle = async (t) => {
  const { ws, gelen } = await baglan(`code=${code}`, { t: 'spectate', code, token: t, pass: YEREL_SIFRE });
  ws.close();
  return gelen.map((m) => (m.t === 'error' ? m.message : m.t));
};
const RET = 'Bunu yapma yetkin yok.';
const y = await izle(a.token);
ok(y.includes('spectate'), 'yapımcı izler', y);
for (const [ad, x] of [['test oyuncusu', b], ['sıradan hesap', c]]) {
  const g = await izle(x.token);
  ok(g.length === 1 && g[0] === RET, `${ad} izleyemez`, g);
}
const liste = (x, pass = YEREL_SIFRE) => call('/v1/rooms', x.token, { pass });
ok((await liste(a)).b.rooms?.some((r) => r.code === code), 'yapımcıda liste dolu');
const t = await liste(b);
ok(t.s === 200 && t.b.rooms?.length === 0, 'test oyuncusunda şifre geçer, liste boş', t);
ok((await liste(b, 'yanlis')).s === 403 && (await liste(c)).s === 403, 'yanlış şifre ve sıradan hesap 403');
kurucu.ws.close();
console.log(`${iyi} geçti, ${bad} hata`);
process.exit(bad ? 1 : 0);
