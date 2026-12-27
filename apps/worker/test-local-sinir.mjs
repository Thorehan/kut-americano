// Yalnız yerel (workerd): genel istek sınırı (core/genelSinir.ts). test-yukseltme.mjs uydurma, küçük değerlerle koşar.
// acik: sınırı aşan geri çevrilir · izle: aynı istekler, hiçbiri geri çevrilmez (izleme kipi ve bozuk ayar)
import { readFileSync } from 'node:fs';
const [, , BASE, ADIM] = process.argv;
const KES = ADIM === 'acik';
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const dur = (ms) => new Promise((r) => setTimeout(r, ms));
const { a } = JSON.parse(readFileSync(process.env.HESAPLAR, 'utf8'));
const bagla = (yol) =>
  new Promise((r) => {
    const ws = new WebSocket(BASE.replace('http', 'ws') + yol);
    const gelen = [];
    ws.onmessage = (e) => gelen.push(JSON.parse(String(e.data)));
    ws.onopen = () => r({ ws, gelen });
    ws.onerror = () => r(null);
  });

const hesap = [];
for (let i = 0; i < 4; i++) hesap.push((await fetch(`${BASE}/v1/account`, { method: 'POST' })).status);
ok(hesap.join() === (KES ? '201,201,429,429' : '201,201,201,201'), 'yeni hesap', hesap);

const oda = await bagla('/ws?new=1');
oda.ws.send(JSON.stringify({ t: 'create', name: 'Deneme', mode: 'solo', ruleOrder: 'classic', card: { level: 1, badges: 0, games: 0, wins: 0 } }));
for (let i = 0; i < 12; i++) oda.ws.send(JSON.stringify({ t: 'ping' }));
for (let i = 0; i < 50 && oda.gelen.filter((m) => m.t === 'pong').length < (KES ? 4 : 12); i++) await dur(100);
await dur(400);
const pong = oda.gelen.filter((m) => m.t === 'pong').length;
ok(oda.gelen.some((m) => m.t === 'joined') && pong === (KES ? 4 : 12), 'tek bağlantının iletileri', pong);
ok(oda.ws.readyState === 1, 'fazla ileti bağlantıyı koparmaz');

const mm = await bagla('/mm');
const es = await bagla('/presence');
const dort = await bagla('/ws?new=1');
ok(!!mm && !!es && !!dort === !KES, 'bağlantı sayısı (üç yol ortak)', [!!mm, !!es, !!dort]);
for (const x of [oda, mm, es, dort]) x?.ws.close();

const r = [];
for (let i = 0; i < 30; i++) r.push(await fetch(`${BASE}/v1/profile?posta=0`, { headers: { authorization: `Bearer ${a.token}`, origin: 'http://localhost:5173' } }));
const kod = r.map((x) => x.status);
ok(kod[0] === 200 && kod.at(-1) === (KES ? 429 : 200) && kod.every((s) => s === 200 || s === 429), 'hesap istekleri', kod);
const son = await r.at(-1).json();
ok(!!r.at(-1).headers.get('access-control-allow-origin') && (KES ? typeof son.error === 'string' && Object.keys(son).length === 1 : son.name === a.name), 'yanıt tarayıcıda okunur, sayı taşımaz', son.error);
const on = await fetch(`${BASE}/v1/profile`, { method: 'OPTIONS' });
ok(on.status === 204 && (await fetch(`${BASE}/v1/surum`)).status === 200, 'ön denetim ve sürüm yanıtı sayılmaz');
console.log(`${iyi} geçti, ${bad} hata`);
process.exit(bad ? 1 : 0);
