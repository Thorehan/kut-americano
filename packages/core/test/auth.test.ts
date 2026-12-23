import { describe, expect, it } from 'vitest';
import {
  AUTH_LIMITS,
  AuthEnv,
  AuthPublicEnv,
  accountRequest,
  authCleanup,
  authForgot,
  authLogin,
  authOpOf,
  authPublic,
  authRequest,
  authReset,
  authUserFor,
  checkUserText,
  createAccount,
  deleteAllowed,
  emptyAuth,
  hashPassword,
  maskEmail,
  memoryAccounts,
  memoryAuthIndex,
  memoryNames,
  newAccountCredentials,
  nickRight,
  passwordMatches,
  setName,
  syncName,
  SocialEnv,
  SUGGESTED_NAME_RE,
  checkNameText,
  suggestNick,
  secretMatches,
  SESSION_MS,
} from '../src';

const MIN = 60_000;
const DAY = 86_400_000;
const PEPPER = 'test-biberi';

function world() {
  let T = 1_800_000_000_000;
  const accounts = memoryAccounts();
  const idx = memoryAuthIndex(() => T);
  const names = memoryNames(() => T);
  const env: AuthEnv = { pepper: PEPPER, iterations: 1000, users: idx.users, mails: idx.mails, send: idx.send, names };
  const social = { names, peer: async () => null, codes: { claim: async () => true, lookup: async () => null, release: async () => {} } } as unknown as SocialEnv;
  const auth = (rec: Parameters<typeof secretMatches>[0], s: string) => secretMatches(rec, s, T);
  const pub: AuthPublicEnv = {
    pepper: PEPPER,
    iterations: 1000,
    users: idx.users,
    mails: idx.mails,
    create: async () => {
      const { id, secret } = newAccountCredentials();
      await createAccount(accounts.store(id), id, secret, T);
      return { id, token: `${id}.${secret}` };
    },
    account: (id) => ({
      protect: (token, b) => authRequest(accounts.store(id), id, token.split('.')[1], 'protect', b, env, auth, T),
      discard: () => accounts.store(id).wipe(),
      login: (u, b) => authLogin(accounts.store(id), id, u, b, env, T),
      forgot: (u) => authForgot(accounts.store(id), id, u, env, T),
      reset: (u, b) => authReset(accounts.store(id), id, u, b, env, T),
      userFor: (e) => authUserFor(accounts.store(id), e),
    }),
    send: idx.send,
  };
  async function guest() {
    const { id, secret } = newAccountCredentials();
    await createAccount(accounts.store(id), id, secret, T);
    return { id, secret };
  }
  const op = (g: { id: string; secret: string }, o: Parameters<typeof authRequest>[3], body: unknown = {}) =>
    authRequest(accounts.store(g.id), g.id, g.secret, o, body, env, auth, T);
  /** Son e-postadaki 6 haneli kod. */
  const lastCode = () => /(\d{6})/.exec(idx.outbox[idx.outbox.length - 1]?.subject ?? '')?.[1] ?? '';
  async function protect(g: { id: string; secret: string }, user = 'kerem_07', email = 'kerem@example.com', password = 'gizli-parola-1') {
    const r1 = await op(g, 'protect', { username: user, email, password });
    expect(r1.status).toBe(200);
    const r2 = await op(g, 'verify', { code: lastCode() });
    expect(r2.status).toBe(200);
    return r2;
  }
  return {
    social,
    names,
    auth,
    accounts,
    idx,
    env,
    pub,
    guest,
    op,
    protect,
    lastCode,
    tick: (ms: number) => void (T += ms),
    now: () => T,
    rec: (id: string) => accounts.store(id).load(),
    profileGet: (g: { id: string; secret: string }) => accountRequest(accounts.store(g.id), 'get', g.secret, null, T),
  };
}

describe('giriş sistemi', () => {
  it('parola özeti: 100.000 tekrar, tuzlu, biberli; düz parola kayıtta yok', async () => {
    const h = await hashPassword('gizli-parola-1', PEPPER);
    expect(h.it).toBe(AUTH_LIMITS.iterations);
    expect(JSON.stringify(h)).not.toContain('gizli');
    expect(await passwordMatches(h, 'gizli-parola-1', PEPPER)).toBe(true);
    expect(await passwordMatches(h, 'gizli-parola-2', PEPPER)).toBe(false);
    // biber farklıysa (DO verisi sızsa, sır sızmasa) eşleşmez
    expect(await passwordMatches(h, 'gizli-parola-1', 'baska')).toBe(false);
    const h2 = await hashPassword('gizli-parola-1', PEPPER);
    expect(h2.salt).not.toBe(h.salt);
  });

  it('giriş adı kuralları ve uç yolları', () => {
    expect(checkUserText('kerem_07')).toBeNull();
    expect(checkUserText('ke')).toMatch(/3–16/);
    expect(checkUserText('kerem çay')).toMatch(/a–z/);
    expect(checkUserText('admin')).toMatch(/ayrılmış/);
    expect(maskEmail('kerem@gmail.com')).toBe('k••••@gmail.com');
    expect(authOpOf('POST', '/v1/auth/login')).toBe('login');
    expect(authOpOf('GET', '/v1/auth/me')).toBe('me');
    expect(authOpOf('GET', '/v1/auth/login')).toBeNull();
    expect(authOpOf('POST', '/v1/auth/hack')).toBeNull();
  });

  it('Hesabını tamamla: kod doğrulanınca korunur; kimlik, profil ve misafir anahtarı aynen', async () => {
    const w = world();
    const g = await w.guest();
    const r1 = await w.op(g, 'protect', { username: 'Kerem_07', email: ' Kerem@Example.com ', password: 'gizli-parola-1' });
    expect(r1.status).toBe(200);
    // doğrulanmadan korunmaz
    expect((await w.op(g, 'me')).body).toMatchObject({ registered: false, pending: { kind: 'protect', to: 'kerem@example.com' } });
    expect(w.idx.outbox.at(-1)!.to).toBe('kerem@example.com');
    expect(w.idx.outbox.at(-1)!.text).toContain('15 dakika');
    // yanlış kod: hak azalır
    const bad = await w.op(g, 'verify', { code: w.lastCode() === '000000' ? '111111' : '000000' });
    expect(bad.status).toBe(400);
    expect((bad.body as { left: number }).left).toBe(4);
    const r2 = await w.op(g, 'verify', { code: w.lastCode() });
    expect(r2.body).toMatchObject({ ok: true, username: 'kerem_07', email: 'k••••@example.com' });
    const me = (await w.op(g, 'me')).body as Record<string, unknown>;
    expect(me).toMatchObject({ registered: true, username: 'kerem_07', email: 'k••••@example.com', sessions: 1, thisDevice: 'İlk cihaz' });
    expect(me.pending).toBeUndefined();
    // misafir anahtarı geçerli kalır (ilk cihaz)
    expect((await w.profileGet(g)).status).toBe(200);
    expect(await w.idx.users.lookup('kerem_07')).toBe(g.id);
    // kayıtta düz parola yok
    expect(JSON.stringify(await w.rec(g.id))).not.toContain('gizli-parola-1');
  });

  it('kod: 5 yanlışta geçersiz, 15 dk sonra süresi dolar; yeniden gönderme 60 sn ve saatte 3', async () => {
    const w = world();
    const g = await w.guest();
    await w.op(g, 'protect', { username: 'ayse', email: 'ayse@example.com', password: 'gizli-parola-1' });
    for (let i = 0; i < 4; i++) expect((await w.op(g, 'verify', { code: 'x' })).status).toBe(400);
    expect((await w.op(g, 'verify', { code: 'x' })).status).toBe(410);
    expect((await w.op(g, 'verify', { code: w.lastCode() })).status).toBe(410);
    // hemen yeniden gönderme yok
    expect((await w.op(g, 'resend')).status).toBe(429);
    w.tick(61_000);
    expect((await w.op(g, 'resend')).status).toBe(200);
    w.tick(16 * MIN);
    expect((await w.op(g, 'verify', { code: w.lastCode() })).status).toBe(410);
    expect((await w.op(g, 'resend')).status).toBe(200);
    w.tick(61_000);
    // saatte 3 gönderim doldu
    const r = await w.op(g, 'resend');
    expect(r.status).toBe(429);
    w.tick(60 * MIN);
    expect((await w.op(g, 'resend')).status).toBe(200);
    expect((await w.op(g, 'verify', { code: w.lastCode() })).status).toBe(200);
  });

  it('alınmış giriş adı; bir e-posta en çok 3 hesapta (kod kanıtlanınca söylenir)', async () => {
    const w = world();
    const a = await w.guest();
    await w.protect(a, 'kerem_07', 'aile@example.com');
    const b = await w.guest();
    expect((await w.op(b, 'check', { username: 'KEREM_07' })).body).toMatchObject({ ok: false, message: 'Bu giriş adı alınmış' });
    expect((await w.op(b, 'protect', { username: 'kerem_07', email: 'b@example.com', password: 'gizli-parola-1' })).status).toBe(409);
    await w.protect(b, 'ikinci', 'aile@example.com');
    const c = await w.guest();
    await w.protect(c, 'ucuncu', 'aile@example.com');
    const d = await w.guest();
    // dördüncü: kod gider (adres varlığı yabancıya sızmaz), doğrulanınca sınır söylenir, ad bırakılır
    expect((await w.op(d, 'protect', { username: 'dorduncu', email: 'aile@example.com', password: 'gizli-parola-1' })).status).toBe(200);
    const v = await w.op(d, 'verify', { code: w.lastCode() });
    expect(v.status).toBe(409);
    expect((v.body as { field: string }).field).toBe('email');
    expect(await w.idx.users.lookup('dorduncu')).toBeNull();
    expect((await w.op(d, 'me')).body).toMatchObject({ registered: false });
  });

  it('giriş: başka cihazda oturum; tek mesaj; olmayan ad da aynı yanıt', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    const ok = await authPublic('login', { username: 'Kerem_07', password: 'gizli-parola-1', label: 'Android · Chrome' }, w.pub);
    expect(ok.status).toBe(200);
    const { id, token } = ok.body as { id: string; token: string };
    expect(id).toBe(g.id);
    const s2 = { id, secret: token.split('.')[1] };
    expect((await w.profileGet(s2)).status).toBe(200);
    expect((await w.op(s2, 'me')).body).toMatchObject({ sessions: 2, thisDevice: 'Android · Chrome' });
    const wrong = await authPublic('login', { username: 'kerem_07', password: 'yanlis-parola' }, w.pub);
    const none = await authPublic('login', { username: 'yokboyle', password: 'yanlis-parola' }, w.pub);
    expect(wrong).toEqual(none);
    expect(wrong.status).toBe(401);
  });

  it('kilit: 5 yanlışta 15 dk, sonra 1 sa; doğru parola kilitliyken de girmez; olmayan ad da kilitli görünür', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    const login = (password: string, username = 'kerem_07') => authPublic('login', { username, password }, w.pub);
    for (let i = 0; i < 4; i++) expect((await login('yanlis-parola')).status).toBe(401);
    expect((await login('yanlis-parola')).status).toBe(429);
    expect((await login('gizli-parola-1')).status).toBe(429);
    w.tick(15 * MIN + 1);
    for (let i = 0; i < 5; i++) await login('yanlis-parola');
    const r = await login('gizli-parola-1');
    expect(r.status).toBe(429);
    expect((r.body as { error: string }).error).toMatch(/1 saat sonra/);
    w.tick(60 * MIN + 1);
    expect((await login('gizli-parola-1')).status).toBe(200);
    // olmayan ad
    for (let i = 0; i < 4; i++) expect((await login('x-parola-x', 'hayalet')).status).toBe(401);
    expect((await login('x-parola-x', 'hayalet')).status).toBe(429);
  });

  it('çıkış: bu cihaz / bütün cihazlar; korunmuş hesapta 401 signedOut', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    const sess = async () => {
      const t = ((await authPublic('login', { username: 'kerem_07', password: 'gizli-parola-1' }, w.pub)).body as { token: string }).token;
      return { id: g.id, secret: t.split('.')[1] };
    };
    const p = await sess();
    const q = await sess();
    // p bu cihazdan çıkar
    expect((await w.op(p, 'logout', {})).status).toBe(200);
    const gone = await w.profileGet(p);
    expect(gone).toEqual({ status: 401, body: { error: 'Oturum kapandı.', reason: 'signedOut' } });
    expect((await w.profileGet(q)).status).toBe(200);
    // q bütün cihazlardan çıkar: ilk cihaz (misafir anahtarı) ve q'nun kendisi de kapanır
    expect((await w.op(q, 'logout', { all: true })).status).toBe(200);
    expect((await w.profileGet(g)).status).toBe(401);
    expect(await w.profileGet(q)).toEqual({ status: 401, body: { error: 'Oturum kapandı.', reason: 'signedOut' } });
    expect((await w.profileGet(await sess())).status).toBe(200); // yeniden girilir, ilerleme durur
    // korunmamış hesap çıkamaz (çıkış = hesabı kaybetmek)
    const h = await w.guest();
    expect((await w.op(h, 'logout', {})).status).toBe(409);
    // misafir hesapta geçersiz anahtar: eski davranış (signedOut değil)
    expect((await accountRequest(w.accounts.store(h.id), 'get', 'yanlisyanlisyanlisyanlis', null)).body).toEqual({ error: 'Hesap bulunamadı.' });
  });

  it('oturum 180 gün kullanılmazsa düşer; kullanıldıkça uzar', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    const t = ((await authPublic('login', { username: 'kerem_07', password: 'gizli-parola-1' }, w.pub)).body as { token: string }).token;
    const s = { id: g.id, secret: t.split('.')[1] };
    w.tick(SESSION_MS - DAY);
    expect((await w.profileGet(s)).status).toBe(200); // son görülme güncellenir
    w.tick(SESSION_MS - DAY);
    expect((await w.profileGet(s)).status).toBe(200);
    w.tick(SESSION_MS + 1);
    expect((await w.profileGet(s)).status).toBe(401);
    // ilk cihaz anahtarı süresiz
    expect((await w.profileGet(g)).status).toBe(200);
  });

  it('parola değiştir: eski parola ister, öbür oturumlar kapanır', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    const t = ((await authPublic('login', { username: 'kerem_07', password: 'gizli-parola-1' }, w.pub)).body as { token: string }).token;
    const s = { id: g.id, secret: t.split('.')[1] };
    expect((await w.op(g, 'password', { old: 'yanlis-parola', password: 'yeni-parola-22' })).status).toBe(403);
    expect((await w.op(g, 'password', { old: 'gizli-parola-1', password: 'kisa' })).status).toBe(400);
    expect((await w.op(g, 'password', { old: 'gizli-parola-1', password: 'yeni-parola-22' })).status).toBe(200);
    expect((await w.profileGet(g)).status).toBe(200);
    expect((await w.profileGet(s)).status).toBe(401);
    expect((await authPublic('login', { username: 'kerem_07', password: 'gizli-parola-1' }, w.pub)).status).toBe(401);
    expect((await authPublic('login', { username: 'kerem_07', password: 'yeni-parola-22' }, w.pub)).status).toBe(200);
  });

  it('parolamı unuttum: yanıt her durumda aynı; kodla yeni parola, bütün oturumlar kapanır', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    w.tick(61_000); // aynı adrese 60 sn bekleme (koruma kodu az önce gitti)
    const before = w.idx.outbox.length;
    const a = await authPublic('forgot', { username: 'kerem_07' }, w.pub);
    const b = await authPublic('forgot', { username: 'yokboyle' }, w.pub);
    expect(a).toEqual(b);
    expect(w.idx.outbox.length).toBe(before + 1);
    expect(w.idx.outbox.at(-1)!.subject).toMatch(/Parola yenileme kodun: \d{6}/);
    const code = w.lastCode();
    expect((await authPublic('reset', { username: 'kerem_07', code: '000000' === code ? '111111' : '000000', password: 'yeni-parola-22' }, w.pub)).status).toBe(400);
    expect((await authPublic('reset', { username: 'yokboyle', code, password: 'yeni-parola-22' }, w.pub)).body).toEqual({ error: 'Kod yanlış ya da süresi dolmuş.' });
    const r = await authPublic('reset', { username: 'kerem_07', code, password: 'yeni-parola-22', label: 'iPhone · Safari' }, w.pub);
    expect(r.status).toBe(200);
    const s = { id: g.id, secret: (r.body as { token: string }).token.split('.')[1] };
    expect((await w.profileGet(s)).status).toBe(200);
    expect((await w.profileGet(g)).status).toBe(401);
    // kod tek kullanımlık
    expect((await authPublic('reset', { username: 'kerem_07', code, password: 'baska-parola-33' }, w.pub)).status).toBe(400);
  });

  it('parola değişince kayıtlı adrese bildirim: parola / kod içermez; gönderilemezse işlem yine başarılı', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    const n = w.idx.outbox.length;
    expect((await w.op(g, 'password', { old: 'yanlis-parola', password: 'yeni-parola-22' })).status).toBe(403);
    expect(w.idx.outbox.length).toBe(n);
    expect((await w.op(g, 'password', { old: 'gizli-parola-1', password: 'yeni-parola-22' })).status).toBe(200);
    const clean = (m: { to: string; subject: string; text: string }, secrets: string[]) => {
      expect(m).toMatchObject({ to: 'kerem@example.com', subject: 'Parolan değişti' });
      expect(m.text).toContain('giriş adı: kerem_07');
      expect(m.text).toContain('Giriş Yap → Parolamı unuttum');
      for (const s of secrets) expect(m.text).not.toContain(s);
    };
    expect(w.idx.outbox.length).toBe(n + 1);
    clean(w.idx.outbox.at(-1)!, ['gizli-parola-1', 'yeni-parola-22']);

    w.tick(61_000);
    await authPublic('forgot', { username: 'kerem_07' }, w.pub);
    const code = w.lastCode();
    expect((await authPublic('reset', { username: 'kerem_07', code, password: 'ucuncu-parola-3' }, w.pub)).status).toBe(200);
    expect(w.idx.outbox.length).toBe(n + 3);
    clean(w.idx.outbox.at(-1)!, [code, 'ucuncu-parola-3']);

    // gönderici çökerse: ikisi de yine başarılı, yeni parola geçerli
    w.tick(61_000);
    await authPublic('forgot', { username: 'kerem_07' }, w.pub);
    const code2 = w.lastCode();
    w.env.send = async () => {
      throw new Error('posta yok');
    };
    const r = await authPublic('reset', { username: 'kerem_07', code: code2, password: 'dorduncu-parola-4' }, w.pub);
    expect(r.status).toBe(200);
    const s = { id: g.id, secret: (r.body as { token: string }).token.split('.')[1] };
    expect((await w.op(s, 'password', { old: 'dorduncu-parola-4', password: 'besinci-parola-5' })).status).toBe(200);
    expect((await authPublic('login', { username: 'kerem_07', password: 'besinci-parola-5' }, w.pub)).status).toBe(200);
  });

  it.each([['giriş adı var', 'kerem_07'], ['giriş adı yok', undefined]])('yalnız Apple / Google hesabı (%s): kod değil bilgi gider, yanıt aynı, sınır geçerli', async (_l, user) => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    const st = w.accounts.store(g.id);
    const rec = (await st.load())!;
    await st.save({ ...rec, auth: { ...rec.auth!, user, pw: undefined, ids: [{ p: 'google', sub: 'gizli-sub', at: 0 }] } });
    w.tick(61_000);
    const n = w.idx.outbox.length;
    const ask = () => (user ? authPublic('forgot', { username: user }, w.pub) : authPublic('remind', { email: 'kerem@example.com' }, w.pub));
    expect(await ask()).toEqual(await authPublic('forgot', { username: 'yokboyle' }, w.pub));
    expect(w.idx.outbox.length).toBe(n + 1);
    const m = w.idx.outbox.at(-1)!;
    expect(m.to).toBe('kerem@example.com');
    expect(m.text).toContain('Google ile giriliyor');
    expect(m.subject + m.text).not.toMatch(/\d{6}|gizli-sub/);
    expect((await w.rec(g.id))!.auth!.reset).toBeUndefined();
    await ask(); // aynı adrese 60 sn
    expect(w.idx.outbox.length).toBe(n + 1);
    expect((await authPublic('reset', { username: 'kerem_07', code: '123456', password: 'yeni-parola-22' }, w.pub)).status).toBe(400);
  });

  it('giriş adımı unuttum: adres kayıtlıysa adlar gider, yanıt aynı; saatte 3', async () => {
    const w = world();
    const a = await w.guest();
    await w.protect(a, 'birinci', 'aile@example.com');
    const b = await w.guest();
    await w.protect(b, 'ikinci', 'aile@example.com');
    const n = w.idx.outbox.length;
    const r1 = await authPublic('remind', { email: 'AILE@example.com' }, w.pub);
    const r2 = await authPublic('remind', { email: 'yok@example.com' }, w.pub);
    expect(r1).toEqual(r2);
    expect(w.idx.outbox.length).toBe(n + 1);
    expect(w.idx.outbox.at(-1)!.text).toContain('birinci');
    expect(w.idx.outbox.at(-1)!.text).toContain('ikinci');
    await authPublic('remind', { email: 'aile@example.com' }, w.pub);
    await authPublic('remind', { email: 'aile@example.com' }, w.pub);
    await authPublic('remind', { email: 'aile@example.com' }, w.pub);
    expect(w.idx.outbox.length).toBe(n + 3);
  });

  it('e-postayı değiştir: parola ister; doğrulanana kadar eskisi geçerli; eski adrese bildirim', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g, 'kerem_07', 'eski@example.com');
    expect((await w.op(g, 'email', { password: 'yanlis-parola', email: 'yeni@example.com' })).status).toBe(403);
    w.tick(61_000);
    expect((await w.op(g, 'email', { password: 'gizli-parola-1', email: 'yeni@example.com' })).status).toBe(200);
    expect((await w.op(g, 'me')).body).toMatchObject({ email: 'e••••@example.com' });
    expect((await w.op(g, 'verify', { code: w.lastCode() })).status).toBe(200);
    expect(w.idx.outbox.at(-1)).toMatchObject({ to: 'eski@example.com', subject: 'E-posta adresin değişti' });
    expect((await w.op(g, 'me')).body).toMatchObject({ email: 'y••••@example.com' });
    expect(w.idx.mails.map.size).toBe(1);
  });

  it('hesabı sil: korunmuş hesap parola ister; dizin kayıtları bırakılır', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    const rec = await w.rec(g.id);
    expect((await deleteAllowed(rec, null, w.env))?.status).toBe(403);
    expect((await deleteAllowed(rec, { password: 'yanlis-parola' }, w.env))?.status).toBe(403);
    expect(await deleteAllowed(rec, { password: 'gizli-parola-1' }, w.env)).toBeNull();
    // misafir hesap parolasız silinir (bugünkü gibi)
    const h = await w.guest();
    expect(await deleteAllowed(await w.rec(h.id), null, w.env)).toBeNull();
    await authCleanup(rec!, g.id, w.env);
    expect(w.idx.users.map.size).toBe(0);
    expect(w.idx.mails.map.size).toBe(0);
  });

  it('e-posta gönderilemezse 503; kod ve adres loglanacak bir hata metnine girmez', async () => {
    const w = world();
    const g = await w.guest();
    const env = { ...w.env, send: async () => Promise.reject(new Error('E_DAILY_LIMIT_EXCEEDED')) };
    const r = await authRequest(w.accounts.store(g.id), g.id, g.secret, 'protect', { username: 'ayse', email: 'ayse@example.com', password: 'gizli-parola-1' }, env, (rec, s) => secretMatches(rec, s, w.now()), w.now());
    expect(r.status).toBe(503);
    expect(JSON.stringify(r.body)).not.toContain('ayse@example.com');
  });

  it('kayıt = hesap aç + koru tek adım; kod doğrulanınca başka cihazdan girilir', async () => {
    const w = world();
    const r = await authPublic('register', { username: 'Kerem_07', email: 'kerem@example.com', password: 'gizli-parola-1' }, w.pub);
    expect(r.status).toBe(201);
    const b = r.body as { id: string; token: string; sent: boolean };
    expect(b.sent).toBe(true);
    const g = { id: b.id, secret: b.token.split('.')[1] };
    expect((await w.op(g, 'me')).body).toMatchObject({ registered: false, pending: { kind: 'protect' } });
    expect((await w.op(g, 'verify', { code: w.lastCode() })).status).toBe(200);
    expect((await w.profileGet(g)).body).toMatchObject({ registered: true, nick: 'needed' });
    expect((await authPublic('login', { username: 'kerem_07', password: 'gizli-parola-1' }, w.pub)).status).toBe(200);
    // alınmış ad, bozuk alan ya da gönderilemeyen kod: geride boş hesap kalmaz
    const n = w.accounts.map.size;
    expect((await authPublic('register', { username: 'kerem_07', email: 'b@example.com', password: 'gizli-parola-1' }, w.pub)).status).toBe(409);
    expect((await authPublic('register', { username: 'baska', email: 'bozuk', password: 'gizli-parola-1' }, w.pub)).status).toBe(400);
    w.env.send = async () => Promise.reject(new Error('x'));
    expect((await authPublic('register', { username: 'baska', email: 'b@example.com', password: 'gizli-parola-1' }, w.pub)).status).toBe(503);
    expect(w.accounts.map.size).toBe(n);
  });

  it('aynı adrese farklı hesaplardan saatte en çok 6 kod', async () => {
    const w = world();
    const go = (i: number) => authPublic('register', { username: `oyun_${i}`, email: 'kurban@example.com', password: 'gizli-parola-1' }, w.pub);
    for (let i = 0; i < AUTH_LIMITS.mailCodesPerHour; i++) expect((await go(i)).status).toBe(201);
    expect((await go(99)).status).toBe(429);
    w.tick(60 * MIN + 1);
    expect((await go(99)).status).toBe(201);
  });

  it('kimlik sağlayıcı alanı: yalnız Google / Apple bağlı hesap da kayıtlı sayılır', async () => {
    const w = world();
    const g = await w.guest();
    const st = w.accounts.store(g.id);
    await st.save({ ...(await st.load())!, auth: { ...emptyAuth(), ids: [{ p: 'google', sub: '1', at: 0 }] } });
    expect((await w.op(g, 'me')).body).toMatchObject({ registered: true, providers: ['google'] });
    expect((await w.op({ ...g, secret: 'yanlisyanlisyanlisyanlis' }, 'me')).body).toMatchObject({ reason: 'signedOut' });
  });
});

describe('oyun adı: ilk seçim ve bir kerelik hak', () => {
  const set = (w: ReturnType<typeof world>, g: { id: string }, body: unknown) => setName(w.accounts.store(g.id), g.id, w.social, body, w.now());

  it('öneri kurallara uyar ve dizinde boştur', async () => {
    const w = world();
    const n = await suggestNick({ names: w.names }, 'x', w.now());
    expect(SUGGESTED_NAME_RE.test(n)).toBe(true);
    expect(n).toMatch(/^kutoyuncu\d{4}$/);
    expect(checkNameText(n).ok).toBe(true);
  });

  it('önerilen adla geçen hesap bir kez ücretsiz ve beklemeden değiştirir; ikinci kez olağan kural', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    const s = (await w.op(g, 'nick')).body as { name: string; right: string };
    expect(s.right).toBe('needed');
    expect((await set(w, g, { name: s.name, gift: true })).status).toBe(200);
    expect((await w.profileGet(g)).body).toMatchObject({ name: s.name, nick: 'gift' });
    expect((await set(w, g, { name: 'Kerem 07', gift: true })).status).toBe(200);
    expect(((await w.profileGet(g)).body as object)).not.toHaveProperty('nick');
    expect((await set(w, g, { name: 'Kerem 08', gift: true })).status).toBe(429);
  });

  it('ilk ekranda kendi adını yazan hak kazanmaz', async () => {
    const w = world();
    const g = await w.guest();
    await w.protect(g);
    expect((await set(w, g, { name: 'Kerem 07', gift: true })).status).toBe(200);
    expect(nickRight((await w.rec(g.id))!)).toBeNull();
    expect((await set(w, g, { name: 'Kerem 08', gift: true })).status).toBe(429);
  });

  it('eski misafir: kendi seçtiği ad aynen kalır ve sorulmaz; varsayılan adlıya sorulur', async () => {
    const w = world();
    for (const [name, right] of [['Ayşe Nur', null], ['Oyuncu 12345', 'needed']] as const) {
      const g = await w.guest();
      const st = w.accounts.store(g.id);
      const profile = { nameSet: right === null, xp: 900 };
      await st.save({ ...(await st.load())!, profile, rev: 4, card: { name, level: 1, badges: 0, games: 3, wins: 1 } });
      await syncName(st, g.id, w.social, { nameApi: 1 }, w.now());
      await w.protect(g, right ? 'varsayilan' : 'secili', `${right}@example.com`);
      const rec = (await w.rec(g.id))!;
      expect(nickRight(rec)).toBe(right);
      expect(rec.nameReg?.display).toBe(name);
      expect(rec).toMatchObject({ profile, rev: 4, secretHash: expect.any(String) });
    }
  });

  it('kayıtsız hesapta gift hiçbir şey açmaz (bugünkü davranış)', async () => {
    const w = world();
    const g = await w.guest();
    expect((await set(w, g, { name: 'Kerem 07', gift: true })).status).toBe(200);
    expect((await set(w, g, { name: 'Kerem 08', gift: true })).status).toBe(429);
    expect(await w.rec(g.id)).not.toHaveProperty('nick');
    expect((await w.profileGet(g)).body).not.toHaveProperty('registered');
  });
});
