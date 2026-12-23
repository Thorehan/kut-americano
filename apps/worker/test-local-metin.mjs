// Elle çalıştırılır, yalnız yerel (workerd): mesaj formu, oyuncu bildirme, hazır mesaj ve silme izleri. Üç aşama, aynı --persist-to:
//   1) ayarlar yokken: node apps/worker/test-local-metin.mjs <adres> kapali <dosya>   (hesapları açar; anahtarlar yalnız dosyada)
//   2) `--var OWNER_IDS:<ekrana yazılan kimlik> --var DESTEK:1 --var BILDIR:1 --var HAZIR_MESAJ:1 --var HAREKETSIZ_SIL:1`: … acik <dosya>
//   3) aynı ayarlarla yeniden açılınca: … kalan <dosya>
import { readFileSync, writeFileSync } from 'node:fs';
const [, , BASE, step, file] = process.argv;
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const call = async (m, p, t, b) => {
  const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) }, ...(b !== undefined ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json().catch(() => ({})) };
};
const kart = (name) => ({ name, level: 2, badges: 0, games: 2, wins: 0 });
const make = async (name) => {
  const a = (await call('POST', '/v1/account')).b;
  const put = await call('PUT', '/v1/profile', a.token, { profile: { name, kp: 100 }, baseRev: 0, card: kart(name), nameApi: 1 });
  const set = await call('POST', '/v1/name', a.token, { name });
  return { id: a.id, token: a.token, name, put: put.s, set: set.s };
};
const caps = async () => (await call('GET', '/v1/surum')).b.protokol;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const YENI = ['destek', 'bildir', 'hazirmesaj'];

if (step === 'kapali') {
  const sfx = Math.random().toString(36).slice(2, 5);
  const d = { owner: await make('Sahip ' + sfx), a: await make('Ada ' + sfx), b: await make('Bora ' + sfx) };
  ok([d.owner, d.a, d.b].every((x) => x.put === 200 && x.set === 200), 'hesap açma, profil yazma ve ad', d);
  const p = await call('GET', '/v1/profile?posta=0', d.a.token);
  ok(p.s === 200 && p.b.profile.kp === 100 && p.b.rev === 1, 'profil geri okunur', p);
  ok((await call('PUT', '/v1/profile', d.a.token, { profile: { name: d.a.name, kp: 120 }, baseRev: 1, card: kart(d.a.name) })).s === 200, 'ikinci profil yazması');
  const c = await caps();
  ok(!YENI.some((x) => c.includes(x)), 'yeni yetenekler duyurulmaz', c);
  const uclar = [['POST', '/v1/destek'], ['POST', '/v1/bildir'], ['GET', '/v1/mesaj'], ['POST', '/v1/mesaj'], ['GET', '/v1/owner/kutu'], ['POST', '/v1/owner/kutu/durum']];
  const s = [];
  for (const [m, u] of uclar) s.push((await call(m, u, d.a.token, m === 'POST' ? {} : undefined)).s);
  ok(s.every((x) => x === 404), 'yeni uçların hepsi 404', s);
  const code = (await call('GET', '/v1/friends', d.b.token)).b.code;
  ok((await call('POST', '/v1/friends/request', d.a.token, { code })).b.state === 'sent', 'arkadaşlık isteği');
  const inc = (await call('GET', '/v1/friends', d.b.token)).b.incoming[0];
  ok((await call('POST', '/v1/friends/respond', d.b.token, { ref: inc.ref, accept: true })).s === 200, 'istek kabul');
  writeFileSync(file, JSON.stringify(d));
  console.log('OWNER=' + d.owner.id);
} else {
  const d = JSON.parse(readFileSync(file, 'utf8'));
  const ref = async (x, name) => (await call('GET', '/v1/friends', x.token)).b.friends?.find((f) => f.card?.name === name)?.ref;
  if (step === 'acik') {
    const c = await caps();
    ok(YENI.every((x) => c.includes(x)), 'yeni yetenekler duyurulur', c);
    const M = { tur: 'hata', text: 'Taş kaydı.', key: 'anahtar-1' };
    ok((await call('POST', '/v1/destek', undefined, M)).s === 401, 'oturumsuz mesaj 401');
    const iki = await Promise.all([call('POST', '/v1/destek', d.a.token, M), call('POST', '/v1/destek', d.a.token, M)]);
    ok(iki.every((r) => r.s < 300), 'mesaj gönderildi (aynı anda iki kez)', iki);
    ok((await call('GET', '/v1/owner/kutu', d.a.token)).s === 403, 'sıradan hesap kutuyu göremez');
    let l = (await call('GET', '/v1/owner/kutu?tur=mesaj', d.owner.token)).b;
    ok(l.list?.length === 1 && l.list[0].text === M.text && l.list[0].ad === d.a.name, 'kutuda tek mesaj', l);
    const y = { ref: l.list[0].ref, text: 'Baktık, düzelttik.', key: 'yanit-1' };
    ok((await call('POST', '/v1/owner/kutu/yanit', d.owner.token, y)).s === 200, 'yapımcı yanıtladı');
    const posta = (await call('GET', '/v1/profile?posta=0', d.a.token)).b.mail.items;
    ok(posta.filter((x) => x.text === y.text).length === 1, "yanıt oyuncunun Posta'sında", posta);

    const ab = await ref(d.a, d.b.name);
    const ba = await ref(d.b, d.a.name);
    ok(ab && ba, 'arkadaşlar birbirini görür');
    const g = await call('POST', '/v1/mesaj', d.a.token, { ref: ab, m: 'mac', key: 'gonder-1' });
    const g2 = await call('POST', '/v1/mesaj', d.a.token, { ref: ab, m: 'mac', key: 'gonder-1' });
    ok(g.s === 200 && g2.b.at === g.b.at, 'hazır mesaj gider, yinelenen istek ikinciyi yazmaz', [g, g2]);
    let v = (await call('GET', '/v1/mesaj', d.b.token)).b;
    ok(v.list.length === 1 && v.list[0].m === 'mac' && v.yeni[ba] === 1, 'karşı tarafta okunmamış 1', v);
    await call('POST', '/v1/mesaj/okundu', d.b.token, { ref: ba, at: v.list[0].at });
    v = (await call('GET', '/v1/mesaj', d.b.token)).b;
    ok(Object.keys(v.yeni).length === 0, 'okundu sayılır', v);
    ok((await call('POST', '/v1/mesaj', d.a.token, { ref: ab, m: 'serbest yazı', key: 'gonder-2' })).s === 400, 'serbest yazı gitmez');
    await call('POST', '/v1/mesaj/ayar', d.b.token, { kapali: true });
    ok((await call('POST', '/v1/mesaj', d.a.token, { ref: ab, m: 'selam', key: 'gonder-3' })).b.reason === 'kapali', 'mesaj almayan arkadaş');

    ok((await call('POST', '/v1/bildir', d.a.token, { ref: ab, neden: 'ad' })).s === 200, 'oyuncu bildirildi');
    l = (await call('GET', '/v1/owner/kutu?tur=bildirim', d.owner.token)).b;
    ok(l.list?.length === 1 && l.list[0].kisi === 1 && l.list[0].ad === d.b.name, 'bildirim kutuda', l);
    ok(!JSON.stringify(l).includes(d.a.id) && !JSON.stringify(l).includes(d.b.id), 'yanıtta hesap kimliği yok');
    ok((await call('POST', '/v1/owner/kutu/ad', d.owner.token, { ref: l.list[0].ref })).s === 200, 'uygunsuz ad kaldırıldı');
    const p = (await call('GET', '/v1/profile?posta=0', d.b.token)).b;
    ok(p.name !== d.b.name && p.mail.items.some((x) => x.title === 'Oyun adın kaldırıldı'), 'oyuncunun adı gitti, haberi geldi', p);

    ok((await call('DELETE', '/v1/account', d.a.token)).s === 200, 'hesap silindi');
    await wait(4000);
    ok((await call('GET', '/v1/profile', d.a.token)).s === 401, 'silinen hesap açılmaz');
    ok((await call('GET', '/v1/friends', d.b.token)).b.friends.length === 0, 'arkadaşın listesinden düştü');
    v = (await call('GET', '/v1/mesaj', d.b.token)).b;
    ok(v.list.length === 0, 'konuşma karşı tarafta da silindi', v);
    l = (await call('GET', '/v1/owner/kutu', d.owner.token)).b;
    ok(l.list.length === 0, 'mesajı ve yaptığı bildirim kutudan silindi', l);
  } else {
    ok((await call('GET', '/v1/profile', d.b.token)).s === 200 && (await call('GET', '/v1/profile', d.owner.token)).s === 200, 'yeniden başlatınca diğer hesaplar duruyor (hareketsizlik silmesi açık)');
    ok((await call('GET', '/v1/profile', d.a.token)).s === 401, 'silinen hesap geri gelmedi');
    ok((await call('GET', '/v1/mesaj', d.b.token)).b.kapali === true, 'mesaj ayarı kalıcı');
  }
}
console.log(bad ? `${bad} HATA, ${iyi} OK` : `hepsi geçti (${iyi})`);
process.exitCode = bad ? 1 : 0;
