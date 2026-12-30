// Yalnız yerel (workerd): günlük ödül sınırı (core/odulSinir.ts). test-yukseltme.mjs uydurma değerlerle koşar.
// acik: puan ve okey KP'si sınırda kesilir · kapali: aynı bildirimler, hiçbiri kesilmez (ayar yok ya da bozuk)
const [, , BASE, ADIM] = process.argv;
const KES = ADIM === 'acik';
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const { id, token } = await (await fetch(`${BASE}/v1/account`, { method: 'POST' })).json();
const oku = async () => (await fetch(`${BASE}/v1/profile?posta=0`, { headers: { authorization: `Bearer ${token}` } })).json();
const bitir = (tur, oyun, ek = '') => fetch(`${BASE}/__yerel/gameDone?id=${encodeURIComponent(id)}&hands=5&place=1&okeys=1&tur=${tur}&oyun=${oyun}${ek}`);
const puan = async () => (await oku()).pass.pts;

await bitir('oda', 'a');
const bir = await puan();
ok(bir > 0, 'bir oyunun puanı', bir);
await bitir('oda', 'a');
ok((await puan()) === (KES ? bir : 2 * bir), 'aynı kimlikli bildirim');
const once = await puan();
for (const x of 'bcd') await bitir('oda', x, `&mail=o:${x}`);
ok((await puan()) - once === (KES ? 50 - bir : 3 * bir), 'arkadaşla oyun', (await puan()) - once);
const kp = (await oku()).mail.items.map((x) => x.kp).sort((a, b) => a - b);
ok(kp.join() === (KES ? '20,50' : '50,50,50'), 'okey ödülü', kp);
const mac = await puan();
await bitir('mac', 'e');
ok((await puan()) === mac + bir, 'Maç Ara oyunu kesilmez');
for (const x of 'fghij') await bitir('bot', x);
const p = (await oku()).pass;
ok(p.pts - mac - bir === (KES ? p.botCap : 5 * bir) && p.bot === (KES ? p.botCap : 0), 'botlarla oyun', p);
console.log(`${iyi} geçti, ${bad} hata`);
process.exit(bad ? 1 : 0);
