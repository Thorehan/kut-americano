// Yalnız yerel (workerd): Maç Ara sırasında hesap başına tek yer (SIRA_TEK). acik: önceki arama biter · kapali: ikisi de sürer
const [, , BASE, ADIM] = process.argv;
const { token } = await (await fetch(`${BASE}/v1/account`, { method: 'POST' })).json();
const ara = () =>
  new Promise((r, hata) => {
    const ws = new WebSocket(BASE.replace('http', 'ws') + '/mm');
    const gelen = [];
    ws.onmessage = (e) => (gelen.push(JSON.parse(String(e.data))), r({ ws, gelen }));
    ws.onopen = () => ws.send(JSON.stringify({ t: 'queue', name: 'Deneme', acc: token }));
    ws.onerror = () => hata(new Error('bağlanamadı'));
  });
const bir = await ara();
const iki = await ara();
await new Promise((r) => setTimeout(r, 500));
const durdu = (x) => x.gelen.some((m) => m.t === 'matchFailed' && m.requeued === false);
const iyi = durdu(bir) === (ADIM === 'acik') && !durdu(iki);
console.log(`${iyi ? 'OK   ' : 'HATA '}ilk arama durdu: ${durdu(bir)}, ikinci sürüyor: ${!durdu(iki)}`);
for (const x of [bir, iki]) x.ws.close();
process.exit(iyi ? 0 : 1);
