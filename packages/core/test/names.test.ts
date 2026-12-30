import { describe, expect, it } from 'vitest';
import {
  NAME_LIMITS,
  SocialEnv,
  accountRequest,
  applyPeerOp,
  checkNameText,
  defaultName,
  isBadName,
  createAccount,
  friendsRequest,
  memoryAccounts,
  memoryCodes,
  memoryNames,
  nameCandidates,
  nameExpired,
  nameKey,
  nameRequest,
  newAccountCredentials,
  pushCardBatch,
  secretMatches,
  socialCleanup,
  syncName,
} from '../src';

const DAY = 86_400_000;

function world() {
  let T = 1_800_000_000_000;
  const accounts = memoryAccounts();
  const codes = memoryCodes();
  const names = memoryNames(() => T);
  let scheduled = 0;
  const owners: string[] = [];
  const env: SocialEnv = {
    peer: (id, op) => applyPeerOp(accounts.store(id), op, T),
    codes,
    names,
    schedule: () => void scheduled++,
    owners,
  };
  const users = new Map<string, { id: string; secret: string }>();
  const st = (who: string) => accounts.store(users.get(who)!.id);
  /** Profil yaz (istemcinin bulut eşitlemesi); nameApi: yeni istemci. */
  async function put(who: string, name: string, o: { nameSet?: boolean; nameApi?: boolean; games?: number } = {}) {
    const u = users.get(who)!;
    const rec = await accounts.store(u.id).load();
    const body = { profile: { name, nameSet: o.nameSet ?? true }, baseRev: rec!.rev, card: { name, level: 3, badges: 0, games: o.games ?? 1, wins: 0 }, ...(o.nameApi ? { nameApi: 1 } : {}) };
    return accountRequest(accounts.store(u.id), 'put', u.secret, body, T, undefined, (b) => syncName(accounts.store(u.id), u.id, env, b, T));
  }
  async function user(who: string, name = who, o: { nameSet?: boolean; createdAgo?: number; nameApi?: boolean } = {}) {
    const { id, secret } = newAccountCredentials();
    await createAccount(accounts.store(id), id, secret, T - (o.createdAgo ?? 0));
    users.set(who, { id, secret });
    const r = await put(who, name, o);
    return r.body as { rev: number; name?: string; nameLost?: boolean };
  }
  const fr = (who: string, op: Parameters<typeof friendsRequest>[3], body: unknown = null) => {
    const u = users.get(who)!;
    return friendsRequest(accounts.store(u.id), u.id, u.secret, op, body, env, secretMatches, T);
  };
  const nm = (who: string, op: 'check' | 'set', body: unknown) => {
    const u = users.get(who)!;
    return nameRequest(accounts.store(u.id), u.id, u.secret, op, body, env, secretMatches, T);
  };
  const regName = async (who: string) => (await st(who).load())!.nameReg?.display;
  /** İki oyuncuyu arkadaş yap (adla istek + kabul). */
  async function befriend(a: string, b: string) {
    const r = await fr(a, 'request', { name: (await regName(b))! });
    expect(r.status).toBe(200);
    const v = (await fr(b, 'list')).body as { incoming: { ref: string }[] };
    await fr(b, 'respond', { ref: v.incoming[v.incoming.length - 1].ref, accept: true });
  }
  return {
    accounts,
    names,
    env,
    owners,
    users,
    user,
    put,
    fr,
    nm,
    st,
    regName,
    befriend,
    scheduled: () => scheduled,
    tick: (ms: number) => void (T += ms),
  };
}

describe('oyun adı metni (§61)', () => {
  it('anahtar: Türkçe harf, büyük/küçük harf, boşluk, _ ve . farkı yok', () => {
    const k = nameKey('kerem07');
    for (const s of ['Kerem 07', 'KEREM_07', 'Kérem07', 'kerem.07', ' Kerem  07 ']) expect(nameKey(s)).toBe(k);
    expect(nameKey('IŞIK Ağaç')).toBe('isikagac');
    expect(nameKey('İnci Gül Öz')).toBe('inciguloz');
    expect(nameKey('Şükrü Çelik')).toBe('sukrucelik');
  });

  it('kurallar: 3–16, izinli karakterler, en az 2 harf, ayrılmış adlar, süzgeç', () => {
    expect(checkNameText('  Kerem   07 ')).toEqual({ ok: true, name: 'Kerem 07' });
    expect(checkNameText('Işık_Ağaç').ok).toBe(true);
    expect(checkNameText('Al').ok).toBe(false);
    expect(checkNameText('Abcdefghijklmnopq').ok).toBe(false);
    expect(checkNameText('Kerem!').ok).toBe(false);
    expect(checkNameText('A 12345').ok).toBe(false);
    for (const r of ['Oyuncu 576', 'oyuncu', 'Bot 2', 'Destek', 'Yönetici', 'Küt', 'Admin_1']) expect(checkNameText(r)).toMatchObject({ ok: false, problem: 'reserved' });
    expect(checkNameText('Orospu 1')).toMatchObject({ ok: false, problem: 'bad' });
    expect(checkNameText('amk 12')).toMatchObject({ ok: false, problem: 'bad' });
    // sözcük içinde kısa kök yanlış eşleşmez
    for (const fine of ['Işık', 'Kasık Ağrısı', 'Gotham', 'Seksen Yedi', 'Ambar']) expect(checkNameText(fine).ok).toBe(true);
  });

  it('öneriler 16 karakteri geçmez, kurallara uyar, birbirinden farklı', () => {
    const c = nameCandidates('Kerem Yıldırımlar');
    expect(c.length).toBeGreaterThanOrEqual(5);
    for (const n of c) {
      expect([...n].length).toBeLessThanOrEqual(16);
      expect(checkNameText(n).ok).toBe(true);
    }
    expect(new Set(c.map(nameKey)).size).toBe(c.length);
  });
});

describe('ad dizini ve geçiş (§61 A-2)', () => {
  it('ilk eşitlemede ad dizine yazılır; çakışan varsayılan ada sessizce yeni varsayılan verilir', async () => {
    const w = world();
    expect((await w.user('a', 'Oyuncu 576', { nameSet: false })).name).toBe('Oyuncu 576');
    const b = await w.user('b', 'Oyuncu 576', { nameSet: false });
    expect(b.name).toMatch(/^Oyuncu \d{5,6}$/);
    expect(b.nameLost).toBe(false);
    expect((await w.st('b').load())!.card!.name).toBe(b.name);
    expect(w.names.map.get(nameKey(b.name!))?.owner).toBe(w.users.get('b')!.id);
  });

  it('seçilmiş ad çakışırsa eski hesap kazanır, sonradan gelse de; diğeri bir kez ücretsiz yeni ad seçer', async () => {
    const w = world();
    // yeni hesap önce bağlanır ve adı alır
    expect((await w.user('yeni', 'Kerem', { createdAgo: 1 * DAY })).name).toBe('Kerem');
    // eski hesap sonra gelir: ad ona geçer
    expect((await w.user('eski', 'kerem', { createdAgo: 30 * DAY })).name).toBe('kerem');
    const yeni = (await w.st('yeni').load())!;
    expect(yeni.nameReg).toBeUndefined();
    expect(yeni.nameLost).toBe('kerem');
    // yeni hesabın profil yazımı artık dizine gitmez, YENİ AD SEÇ bayrağı döner
    expect((await w.put('yeni', 'Kerem')).body).toMatchObject({ nameLost: true });
    const u = w.users.get('yeni')!;
    expect((await accountRequest(w.st('yeni'), 'get', u.secret, null)).body).toMatchObject({ nameLost: true });
    // alınmış ad: öneriler boş adlar
    const chk = (await w.nm('yeni', 'check', { name: 'Kerem', free: true })).body as { ok: boolean; suggestions: string[] };
    expect(chk.ok).toBe(false);
    expect(chk.suggestions).toHaveLength(3);
    const set = await w.nm('yeni', 'set', { name: chk.suggestions[0], free: true });
    expect(set.status).toBe(200);
    const after = (await w.st('yeni').load())!;
    expect(after.nameLost).toBeUndefined();
    expect(after.nameReg).toMatchObject({ display: chk.suggestions[0], at: 0 }); // ücretsiz seçim 7 günü başlatmaz
    // aynı oyuncu yeni seçimden hemen sonra yine değiştirebilir (7 gün sayılmadı)
    expect((await w.nm('yeni', 'set', { name: 'Kerem Usta' })).status).toBe(200);
  });

  it('eski hesap bile Faz A sonrası seçilmiş (legacy olmayan) adı alamaz', async () => {
    const w = world();
    await w.user('eski', 'Ayşe', { createdAgo: 90 * DAY });
    await w.user('yeni', 'Zehra', { createdAgo: 1 * DAY });
    expect((await w.nm('eski', 'set', { name: 'Zehra' })).status).toBe(409);
  });
});

describe('ad değiştirme (§61 A-3)', () => {
  it('7 günde bir; alınmış ad 409 + öneri; bırakılan ad 30 gün yalnız eski sahibine', async () => {
    const w = world();
    await w.user('a', 'Kerem');
    await w.user('b', 'Mert');
    // alınmış (yazılışı farklı)
    const taken = await w.nm('a', 'check', { name: 'MERT' });
    expect(taken.body).toMatchObject({ ok: false, reason: 'taken' });
    expect((await w.nm('a', 'set', { name: 'Mert' })).status).toBe(409);
    // değiştir: Kerem → Kerem Usta
    expect((await w.nm('a', 'set', { name: 'Kerem Usta' })).body).toEqual({ name: 'Kerem Usta' });
    // 7 gün dolmadan ikinci değişiklik yok
    const wait = await w.nm('a', 'check', { name: 'Kerem 61' });
    expect(wait.body).toMatchObject({ ok: false, reason: 'wait' });
    expect((await w.nm('a', 'set', { name: 'Kerem 61' })).status).toBe(429);
    // yazılış değişikliği (aynı anahtar) serbest
    expect((await w.nm('a', 'set', { name: 'kerem usta' })).status).toBe(200);
    // bırakılan "Kerem": başkası 30 gün alamaz
    expect((await w.nm('b', 'check', { name: 'kerem' })).body).toMatchObject({ ok: false, reason: 'taken' });
    w.tick(7 * DAY + 1);
    // eski sahibi geri alabilir
    expect((await w.nm('a', 'check', { name: 'Kerem' })).body).toMatchObject({ ok: true });
    w.tick(24 * DAY);
    expect((await w.nm('b', 'set', { name: 'Kerem' })).status).toBe(200);
    expect((await w.nm('a', 'check', { name: 'Kerem' })).body).toMatchObject({ ok: false, reason: 'taken' });
  });

  it('kurala uymayan ad: sebep metni', async () => {
    const w = world();
    await w.user('a', 'Kerem');
    expect((await w.nm('a', 'check', { name: 'Oyuncu 5' })).body).toMatchObject({ ok: false, reason: 'reserved' });
    expect((await w.nm('a', 'set', { name: 'x' })).status).toBe(400);
    expect((await w.nm('a', 'check', { name: 'Kerem' })).body).toMatchObject({ ok: true, mine: true });
  });

  it('eski istemci profil yolundan adını değiştirir (kural uyarsa); yeni istemcide profil yolu adı değiştirmez', async () => {
    const w = world();
    await w.user('eski', 'Deniz');
    await w.user('yeni', 'Ece', { nameApi: true });
    await w.user('diger', 'Selin');
    expect((await w.put('eski', 'Deniz Su')).body).toMatchObject({ name: 'Deniz Su' });
    expect(await w.regName('eski')).toBe('Deniz Su');
    // alınmış ada geçemez: kart kayıtlı adla kalır
    w.tick(8 * DAY);
    expect((await w.put('eski', 'Selin')).body).toMatchObject({ name: 'Deniz Su' });
    expect((await w.st('eski').load())!.card!.name).toBe('Deniz Su');
    // yeni istemci: profil yolu adı değiştirmez, kayıtlı ad döner
    expect((await w.put('yeni', 'Ece Nur', { nameApi: true })).body).toMatchObject({ name: 'Ece' });
    expect((await w.st('yeni').load())!.card!.name).toBe('Ece');
  });

  it('hesap silinince ad bırakılır (30 gün kimseye verilmez)', async () => {
    const w = world();
    await w.user('a', 'Kerem');
    await w.user('b', 'Mert');
    const u = w.users.get('a')!;
    await accountRequest(w.st('a'), 'delete', u.secret, null, Date.now(), (rec) => socialCleanup(rec, u.id, w.env));
    expect((await w.nm('b', 'check', { name: 'Kerem' })).body).toMatchObject({ ok: false, reason: 'taken' });
    w.tick(31 * DAY);
    expect((await w.nm('b', 'check', { name: 'Kerem' })).body).toMatchObject({ ok: true });
  });

  it('bekletmesi dolan ad kaydı dizinden silinir (ad ve eski kimlik kalmaz)', async () => {
    let t = 1000;
    const n = memoryNames(() => t);
    await n.claim('kerem', { id: 'k1', created: 1, display: 'Kerem', legacy: false });
    await n.release('kerem', 'k1');
    expect((await n.lookup('kerem'))?.prev).toBe('k1');
    expect(nameExpired(n.map.get('kerem')!, t)).toBe(false);
    t += 31 * DAY;
    expect(await n.lookup('kerem')).toBeNull();
    expect(n.map.has('kerem')).toBe(false);
    expect(nameExpired({ owner: 'k1', created: 1, display: 'Kerem' }, t)).toBe(false);
  });
});

describe('adla ekleme (§61)', () => {
  it('adı yazılışından bağımsız bulur; sonuçta kartı döner', async () => {
    const w = world();
    await w.user('a', 'Ayşe');
    await w.user('k', 'Kerem 07');
    const r = await w.fr('a', 'request', { name: 'kerem07' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ state: 'sent', card: { name: 'Kerem 07', level: 3 } });
    const miss = await w.fr('a', 'request', { name: 'Kerem 08' });
    expect(miss.status).toBe(404);
    expect((miss.body as { error: string }).error).toMatch(/Bu adla oyuncu yok/);
    expect((await w.fr('a', 'request', { name: 'ayse' })).status).toBe(400);
  });

  it('"Adla istek al" kapalıysa söylenir; davet koduyla yine gelir; engel sızmaz', async () => {
    const w = world();
    await w.user('a', 'Ayşe');
    await w.user('k', 'Kerem');
    await w.user('m', 'Mert');
    expect((await w.fr('k', 'settings', { byName: false })).body).toMatchObject({ byName: false });
    const r = await w.fr('a', 'request', { name: 'Kerem' });
    expect(r.status).toBe(403);
    expect((r.body as { error: string }).error).toBe('Bu oyuncu adla istek almıyor · davet bağlantısı iste');
    const code = ((await w.fr('k', 'list')).body as { code: string; byName: boolean });
    expect(code.byName).toBe(false);
    expect((await w.fr('a', 'request', { code: code.code })).body).toMatchObject({ state: 'sent' });
    // Mert'i engelleyen Kerem: Mert'e "gitti" görünür
    await w.fr('k', 'settings', { byName: true });
    await w.fr('m', 'request', { name: 'Kerem' });
    const inbox = (await w.fr('k', 'list')).body as { incoming: { ref: string; card: { name: string } }[] };
    await w.fr('k', 'block', { ref: inbox.incoming.find((x) => x.card.name === 'Mert')!.ref });
    expect((await w.fr('m', 'request', { name: 'Kerem' })).body).toMatchObject({ state: 'sent' });
  });

  it('saatte 30 ad denemesi', async () => {
    const w = world();
    await w.user('a', 'Ayşe');
    for (let i = 0; i < 30; i++) expect((await w.fr('a', 'request', { name: `Yok ${i}` })).status).toBe(404);
    expect((await w.fr('a', 'request', { name: 'Yok x' })).status).toBe(429);
    w.tick(60 * 60_000);
    expect((await w.fr('a', 'request', { name: 'Yok x' })).status).toBe(404);
  });
});

describe('ad değişince arkadaş kartları (§61)', () => {
  it('kart 20şerli parçalarla iletilir; listede 14 gün "eski adı"', async () => {
    const w = world();
    await w.user('k', 'Kerem');
    const fans: string[] = [];
    for (let i = 0; i < 25; i++) {
      const who = `f${i}`;
      await w.user(who, `Hayran ${i}`);
      await w.befriend(who, 'k');
      fans.push(who);
    }
    const before = w.scheduled();
    expect((await w.nm('k', 'set', { name: 'Kerem Usta' })).status).toBe(200);
    expect(w.scheduled()).toBe(before + 1);
    const q = (await w.st('k').load())!.social!.push!;
    expect(q.ids).toHaveLength(25);
    expect(q.prev).toBe('Kerem');
    expect(await pushCardBatch(w.st('k'), w.env)).toBe(true);
    expect((await w.st('k').load())!.social!.push!.ids).toHaveLength(5);
    expect(await pushCardBatch(w.st('k'), w.env)).toBe(false);
    expect((await w.st('k').load())!.social!.push).toBeUndefined();
    for (const f of [fans[0], fans[24]]) {
      const v = (await w.fr(f, 'list')).body as { friends: { card: { name: string }; prev?: string }[] };
      expect(v.friends[0]).toMatchObject({ card: { name: 'Kerem Usta' }, prev: 'Kerem' });
    }
    w.tick(NAME_LIMITS.changeMs * 2 + 1);
    const later = (await w.fr(fans[3], 'list')).body as { friends: { card: { name: string }; prev?: string }[] };
    expect(later.friends[0].card.name).toBe('Kerem Usta');
    expect(later.friends[0].prev).toBeUndefined();
  });

  it('yazılış değişikliğinde "eski adı" yazmaz; bekleyen istekteki kart da güncellenir', async () => {
    const w = world();
    await w.user('a', 'Ayşe');
    await w.user('k', 'Kerem');
    await w.fr('a', 'request', { name: 'Kerem' });
    await w.nm('a', 'set', { name: 'AYŞE' });
    await pushCardBatch(w.st('a'), w.env);
    const v = (await w.fr('k', 'list')).body as { incoming: { card: { name: string } }[] };
    expect(v.incoming[0].card.name).toBe('AYŞE');
  });
});

describe('yapımcı adları (§64 R4)', () => {
  it('yapımcı adı ve taklitleri ayrılmış; yapımcı kendisi alabilir; genel ayrılmış adlar herkese kapalı', () => {
    const fakes = ['Thorehan', 'Th0rehan', 'Thorehann', 'Thor ehan', 'THOREHAN_07', 'Törehan', 'Yapımcı', 'Yapimci 1', 'Kurucu', 'Sahip', 'Küt Sahip', 'Oyun Sahibi', 'Küt Sahibi', 'Kut Sahibi 2', 'Kütün Sahibi', 'Oyunun Sahibi'];
    for (const n of fakes) expect(checkNameText(n), n).toMatchObject({ ok: false, problem: 'reserved' });
    for (const n of ['Thorehan', 'Yapımcı', 'Th0rehan']) expect(checkNameText(n, { owner: true }).ok, n).toBe(true);
    // yapımcıya da kapalı olanlar
    for (const n of ['Admin', '4dmin', 'Adm1n', 'Destek', 'Oyuncu 5']) expect(checkNameText(n, { owner: true }), n).toMatchObject({ ok: false, problem: 'reserved' });
    // fazla engellemez
    for (const n of ['Sahipsiz Kedi', 'Kuru Cumhur', 'Kerem', 'Thor', 'Ahmet 1907', 'Botan', 'Moda Kız']) expect(checkNameText(n).ok, n).toBe(true);
  });

  it('sunucuda: OWNER_IDS dışındaki hesap yapımcı adını alamaz, yapımcı alır', async () => {
    const w = world();
    await w.user('o', 'Ali Veli');
    await w.user('x', 'Mert Can');
    w.owners.push(w.users.get('o')!.id);
    expect((await w.nm('x', 'check', { name: 'Thorehan' })).body).toMatchObject({ ok: false, reason: 'reserved' });
    expect((await w.nm('x', 'set', { name: 'Th0rehan' })).status).toBe(400);
    expect((await w.nm('o', 'check', { name: 'Thorehan' })).body).toMatchObject({ ok: true });
    expect((await w.nm('o', 'set', { name: 'Thorehan' })).body).toEqual({ name: 'Thorehan' });
  });
});

describe('uygunsuz ad süzgeci (§64 R3)', () => {
  it('rakam ikamesi, harf tekrarı, harflere bölme, bitişik yazım ve yeni kökler yakalanır', () => {
    const bad = ['S1kerim', 'Siiktir', 'Yarrrak', '0rospu', 'Or0spu', 'A m k', 'Amq', 'Mq Kerem', 'Götveren', 'Orspu', 'Kaltak', 'Sürtük', 'Taşak', 'Siker', 'Sikici', 'Sikko', 'Piçkurusu', 'Gerizekalı', 'Ananı', 'Fuuck', 'Sh1t', 'Pezo', 'S g', 'Fck You'];
    for (const n of bad) expect(checkNameText(n), n).toMatchObject({ ok: false, problem: 'bad' });
  });

  it('gerçek ad ve sözcükler yanlış eşleşmez; varsayılan adlar etkilenmez', () => {
    const fine = ['Işık', 'Kasık Ağrısı', 'Gotham', 'Seksen Yedi', 'Ambar', 'Amasya', 'Sikke Ustası', 'Siklon', 'Gotik Kule', 'Picasso', 'Ocak Başı', 'Ananas', 'Nijer', 'Niger', 'Ali 907', 'Kerem 1905', 'Sıkı Oyuncu', 'Tasarım', 'Göktürk', 'Pikachu', 'Mert Can', 'Ahmet 5', 'Dicle', 'Fuat'];
    for (const n of fine) expect(checkNameText(n).ok, n).toBe(true);
    for (let i = 0; i < 300; i++) expect(isBadName(defaultName(i % 6, Math.random)), 'varsayılan').toBe(false);
  });
});

describe('sahibi olmayan ama Maç Ara\'da görünen ad', () => {
  it('gelen istek öbürleri gibi yanıtsız bekler; ad alınabilir, alınınca istek sahibine gider', async () => {
    const w = world();
    await w.user('a', 'Örnek 1');
    await w.user('b', 'Deneme');
    w.env.names!.ayrilmis = async (key) => { const name = ['Örnek 1', 'Örnek 2'].find((x) => nameKey(x) === key); return name ? { name, level: 3, badges: 1, games: 9, wins: 2 } : null; };
    expect((await w.nm('a', 'check', { name: 'Örnek 1' })).body).toMatchObject({ ok: true, mine: true });
    const tut = (await w.fr('b', 'request', { name: 'örnek 2' })).body as { state: string; ref: string };
    expect(tut).toMatchObject({ state: 'sent', card: { name: 'Örnek 2', level: 3 } });
    const liste = async () => (await w.fr('b', 'list')).body as { outgoing: { ref: string }[] };
    expect((await liste()).outgoing.map((x) => x.ref)).toEqual([tut.ref]);
    expect((await w.fr('b', 'request', { name: 'Örnek 2' })).body).toMatchObject({ state: 'sent' });
    expect((await liste()).outgoing).toHaveLength(1);
    expect(JSON.stringify(await liste())).not.toContain('kadro');
    await w.fr('b', 'withdraw', { ref: tut.ref });
    expect((await liste()).outgoing).toHaveLength(0);
    const asil = (await w.fr('b', 'request', { name: 'Örnek 1' })).body;
    expect({ ...(asil as object), ref: '', card: null }).toEqual({ ...tut, ref: '', card: null });
    expect((await w.fr('a', 'list')).body).toMatchObject({ incoming: [{}] });
    expect((await w.fr('b', 'request', { name: 'Örnek 3' })).status).toBe(404);
    // yeni hesap ilk adı olarak alır: engel yok, "yeni ad seç" sorulmaz
    await w.user('c', 'Örnek 2');
    expect((await w.nm('c', 'check', { name: 'örnek 2' })).body).toMatchObject({ ok: true, mine: true });
    await w.fr('b', 'request', { name: 'Örnek 2' });
    expect((await w.fr('c', 'list')).body).toMatchObject({ incoming: [{}] });
    // başkası artık alamaz
    expect((await w.nm('a', 'check', { name: 'Örnek 2' })).body).toMatchObject({ ok: false, reason: 'taken' });
  });
});
