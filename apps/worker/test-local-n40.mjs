// Elle çalıştırılır, yalnız yerel (workerd). N40: POST /v1/owner/account/remove.
// İki aşama (sahip kimliği iki aşama arasında `--var` ile verilir; gerçek hesaba dokunmaz):
//   1) `wrangler dev --local --persist-to <dizin>` → `node apps/worker/test-local-n40.mjs <adres> hazirla <dosya>`
//      (hesapları açar; kimlik ve anahtarları yalnız <dosya>ya yazar, ekrana basmaz)
//   2) aynı --persist-to ile `wrangler dev --local --var OWNER_IDS:<kimlik>` → `node … <adres> dene <dosya>`
import { readFileSync, writeFileSync } from 'node:fs';

const B = process.argv[2] ?? 'http://127.0.0.1:8791';
const step = process.argv[3];
const file = process.argv[4];
const P = '/v1/owner/account/remove';
const out = [];
const seen = [];
const ok = (cond, label, extra = '') => {
  out.push(`${cond ? 'OK  ' : 'HATA'} ${label}${extra ? ' · ' + extra : ''}`);
  if (!cond) process.exitCode = 1;
};
async function api(method, path, body, tok) {
  const r = await fetch(B + path, {
    method,
    headers: { ...(tok ? { authorization: 'Bearer ' + tok } : {}), 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  seen.push(text);
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* gövde yok */
  }
  return { status: r.status, body: json };
}
async function account(name) {
  const a = await api('POST', '/v1/account');
  const tok = a.body.token;
  const put = await api('PUT', '/v1/profile', { profile: { name }, baseRev: 0, card: { name, level: 4, badges: 1, games: 3, wins: 1 }, nameApi: 1 }, tok);
  const set = await api('POST', '/v1/name', { name }, tok);
  return { id: a.body.id, tok, put: put.status, set: set.status };
}

if (step === 'hazirla') {
  const sfx = Math.random().toString(36).slice(2, 6);
  const owner = await account('Sahip ' + sfx);
  const eski = await account('Eski ' + sfx);
  const can = await account('Can ' + sfx);
  writeFileSync(file, JSON.stringify({ sfx, owner, eski, can }));
  console.log('OWNER=' + owner.id);
  console.log(`hazır: ad kayıtları ${owner.set}/${eski.set}/${can.set}`);
} else if (step === 'dene') {
  const { sfx, owner, eski, can } = JSON.parse(readFileSync(file, 'utf8'));
  const name = 'Eski ' + sfx;
  const prof = await api('GET', '/v1/profile', null, eski.tok);
  ok(prof.status === 200 && prof.body.name === name, 'hedef hesap duruyor, adı kayıtlı', `ad=${prof.body.name}`);
  ok((await api('POST', P, { name, confirm: name })).status === 401, 'oturumsuz 401');
  ok((await api('POST', P, { name, confirm: name }, can.tok)).status === 403, 'sıradan hesap 403');
  ok((await api('POST', P, {}, owner.tok)).status === 400, 'adsız istek 400');
  ok((await api('POST', P, { name: 'Olmayan ' + sfx, confirm: 'Olmayan ' + sfx }, owner.tok)).status === 404, 'olmayan ad 404');
  const yakin = await api('POST', P, { name: name.toLowerCase(), confirm: name.toLowerCase() }, owner.tok);
  ok(yakin.status === 404 && yakin.body.display === name, 'harf farkı silmez, kayıtlı yazılışı söyler');
  ok((await api('POST', P, { name: 'Sahip ' + sfx, confirm: 'Sahip ' + sfx }, owner.tok)).status === 403, 'yapımcı kendi hesabını silemez');
  const pre = await api('POST', P, { name }, owner.tok);
  ok(pre.status === 200 && pre.body.preview?.name === name && pre.body.preview?.games === 3, 'önizleme döner', JSON.stringify(pre.body.preview ?? {}));
  ok((await api('GET', '/v1/profile', null, eski.tok)).status === 200, 'önizleme silmedi');
  ok((await api('POST', P, { name, confirm: 'Eski' }, owner.tok)).status === 400, 'yanlış onay 400');
  const taken = await api('GET', '/v1/name/check?name=' + encodeURIComponent(name), null, can.tok);
  ok(taken.body.ok === false, 'silmeden önce ad dolu', String(taken.body.reason));
  const del = await api('POST', P, { name, confirm: name }, owner.tok);
  ok(del.status === 200 && del.body.ok === true, 'silindi', JSON.stringify(del.body.removed ?? {}));
  ok((await api('GET', '/v1/profile', null, eski.tok)).status === 401, 'silinen hesabın anahtarı artık 401');
  ok((await api('GET', '/v1/profile', null, can.tok)).status === 200, 'başka hesap duruyor');
  ok((await api('GET', '/v1/profile', null, owner.tok)).status === 200, 'yapımcı hesabı duruyor');
  const free = await api('GET', '/v1/name/check?name=' + encodeURIComponent(name), null, can.tok);
  ok(free.body.ok === true, 'ad hemen boşta', JSON.stringify(free.body));
  ok((await api('POST', P, { name, confirm: name }, owner.tok)).status === 404, 'ikinci kez 404');
  const leak = seen.some((t) => t.includes(eski.id) || t.includes(can.id) || t.includes(eski.tok.split('.')[1]));
  ok(!leak, 'yanıtlarda başka hesabın tam kimliği / anahtarı yok');
  console.log(out.join('\n'));
  console.log(`${out.filter((l) => l.startsWith('OK')).length}/${out.length}`);
} else {
  console.log('kullanım: node test-local-n40.mjs <adres> hazirla|dene <dosya>');
}
