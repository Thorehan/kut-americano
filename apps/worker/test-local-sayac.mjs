// Yalnız yerel (workerd): günlük toplam sayaçlar (core/sayac.ts). test-yukseltme.mjs koşar: kapali → ac → yine.
// HESAPLAR: önceki sürümün hesapları (a: yapımcı, b: test oyuncusu). Sayılar günlere bölünmeden toplanır (gece yarısı koşusu).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const [, , BASE, ADIM, DOSYA] = process.argv;
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const call = async (m, p, t, b) => {
  const r = await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: `Bearer ${t}` } : {}) }, ...(b !== undefined ? { body: JSON.stringify(b) } : {}) });
  return { s: r.status, b: await r.json().catch(() => ({})) };
};
const dur = (ms) => new Promise((r) => setTimeout(r, ms));
const { a, b } = JSON.parse(readFileSync(process.env.HESAPLAR, 'utf8'));
const d = existsSync(DOSYA) ? JSON.parse(readFileSync(DOSYA, 'utf8')) : {};
const oku = (t = a.token) => call('GET', '/v1/owner/sayac', t);
const ac = async () => (await call('POST', '/v1/account')).b;
const profil = (t) => call('GET', '/v1/profile?posta=0', t);
const yaz = async (t, el, badges = []) => call('PUT', '/v1/profile', t, { profile: { name: 'Deneme', stats: { roundsPlayed: el }, badges }, baseRev: (await profil(t)).b.rev });
const ALAN = ['yeni', 'gelen', 'oynayan', 'ilkEl', 'ogretici', 'davet', 'oda', 'katilan', 'don1', 'don7'];
const toplam = async () => {
  const r = await oku();
  return Object.fromEntries(ALAN.map((k) => [k, (r.b.gunler ?? []).reduce((n, g) => n + g[k], 0)]));
};
/** Sayım yanıttan sonra yapılır: beklenen sayıya ulaşınca kısa süre daha beklenir (fazlası gelmesin). */
const bekle = async (ad, x) => {
  const hedef = JSON.stringify({ ...Object.fromEntries(ALAN.map((k) => [k, 0])), ...x });
  for (let i = 0; i < 40 && JSON.stringify(await toplam()) !== hedef; i++) await dur(100);
  await dur(400);
  const t = await toplam();
  ok(JSON.stringify(t) === hedef, ad, t);
};
const baglan = async (yol, ilk, token) => {
  const ws = new WebSocket(`${BASE.replace('http', 'ws')}/ws?${yol}`);
  const gelen = [];
  ws.onmessage = (e) => gelen.push(JSON.parse(String(e.data)));
  await new Promise((r, h) => ((ws.onopen = r), (ws.onerror = h)));
  ws.send(JSON.stringify(ilk));
  for (let i = 0; i < 100 && !gelen.some((m) => m.code); i++) await dur(100);
  for (let i = 0; i < 2; i++) ws.send(JSON.stringify({ t: 'tester', token }));
  return { ws, code: gelen.find((m) => m.code)?.code };
};

if (ADIM === 'kapali') {
  ok((await oku()).s === 404 && (await oku(b.token)).s === 404, 'kapalı: uç yok');
  d.eski = await ac();
  ok((await yaz(d.eski.token, 1)).s === 200, 'kapalı: hesap ve profil çalışır');
  writeFileSync(DOSYA, JSON.stringify(d));
} else if (ADIM === 'ac') {
  ok((await oku(null)).s === 401 && (await oku(b.token)).s === 403 && (await oku(d.eski.token)).s === 403, 'yalnız yapımcı okur');
  ok((await oku(`${a.id}.${'x'.repeat(40)}`)).s === 401, 'yanlış anahtar okuyamaz');
  const bos = await oku();
  ok(bos.s === 200 && bos.b.gunler.length === 0, 'kapalıyken hiçbir şey yazılmamış', bos);
  await yaz(a.token, 900);
  await profil(b.token);
  await bekle('yapımcı ve test oyuncusu sayılmaz', {});
  await profil(d.eski.token);
  await bekle('sayımdan önceki hesap yalnız gelen', { gelen: 1 });
  d.yeni = await ac();
  await Promise.all([profil(d.yeni.token), profil(d.yeni.token), profil(d.yeni.token)]);
  await bekle('yeni hesap; aynı anda üç açılış tek kişi', { yeni: 1, gelen: 2 });
  await yaz(d.yeni.token, 0, ['tutorial']);
  await yaz(d.yeni.token, 1, ['tutorial']);
  await yaz(d.yeni.token, 2, ['tutorial']);
  await bekle('öğretici, ilk el ve oynayan birer kez', { yeni: 1, gelen: 2, oynayan: 1, ilkEl: 1, ogretici: 1 });
  const cok = await Promise.all(Array.from({ length: 12 }, ac));
  await bekle('aynı anda on iki hesap eksiksiz sayılır', { yeni: 13, gelen: 14, oynayan: 1, ilkEl: 1, ogretici: 1 });
  const code = (await call('GET', '/v1/friends', d.eski.token)).b.code;
  const c = await call('POST', '/v1/referral/claim', cok[0].token, { code });
  const c2 = await call('POST', '/v1/referral/claim', cok[0].token, { code });
  ok(c.s === 200 && c2.s !== 200, 'davet bir kez alınır', [c, c2]);
  const K = { name: 'Deneme', card: { level: 1, badges: 0, games: 0, wins: 0 } };
  const oda = await baglan('new=1', { t: 'create', mode: 'solo', ruleOrder: 'classic', ...K }, cok[1].token);
  const iki = await baglan(`code=${oda.code}`, { t: 'join', code: oda.code, ...K }, cok[2].token);
  const uc = await baglan(`code=${oda.code}`, { t: 'join', code: oda.code, ...K }, b.token);
  await bekle('davet, oda kuran ve katılan; test oyuncusu katılsa da sayılmaz', { yeni: 13, gelen: 14, oynayan: 1, ilkEl: 1, ogretici: 1, davet: 1, oda: 1, katilan: 1 });
  for (const x of [oda, iki, uc]) x.ws.close();
  const ham = JSON.stringify((await oku()).b);
  ok(![a, b, d.eski, d.yeni, ...cok].some((h) => ham.includes(h.id)) && !JSON.stringify((await profil(d.yeni.token)).b).includes('sayac'), 'tabloda kimlik, profilde işaret yok');
  const sil = await call('DELETE', '/v1/account', cok[3].token);
  ok(sil.s === 200 && (await profil(cok[3].token)).s === 401, 'sayılmış hesap silinebilir');
  d.son = await toplam();
  writeFileSync(DOSYA, JSON.stringify(d));
} else {
  // aradaki kapalı aşamada uç yine 404'tür; yeniden açılınca sayılar yerinde
  await profil(d.yeni.token);
  await dur(500);
  const t = await toplam();
  ok(JSON.stringify({ ...t, gelen: 0, don1: 0 }) === JSON.stringify({ ...d.son, gelen: 0, don1: 0 }), 'yeniden açılınca sayılar yerinde', t);
}
console.log(`${iyi} geçti, ${bad} hata`);
process.exit(bad ? 1 : 0);
