import { describe, expect, it } from 'vitest';
import {
  AccountStore,
  BildirHak,
  Client,
  DESTEK,
  IsView,
  KutuListe,
  OwnerKutuEnv,
  OwnerKutuOp,
  Room,
  ServerMsg,
  SocialEnv,
  accountRequest,
  applyPeerOp,
  bildirArkadas,
  bildirHak,
  createAccount,
  destekGonder,
  destekOpOf,
  kadroHesabi,
  kutuBildir,
  kutuForget,
  kutuIsle,
  kutuList,
  kutuMail,
  kutuMesaj,
  kutuPeek,
  kutuSweep,
  memoryAccounts,
  memoryCodes,
  memoryKutu,
  memoryNames,
  nameKey,
  newAccountCredentials,
  ownerKutu,
  ownerKutuOpOf,
  setName,
  syncName,
  takeBackName,
} from '../src';

const DAY = 86_400_000;
const MSG = { tur: 'hata', text: 'Taş geri dönmüyor', key: 'anahtar-1', surum: 'abc1234', cihaz: 'telefon' };

function world() {
  const accounts = memoryAccounts();
  const names = memoryNames();
  const kutu = memoryKutu();
  const social: SocialEnv = { peer: (id, op) => applyPeerOp(accounts.store(id), op), codes: memoryCodes(), names };
  const user = async (name: string, games = 1) => {
    const { id, secret } = newAccountCredentials();
    const st: AccountStore = accounts.store(id);
    await createAccount(st, id, secret);
    await accountRequest(st, 'put', secret, { profile: { name, nameSet: true }, baseRev: 0, card: { name, level: 1, badges: 0, games, wins: 0 } }, Date.now(), undefined, (b) => syncName(st, id, social, b));
    expect((await setName(st, id, social, { name })).status).toBe(200);
    return { id, secret, st, name };
  };
  type U = Awaited<ReturnType<typeof user>>;
  const yaz = (u: U, body: unknown = MSG, now = Date.now()) => destekGonder(u.st, u.id, u.secret, body, (is) => kutuMesaj(kutu, is), now);
  const env = (owner: U): OwnerKutuEnv => ({
    ownerIds: [owner.id],
    list: (f) => kutuList(kutu, f),
    get: (ref) => kutu.get(ref),
    isle: (ref, x) => kutuIsle(kutu, ref, x),
    forget: (a) => kutuForget(kutu, a),
    peek: (a) => kutuPeek(accounts.store(a)),
    mail: (a, item) => kutuMail(accounts.store(a), item),
    takeName: (a, key) => takeBackName(accounts.store(a), a, social, key),
  });
  const own = (o: U, op: OwnerKutuOp, body: unknown = null) => ownerKutu(o.st, o.id, o.secret, op, body, env(o));
  const list = async (o: U, f: unknown = null) => (await own(o, 'list', f)).body as KutuListe;
  return { accounts, names, kutu, social, user, yaz, own, list, env };
}

describe('yapımcıya mesaj', () => {
  it('gönderilir; aynı anahtar ikinci mesaj açmaz ve haktan düşmez', async () => {
    const w = world();
    const u = await w.user('Ayşegül');
    expect(await w.yaz(u)).toEqual({ status: 201, body: { ok: true } });
    expect((await w.yaz(u)).status).toBe(201);
    expect(w.kutu.map.size).toBe(1);
    expect((await u.st.load())!.destek!.m).toHaveLength(1);
    expect([...w.kutu.map.values()][0]).toMatchObject({ k: 'mesaj', durum: 'yeni', ad: 'Ayşegül', tur: 'hata', text: MSG.text, surum: 'abc1234', cihaz: 'telefon' });
  });

  it('bozuk istek, hiç oyun bitirmemiş hesap ve günlük sınır geri çevrilir', async () => {
    const w = world();
    const u = await w.user('Kerem');
    for (const bad of [{ tur: 'x' }, { text: '  ' }, { text: 'x'.repeat(DESTEK.textMax + 1) }, { key: 'a' }, { key: undefined }]) expect((await w.yaz(u, { ...MSG, ...bad })).status).toBe(400);
    expect((await destekGonder(u.st, u.id, 'yanlis', MSG, async () => true)).status).toBe(401);
    expect(await w.yaz(await w.user('Yeni Gelen', 0))).toMatchObject({ status: 403, body: { reason: 'erken' } });
    for (let i = 0; i < DESTEK.mesajGun; i++) expect((await w.yaz(u, { ...MSG, key: `anahtar-${i}` })).status).toBe(201);
    expect((await w.yaz(u, { ...MSG, key: 'anahtar-son' })).status).toBe(429);
    expect((await w.yaz(u, { ...MSG, key: 'anahtar-son' }, Date.now() + DAY + 1)).status).toBe(201);
  });

  it('kutuya ulaşılamazsa hata döner; aynı anahtarla yeniden denenince geçer', async () => {
    const w = world();
    const u = await w.user('Kerem');
    expect((await destekGonder(u.st, u.id, u.secret, MSG, () => Promise.reject(new Error('yok')))).status).toBe(503);
    expect((await w.yaz(u)).status).toBe(201);
    expect((await u.st.load())!.destek!.m).toHaveLength(1);
  });
});

describe('bildirme', () => {
  it('bildirilen başına tek iş; aynı kişi bir kez sayılır, yeni bildirim kapalı işi açar', async () => {
    const w = world();
    const k = w.kutu;
    const g = { acct: 'hedef', ad: 'Kötü', neden: 'ad' as const, oda: 'ABCD' };
    await kutuBildir(k, { ...g, from: 'a' }, 1);
    await kutuBildir(k, { ...g, from: 'a', neden: 'taciz' }, 2);
    await kutuBildir(k, { ...g, from: 'b' }, 3);
    expect(k.map.size).toBe(1);
    const ref = [...k.map.keys()][0];
    expect([...k.map.values()][0]).toMatchObject({ durum: 'yeni', by: [{ neden: 'taciz', at: 2 }, { neden: 'ad', at: 3 }] });
    await kutuIsle(k, ref, { ne: 'durum', durum: 'kapali' }, 4);
    expect(k.map.get(ref)).toMatchObject({ durum: 'kapali', kapandi: 4 });
    await kutuBildir(k, { ...g, from: 'c' }, 5);
    expect(k.map.get(ref)!.durum).toBe('yeni');
    expect(k.map.get(ref)!.kapandi).toBeUndefined();
  });

  it('arkadaş listesinden: ref ile; tanınmayan ref ve neden geri çevrilir', async () => {
    const w = world();
    const a = await w.user('Ayşegül');
    const b = await w.user('Berkant');
    await applyPeerOp(a.st, { k: 'refJoin', from: b.id, ref: 'ortakref0001', card: null });
    const send = (body: unknown) => bildirArkadas(a.st, a.id, a.secret, body, (g) => kutuBildir(w.kutu, g));
    expect((await send({ ref: 'yok', neden: 'ad' })).status).toBe(404);
    expect((await send({ ref: 'ortakref0001', neden: 'x' })).status).toBe(400);
    expect(await send({ ref: 'ortakref0001', neden: 'taciz' })).toMatchObject({ status: 200, body: { ok: true } });
    expect([...w.kutu.map.values()][0]).toMatchObject({ k: 'bildirim', acct: b.id });
  });

  it('günlük hak bitince "bekle", ertesi gün yeniden açılır', async () => {
    const w = world();
    const u = await w.user('Kerem');
    for (let i = 0; i < DESTEK.bildirGun; i++) expect(await bildirHak(u.st, 1000 + i)).toBe('ok');
    expect(await bildirHak(u.st, 2000)).toBe('bekle');
    expect(await bildirHak(u.st, 2000 + DAY)).toBe('ok');
  });
});

describe('masadan bildirme', () => {
  class C implements Client {
    msgs: ServerMsg[] = [];
    send(m: ServerMsg) {
      this.msgs.push(m);
    }
    close() {}
  }
  const T = { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000 };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  /** Gerçek biçimde hesap kimliği (oda başkasını kabul etmez). */
  const H = (i: number) => `khesap${'ab'[i]}`.padEnd(20, 'x');
  function table() {
    const room = new Room('BLDR', 'solo', 'classic', T);
    const cs = [new C(), new C()];
    cs.forEach((c, i) => {
      room.join(c, ['Ali', 'Banu'][i], {} as never);
      room.markAccount(c, { id: H(i) });
    });
    room.start();
    const got = (i: number) => cs[i].msgs.filter((m) => m.t === 'reported');
    return { room, cs, got };
  }

  it('oyuncu ve bot koltuğu aynı yanıtı verir; yalnız oyuncunun hesabı iletilir', async () => {
    const { room, cs, got } = table();
    const calls: unknown[] = [];
    room.onReport = async (from, target, neden, oda): Promise<BildirHak> => (calls.push([from, target, neden, oda]), 'ok');
    room.handle(cs[0], { t: 'report', to: 1, neden: 'hile' });
    await tick();
    room.handle(cs[0], { t: 'report', to: 2, neden: 'hile' });
    await tick();
    expect(calls).toEqual([
      [H(0), { acct: H(1), ad: 'Banu' }, 'hile', 'BLDR'],
      [H(0), null, 'hile', 'BLDR'],
    ]);
    const [x, y] = got(0) as { to: number }[];
    expect({ ...x, to: 0 }).toEqual({ ...y, to: 0 });
    expect(got(1)).toEqual([]);
    room.dispose();
  });

  it('çıkan oyuncu da bildirilebilir; bozuk ileti ve kapalı özellik yok sayılır', async () => {
    const { room, cs, got } = table();
    room.handle(cs[0], { t: 'report', to: 1, neden: 'ad' });
    await tick();
    expect(got(0)).toEqual([]); // özellik kapalı
    const seen: unknown[] = [];
    room.onReport = async (_f, target): Promise<BildirHak> => (seen.push(target), 'ok');
    for (const bad of [{ to: 0 }, { to: 4 }, { to: 1.5 }, { neden: 'x' }]) room.handle(cs[0], { t: 'report', to: 1, neden: 'ad', ...bad } as never);
    await tick();
    expect(seen).toEqual([]);
    room.leave(cs[1]);
    room.handle(cs[0], { t: 'report', to: 1, neden: 'ad' });
    await tick();
    expect(seen).toEqual([{ acct: H(1), ad: 'Banu' }]);
    room.onReport = () => Promise.reject(new Error('ulaşılamadı'));
    room.handle(cs[0], { t: 'report', to: 1, neden: 'ad' });
    await tick();
    expect(got(0).at(-1)).toMatchObject({ ok: false });
    room.dispose();
  });
});

describe('gelen kutusu', () => {
  it('yalnız yapımcı görür; hesap kimliği ve bildiren hiçbir yanıtta yok', async () => {
    const w = world();
    const o = await w.user('Yapan Kişi');
    const u = await w.user('Ayşegül');
    const v = await w.user('Berkant');
    await w.yaz(u);
    await kutuBildir(w.kutu, { from: u.id, acct: v.id, ad: 'Berkant', neden: 'bekletme', oda: 'ABCD' });
    expect((await ownerKutu(u.st, u.id, u.secret, 'list', null, w.env(o))).status).toBe(403);
    expect((await ownerKutu(o.st, o.id, 'yanlis', 'list', null, w.env(o))).status).toBe(401);
    const l = await w.list(o);
    expect(l.yeni).toEqual({ mesaj: 1, bildirim: 1 });
    expect(l.list.find((x) => x.k === 'bildirim')).toMatchObject({ ad: 'Berkant', kisi: 1, nedenler: { bekletme: 1 }, son: [{ neden: 'bekletme', oda: 'ABCD' }] });
    const json = JSON.stringify(l);
    for (const x of [u, v]) expect(json).not.toContain(x.id);
    for (const is of w.kutu.map.values()) if (is.k === 'bildirim') expect(json).not.toContain(is.by[0].h);
    expect((await w.list(o, { tur: 'mesaj' })).list.map((x) => x.k)).toEqual(['mesaj']);
  });

  it('kadrodaki ad yapımcıya işaretli görünür; kutudan düşmez, hesap işlemi yapılmaz', async () => {
    const w = world();
    const o = await w.user('Yapan Kişi');
    const u = await w.user('Ayşegül');
    await kutuBildir(w.kutu, { from: u.id, acct: kadroHesabi('Örnek 1'), ad: 'Örnek 1', neden: 'bekletme', oda: 'ABCD' });
    for (let i = 0; i < 2; i++) expect((await w.list(o)).list).toMatchObject([{ ad: 'Örnek 1 (kadro)', kisi: 1 }]);
    const { ref } = (await w.list(o)).list[0];
    expect((await w.own(o, 'ad', { ref })).status).toBe(400);
    expect((await w.own(o, 'yanit', { ref, text: 'x', key: 'abcdefgh' })).status).toBe(400);
    expect((await w.own(o, 'durum', { ref, durum: 'kapali' })).body).toMatchObject({ is: { durum: 'kapali', ad: 'Örnek 1 (kadro)' } });
  });

  it('sayfalar: yeniden eskiye, tekrar ve atlama yok; kapanan iş yalnız istenince', async () => {
    const w = world();
    const o = await w.user('Yapan Kişi');
    const u = await w.user('Ayşegül');
    const base = { k: 'mesaj' as const, durum: 'yeni' as const, acct: u.id, ad: u.name, tur: 'hata' as const, text: 'x', surum: '', cihaz: 'telefon' as const };
    const n = DESTEK.sayfa + 5;
    for (let i = 0; i < n; i++) await kutuMesaj(w.kutu, { ...base, ref: i.toString(16).padStart(16, '0'), at: 1000 + (i >> 1) });
    const a = await w.list(o);
    const b = await w.list(o, { sonra: a.sonra });
    expect(a.list).toHaveLength(DESTEK.sayfa);
    expect(b.sonra).toBeUndefined();
    expect(new Set([...a.list, ...b.list].map((x) => x.ref)).size).toBe(n);
    const r = await w.own(o, 'durum', { ref: a.list[0].ref, durum: 'kapali' });
    expect(r).toMatchObject({ status: 200, body: { ok: true, is: { durum: 'kapali' } } });
    expect((await w.list(o)).list.some((x) => x.ref === a.list[0].ref)).toBe(false);
    expect((await w.list(o, { durum: 'kapali' })).list.map((x) => x.ref)).toEqual([a.list[0].ref]);
  });

  it('veri başvurusu: hiç oynamamış hesap da gönderir; yapımcı yanıt için son günü görür, yanıt son günü silmez', async () => {
    const w = world();
    const o = await w.user('Yapan Kişi');
    const u = await w.user('Yeni Gelen', 0);
    const now = Date.now();
    expect((await w.yaz(u, { ...MSG, tur: 'veri' }, now)).status).toBe(201);
    const is = (await w.list(o)).list[0];
    expect(is).toMatchObject({ k: 'mesaj', tur: 'veri', son: now + DESTEK.veriMs });
    expect((await w.own(o, 'yanit', { ref: is.ref, text: 'Yanıt', key: 'yanit-1' })).body).toMatchObject({ is: { son: now + DESTEK.veriMs } });
    await w.yaz(o, MSG);
    expect((await w.list(o)).list.find((x) => x.k === 'mesaj' && x.tur === 'hata')).not.toHaveProperty('son');
  });

  it('yanıt oyuncunun Posta kutusuna düşer, çift gönderim tek mesaj; bildirimde uyarı olur', async () => {
    const w = world();
    const o = await w.user('Yapan Kişi');
    const u = await w.user('Ayşegül');
    await w.yaz(u);
    await kutuBildir(w.kutu, { from: 'x', acct: u.id, ad: u.name, neden: 'taciz' });
    const l = (await w.list(o)).list;
    const m = l.find((x) => x.k === 'mesaj')!;
    const b = l.find((x) => x.k === 'bildirim')!;
    expect((await w.own(o, 'yanit', { ref: m.ref, text: '', key: 'yanit-1' })).status).toBe(400);
    for (let i = 0; i < 2; i++) expect(await w.own(o, 'yanit', { ref: m.ref, text: 'Düzelttik', key: 'yanit-1' })).toMatchObject({ status: 200, body: { is: { durum: 'acik', yanit: { text: 'Düzelttik' } } } });
    const w2 = (await w.own(o, 'yanit', { ref: b.ref, text: 'Lütfen saygılı ol', key: 'yanit-2' })).body as { is: IsView };
    expect(w2.is).toMatchObject({ durum: 'acik', islem: [{ ne: 'uyari' }] });
    const items = (await u.st.load())!.mail!.items!.filter((x) => x.id.startsWith('y:'));
    expect(items.map((x) => x.text)).toEqual(['Düzelttik', 'Lütfen saygılı ol']);
    const log = (await o.st.load())!.ownerLog!;
    // işlem kaydında kime yapıldığı yazmaz: yalnız tür ve zaman
    expect(log.length).toBeGreaterThan(0);
    for (const x of log) expect(x).toEqual({ at: expect.any(Number), op: 'kutuYanit' });
  });

  it('ad geri alınır: varsayılan ad, ücretsiz yeni seçim, aynı ad yeniden alınamaz', async () => {
    const w = world();
    const o = await w.user('Yapan Kişi');
    const u = await w.user('Berbat Ad');
    await kutuBildir(w.kutu, { from: 'x', acct: u.id, ad: u.name, neden: 'ad' });
    const { ref } = (await w.list(o)).list[0];
    expect(await w.own(o, 'ad', { ref })).toMatchObject({ status: 200, body: { is: { ad: 'Berbat Ad', islem: [{ ne: 'ad' }] } } });
    const rec = (await u.st.load())!;
    expect(rec.nameReg!.key).not.toBe(nameKey('Berbat Ad'));
    expect(rec.nameLost).toBe(nameKey('Berbat Ad'));
    expect(rec.mail!.items!.some((x) => x.title === 'Oyun adın kaldırıldı')).toBe(true);
    expect((await setName(u.st, u.id, w.social, { name: 'berbat ad', free: true })).status).toBe(400);
    expect((await setName(u.st, u.id, w.social, { name: 'Güzel Ad', free: true })).status).toBe(200);
    // adını değiştirmiş oyuncuya dokunulmaz
    expect(await w.own(o, 'ad', { ref })).toMatchObject({ status: 409, body: { reason: 'degisti' } });
    expect((await u.st.load())!.nameReg!.display).toBe('Güzel Ad');
  });

  it('silinen hesabın işleri gider; 90 günden eski kapalı iş ve bildirim silinir', async () => {
    const w = world();
    const o = await w.user('Yapan Kişi');
    const u = await w.user('Ayşegül');
    const now = Date.now();
    await w.yaz(u, MSG, now);
    const { ref } = (await w.list(o)).list[0];
    await kutuIsle(w.kutu, ref, { ne: 'durum', durum: 'kapali' }, now);
    await kutuBildir(w.kutu, { from: 'a', acct: 'h', ad: 'H', neden: 'ad' }, now + 5);
    expect(await kutuSweep(w.kutu, now + 10)).toBe(Math.min(now + DESTEK.mesajMs, now + 5 + DESTEK.bildirimMs));
    await kutuSweep(w.kutu, now + DESTEK.mesajMs);
    expect(w.kutu.map.has(ref)).toBe(false);
    expect(await kutuSweep(w.kutu, now + 5 + Math.max(DESTEK.mesajMs, DESTEK.bildirimMs))).toBeNull();
    expect(w.kutu.map.size).toBe(0);
    // hesabı silinmiş oyuncunun işi listede görünmez, kutudan da silinir
    await w.yaz(u, { ...MSG, key: 'anahtar-2' });
    await u.st.wipe();
    expect(await w.list(o)).toEqual({ list: [], yeni: { mesaj: 0, bildirim: 0 } });
    expect(w.kutu.map.size).toBe(0);
  });

  it('bildirimin süresi yapıldığı andan işler: iş açık olsa da eski bildirim ve işlem düşer', async () => {
    const w = world();
    const g = { acct: 'h', ad: 'H', neden: 'ad' as const };
    await kutuBildir(w.kutu, { ...g, from: 'a' }, 1000);
    const ref = [...w.kutu.map.keys()][0];
    await kutuIsle(w.kutu, ref, { ne: 'yanit', text: 'uyarı' }, 1001);
    await kutuBildir(w.kutu, { ...g, from: 'b', neden: 'hile' }, 5000);
    expect(await kutuSweep(w.kutu, 1001 + DESTEK.bildirimMs)).toBe(5000 + DESTEK.bildirimMs);
    const is = w.kutu.map.get(ref)!;
    expect(is).toMatchObject({ durum: 'acik', by: [{ neden: 'hile', at: 5000 }] });
    expect('islem' in is).toBe(false);
  });

  it('bildiren hesabını silince yalnız kendi bildirimi gider; başka bildirimi olmayan iş de silinir', async () => {
    const w = world();
    const g = { acct: 'h1', ad: 'H1', neden: 'ad' as const };
    await kutuBildir(w.kutu, { ...g, from: 'a' }, 1);
    await kutuBildir(w.kutu, { ...g, from: 'b', neden: 'hile' }, 2);
    await kutuBildir(w.kutu, { ...g, acct: 'h2', ad: 'H2', from: 'a' }, 3);
    await kutuForget(w.kutu, 'a');
    const left = [...w.kutu.map.values()];
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ acct: 'h1', by: [{ neden: 'hile', at: 2 }] });
    await kutuForget(w.kutu, 'b');
    expect(w.kutu.map.size).toBe(0);
  });

  it('yollar', () => {
    expect([destekOpOf('POST', '/v1/destek'), destekOpOf('POST', '/v1/bildir'), destekOpOf('GET', '/v1/destek')]).toEqual(['mesaj', 'bildir', null]);
    expect([ownerKutuOpOf('GET', '/v1/owner/kutu'), ownerKutuOpOf('POST', '/v1/owner/kutu/ad'), ownerKutuOpOf('POST', '/v1/owner/kutu'), ownerKutuOpOf('GET', '/v1/owner/kutu/ad')]).toEqual(['list', 'ad', null, null]);
  });
});
