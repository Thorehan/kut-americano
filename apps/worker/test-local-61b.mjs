// Elle çalıştırılır, yalnız yerel (workerd), §61 Faz B davet ödülü:
//   npx wrangler dev apps/worker/test-local-61b-entry.ts --local --port 8798 --persist-to <boş dizin>
//   node apps/worker/test-local-61b.mjs http://127.0.0.1:8798
// Gerçek AccountDO deposu ve RPC'leriyle: davet kaydı (arkadaşlık + bekleyen davet), ret durumları, oyun sonu
// sayacı, davet eden uygun değilken bekleme, ödülün iki tarafa yazılması, onay, kimlik/anahtar sızmaması.
const B = process.argv[2] ?? 'http://127.0.0.1:8798';
let n = 0;
const out = [];
const ok = (cond, label, extra = '') => {
  n++;
  out.push(`${cond ? 'OK  ' : 'HATA'} ${label}${extra ? ' · ' + extra : ''}`);
  if (!cond) process.exitCode = 1;
};
const seen = [];
async function api(method, path, body, tok) {
  const r = await fetch(B + path, {
    method,
    headers: { ...(tok ? { authorization: 'Bearer ' + tok } : {}), 'content-type': 'application/json', origin: 'http://localhost:5173' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  seen.push(text);
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* boş */
  }
  return { status: r.status, body: json };
}
async function account(name) {
  const a = await api('POST', '/v1/account');
  const tok = a.body.token;
  await api('PUT', '/v1/profile', { profile: { name }, baseRev: 0, card: { name, level: 2, badges: 0, games: 0, wins: 0 }, nameApi: 1 }, tok);
  return { id: a.body.id, tok };
}
const gameDone = async (u, times = 1) => {
  for (let i = 0; i < times; i++) await fetch(`${B}/__yerel/gameDone?id=${u.id}`);
};
const friends = async (u) => (await api('GET', '/v1/friends', null, u.tok)).body;
const grants = async (u) => (await api('GET', '/v1/profile', null, u.tok)).body.grants;

const kerem = await account('Kerem Yerel');
const ayse = await account('Ayşe Yerel');
const can = await account('Can Yerel');
const code = (await friends(kerem)).code;

let r = await api('POST', '/v1/referral/claim', { code: 'ZZZZZZZZ' }, ayse.tok);
ok(r.status === 404, 'geçersiz kod 404', String(r.status));
r = await api('POST', '/v1/referral/claim', { code: (await friends(can)).code }, can.tok);
ok(r.status === 400 && r.body.reason === 'self', 'kendi bağlantın 400 self');
r = await api('POST', '/v1/referral/claim', { code }, null);
ok(r.status === 401, 'jetonsuz 401');
r = await api('POST', '/v1/referral/claim', { code }, ayse.tok);
ok(r.status === 200 && r.body.state === 'joined' && r.body.name === 'Kerem Yerel' && r.body.friends === true, 'davet kaydı: joined, ad, arkadaş', JSON.stringify(r.body));
ok(r.body.kp?.you === 100 && r.body.kp?.them === 200 && r.body.need === 3, 'miktarlar 100 / 200, 3 oyun');
r = await api('POST', '/v1/referral/claim', { code }, ayse.tok);
ok(r.status === 409 && r.body.reason === 'already', 'ikinci davet 409 already');
const fa = await friends(ayse);
const fk = await friends(kerem);
ok(fa.friends.length === 1 && fa.friends[0].card.name === 'Kerem Yerel', 'gelenin listesinde davet eden');
ok(fk.friends.length === 1 && fk.friends[0].card.name === 'Ayşe Yerel', 'davet edenin listesinde gelen');
ok(fk.referral.waiting === 1 && fk.referral.month === 0 && fk.referral.left === 10 && fk.referral.eligible === false, 'davet eden: 1 bekliyor, 10 hak, henüz uygun değil', JSON.stringify(fk.referral));
ok(fa.referral.by?.name === 'Kerem Yerel' && fa.referral.by?.games === 0, 'gelen: davet eden adı, 0/3');

await gameDone(ayse, 3);
ok((await friends(ayse)).referral.by?.games === 3, 'gelen 3 online oyun (sayaç)');
ok((await grants(ayse)) === undefined && (await grants(kerem)) === undefined, 'davet eden uygun değil: ödül bekler');
ok((await friends(ayse)).referral.by?.done === undefined, 'davet kapanmadı (sonra yeniden sorulur)');
await gameDone(kerem, 3);
ok((await friends(kerem)).referral.eligible === true, 'davet eden 3 online oyun: uygun');
await gameDone(ayse, 1);
const ga = await grants(ayse);
const gk = await grants(kerem);
ok(ga?.length === 1 && ga[0].kp === 100 && ga[0].text.includes('Kerem Yerel'), 'gelene +100 bekleyen ödül', JSON.stringify(ga));
ok(gk?.length === 1 && gk[0].kp === 200 && gk[0].text.includes('Ayşe Yerel'), 'davet edene +200 bekleyen ödül', JSON.stringify(gk));
const fk2 = await friends(kerem);
ok(fk2.referral.month === 1 && fk2.referral.left === 9 && fk2.referral.waiting === 0, 'aylık sayaç 1, 9 hak, bekleyen 0');
ok((await friends(ayse)).referral.by?.done === 'paid', 'gelen: ödendi');
await gameDone(ayse, 2);
ok((await grants(kerem))?.length === 1, 'sonraki oyunlar yeniden ödemez');
r = await api('POST', '/v1/referral/ack', { ids: [ga[0].id] }, ayse.tok);
ok(r.status === 200, 'onay 200');
ok((await grants(ayse)) === undefined, 'onaylanan ödül bir daha gelmez');
await api('POST', '/v1/referral/ack', { ids: [gk[0].id] }, kerem.tok);
ok((await grants(kerem)) === undefined, 'davet edenin ödülü de onaylandı');

// eski istemcinin gördüğü alanlar yerinde
const fc = await friends(can);
ok(typeof fc.code === 'string' && Array.isArray(fc.friends) && typeof fc.byName === 'boolean' && fc.referral?.by === undefined, 'arkadaş listesi eski alanlarıyla');

const all = seen.join('\n');
// anahtar yalnız POST /v1/account yanıtında (kendi jetonun) bulunur
const others0 = seen.filter((t) => !t.includes('"token"'));
ok(![kerem, ayse, can].some((u) => others0.some((t) => t.includes(u.tok.split('.')[1]))) && !all.includes('"ip"'), 'hiçbir yanıtta hesap anahtarı ya da ağ özeti yok');
// hesap kimliği yalnız POST /v1/account yanıtında (kendi kimliğin) bulunur
const others = seen.filter((t) => !t.includes('"token"'));
ok(![kerem, ayse, can].some((u) => others.some((t) => t.includes(u.id))), 'hesap kimliği başka hiçbir yanıtta yok');

console.log(out.join('\n'));
console.log(`${out.filter((l) => l.startsWith('OK')).length}/${n}`);
