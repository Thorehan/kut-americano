import { createServer, IncomingMessage, Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import {
  Client,
  ClientMsg,
  DEFAULT_TIMING,
  MATCH_JOIN_MS,
  noRoomText,
  prefGameOptions,
  tableFee,
  ekMasaAcik,
  CAP_EK_MASA,
  MAX_PROFILE_BYTES,
  MMClientMsg,
  MMServerMsg,
  MatchTiming,
  Matchmaker,
  KADRO_DONUS_MS,
  eslesmeEkOku,
  kadroKarti,
  KadroAdlari,
  nameFreeFor,
  type NamesEnv,
  Room,
  RoomTiming,
  ServerMsg,
  roomCreateRules,
  makeCode,
  memoryAccounts,
  memoryGeneral,
  generalFor,
  postaDrop,
  postaOpOf,
  ownerPosta,
  ownerPostaOpOf,
  postaTake,
  postaVersion,
  normalizeCode,
  parseToken,
  routeAccountApi,
  accountRequest,
  type TestSecrets,
  limitedTry,
  memoryTries,
  PresenceAtt,
  PresenceHub,
  PresenceSocket,
  SocialEnv,
  applyPeerOp,
  hesapKarti,
  friendsOpOf,
  ipDigest,
  type KopukOdul,
  type HamleSure,
  type SeriView,
  seriYarim,
  sayiCikis,
  type OdulSinir,
  odulKalan,
  onlineGameDone,
  referralOpOf,
  referralRequest,
  friendsRequest,
  memoryCodes,
  presenceInfo,
  secretMatches,
  silmeParca,
  socialCleanup,
  NAME_LIMITS,
  RateWindow,
  memoryNames,
  nameOpOf,
  nameRequest,
  pushCardBatch,
  regCard,
  syncName,
  dropRevoked,
  dropTesterDir,
  memoryRevoked,
  ownerTesterAction,
  ownerAccountRemove,
  ownerPeekOf,
  ownerWipe,
  isOwnerRemove,
  revokeTester,
  memoryTesters,
  ownerOpOf,
  ownerRequest,
  syncTesterDir,
  dropNameAudit,
  memoryNameAudit,
  nameAuditRows,
  syncNameAudit,
  AUTH_LIMITS,
  CAP_LOGIN,
  AuthProvider,
  CAP_PROVIDER,
  KEYS_URL,
  PROVIDERS,
  fetchJwks,
  providersOn,
  webClientIds,
  KeyCache,
  KeyReply,
  NONCE_MS,
  ProviderConfig,
  authExtAttach,
  authExtLogin,
  authMoveEnd,
  authMoveInfo,
  type AuthTry,
  authTryKind,
  identify,
  isKeepOp,
  newNonce,
  LoginGate,
  type MasaData,
  MasaView,
  QueueGate,
  CAP_GUEST,
  guestGameDone,
  guestLimitOf,
  withGuest,
  NEED_ACCOUNT,
  type AuthEnv,
  type AuthPublicEnv,
  type AuthTokenOp,
  memoryAuthIndex,
  authCleanup,
  dropExtMail,
  authForgot,
  authLogin,
  authOpOf,
  authPublic,
  authRequest,
  authReset,
  authUserFor,
  deleteAllowed,
  isPublicAuthOp,
  VERSION_PATH,
  versionInfo,
  CAP_BILDIR,
  CAP_DESTEK,
  CAP_HAZIR,
  hazirOpOf,
  hazirRequest,
  type ParcaEnv,
  oyunKutusu,
  parcaAyarOf,
  parcaCaps,
  ucretliAyarOf,
  ucretliCaps,
  sureliAyarOf,
  sureliCaps,
  sureliField,
  type IlkEnv,
  ilkAyarOf,
  GIZLILIK_PATH,
  tasiBas,
  tasiBilgi,
  tasiBitir,
  tasiKodu,
  tasiOpOf,
  CAP_TASI,
  gizlilikRequest,
  gizlilikView,
  ilkCaps,
  ilkOpOf,
  ilkRequest,
  parcaOpOf,
  parcaRequest,
  DESTEK,
  bildirArkadas,
  bildirHak,
  destekGonder,
  destekOpOf,
  kutuBildir,
  kutuForget,
  kutuIsle,
  kutuList,
  kutuMail,
  kutuMesaj,
  kutuPeek,
  memoryKutu,
  ownerKutu,
  ownerKutuOpOf,
  takeBackName,
  type AccountRecord,
  type ApiResult,
  createAccount,
  newAccountCredentials,
  giftCharge,
  kpOyunYaz,
  KAPANIS_TASINDI,
} from '@kut/core';

export interface ServerOptions {
  port: number;
  timing?: Partial<RoomTiming>;
  /** Bağlantısız oda bu süreden sonra silinir (ms). */
  roomTtlMs?: number;
  /** İzin verilen tarayıcı kökenleri (boşsa hepsi). */
  allowedOrigins?: string[];
  /** Maç bulma zamanlaması (testte kısaltılır). */
  matchTiming?: MatchTiming;
  /** Sahip hesap kimlikleri (K10; Worker'daki OWNER_IDS gizli değişkeninin eşi). */
  ownerIds?: string[];
  /** Test girişi (Worker'daki TEST_KODU / TEST_SIFRESI gizli değişkenlerinin eşi); verilmezse kapalı. */
  test?: TestSecrets;
  /** Yapımcıya mesaj formu / oyuncu bildirme (Worker'daki DESTEK ve BILDIR); verilmezse kapalı. */
  destek?: boolean;
  bildir?: boolean;
  /** Oda oyunlarının ve botlarla dolan online oyunların günlük ödül sınırı (Worker'daki ODUL_SINIR); verilmezse sınır yok. */
  odulSinir?: OdulSinir;
  /** Oyunun çoğunu kopuk geçirene oyun sonu ödülü yok (Worker'daki KOPUK_ODUL); verilmezse kural yok. */
  kopukOdul?: KopukOdul;
  /** Üst üste süresini dolduranın hamle süresi kısalır (Worker'daki HAMLE_SURE); verilmezse süre hep aynı. */
  hamleSure?: HamleSure;
  /** Çiftli elde yan taş sorusunun kime gittiği gizli (Worker'daki ADSIZ_SORU); verilmezse herkes görür. */
  adsizSoru?: boolean;
  /** Maç Ara sırasında hesap başına tek yer (Worker'daki SIRA_TEK); verilmezse kapalı. */
  siraTek?: boolean;
  /** KP hareketleri (Worker'daki KP_DEFTER); verilmezse yazılmaz. */
  kpDefter?: boolean;
  /** Günlük oyun sayıları (Worker'daki OYUN_SAYI); verilmezse yazılmaz ve gösterilmez. */
  oyunSayi?: boolean;
  /** Arkadaşlar arası hazır mesajlar (Worker'daki HAZIR_MESAJ); verilmezse kapalı. */
  hazirMesaj?: boolean;
  /** Ek online masalar (Worker'daki EK_MASA): 'dur' kapatır; verilmezse açık. */
  ekMasa?: string;
  /** Yalnız yerel deneme ve test: yeni hesabın online masa sayaçları bununla başlar. Worker'da eşi yok. */
  denemeMasa?: MasaData;
  /** Parça kutuları (Worker'daki PARCA, PARCA_KUTU, PARCA_AYAR); verilmezse kapalı. */
  parca?: ParcaEnv;
  /** Küt Pass'in ücretli yolu (Worker'daki UCRETLI_PASS); verilmezse kapalı. */
  ucretliPass?: string;
  /** İlk oyuncu ödülü (Worker'daki ILK_ODUL, ILK_ODUL_AYAR); verilmezse kapalı. */
  ilk?: IlkEnv;
  /** Eşleşme kadrosu (Worker'daki ESLESME_EK, ESLESME_KADRO, ESLESME_SERI); verilmezse kapalı. */
  eslesme?: { ESLESME_EK?: string; ESLESME_KADRO?: string; ESLESME_SERI?: string };
  /** Süreli satış tarihleri (Worker'daki SURELI_SATIS); verilmezse hiçbiri satılmaz. */
  sureliSatis?: string;
  /** Gizlilik bilgilendirmesi görüldü kaydı (Worker'daki GIZLILIK_KAYIT); verilmezse kapalı. */
  gizlilikKayit?: boolean;
  /** Misafir hesabını oyunun başka adresine taşıma (Worker'daki ADRES_TASIMA); verilmezse kapalı. */
  adresTasima?: boolean;
  /**
   * Giriş sistemi (Worker'daki GIRIS bayrağının eşi; verilmezse KAPALI: /v1/auth yolları yok). E-posta
   * GÖNDERİLMEZ, sahte posta kutusuna yazılır (GET /v1/dev/outbox).
   */
  login?: { pepper: string; /** Yalnız "ilerlemeni koru" (Worker'daki GOOGLE_KORU / APPLE_KORU; sağlayıcı ister): tam giriş sistemi kapalı kalır. */ keepOnly?: boolean; /** Misafirin online maç hakkı (Worker'daki MISAFIR_MAC). */ guestMatches?: string; /** Yalnız testler. */ iterations?: number; /** Google / Apple ile giriş (Worker'daki …_CLIENT_IDS); keys: testte sahte anahtarlar. */ providers?: Partial<Record<AuthProvider, { clientIds: string[]; keys?: () => Promise<KeyReply> }>> };
}

export interface RunningServer {
  http: HttpServer;
  wss: WebSocketServer;
  rooms: Map<string, Room>;
  port: number;
  close(): Promise<void>;
}

const MAX_MSG_BYTES = 8 * 1024;
const MAX_ROOMS = 2000;

class WsClient implements Client {
  room: Room | null = null;
  constructor(
    readonly ws: WebSocket,
    readonly ip = 'yerel',
  ) {}
  send(msg: ServerMsg) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }
  close() {
    try {
      this.ws.close(1000, KAPANIS_TASINDI);
    } catch {
      /* zaten kapalı */
    }
  }
}

export function startServer(opts: ServerOptions): Promise<RunningServer> {
  const timing: RoomTiming = { ...DEFAULT_TIMING, ...opts.timing };
  const rooms = new Map<string, Room>();
  const ttl = opts.roomTtlMs ?? 10 * 60_000;

  // Hesap / bulut profil: yerel geliştirmede bellekte (Cloudflare'de her hesap bir Durable Object)
  const accounts = memoryAccounts();
  const general = memoryGeneral();
  // yapımcının gelen kutusu (Worker'daki `destek:kutu` nesnesinin eşi)
  const kutu = memoryKutu();
  const destekTries = new RateWindow(DESTEK.ipSaat);
  const boxCaps = [...(opts.destek ? [CAP_DESTEK] : []), ...(opts.bildir ? [CAP_BILDIR] : [])];
  // Arkadaşlar (§54 K8): aynı çekirdek mantık; karşı hesap ve kod dizini bellekte
  const codes = memoryCodes();
  // §61 oyun adı dizini (Worker'daki `name:<anahtar>` kayıtlarının yerel eşi)
  const eslesme = eslesmeEkOku(opts.eslesme?.ESLESME_EK, opts.eslesme?.ESLESME_KADRO, opts.eslesme?.ESLESME_SERI);
  const dizin = memoryNames();
  const adlar = eslesme && new KadroAdlari(() => eslesme, async (key) => nameFreeFor(await dizin.lookup(key), '', Date.now()));
  const names: NamesEnv & typeof dizin = {
    ...dizin,
    claim: async (key, a) => {
      const r = await dizin.claim(key, a);
      if (r.r !== 'taken') void adlar?.alindi(key);
      return r;
    },
    ayrilmis: async (key) => {
      const u = adlar?.bul(key);
      return eslesme && u ? kadroKarti(eslesme, u) : null;
    },
  };
  const ownerIds = opts.ownerIds ?? [];
  const social: SocialEnv = { peer: (id, op) => applyPeerOp(accounts.store(id), op), codes, names, owners: ownerIds, notify: (to, from, n) => presence.request(to, from, n) };
  // K10 test oyuncusu dizini (Worker'daki MatchmakerDO `tester:<id>` kayıtlarının yerel eşi)
  const testers = memoryTesters();
  const audits = memoryNameAudit();
  const revoked = memoryRevoked();
  /** Hesabın kart iletimi (Worker'daki DO alarmının eşi): 20'şerli parçalar, arada kısa bekleme. */
  const draining = new Set<string>();
  const envFor = (id: string): SocialEnv => ({
    ...social,
    schedule: () => {
      if (draining.has(id)) return;
      draining.add(id);
      const step = async () => {
        const more = await pushCardBatch(accounts.store(id), social).catch(() => false);
        if (more) setTimeout(() => void step(), 300);
        else draining.delete(id);
      };
      setTimeout(() => void step(), 100);
    },
  });
  /** Silinen hesabın izleri: karşı hesaplara haber, kalan varsa bitene kadar (bellekte, alt istek sınırı yok). */
  const dropSocial = async (rec: AccountRecord, id: string) => {
    let k = await socialCleanup(rec, id, social);
    while (k) k = await silmeParca(k, social);
  };
  const nameChecks = new RateWindow(NAME_LIMITS.checksPerHour);
  const ipTries = new RateWindow(NAME_LIMITS.ipTriesPerHour);
  const testTries = memoryTries();
  // giriş sistemi: dizinler ve posta kutusu bellekte
  const authIdx = memoryAuthIndex(Date.now, () => ilk);
  const on: ProviderConfig['on'] = {};
  for (const p of PROVIDERS) {
    const x = opts.login?.providers?.[p];
    if (x?.clientIds.length) on[p] = { clientIds: x.clientIds, keys: new KeyCache(x.keys ?? (() => fetchJwks(KEYS_URL[p]))) };
  }
  const cfg: ProviderConfig | null = Object.keys(on).length ? { pepper: opts.login!.pepper, on } : null;
  const authEnv: AuthEnv | null = opts.login && (cfg || !opts.login.keepOnly)
    ? { pepper: opts.login.pepper, iterations: opts.login.iterations, users: authIdx.users, mails: authIdx.mails, ...(cfg ? { exts: authIdx.exts } : {}), names, send: authIdx.send }
    : null;
  const parca = parcaAyarOf(opts.parca ?? {}, !!authEnv);
  const ucretli = ucretliAyarOf({ UCRETLI_PASS: opts.ucretliPass });
  const ilk = ilkAyarOf(opts.ilk ?? {}, ucretli, !!cfg);
  const sureli = sureliAyarOf({ SURELI_SATIS: opts.sureliSatis });
  /** Tam giriş sistemi (kayıt şartı, parolalı yollar); yalnız korumada kapalı. */
  const fullLogin = !!authEnv && !opts.login?.keepOnly;
  const guests = guestLimitOf(opts.login?.guestMatches, !!authEnv);
  const ekMasa = ekMasaAcik(opts.ekMasa);
  const loginFields = { ...(fullLogin ? { login: true } : {}), ...(cfg ? { loginWith: providersOn(cfg) } : {}) };
  const userChecks = new RateWindow(AUTH_LIMITS.checksPerMinute, 60_000);
  const authTries = Object.fromEntries(Object.entries(AUTH_LIMITS.ip).map(([k, l]) => [k, new RateWindow(l.max, l.ms)])) as Record<AuthTry, RateWindow>;
  const moves = new RateWindow(AUTH_LIMITS.movesPerMinute, 60_000);
  const authApi = async (env: AuthEnv, op: NonNullable<ReturnType<typeof authOpOf>>, auth: string | null, ip: string, body: unknown): Promise<ApiResult> => {
    const slow = { status: 429, body: { error: 'Çok fazla deneme, biraz sonra yeniden dene.' } };
    const kind = authTryKind(op);
    if (kind && !authTries[kind].hit(ip)) return slow;
    if (isPublicAuthOp(op)) {
      const pub: AuthPublicEnv = {
        pepper: env.pepper,
        iterations: env.iterations,
        users: authIdx.users,
        mails: authIdx.mails,
        send: env.send,
        create: async () => {
          const { id, secret } = newAccountCredentials();
          await createAccount(accounts.store(id), id, secret);
          return { id, token: `${id}.${secret}` };
        },
        account: (id) => {
          const st = accounts.store(id);
          return {
            protect: (token, b) => authRequest(st, id, parseToken(`Bearer ${token}`)!.secret, 'protect', b, env, secretMatches),
            discard: async () => {
              const rec = await st.load();
              if (rec?.auth) await authCleanup(rec, id, env);
              await st.wipe();
            },
            login: (u, b) => authLogin(st, id, u, b, env),
            forgot: (u) => authForgot(st, id, u, env),
            reset: async (u, b) => {
              const r = await authReset(st, id, u, b, env);
              if (r.status === 200) presence.kick(id);
              return r;
            },
            userFor: (e) => authUserFor(st, e),
          };
        },
        ...(cfg
          ? {
              ext: {
                ...authIdx.exts,
                clientIds: webClientIds(cfg),
                validMs: NONCE_MS,
                nonce: () => newNonce(cfg.pepper, Date.now()),
                identify: (b) => identify(b, cfg),
                login: (id, who, b) => authExtLogin(accounts.store(id), id, who, b),
                attach: (id, who) => authExtAttach(accounts.store(id), who),
                moveInfo: (id, secret) => authMoveInfo(accounts.store(id), secret),
                moveEnd: (id, secret, who, b) => authMoveEnd(accounts.store(id), id, secret, who, b, env),
              },
            }
          : {}),
      };
      return authPublic(op, body, pub);
    }
    const t = parseToken(auth);
    if (!t) return { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } };
    const who = op === 'link' && cfg ? await identify(body, cfg) : undefined;
    if (who && 'status' in who) return who;
    if (op === 'check' && !userChecks.hit(t.id)) return { status: 429, body: { error: 'Adı çok sık denetledin, biraz bekle.' } };
    if (op === 'move' && !moves.hit(t.secret)) return slow;
    const r = await authRequest(accounts.store(t.id), t.id, t.secret, op as AuthTokenOp, body, env, secretMatches, Date.now(), who);
    if (r.status === 200 && (op === 'logout' || op === 'password')) presence.kick(t.id);
    return r;
  };
  const http = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    // Sürüm (yetkisiz, yalnız okuma): worker ile aynı yanıt. Derleme kodu KUT_DERLEME ortam değişkeninden, yoksa "yerel".
    if (path === VERSION_PATH && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
      res.end(JSON.stringify(versionInfo(process.env.KUT_DERLEME, [...(ekMasa ? [CAP_EK_MASA] : []), ...(guests ? [CAP_GUEST] : []), ...(fullLogin ? [CAP_LOGIN] : []), ...providersOn(cfg).map((p) => CAP_PROVIDER[p]), ...boxCaps, ...(opts.hazirMesaj ? [CAP_HAZIR] : []), ...(opts.adresTasima ? [CAP_TASI] : []), ...parcaCaps(parca), ...ucretliCaps(ucretli), ...ilkCaps(ilk), ...sureliCaps(sureli)])));
      return;
    }
    if (path.startsWith('/v1/')) {
      const cors = {
        'access-control-allow-origin': req.headers.origin ?? '*',
        'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type',
      };
      if (req.method === 'OPTIONS') {
        res.writeHead(204, cors);
        res.end();
        return;
      }
      let raw = '';
      req.on('data', (c: Buffer) => {
        raw += c.toString('utf8');
        if (raw.length > MAX_PROFILE_BYTES + 1024) req.destroy();
      });
      req.on('end', async () => {
        let body: unknown = null;
        try {
          body = raw ? JSON.parse(raw) : null;
        } catch {
          body = null;
        }
        // giriş sistemi (kapalıyken bu yollar yok: aşağıda 404)
        const anyOp = authEnv ? authOpOf(req.method ?? 'GET', path, !!cfg) : null;
        const authOp = anyOp && (fullLogin || isKeepOp(anyOp)) ? anyOp : null;
        const outbox = fullLogin && path === '/v1/dev/outbox' && req.method === 'GET';
        if (authEnv && (authOp || outbox)) {
          const q = new URL(req.url ?? '/', 'http://x').searchParams;
          const out = authOp
            ? await authApi(authEnv, authOp, req.headers.authorization ?? null, req.socket.remoteAddress ?? 'yerel', authOp === 'check' ? { username: q.get('username') ?? '' } : body)
            : { status: 200, body: { mails: authIdx.outbox.filter((m) => !q.get('to') || m.to === q.get('to')) } };
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        // test oyuncusu: süren odaların listesi (hesap + şifre)
        if (path === '/v1/rooms' && req.method === 'POST') {
          const t = await testerPass(req.headers.authorization ?? null, (body as { pass?: unknown } | null)?.pass, req.socket.remoteAddress ?? 'yerel');
          const out = t.status === 200 ? { status: 200, body: { rooms: isOwnerToken(req.headers.authorization ?? null) ? [...rooms.values()].map((x) => x.summary()).filter(Boolean) : [] } } : t;
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        // N23 posta kutusu: ödül alma, silme ve yapımcının genel mesajı (Worker ile aynı çekirdek)
        const ownerMail = ownerPostaOpOf(req.method ?? 'GET', path);
        const postaOp = postaOpOf(req.method ?? 'GET', path);
        if (ownerMail || postaOp) {
          const t = parseToken(req.headers.authorization ?? null);
          const out = !t
            ? { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } }
            : ownerMail
              ? await ownerPosta(accounts.store(t.id), t.id, t.secret, ownerIds, ownerMail, body, general)
              : postaOp === 'sil'
                ? await postaDrop(accounts.store(t.id), t.secret, body, { generals: async () => (await general.list()).list })
                : await postaTake(accounts.store(t.id), t.secret, body, { general: general.find, parca });
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        // yapımcıya mesaj, bildirme ve yapımcının gelen kutusu (kapalıyken bu yollar yok: aşağıda 404)
        const anyDestek = destekOpOf(req.method ?? 'GET', path);
        const destekOp = anyDestek && (anyDestek === 'mesaj' ? opts.destek : opts.bildir) ? anyDestek : null;
        const kutuOp = boxCaps.length ? ownerKutuOpOf(req.method ?? 'GET', path) : null;
        if (destekOp || kutuOp) {
          const t = parseToken(req.headers.authorization ?? null);
          const run = async (): Promise<ApiResult> => {
            if (!t) return { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } };
            const st = accounts.store(t.id);
            if (destekOp && !destekTries.hit(`${destekOp}:${req.socket.remoteAddress ?? 'yerel'}`)) return { status: 429, body: { error: 'Çok fazla deneme, biraz sonra yeniden dene.' } };
            if (destekOp === 'mesaj') return destekGonder(st, t.id, t.secret, body, (is) => kutuMesaj(kutu, is));
            if (destekOp) return bildirArkadas(st, t.id, t.secret, body, (g) => kutuBildir(kutu, g));
            const q = new URL(req.url ?? '/', 'http://x').searchParams;
            return ownerKutu(st, t.id, t.secret, kutuOp!, kutuOp === 'list' ? { tur: q.get('tur'), durum: q.get('durum'), sonra: q.get('sonra') } : body, {
              ownerIds,
              list: (f) => kutuList(kutu, f),
              get: (ref) => kutu.get(ref),
              isle: (ref, x) => kutuIsle(kutu, ref, x),
              forget: (a) => kutuForget(kutu, a),
              peek: (a, sayilar) => kutuPeek(accounts.store(a), sayilar && !!opts.oyunSayi && !!opts.bildir),
              mail: (a, item) => kutuMail(accounts.store(a), item),
              takeName: (a, key) => takeBackName(accounts.store(a), a, envFor(a), key),
            });
          };
          const out = await run();
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        // arkadaşlar arası hazır mesajlar (kapalıyken yol yok: aşağıda 404)
        const hazirOp = opts.hazirMesaj ? hazirOpOf(req.method ?? 'GET', path) : null;
        if (hazirOp) {
          const t = parseToken(req.headers.authorization ?? null);
          const out: ApiResult = !t
            ? { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } }
            : await hazirRequest(accounts.store(t.id), t.id, t.secret, hazirOp, body, { peer: social.peer, notify: (to, n) => presence.hazir(to, n) }, secretMatches);
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        // N40: yapımcı, cihazından düşmüş bir hesabı adıyla siler (önizleme + adı yazarak onay)
        if (isOwnerRemove(req.method ?? 'GET', path)) {
          const t = parseToken(req.headers.authorization ?? null);
          const out = !t
            ? { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } }
            : await ownerAccountRemove(accounts.store(t.id), t.id, t.secret, body, {
                ownerIds,
                lookup: (key) => names.lookup(key),
                peek: async (target) => ownerPeekOf(await accounts.store(target).load(), target),
                wipe: (target) =>
                  ownerWipe(accounts.store(target), async (rec) => {
                    await dropTesterDir(rec, target, testers).catch(() => {});
                    await dropRevoked(rec, target, revoked).catch(() => {});
                    await dropNameAudit(rec, target, audits).catch(() => {});
                    await kutuForget(kutu, target);
                    await dropSocial(rec, target);
                    if (authEnv) await authCleanup(rec, target, authEnv);
                  }),
                dropName: (key, target) => names.drop(key, target),
              });
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        // K10: yalnız sahibe test oyuncusu listesi
        const ownerOp = ownerOpOf(req.method ?? 'GET', path);
        if (ownerOp) {
          const t = parseToken(req.headers.authorization ?? null);
          const seen = new URL(req.url ?? '/', 'http://x').searchParams.get('seen') === '1';
          const out = !t
            ? { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } }
            : ownerOp === 'testers'
              ? await ownerRequest(accounts.store(t.id), t.id, t.secret, ownerIds, testers, seen, Date.now(), async () => nameAuditRows(await audits.list(), ownerIds), revoked)
              : // §65 elle kaldırma / geri verme: yetki önce, sonra hedef hesap
                await ownerTesterAction(accounts.store(t.id), t.id, t.secret, ownerIds, testers, revoked, ownerOp, body, (target) =>
                  revokeTester(accounts.store(target), target, ownerOp, testers, revoked),
                );
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        const friendsOp = friendsOpOf(req.method ?? 'GET', path);
        const nameOp = nameOpOf(req.method ?? 'GET', path);
        const tok = parseToken(req.headers.authorization ?? null);
        // §61 Faz B: davet kaydı ve ödül onayı (ağ özeti: aynı ağdan ayda 2 ödüllü davet)
        const refOp = referralOpOf(req.method ?? 'GET', path);
        if (refOp) {
          const out = !tok
            ? { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } }
            : await referralRequest(accounts.store(tok.id), tok.id, tok.secret, refOp, body, social, secretMatches, await ipDigest(req.socket.remoteAddress));
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        const parcaOp = parca ? parcaOpOf(req.method ?? 'GET', path) : null;
        if (parcaOp) {
          const t = parseToken(req.headers.authorization ?? null);
          const out: ApiResult = !t
            ? { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } }
            : await parcaRequest(accounts.store(t.id), t.secret, parcaOp, body, parca, secretMatches);
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        const tasiOp = opts.adresTasima ? tasiOpOf(req.method ?? 'GET', path) : null;
        if (tasiOp) {
          const t = tasiOp === 'bas' ? parseToken(req.headers.authorization ?? null) : tasiKodu(body);
          const st = accounts.store(t?.id ?? '');
          const slow = { status: 429, body: { error: 'Çok fazla deneme, biraz sonra yeniden dene.' } };
          const run = async (): Promise<ApiResult> => {
            if (tasiOp === 'bas') {
              if (!t) return { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } };
              return moves.hit(t.secret) ? tasiBas(st, t.id, t.secret, secretMatches) : slow;
            }
            if (!authTries.ext.hit(req.socket.remoteAddress ?? 'yerel')) return slow;
            return tasiOp === 'bilgi' ? tasiBilgi(st, t?.secret ?? '') : tasiBitir(st, t?.id ?? '', t?.secret ?? '', (body as { anahtar?: unknown } | null)?.anahtar);
          };
          const out = await run();
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        if (opts.gizlilikKayit && path === GIZLILIK_PATH && req.method === 'POST') {
          const t = parseToken(req.headers.authorization ?? null);
          const out: ApiResult = t ? await gizlilikRequest(accounts.store(t.id), t.secret, body, secretMatches) : { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } };
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        const ilkOp = ilk ? ilkOpOf(req.method ?? 'GET', path) : null;
        if (ilkOp) {
          const t = parseToken(req.headers.authorization ?? null);
          const out: ApiResult = !t
            ? { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } }
            : await ilkRequest(accounts.store(t.id), t.id, t.secret, ilkOp, body, { ayar: ilk, ucretli, parca, env: authEnv }, secretMatches);
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        const isPut = path === '/v1/profile' && req.method === 'PUT';
        if (friendsOp || nameOp || isPut || (path === '/v1/account' && req.method === 'DELETE')) {
          const q = new URL(req.url ?? '/', 'http://x').searchParams;
          const ip = req.socket.remoteAddress ?? 'yerel';
          const byName = friendsOp === 'request' && typeof (body as { name?: unknown } | null)?.name === 'string';
          const out = !tok
            ? { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } }
            : byName && !ipTries.hit(ip)
              ? { status: 429, body: { error: 'Çok fazla ad denendi, biraz sonra yeniden dene.' } }
              : friendsOp
                ? await friendsRequest(accounts.store(tok.id), tok.id, tok.secret, friendsOp, body, envFor(tok.id), secretMatches)
                : nameOp === 'check' && !nameChecks.hit(tok.id)
                  ? { status: 429, body: { error: 'Adı çok sık denetledin, biraz bekle.' } }
                  : nameOp
                    ? await nameRequest(accounts.store(tok.id), tok.id, tok.secret, nameOp, nameOp === 'check' ? { name: q.get('name') ?? '', free: q.get('free') === '1', gift: q.get('gift') === '1' } : body, envFor(tok.id), secretMatches)
                    : isPut
                      ? await accountRequest(accounts.store(tok.id), 'put', tok.secret, body, Date.now(), undefined, (b) => syncName(accounts.store(tok.id), tok.id, envFor(tok.id), b), undefined, parca, ucretli, ilk, opts.kpDefter)
                      : ((await deleteStop(tok.id, tok.secret, body)) ??
                        (await accountRequest(accounts.store(tok.id), 'delete', tok.secret, body, Date.now(), async (rec) => {
                          await dropTesterDir(rec, tok.id, testers).catch(() => {});
                          await dropRevoked(rec, tok.id, revoked).catch(() => {});
                          await dropNameAudit(rec, tok.id, audits).catch(() => {});
                          await kutuForget(kutu, tok.id);
                          await dropSocial(rec, tok.id);
                          if (authEnv) await authCleanup(rec, tok.id, authEnv);
                        })));
          if (tok && (isPut || nameOp === 'set') && out.status === 200) await syncTesterDir(accounts.store(tok.id), tok.id, testers).catch(() => false);
          if (isPut && out.status === 200) out.body = { ...withGuest(out.body as object, guests), ...sureliField(sureli, Date.now()), ...loginFields, ...(opts.gizlilikKayit ? gizlilikView(await accounts.store(tok!.id).load()) : {}) };
          res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(out.body));
          return;
        }
        // posta kutusunu bilen istemci sürümünü yazar; parametresiz istek eskisi gibi yanıtlanır
        const posta = path === '/v1/profile' && req.method === 'GET' ? postaVersion(new URL(req.url ?? '/', 'http://x').searchParams.get('posta')) : null;
        if (posta !== null) body = { posta: 1, ...(new URL(req.url ?? '/', 'http://x').searchParams.get('parca') === '1' ? { parca: 1 } : {}) };
        const run = async (): Promise<ApiResult> =>
          (await routeAccountApi(req.method ?? 'GET', path, req.headers.authorization ?? null, body, (id) => accounts.store(id), Date.now(), opts.test, parca, ucretli, ilk, opts.kpDefter)) ?? { status: 404, body: { error: 'Bulunamadı.' } };
        const r = tok && path === '/v1/redeem' && req.method === 'POST' ? await limitedTry(testTries, 'kod', req.socket.remoteAddress ?? 'yerel', run) : await run();
        if (opts.denemeMasa && path === '/v1/account' && r.status === 201) {
          const st = accounts.store((r.body as { id: string }).id);
          const rec = await st.load();
          if (rec) await st.save({ ...rec, masa: opts.denemeMasa });
        }
        if (posta !== null && r.status === 200) r.body = { ...(r.body as object), ...generalFor(await general.list(), posta, Date.now()) };
        if (path === '/v1/profile' && r.status === 200) r.body = { ...withGuest(r.body as object, guests), ...sureliField(sureli, Date.now()), ...loginFields, ...(opts.gizlilikKayit && tok ? gizlilikView(await accounts.store(tok.id).load()) : {}) };
        // §64: kendi ekranındaki yapımcı işareti (anahtar doğrulandı ve kimlik OWNER_IDS'te)
        if (tok && path === '/v1/profile' && req.method === 'GET' && r.status === 200 && ownerIds.includes(tok.id)) r.body = { ...(r.body as object), owner: true };
        // eski sürümün Google'dan alıp yazdığı e-posta adresi silinir
        if (tok && path === '/v1/profile' && req.method === 'GET' && r.status === 200 && authEnv) await dropExtMail(accounts.store(tok.id), tok.id, authEnv).catch(() => false);
        // §64 kuru sayım: kayıtlı ad süzgece takılıyor mu (yalnız sayım; yazım yalnız durum değişince)
        if (tok && path === '/v1/profile' && req.method === 'GET' && r.status === 200) await syncNameAudit(accounts.store(tok.id), tok.id, audits, ownerIds.includes(tok.id)).catch(() => false);
        // K10: test kodu şimdi kabul edildiyse dizine "katıldı"
        const rb = r.body as { reward?: { tester?: boolean }; already?: boolean };
        if (tok && path === '/v1/redeem' && r.status === 200 && rb.reward?.tester && !rb.already)
          await syncTesterDir(accounts.store(tok.id), tok.id, testers, Date.now(), true).catch(() => false);
        res.writeHead(r.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(r.body));
      });
      return;
    }
    // Sağlık kontrolü (barındırma servisleri için)
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' });
    res.end(`kut-server ok · ${rooms.size} oda\n`);
  });

  /** Kayıtlı hesap parolasız silinmez; engel yoksa null. */
  async function deleteStop(id: string, secret: string, body: unknown): Promise<ApiResult | null> {
    const rec = await accounts.store(id).load();
    return rec && (await secretMatches(rec, secret)) ? deleteAllowed(rec, body, authEnv) : null;
  }

  /** Süren oyunların listesi ve izleme yalnız yapımcıya (anahtarın doğruluğu ayrıca denetlenir). */
  const isOwnerToken = (auth: string | null) => ownerIds.includes(parseToken(auth)?.id ?? '');

  /** Test araçları şifresi: test oyuncusu hesabı + şifre. 200: tamam. */
  async function testerPass(auth: string | null, pass: unknown, ip: string): Promise<ApiResult> {
    const t = parseToken(auth);
    if (!t || !(await accountFacts(auth))?.tester) return { status: 403, body: { error: 'Bunu yapma yetkin yok.' } };
    return limitedTry(testTries, 'sifre', ip, () => accountRequest(accounts.store(t.id), 'testerPass', t.secret, { pass }, Date.now(), undefined, undefined, opts.test));
  }

  /** Hesap anahtarı tutarsa odaya giden bilgiler (§64 R1); tutmazsa null. */
  async function accountFacts(auth: string | null): Promise<{ tester: boolean; owner: boolean; name: string | null; id: string; registered: boolean; masa?: MasaView; guestGames?: number; ciftOkey?: number; ciftOkeyMor?: number; ucretli?: string[]; ifade?: string[]; yuz?: string[]; seri?: SeriView } | null> {
    const tok = parseToken(auth);
    if (!tok) return null;
    const r = await accountRequest(accounts.store(tok.id), 'tester', tok.secret, null, Date.now(), undefined, undefined, undefined, null, ucretli);
    if (r.status !== 200) return null;
    const b = r.body as { tester?: boolean; name?: string; registered?: boolean; masa?: MasaView; guestGames?: number; ciftOkey?: number; ciftOkeyMor?: number; ucretli?: string[]; ifade?: string[]; yuz?: string[]; seri?: SeriView };
    return { tester: !!b.tester, owner: ownerIds.includes(tok.id), name: typeof b.name === 'string' ? b.name : null, id: tok.id, registered: !!b.registered, masa: b.masa, guestGames: b.guestGames, ciftOkey: b.ciftOkey, ciftOkeyMor: b.ciftOkeyMor, ucretli: b.ucretli, ifade: b.ifade, yuz: b.yuz, seri: b.seri };
  }

  const wss = new WebSocketServer({
    server: http,
    maxPayload: MAX_MSG_BYTES,
    verifyClient: (info: { origin: string; req: IncomingMessage }) =>
      !opts.allowedOrigins?.length || opts.allowedOrigins.includes(info.origin),
  });

  /** §61 Faz B: online oyun bitti → koltuktaki doğrulanmış hesapların sayacı (davet ödülü). */
  const wireRoom = (room: Room) => {
    room.onGiftCharge = (acct, key, kp) => giftCharge(accounts.store(acct), key, kp, Date.now());
    room.ucretliDenetim = !!ucretli;
    if (parca && parca.mod !== 'dur') room.onKutu = (acct, oyun) => oyunKutusu(accounts.store(acct), oyun, parca);
    if (opts.bildir)
      room.onReport = async (from, target, neden, oda) => {
        const hak = await bildirHak(accounts.store(from));
        if (hak === 'ok' && target) await kutuBildir(kutu, { from, ...target, neden, oda });
        return hak;
      };
    room.onGuestGame = (accts, game) => {
      for (const id of accts) void guestGameDone(accounts.store(id), game).catch(() => {});
    };
    if (opts.kpDefter) room.onKp = (acct, x) => void kpOyunYaz(accounts.store(acct), x, Date.now()).catch(() => {});
    room.kopukOdul = opts.kopukOdul ?? null;
    room.hamleSure = opts.hamleSure ?? null;
    room.adsizSoru = !!opts.adsizSoru;
    const sinir = opts.odulSinir;
    if (sinir)
      room.onOdulKalan = async (acct) => {
        const rec = await accounts.store(acct).load();
        return rec && odulKalan(rec, sinir, Date.now());
      };
    if (opts.oyunSayi) room.onSayi = (acct, x) => void sayiCikis(accounts.store(acct), x).catch(() => {});
    room.onSeri = (acct, x) => void seriYarim(accounts.store(acct), x).catch(() => {});
    room.onGameOver = (results) => {
      for (const { id, ...game } of results) void onlineGameDone(accounts.store(id), id, social, Date.now(), game, opts.odulSinir).catch(() => {});
    };
    return room;
  };

  const removeRoom = (room: Room) => {
    matchmaker.birak(room.code, room.finished ? 0 : KADRO_DONUS_MS);
    // Kimse bağlı değilse bir süre bekle (yeniden bağlanma için), sonra sil.
    setTimeout(() => {
      if (room.connected === 0 && rooms.get(room.code) === room) {
        room.dispose();
        rooms.delete(room.code);
      }
    }, ttl);
  };

  // Maç bulma: tek sıra; maç kurulunca bellekte bir maç odası açılır
  const matchmaker = new Matchmaker(async (players, pref, table, tempo) => {
    const code = makeCode((c) => rooms.has(c));
    const room = wireRoom(new Room(code, 'solo', 'classic', timing, removeRoom));
    rooms.set(code, room);
    const o = prefGameOptions(pref);
    return { code, tickets: room.prepareMatch(players, o.length, MATCH_JOIN_MS, o.fixedOrder, tableFee(table), table, tempo) };
  }, opts.matchTiming, undefined, () => eslesme);
  matchmaker.adlar = adlar;

  // Çevrimiçi durum (§54 K8): Worker'daki PresenceDO'nun yerel eşi
  type PresenceWs = WebSocket & { __att?: PresenceAtt | null };
  const presenceSockets = new Set<PresenceWs>();
  const wrapPresence = (ws: PresenceWs): PresenceSocket => ({
    att: () => ws.__att ?? null,
    setAtt: (a) => void (ws.__att = a),
    send: (m) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m)),
    close: (code, reason) => ws.close(code ?? 1000, reason ?? ''),
  });
  const presence = new PresenceHub({
    sockets: () => [...presenceSockets].map(wrapPresence),
    hello: async (token, card) => {
      const tok = parseToken(`Bearer ${token}`);
      if (!tok) return null;
      const st = accounts.store(tok.id);
      const rec = await st.load();
      if (!rec || !(await secretMatches(rec, tok.secret))) return null;
      const c = regCard(rec, hesapKarti(rec, card));
      if (c) await st.save({ ...rec, card: c });
      return presenceInfo({ ...rec, card: c ?? rec.card }, tok.id);
    },
    info: async (id) => {
      const rec = await accounts.store(id).load();
      return rec ? presenceInfo(rec, id) : null;
    },
  });

  wss.on('connection', (ws, req) => {
    // Canlılık (30 sn ping) her bağlantıda: /presence ve /mm de pong vermezse kapanır, verirse açık kalır
    const live = ws as WebSocket & { __alive?: boolean };
    live.__alive = true;
    ws.on('pong', () => (live.__alive = true));
    if ((req.url ?? '').startsWith('/presence')) {
      const pws = ws as PresenceWs;
      presenceSockets.add(pws);
      ws.on('message', (data) => {
        const raw = String(data);
        if (raw.length <= MAX_MSG_BYTES) void presence.message(wrapPresence(pws), raw);
      });
      ws.on('close', () => {
        presenceSockets.delete(pws);
        presence.close(wrapPresence(pws), [...presenceSockets].map(wrapPresence));
      });
      return;
    }
    if ((req.url ?? '').startsWith('/mm')) {
      const mmc = { send: (m: MMServerMsg) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m)) };
      const gate = new QueueGate({
        login: fullLogin,
        guests,
        ekMasa,
        tekYer: opts.siraTek,
        facts: (t) => accountFacts(`Bearer ${t}`),
        alive: () => ws.readyState === WebSocket.OPEN,
        run: (m, guest, acct, seri) => matchmaker.handle(mmc, m, guest, acct, seri),
        send: mmc.send,
      });
      ws.on('message', (data) => {
        try {
          const m = JSON.parse(String(data)) as MMClientMsg;
          if (!m || typeof m !== 'object') return;
          void gate.receive(m);
        } catch {
          /* bozuk mesaj */
        }
      });
      ws.on('close', () => matchmaker.disconnect(mmc));
      return;
    }
    const client = new WsClient(ws, req.socket.remoteAddress);
    const gate = fullLogin && !guests
      ? new LoginGate<ClientMsg>(
          async (t) => !!(await accountFacts(`Bearer ${t}`))?.registered,
          () => ws.readyState === WebSocket.OPEN,
          (m) => handle(client, m),
          () => client.send({ t: 'error', message: NEED_ACCOUNT, fatal: true, reason: 'kayit' }),
        )
      : null;
    ws.on('message', (data) => {
      let msg: ClientMsg;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      try {
        if (gate) void gate.receive(msg);
        else handle(client, msg);
      } catch (e) {
        console.error('mesaj hatası', e);
        client.send({ t: 'error', message: 'Sunucuda bir sorun oldu, biraz sonra yeniden dene.' });
      }
    });
    ws.on('close', () => client.room?.disconnect(client));
  });

  function handle(client: WsClient, msg: ClientMsg) {
    switch (msg.t) {
      case 'ping':
        client.send({ t: 'pong' });
        return;
      case 'oyunSor':
        client.send({ t: 'oyunDurumu', ...(rooms.get(normalizeCode(String(msg.code ?? '')))?.oyunDurumu(msg.token) ?? { durum: 'yok' }) });
        return;
      case 'create': {
        if (client.room) client.room.leave(client);
        if (rooms.size >= MAX_ROOMS) return client.send({ t: 'error', message: 'Sunucu dolu, biraz sonra yeniden dene.', fatal: true });
        const cr = roomCreateRules(msg);
        if ('error' in cr) return client.send({ t: 'error', message: cr.error, fatal: true });
        const code = makeCode((c) => rooms.has(c));
        const room = wireRoom(new Room(code, msg.mode === 'team' ? 'team' : 'solo', msg.ruleOrder === 'random' ? 'random' : 'classic', timing, removeRoom));
        rooms.set(code, room);
        client.room = room;
        room.customs = cr.customs;
        room.rules = cr.rules;
        if (room.rules) room.ruleOrder = 'classic';
        room.join(client, msg.name, msg);
        return;
      }
      case 'join': {
        const room = rooms.get(normalizeCode(String(msg.code ?? '')));
        if (!room) return client.send({ t: 'error', message: noRoomText(msg.ticket), fatal: true });
        if (client.room && client.room !== room) client.room.leave(client);
        const r = room.join(client, msg.name, msg, typeof msg.ticket === 'string' ? msg.ticket : undefined);
        if (typeof r === 'string') return client.send({ t: 'error', message: r, fatal: true });
        client.room = room;
        return;
      }
      case 'spectate': {
        const room = rooms.get(normalizeCode(String(msg.code ?? '')));
        void testerPass(`Bearer ${String(msg.token ?? '')}`, msg.pass, client.ip).then((t) => {
          if (t.status === 200 && !isOwnerToken(`Bearer ${String(msg.token ?? '')}`)) return client.send({ t: 'error', message: 'Bunu yapma yetkin yok.', fatal: true });
          if (t.status !== 200) return client.send({ t: 'error', message: t.status === 429 ? String((t.body as { error?: unknown }).error) : 'Bunu yapma yetkin yok.', fatal: true });
          if (!room) return client.send({ t: 'error', message: 'Oda bulunamadı.', fatal: true });
          const err = room.spectate(client, msg.caps);
          if (err) return client.send({ t: 'error', message: err, fatal: true });
          client.room = room;
        });
        return;
      }
      case 'tester': {
        // test oyuncusu hesabı (şifresiz): doğrulanırsa oda kurucunun sınırı yükseltmesine izin verir
        if (typeof msg.token !== 'string' || !msg.token) return;
        // §64 R1: anahtar tutarsa test oyuncusu, yapımcı (OWNER_IDS) ve kayıtlı ad odaya bildirilir
        void accountFacts(`Bearer ${msg.token}`).then((f) => f && client.room?.markAccount(client, f));
        return;
      }
      case 'rejoin': {
        const room = rooms.get(normalizeCode(String(msg.code ?? '')));
        const seat = room?.rejoin(client, String(msg.token ?? ''), msg.caps);
        if (typeof seat === 'string') return client.send({ t: 'error', message: seat, fatal: true });
        if (!room || seat === null || seat === undefined) return client.send({ t: 'error', message: 'Oda bulunamadı ya da süresi doldu.', fatal: true });
        client.room = room;
        return;
      }
      default:
        client.room?.handle(client, msg);
    }
  }

  // Ölü bağlantıları temizle (30 sn'de bir ping; cevap vermeyen kapatılır)
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const live = ws as WebSocket & { __alive?: boolean };
      if (live.__alive === false) {
        ws.terminate();
        continue;
      }
      live.__alive = false;
      ws.ping();
    }
  }, 30_000);

  return new Promise((resolve) => {
    http.listen(opts.port, () => {
      const addr = http.address();
      const port = typeof addr === 'object' && addr ? addr.port : opts.port;
      resolve({
        http,
        wss,
        rooms,
        port,
        close: () =>
          new Promise<void>((done) => {
            clearInterval(heartbeat);
            for (const r of rooms.values()) r.dispose();
            for (const ws of wss.clients) ws.terminate();
            matchmaker.dispose();
            wss.close(() => http.close(() => done()));
          }),
      });
    });
  });
}
