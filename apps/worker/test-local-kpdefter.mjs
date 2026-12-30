// Yalnız yerel (workerd): KP hareketleri (KP_DEFTER; core/kpDefter.ts).
// acik: odanın bildirdiği pot bir kez fişe düşer, profile işlenince kapanır · kapali: aynı bildirim hiçbir şey yazmaz
const [, , BASE, ADIM] = process.argv;
const { id, token } = await (await fetch(`${BASE}/v1/account`, { method: 'POST' })).json();
const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
const oku = async () => (await fetch(`${BASE}/v1/profile?posta=0`, { headers })).json();
const pot = () => fetch(`${BASE}/__yerel/kpOyun?id=${encodeURIComponent(id)}&hareket=kp:pot:x:0&kp=400`);
await pot();
await pot();
const once = await oku();
const fis = once.kpFis ?? [];
const yaz = await fetch(`${BASE}/v1/profile`, { method: 'PUT', headers, body: JSON.stringify({ baseRev: once.rev, profile: { kp: 400, grantsDone: ['kp:pot:x:0'] } }) });
const sonra = await oku();
const iyi = yaz.status === 200 && (ADIM === 'acik' ? fis.length === 1 && fis[0].kp === 400 : !fis.length) && !sonra.kpFis && !('kpDefter' in sonra);
console.log(`${iyi ? 'OK   ' : 'HATA '}fiş: ${JSON.stringify(fis)}, yazma: ${yaz.status}, sonra: ${JSON.stringify(sonra.kpFis ?? null)}`);
process.exit(iyi ? 0 : 1);
