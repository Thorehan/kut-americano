// Yalnız yerel (workerd): Küt Pass'in ücretli yolu ve ücretli eşya denetimi. test-yukseltme.mjs koşar; hepsi aynı --persist-to ile.
// Aşamalar: yaz (önceki sürüm) · bak (UCRETLI_PASS yok) · test (YEREL_KOD ister) · acik · dur
import { readFileSync, writeFileSync } from 'node:fs';
const [, , BASE, step, file] = process.argv;
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const call = async (m, p, t, b) => {
  const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) }, ...(b !== undefined ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json().catch(() => ({})) };
};
const oku = (x) => call('GET', '/v1/profile?posta=0', x.token);
const al = (x, lane, tier) => call('POST', '/v1/pass/claim', x.token, { lane, tier });
const arac = (x, op) => call('POST', '/v1/pass/test', x.token, { op });
const USTUN = 'rack-kis-ustun';
const profile = { name: 'Deneme', kp: 12, ownedThemes: ['felt-gece', USTUN], rackTheme: USTUN };
const temiz = { ...profile, ownedThemes: ['felt-gece'], rackTheme: 'rack-ceviz' };
const ayni = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const bekle = async (c) => {
  for (let i = 0; i < 300 && !c(); i++) await new Promise((r) => setTimeout(r, 20));
};
const oyunlar = async (x) => {
  for (let i = 0; i < 60 && ((await oku(x)).b.pass?.tier ?? 0) < 15; i++) await fetch(`${BASE}/__yerel/gameDone?id=${x.id}&hands=15&place=1&okeys=2`);
};
/** Gerçek odada kendi kartındaki ıstaka: oda kurulur, hesap doğrulanır, oyun başlar. */
async function masada(x) {
  const ws = new WebSocket(`${BASE.replace('http', 'ws')}/ws?new=1`);
  const gelen = [];
  ws.onmessage = (e) => gelen.push(JSON.parse(String(e.data)));
  await new Promise((r, h) => ((ws.onopen = r), (ws.onerror = h)));
  ws.send(JSON.stringify({ t: 'create', name: 'Deneme', mode: 'solo', ruleOrder: 'classic', card: { level: 1, badges: 0, games: 0, wins: 0, rack: USTUN } }));
  await bekle(() => gelen.some((m) => m.t === 'joined'));
  ws.send(JSON.stringify({ t: 'tester', token: x.token }));
  await new Promise((r) => setTimeout(r, 500));
  ws.send(JSON.stringify({ t: 'start' }));
  await bekle(() => gelen.some((m) => m.t === 'state'));
  const son = gelen.filter((m) => m.t === 'state').at(-1);
  ws.close();
  return son ? (son.view.players[0].card?.rack ?? 'yok') : 'oyun başlamadı';
}

if (step === 'yaz') {
  const make = async () => {
    const a = (await call('POST', '/v1/account')).b;
    return { id: a.id, token: a.token, iyi: (await call('PUT', '/v1/profile', a.token, { profile, baseRev: 0 })).s === 200 };
  };
  const d = { e: await make(), t: await make() };
  ok(d.e.iyi && d.t.iyi, 'önceki sürüm profilleri yazar');
  writeFileSync(file, JSON.stringify(d));
} else {
  const d = JSON.parse(readFileSync(file, 'utf8'));
  const c = (await call('GET', '/v1/surum')).b.protokol;
  const r = await oku(d.e);
  ok(r.s === 200, 'eski hesap açılır', r.b);
  if (step === 'bak') {
    ok(!c.includes('ucretliPass') && !('paid' in r.b.pass) && ayni(r.b.profile, profile), 'kapalı: duyuru, alan ve denetim yok', r.b);
    ok((await arac(d.e, 'ver')).s === 404 && (await al(d.e, 'paid', 3)).s === 403, 'kapalı: uç yok, ödül alınmaz');
    ok(!c.includes('ilkOdul') && !('ilk' in r.b) && (await call('POST', '/v1/ilk/al', d.e.token, {})).s === 404, 'ilk oyuncu ödülü kapalı: alan ve uç yok');
    ok((await masada(d.e)) === USTUN, 'kapalı: kart olduğu gibi');
  } else if (step === 'test') {
    ok(!c.includes('ucretliPass') && !('paid' in r.b.pass) && (await arac(d.e, 'ver')).s === 404, 'sıradan hesap hiçbir şey görmez', r.b);
    ok(ayni(r.b.profile, temiz), 'hakkı olmayan eşya okurken düşer', r.b.profile);
    ok((await masada(d.e)) === 'yok', 'hakkı olmayan eşya masada görünmez');
    ok((await call('POST', '/v1/redeem', d.t.token, { code: process.env.YEREL_KOD })).b.reward?.tester === true, 'test oyuncusu girişi');
    ok((await arac(d.t, 'ver')).b.pass?.paid?.sahip === true, 'test aracı yolu verir');
    await oyunlar(d.t);
    const iki = await Promise.all([al(d.t, 'paid', 3), al(d.t, 'paid', 3), al(d.t, 'free', 3)]);
    ok(iki.every((x) => x.s === 200) && iki.filter((x) => !x.b.already).length === 2, 'aynı anda ücretli iki kez + ücretsiz: ikisi de birer kez', iki);
    const v = (await oku(d.t)).b.pass;
    ok(ayni([v.claimed, v.paid.claimed, v.items], [[3], [3], ['tile-kis-ustun']]), 'iki yolun listeleri ayrı', v);
    ok((await al(d.t, 'paid', 1)).s === 409, 'içeriği olmayan kademe alınmaz');
  } else if (step === 'acik') {
    ok(c.includes('ucretliPass') && r.b.pass.paid?.sahip === false, 'açık: duyurulur, yol görünür', r.b.pass);
    ok((await al(d.e, 'paid', 3)).s === 403 && (await arac(d.e, 'ver')).s === 403, 'sıradan hesap yolu kendine veremez');
    const w = await call('PUT', '/v1/profile', d.e.token, { profile, baseRev: r.b.rev });
    ok(w.s === 200 && ayni((await oku(d.e)).b.profile, temiz), 'hakkı olmayan eşya yazılamaz');
    ok((await masada(d.t)) === USTUN, 'hakkı olanın eşyası masada görünür');
  } else if (step === 'dur') {
    ok(!('paid' in r.b.pass) && (await oku(d.t)).b.pass.paid?.sahip === true, 'dur: yalnız kaydı olan görür');
    ok((await al(d.t, 'paid', 9)).s === 200, 'dur: sahibi ödülünü alır');
    const g = (await arac(d.t, 'geri')).b.pass;
    ok(g.paid.sahip === false && !g.items.some((i) => i.endsWith('-ustun')) && ayni(g.claimed, [3]), 'geri alınca ücretli eşya kalkar, ücretsiz yol durur', g);
  } else ok(false, 'bilinmeyen aşama');
}
console.log(`${iyi} geçti, ${bad} hata`);
process.exitCode = bad ? 1 : 0;
