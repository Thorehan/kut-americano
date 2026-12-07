// Elle çalıştırılır, yalnız yerel (workerd). İki aşama, sahip kimliği iki aşama arasında `--var` ile verilir:
//   1) `wrangler dev --local --persist-to <dizin>` → `node apps/worker/test-local-64.mjs <adres> hazirla <dosya>`
//      (bir hesap açar; kimliği ve anahtarı yalnız <dosya>ya yazar, ekrana anahtar basılmaz)
//   2) aynı --persist-to ile `wrangler dev --local --var OWNER_IDS:<kimlik>` → `node … <adres> dene <dosya>`
// §64: R1 (oda adı/yapımcı işaretini sunucu yazar), anahtar sızmaz, R2 tester alanı, R3/R4 ad reddi.
// §65 R5 (`r5-hazirla` / `r5`): yapımcı test oyuncusunu kaldırır / geri verir (aşağıda; geçici sahte kod girişiyle).
import { readFileSync, writeFileSync } from 'node:fs';
import { WebSocket } from 'ws';

const B = process.argv[2] ?? 'http://127.0.0.1:8790';
const step = process.argv[3];
const file = process.argv[4];
const WS = B.replace(/^http/, 'ws');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const out = [];
const ok = (cond, label, extra = '') => {
  n++;
  out.push(`${cond ? 'OK  ' : 'HATA'} ${label}${extra ? ' · ' + extra : ''}`);
  if (!cond) process.exitCode = 1;
};
async function api(method, path, body, tok) {
  const r = await fetch(B + path, {
    method,
    headers: { ...(tok ? { authorization: 'Bearer ' + tok } : {}), 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const card = (name) => ({ name, level: 4, badges: 1, games: 3, wins: 1 });
async function account(name) {
  const a = await api('POST', '/v1/account');
  const tok = a.body.token;
  const put = await api('PUT', '/v1/profile', { profile: { name }, baseRev: 0, card: card(name), nameApi: 1 }, tok);
  return { id: a.body.id, tok, put };
}

if (step === 'hazirla') {
  const o = await account('Hazırlık');
  writeFileSync(file, JSON.stringify({ id: o.id, tok: o.tok }));
  console.log(o.id); // yalnız kimlik (anahtar değil): --var OWNER_IDS:<kimlik>
  process.exit(0);
}

class Sock {
  constructor(url) {
    this.msgs = [];
    this.raw = [];
    this.waiters = [];
    this.ws = new WebSocket(url, { origin: 'http://localhost:5173' }); // ALLOWED_ORIGINS'teki yerel köken
    this.ws.addEventListener('message', (e) => {
      this.raw.push(String(e.data));
      const m = JSON.parse(String(e.data));
      this.msgs.push(m);
      this.waiters = this.waiters.filter((w) => (w.pred(m) ? (w.res(m), false) : true));
    });
  }
  open() {
    return new Promise((r, j) => {
      this.ws.addEventListener('open', () => r());
      this.ws.addEventListener('error', (e) => j(e));
    });
  }
  send(m) {
    this.ws.send(JSON.stringify(m));
  }
  wait(t, pred = () => true, ms = 8000) {
    const f = this.msgs.find((m) => m.t === t && pred(m));
    if (f) return Promise.resolve(f);
    return new Promise((res) => {
      const w = { pred: (m) => m.t === t && pred(m), res };
      this.waiters.push(w);
      setTimeout(() => res(null), ms);
    });
  }
  close() {
    this.ws.close();
  }
}

// §64 kuru sayım: `sayim-hazirla <dosya2>` yeni yapımcı hesabı açar (kimliği basar); Worker `--var OWNER_IDS:<o>`
// ile yeniden başlar; `sayim <dosya> <dosya2>`: eski yapımcının "Thorehan" adı yalnız yeni yapımcının listesine düşer.
if (step === 'sayim-hazirla') {
  const o = await account('Yeni Yapımcı');
  writeFileSync(file, JSON.stringify({ id: o.id, tok: o.tok }));
  console.log(o.id);
  process.exit(0);
}
if (step === 'sayim') {
  const old = JSON.parse(readFileSync(file, 'utf8'));
  const neu = JSON.parse(readFileSync(process.argv[5], 'utf8'));
  const g = await api('GET', '/v1/profile', null, old.tok);
  ok(g.status === 200 && g.body.name === 'Thorehan' && g.body.owner === undefined, 'eski yapımcı artık yapımcı değil; adı aynen duruyor', JSON.stringify({ name: g.body.name, owner: g.body.owner }));
  ok(g.body.nameLost === undefined && !JSON.stringify(g.body).toLowerCase().includes('audit'), 'oyuncuya hiçbir alan gitmez (nameLost yok)');
  await api('GET', '/v1/profile', null, old.tok);
  ok((await api('GET', '/v1/owner/testers', null, old.tok)).status === 403, 'liste yapımcı olmayana 403');
  const l = await api('GET', '/v1/owner/testers', null, neu.tok);
  const rows = l.body.nameAudit ?? [];
  const row = rows.find((r) => r.name === 'Thorehan');
  ok(l.status === 200 && !!row && row.reason === 'reserved' && row.short === `K-${old.id.slice(1, 5).toUpperCase()}`, 'yeni yapımcının listesinde: Thorehan · ayrılmış · kısa kimlik', JSON.stringify(rows));
  ok(!JSON.stringify(l.body).includes(old.id), 'listede tam kimlik yok');
  ok(rows.filter((r) => r.name === 'Thorehan').length === 1, 'iki açılış tek satır');
  console.log(out.join('\n'));
  console.log(`${out.filter((x) => x.startsWith('OK')).length}/${n} geçti`);
  process.exit(process.exitCode ?? 0);
}

// §65 R5: yapımcı test oyuncusunu elle kaldırır / geri verir. Depoda gerçek test kodu yok (yalnız özeti):
// Worker, yerelde sahte test kodu ekleyen geçici bir girişle başlatılır (commit'lenmez; K10'daki gibi).
//   `r5-hazirla <dosya>` yapımcı hesabı açar (kimliği basar) → Worker `--var OWNER_IDS:<kimlik>` → `r5 <dosya>`
if (step === 'r5-hazirla') {
  const o = await account('R5 Yapımcı');
  writeFileSync(file, JSON.stringify({ id: o.id, tok: o.tok }));
  console.log(o.id);
  process.exit(0);
}
/** Yeni odada kendi koltuğu: anahtar gönderilince sunucunun yazdığı ad ve test işareti. */
async function seatOf(tok) {
  const s = new Sock(`${WS}/ws?new=1`);
  await s.open();
  s.send({ t: 'create', name: 'x', mode: 'solo', ruleOrder: 'classic', card: { level: 1, badges: 0, games: 1, wins: 0 } });
  await s.wait('joined');
  s.send({ t: 'tester', token: tok });
  const lb = await s.wait('lobby', (m) => !!m.lobby.seats[0]?.name && !['x', 'Oyuncu 1'].includes(m.lobby.seats[0].name));
  s.close();
  return lb ? { name: lb.lobby.seats[0].name, tester: !!lb.lobby.testerHost } : null; // lobide kurucunun test işareti
}
if (step === 'r5') {
  const own = JSON.parse(readFileSync(file, 'utf8'));
  const CODE = process.env.K65_CODE ?? 'K65SAHTEKOD';
  const seen = [];
  const call = async (m, p, b, t) => {
    const r = await api(m, p, b, t);
    seen.push(JSON.stringify(r.body));
    return r;
  };
  const tag = Date.now().toString(36).slice(-4);
  const ayse = await account(`Ayşe ${tag}`);
  const can = await account(`Can ${tag}`);
  for (const u of [ayse, can]) await call('POST', '/v1/redeem', { code: CODE }, u.tok);
  ok((await call('GET', '/v1/profile', null, ayse.tok)).body.tester === true, 'Ayşe test oyuncusu (sahte kod kabul)');
  let l = await call('GET', '/v1/owner/testers', null, own.tok);
  const row = (l.body.testers ?? []).find((t) => t.name === `Ayşe ${tag}`);
  ok(l.status === 200 && Array.isArray(l.body.removed) && !!row && /^[0-9a-f]{16}$/.test(row.ref ?? ''), 'liste: satırda opak ref, removed alanı var');
  const ref = row?.ref;
  ok((await call('POST', '/v1/owner/testers/remove', { ref })).status === 401, 'giriş yoksa 401');
  ok((await call('POST', '/v1/owner/testers/remove', { ref }, can.tok)).status === 403, 'test oyuncusu (yapımcı değil) 403');
  ok((await call('POST', '/v1/owner/testers/remove', { ref: 'K-XXXX' }, own.tok)).status === 400, 'bozuk ref 400');
  ok((await call('POST', '/v1/owner/testers/remove', { ref: '0123456789abcdef' }, own.tok)).status === 404, 'bilinmeyen ref 404');
  const rm = await call('POST', '/v1/owner/testers/remove', { ref }, own.tok);
  ok(rm.status === 200 && rm.body.name === `Ayşe ${tag}`, 'kaldır 200', JSON.stringify(rm.body));
  l = await call('GET', '/v1/owner/testers', null, own.tok);
  ok(!l.body.testers.some((t) => t.ref === ref) && l.body.removed.some((t) => t.ref === ref && t.short === `K-${ayse.id.slice(1, 5).toUpperCase()}`), 'listeden düştü, Kaldırılanlar\'da');
  const g = await call('GET', '/v1/profile', null, ayse.tok);
  ok(g.status === 200 && g.body.tester === false && g.body.profile?.name === `Ayşe ${tag}`, 'kaldırılanın GET yanıtı tester:false; hesap duruyor');
  const re = await call('POST', '/v1/redeem', { code: CODE }, ayse.tok);
  ok(re.status === 403 && /yapımcı tarafından kaldırıldı/.test(re.body.error ?? ''), 'kod yeniden: açık ret 403', re.body.error);
  // oda: koltuktaki test işaretini sunucu yazar (R1 yolu) → kaldırılınca gelmez
  const seat = await seatOf(ayse.tok);
  ok(!!seat && seat.tester === false, 'odada test işareti yok', JSON.stringify(seat));
  ok((await call('POST', '/v1/owner/testers/restore', { ref }, can.tok)).status === 403, 'geri ver: yapımcı değil 403');
  const rs = await call('POST', '/v1/owner/testers/restore', { ref }, own.tok);
  ok(rs.status === 200, 'geri ver 200');
  l = await call('GET', '/v1/owner/testers', null, own.tok);
  ok(l.body.testers.some((t) => t.ref === ref) && !l.body.removed.some((t) => t.ref === ref), 'listeye döndü, Kaldırılanlar boşaldı');
  ok((await call('GET', '/v1/profile', null, ayse.tok)).body.tester === true, 'geri verilince tester:true');
  ok((await call('POST', '/v1/redeem', { code: CODE }, ayse.tok)).body.already === true, 'kod "zaten kullanılmış" (KP yeniden verilmez)');
  const seat2 = await seatOf(ayse.tok);
  ok(!!seat2 && seat2.tester === true, 'geri verilince odada test işareti (pozitif kontrol)', JSON.stringify(seat2));
  const all = seen.join('\n');
  ok(![ayse, can].some((u) => all.includes(u.id)), 'hiçbir yanıtta tam kimlik yok');
  ok(![ayse, can, own].some((u) => all.includes(u.tok.split('.')[1])), 'hiçbir yanıtta hesap anahtarı yok');
  console.log(out.join('\n'));
  console.log(`${out.filter((x) => x.startsWith('OK')).length}/${n} geçti`);
  process.exit(process.exitCode ?? 0);
}

const owner = JSON.parse(readFileSync(file, 'utf8'));
const tag = Date.now().toString(36).slice(-4);

// R2: tester alanı GET ve PUT'ta; owner yalnız sahipte (OWNER_IDS --var)
const og = await api('GET', '/v1/profile', null, owner.tok);
ok(og.status === 200 && og.body.owner === true, 'sahip hesabı: profil GET owner:true');
ok(og.body.tester === false, 'R2: GET tester alanı (kodsuz hesapta false)', String(og.body.tester));
const other = await account(`Diğer ${tag}`);
ok(other.put.status === 200 && other.put.body.tester === false, 'R2: PUT tester alanı', JSON.stringify({ tester: other.put.body.tester }));
const otherGet = await api('GET', '/v1/profile', null, other.tok);
ok(otherGet.body.owner === undefined, 'başka hesap: owner yok');
const forged = await api('PUT', '/v1/profile', { profile: { name: 'x', tester: true }, baseRev: other.put.body.rev, card: card('x'), nameApi: 1 }, other.tok);
ok(forged.body.tester === false, 'R2: profile tester:true yazmak sunucuyu ikna etmez');

// R4: yapımcı adları; R3: uygunsuz adlar
const ownName = await api('POST', '/v1/name', { name: 'Thorehan' }, owner.tok);
ok(ownName.status === 200 && ownName.body.name === 'Thorehan', 'R4: sahip "Thorehan" adını alır', JSON.stringify(ownName.body));
for (const nm of ['Th0rehan', 'T h o r e h a n', 'Yapımcı', 'Küt Sahip', 'Thorehann 2']) {
  const r = await api('POST', '/v1/name', { name: nm }, other.tok);
  ok(r.status !== 200, `R4: başkası "${nm}" alamaz`, `${r.status} ${r.body.error ?? ''}`);
}
for (const nm of ['Orospu Çocu', 'S1kik Adam', 'amk oyuncu', 'a m k', 'Göt Kafa']) {
  const r = await api('POST', '/v1/name', { name: nm }, other.tok);
  ok(r.status !== 200, `R3: "${nm}" reddedilir`, `${r.status} ${r.body.error ?? ''}`);
}
const chk = await api('GET', '/v1/name/check?name=' + encodeURIComponent('Th0rehan'), null, other.tok);
ok(chk.body.ok === false && chk.body.reason === 'reserved', 'R4: ad denetimi ayrılmış der', JSON.stringify(chk.body).slice(0, 80));
const fine = await api('POST', '/v1/name', { name: `Sıkı ${tag}` }, other.tok);
ok(fine.status === 200, 'masum ad geçer ("Sıkı …")', JSON.stringify(fine.body));
const otherName = fine.body.name;

// R1: oda
const a = new Sock(`${WS}/ws?new=1`);
await a.open();
a.send({ t: 'create', name: 'Thorehan', mode: 'solo', ruleOrder: 'classic', card: { level: 5, badges: 0, games: 1, wins: 0, owner: true } });
const joined = await a.wait('joined');
ok(!!joined, 'oda kuruldu', joined?.code);
const b = new Sock(`${WS}/ws?code=${joined.code}`);
await b.open();
b.send({ t: 'join', code: joined.code, name: 'Thorehan' });
let lob = await b.wait('lobby', (m) => m.lobby.seats.filter((x) => x?.human).length === 2);
ok(lob?.lobby.seats[0].name === 'Oyuncu 1' && lob?.lobby.seats[1].name === 'Oyuncu 2', 'anahtarsız "Thorehan" adı odada görünmez', `${lob?.lobby.seats[0].name} / ${lob?.lobby.seats[1].name}`);
ok(!lob?.lobby.seats.some((x) => x?.owner), 'karta yazılan owner:true işe yaramaz');

// yanlış anahtar (sahibin kimliğiyle) → hiçbir şey
a.send({ t: 'tester', token: `${owner.id}.${'x'.repeat(30)}` });
// başka hesabın gerçek anahtarı → kayıtlı adı gelir, işaret yok
b.send({ t: 'tester', token: other.tok });
lob = await a.wait('lobby', (m) => m.lobby.seats[1]?.name === otherName);
ok(!!lob, 'başka hesap: kayıtlı adı Worker\'da AccountDO\'dan geldi', lob?.lobby.seats[1]?.name);
ok(lob && !lob.lobby.seats.some((x) => x?.owner), 'yanlış anahtar ve başka hesap: işaret yok');
ok(lob?.lobby.seats[0].name === 'Oyuncu 1', 'yanlış anahtar adı değiştirmez');
// sahibin gerçek anahtarı → kayıtlı ad + işaret
a.send({ t: 'tester', token: owner.tok });
lob = await b.wait('lobby', (m) => m.lobby.seats[0]?.owner === true);
ok(lob?.lobby.seats[0].name === 'Thorehan' && !lob?.lobby.seats[1].owner, 'sahip: odada "Thorehan" + YAPIMCI işareti (OWNER_IDS --var)', lob?.lobby.seats[0].name);
a.send({ t: 'start' });
const st = await b.wait('state');
ok(st?.view.players.filter((p) => p.owner).map((p) => p.name).join() === 'Thorehan', 'masada yalnız sahipte işaret');
await sleep(500);

// anahtar sızmaz: hiçbir gelen mesajda (gönderene de) anahtarın gizli kısmı yok
const secrets = [owner.tok, other.tok].map((t) => t.split('.')[1]);
const seen = [...a.raw, ...b.raw].join('\n');
ok(secrets.every((s) => !seen.includes(s)), 'yayın/state/hata mesajlarında anahtar yok', `${a.raw.length + b.raw.length} mesaj`);
a.close();
b.close();
await sleep(300);
writeFileSync(file + '.gizli', JSON.stringify(secrets)); // depo/log taraması için (yalnız yerel dosya)

console.log(out.join('\n'));
console.log(`${out.filter((x) => x.startsWith('OK')).length}/${n} geçti`);
