import { describe, expect, it } from 'vitest';
import {
  POSTA,
  REDEEM_CODES,
  REFERRAL,
  accountRequest,
  addMail,
  closeReceipts,
  createAccount,
  mailView,
  memoryAccounts,
  memoryGeneral,
  newAccountCredentials,
  ownerPosta,
  ownerPostaOpOf,
  ownerWipe,
  generalView,
  postaDrop,
  postaTake,
  referralRequest,
  secretMatches,
  sha256Hex,
  type AccountRecord,
  type MailView,
  type Receipt,
} from '../src';

const DAY = 86_400_000;

async function world() {
  let T = 1_800_000_000_000;
  const accounts = memoryAccounts();
  const general = memoryGeneral(() => T);
  const { id, secret } = newAccountCredentials();
  const st = accounts.store(id);
  await createAccount(st, id, secret, T);
  const patch = async (f: (r: AccountRecord) => AccountRecord) => st.save(f((await st.load())!));
  const grant = (gid: string, kp = 200) => patch((r) => ({ ...r, referral: { online: 0, ...r.referral, grants: [...(r.referral?.grants ?? []), { id: gid, kp, text: 'Davetin tamamlandı', at: T }] } }));
  const take = (mid: unknown) => postaTake(st, secret, { id: mid }, { general: general.find }, T);
  /** Planın 3. bölümündeki istemci: önce buluttaki profil, sonra fişler, sonra yazma. */
  const device = () => {
    let p: { kp: number; grantsDone: string[] } = { kp: 0, grantsDone: [] };
    let rev = 0;
    const d = {
      kp: () => p.kp,
      apply(r: Receipt | undefined) {
        if (!r || p.grantsDone.includes(r.id)) return;
        p = { kp: p.kp + r.kp, grantsDone: [...p.grantsDone, r.id].slice(-50) };
      },
      async sync() {
        const b = (await accountRequest(st, 'get', secret, { posta: 1 }, T)).body as { profile: typeof p | null; rev: number; mail: MailView };
        if (b.rev > rev && b.profile) [p, rev] = [b.profile, b.rev];
        b.mail.receipts.forEach(d.apply);
        return b.mail;
      },
      async push() {
        const r = await accountRequest(st, 'put', secret, { profile: p, baseRev: rev }, T);
        const b = r.body as { profile: typeof p; rev: number };
        rev = b.rev;
        if (r.status === 409) p = b.profile;
        return r.status;
      },
      async take(mid: string) {
        const r = await take(mid);
        d.apply((r.body as { receipt?: Receipt }).receipt);
        return r;
      },
    };
    return d;
  };
  const view = async () => mailView((await st.load())!, T);
  return { id, secret, st, general, patch, grant, take, device, view, tick: (ms: number) => void (T += ms), now: () => T };
}

describe('posta: ödül tam bir kez', () => {
  it('çift AL aynı fişi verir; profil yazılınca kapanır', async () => {
    const w = await world();
    await w.grant('g1');
    const d = w.device();
    expect((await d.take('g1')).body).toEqual({ receipt: { id: 'g1', kp: 200 } });
    expect((await d.take('g1')).body).toEqual({ receipt: { id: 'g1', kp: 200 } });
    expect(d.kp()).toBe(200);
    expect((await w.view()).receipts).toHaveLength(1);
    expect(await d.push()).toBe(200);
    expect((await w.view()).receipts).toEqual([]);
    expect((await d.take('g1')).body).toEqual({ already: true });
    await d.sync();
    expect(d.kp()).toBe(200);
    // alınmış mesaj 7 gün görünür
    expect((await w.view()).items).toMatchObject([{ id: 'g1', k: 'davet', taken: true }]);
    w.tick(POSTA.takenKeepMs + 1);
    expect((await w.view()).items).toEqual([]);
  });

  it('yanıt kaybı: fiş sonraki okumada gelir', async () => {
    const w = await world();
    await w.grant('g1');
    await w.take('g1'); // yanıt istemciye ulaşmadı
    const d = w.device();
    await d.sync();
    expect(d.kp()).toBe(200);
  });

  it('AL sonrası 409: KP kaybolmaz', async () => {
    const w = await world();
    await w.grant('g1');
    const a = w.device();
    const b = w.device();
    await a.sync();
    await b.sync();
    await b.push(); // öbür cihaz daha önce yazdı (ödülden habersiz)
    await a.take('g1');
    expect(await a.push()).toBe(409);
    expect(a.kp()).toBe(0); // buluttaki alındı
    await a.sync(); // fiş kapanmamıştı
    expect(a.kp()).toBe(200);
    expect(await a.push()).toBe(200);
    await b.sync();
    expect(b.kp()).toBe(200);
  });

  it('iki cihaz aynı anda: KP bir kez', async () => {
    const w = await world();
    await w.grant('g1');
    const a = w.device();
    const b = w.device();
    await Promise.all([a.take('g1'), b.take('g1')]);
    expect(await a.push()).toBe(200);
    expect(await b.push()).toBe(409);
    await b.sync();
    await b.push();
    await a.sync();
    expect([a.kp(), b.kp()]).toEqual([200, 200]);
  });

  it('60 bekleyen ödül düşmez; 40 açık fişte yeni AL durur, kaydedince sürer', async () => {
    const w = await world();
    expect(REFERRAL.maxGrants).toBeGreaterThan(REFERRAL.total);
    for (let i = 0; i < 60; i++) await w.grant(`g${i}`, 1);
    const d = w.device();
    for (let i = 0; i < POSTA.openMax; i++) expect((await d.take(`g${i}`)).status).toBe(200);
    expect(await d.take('g50')).toMatchObject({ status: 409, body: { reason: 'sync' } });
    expect((await d.take('g0')).status).toBe(200); // açık fişin tekrarı serbest
    await d.push();
    for (let i = POSTA.openMax; i < 60; i++) expect((await d.take(`g${i}`)).status).toBe(200);
    await d.push();
    expect(d.kp()).toBe(60);
    expect((await w.view()).receipts).toEqual([]);
  });

  it('alınmamış ödül hiç düşmez; ödülsüz mesaj ve alınmışlar düşer', async () => {
    const w = await world();
    for (let i = 0; i < 80; i++) await w.patch((r) => addMail(r, { id: `k${i}`, k: 'sira', title: 'x', text: 'y', kp: 5, at: w.now() }, w.now()));
    for (let i = 0; i < 5; i++) await w.patch((r) => addMail(r, { id: `b${i}`, k: 'bilgi', title: 'x', text: 'y', at: w.now() }, w.now()));
    expect((await w.view()).items.filter((x) => x.kp)).toHaveLength(80);
    w.tick(400 * DAY);
    expect((await w.view()).items).toHaveLength(80);
    const before = (await w.st.load())!;
    expect(addMail(before, { id: 'k1', k: 'sira', title: 'x', text: 'y', kp: 5, at: 0 }, w.now())).toBe(before);
  });
});

describe('posta: eski istemci', () => {
  it('parametresiz yanıt eskisi gibi; kendiliğinden uygular ve onaylar', async () => {
    const w = await world();
    await w.grant('g1');
    const b = (await accountRequest(w.st, 'get', w.secret, null, w.now())).body as Record<string, unknown>;
    expect(b.grants).toEqual([{ id: 'g1', kp: 200, text: 'Davetin tamamlandı' }]);
    expect(b).not.toHaveProperty('mail');
    const n = (await accountRequest(w.st, 'get', w.secret, { posta: 1 }, w.now())).body;
    expect(n).not.toHaveProperty('grants');
    const ack = await referralRequest(w.st, w.id, w.secret, 'ack', { ids: ['g1'] }, {} as never, secretMatches, undefined, w.now());
    expect(ack).toEqual({ status: 200, body: { ok: true } });
    expect((await w.view()).items).toEqual([]);
  });

  it('eski istemci uyguladı ama onayı kayboldu: yazdığı profil ödülü kapatır, yeni istemci ikinci kez alamaz', async () => {
    const w = await world();
    await w.grant('g1');
    await accountRequest(w.st, 'put', w.secret, { profile: { kp: 200, grantsDone: ['g1'] }, baseRev: 0 }, w.now());
    const d = w.device();
    await d.sync();
    expect((await d.take('g1')).body).toEqual({ already: true });
    expect(d.kp()).toBe(200);
  });

  it('postası olmayan hesapta profil yazımı kaydı değiştirmez', async () => {
    const w = await world();
    const rec = (await w.st.load())!;
    expect(closeReceipts(rec, { grantsDone: ['x'] }, w.now())).toBe(rec);
    await accountRequest(w.st, 'put', w.secret, { profile: { grantsDone: ['x'] }, baseRev: 0 }, w.now());
    expect(await w.st.load()).not.toHaveProperty('mail');
  });
});

describe('posta: genel mesaj ve hoş geldin', () => {
  const MSG = { title: 'Bakım için özür', text: 'Beklettik.\nBuyur.', kp: 150 };

  it('hoş geldin: herkese bir kez 100 KP, hiç unutulmaz', async () => {
    const w = await world();
    const d = w.device();
    await d.take('hosgeldin');
    await d.push();
    expect(d.kp()).toBe(100);
    w.tick(1000 * DAY);
    await accountRequest(w.st, 'put', w.secret, { profile: { kp: 100, grantsDone: [] }, baseRev: 1 }, w.now());
    expect((await d.take('hosgeldin')).body).toEqual({ already: true });
  });

  it('genel ödül: süresi dolmuş, geri çekilmiş, mesajdan sonra açılmış hesap alamaz', async () => {
    const w = await world();
    w.tick(1000);
    const m = ((await w.general.create(MSG)).body as { mail: { id: string; until: number } }).mail;
    expect(m.until - w.now()).toBe(30 * DAY);
    expect(await w.take(m.id)).toMatchObject({ status: 200, body: { receipt: { kp: 150 } } });
    // fiş kapanmadan mesaj bitti: ödül yine uygulanır, kapanınca kayıttan düşer
    w.tick(31 * DAY);
    const d = w.device();
    await d.sync();
    expect(d.kp()).toBe(150);
    await d.push();
    expect((await w.view()).gen).toEqual([]);
    expect(await w.take(m.id)).toMatchObject({ status: 410 });

    const m2 = ((await w.general.create(MSG)).body as { mail: { id: string } }).mail;
    await w.patch((r) => ({ ...r, createdAt: w.now() + 1 }));
    expect(await w.take(m2.id)).toMatchObject({ status: 403, body: { reason: 'new' } });
    await w.patch((r) => ({ ...r, createdAt: 0 }));
    await w.general.off(m2.id);
    expect(await w.take(m2.id)).toMatchObject({ status: 410 });
    expect(await w.take('d:yok')).toMatchObject({ status: 410 });
    expect(await w.take(5)).toMatchObject({ status: 400 });
    expect(await postaTake(w.st, 'yanlis', { id: 'hosgeldin' }, { general: w.general.find }, w.now())).toMatchObject({ status: 401 });
  });

  it('yapımcı: yetki, sınırlar, çift gönderim, geri çekme, işlem kaydı', async () => {
    const w = await world();
    const send = (body: unknown, owners = [w.id]) => ownerPosta(w.st, w.id, w.secret, owners, 'send', body, w.general, w.now());
    expect((await send(MSG, [])).status).toBe(403);
    expect((await ownerPosta(w.st, w.id, 'yanlis', [w.id], 'send', MSG, w.general, w.now())).status).toBe(401);
    for (const bad of [{ kp: 501 }, { kp: -1 }, { kp: 1.5 }, { kp: '100' }, { title: '' }, { title: 'x'.repeat(41) }, { text: 'x'.repeat(601) }, { days: 31 }, { days: 0 }, { link: 'https://kotu.example' }])
      expect((await send({ ...MSG, ...bad })).status).toBe(400);
    const a = await send({ ...MSG, title: ' Bir\u0007\nbaşlık‮ ', key: 'anahtar-1', link: 'site' });
    expect(a).toMatchObject({ status: 201, body: { mail: { title: 'Bir  başlık', link: 'site' } } });
    expect(await send({ ...MSG, key: 'anahtar-1' })).toMatchObject({ status: 200, body: { already: true } });
    for (let i = 0; i < 4; i++) expect((await send(MSG)).status).toBe(201);
    expect((await send(MSG)).status).toBe(429);
    const list = generalView(await w.general.list(), w.now());
    expect(list.list).toHaveLength(5);
    expect(list.list.some((m) => 'key' in m)).toBe(false);
    const off = { id: list.list[0].id };
    expect((await ownerPosta(w.st, w.id, w.secret, [w.id], 'off', off, w.general, w.now())).status).toBe(200);
    const after = generalView(await w.general.list(), w.now());
    expect(after.list).toHaveLength(4);
    expect(after.v).toBe(list.v + 1);
    expect((await w.st.load())!.ownerLog!.map((x) => x.op)).toEqual(['posta', 'posta', 'posta', 'posta', 'posta', 'postaOff']);
    for (let day = 0; day < 4; day++) {
      w.tick(DAY);
      for (let i = 0; i < 4; i++) await send(MSG);
    }
    expect(generalView(await w.general.list(), w.now()).list).toHaveLength(POSTA.liveMax);
    w.tick(DAY);
    expect((await send(MSG)).status).toBe(409);
    expect(ownerPostaOpOf('DELETE', '/v1/owner/posta')).toBeNull();
  });
});

describe('posta: ödüllü mesajı silme', () => {
  const setup = async () => {
    const w = await world();
    w.tick(1000);
    const gen = ((await w.general.create({ title: 'a', text: 'b', kp: 50 })).body as { mail: { id: string } }).mail.id;
    await w.grant('g1');
    await w.patch((r) => addMail(r, { id: 'k1', k: 'kod', title: 'x', text: 'y', kp: 5, at: w.now() }, w.now()));
    const drop = (ids: unknown, secret = w.secret) => postaDrop(w.st, secret, { ids }, { generals: async () => (await w.general.list()).list }, w.now());
    return { w, gen, drop, ids: ['g1', 'k1', gen, 'hosgeldin'] };
  };

  it('dört tür de kalıcı gider: hiçbir okumada gelmez, AL vermez, eski istemciye de gitmez', async () => {
    const { w, gen, drop, ids } = await setup();
    expect((await drop(ids)).body).toEqual({ deleted: ids, taken: [] });
    expect((await drop(ids)).body).toEqual({ deleted: ids, taken: [] }); // tekrar zararsız
    expect(await w.view()).toMatchObject({ items: [], receipts: [], gen: [], gone: ['hosgeldin', gen] });
    for (const id of ids) expect((await w.take(id)).status).toBe(410);
    expect((await accountRequest(w.st, 'get', w.secret, null, w.now())).body).not.toHaveProperty('grants');
    w.tick(1000 * DAY);
    expect((await w.take('hosgeldin')).status).toBe(410);
    const d = w.device();
    await d.sync();
    expect(d.kp()).toBe(0);
  });

  it('aynı anda AL ve SİL: tek sonuç; alınmış ödülün fişi silinmez', async () => {
    for (const alFirst of [true, false]) {
      const { w, drop, ids } = await setup();
      const d = w.device();
      const del = () => drop(ids).then((r) => r.body as { deleted: string[]; taken: string[] });
      const al = () => Promise.all(ids.map((id) => w.take(id)));
      const [a, s] = alFirst ? await Promise.all([al(), del()]) : await Promise.all([del(), al()]).then(([x, y]) => [y, x] as const);
      await d.sync();
      const won = ids.filter((_, i) => a[i].status === 200);
      expect([...s.taken].sort()).toEqual([...won].sort());
      expect(s.deleted).toHaveLength(ids.length - won.length);
      const kp: Record<string, number> = { g1: 200, k1: 5, hosgeldin: 100 };
      expect(d.kp()).toBe(won.reduce((n, id) => n + (kp[id] ?? 50), 0));
      // sıra kesin olduğunda
      await w.grant('g2');
      await w.take('g2');
      expect((await drop(['g2'])).body).toEqual({ deleted: [], taken: ['g2'] });
      await d.sync();
      expect((await w.view()).receipts.some((x) => x.id === 'g2')).toBe(true);
    }
  });

  it('yetki ve geçersiz istek; başka mesajlara dokunulmaz', async () => {
    const { w, drop } = await setup();
    expect((await drop(['g1'], 'yanlis')).status).toBe(401);
    for (const bad of [undefined, [], 'g1', [5], [''], Array(101).fill('x')]) expect((await drop(bad)).status).toBe(400);
    const before = await w.st.load();
    expect((await drop(['yok'])).body).toEqual({ deleted: ['yok'], taken: [] });
    expect(await w.st.load()).toBe(before);
    await drop(['g1']);
    expect((await w.view()).items.map((x) => x.id)).toEqual(['k1']);
    expect((await w.take('hosgeldin')).status).toBe(200);
  });
});

describe('posta: hediye kodu ve silme', () => {
  it("KP'li kod: yeni istemcide kutuya düşer, eskide bugünkü gibi; ikinci kullanım ödül vermez", async () => {
    const entry = { hash: await sha256Hex('DENEMEKODU1'), reward: { label: 'Deneme hediyesi', kp: 70 } };
    REDEEM_CODES.push(entry);
    try {
      const w = await world();
      const r = await accountRequest(w.st, 'redeem', w.secret, { code: 'deneme-kodu-1', posta: 1 }, w.now()); // yanıt kaybolsa da:
      const d = w.device();
      const item = (await d.sync()).items[0];
      expect(item).toMatchObject({ k: 'kod', kp: 70, text: 'Deneme hediyesi' });
      expect(r.body).toEqual({ reward: entry.reward, mail: item.id });
      await d.take(item.id);
      expect(d.kp()).toBe(70);
      expect((await accountRequest(w.st, 'redeem', w.secret, { code: 'deneme-kodu-1', posta: 1 }, w.now())).body).toEqual({ reward: entry.reward, already: true });
      const o = await world();
      expect((await accountRequest(o.st, 'redeem', o.secret, { code: 'deneme-kodu-1' }, o.now())).body).toEqual({ reward: entry.reward });
      expect(await o.st.load()).not.toHaveProperty('mail');
    } finally {
      REDEEM_CODES.pop();
    }
  });

  it('hesap silinince (oyuncu / yapımcı) kutudan iz kalmaz', async () => {
    for (const how of ['oyuncu', 'yapimci']) {
      const w = await world();
      await w.take('hosgeldin');
      if (how === 'oyuncu') await accountRequest(w.st, 'delete', w.secret, null, w.now());
      else await ownerWipe(w.st);
      expect(await w.st.load()).toBeNull();
    }
  });
});
