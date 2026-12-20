import { expect, it } from 'vitest';
import { accountRequest, ciftOkeyEnd, createAccount, memoryAccounts, newAccountCredentials, onlineGameDone, postaTake, trDayNum, type MailView } from '../src';

// Aynı hesapta okeyle bitiş ödülü, çift okey rozeti ve internetsiz KP: aynı kutu, aynı profil yazması.

it('iki ödül ayrı mesaj olur, ayrı alınır; rozet ve internetsiz yanıt aynı profil yazmasında birlikte', async () => {
  const now = 1_800_000_000_000;
  const { id, secret } = newAccountCredentials();
  const st = memoryAccounts().store(id);
  await createAccount(st, id, secret, now - 30 * 86_400_000);
  const put = async (profile: object, more: object = {}) => (await accountRequest(st, 'put', secret, { profile, card: { name: 'Ali', level: 2, badges: 0, games: 3, wins: 1 }, baseRev: (await st.load())!.rev, ...more }, now)).body as Record<string, unknown>;
  const mail = async () => ((await accountRequest(st, 'get', secret, { posta: 1 }, now)).body as { mail: MailView }).mail;

  await onlineGameDone(st, id, { peer: async () => null } as never, now, { hands: 5, place: 1, okeys: 1, cifts: 1, mail: { id: 'o:a', okeys: 1, cifts: 1 } });
  const d = trDayNum(now);
  const r = await put({ kp: 0 }, { offlineKp: [{ d, kp: 200 }] });
  expect(r).toMatchObject({ ciftOkey: ciftOkeyEnd(now), offlineKp: { added: 200 } });
  expect((await st.load())!.card).toMatchObject({ name: 'Ali', ciftOkey: ciftOkeyEnd(now) });

  const items = (await mail()).items.filter((x) => /^[io]:/.test(x.id));
  expect(items.map((x) => x.kp).sort()).toEqual([150, 200]);
  for (const x of items) expect((await postaTake(st, secret, { id: x.id }, { general: async () => null }, now)).body).toMatchObject({ receipt: { kp: x.kp } });
  await put({ kp: 350, grantsDone: items.map((x) => x.id) });
  expect((await mail()).receipts).toEqual([]);
  // sonraki internetsiz paket okey ödülüne karışmaz
  await put({ kp: 350, grantsDone: items.map((x) => x.id) }, { offlineKp: [{ d, kp: 300 }] });
  expect((await mail()).items.filter((x) => /^[io]:/.test(x.id) && !x.taken).map((x) => x.kp)).toEqual([100]);
});
