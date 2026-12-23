// Elle çalıştırılır, yalnız yerel (workerd). Google / Apple ile giriş uçtan uca, SAHTE anahtar setiyle: sağlayıcıya istek gitmez.
//   apps/worker içinde: npx wrangler dev -c ../../wrangler.jsonc --local --port <kapı> --persist-to <geçici dizin> \
//                         --var ALLOWED_ORIGINS: --var GIRIS:1 --var DEV_MAIL:1 --var AUTH_PEPPER:yerel \
//                         [--var GOOGLE_CLIENT_IDS:111-web.apps.googleusercontent.com --var GOOGLE_KEYS_URL:http://127.0.0.1:<anahtar kapısı>/]
//   sonra:              node apps/worker/test-local-google.mjs http://127.0.0.1:<kapı> <anahtar kapısı> [koru] [apple] | kapali
//   koru: GIRIS:1 yerine GOOGLE_KORU:1 ile (yalnız "ilerlemeni koru")
//   apple: aynı değişkenlerin APPLE_ eşleriyle (APPLE_CLIENT_IDS:com.kuralokey.web)
import { createServer } from 'node:http';
const BASE = process.argv[2] ?? 'http://127.0.0.1:8787';
const closed = process.argv[3] === 'kapali';
const apple = process.argv.includes('apple');
const provider = apple ? 'apple' : 'google';
const CAP = provider + 'Giris';
const AUD = apple ? 'com.kuralokey.web' : '111-web.apps.googleusercontent.com';
const ISS = apple ? 'https://appleid.apple.com' : 'https://accounts.google.com';
let bad = 0;
const ok = (c, l) => (console.log((c ? 'OK   ' : 'HATA ') + l), c || bad++);
const call = async (m, p, b, t) => {
  const r = await fetch(BASE + p, { method: m, headers: t ? { authorization: `Bearer ${t}` } : {}, ...(b ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json() };
};
const post = (op, b, t) => call('POST', '/v1/auth/' + op, { provider, ...b }, t);
const caps = (await call('GET', '/v1/surum')).b.protokol;
const guest = async () => (await call('POST', '/v1/account')).b.token;
if (closed) {
  const rs = await Promise.all(['nonce', 'external', 'link', 'unlink'].map((o) => post(o, {})));
  ok(rs.every((r) => r.s === 404 && r.b.error === 'Bulunamadı.'), 'istemci kimliği yok: sağlayıcı uçları 404');
  ok(!caps.includes('googleGiris') && !caps.includes('appleGiris'), 'sürüm: googleGiris / appleGiris yok');
  ok(!('loginWith' in (await call('GET', '/v1/profile', null, await guest())).b), 'profil yanıtında loginWith yok');
} else {
  const k = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const { n, e } = await crypto.subtle.exportKey('jwk', k.publicKey);
  let asked = 0;
  const keys = createServer((_, res) => (asked++, res.setHeader('cache-control', 'public, max-age=3600'), res.end(JSON.stringify({ keys: [{ kid: 'y', kty: 'RSA', alg: 'RS256', use: 'sig', n, e }] })))).listen(Number(process.argv[3]), '127.0.0.1');
  const b64 = (x) => Buffer.from(x).toString('base64url');
  const run = Math.random().toString(36).slice(2, 8);
  const proof = async (sub, over = {}) => {
    const nonce = (await post('nonce', {})).b.nonce;
    const s = Math.floor(Date.now() / 1000);
    const body = `${b64(JSON.stringify({ alg: 'RS256', kid: 'y' }))}.${b64(JSON.stringify({ iss: ISS, aud: AUD, sub: sub + run, nonce, iat: s, exp: s + 3600, email: `${sub}${run}@gmail.com`, email_verified: true, ...over }))}`;
    return { token: `${body}.${b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k.privateKey, Buffer.from(body))))}`, nonce };
  };
  ok(caps.includes(CAP), `sürüm: ${CAP} var`);
  if (process.argv.includes('koru')) {
    const rs = await Promise.all(['register', 'login', 'forgot', 'reset', 'remind', 'protect', 'verify', 'resend', 'email', 'password'].map((o) => post(o, {})));
    ok(!caps.includes('giris') && rs.every((r) => r.s === 404), 'yalnız koruma: parolalı / e-postalı yollar 404');
    ok(!('login' in (await call('GET', '/v1/profile', null, await guest())).b), 'yalnız koruma: kayıt istenmez');
    const first = await new Promise((res) => {
      const s = new WebSocket(BASE.replace(/^http/, 'ws') + '/mm');
      s.onopen = () => s.send(JSON.stringify({ t: 'queue', name: 'A' }));
      s.onmessage = (m) => (res(JSON.parse(m.data)), s.close());
      setTimeout(() => res({}), 5000);
    });
    ok(first.t === 'queued', 'yalnız koruma: misafir çevrimiçi girer');
  }
  const t = await guest();
  ok((await call('GET', '/v1/profile', null, t)).b.loginWith?.includes(provider), 'profil yanıtında loginWith');
  ok((await post('nonce', {})).b.clientId === AUD, 'nonce yanıtında istemci kimliği');
  ok((await post('external', await proof('a', { aud: 'baska' }))).s === 400, 'başka uygulamanın belgesi reddedilir');
  const l = await post('link', await proof('a'), t);
  ok(l.s === 200 && l.b.providers[0] === provider, 'misafir hesaba bağlandı');
  const p = await proof('a');
  const r = await post('external', p);
  ok(r.s === 200 && r.b.id === t.split('.')[0], 'başka cihazdan aynı hesaba girildi');
  ok((await post('external', p)).s === 400, 'aynı belge ikinci kez geçmez');
  ok((await call('GET', '/v1/auth/me', null, r.b.token)).b.registered === true, 'hesap kayıtlı sayılıyor');
  ok((await post('link', await proof('a'), await guest())).b.reason === 'baska', 'ikinci hesaba bağlanmaz');
  ok((await post('unlink', { password: 'x' }, t)).b.reason === 'tekYol', 'tek giriş yolu kaldırılamaz');
  ok((await call('DELETE', '/v1/account', null, t)).s === 200, 'bağlı hesap silindi');
  const q = await proof('a');
  ok((await post('external', q)).b.reason === 'yok', 'silinen hesabın bağlantısı da gitti');
  const c = await post('external', { ...q, create: true });
  ok(c.s === 201 && c.b.id !== t.split('.')[0], 'yeni hesap açıldı');
  ok((await call('DELETE', '/v1/account', null, c.b.token)).s === 200, 'deneme hesabı silindi');
  // misafir hesabını başka tarayıcıda sürdürme; önceki adımlar dakikalık deneme sınırını doldurduğu için beklenir
  await new Promise((r) => setTimeout(r, 61_000));
  const mg = await guest();
  const code = (await call('POST', '/v1/auth/move', {}, mg)).b.code;
  ok((await call('POST', '/v1/auth/moveinfo', { code })).s === 200, 'taşıma kodu: onay bilgisi geldi');
  const me = await post('moveend', { code, ...(await proof('m')) });
  ok(me.s === 200 && me.b.id === mg.split('.')[0], 'taşıma: aynı hesap yeni oturumla açıldı');
  ok((await call('GET', '/v1/profile', null, mg)).b.reason === 'signedOut', 'taşıma: eski oturum kapandı');
  const again = await call('POST', '/v1/auth/moveinfo', { code });
  ok(again.s === 410, `taşıma kodu ikinci kez geçmez (${again.s} ${again.b.error ?? ''})`);
  ok((await call('DELETE', '/v1/account', null, me.b.token)).s === 200, 'taşınan deneme hesabı silindi');
  ok(asked >= 1 && asked <= 3, `anahtarlar bellekte tutuldu (${asked} istek)`);
  keys.close();
}
console.log(bad ? `${bad} HATA` : 'hepsi geçti');
process.exit(bad ? 1 : 0); // kapanışı onaylanmayan bağlantı betiği açık tutmasın
