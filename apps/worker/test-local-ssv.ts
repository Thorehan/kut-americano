// Elle çalıştırılır (ağ yok, anahtar yok): npx tsx apps/worker/test-local-ssv.ts
// K30 SSV doğrulayıcısı: geçici P-256 anahtarıyla imzalanmış sahte geri çağrılar.
import { derToRaw, handleAdmobSsv, importKeys, verifySsv } from './src/ssv';

let n = 0;
let bad = 0;
const ok = (c: boolean, label: string) => {
  n++;
  if (!c) bad++;
  console.log(`${c ? 'OK  ' : 'HATA'} ${label}`);
};

/** r‖s → DER (Google'ın gönderdiği biçim). */
function rawToDer(raw: Uint8Array): Uint8Array {
  const int = (v: Uint8Array) => {
    let i = 0;
    while (i < v.length - 1 && v[i] === 0) i++;
    let b = v.subarray(i);
    if (b[0] & 0x80) b = Uint8Array.from([0, ...b]);
    return [0x02, b.length, ...b];
  };
  const body = [...int(raw.subarray(0, 32)), ...int(raw.subarray(32))];
  return Uint8Array.from([0x30, body.length, ...body]);
}
const b64url = (b: Uint8Array) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
const spki = new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey));
const keys = await importKeys({ keys: [{ keyId: 1234, base64: Buffer.from(spki).toString('base64') }] });
const now = Date.now();

async function signed(params: string, keyId = '1234') {
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(params)));
  return `${params}&signature=${b64url(rawToDer(sig))}&key_id=${keyId}`;
}
const base = `ad_network=5450213213286189855&ad_unit=1234567890&custom_data=kp%3Aabcdef0123456789&reward_amount=10&reward_item=KP&timestamp=${now}&transaction_id=123456789abcdef0123&user_id=hesap-1`;

const good = await verifySsv('?' + (await signed(base)), keys, now);
ok(good.ok && good.reward.userId === 'hesap-1' && good.reward.customData === 'kp:abcdef0123456789', 'geçerli geri çağrı kabul');
ok(good.ok && good.reward.transactionId === '123456789abcdef0123' && good.reward.rewardAmount === 10, 'alanlar okunuyor');

const tampered = (await signed(base)).replace('reward_amount=10', 'reward_amount=99');
ok(!(await verifySsv(tampered, keys, now)).ok, 'miktar değiştirilince red');
const otherUser = (await signed(base)).replace('user_id=hesap-1', 'user_id=hesap-2');
ok(!(await verifySsv(otherUser, keys, now)).ok, 'kullanıcı değiştirilince red');
ok(!(await verifySsv(await signed(base, '999'), keys, now)).ok, 'bilinmeyen anahtar red');
ok(!(await verifySsv(base, keys, now)).ok, 'imzasız red');
ok(!(await verifySsv((await signed(base)) + '&x=1', keys, now)).ok, 'imzadan sonra parametre red');
ok(!(await verifySsv(await signed(base), keys, now + 2 * 60 * 60 * 1000)).ok, 'eski geri çağrı red');

// DER: baştaki 0 baytları ve kısa tamsayılar
const raw = new Uint8Array(64);
raw[31] = 5;
raw.fill(0x90, 32);
const back = derToRaw(rawToDer(raw));
ok(!!back && back.every((v, i) => v === raw[i]), 'DER ↔ r‖s (kısa r, yüksek bitli s)');
ok(derToRaw(Uint8Array.from([0x31, 0])) === null, 'bozuk DER red');

// uç: bayrak kapalı → 404
const off = await handleAdmobSsv(new Request('https://x/ssv/admob?' + (await signed(base))), {});
ok(off.status === 404, 'bayrak kapalıyken uç 404');

console.log(`${n - bad}/${n}`);
if (bad) process.exitCode = 1;
