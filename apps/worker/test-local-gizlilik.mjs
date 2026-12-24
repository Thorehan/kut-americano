// Yalnız yerel (workerd): gizlilik bilgilendirmesi görüldü kaydı, önceki sürümün yazdığı hesapta. test-yukseltme.mjs koşar.
import { readFileSync } from 'node:fs';
const [, , BASE, ADIM] = process.argv;
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const call = async (m, p, t, b) => {
  const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) }, ...(b !== undefined ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json().catch(() => ({})) };
};
const { a } = JSON.parse(readFileSync(process.env.HESAPLAR, 'utf8'));
const oku = () => call('GET', '/v1/profile?posta=0', a.token);
const yaz = (b, t = a.token) => call('POST', '/v1/gizlilik', t, b);
const ayni = (r) => r.s === 200 && r.b.name === a.name && r.b.profile?.name === a.profile.name;

const once = await oku();
if (ADIM === 'ac') {
  ok(ayni(once) && once.b.gizlilik?.v === 0, 'eski hesap açılır, görülmemiş sayılır', once.b.gizlilik);
  ok((await yaz({ v: 1 }, null)).s === 401 && (await yaz({ v: 1 }, `${a.id}.${'x'.repeat(40)}`)).s === 401, 'anahtarsız yazılmaz');
  ok((await yaz({ v: 0 })).s === 400 && (await yaz({})).s === 400, 'geçersiz sürüm yazılmaz');
  const iki = await Promise.all([yaz({ v: 1, once: 5000 }), yaz({ v: 1 })]);
  ok(iki.every((r) => r.s === 200 && r.b.gizlilik.v === 1), 'iki kez basılsa da tek kayıt', iki);
  ok((await yaz({ v: 2 })).b.gizlilik?.v === 2 && (await yaz({ v: 1 })).b.gizlilik?.v === 2, 'yeni metin yazılır, eskisi geri almaz');
  const son = await oku();
  ok(ayni(son) && son.b.gizlilik.v === 2 && JSON.stringify(Object.keys(son.b.gizlilik)) === '["v"]', 'profil aynı, yanıtta yalnız sürüm', son.b.gizlilik);
  ok(son.b.rev === once.b.rev, 'profil sürümü değişmedi');
  const p = await call('PUT', '/v1/profile', a.token, { profile: son.b.profile, baseRev: son.b.rev });
  ok(p.s === 200 && p.b.gizlilik?.v === 2, 'profil yazımı kaydı ezmez', p.b.gizlilik);
  const y = (await call('POST', '/v1/account')).b;
  ok(y.id && (await yaz({ v: 1 }, y.token)).s === 200 && (await call('DELETE', '/v1/account', y.token)).s === 200, 'hesapla birlikte silinir');
} else {
  ok(ayni(once) && !('gizlilik' in once.b), 'kapalı: alan yok, hesap açılır');
  ok((await yaz({ v: 1 })).s === 404, 'kapalı: uç yok');
}
console.log(`${iyi} geçti, ${bad} hata`);
process.exit(bad ? 1 : 0);
