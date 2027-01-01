// Yalnız yerel (workerd): günlük oyun sayıları (OYUN_SAYI; core/oyunSayi.ts). Girişi test-local-oyunsayi-entry.ts.
// acik: oyuncu bildirme (BILDIR) açık · bildirimsiz: kapalı, sayılar hiç okunamaz
// Yazılan her satıra silme alarmı kurulur; süresi dolan satırı alarm, hesap açılmadan siler.
const [, , BASE, ADIM] = process.argv;
const { id } = await (await fetch(`${BASE}/v1/account`, { method: 'POST' })).json();
const ne = async (yol, ek = '') => (await fetch(`${BASE}/__yerel/sayi/${yol}?id=${encodeURIComponent(id)}${ek}`)).json();
let hata = 0;
const bak = (ad, iyi, x) => {
  if (!iyi) hata++;
  console.log(`${iyi ? 'OK   ' : 'HATA '}${ad}${iyi ? '' : `: ${JSON.stringify(x)}`}`);
};
const GUN = 86_400_000;
let r = await ne('bitti', '&mac=m0');
bak('misafire yazılmaz', r.sayi === null, r);
await ne('kayitli');
await ne('bitti', '&mac=m1');
await ne('bitti', '&mac=m1');
r = await ne('cikti', '&mac=m2');
const g = r.sayi?.gun?.[0] ?? {};
bak('biten ve bırakılan maç birer kez yazıldı', r.sayi?.gun.length === 1 && g.mac === 1 && g.cikti === 1 && g.ilkEl === 1 && g.tur === 18, r);
bak('silme alarmı en geç 30 gün sonraya kurulu', r.alarm > Date.now() + 28 * GUN && r.alarm <= Date.now() + 30 * GUN + 2000, r);
await ne('eskit', '&gun=30');
for (let i = 0; i < 40 && (r = await ne('bak')).sayi?.gun.length !== 1; i++) await new Promise((c) => setTimeout(c, 250));
bak('süresi dolan satırı alarm sildi, yenisi kaldı', r.sayi?.gun.length === 1 && r.sayi.gun[0].mac === 1 && !r.sayi.gun[0].tur, r);
bak('kalan satır için alarm yeniden kuruldu', r.alarm > Date.now() + 26 * GUN && r.alarm < Date.now() + 29 * GUN, r);
const [istenen, istenmeyen] = [await ne('oku', '&sayilar=1'), await ne('oku', '&sayilar=0')];
bak(ADIM === 'acik' ? 'bildirilen hesapta okunur' : 'bildirme kapalıyken okunmaz', !!istenen.sayi === (ADIM === 'acik') && !!istenen.name, istenen);
bak('bildirilmemiş hesapta okunmaz', !istenmeyen.sayi && !!istenmeyen.name, istenmeyen);
process.exit(hata ? 1 : 0);
