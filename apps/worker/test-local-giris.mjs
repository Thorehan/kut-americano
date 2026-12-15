// Elle çalıştırılır, yalnız yerel (workerd). Giriş uçları uçtan uca; gerçek e-posta GÖNDERİLMEZ.
//   apps/worker içinde: npx wrangler dev -c ../../wrangler.jsonc --local --port <kapı> --persist-to <geçici dizin> \
//                         --var ALLOWED_ORIGINS: [--var GIRIS:1 --var DEV_MAIL:1 --var AUTH_PEPPER:yerel]
//   (ALLOWED_ORIGINS boş: node soketi Origin göndermez; köken taklit edilmez)
//   sonra:              node apps/worker/test-local-giris.mjs http://127.0.0.1:<kapı> [kapali]
const BASE = process.argv[2] ?? 'http://127.0.0.1:8787';
let bad = 0;
const ok = (c, l) => (console.log((c ? 'OK   ' : 'HATA ') + l), c || bad++);
const call = async (m, p, b, t) => {
  const r = await fetch(BASE + p, { method: m, headers: t ? { authorization: `Bearer ${t}` } : {}, ...(b ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json() };
};
const REG = { username: 'deneme_' + Math.floor(Math.random() * 1e6), email: `d${Math.random()}@example.com`, password: 'gizli-parola-1' };
const mails = async () => (await call('GET', `/v1/dev/outbox?to=${encodeURIComponent(REG.email)}`)).b.mails;
const ws = (p, m) =>
  new Promise((res) => {
    const s = new WebSocket(BASE.replace(/^http/, 'ws') + p);
    s.onopen = () => s.send(JSON.stringify(m));
    s.onmessage = (e) => (res(JSON.parse(e.data)), s.close());
    setTimeout(() => res({ t: 'yanıt yok' }), 5000);
  });
const CREATE = { t: 'create', name: 'A', mode: 'solo', ruleOrder: 'classic' };
if (process.argv[3] === 'kapali') {
  const all = await Promise.all(['register', 'login', 'verify'].map((o) => call('POST', `/v1/auth/${o}`, REG)).concat(call('GET', '/v1/auth/me'), call('GET', '/v1/dev/outbox')));
  ok(all.every((r) => r.s === 404 && r.b.error === 'Bulunamadı.'), 'bayrak kapalı: giriş yolları 404');
  ok(!(await call('GET', '/v1/surum')).b.protokol.includes('giris'), 'sürüm: giris yok');
  const t = (await call('POST', '/v1/account')).b.token;
  ok((await ws('/ws?new=1', CREATE)).t === 'joined' && (await ws('/mm', { t: 'queue', name: 'A' })).t === 'queued', 'kayıtsız çevrimiçi girer');
  ok((await call('DELETE', '/v1/account', null, t)).s === 200, 'misafir hesap açılır ve silinir');
} else {
  ok((await call('GET', '/v1/surum')).b.protokol.includes('giris'), 'sürüm: giris var');
  const r = await call('POST', '/v1/auth/register', REG);
  ok(r.s === 201, 'kayıt: hesap açıldı, kod gitti');
  const t = r.b.token;
  const code = /(\d{6})/.exec((await mails()).at(-1).subject)[1];
  ok((await ws('/ws?new=1', { ...CREATE, acc: t })).reason === 'kayit' && (await ws('/mm', { t: 'queue', name: 'A' })).reason === 'kayit', 'kayıt bitmeden çevrimiçi yok');
  ok((await call('POST', '/v1/auth/verify', { code }, t)).s === 200, 'kod doğrulandı');
  ok((await ws('/ws?new=1', { ...CREATE, acc: t })).t === 'joined' && (await ws('/mm', { t: 'queue', name: 'A', acc: t })).t === 'queued', 'kayıtlı çevrimiçi girer');
  const n = (await call('GET', '/v1/auth/nick', null, t)).b;
  ok(/^kutoyuncu\d+$/.test(n.name) && n.right === 'needed', 'ilk ad önerisi ' + n.name);
  ok((await call('POST', '/v1/name', { name: n.name, gift: true }, t)).s === 200, 'öneri kabul');
  ok((await call('GET', '/v1/profile', null, t)).b.nick === 'gift', 'bir kerelik hak var');
  const l = await call('POST', '/v1/auth/login', { username: REG.username, password: REG.password });
  ok(l.s === 200 && l.b.id === r.b.id, 'ikinci cihazda giriş');
  ok((await call('POST', '/v1/auth/login', { username: REG.username, password: 'yanlis-parola' })).s === 401, 'yanlış parola 401');
  ok((await call('POST', '/v1/auth/logout', {}, l.b.token)).s === 200 && (await call('GET', '/v1/profile', null, l.b.token)).b.reason === 'signedOut', 'çıkış: oturum kapandı');
  ok((await call('DELETE', '/v1/account', null, t)).s === 403, 'parolasız silinmez');
  ok((await call('DELETE', '/v1/account', { password: REG.password }, t)).s === 200, 'parolayla silinir');
  ok((await call('POST', '/v1/auth/login', { username: REG.username, password: REG.password })).s === 401, 'silinen hesaba girilmez');
}
console.log(bad ? `${bad} HATA` : 'hepsi geçti');
process.exit(bad ? 1 : 0);
