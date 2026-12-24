// Elle çalıştırılır, yalnız yerel (workerd): parça kutuları ve önceki sürümün yazdığı hesaplar. Hepsi aynı --persist-to ile.
// Giriş dosyası test-local-72-entry.ts (Küt Pass her ay açık + oyun sonu tetiği). Aşamalar:
//   1) önceki sürümün kopyasında: node test-local-parca.mjs <adres> yaz <dosya>   (anahtarlar yalnız dosyada)
//   2) yeni sürüm, PARCA yok:     … bak <dosya>
//   3) PARCA=test:                … test <dosya>    (YEREL_KOD ortam değişkeni sunucudaki TEST_KODU ile aynı)
//   4) PARCA=1:                   … acik <dosya>
//   5) PARCA=dur:                 … dur <dosya>
// PARCA_AYAR her aşamada verilir; değerleri depoya yazılmaz.
import { readFileSync, writeFileSync } from 'node:fs';
const [, , BASE, step, file] = process.argv;
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const call = async (m, p, t, b) => {
  const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) }, ...(b !== undefined ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json().catch(() => ({})) };
};
const oku = (x) => call('GET', '/v1/profile?posta=0&parca=1', x.token);
const kademe = (x, tier) => call('POST', '/v1/pass/claim', x.token, { lane: 'free', tier });
const caps = async () => (await call('GET', '/v1/surum')).b.protokol;
const passKutu = (r) => (r.b.parca?.kutular ?? []).filter((k) => k.k === 'pass');
const oyunBitir = (x) => fetch(`${BASE}/__yerel/gameDone?id=${x.id}&hands=15&place=1&okeys=2`);

if (step === 'yaz') {
  const sfx = Math.random().toString(36).slice(2, 5);
  const make = async (ad) => {
    const name = `${ad} ${sfx}`;
    const a = (await call('POST', '/v1/account')).b;
    const kart = { name, level: 3, badges: 1, games: 4, wins: 1 };
    const profile = { name, kp: 777, ownedThemes: ['felt-gece'], stats: { games: 4 } };
    const put = await call('PUT', '/v1/profile', a.token, { profile, baseRev: 0, card: kart, nameApi: 1 });
    const set = await call('POST', '/v1/name', a.token, { name });
    return { id: a.id, token: a.token, name, profile, iyi: put.s === 200 && set.s === 200 };
  };
  const d = { a: await make('Ada'), b: await make('Bora') };
  ok(d.a.iyi && d.b.iyi, 'hesap, profil ve ad');
  const code = (await call('GET', '/v1/friends', d.b.token)).b.code;
  await call('POST', '/v1/friends/request', d.a.token, { code });
  const inc = (await call('GET', '/v1/friends', d.b.token)).b.incoming?.[0];
  ok((await call('POST', '/v1/friends/respond', d.b.token, { ref: inc?.ref, accept: true })).s === 200, 'arkadaşlık');
  for (let i = 0; i < 40 && ((await oku(d.a)).b.pass?.tier ?? 0) < 9; i++) await oyunBitir(d.a);
  ok((await kademe(d.a, 3)).b.reward?.kp === 60, 'Pass 3. kademe alındı');
  const r = await oku(d.a);
  d.once = { rev: r.b.rev, counts: r.b.counts, masa: r.b.masa, pts: r.b.pass?.pts };
  ok(r.b.pass?.tier >= 9 && r.b.pass.claimed.includes(3), 'Pass puanı kayıtlı', r.b.pass);
  writeFileSync(file, JSON.stringify(d));
} else {
  const d = JSON.parse(readFileSync(file, 'utf8'));
  const c = await caps();
  const r = await oku(d.a);
  ok(r.s === 200 && r.b.name === d.a.name && JSON.stringify(r.b.profile) === JSON.stringify(d.a.profile), 'profil ve ad aynen duruyor', r.b);
  ok(r.b.pass.claimed.includes(3) && r.b.pass.pts >= d.once.pts, 'Pass kaydı duruyor', r.b.pass);
  ok((await call('GET', '/v1/friends', d.a.token)).b.friends?.some((f) => f.card?.name === d.b.name), 'arkadaşlık duruyor');

  if (step === 'bak') {
    ok(JSON.stringify([r.b.rev, r.b.counts, r.b.masa]) === JSON.stringify([d.once.rev, d.once.counts, d.once.masa]), 'sayılar değişmedi', [d.once, r.b]);
    ok(!c.includes('parca') && !('parca' in r.b) && !('kutu' in r.b.pass), 'kapalı: duyuru ve alan yok', c);
    const s = [];
    for (const op of ['ac', 'birlestir', 'gun', 'al', 'video', 'goruldu', 'test']) s.push((await call('POST', `/v1/parca/${op}`, d.a.token, {})).s);
    ok(s.every((x) => x === 404), 'kapalı: uçlar 404', s);
    ok((await call('PUT', '/v1/profile', d.b.token, { profile: d.b.profile, baseRev: (await oku(d.b)).b.rev })).s === 200, 'profil yeni sürümle yazılır');
  } else if (step === 'test') {
    ok(!c.includes('parca') && !('parca' in r.b) && !('kutu' in r.b.pass), 'sıradan hesap hiçbir şey görmez');
    const t = (await call('POST', '/v1/account')).b;
    ok((await call('POST', '/v1/redeem', t.token, { code: process.env.YEREL_KOD })).b.reward?.tester === true, 'test oyuncusu girişi');
    const v = await oku(t);
    ok(!!v.b.parca && v.b.pass.kutu?.length === 4, 'test oyuncusu görünümü alır', v.b.parca);
    const ver = await call('POST', '/v1/parca/test', t.token, { op: 'ver', k: 'pass', sonuc: 'parca' });
    ok(ver.s === 200 && passKutu(ver).length === 1, 'test aracı kutu verir', ver.b);
    const ac = await call('POST', '/v1/parca/ac', t.token, { id: ver.b.kutu });
    ok(ac.b.sonuc?.tur === 'parca', 'kutudan parça çıkar', ac.b);
    ok((await call('POST', '/v1/parca/test', d.a.token, { op: 'ver' })).s === 404, 'sıradan hesaba uç kapalı');
  } else if (step === 'acik') {
    ok(c.includes('parca') && r.b.pass.kutu?.join() === '3,9,21,27', 'açık: duyuru ve kutulu kademeler', r.b.pass);
    ok(passKutu(r).length === 1 && passKutu(await oku(d.a)).length === 1, 'önceden alınan kademenin kutusu bir kez geldi', r.b.parca);
    const iki = await Promise.all([kademe(d.a, 9), kademe(d.a, 9)]);
    ok(iki.every((x) => x.s === 200 && x.b.reward.kp > 0) && iki.filter((x) => !x.b.already).length === 1, 'aynı anda iki kez alma: ödül bir kez', iki);
    ok(passKutu(await oku(d.a)).length === 2, '9. kademenin kutusu tek', iki);
    const id = passKutu(r)[0]?.id;
    const ac = await Promise.all([call('POST', '/v1/parca/ac', d.a.token, { id }), call('POST', '/v1/parca/ac', d.a.token, { id })]);
    ok(ac.every((x) => x.s === 200) && JSON.stringify(ac[0].b.sonuc) === JSON.stringify(ac[1].b.sonuc), 'aynı anda iki kez açma: aynı sonuç', ac);
    const son = await oku(d.a);
    ok(passKutu(son).length === 1, 'açılan kutu geri gelmez', son.b.parca);
    const gerek = son.b.parca.video?.gerek; // PARCA_AYAR'da video varsa (denemede ara: 0)
    if (gerek) {
      let v;
      for (let i = 1; i <= gerek; i++) v = await Promise.all([1, 2].map(() => call('POST', '/v1/parca/video', d.a.token, { key: `deneme-${i}` })));
      ok(v.every((x) => x.s === 200 && x.b.kutu), 'günün son videosu kutu verir', v);
      await call('POST', '/v1/parca/video', d.a.token, { key: 'deneme-fazla' });
      const w = (await oku(d.a)).b.parca;
      ok(w.kutular.filter((k) => k.k === 'video').length === 1 && w.video.kutu === true, 'günde tek video kutusu', w);
    } else console.log('ATLANDI video (ayarda yok)');
    ok((await call('PUT', '/v1/profile', d.b.token, { profile: d.b.profile, baseRev: (await oku(d.b)).b.rev })).b.parca !== undefined, 'profil yazma yanıtında görünüm');
  } else if (step === 'dur') {
    ok(!!r.b.parca && !('kutu' in r.b.pass) && r.b.parca.gunAcik === false, 'dur: eldekiler görünür, yeni kutu yok', r.b);
    const k = passKutu(r)[0];
    ok((await call('POST', '/v1/parca/ac', d.a.token, { id: k?.id })).s === 200, 'dur: bekleyen kutu açılır');
    ok(!('parca' in (await oku(d.b)).b), 'dur: parçası olmayan hesap görmez');
  } else ok(false, 'bilinmeyen aşama');
}
console.log(`${iyi} geçti, ${bad} hata`);
process.exitCode = bad ? 1 : 0;
