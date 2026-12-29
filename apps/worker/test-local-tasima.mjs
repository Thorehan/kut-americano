// Elle çalıştırılır, yalnız yerel (workerd). Misafir hesabını oyunun başka adresine taşıma, gerçek Durable Object deposunda.
//   depo kökünde: wrangler dev -c wrangler.jsonc --local --port <kapı> --persist-to <geçici dizin> --var ALLOWED_ORIGINS: [--var ADRES_TASIMA:1]
//   sonra:        node apps/worker/test-local-tasima.mjs http://127.0.0.1:<kapı> [kapali]
const BASE = process.argv[2] ?? 'http://127.0.0.1:8787';
let bad = 0;
const ok = (c, l) => (console.log((c ? 'OK   ' : 'HATA ') + l), c || bad++);
const call = async (m, p, t, b) => {
  const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) }, ...(b ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json().catch(() => ({})) };
};
const eski = (await call('POST', '/v1/account')).b.token;
const caps = (await call('GET', '/v1/surum')).b.protokol;
await call('PUT', '/v1/profile', eski, { profile: { xp: 5 }, baseRev: 0 });
if (process.argv[3] === 'kapali') {
  ok(!caps.includes('adresTasima'), 'sürümde iz yok');
  for (const op of ['bas', 'bilgi', 'bitir']) ok((await call('POST', `/v1/tasi/${op}`, eski, { code: 'x' })).s === 404, `${op}: 404`);
} else {
  ok(caps.includes('adresTasima'), 'sürüm: adresTasima var');
  const anahtar = 'Y'.repeat(40);
  const { code } = (await call('POST', '/v1/tasi/bas', eski, {})).b;
  ok((await call('POST', '/v1/tasi/bilgi', null, { code })).b.level === 1, 'onay bilgisi geldi');
  ok((await call('POST', '/v1/tasi/bilgi', null, { code: 'x' })).b.reason === 'bitti', 'bozuk kod: bitti');
  // aynı anda iki kez: ikisi de aynı yanıtı alır
  const [a, b] = await Promise.all([1, 2].map(() => call('POST', '/v1/tasi/bitir', null, { code, anahtar })));
  ok(a.s === 200 && b.s === 200 && a.b.id === b.b.id, 'aynı anda iki istek: aynı sonuç');
  ok((await call('GET', '/v1/profile', eski)).s === 200, 'yeni anahtar kullanılmadan eski sayfa açık');
  const yeni = `${a.b.id}.${anahtar}`;
  ok((await call('GET', '/v1/profile', yeni)).b.profile?.xp === 5, 'yeni anahtar: ilerleme aynen');
  ok((await call('GET', '/v1/profile', eski)).b.reason === 'tasindi', 'eski anahtar: tasindi');
  ok((await call('POST', '/v1/tasi/bas', eski, {})).b.reason === 'tasindi', 'eski sayfa yeniden kod alamaz');
  // iki farklı anahtar aynı anda: yalnız biri
  const k2 = (await call('POST', '/v1/tasi/bas', yeni, {})).b.code;
  const iki = await Promise.all(['A', 'B'].map((x) => call('POST', '/v1/tasi/bitir', null, { code: k2, anahtar: x.repeat(40) })));
  ok(iki.filter((x) => x.s === 200).length === 1, 'iki ayrı anahtar: yalnız biri geçer');
}
console.log(bad ? `${bad} HATA` : 'hepsi geçti');
process.exit(bad ? 1 : 0);
