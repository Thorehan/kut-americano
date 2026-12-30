// Yalnız yerel (workerd): eşleşme kadrosu ayarı (ESLESME_EK, ESLESME_KADRO). acik: iki ayar da var, kadroda üç ad ·
// kapali: yok ya da bozuk. Adlar ve süreler uydurmadır. test-yukseltme.mjs koşar.
const [, , BASE, ADIM] = process.argv;
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x).slice(0, 600))), c ? iyi++ : bad++);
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
const ara = async (name) => {
  const { token } = await (await fetch(`${BASE}/v1/account`, { method: 'POST' })).json();
  const s = await bagla('/mm');
  s.yaz({ t: 'queue', name, pref: 'short', table: 'caylak', acc: token });
  return s;
};

// bir hesap kadrodaki adı alır: engellenmez, masada artık o ad görünmez
if (ADIM === 'acik') {
  const { token: alan } = await (await fetch(`${BASE}/v1/account`, { method: 'POST' })).json();
  const al = await fetch(`${BASE}/v1/name`, { method: 'POST', headers: { authorization: `Bearer ${alan}`, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Örnek 1' }) });
  ok(al.status === 200, 'ad alınabilir', al.status);
  await dur(500);
}
const a = await ara('Deneme 1');
if (ADIM === 'kapali') {
  await dur(5000);
  ok(a.gelen.length > 0 && a.gelen.every((m) => m.t === 'queued'), 'tek oyuncu sırada bekler', a.gelen);
} else {
  const soru = await a.bekle((m) => m.t === 'match');
  ok(soru?.seats.length === 4 && soru.seats.every((s) => !s.bot && s.name.startsWith('Deneme') !== s.name.startsWith('Örnek')), 'boş koltuklar kadrodan doldu', a.gelen);
  ok(!!soru && soru.seats.every((s) => (s.name.startsWith('Örnek') ? s.seri > 0 && s.enSeri >= s.seri : s.seri === undefined)), 'kadronun galibiyet serisi eşleşmede', soru?.seats);
  const adlar = soru?.seats.map((s) => s.name) ?? [];
  ok(new Set(adlar).size === 4 && !adlar.includes('Örnek 1') && !adlar.some((x) => /oyuncu/i.test(x)), 'alınan ad masada görünmez', adlar);
  a.yaz({ t: 'accept' });
  const hazir = await a.bekle((m) => m.t === 'matchReady');
  const oda = await bagla(`/ws?code=${hazir?.code}`);
  oda.yaz({ t: 'join', code: hazir.code, name: 'Deneme 1', ticket: hazir.ticket });
  // sıra oyuncuya gelene kadar öbür koltuklar oynar
  const oynadi = await oda.bekle((m) => m.t === 'state' && m.events.some((e) => e.type === 'discard' && e.seat !== 0), 60_000);
  ok(oynadi, 'öbür koltuklar oynuyor', oda.gelen.at(-1));
  const durum = oda.gelen.filter((m) => m.t === 'state');
  ok(durum.at(-1)?.view.players.every((p) => (p.name.startsWith('Örnek') ? p.seri > 0 : p.seri === undefined)), 'kadronun galibiyet serisi masada', durum.at(-1)?.view.players.map((p) => p.seri));
  ok(durum.length > 0 && durum.every((m) => m.online.every(Boolean) && m.view.players.every((p) => !p.isBot && p.card !== null)), 'dört koltuk aynı alanlarla gelir', durum.at(-1));
  ok(!/kadro|tempo/i.test(JSON.stringify([a.gelen, oda.gelen])), 'ayar alanı iletilere girmez');
  const b = await ara('Deneme 2');
  await dur(4000);
  ok(b.gelen.every((m) => m.t === 'queued'), 'adlar masadayken ikinci masa kurulmaz', b.gelen);
  oda.yaz({ t: 'leave' });
  ok(await b.bekle((m) => m.t === 'match'), 'oda kapanınca adlar boşa çıkar', b.gelen);
  oda.ws.close();
  b.ws.close();
}
a.ws.close();
console.log(`${iyi} geçti, ${bad} hata`);
process.exit(bad ? 1 : 0);
