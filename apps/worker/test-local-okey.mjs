// Elle çalıştırılır, yalnız yerel (workerd). Okeyle bitiş ödülü: oda bildirimi → posta kutusu → AL → fişin kapanması.
//   npx wrangler dev apps/worker/test-local-72-entry.ts -c wrangler.jsonc --local --port 8793 --persist-to <boş dizin>
//   node apps/worker/test-local-okey.mjs http://127.0.0.1:8793
const B = process.argv[2] ?? 'http://127.0.0.1:8793';
let bad = 0;
const ok = (c, l) => (console.log((c ? 'OK   ' : 'HATA ') + l), c || bad++);
const call = async (m, p, t, b) => {
  const r = await fetch(B + p, { method: m, headers: t ? { authorization: `Bearer ${t}` } : {}, ...(b !== undefined ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json() };
};
const { id, token } = (await call('POST', '/v1/account')).b;
const done = (q) => fetch(`${B}/__yerel/gameDone?id=${encodeURIComponent(id)}&${q}`);
const box = async () => (await call('GET', '/v1/profile?posta=0', token)).b;
ok((await fetch(B + '/v1/surum').then((r) => r.json())).protokol.includes('okeyPosta'), 'sürüm ucu ödülü bildiriyor');
await done('hands=5&place=1&okeys=1');
ok((await box()).mail.items.length === 0, 'eski istemci: mesaj yazılmaz');
const p0 = (await box()).pass.pts;
await done('hands=5&place=1&okeys=2&mail=o:a');
const p1 = (await box()).pass.pts;
await done('hands=5&place=1&okeys=2&mail=o:a');
const b = await box();
ok(b.mail.items.length === 1 && b.mail.items[0].kp === 100 && b.mail.items[0].k === 'bilgi', `tek mesaj: ${b.mail.items[0]?.text}`);
ok(p1 > p0 && b.pass.pts === p1, 'aynı bildirim ikinci kez: mesaj da sezon puanı da eklenmez');
await done('hands=5&place=3&okeys=0&mail=o:b');
ok((await box()).mail.items.length === 1, 'okeyle bitiş yoksa mesaj yok');
const al = await Promise.all([1, 2, 3].map(() => call('POST', '/v1/posta/al', token, { id: 'o:a' })));
ok(al.every((r) => r.b.receipt?.kp === 100) && (await box()).mail.receipts.length === 1, 'aynı anda 3 AL: tek fiş');
ok((await call('PUT', '/v1/profile', token, { profile: { kp: 100, grantsDone: ['o:a'] }, baseRev: (await box()).rev })).s === 200, 'profil yazıldı');
ok((await call('POST', '/v1/posta/al', token, { id: 'o:a' })).b.already === true && (await box()).mail.receipts.length === 0, 'fiş kapandı, ikinci kez alınamaz');
ok((await box()).ciftOkey === undefined, 'tek okeyle rozet yok');
await done('hands=5&place=1&okeys=1&cifts=1&mail=o:c');
const c = await box();
ok(c.mail.items[0].kp === 150 && Math.abs(c.ciftOkey - Date.now() - 7 * 86_400_000) < 60_000, `çift okey: ${c.mail.items[0]?.text} Rozet 7 gün`);
console.log(bad ? `${bad} HATA` : 'hepsi geçti');
process.exitCode = bad ? 1 : 0;
