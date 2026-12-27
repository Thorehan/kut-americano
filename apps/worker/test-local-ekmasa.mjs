// Yalnız yerel (workerd): ek online masalar ve EK_MASA ayarı. acik: ayar yok · dur: kapalı. test-yukseltme.mjs koşar.
const [, , BASE, ADIM] = process.argv;
let iyi = 0;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c ? iyi++ : bad++);
const { protokol } = await (await fetch(`${BASE}/v1/surum`)).json();
ok(protokol.includes('ekMasa') === (ADIM === 'acik'), 'duyuru', protokol);
const { token } = await (await fetch(`${BASE}/v1/account`, { method: 'POST' })).json();
const sor = (table) =>
  new Promise((r) => {
    const ws = new WebSocket(`${BASE.replace('http', 'ws')}/mm`);
    const bitir = (m) => (clearTimeout(son), ws.close(), r(m));
    const son = setTimeout(() => bitir(null), 8000);
    ws.onmessage = (e) => bitir(JSON.parse(String(e.data)));
    ws.onopen = () => ws.send(JSON.stringify({ t: 'queue', name: 'Deneme', table, acc: token }));
  });
for (const t of ['ustabasi', 'pasa']) {
  const m = await sor(t);
  ok(m?.t === 'matchFailed' && !m.requeued && (ADIM === 'acik' ? m.reason === 'kilit' && m.table === t && m.masa.tables[t].wins === 0 : !m.reason), `yeni hesap: ${t}`, m);
}
ok((await sor('aga'))?.reason === 'kilit' && (await sor('caylak'))?.t === 'queued', 'eski masalar aynı');
console.log(`${iyi} geçti, ${bad} hata`);
process.exit(bad ? 1 : 0);
