// Yalnız yerel (workerd): dört hesapla gerçek Ustabaşı ve Paşa maçı, sıradan hesap sayacına kadar. test-yukseltme.mjs koşar
// (giriş: test-local-masamac-entry.ts). Eşikler hesaba değil teste yazılıdır: koşul değişirse burası da değişir.
const [, , BASE] = process.argv;
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const dur = (ms) => new Promise((r) => setTimeout(r, ms));
async function bagla(yol) {
  const ws = new WebSocket(BASE.replace('http', 'ws') + yol);
  const gelen = [];
  ws.onmessage = (e) => gelen.push(JSON.parse(String(e.data)));
  await new Promise((r, h) => ((ws.onopen = r), (ws.onerror = () => h(new Error(`bağlanamadı: ${yol.split('?')[0]}`)))));
  const bekle = async (f, ms = 10_000) => {
    for (let i = 0; i < ms / 20 && !gelen.some(f); i++) await dur(20);
    return gelen.find(f);
  };
  return { ws, gelen, bekle, yaz: (m) => ws.send(JSON.stringify(m)) };
}
const profil = async (h) => (await fetch(`${BASE}/v1/profile`, { headers: { authorization: `Bearer ${h.token}` } })).json();
const masaOf = async (h) => (await profil(h)).masa;
const seriOf = async (h) => (await profil(h)).seri;
const ver = (h, table, n, xp) => fetch(`${BASE}/__yerel/masa?id=${h.id}&table=${table}&n=${n}&xp=${xp}`);

const h = [];
for (let i = 0; i < 4; i++) h.push(await (await fetch(`${BASE}/v1/account`, { method: 'POST' })).json());

/** Masaya giriş denemesi: sıraya alındı mı, geri mi çevrildi. */
async function kapi(x, table) {
  const s = await bagla('/mm');
  s.yaz({ t: 'queue', name: 'Deneme', table, acc: x.token });
  const m = await s.bekle((y) => y.t === 'queued' || y.t === 'matchFailed');
  s.ws.close();
  await dur(100);
  return m;
}

async function mac(table, ucret) {
  const once = await Promise.all(h.map(masaOf));
  const seriOnce = await Promise.all(h.map(seriOf));
  const mm = await Promise.all(h.map(() => bagla('/mm')));
  mm.forEach((s, i) => s.yaz({ t: 'queue', name: `P${i}`, pref: 'short', table, acc: h[i].token }));
  const soru = await Promise.all(mm.map((s) => s.bekle((m) => m.t === 'match')));
  ok(soru.every((m) => m?.seats.length === 4 && m.seats.every((x) => !x.bot)), `${table}: dört hesap eşleşti`, mm.map((s) => s.gelen.at(-1)?.t));
  mm.forEach((s) => s.yaz({ t: 'accept' }));
  const hazir = await Promise.all(mm.map((s) => s.bekle((m) => m.t === 'matchReady')));
  const oda = await Promise.all(hazir.map((r) => bagla(`/ws?code=${r.code}`)));
  oda.forEach((s, i) => {
    s.yaz({ t: 'join', code: hazir[i].code, name: `P${i}`, ticket: hazir[i].ticket });
    s.yaz({ t: 'tester', token: h[i].token });
  });
  await Promise.all(oda.map((s) => s.bekle((m) => m.t === 'economy' && m.kind !== 'fee', 50_000)));
  const para = oda.map((s) => s.gelen.filter((m) => m.t === 'economy'));
  const kazanan = para.map((p) => p[1]?.kind === 'pot');
  const pay = Math.floor((4 * ucret) / kazanan.filter(Boolean).length);
  ok(para.every((p) => p.length === 2 && p[0].kind === 'fee' && p[0].amount === ucret && p.every((m) => m.table === table)), `${table}: giriş ücreti ${ucret}`, para);
  ok(kazanan.includes(true) && para.every((p, i) => (kazanan[i] ? p[1].amount === pay : p[1]?.kind === 'lost' && p[1].amount === ucret)), `${table}: pot dağıldı`, para);
  await dur(500);
  const son = await Promise.all(h.map(masaOf));
  const say = (v) => v.tables[table] ?? { games: 0, wins: 0 };
  ok(son.every((v, i) => say(v).games === say(once[i]).games + 1 && say(v).wins === say(once[i]).wins + (kazanan[i] ? 1 : 0) && v.xp > once[i].xp), `${table}: hesap sayaçları`, son);
  const seri = await Promise.all(h.map(seriOf));
  ok(seri.every((v, i) => v.simdi === (kazanan[i] ? seriOnce[i].simdi + 1 : 0) && v.en === Math.max(seriOnce[i].en, v.simdi)), `${table}: galibiyet serisi`, seri);
  // eşleşme penceresi ve masa: herkesin maçtan önceki serisi, 0 ise alan yok
  const alan = (x) => [x.seri ?? 0, x.enSeri ?? 0].join('/');
  const bek = seriOnce.map((v) => `${v.simdi}/${v.en}`);
  const ad = (l) => Object.fromEntries(l.map((x) => [x.name, alan(x)]));
  const masada = oda[0].gelen.filter((m) => m.t === 'state').at(-1).view.players;
  ok([soru[0].seats, masada].every((l) => bek.every((b, i) => ad(l)[`P${i}`] === b)), `${table}: seri eşleşmede ve masada`, [bek, soru[0].seats.map(alan), masada.map(alan)]);
  for (const s of [...mm, ...oda]) s.ws.close();
  return kazanan;
}

await Promise.all(h.map((x) => ver(x, 'usta', 7, 2800))); // seviye 20'nin üstü; Ağa'ya bir galibiyet eksik
ok((await kapi(h[0], 'aga'))?.reason === 'kilit' && (await kapi(h[0], 'pasa'))?.reason === 'kilit', 'Ustabaşı maçından önce Ağa ve Paşa kilitli');
const u = await mac('ustabasi', 5000);
const aga = [];
for (const x of h) aga.push(await kapi(x, 'aga'));
ok(aga.every((m, i) => (u[i] ? m?.t === 'queued' : m?.reason === 'kilit')), 'Ustabaşı galibiyeti Ağa koşuluna sayıldı, kaybedene Ağa kilitli', aga);
await Promise.all(h.map((x) => ver(x, 'aga', 10, 0)));
await mac('pasa', 25000);
console.log(`${iyi} geçti, ${bad} hata`);
process.exit(bad ? 1 : 0);
