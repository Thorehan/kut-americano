// Yalnız yerel (workerd): ilk oyuncu ödülü uçtan uca, SAHTE Google anahtar setiyle (sağlayıcıya istek gitmez).
// test-yukseltme.mjs koşar (değişkenler orada). Tarihler ve şartlar uydurmadır.
import { createServer } from 'node:http';
const [, , BASE] = process.argv;
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const call = async (m, p, t, b) => {
  const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) }, ...(b !== undefined ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json().catch(() => ({})) };
};
const k = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const { n, e } = await crypto.subtle.exportKey('jwk', k.publicKey);
const keys = createServer((_, res) => (res.setHeader('cache-control', 'public, max-age=3600'), res.end(JSON.stringify({ keys: [{ kid: 'y', kty: 'RSA', alg: 'RS256', use: 'sig', n, e }] })))).listen(Number(process.env.ANAHTAR_KAPISI), '127.0.0.1');
const b64 = (x) => Buffer.from(x).toString('base64url');
const belge = async (sub) => {
  const nonce = (await call('POST', '/v1/auth/nonce', undefined, { provider: 'google' })).b.nonce;
  const s = Math.floor(Date.now() / 1000);
  const g = `${b64(JSON.stringify({ alg: 'RS256', kid: 'y' }))}.${b64(JSON.stringify({ iss: 'https://accounts.google.com', aud: process.env.ISTEMCI, sub, nonce, iat: s, exp: s + 3600 }))}`;
  return { provider: 'google', nonce, token: `${g}.${b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k.privateKey, Buffer.from(g))))}` };
};
const oku = async (t) => (await call('GET', '/v1/profile?posta=0', t)).b;
const yaz = async (t, xp) => call('PUT', '/v1/profile', t, { profile: { name: 'Deneme', xp }, baseRev: (await oku(t)).rev });
const ilk = (t, op, b = {}) => call('POST', `/v1/ilk/${op}`, t, b);

ok((await call('GET', '/v1/surum')).b.protokol.includes('ilkOdul'), 'program duyurulur');
ok((await ilk(undefined, 'al')).s === 401, 'uç jeton ister');
const a = (await call('POST', '/v1/account')).b;
ok((await yaz(a.token, 299)).b.ilk?.durum === 'kayit' && (await ilk(a.token, 'al')).b.reason === 'kayit', 'kayıtsız hesap: önce kayıt');
ok((await call('POST', '/v1/auth/link', a.token, await belge('bir'))).s === 200, 'Google bağlandı');
ok((await oku(a.token)).ilk?.durum === 'yol' && (await ilk(a.token, 'al')).b.reason === 'seviye', 'seviye eksik');
ok((await yaz(a.token, 300)).b.ilk?.durum === 'al', 'seviye tamam: ödül hazır');
const iki = await Promise.all([ilk(a.token, 'al'), ilk(a.token, 'al')]);
ok(iki.every((x) => x.s === 200 && x.b.ilk?.durum === 'bilet') && iki.filter((x) => !x.b.already).length === 1, 'aynı anda iki kez alma: tek bilet', iki);
const ay = iki[0].b.ilk.ay;
const kul = await Promise.all([ilk(a.token, 'kullan', { ay }), ilk(a.token, 'kullan', { ay })]);
ok(kul.every((x) => x.s === 200 && x.b.pass?.paid?.sahip === true) && kul.filter((x) => !x.b.already).length === 1, 'aynı anda iki kez kullanma: yol bir kez açılır', kul);
for (let i = 0; i < 30 && (await oku(a.token)).pass.tier < 3; i++) await fetch(`${BASE}/__yerel/gameDone?id=${a.id}&hands=15&place=1&okeys=2`);
const al = await Promise.all(['paid', 'free'].map((lane) => call('POST', '/v1/pass/claim', a.token, { lane, tier: 3 })));
ok(al.every((x) => x.s === 200 && !x.b.already), 'biletle açılan ayda iki yolun ödülü de alınır', al);
ok(!('ilk' in (await oku(a.token))), 'bilet kullanılınca alan gider');
const gir = await call('POST', '/v1/auth/external', undefined, await belge('bir'));
ok(gir.s === 200 && gir.b.id === a.id, 'ödül alan hesaba girişte sorun yok', gir.s);
ok((await call('DELETE', '/v1/account', a.token)).s === 200, 'hesap silindi');
const b = (await call('POST', '/v1/auth/external', undefined, { ...(await belge('bir')), create: true })).b;
ok(!!b.id && b.id !== a.id, 'aynı Google ile yeni hesap açılır');
ok((await yaz(b.token, 300)).s === 200 && (await ilk(b.token, 'al')).b.reason === 'kimlik', 'ikinci bilet verilmez');
ok((await call('GET', '/v1/auth/me', b.token)).b.registered === true, 'yeni hesap çalışır');
keys.close();
console.log(`${iyi} geçti, ${bad} hata`);
process.exit(bad ? 1 : 0);
