// Yalnız yerel (workerd): aynı koltuk ikinci bağlantıda açılınca eski bağlantı kapanış nedenini görür, yenisi koltukta kalır.
//   npx wrangler dev -c ../../wrangler.jsonc --local --port <kapı> --var "ALLOWED_ORIGINS:"
//   node apps/worker/test-local-yer.mjs http://127.0.0.1:<kapı>
const [, , BASE] = process.argv;
let bad = 0;
const ok = (c, l, x) => (console.log((c ? 'OK   ' : 'HATA ') + l + (c || x === undefined ? '' : ' · ' + JSON.stringify(x))), c || bad++);
const dur = (ms) => new Promise((r) => setTimeout(r, ms));
async function bagla(yol, ilk) {
  const ws = new WebSocket(BASE.replace('http', 'ws') + yol);
  const s = { ws, gelen: [], kapanis: null };
  ws.onmessage = (e) => s.gelen.push(JSON.parse(String(e.data)));
  ws.onclose = (e) => (s.kapanis = { kod: e.code, neden: e.reason });
  await new Promise((r, h) => ((ws.onopen = r), (ws.onerror = () => h(new Error('bağlanamadı')))));
  ws.send(JSON.stringify(ilk));
  return s;
}
const bekle = async (f) => {
  for (let i = 0; i < 500 && !f(); i++) await dur(20);
  return f();
};
const a = await bagla('/ws?new=1', { t: 'create', name: 'Ali', mode: 'solo', ruleOrder: 'classic' });
const j = await bekle(() => a.gelen.find((m) => m.t === 'joined'));
let eski = a;
for (let i = 1; i <= 2; i++) {
  const yeni = await bagla(`/ws?code=${j.code}`, { t: 'rejoin', code: j.code, token: j.token });
  ok(await bekle(() => yeni.gelen.some((m) => m.t === 'joined')), `${i}. geçiş: yeni bağlantı koltuğu aldı`);
  await bekle(() => eski.kapanis);
  ok(eski.kapanis?.neden === 'replaced', `${i}. geçiş: eski bağlantı nedeni gördü`, eski.kapanis);
  await dur(1000);
  ok(!yeni.kapanis, `${i}. geçiş: yeni bağlantı açık kaldı`, yeni.kapanis);
  eski = yeni;
}
// durum sorusu: koltuğu almaz
const sor = async (token) => {
  const s = await bagla(`/ws?code=${j.code}`, { t: 'oyunSor', code: j.code, token });
  const y = await bekle(() => s.gelen.find((m) => m.t === 'oyunDurumu'));
  s.ws.close();
  return y;
};
ok((await sor(j.token))?.durum === 'lobi', 'bekleyen oda: lobi');
eski.ws.send(JSON.stringify({ t: 'start' }));
await bekle(() => eski.gelen.some((m) => m.t === 'state'));
const d = await sor(j.token);
ok(d?.durum === 'suruyor' && d.bagli && d.el === 1 && d.toplam === 15, 'başlayan oyun: sürüyor', d);
ok((await sor('yanlis'))?.durum === 'yok', 'yanlış anahtar: yok');
ok(!eski.kapanis, 'sorular koltuktaki bağlantıyı kapatmadı');
eski.ws.close();
console.log(bad ? `HATA: ${bad}` : 'Hepsi geçti');
process.exit(bad ? 1 : 0);
