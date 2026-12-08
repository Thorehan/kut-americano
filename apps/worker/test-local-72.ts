// Elle çalıştırılır, yalnız yerel (workerd), §72 B Küt Pass uçları. --remote yok, deploy yok.
//   kapalı ay (gerçek takvim, gerçek giriş):
//     npx wrangler dev -c wrangler.jsonc --local --port 8792 --persist-to <boş dizin>
//     npx tsx apps/worker/test-local-72.ts http://127.0.0.1:8792 kapali
//   açık ay (pass her ay açık + oyun sonu tetiği; test-local-72-entry.ts):
//     npx wrangler dev apps/worker/test-local-72-entry.ts -c wrangler.jsonc --local --port 8793 --persist-to <boş dizin>
//     npx tsx apps/worker/test-local-72.ts http://127.0.0.1:8793 acik
// Ekrana anahtar basılmaz.
import { PASS, dailyTaskIds, dayKeyOf, nextPassMonth, passMonthKey, trDayNum, trWeekNum, weeklyTaskIds } from '../../packages/core/src/index';

const B = process.argv[2] ?? 'http://127.0.0.1:8793';
const step = process.argv[3];
let n = 0;
const out: string[] = [];
const ok = (cond: boolean, label: string, extra = '') => {
  n++;
  out.push(`${cond ? 'OK  ' : 'HATA'} ${label}${extra ? ' · ' + extra : ''}`);
  if (!cond) process.exitCode = 1;
};
type R = { status: number; body: any };
async function api(method: string, path: string, body?: unknown, tok?: string): Promise<R> {
  const r = await fetch(B + path, {
    method,
    headers: { ...(tok ? { authorization: 'Bearer ' + tok } : {}), 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const now = Date.now();
const day = dayKeyOf(trDayNum(now));
const week = dayKeyOf(trWeekNum(now));
const events = { day, bot: 999, tasks: dailyTaskIds(day), week, weeks: weeklyTaskIds(week) };
const noSecret = (r: R, tok: string) => !JSON.stringify(r.body).includes(tok);

async function account() {
  const a = await api('POST', '/v1/account');
  return { id: String(a.body.id), tok: String(a.body.token), status: a.status };
}

if (step === 'kapali') {
  const { tok, status } = await account();
  ok(status === 201, 'hesap açıldı');
  const put = await api('PUT', '/v1/profile', { profile: { name: 'Kapalı' }, baseRev: 0, nameApi: 1, passEvents: events }, tok);
  const next = nextPassMonth(passMonthKey(now));
  ok(put.status === 200 && put.body.pass?.active === false, 'PUT 200, pass kapalı', JSON.stringify(put.body.pass));
  ok(put.body.pass?.next === next && put.body.pass?.pts === 0, `olay puan yazmadı, sıradaki ay ${next}`);
  const g = await api('GET', '/v1/pass', undefined, tok);
  ok(g.status === 200 && g.body.pass?.active === false && g.body.pass?.next === next, 'GET /v1/pass: kapalı + sıradaki ay');
  const pr = await api('GET', '/v1/profile', undefined, tok);
  ok(pr.status === 200 && pr.body.pass?.active === false, 'GET /v1/profile da pass görünümü taşıyor');
  const c = await api('POST', '/v1/pass/claim', { lane: 'free', tier: 1 }, tok);
  ok(c.status === 404, 'kapalı ayda ödül alma 404', String(c.status));
  ok((await api('GET', '/v1/pass')).status === 401, 'anahtarsız 401');
  ok(noSecret(put, tok) && noSecret(g, tok), 'yanıtlarda anahtar yok');
} else if (step === 'acik') {
  const { id, tok, status } = await account();
  ok(status === 201, 'hesap açıldı');
  const put = await api('PUT', '/v1/profile', { profile: { name: 'Açık' }, baseRev: 0, nameApi: 1, passEvents: events }, tok);
  const want = PASS.botBurst + PASS.dailyMax * PASS.daily + PASS.weeklyMax * PASS.weekly;
  ok(put.status === 200 && put.body.pass?.active === true && put.body.pass?.theme === 'kis', 'PUT 200, Kış Masalı açık');
  ok(put.body.pass?.pts === want, `bot 999 → H2 ilk hak ${PASS.botBurst}; 3 günlük + 3 haftalık → ${want}`, String(put.body.pass?.pts));
  ok(put.body.pass?.tier === Math.floor(want / PASS.step), 'kademe', String(put.body.pass?.tier));
  const again = await api('PUT', '/v1/profile', { profile: { name: 'Açık' }, baseRev: 1, nameApi: 1, passEvents: events }, tok);
  ok(again.status === 200 && again.body.pass?.pts <= want + 1, 'aynı olaylar tekrar: görevler ikinci kez sayılmaz (H2 dolumu en çok +1)', String(again.body.pass?.pts));
  const stale = await api('PUT', '/v1/profile', { profile: { name: 'Eski' }, baseRev: 0, nameApi: 1, passEvents: { day, bot: 999 } }, tok);
  const afterStale = await api('GET', '/v1/pass', undefined, tok);
  ok(stale.status === 409 && afterStale.body.pass?.pts === again.body.pass?.pts, '409: olaylar uygulanmaz');
  const c1 = await api('POST', '/v1/pass/claim', { lane: 'free', tier: 1 }, tok);
  ok(c1.status === 200 && c1.body.reward?.kind === 'kp' && c1.body.reward?.kp === 60 && !c1.body.already, 'kademe 1: +60 KP');
  ok(JSON.stringify(c1.body.pass?.claimed) === '[1]', 'alınanlar [1]');
  const c2 = await api('POST', '/v1/pass/claim', { lane: 'free', tier: 1 }, tok);
  ok(c2.status === 200 && c2.body.already === true, 'tekrar: zaten alındı');
  ok((await api('POST', '/v1/pass/claim', { lane: 'free', tier: 5 }, tok)).status === 403, 'ulaşılmamış kademe 403');
  ok((await api('POST', '/v1/pass/claim', { lane: 'paid', tier: 1 }, tok)).status === 403, 'ücretli yol 403');
  ok((await api('POST', '/v1/pass/claim', { lane: 'free', tier: 99 }, tok)).status === 400, 'geçersiz kademe 400');
  ok((await api('POST', '/v1/pass/claim', { lane: 'free', tier: 1 })).status === 401, 'anahtarsız 401');
  const before = (await api('GET', '/v1/pass', undefined, tok)).body.pass?.pts as number;
  await fetch(`${B}/__yerel/gameDone?id=${encodeURIComponent(id)}&hands=5&place=1&okeys=1`);
  const g1 = (await api('GET', '/v1/pass', undefined, tok)).body.pass?.pts as number;
  const gw = 5 * PASS.hand + PASS.game + PASS.first + PASS.okey;
  ok(g1 - before === gw, `çevrimiçi oyun sonu (5 el, birinci, 1 okey) +${gw}`, `${before} → ${g1}`);
  await fetch(`${B}/__yerel/gameDone?id=${encodeURIComponent(id)}`);
  const g2 = (await api('GET', '/v1/pass', undefined, tok)).body.pass?.pts as number;
  ok(g2 === g1, 'eski oda (oyun bilgisi yok): pass puanı değişmez');
  const pr = await api('GET', '/v1/profile', undefined, tok);
  ok(pr.body.pass?.pts === g2 && !('pass' in (pr.body.profile ?? {})), 'GET /v1/profile: pass görünümü profilin dışında');
  ok(noSecret(put, tok) && noSecret(c1, tok), 'yanıtlarda anahtar yok');
} else {
  console.log('adım: kapali | acik');
  process.exit(2);
}
console.log(out.join('\n'));
console.log(`${n} denetim, ${out.filter((l) => l.startsWith('HATA')).length} hata`);
