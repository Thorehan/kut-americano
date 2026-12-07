// Elle çalıştırılır: önce `wrangler dev --local` (yalnız yerel), sonra `node apps/worker/test-local-61.mjs http://127.0.0.1:8787`.
// §61 Faz A: yerel wrangler dev (workerd) üzerinde uçtan uca deneme. Yalnız 127.0.0.1.
const B = process.argv[2] ?? 'http://127.0.0.1:8788';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const out = [];
const ok = (cond, label, extra = '') => {
  n++;
  out.push(`${cond ? 'OK  ' : 'HATA'} ${label}${extra ? ' · ' + extra : ''}`);
  if (!cond) process.exitCode = 1;
};
async function api(method, path, body, tok, headers = {}) {
  const r = await fetch(B + path, {
    method,
    headers: { ...(tok ? { authorization: 'Bearer ' + tok } : {}), 'content-type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const card = (name, o = {}) => ({ name, level: o.level ?? 10, badges: 1, games: o.games ?? 3, wins: 1 });
async function user(name, o = {}) {
  const a = await api('POST', '/v1/account');
  const tok = a.body.token;
  const put = await api('PUT', '/v1/profile', { profile: { name, nameSet: o.nameSet ?? true }, baseRev: 0, card: card(name, o), ...(o.nameApi ? { nameApi: 1 } : {}) }, tok);
  return { tok, put, rev: put.body.rev };
}
const tag = Date.now().toString(36).slice(-4);
const N = (s) => `${s} ${tag}`.slice(0, 16);

// 1) kayıt ve varsayılan ad
const d1 = await user('Oyuncu 576', { nameSet: false });
const d2 = await user('Oyuncu 576', { nameSet: false });
ok(d1.put.status === 200, 'profil yazımı (yeni sunucu)', JSON.stringify(d1.put.body));
ok(/^Oyuncu \d{3,6}$/.test(d2.put.body.name ?? '') && d2.put.body.name !== d1.put.body.name || d1.put.body.name !== 'Oyuncu 576', 'çakışan varsayılan ada yeni varsayılan', `${d1.put.body.name} / ${d2.put.body.name}`);

// 2) seçilmiş ad + denetim
const kerem = await user(N('Kerem'));
const ayse = await user(N('Ayşe'));
const mert = await user(N('Mert'));
const chk = await api('GET', '/v1/name/check?name=' + encodeURIComponent(N('KEREM')), null, ayse.tok);
ok(chk.body.ok === false && chk.body.reason === 'taken' && chk.body.suggestions?.length === 3, 'denetim: alınmış + 3 öneri', JSON.stringify(chk.body.suggestions));
const chk2 = await api('GET', '/v1/name/check?name=' + encodeURIComponent('Bot 2'), null, ayse.tok);
ok(chk2.body.reason === 'reserved', 'denetim: ayrılmış ad');

// 3) adla ekleme
const r1 = await api('POST', '/v1/friends/request', { name: N('kerem').toLowerCase().replace(/ /g, '') }, ayse.tok);
ok(r1.status === 200 && r1.body.state === 'sent' && r1.body.card?.name === N('Kerem'), 'adla istek (boşluk/harf farkı)', JSON.stringify(r1.body).slice(0, 80));
const r2 = await api('POST', '/v1/friends/request', { name: 'Yok Böyle Biri' }, ayse.tok);
ok(r2.status === 404, 'olmayan ad 404', r2.body.error);
await api('POST', '/v1/friends/settings', { byName: false }, mert.tok);
const r3 = await api('POST', '/v1/friends/request', { name: N('Mert') }, ayse.tok);
ok(r3.status === 403 && /adla istek almıyor/.test(r3.body.error), 'adla istek kapalı', r3.body.error);
const mertCode = (await api('GET', '/v1/friends', null, mert.tok)).body.code;
const r4 = await api('POST', '/v1/friends/request', { code: mertCode }, ayse.tok);
ok(r4.status === 200 && r4.body.state === 'sent', 'davet koduyla istek (adla kapalıyken)');

// 4) kabul → arkadaş; ad değişince kart iletimi (alarm)
const inbox = (await api('GET', '/v1/friends', null, kerem.tok)).body;
await api('POST', '/v1/friends/respond', { ref: inbox.incoming[0].ref, accept: true }, kerem.tok);
const set = await api('POST', '/v1/name', { name: N('Ayşe Nur') }, ayse.tok);
ok(set.status === 200 && set.body.name === N('Ayşe Nur'), 'POST /v1/name', JSON.stringify(set.body));
let seen = null;
for (let i = 0; i < 20 && !seen; i++) {
  await sleep(300);
  const v = (await api('GET', '/v1/friends', null, kerem.tok)).body;
  if (v.friends[0]?.card?.name === N('Ayşe Nur')) seen = v.friends[0];
}
ok(!!seen && seen.prev === N('Ayşe'), 'arkadaşın listesinde yeni ad + eski adı (DO alarmı)', JSON.stringify(seen));
const out2 = (await api('GET', '/v1/friends', null, mert.tok)).body;
ok(out2.incoming[0]?.card?.name === N('Ayşe Nur'), 'bekleyen istekteki kart da güncel');
const wait7 = await api('POST', '/v1/name', { name: N('Ayşe Su') }, ayse.tok);
ok(wait7.status === 429, '7 günde bir', wait7.body.error);
const old = await api('GET', '/v1/name/check?name=' + encodeURIComponent(N('Ayşe')), null, mert.tok);
ok(old.body.reason === 'taken', 'bırakılan ad 30 gün başkasına kapalı');

// 5) 25 arkadaşa iletim (20'şerli iki parça)
const hub = await user(N('Merkez'));
const fans = [];
for (let i = 0; i < 25; i++) {
  const f = await user(N(`Hayran${i}`));
  await api('POST', '/v1/friends/request', { name: N('Merkez') }, f.tok);
  fans.push(f);
}
const hv = (await api('GET', '/v1/friends', null, hub.tok)).body;
for (const r of hv.incoming) await api('POST', '/v1/friends/respond', { ref: r.ref, accept: true }, hub.tok);
await api('POST', '/v1/name', { name: N('Merkez Usta') }, hub.tok);
let done = 0;
for (let i = 0; i < 30; i++) {
  await sleep(400);
  const firstLast = await Promise.all([fans[0], fans[24]].map((f) => api('GET', '/v1/friends', null, f.tok)));
  done = firstLast.filter((x) => x.body.friends[0]?.card?.name === N('Merkez Usta')).length;
  if (done === 2) break;
}
ok(done === 2, '25 arkadaşın ilkine ve sonuncusuna yeni ad ulaştı (iki alarm parçası)');

// 6) eski istemci: nameApi yok, profil yolundan ad değişimi
const eski = await user(N('Deniz'));
const pv = await api('PUT', '/v1/profile', { profile: { name: N('Deniz Su'), nameSet: true }, baseRev: eski.rev, card: card(N('Deniz Su')) }, eski.tok);
ok(pv.body.name === N('Deniz Su'), 'eski istemci profil yolundan adını değiştirdi');
const yeni = await user(N('Ece'), { nameApi: true });
const pv2 = await api('PUT', '/v1/profile', { profile: { name: N('Ece Nur'), nameSet: true }, baseRev: yeni.rev, card: card(N('Ece Nur')), nameApi: 1 }, yeni.tok);
ok(pv2.body.name === N('Ece'), 'yeni istemci profil yolundan adı değiştiremez (kayıtlı ad döner)');

// 7) kartsız (eski) hesap: profil yazımı ve arkadaş listesi bozulmaz
const bare = await api('POST', '/v1/account');
const bp = await api('PUT', '/v1/profile', { profile: { name: 'x' }, baseRev: 0 }, bare.body.token);
ok(bp.status === 200, 'kartsız profil yazımı', JSON.stringify(bp.body));
const bl = await api('GET', '/v1/friends', null, bare.body.token);
ok(bl.status === 200 && bl.body.byName === true, 'social alanı olmayan hesapta liste');

// 8) hesap silme: ad bırakılır (30 gün), arkadaşa haber gider
const del = await api('DELETE', '/v1/account', null, kerem.tok);
ok(del.status === 200, 'hesap silme');
const kv = (await api('GET', '/v1/friends', null, ayse.tok)).body;
ok(!kv.friends.some((f) => f.card?.name === N('Kerem')), 'silinen hesap arkadaş listesinden çıktı');
const kc = await api('GET', '/v1/name/check?name=' + encodeURIComponent(N('Kerem')), null, mert.tok);
ok(kc.body.reason === 'taken', 'silinen hesabın adı 30 gün kapalı');

// 9) IP sınırı: saatte 60 adla deneme
let lim = 0;
const ipUser = await user(N('Tarayıcı'));
for (let i = 0; i < 64; i++) {
  const r = await api('POST', '/v1/friends/request', { name: `Yok ${i}` }, fans[i % 20].tok, { 'CF-Connecting-IP': '203.0.113.9' });
  if (r.status === 429) {
    lim = i;
    break;
  }
}
ok(lim === 60, 'IP başına saatte 60 adla deneme (20 hesaptan)', `ilk 429: ${lim + 1}. deneme`);

console.log(out.join('\n'));
console.log(`${out.filter((x) => x.startsWith('OK')).length}/${n} geçti`);
