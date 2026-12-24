// Yalnız yerel (workerd): önceki sürümün Google'dan alıp sakladığı e-posta adresi bu sürümde siliniyor mu.
// test-yukseltme.mjs koşar: `yaz` önceki sürümde, `bak` bu sürümde. SAHTE anahtar seti ve uydurma adres.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
const [, , BASE, ADIM, DOSYA] = process.argv;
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
const belge = async (sub, email = 'deneme.oyuncu@gmail.com') => {
  const nonce = (await call('POST', '/v1/auth/nonce', undefined, { provider: 'google' })).b.nonce;
  const s = Math.floor(Date.now() / 1000);
  const g = `${b64(JSON.stringify({ alg: 'RS256', kid: 'y' }))}.${b64(JSON.stringify({ iss: 'https://accounts.google.com', aud: process.env.ISTEMCI, sub, nonce, iat: s, exp: s + 3600, email, email_verified: true }))}`;
  return { provider: 'google', nonce, token: `${g}.${b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k.privateKey, Buffer.from(g))))}` };
};
const ben = async (t) => (await call('GET', '/v1/auth/me', t)).b;
/** Bu adres dizinde bir hesaba yazılı mı (bağlı olmayan başka bir kimlik, aynı adresle sorar). */
const dizinde = async (sub) => (await call('POST', '/v1/auth/external', undefined, await belge(sub))).b;

if (ADIM === 'yaz') {
  const a = (await call('POST', '/v1/account')).b;
  ok((await call('PUT', '/v1/profile', a.token, { profile: { name: 'Deneme', xp: 120 }, baseRev: 0 })).s === 200, 'profil yazıldı');
  ok((await call('POST', '/v1/auth/link', a.token, await belge('adres-bir'))).s === 200, 'Google bağlandı');
  const adresli = !!(await ben(a.token)).email;
  console.log(adresli ? '::notice::önceki sürüm adresi saklıyor' : '::notice::önceki sürüm adresi zaten saklamıyor');
  ok(((await dizinde('adres-iki')).mail === true) === adresli, 'dizin kayıtla aynı');
  writeFileSync(DOSYA, JSON.stringify({ a: { ...a, adresli } }));
} else {
  const { a } = JSON.parse(readFileSync(DOSYA, 'utf8'));
  ok(!!(await ben(a.token)).email === a.adresli, 'ilk okumadan önce kayıt önceki sürümün bıraktığı gibi');
  const p = await call('GET', '/v1/profile?posta=0', a.token);
  ok(p.s === 200 && p.b.profile?.xp === 120 && p.b.providers?.[0] === 'google' && p.b.registered === true, 'profil açılır, ilerleme ve bağlantı aynı', p);
  const m = await ben(a.token);
  ok(!('email' in m) && m.providers?.[0] === 'google', 'adres kayıttan silindi, bağlantı duruyor', m);
  const d = await dizinde('adres-iki');
  ok(d.reason === 'yok' && !d.mail, 'adres dizinden silindi', d);
  const g = await call('POST', '/v1/auth/external', undefined, await belge('adres-bir'));
  ok(g.s === 200 && g.b.id === a.id, 'aynı Google ile hesaba geri gelinir', g.s);
  ok((await call('GET', '/v1/profile?posta=0', g.b.token)).b.profile?.xp === 120, 'yeni oturumda ilerleme aynı');
  const y = (await call('POST', '/v1/auth/external', undefined, { ...(await belge('adres-uc')), create: true })).b;
  ok(!!y.id && !('email' in (await ben(y.token))) && !(await dizinde('adres-iki')).mail, 'yeni bağlanan hesapta adres yazılmaz');
}
keys.close();
console.log(`${iyi} geçti, ${bad} hata`);
process.exit(bad ? 1 : 0);
