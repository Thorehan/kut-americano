// Elle çalıştırılır, yalnız yerel (workerd). N23 posta kutusu uçları.
//   1) apps/worker içinde: npx wrangler dev -c ../../wrangler.jsonc --local --port <kapı> --persist-to <geçici dizin>
//      node test-local-posta.mjs http://127.0.0.1:<kapı> hazirla <dosya>   (hesapları açar, kimlikleri yalnız dosyaya yazar)
//   2) aynı --persist-to ve `--var OWNER_IDS:<kimlik>` ile yeniden: node … dene <dosya>
import { readFileSync, writeFileSync } from 'node:fs';
const [, , BASE, step, file] = process.argv;
let bad = 0;
const ok = (c, l) => (console.log((c ? 'OK   ' : 'HATA ') + l), c || bad++);
const call = async (m, p, t, b) => {
  const r = await fetch(BASE + p, { method: m, headers: t ? { authorization: `Bearer ${t}` } : {}, ...(b !== undefined ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json() };
};
const make = async () => (await call('POST', '/v1/account')).b;
if (step === 'hazirla') {
  const d = { owner: await make(), can: await make() };
  writeFileSync(file, JSON.stringify(d));
} else {
  const { owner, can } = JSON.parse(readFileSync(file, 'utf8'));
  const M = { title: 'Özür', text: 'Beklettik.', kp: 150, key: 'yerel-deneme' };
  const eski = JSON.stringify((await call('GET', '/v1/profile', can.token)).b);
  ok((await call('GET', '/v1/profile?posta=0', can.token)).b.genel === undefined, 'mesaj yokken genel liste gitmez');
  ok((await call('POST', '/v1/owner/posta', undefined, M)).s === 401 && (await call('POST', '/v1/owner/posta', can.token, M)).s === 403, 'oturumsuz 401, sıradan hesap 403');
  ok((await call('POST', '/v1/owner/posta', owner.token, { ...M, kp: 501 })).s === 400, '501 KP 400');
  const sent = await call('POST', '/v1/owner/posta', owner.token, M);
  ok(sent.s === 201 && (await call('POST', '/v1/owner/posta', owner.token, M)).b.already === true, 'gönderildi, çift gönderim ikinci mesaj açmaz');
  const id = sent.b.mail.id;
  const yeni = await make();
  ok(JSON.stringify((await call('GET', '/v1/profile', can.token)).b) === eski, 'eski istemcinin profil yanıtı bayt bayt aynı');
  const p = (await call('GET', '/v1/profile?posta=0', can.token)).b;
  ok(p.genel?.v === 1 && p.genel.list[0].id === id && p.mail.items.length === 0, 'yeni istemci listeyi alır');
  ok((await call('GET', '/v1/profile?posta=1', can.token)).b.genel === undefined, 'sürüm aynıysa liste gitmez');
  const al = await Promise.all(Array.from({ length: 5 }, () => call('POST', '/v1/posta/al', can.token, { id })));
  ok(al.every((r) => r.s === 200 && r.b.receipt?.kp === 150), 'aynı anda 5 AL: hepsi aynı fiş');
  ok((await call('GET', '/v1/profile?posta=1', can.token)).b.mail.receipts.length === 1, 'açık fiş tek');
  ok((await call('PUT', '/v1/profile', can.token, { profile: { kp: 150, grantsDone: [id] }, baseRev: 0 })).s === 200 && (await call('POST', '/v1/posta/al', can.token, { id })).b.already === true, 'profil yazılınca fiş kapandı');
  ok((await call('POST', '/v1/posta/al', can.token, { id: 'hosgeldin' })).b.receipt?.kp === 100, 'hoş geldin 100 KP');
  ok((await call('POST', '/v1/posta/al', yeni.token, { id })).s === 403, 'mesajdan sonra açılan hesap ödülü alamaz');
  const cak = await Promise.all([call('POST', '/v1/posta/al', yeni.token, { id: 'hosgeldin' }), call('POST', '/v1/posta/sil', yeni.token, { ids: ['hosgeldin'] })]);
  ok((cak[0].s === 200) === (cak[1].b.taken?.length === 1), `aynı anda AL ve SİL: tek sonuç (${cak[0].s === 200 ? 'AL' : 'SİL'} önce)`);
  ok((await call('POST', '/v1/posta/sil', owner.token, { ids: ['hosgeldin', id] })).b.deleted?.length === 2, 'hoş geldin ve genel ödül silindi');
  const gone = (await call('GET', '/v1/profile?posta=1', owner.token)).b.mail.gone;
  ok(gone.length === 2 && (await call('POST', '/v1/posta/al', owner.token, { id })).s === 410 && (await call('POST', '/v1/posta/al', owner.token, { id: 'hosgeldin' })).s === 410, 'silinen ödül bir daha alınamaz');
  ok((await call('POST', '/v1/owner/posta/off', owner.token, { id })).s === 200 && (await call('POST', '/v1/posta/al', yeni.token, { id })).s === 410, 'geri çekilen mesaj 410');
  const son = (await call('GET', '/v1/profile?posta=1', can.token)).b.genel;
  ok(son?.v === 2 && son.list.length === 0, 'geri çekilince liste boşaldı');
  ok((await call('DELETE', '/v1/account', can.token)).s === 200 && (await call('GET', '/v1/profile?posta=0', can.token)).s === 401, 'yerel hesap silindi');
  console.log(bad ? `${bad} HATA` : 'hepsi geçti');
  process.exitCode = bad ? 1 : 0;
}
