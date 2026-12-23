import { describe, expect, it } from 'vitest';
import {
  AccountStore,
  PresenceAtt,
  PresenceHub,
  PresenceServerMsg,
  PresenceSocket,
  REQUEST_QUIET_MS,
  RequestNotice,
  SOCIAL_LIMITS,
  SocialEnv,
  accountRequest,
  applyPeerOp,
  createAccount,
  friendsRequest,
  memoryAccounts,
  memoryCodes,
  newAccountCredentials,
  presenceInfo,
  secretMatches,
  type SilmeKalan,
  silmeParca,
  socialCleanup,
} from '../src';

function world() {
  const accounts = memoryAccounts();
  const codes = memoryCodes();
  let down = new Set<string>();
  const notices: { to: string; from: string; n: RequestNotice }[] = [];
  const env: SocialEnv = {
    notify: (to, from, n) => void notices.push({ to, from, n }),
    peer: async (id, op) => {
      if (down.has(id)) throw new Error('ulaşılamadı');
      return applyPeerOp(accounts.store(id), op);
    },
    codes,
  };
  const users = new Map<string, { id: string; secret: string }>();
  async function user(name: string, games = 1) {
    const { id, secret } = newAccountCredentials();
    await createAccount(accounts.store(id), id, secret);
    await accountRequest(accounts.store(id), 'put', secret, { profile: { name }, baseRev: 0, card: { name, level: 3, badges: 1, games, wins: 0 } });
    users.set(name, { id, secret });
    return name;
  }
  async function call(name: string, op: Parameters<typeof friendsRequest>[3], body: unknown = null) {
    const u = users.get(name)!;
    return friendsRequest(accounts.store(u.id), u.id, u.secret, op, body, env, secretMatches);
  }
  async function view(name: string) {
    return (await call(name, 'list')).body as {
      code: string;
      friends: { ref: string; card: { name: string } }[];
      incoming: { ref: string; card: { name: string } }[];
      outgoing: { ref: string; card: { name: string } }[];
    };
  }
  return { notices, accounts, codes, env, users, user, call, view, setDown: (ids: string[]) => (down = new Set(ids)) };
}

describe('arkadaşlar (§54 K8)', () => {
  it('kodla istek → kabul → iki tarafta arkadaş; kimlik istemciye gitmez', async () => {
    const w = world();
    await w.user('Ayşe');
    await w.user('Can');
    const can = await w.view('Can');
    expect(can.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    const r = await w.call('Ayşe', 'request', { code: can.code.toLowerCase().replace(/(....)/, '$1 ') });
    expect(r.status).toBe(200);
    expect((r.body as { state: string }).state).toBe('sent');
    const inbox = await w.view('Can');
    expect(inbox.incoming.map((x) => x.card.name)).toEqual(['Ayşe']);
    expect((await w.view('Ayşe')).outgoing.map((x) => x.card.name)).toEqual(['Can']);
    const acc = await w.call('Can', 'respond', { ref: inbox.incoming[0].ref, accept: true });
    expect(acc.status).toBe(200);
    const a = await w.view('Ayşe');
    const c = await w.view('Can');
    expect(a.friends.map((f) => f.card.name)).toEqual(['Can']);
    expect(c.friends.map((f) => f.card.name)).toEqual(['Ayşe']);
    expect(a.friends[0].ref).toBe(c.friends[0].ref); // ortak ref
    expect(a.outgoing).toEqual([]);
    const json = JSON.stringify([a, c]);
    for (const u of w.users.values()) expect(json).not.toContain(u.id);
  });

  it('karşılıklı istek kendiliğinden arkadaşlık olur', async () => {
    const w = world();
    await w.user('A');
    await w.user('B');
    await w.call('A', 'request', { code: (await w.view('B')).code });
    const r = await w.call('B', 'request', { code: (await w.view('A')).code });
    expect((r.body as { state: string }).state).toBe('friends');
    expect((await w.view('A')).friends).toHaveLength(1);
    expect((await w.view('B')).incoming).toEqual([]);
  });

  it('ret gönderene söylenmez; 30 gün yeni istek sessizce düşer', async () => {
    const w = world();
    await w.user('A');
    await w.user('B');
    const code = (await w.view('B')).code;
    await w.call('A', 'request', { code });
    const inc = (await w.view('B')).incoming[0];
    await w.call('B', 'respond', { ref: inc.ref, accept: false });
    expect((await w.view('A')).outgoing).toHaveLength(1); // "Bekliyor" kalır
    await w.call('A', 'withdraw', { ref: (await w.view('A')).outgoing[0].ref });
    const again = await w.call('A', 'request', { code });
    expect((again.body as { state: string }).state).toBe('sent');
    expect((await w.view('B')).incoming).toEqual([]);
  });

  it('engel: arkadaşlıktan çıkarır, yeni istek sessizce düşer', async () => {
    const w = world();
    await w.user('A');
    await w.user('B');
    await w.call('A', 'request', { code: (await w.view('B')).code });
    await w.call('B', 'respond', { ref: (await w.view('B')).incoming[0].ref, accept: true });
    await w.call('B', 'block', { ref: (await w.view('B')).friends[0].ref });
    expect((await w.view('A')).friends).toEqual([]);
    expect((await w.view('B')).friends).toEqual([]);
    await w.call('A', 'request', { code: (await w.view('B')).code });
    expect((await w.view('B')).incoming).toEqual([]);
    const back = await w.call('B', 'request', { code: (await w.view('A')).code });
    expect(back.status).toBe(409);
  });

  it('sınırlar: en az 1 oyun, günde 20 istek, yanlış kod kilidi, kendi kodun', async () => {
    const w = world();
    await w.user('Yeni', 0);
    await w.user('B');
    expect((await w.call('Yeni', 'request', { code: (await w.view('B')).code })).status).toBe(403);
    expect((await w.call('B', 'request', { code: (await w.view('B')).code })).status).toBe(400);
    for (let i = 0; i < SOCIAL_LIMITS.codeFails; i++) expect((await w.call('B', 'request', { code: 'ZZZZZZZZ' })).status).toBe(404);
    expect((await w.call('B', 'request', { code: 'ZZZZZZZZ' })).status).toBe(429);

    const w2 = world();
    await w2.user('S');
    const names: string[] = [];
    for (let i = 0; i < SOCIAL_LIMITS.requestsPerDay + 1; i++) names.push(await w2.user(`T${i}`));
    const res: number[] = [];
    for (const n of names) res.push((await w2.call('S', 'request', { code: (await w2.view(n)).code })).status);
    expect(res.slice(0, SOCIAL_LIMITS.requestsPerDay).every((s) => s === 200)).toBe(true);
    expect(res[SOCIAL_LIMITS.requestsPerDay]).toBe(429);
  });

  it('kod yenilenince eski kod çalışmaz', async () => {
    const w = world();
    await w.user('A');
    await w.user('B');
    const old = (await w.view('B')).code;
    const r = await w.call('B', 'code');
    const fresh = (r.body as { code: string }).code;
    expect(fresh).not.toBe(old);
    expect((await w.call('A', 'request', { code: old })).status).toBe(404);
    expect((await w.call('A', 'request', { code: fresh })).status).toBe(200);
  });

  it('karşı tarafa ulaşılamazsa sonraki listede onarılır', async () => {
    const w = world();
    await w.user('A');
    await w.user('B');
    await w.call('A', 'request', { code: (await w.view('B')).code });
    await w.call('B', 'respond', { ref: (await w.view('B')).incoming[0].ref, accept: true });
    w.setDown([w.users.get('B')!.id]);
    await w.call('A', 'remove', { ref: (await w.view('A')).friends[0].ref });
    expect((await w.view('B')).friends).toHaveLength(1); // henüz ulaşamadı
    w.setDown([]);
    await w.view('A'); // onarım
    expect((await w.view('B')).friends).toEqual([]);
  });

  it('hesap silinince arkadaşların listesinden düşer, kod bırakılır', async () => {
    const w = world();
    await w.user('A');
    await w.user('B');
    const code = (await w.view('B')).code;
    await w.call('A', 'request', { code });
    await w.call('B', 'respond', { ref: (await w.view('B')).incoming[0].ref, accept: true });
    const b = w.users.get('B')!;
    await accountRequest(w.accounts.store(b.id), 'delete', b.secret, null, Date.now(), (rec) => socialCleanup(rec, b.id, w.env));
    expect((await w.view('A')).friends).toEqual([]);
    expect(w.codes.map.has(code)).toBe(false);
  });

  const sil = async (w: ReturnType<typeof world>, name: string) => {
    const u = w.users.get(name)!;
    let k: SilmeKalan | null = null;
    await accountRequest(w.accounts.store(u.id), 'delete', u.secret, null, Date.now(), async (rec) => void (k = await socialCleanup(rec, u.id, w.env)));
    return k as SilmeKalan | null;
  };

  it('silinen hesabın kimliği iki yönde engel listelerinden, istek ve ret kayıtlarından çıkar', async () => {
    const w = world();
    for (const n of ['A', 'B', 'C']) await w.user(n);
    // A, B'yi engeller; B, C'nin isteğini reddeder
    await w.call('B', 'request', { code: (await w.view('A')).code });
    await w.call('A', 'block', { ref: (await w.view('A')).incoming[0].ref });
    await w.call('C', 'request', { code: (await w.view('B')).code });
    await w.call('B', 'respond', { ref: (await w.view('B')).incoming[0].ref, accept: false });
    const [a, b, c] = ['A', 'B', 'C'].map((n) => w.users.get(n)!.id);
    expect(w.accounts.map.get(a)!.social!.blocked).toEqual([b]);
    expect(JSON.stringify(await w.view('B'))).not.toContain('engel'); // engellenene söylenmez
    await sil(w, 'C');
    expect(JSON.stringify(w.accounts.map.get(b))).not.toContain(c);
    await sil(w, 'B');
    expect(JSON.stringify(w.accounts.map.get(a))).not.toContain(b);
  });

  it('eski engeller (karşı tarafta kaydı olmayan) liste açılınca bildirilir; hesabı kalmamış olan düşer', async () => {
    const w = world();
    await w.user('A');
    await w.user('B');
    const a = w.users.get('A')!.id;
    const b = w.users.get('B')!.id;
    await w.view('A');
    const rec = w.accounts.map.get(a)!;
    w.accounts.map.set(a, { ...rec, social: { ...rec.social!, blocked: ['kyokyokyokyokyokyoky', b] } });
    for (let i = 0; i < 3; i++) await w.view('A');
    expect(w.accounts.map.get(a)!.social!.blocked).toEqual([b]);
    expect(w.accounts.map.get(b)!.social!.engelleyen).toEqual([a]);
    await sil(w, 'B');
    expect(w.accounts.map.get(a)!.social!.blocked).toEqual([]);
  });

  it('ilk parçaya sığmayan ve ulaşılamayan karşı hesaplar sonraki parçalarda bitirilir; denemeler sınırlı', async () => {
    const seen: string[] = [];
    let down = true;
    const env = {
      peer: async (id: string) => {
        if (down && id === 'k1') throw new Error('ulaşılamadı');
        seen.push(id);
        return { r: 'ok' as const };
      },
    };
    const ids = Array.from({ length: 45 }, (_, i) => `k${i}`);
    let k: SilmeKalan | null = { self: 'ksilinen', ids, tur: 0 };
    k = await silmeParca(k, env, 30);
    expect(k!.ids).toHaveLength(16);
    down = false;
    while (k) k = await silmeParca(k, env, 30);
    expect([...seen].sort()).toEqual([...ids].sort());
    down = true;
    let tur = 0;
    k = { self: 'ksilinen', ids: ['k1'], tur: 0 };
    while (k && tur < 100) (k = await silmeParca(k, env, 30)), tur++;
    expect(tur).toBe(SOCIAL_LIMITS.silmeTur);
  });

  it('eski kayıt (social yok) ve kartsız profil yazımı bozulmaz', async () => {
    const accounts = memoryAccounts();
    const { id, secret } = newAccountCredentials();
    const st: AccountStore = accounts.store(id);
    await createAccount(st, id, secret);
    expect((await accountRequest(st, 'put', secret, { profile: { a: 1 }, baseRev: 0 })).status).toBe(200);
    const rec = (await st.load())!;
    expect(rec.card).toBeUndefined();
    expect(presenceInfo(rec, id).friends).toEqual([]);
  });
});

describe('arkadaşlık isteği anında bildirilir (sunucu)', () => {
  const settle = () => new Promise((r) => setTimeout(r, 0));
  async function two() {
    const w = world();
    await w.user('Ayşe');
    await w.user('Can');
    const code = (await w.view('Can')).code;
    const ask = async () => {
      const r = await w.call('Ayşe', 'request', { code });
      await settle();
      return r;
    };
    return { w, ask, ayse: w.users.get('Ayşe')!.id, can: w.users.get('Can')!.id };
  }

  it('kayıttan sonra bir kez haber verilir; bilgi listedeki satırla aynı, kimlik yok', async () => {
    const { w, ask, ayse, can } = await two();
    await ask();
    expect(w.notices).toHaveLength(1);
    expect(w.notices[0]).toMatchObject({ to: can, from: ayse });
    // at iki kayıtta ayrı okunur (birkaç ms fark)
    expect({ ...w.notices[0].n, at: 0 }).toEqual({ ...(await w.view('Can')).incoming[0], at: 0 });
    expect(JSON.stringify(w.notices[0].n)).not.toContain(ayse);
    await ask(); // zaten bekliyor
    expect(w.notices).toHaveLength(1);
  });

  it('haber geldiği an istek kabul edilebilir', async () => {
    const { w, ask } = await two();
    let status = 0;
    w.env.notify = async (_to, _from, n) => void (status = (await w.call('Can', 'respond', { ref: n.ref, accept: true })).status);
    await ask();
    await settle();
    expect(status).toBe(200);
    expect((await w.view('Ayşe')).friends).toHaveLength(1);
  });

  it('sessiz düşen istekte haber yok; gönderenin yanıtı aynı biçimde', async () => {
    const plain = await two();
    const open = await plain.ask();
    for (const op of ['ret', 'engel']) {
      const { w, ask } = await two();
      await ask();
      const ref = (await w.view('Can')).incoming[0].ref;
      if (op === 'ret') await w.call('Can', 'respond', { ref, accept: false });
      else await w.call('Can', 'block', { ref });
      await w.call('Ayşe', 'withdraw', { ref });
      w.notices.length = 0;
      const r = await ask();
      expect(w.notices).toHaveLength(0);
      expect(r.status).toBe(open.status);
      expect(Object.keys(r.body as object)).toEqual(Object.keys(open.body as object));
    }
  });

  it('karşılıklı istek doğrudan arkadaşlıktır: istek haberi gitmez', async () => {
    const { w, ask } = await two();
    await w.call('Can', 'request', { code: (await w.view('Ayşe')).code });
    await settle();
    w.notices.length = 0;
    expect(((await ask()).body as { state: string }).state).toBe('friends');
    expect(w.notices).toHaveLength(0);
  });

  it('haber iletilemezse ya da takılırsa istek ve yanıt etkilenmez', async () => {
    for (const bad of [() => Promise.reject(new Error('x')), () => new Promise<void>(() => {}), () => { throw new Error('x'); }]) {
      const { w, ask } = await two();
      w.env.notify = bad;
      expect((await ask()).status).toBe(200);
      expect((await w.view('Can')).incoming).toHaveLength(1);
    }
  });
});

// ------------------------------------------------------------------ çevrimiçi durum

function presenceWorld(infos: Record<string, { friends: { id: string; ref: string }[]; noInvites?: boolean; hidden?: boolean }>) {
  const socks = new Set<FakeSock>();
  let t = 1_000_000;
  const info = (id: string) =>
    infos[id] ? { id, friends: infos[id].friends, hidden: !!infos[id].hidden, noInvites: !!infos[id].noInvites, card: { name: id, level: 1, badges: 0, games: 1, wins: 0 } } : null;
  const hub = new PresenceHub({ sockets: () => socks, hello: async (tok) => info(tok), info: async (id) => info(id), now: () => t });
  class FakeSock implements PresenceSocket {
    a: PresenceAtt | null = null;
    got: PresenceServerMsg[] = [];
    closed = false;
    att() {
      return this.a;
    }
    setAtt(a: PresenceAtt) {
      this.a = a;
    }
    send(m: PresenceServerMsg) {
      this.got.push(m);
    }
    close() {
      this.closed = true;
    }
  }
  async function connect(id: string, where: 'menu' | 'room' | 'game' = 'menu') {
    const s = new FakeSock();
    socks.add(s);
    await hub.message(s, JSON.stringify({ t: 'hello', token: id, where }));
    return s;
  }
  function drop(s: FakeSock) {
    socks.delete(s);
    hub.close(s, [...socks, s].filter((x) => x !== s));
  }
  return { hub, connect, drop, tick: (ms: number) => (t += ms), socks };
}

describe('arkadaşlık isteği anında bildirilir (bağlantı)', () => {
  const n = (ref: string): RequestNotice => ({ ref, at: 5, card: { name: 'Ayşe', level: 3, badges: 1, games: 1, wins: 0 } });
  const asks = (s: { got: PresenceServerMsg[] }) => s.got.filter((m) => m.t === 'friendRequest');

  it('alıcının bütün cihazlarına gider, başkasına gitmez; gizli alıcıya da gider', async () => {
    const w = presenceWorld({ a: { friends: [] }, b: { friends: [], hidden: true }, c: { friends: [] } });
    const [a, b1, b2, c] = [await w.connect('a'), await w.connect('b'), await w.connect('b', 'game'), await w.connect('c')];
    w.hub.request('b', 'a', n('r1'));
    expect(asks(b1)).toEqual([{ t: 'friendRequest', ...n('r1') }]);
    expect(asks(b2)).toHaveLength(1);
    expect([...asks(a), ...asks(c)]).toHaveLength(0);
    w.hub.request('yok', 'a', n('r2')); // bağlı değil: hata yok
  });

  it('hazır mesaj yalnız alıcının bağlantılarına gider', async () => {
    const w = presenceWorld({ a: { friends: [] }, b: { friends: [] } });
    const [a, b1, b2] = [await w.connect('a'), await w.connect('b'), await w.connect('b', 'game')];
    w.hub.hazir('b', { ref: 'r1', m: 'mac', at: 7 });
    for (const s of [b1, b2]) expect(s.got.at(-1)).toEqual({ t: 'hazirMesaj', ref: 'r1', m: 'mac', at: 7 });
    expect(a.got.some((m) => m.t === 'hazirMesaj')).toBe(false);
  });

  it('aynı kişinin kısa arayla yeni isteği sessizdir; başka kişininki ve süre sonrası kart açar', async () => {
    const w = presenceWorld({ b: { friends: [] } });
    const b = await w.connect('b');
    w.hub.request('b', 'a', n('r1'));
    w.hub.request('b', 'a', n('r2'));
    w.hub.request('b', 'c', n('r3'));
    w.tick(REQUEST_QUIET_MS);
    w.hub.request('b', 'a', n('r4'));
    expect(asks(b).map((m) => (m as { quiet?: 1 }).quiet)).toEqual([undefined, 1, undefined, undefined]);
  });
});

describe('çevrimiçi durum ve çağrı (§54 K8)', () => {
  const pair = { a: { friends: [{ id: 'b', ref: 'r1' }] }, b: { friends: [{ id: 'a', ref: 'r1' }] }, c: { friends: [] } };

  it('bağlanınca arkadaş görünür, yer değişir, kapanınca çevrimdışı', async () => {
    const w = presenceWorld(pair);
    const a = await w.connect('a');
    const b = await w.connect('b', 'room');
    expect(b.got[0]).toMatchObject({ t: 'ready', online: [{ ref: 'r1', where: 'menu' }] });
    expect(a.got.at(-1)).toMatchObject({ t: 'status', ref: 'r1', where: 'room' });
    await w.hub.message(b, JSON.stringify({ t: 'where', where: 'game' }));
    expect(a.got.at(-1)).toMatchObject({ t: 'status', ref: 'r1', where: 'game' });
    w.drop(b);
    expect(a.got.at(-1)).toEqual({ t: 'status', ref: 'r1', where: null });
  });

  it('geçersiz jeton kapatılır; hello olmadan mesaj kapatılır', async () => {
    const w = presenceWorld(pair);
    const x = await w.connect('yok');
    expect(x.closed).toBe(true);
    const s = [...w.socks][0];
    s.closed = false;
    await w.hub.message(s, JSON.stringify({ t: 'where', where: 'game' }));
    expect(s.closed).toBe(true);
  });

  it('gizli kullanıcı çevrimdışı görünür', async () => {
    const w = presenceWorld({ ...pair, b: { ...pair.b, hidden: true } });
    const a = await w.connect('a');
    await w.connect('b');
    expect(a.got.some((m) => m.t === 'status' && m.where !== null)).toBe(false);
  });

  it('çağrı: yalnız arkadaşa, çevrimiçiyse; 2 dk sınırı; çağrı alma kapalıysa olmaz', async () => {
    const w = presenceWorld({ ...pair, c: { friends: [{ id: 'd', ref: 'r2' }] }, d: { friends: [{ id: 'c', ref: 'r2' }], noInvites: true } });
    const a = await w.connect('a', 'room');
    const room = { code: 'abcd', mode: 'solo', length: 'short', n: 2 };
    await w.hub.message(a, JSON.stringify({ t: 'invite', ref: 'r1', room }));
    expect(a.got.at(-1)).toMatchObject({ t: 'inviteResult', ok: false, reason: 'offline' });
    const b = await w.connect('b');
    await w.hub.message(a, JSON.stringify({ t: 'invite', ref: 'r1', room }));
    expect(a.got.at(-1)).toMatchObject({ t: 'inviteResult', ok: true });
    expect(b.got.at(-1)).toMatchObject({ t: 'invite', ref: 'r1', room: { code: 'ABCD', n: 2 } });
    await w.hub.message(a, JSON.stringify({ t: 'invite', ref: 'r1', room }));
    expect(a.got.at(-1)).toMatchObject({ ok: false, reason: 'rate' });
    w.tick(2 * 60_000 + 1);
    await w.hub.message(a, JSON.stringify({ t: 'invite', ref: 'r1', room }));
    expect(a.got.at(-1)).toMatchObject({ ok: true });
    await w.hub.message(a, JSON.stringify({ t: 'invite', ref: 'zzz', room }));
    expect(a.got.at(-1)).toMatchObject({ ok: false, reason: 'notFriend' });
    const c = await w.connect('c', 'room');
    await w.connect('d');
    await w.hub.message(c, JSON.stringify({ t: 'invite', ref: 'r2', room }));
    expect(c.got.at(-1)).toMatchObject({ ok: false, reason: 'off' });
  });

  it('çağrı sınırı yeniden bağlanınca ya da ikinci cihazdan sıfırlanmaz', async () => {
    const w = presenceWorld(pair);
    await w.connect('b');
    const room = { code: 'abcd', mode: 'solo', length: 'short', n: 2 };
    const a1 = await w.connect('a', 'room');
    await w.hub.message(a1, JSON.stringify({ t: 'invite', ref: 'r1', room }));
    expect(a1.got.at(-1)).toMatchObject({ ok: true });
    const a2 = await w.connect('a', 'room');
    await w.hub.message(a2, JSON.stringify({ t: 'invite', ref: 'r1', room }));
    expect(a2.got.at(-1)).toMatchObject({ ok: false, reason: 'rate' });
    w.drop(a1);
    w.drop(a2);
    const a3 = await w.connect('a', 'room');
    await w.hub.message(a3, JSON.stringify({ t: 'invite', ref: 'r1', room }));
    expect(a3.got.at(-1)).toMatchObject({ ok: false, reason: 'rate' });
    w.tick(2 * 60_000 + 1);
    await w.hub.message(a3, JSON.stringify({ t: 'invite', ref: 'r1', room }));
    expect(a3.got.at(-1)).toMatchObject({ ok: true });
  });

  it('arkadaşlık biri bağlı değilken kurulduysa: bağlanınca iki yön de çağırabilir', async () => {
    const infos: Record<string, { friends: { id: string; ref: string }[] }> = { a: { friends: [] }, b: { friends: [] } };
    const w = presenceWorld(infos);
    const room = { code: 'abcd', mode: 'solo', length: 'short', n: 1 };
    const a = await w.connect('a', 'room');
    const eski = await w.connect('b'); // b'nin eski listeyle kalmış öbür bağlantısı
    infos.a = { friends: [{ id: 'b', ref: 'r1' }] };
    infos.b = { friends: [{ id: 'a', ref: 'r1' }] };
    const b = await w.connect('b');
    expect(a.got.at(-1)).toMatchObject({ t: 'status', ref: 'r1', where: 'menu' });
    await w.hub.message(a, JSON.stringify({ t: 'invite', ref: 'r1', room }));
    expect(a.got.at(-1)).toMatchObject({ t: 'inviteResult', ok: true });
    for (const s of [eski, b]) expect(s.got.at(-1)).toMatchObject({ t: 'invite', ref: 'r1' });
    await w.hub.message(eski, JSON.stringify({ t: 'invite', ref: 'r1', room }));
    expect(eski.got.at(-1)).toMatchObject({ t: 'inviteResult', ok: true });
  });

  it('ulaşmayan çağrı: alıcı yeniden bağlanınca gelir; gönderen odadan çıktıysa, süresi dolduysa ya da eski istemciyse gelmez', async () => {
    const w = presenceWorld(pair);
    const a = await w.connect('a', 'room');
    await w.connect('b'); // bağlantısı ölü: sunucu henüz bilmiyor
    await w.hub.message(a, JSON.stringify({ t: 'invite', ref: 'r1', room: { code: 'abcd', mode: 'solo', length: 'short', n: 1 } }));
    expect(a.got.at(-1)).toMatchObject({ t: 'inviteResult', ok: true });
    const back = async (again: boolean) => {
      const s = await w.connect('b');
      s.got.length = 0;
      await w.hub.message(s, JSON.stringify({ t: 'hello', token: 'b', ...(again ? { again: 1 } : {}) }));
      return s.got.filter((m) => m.t === 'invite');
    };
    expect(await back(false)).toEqual([]);
    expect(await back(true)).toMatchObject([{ t: 'invite', ref: 'r1', room: { code: 'ABCD' }, card: { name: 'a' }, exp: 1_000_000 + 10 * 60_000 }]);
    await w.hub.message(a, JSON.stringify({ t: 'where', where: 'menu' }));
    expect(await back(true)).toEqual([]);
    await w.hub.message(a, JSON.stringify({ t: 'where', where: 'room' }));
    expect(await back(true)).toEqual([]); // başka oda olabilir
    w.tick(2 * 60_000 + 1);
    await w.hub.message(a, JSON.stringify({ t: 'invite', ref: 'r1', room: { code: 'abce', mode: 'solo', length: 'short', n: 1 } }));
    expect(await back(true)).toHaveLength(1);
    w.tick(10 * 60_000 + 1);
    expect(await back(true)).toEqual([]);
  });

  it('iki cihaz: biri kapanınca diğeri çevrimiçi kalır', async () => {
    const w = presenceWorld(pair);
    const a = await w.connect('a');
    const b1 = await w.connect('b');
    await w.connect('b', 'game');
    w.drop(b1);
    expect(a.got.at(-1)).toMatchObject({ t: 'status', ref: 'r1', where: 'game' });
  });
});
