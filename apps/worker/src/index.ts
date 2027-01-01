import { DurableObject } from 'cloudflare:workers';
import { handleAdmobSsv, type SsvEnv } from './ssv';
import {
  AccountRecord,
  AccountStore,
  ApiResult,
  CODE_ALPHABET,
  CODE_LENGTH,
  Client,
  ClientMsg,
  DEFAULT_TIMING,
  MATCH_JOIN_MS,
  noRoomText,
  MatchPref,
  prefGameOptions,
  type MasaId,
  ekMasaAcik,
  CAP_EK_MASA,
  tableFee,
  MAX_PROFILE_BYTES,
  MMClientMsg,
  MMServerMsg,
  MatchPlayer,
  Matchmaker,
  type EslesmeEk,
  DEFAULT_NAME_RE,
  SUGGESTED_NAME_RE,
  nameFreeFor,
  type PublicCard,
  type KadroAdKaydi,
  KadroAdlari,
  type KadroDefteri,
  type KadroTempo,
  KADRO_DONUS_MS,
  eslesmeEkOku,
  kadroKarti,
  Room,
  ServerMsg,
  accountRequest,
  roomCreateRules,
  createAccount,
  newAccountCredentials,
  normalizeCode,
  parseToken,
  ROOM_SUMMARY_TTL_MS,
  RoomSummary,
  TEST_LIMITS,
  type TestSecrets,
  type TestTry,
  type TryCount,
  type TryCounter,
  giveTry,
  limitedTry,
  takeTry,
  FriendsOp,
  PeerOp,
  PeerReply,
  PresenceAtt,
  PresenceHub,
  PresenceInfo,
  PresenceSocket,
  PRESENCE_PING,
  PRESENCE_PONG,
  RequestNotice,
  SocialEnv,
  applyPeerOp,
  hesapKarti,
  friendsOpOf,
  friendsRequest,
  presenceInfo,
  secretMatches,
  type SilmeKalan,
  silmeParca,
  socialCleanup,
  NAME_LIMITS,
  NameClaim,
  NameIndexRec,
  NameOp,
  RateWindow,
  indexClaim,
  indexRelease,
  isOwnerRemove,
  nameDroppable,
  nameExpired,
  ownerAccountRemove,
  ownerPeekOf,
  ownerPosta,
  ownerPostaOpOf,
  CAP_BILDIR,
  CAP_DESTEK,
  CAP_HAZIR,
  type HazirNotice,
  type HazirOp,
  hazirOpOf,
  hazirRequest,
  type KutuOyun,
  type KutuYok,
  type ParcaOp,
  oyunKutusu,
  parcaAyarOf,
  parcaCaps,
  ucretliAyarOf,
  ucretliCaps,
  sureliAyarOf,
  sureliCaps,
  sureliField,
  ilkAyarOf,
  izSonu,
  GIZLILIK_PATH,
  adresTasimaAcik,
  tasiBas,
  tasiBilgi,
  tasiBitir,
  tasiKodu,
  tasiOpOf,
  CAP_TASI,
  gizlilikAcik,
  SAYAC_PATH,
  type GenelSinir,
  PencereSayaci,
  type SayimSonucu,
  type SinirTuru,
  agAnahtari,
  genelSinirOku,
  SayacArtis,
  SayacDeposu,
  SayacGun,
  ownerSayac,
  sayacAcik,
  sayacDavet,
  sayacEkle,
  sayacGeldi,
  sayacYeni,
  trDayNum,
  yazimIzle,
  gizlilikRequest,
  gizlilikView,
  ilkCaps,
  ilkOpOf,
  ilkRequest,
  type IlkOp,
  parcaOpOf,
  parcaRequest,
  DESTEK,
  type BildirHak,
  type BildirimGirdi,
  type DestekOp,
  type IsRec,
  type KutuFiltre,
  type KutuIslem,
  type KutuSayfa,
  type KutuStore,
  type MesajRec,
  type OwnerKutuOp,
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
  kutuSweep,
  ownerKutu,
  ownerKutuOpOf,
  takeBackName,
  createGeneral,
  emptyGeneral,
  generalFor,
  postaDrop,
  postaOpOf,
  newGeneralId,
  offGeneral,
  postaTake,
  postaVersion,
  type GeneralData,
  type GeneralMail,
  type OwnerPostaOp,
  ownerWipe,
  type OwnerRemovePreview,
  nameOpOf,
  nameRequest,
  pushCardBatch,
  regCard,
  syncName,
  TesterDir,
  TesterEntry,
  TesterUpdate,
  dropRevoked,
  dropTesterDir,
  ownerTesterAction,
  revokeTester,
  type RevokedDir,
  type RevokedEntry,
  type TesterAction,
  mergeTester,
  ownerIdsOf,
  ownerOpOf,
  ownerRequest,
  syncTesterDir,
  NameAuditDir,
  NameAuditEntry,
  dropNameAudit,
  nameAuditRows,
  syncNameAudit,
  ipDigest,
  type OdulKalan,
  type OdulOyunu,
  type KopukOdul,
  type HamleSure,
  type SeriOyunu,
  type SeriView,
  type SeriYarim,
  type OdulSinir,
  odulKalan,
  odulSinirOku,
  onlineGameDone,
  referralOpOf,
  passOpOf,
  type OkeyMail,
  type PassGame,
  type AccountOp,
  referralRequest,
  type ReferralOp,
  AUTH_LIMITS,
  CAP_LOGIN,
  AuthProvider,
  CAP_PROVIDER,
  KEYS_URL,
  PROVIDERS,
  ExtIndex,
  ExternalId,
  KeyCache,
  NONCE_MS,
  ProviderConfig,
  authExtAttach,
  authExtLogin,
  authMoveEnd,
  authMoveInfo,
  authTryKind,
  fetchJwks,
  clientIdsOf,
  providersOn,
  webClientIds,
  identify,
  isKeepOp,
  newNonce,
  LoginGate,
  MasaGame,
  MasaView,
  QueueGate,
  type RoomPlayer,
  CAP_GUEST,
  guestGameDone,
  guestLimitOf,
  HAREKETSIZ,
  hareketsizDenet,
  hesapGoruldu,
  withGuest,
  NEED_ACCOUNT,
  type AuthEnv,
  type AuthPublicEnv,
  type AuthTokenOp,
  type Mail,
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
  type AuthOp,
  VERSION_PATH,
  versionInfo,
  giftCharge,
  type GiftResult,
  kpDefterAcik,
  kopukOdulOku,
  hamleSureOku,
  seriYarim,
  oyunSayiAcik,
  sayiCikis,
  sayiSonraki,
  sayiTemizle,
  type BitenSayi,
  type CikisSayi,
  type SayiView,
  kpOyunYaz,
  type KpOyunu,
  KAPANIS_TASINDI,
} from '@kut/core';
import { DERLEME } from './derleme';

/**
 * Cloudflare Worker: bağlantıyı doğru odaya (Durable Object) yönlendirir.
 *   /ws?code=ABCD  → o odaya katıl / geri dön
 *   /ws?new=1      → yeni kod üret, o koda ait odaya bağlan (ilk mesaj 'create')
 *   /              → sağlık kontrolü
 *   /mm            → maç bulma sırası (tek MatchmakerDO)
 *   /v1/account, /v1/profile → hesap ve bulut profil (her hesap bir AccountDO; bkz. core/account.ts)
 *   /v1/friends…   → arkadaşlar (hesabın AccountDO'sunda; bkz. core/social.ts)
 *   /v1/name…      → oyun adı denetimi / değiştirme (§61; ad dizini `name:<anahtar>` AccountDO kayıtları)
 *   /v1/auth/…     → giriş sistemi (GIRIS=1 iken; GOOGLE_KORU / APPLE_KORU=1 iken yalnız o sağlayıcıyla koruma; kullanıcı adı / e-posta dizini `user:<ad>` / `mail:<HMAC>`; bkz. core/auth.ts)
 *   /presence      → çevrimiçi durum ve çağrılar (tek PresenceDO, Hibernation API; bkz. core/presence.ts)
 *   /v1/owner/testers → yalnız sahibe test oyuncusu listesi (K10; OWNER_IDS gizli değişkeni, bkz. core/testers.ts)
 *   /v1/owner/testers/remove|restore → §65 yapımcı test yetkisini elle kaldırır / geri verir
 *   /v1/posta/al, /v1/posta/sil, /v1/owner/posta(/off) → posta kutusu (N23): ödül alma, silme ve yapımcının genel mesajı (core/posta.ts)
 *   /v1/destek, /v1/bildir, /v1/owner/kutu… → yapımcıya mesaj, oyuncu bildirme ve yapımcının gelen kutusu (DESTEK / BILDIR=1 iken; core/destek.ts)
 *   /v1/parca/… → parça kutuları (PARCA açıkken; core/parca.ts)
 *   /v1/mesaj… → arkadaşlar arası hazır mesajlar (HAZIR_MESAJ=1 iken; core/hazirmesaj.ts)
 *   /v1/owner/account/remove → N40 yapımcı, cihazından düşmüş bir hesabı adıyla siler (önizleme + adı yazarak onay)
 *   /v1/referral/claim|ack → §61 Faz B davet ödülü (davet kaydı, bekleyen ödül onayı; bkz. core/referral.ts)
 * Her oda tek bir Durable Object'tir; oyun durumu onun belleğinde tutulur ve kayıt noktalarında
 * deposuna yazılır (kalıcı oda, Paket 0c): yayın / yeniden başlatma sonrası oyuncular aynı oyuna döner.
 */

export interface Env extends SsvEnv {
  ROOMS: DurableObjectNamespace<RoomDO>;
  ACCOUNTS: DurableObjectNamespace<AccountDO>;
  MATCH: DurableObjectNamespace<MatchmakerDO>;
  PRESENCE: DurableObjectNamespace<PresenceDO>;
  ALLOWED_ORIGINS?: string;
  /**
   * Sahip hesap kimlikleri, virgülle (K10). Gizli değişken: depoya yazılmaz; panelden ya da
   * `wrangler secret put OWNER_IDS` ile girilir. Boşsa kimse sahip değildir.
   */
  OWNER_IDS?: string;
  /** Test girişi (gizli değişkenler, `OWNER_IDS` gibi panelden girilir; en az 20 karakter). Yoksa ya da kısaysa o giriş kapalı. */
  TEST_KODU?: string;
  TEST_SIFRESI?: string;
  /** Giriş sistemi bayrağı: yalnız '1' açar. Tanımsızken /v1/auth yolları YOKTUR (404; bugünkü davranış). */
  GIRIS?: string;
  /** Parola / kod özeti sırrı ("biber", Worker sırrı; depoya yazılmaz). Yoksa /v1/auth 503 döner. */
  AUTH_PEPPER?: string;
  /**
   * Google ile giriş: izinli istemci kimlikleri, virgülle (gizli değil; ilki web istemcisi). Yoksa Google uçları
   * YOKTUR (404). Tek başına bir şey açmaz: GIRIS ya da GOOGLE_KORU gerekir.
   */
  GOOGLE_CLIENT_IDS?: string;
  /**
   * "İlerlemeni koru": '1' ise Google ile isteğe bağlı koruma açılır, GIRIS'ten bağımsız. Parolalı/e-postalı yollar
   * kapalı kalır, kayıtsız oyuncu çevrimiçi oynar, e-posta göndericisi gerekmez. AUTH_PEPPER + GOOGLE_CLIENT_IDS ister.
   */
  GOOGLE_KORU?: string;
  /** Apple ile giriş: Google'daki ikisinin eşi. Kimlikler gizli değil; ilki web'in Services ID'si, sonra paket kimliği. */
  APPLE_CLIENT_IDS?: string;
  APPLE_KORU?: string;
  /**
   * Misafirin online maç hakkı (ör. '2'; core/misafir.ts). Yoksa sınır yok. Yalnız en az bir kayıt yolu açıkken
   * (GIRIS ya da GOOGLE_KORU / APPLE_KORU) işler; GIRIS'in "online için kayıt şart" kuralının yerine geçer.
   */
  MISAFIR_MAC?: string;
  /** Ek online masalar: 'dur' kapatır (istemci dört masa görür, süren oyunlar biter); tanımsızken açık. */
  EK_MASA?: string;
  /** Yapımcıya mesaj formu / oyuncu bildirme: yalnız '1' açar. Tanımsızken uçları YOKTUR (404), odadaki bildirme yok sayılır. */
  DESTEK?: string;
  BILDIR?: string;
  /** Arkadaşlar arası hazır mesajlar: yalnız '1' açar; tanımsızken uçları YOKTUR (404). */
  HAZIR_MESAJ?: string;
  /**
   * Parça kutuları (core/parca.ts). PARCA: '1' açar, 'test' yalnız test oyuncularına, 'dur' yeni kutu vermez.
   * PARCA_KUTU '1': KP ile kutu satışı. PARCA_AYAR: değerler (JSON; yoksa ya da bozuksa özellik kapalı).
   * Üçü de gizli değişken olarak girilir: düz değişkenler yayında silinir, değerler de depoya yazılmaz.
   */
  PARCA?: string;
  PARCA_KUTU?: string;
  PARCA_AYAR?: string;
  /**
   * Küt Pass'in ücretli yolu ve ücretli eşya denetimi (core/ucretliPass.ts). '1' açar, 'test' yalnız test oyuncularına,
   * 'dur' yalnız sahiplerine. Yoksa uç, alan ve denetim yok. Ödeme bağlı değildir. Gizli değişken olarak girilir.
   */
  UCRETLI_PASS?: string;
  /**
   * İlk oyuncu ödülü (core/ilkOdul.ts). '1' açar, 'test' yalnız test oyuncularına, 'dur' yeni hak vermez. UCRETLI_PASS da
   * açık olmalı. ILK_ODUL_AYAR: tarihler ve şartlar (JSON; yoksa ya da bozuksa kapalı). Gizli değişken olarak girilir.
   */
  ILK_ODUL?: string;
  ILK_ODUL_AYAR?: string;
  /** Mağazada süreli satılan eşyaların tarihleri (JSON; core/sureli.ts). Yoksa hiçbiri satılmaz. Gizli değişken olarak girilir. */
  SURELI_SATIS?: string;
  /** '1': gizlilik bilgilendirmesinin görüldüğü (metin sürümü, zaman) hesaba yazılır (core/gizlilikKayit.ts). Yoksa uç 404. */
  GIZLILIK_KAYIT?: string;
  /** '1': misafir hesabı oyunun bir adresinden öbürüne taşınabilir (core/adresTasima.ts). Yoksa uçlar 404. Gizli değişken olarak girilir. */
  ADRES_TASIMA?: string;
  /** Genel istek sınırı (JSON; core/genelSinir.ts). Yoksa ya da bozuksa sınır yok. Gizli değişken olarak girilir, değerleri depoya yazılmaz. */
  GENEL_SINIR?: string;
  /** Oda oyunlarının ve botlarla dolan online oyunların günlük ödül sınırı (JSON; core/odulSinir.ts). Yoksa ya da bozuksa sınır yok. Gizli değişken olarak girilir, değerleri depoya yazılmaz. */
  ODUL_SINIR?: string;
  /** Oyunun çoğunu kopuk geçirene oyun sonu ödülü verilmez (JSON; core/kopukOdul.ts). Yoksa ya da bozuksa kural yok. Gizli değişken olarak girilir, değerleri depoya yazılmaz. */
  KOPUK_ODUL?: string;
  /** Üst üste süresini dolduranın hamle süresi kısalır (JSON; core/hamleSure.ts). Yoksa ya da bozuksa süre hep aynı. Gizli değişken olarak girilir, değerleri depoya yazılmaz. */
  HAMLE_SURE?: string;
  /** '1': çiftli elde yan taş sorusunun kime gittiği öbür oyunculara bildirilmez (core/view.ts adsizSoru). Yoksa herkes görür. Gizli değişken olarak girilir. */
  ADSIZ_SORU?: string;
  /** '1': Maç Ara sırasında hesap başına tek yer; yeni arama öncekini bitirir. Yoksa denetlenmez. Gizli değişken olarak girilir. */
  SIRA_TEK?: string;
  /** '1': KP hareketleri hesap kaydına yazılır, yolda kaybolan pot ve Pass KP'si fişle ulaşır (core/kpDefter.ts). Yoksa hiçbir şey yazılmaz. Gizli değişken olarak girilir. */
  KP_DEFTER?: string;
  /** '1': Maç Ara maçlarının günlük sayıları hesaba yazılır, yapımcı bildirilen hesapta görür (core/oyunSayi.ts). Yoksa yazılmaz ve gösterilmez. Gizli değişken olarak girilir. */
  OYUN_SAYI?: string;
  /** Maç Ara eşleşme ayarı ve kadrosu (JSON; core/kadroAyar.ts). Biri yoksa ya da bozuksa kapalı. Gizli değişken olarak girilir, değerleri depoya yazılmaz. */
  ESLESME_EK?: string;
  /** Kadronun galibiyet serisinin başladığı gün (YYYY-AA-GG; core/kadroAyar.ts). Yoksa seri görünmez. Gizli değişken olarak girilir. */
  ESLESME_SERI?: string;
  ESLESME_KADRO?: string;
  /** '1': günlük toplam sayaçlar (core/sayac.ts). Yoksa hiçbir şey yazılmaz, uç 404. Gizli değişken olarak girilir. */
  GUNLUK_SAYAC?: string;
  /** '1': 24 ay açılmayan misafir hesap uyarıdan sonra silinir (core/hareketsiz.ts). Yoksa hiçbir hesap silinmez. */
  HAREKETSIZ_SIL?: string;
  /** Yalnız yerel geliştirme (DEV_MAIL=1 iken): sahte anahtarların adresi. */
  GOOGLE_KEYS_URL?: string;
  APPLE_KEYS_URL?: string;
  /** Yalnız yerel geliştirme: '1' ise e-posta gönderilmez, sahte posta kutusuna yazılır (GET /v1/dev/outbox). */
  DEV_MAIL?: string;
}

type MailSender = (m: Mail) => Promise<void>;

/**
 * E-posta göndericinin TEK yeri. Gerçek sağlayıcı henüz bağlı değil (Workers Paid ile gelecek: buraya bir
 * dal eklenir, başka dosya değişmez); yerelde DEV_MAIL=1 ile sahte kutu. Gönderici yoksa giriş 503 döner.
 */
function mailerFor(env: Env): MailSender | null {
  if (env.DEV_MAIL === '1') return (m) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('dev:outbox')).outboxPut(m);
  return null;
}

/** Giriş sistemi gerçekten çalışıyor mu (bayrak + sır + gönderici). Eksikse kimse çevrimiçinden men edilmez. */
function loginOpen(env: Env): boolean {
  return env.GIRIS === '1' && !!env.AUTH_PEPPER && !!mailerFor(env);
}

/** Çevrimiçi kapısı: anahtar geçerli ve hesap kayıtlı mı. */
async function isRegisteredToken(env: Env, token: string): Promise<boolean> {
  return !!(await accountFacts(env, `Bearer ${token}`))?.registered;
}

/** Sağlayıcıların açık anahtarları: bu Worker kopyasının belleğinde. */
const providerKeys: Partial<Record<AuthProvider, KeyCache>> = {};

/** Sağlayıcı başına ayar: kimlikler, yalnız koruma bayrağı, yereldeki sahte anahtar adresi. */
const providerVars = (env: Env): Record<AuthProvider, [ids?: string, keep?: string, devKeys?: string]> => ({
  google: [env.GOOGLE_CLIENT_IDS, env.GOOGLE_KORU, env.GOOGLE_KEYS_URL],
  apple: [env.APPLE_CLIENT_IDS, env.APPLE_KORU, env.APPLE_KEYS_URL],
});

/** AÇIK sağlayıcılar: kimliği tanımlı olup tam giriş sistemiyle ya da kendi koruma bayrağıyla açılanlar; hiçbiri yoksa null. */
function providerConfig(env: Env, keepOnly = false): ProviderConfig | null {
  if (!env.AUTH_PEPPER) return null;
  const full = !keepOnly && loginOpen(env);
  const on: ProviderConfig['on'] = {};
  for (const p of PROVIDERS) {
    const [raw, keep, devKeys] = providerVars(env)[p];
    const clientIds = clientIdsOf(p, raw);
    if (!clientIds.length || (keep !== '1' && !full)) continue;
    const url = (env.DEV_MAIL === '1' && devKeys) || KEYS_URL[p];
    on[p] = { clientIds, keys: (providerKeys[p] ??= new KeyCache(() => fetchJwks(url))) };
  }
  return Object.keys(on).length ? { pepper: env.AUTH_PEPPER, on } : null;
}

/** Kimlik sağlayıcı dizini: `ext:<HMAC>` adlı AccountDO kayıtları. */
function extIndex(env: Env): ExtIndex {
  const at = (key: string) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName(`ext:${key}`));
  return {
    claim: (k, id) => at(k).extClaim(id),
    lookup: (k) => at(k).extLookup(),
    release: (k, id) => at(k).extRelease(id),
    use: (k, nonce, until) => at(k).extUse(nonce, until),
    odul: (k, id, until) => at(k).extOdul(id, until),
  };
}

/** "İlerlemeni koru" bir sağlayıcıyla açık mı (GOOGLE_KORU / APPLE_KORU). */
const keepOpen = (env: Env) => !!providerConfig(env, true);

/** İlk oyuncu ödülünün ayarı; program kapalıysa null. */
const ilkOf = (env: Env) => ilkAyarOf(env, ucretliAyarOf(env), providersOn(providerConfig(env)).length > 0);

/** Misafirin online maç hakkı; 0: sınır yok. */
const guestLimit = (env: Env) => guestLimitOf(env.MISAFIR_MAC, loginOpen(env) || keepOpen(env));

const loginCaps = (env: Env) => [...(ekMasaAcik(env.EK_MASA) ? [CAP_EK_MASA] : []), ...(guestLimit(env) ? [CAP_GUEST] : []), ...(loginOpen(env) ? [CAP_LOGIN] : []), ...providersOn(providerConfig(env)).map((p) => CAP_PROVIDER[p])];
const boxCaps = (env: Env) => [...(env.DESTEK === '1' ? [CAP_DESTEK] : []), ...(env.BILDIR === '1' ? [CAP_BILDIR] : [])];

/** Parça kutularının ayarı; kapalıysa null. */
const parcaOf = (env: Env) => parcaAyarOf(env, loginOpen(env) || keepOpen(env));

/** Gönderici yokken: yalnız bildirim iletileri düşer (çağıranlar hatayı yutar); kod isteyen yollar zaten kapalıdır. */
const noMail: MailSender = async () => {
  throw new Error('e-posta göndericisi yok');
};

/** İstek yolu → açık olan giriş işlemi (yoksa null: 404). */
function authOpFor(req: Request, env: Env, path: string): AuthOp | null {
  const keep = keepOpen(env);
  if (env.GIRIS !== '1' && !keep) return null;
  const op = authOpOf(req.method, path, !!providerConfig(env));
  return op && (env.GIRIS === '1' || isKeepOp(op)) ? op : null;
}

// Genel istek sınırı. Sayaçlar Worker kopyasının belleğinde: ek istek ve depo yazması yok.
let sinirAyar: { raw: string; ayar: GenelSinir | null } | null = null;
function sinirOf(env: Env): GenelSinir | null {
  if (!env.GENEL_SINIR) return null;
  if (sinirAyar?.raw !== env.GENEL_SINIR) {
    sinirAyar = { raw: env.GENEL_SINIR, ayar: genelSinirOku(env.GENEL_SINIR) };
    if (!sinirAyar.ayar) console.error('GENEL_SINIR okunamadı: sınır kapalı');
  }
  return sinirAyar.ayar;
}

// Günlük ödül sınırı: değişmedikçe bir kez okunur.
let odulAyar: { raw: string; ayar: OdulSinir | null } | null = null;
function odulSinirOf(env: Env): OdulSinir | null {
  const raw = env.ODUL_SINIR;
  if (!raw) return null;
  if (odulAyar?.raw !== raw) {
    odulAyar = { raw, ayar: odulSinirOku(raw) };
    if (!odulAyar.ayar) console.error('ODUL_SINIR okunamadı: sınır kapalı');
  }
  return odulAyar.ayar;
}

// Kopuk geçen oyunun ödül ayarı: değişmedikçe bir kez okunur.
let kopukAyar: { raw: string; ayar: KopukOdul | null } | null = null;
function kopukOdulOf(env: Env): KopukOdul | null {
  const raw = env.KOPUK_ODUL;
  if (!raw) return null;
  if (kopukAyar?.raw !== raw) {
    kopukAyar = { raw, ayar: kopukOdulOku(raw) };
    if (!kopukAyar.ayar) console.error('KOPUK_ODUL okunamadı: kural kapalı');
  }
  return kopukAyar.ayar;
}

// Hamle süresi ayarı: değişmedikçe bir kez okunur.
let hamleAyar: { raw: string; ayar: HamleSure | null } | null = null;
function hamleSureOf(env: Env): HamleSure | null {
  const raw = env.HAMLE_SURE;
  if (!raw) return null;
  if (hamleAyar?.raw !== raw) {
    hamleAyar = { raw, ayar: hamleSureOku(raw) };
    if (!hamleAyar.ayar) console.error('HAMLE_SURE okunamadı: süre aynı kalır');
  }
  return hamleAyar.ayar;
}

// Eşleşme kadrosu ayarı: değişmedikçe bir kez okunur.
let eslesmeAyar: { ek: string; kadro: string; seri?: string; ayar: EslesmeEk | null } | null = null;
function eslesmeOf(env: Env): EslesmeEk | null {
  const { ESLESME_EK: ek, ESLESME_KADRO: kadro, ESLESME_SERI: seri } = env;
  if (!ek || !kadro) return null;
  if (eslesmeAyar?.ek !== ek || eslesmeAyar.kadro !== kadro || eslesmeAyar.seri !== seri) {
    eslesmeAyar = { ek, kadro, seri, ayar: eslesmeEkOku(ek, kadro, seri) };
    if (!eslesmeAyar.ayar) console.error('ESLESME_EK / ESLESME_KADRO okunamadı: kapalı');
  }
  return eslesmeAyar.ayar;
}
const agSayac = { istek: new PencereSayaci(), baglanti: new PencereSayaci() };

/** Geri çevrilecek mi. Kayda yalnız tür düşer; adres ve değer yazılmaz. */
function sinirAsti(ayar: GenelSinir, tur: SinirTuru, r: SayimSonucu): boolean {
  if (r === 'ilk') console.warn(`genel sınır: ${tur}${ayar.izle ? ' (izleme)' : ''}`);
  return r !== 'gec' && !ayar.izle;
}

function agSinirda(req: Request, env: Env, tur: 'istek' | 'baglanti'): boolean {
  const ayar = sinirOf(env);
  const d = ayar?.[tur];
  return !!ayar && !!d && sinirAsti(ayar, tur, agSayac[tur].say(agAnahtari(clientIp(req)), d));
}

/** Yeni hesap: seyrek ve kalıcı kayıt açtığı için bütün Worker kopyalarında ortak sayılır (ağ nesnesinin belleği). */
async function hesapSinirda(req: Request, env: Env): Promise<boolean> {
  const ayar = sinirOf(env);
  const d = ayar?.hesap;
  if (!ayar || !d) return false;
  const r = await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(`ip:${agAnahtari(clientIp(req))}`)).genelSay(d.max, d.ms).catch((): SayimSonucu => 'gec');
  return sinirAsti(ayar, 'hesap', r);
}

/** Tek bağlantının ileti sayacı; sınırı aşan ileti okunmadan atılır, bağlantı açık kalır. */
class IletiSayaci {
  private s = new PencereSayaci();
  fazla(env: Env): boolean {
    const ayar = sinirOf(env);
    const d = ayar?.ileti;
    return !!ayar && !!d && sinirAsti(ayar, 'ileti', this.s.say('', d));
  }
}

const TOO_FAST: ApiResult = { status: 429, body: { error: 'Çok fazla deneme, biraz sonra yeniden dene.' } };
const AUTH_CLOSED: ApiResult = { status: 503, body: { error: 'Giriş sistemi henüz açık değil.' } };

/** Giriş sistemi uçları (yalnız `authOpFor` izin verirse çağrılır). */
async function authApi(req: Request, env: Env, url: URL, op: AuthOp, body: unknown): Promise<ApiResult> {
  const send = mailerFor(env) ?? (keepOpen(env) && isKeepOp(op) ? noMail : null);
  if (!env.AUTH_PEPPER || !send) return AUTH_CLOSED;
  const acc = (name: string) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName(name));
  const ip = acc(`ip:${req.headers.get('CF-Connecting-IP') ?? 'yerel'}`);
  const kind = authTryKind(op);
  const cfg = providerConfig(env);
  // sayaçlar bellekte (depoya yazmaz)
  if (kind && !(await ip.ipLimit(kind, AUTH_LIMITS.ip[kind].max, AUTH_LIMITS.ip[kind].ms))) return TOO_FAST;
  if (isPublicAuthOp(op)) {
    const penv: AuthPublicEnv = {
      pepper: env.AUTH_PEPPER,
      users: { lookup: (u) => acc(`user:${u}`).userLookup(), miss: (u) => acc(`user:${u}`).userMiss() },
      mails: { list: (k) => acc(`mail:${k}`).mailList(), hit: (k) => acc(`mail:${k}`).mailHit() },
      create: async () => {
        const { id, secret } = newAccountCredentials();
        await acc(id).create(id, secret);
        return { id, token: `${id}.${secret}` };
      },
      account: (id) => ({
        protect: (token, b) => acc(id).authOp('protect', id, parseToken(`Bearer ${token}`)!.secret, b),
        discard: () => acc(id).authDiscard(id),
        login: (u, b) => acc(id).authPublicOp('login', id, u, b),
        forgot: async (u) => void (await acc(id).authPublicOp('forgot', id, u, null)),
        reset: (u, b) => acc(id).authPublicOp('reset', id, u, b),
        userFor: (e) => acc(id).authUserFor(e),
      }),
      send,
      ...(cfg
        ? {
            ext: {
              ...extIndex(env),
              clientIds: webClientIds(cfg),
              validMs: NONCE_MS,
              nonce: () => newNonce(cfg.pepper, Date.now()),
              identify: (b) => identify(b, cfg),
              login: (id, who, b) => acc(id).authExtLogin(id, who, b),
              attach: (id, who) => acc(id).authExtAttach(id, who),
              moveInfo: (id, secret) => acc(id).authMoveInfo(secret),
              moveEnd: (id, secret, who, b) => acc(id).authMoveEnd(id, secret, who, b),
            },
          }
        : {}),
    };
    return authPublic(op, body, penv);
  }
  const tok = parseToken(req.headers.get('Authorization'));
  if (!tok) return { status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } };
  if (op === 'link') {
    // belge burada doğrulanır; hesap nesnesine yalnız sonucu gider
    const who = cfg ? await identify(body, cfg) : AUTH_CLOSED;
    if ('status' in who) return who;
    return acc(tok.id).authOp('link', tok.id, tok.secret, { password: (body as { password?: unknown }).password }, who);
  }
  return acc(tok.id).authOp(op as AuthTokenOp, tok.id, tok.secret, op === 'check' ? { username: url.searchParams.get('username') ?? '' } : body);
}

function allowedOrigins(env: Env): string[] {
  return (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

// Genel posta listesi: oyuncu sayısıyla değil açık Worker kopyası sayısıyla okunsun diye 5 dk bellekte.
const GENERAL_CACHE_MS = 5 * 60_000;
let generalCache: { at: number; data: GeneralData } | null = null;

const generalStub = (env: Env) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('posta:genel'));
/** Yapımcının gelen kutusu: tek nesne, her iş ayrı anahtarda. */
const kutuStub = (env: Env) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('destek:kutu'));
/** Günlük toplam sayaçlar: tek nesne, gün başına bir satır; yalnız sayılar. */
const sayacStub = (env: Env) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('sayac:gunluk'));

/** Okunamazsa eldeki eski kopya, o da yoksa null (profil yanıtı bu yüzden asla bozulmaz). */
async function generalCached(env: Env): Promise<GeneralData | null> {
  const now = Date.now();
  if (generalCache && now - generalCache.at < GENERAL_CACHE_MS) return generalCache.data;
  try {
    generalCache = { at: now, data: await generalStub(env).generalRead() };
  } catch {
    /* sonraki istek yeniden dener */
  }
  return generalCache?.data ?? null;
}

/** Hesap API'si: CORS, gövde sınırı, hesabın Durable Object'ine yönlendirme. */
async function accountApi(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname;
  const origin = req.headers.get('Origin') ?? '';
  const allowed = allowedOrigins(env);
  const okOrigin = !origin || !allowed.length || allowed.includes(origin);
  const cors: Record<string, string> = {
    'access-control-allow-origin': okOrigin && origin ? origin : allowed[0] ?? '*',
    'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
  const json = (r: ApiResult) => new Response(JSON.stringify(r.body), { status: r.status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (!okOrigin) return json({ status: 403, body: { error: 'origin not allowed' } });
  if (agSinirda(req, env, 'istek')) return json(TOO_FAST);

  let body: unknown = null;
  const friendsOp = friendsOpOf(req.method, path);
  const nameOp = nameOpOf(req.method, path);
  const ownerOp = ownerOpOf(req.method, path);
  const ownerRemove = isOwnerRemove(req.method, path);
  const ownerMail = ownerPostaOpOf(req.method, path);
  const postaOp = postaOpOf(req.method, path);
  const refOp = referralOpOf(req.method, path);
  // kapalı özelliğin yolu yoktur (aşağıda 404)
  const anyDestek = destekOpOf(req.method, path);
  const destekOp = anyDestek && (anyDestek === 'mesaj' ? env.DESTEK : env.BILDIR) === '1' ? anyDestek : null;
  const hazirOp = env.HAZIR_MESAJ === '1' ? hazirOpOf(req.method, path) : null;
  const parcaOp = parcaOf(env) ? parcaOpOf(req.method, path) : null;
  const ilkOp = ilkOf(env) ? ilkOpOf(req.method, path) : null;
  const kutuOp = boxCaps(env).length ? ownerKutuOpOf(req.method, path) : null;
  const passOp = passOpOf(req.method, path, !!ucretliAyarOf(env));
  const gizlilikOp = gizlilikAcik(env) && path === GIZLILIK_PATH && req.method === 'POST';
  const tasiOp = adresTasimaAcik(env) ? tasiOpOf(req.method, path) : null;
  const authOp = authOpFor(req, env, path);
  if (req.method === 'PUT' || (req.method === 'POST' && (path === '/v1/redeem' || path === '/v1/rooms' || friendsOp || nameOp || ownerOp || ownerRemove || ownerMail || postaOp || refOp || passOp || authOp || destekOp || kutuOp || hazirOp || parcaOp || ilkOp || gizlilikOp || tasiOp))) {
    const text = await req.text();
    if (text.length > MAX_PROFILE_BYTES + 1024) return json({ status: 413, body: { error: 'Profil çok büyük.' } });
    try {
      body = JSON.parse(text);
    } catch {
      return json({ status: 400, body: { error: 'Geçersiz JSON.' } });
    }
  }
  // kayıtlı hesabı silmek parola ister; misafir hesabın (eski istemcinin) isteği gövdesizdir
  if ((env.GIRIS === '1' || keepOpen(env)) && path === '/v1/account' && req.method === 'DELETE')
    body = await req.text().then((t) => (t && t.length < 1024 ? JSON.parse(t) : null)).catch(() => null);
  if (authOp) return json(await authApi(req, env, url, authOp, body));
  // yalnız yerel geliştirme: sahte posta kutusu
  if (env.GIRIS === '1' && env.DEV_MAIL === '1' && path === '/v1/dev/outbox' && req.method === 'GET')
    return json({ status: 200, body: { mails: await env.ACCOUNTS.get(env.ACCOUNTS.idFromName('dev:outbox')).outboxList(url.searchParams.get('to') ?? '') } });
  if (path === '/v1/account' && req.method === 'POST') {
    if (await hesapSinirda(req, env)) return json(TOO_FAST);
    const { id, secret } = newAccountCredentials();
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id)).create(id, secret));
  }
  // süren odaların listesi (hesap + şifre sunucuda doğrulanır): yalnız yapımcıya dolu. Test oyuncusunda boş döner,
  // çünkü istemci test araçlarının şifresini de bu yanıtla doğrular.
  if (path === '/v1/rooms' && req.method === 'POST') {
    const t = await testerPass(env, req.headers.get('Authorization'), (body as { pass?: unknown } | null)?.pass, clientIp(req));
    if (t.status !== 200) return json(t);
    if (!isOwnerToken(env, req.headers.get('Authorization'))) return json({ status: 200, body: { rooms: [] } });
    return json({ status: 200, body: { rooms: await env.MATCH.get(env.MATCH.idFromName('global')).listRooms() } });
  }
  // arkadaşlar (§54 K8): işlem, işlemi yapanın AccountDO'sunda; karşı hesaplara oradan RPC
  if (friendsOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    // §61 adla ekleme: IP başına saatte 60 deneme (toplu ad taramasına karşı; sayaç bellekte, depoya yazmaz)
    if (friendsOp === 'request' && typeof (body as { name?: unknown } | null)?.name === 'string') {
      const ip = req.headers.get('CF-Connecting-IP') ?? 'yerel';
      if (!(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(`ip:${ip}`)).ipHit(NAME_LIMITS.ipTriesPerHour)))
        return json({ status: 429, body: { error: 'Çok fazla ad denendi, biraz sonra yeniden dene.' } });
    }
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).friends(friendsOp, tok.id, tok.secret, body));
  }
  // oyun adı (§61): denetim (GET, ?name=) ve değiştirme (POST)
  if (nameOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    const b = nameOp === 'check' ? { name: url.searchParams.get('name') ?? '', free: url.searchParams.get('free') === '1', gift: url.searchParams.get('gift') === '1' } : body;
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).gameName(nameOp, tok.id, tok.secret, b));
  }
  // §61 Faz B: davet kaydı / ödül onayı. Ağ adresi saklanmaz: yalnız kısa özeti hesaba yazılır (ayda 2 sınırı)
  if (refOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    const ip = refOp === 'claim' ? await ipDigest(req.headers.get('CF-Connecting-IP')) : undefined;
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).referral(refOp, tok.id, tok.secret, body, ip));
  }
  // N23: ödül alma ve silme, hesabın kendi nesnesinde
  if (postaOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).posta(postaOp, tok.secret, body));
  }
  // N23: yapımcının genel mesajı. Kimlik OWNER_IDS'te değilse hesap nesnesine hiç gidilmez.
  if (ownerMail) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    if (!ownerIdsOf(env.OWNER_IDS).includes(tok.id)) return json({ status: 403, body: { error: 'Bunu yapma yetkin yok.' } });
    const r = await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).ownerPosta(ownerMail, tok.id, tok.secret, body);
    if (ownerMail !== 'list') generalCache = null; // öteki Worker kopyaları en geç 5 dk sonra görür
    return json(r);
  }
  // yapımcıya mesaj / bildirme. Ağ sayacı yalnız bellekte; adres hiçbir kayda yazılmaz.
  if (destekOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    if (!(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(`ip:${clientIp(req)}`)).ipLimit(`destek:${destekOp}`, DESTEK.ipSaat, 60 * 60_000))) return json(TOO_FAST);
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).destek(destekOp, tok.id, tok.secret, body));
  }
  if (parcaOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).parca(parcaOp, tok.secret, body));
  }
  if (ilkOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).ilkOdul(ilkOp, tok.id, tok.secret, body));
  }
  // arkadaşlar arası hazır mesajlar: gönderenin nesnesinde, alıcıya oradan RPC
  if (hazirOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).hazirMesaj(hazirOp, tok.id, tok.secret, body));
  }
  // yapımcının gelen kutusu. Kimlik OWNER_IDS'te değilse hesap nesnesine hiç gidilmez.
  if (kutuOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    if (!ownerIdsOf(env.OWNER_IDS).includes(tok.id)) return json({ status: 403, body: { error: 'Bunu yapma yetkin yok.' } });
    const q = url.searchParams;
    const b = kutuOp === 'list' ? { tur: q.get('tur'), durum: q.get('durum'), sonra: q.get('sonra') } : body;
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).ownerKutu(kutuOp, tok.id, tok.secret, b));
  }
  // N40: yapımcı hesap siler. Kimlik OWNER_IDS'te değilse hesap nesnesine hiç gidilmez.
  if (ownerRemove) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    if (!ownerIdsOf(env.OWNER_IDS).includes(tok.id)) return json({ status: 403, body: { error: 'Bunu yapma yetkin yok.' } });
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).ownerAccountRemove(tok.id, tok.secret, body));
  }
  // günlük sayaçlar: yalnız okuma. Kimlik OWNER_IDS'te değilse hesap nesnesine hiç gidilmez.
  if (sayacAcik(env) && path === SAYAC_PATH && req.method === 'GET') {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    if (!ownerIdsOf(env.OWNER_IDS).includes(tok.id)) return json({ status: 403, body: { error: 'Bunu yapma yetkin yok.' } });
    return json(await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).ownerSayac(tok.id, tok.secret));
  }
  // K10: yalnız sahibe test oyuncusu listesi. Kimlik OWNER_IDS'te değilse hesap nesnesine hiç gidilmez.
  if (ownerOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    const owners = ownerIdsOf(env.OWNER_IDS);
    if (!owners.includes(tok.id)) return json({ status: 403, body: { error: 'Bunu yapma yetkin yok.' } });
    const own = env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id));
    if (ownerOp === 'testers') return json(await own.ownerTesters(tok.id, tok.secret, url.searchParams.get('seen') === '1'));
    return json(await own.ownerTesterAction(ownerOp, tok.id, tok.secret, body));
  }
  if (tasiOp) {
    const at = (id: string) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id));
    if (tasiOp === 'bas') {
      const tok = parseToken(req.headers.get('Authorization'));
      if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
      return json((await at(tok.id).tasiBas(tok.id, tok.secret)) as ApiResult);
    }
    if (!(await at(`ip:${req.headers.get('CF-Connecting-IP') ?? 'yerel'}`).ipLimit('ext', AUTH_LIMITS.ip.ext.max, AUTH_LIMITS.ip.ext.ms))) return json(TOO_FAST);
    const kod = tasiKodu(body);
    // okunamayan kod, süresi dolmuş kodla aynı yanıtı alır
    return json((await at(kod?.id ?? 'tasi:yok').tasiSon(tasiOp, kod?.id ?? '', kod?.secret ?? '', body)) as ApiResult);
  }
  if (gizlilikOp) {
    const tok = parseToken(req.headers.get('Authorization'));
    if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
    return json((await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).gizlilikOp(tok.secret, body)) as ApiResult);
  }
  const isProfile = path === '/v1/profile' && (req.method === 'GET' || req.method === 'PUT');
  const isDelete = path === '/v1/account' && req.method === 'DELETE';
  const isRedeem = path === '/v1/redeem' && req.method === 'POST';
  if (!isProfile && !isDelete && !isRedeem && !passOp) return json({ status: 404, body: { error: 'Bulunamadı.' } });
  const tok = parseToken(req.headers.get('Authorization'));
  if (!tok) return json({ status: 401, body: { error: 'Hesabın okunamadı, oyunu kapatıp yeniden aç.' } });
  const stub = env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id));
  // posta kutusunu bilen istemci sürümünü yazar; parametresiz istek (eski istemci) eskisi gibi yanıtlanır
  const posta = isProfile && req.method === 'GET' ? postaVersion(url.searchParams.get('posta')) : null;
  if (posta !== null) body = { posta: 1, ...(url.searchParams.get('parca') === '1' ? { parca: 1 } : {}) };
  if (isRedeem) return json(await limitedTry(testTries(env), 'kod', clientIp(req), async () => (await stub.request('redeem', tok.secret, body, tok.id)) as ApiResult));
  const r = (await stub.request(passOp ?? (isDelete ? 'delete' : req.method === 'GET' ? 'get' : 'put'), tok.secret, body, tok.id)) as ApiResult;
  if (posta !== null && r.status === 200) r.body = { ...(r.body as object), ...generalFor(await generalCached(env), posta, Date.now()) };
  // istemci giriş sisteminin açık olduğunu buradan öğrenir (kapalıyken alan hiç gitmez)
  if (isProfile && r.status === 200) {
    r.body = { ...withGuest(r.body as object, guestLimit(env)), ...sureliField(sureliAyarOf(env), Date.now()) };
    if (loginOpen(env)) r.body = { ...(r.body as object), login: true };
    const on = providersOn(providerConfig(env));
    if (on.length) r.body = { ...(r.body as object), loginWith: on };
  }
  // §64: kendi ekranındaki yapımcı işareti — anahtar doğrulandıysa (200) ve kimlik OWNER_IDS'teyse
  if (isProfile && req.method === 'GET' && r.status === 200 && ownerIdsOf(env.OWNER_IDS).includes(tok.id)) return json({ ...r, body: { ...(r.body as object), owner: true } });
  return json(r);
}

const clientIp = (req: Request) => req.headers.get('CF-Connecting-IP') ?? 'yerel';
const testSecrets = (env: Env): TestSecrets => ({ code: env.TEST_KODU, pass: env.TEST_SIFRESI });

/** Test girişinin ağ başına ve genel deneme sayaçları (AccountDO: `ip:<adres>` bellekte, `test:sinir` depoda). */
function testTries(env: Env): TryCounter {
  const at = (name: string) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName(name));
  return {
    take: async (kind, ip) => {
      if (!(await at(`ip:${ip}`).testTake(kind, 'ip'))) return false;
      if (await at('test:sinir').testTake(kind, 'all')) return true;
      await at(`ip:${ip}`).testGive(kind, 'ip');
      return false;
    },
    give: async (kind, ip) => void (await Promise.all([at(`ip:${ip}`).testGive(kind, 'ip'), at('test:sinir').testGive(kind, 'all')])),
  };
}

/** Anahtarın hesabı yapımcı mı. Yalnız kimliğe bakar: anahtarın doğruluğu ayrıca denetlenmiş olmalı. */
const isOwnerToken = (env: Env, auth: string | null) => ownerIdsOf(env.OWNER_IDS).includes(parseToken(auth)?.id ?? '');

/** Test araçları şifresi: hesap test oyuncusu olmalı, şifreyi ve hesap başına sınırı AccountDO denetler. 200: tamam. */
async function testerPass(env: Env, auth: string | null, pass: unknown, ip: string): Promise<ApiResult> {
  const tok = parseToken(auth);
  if (!tok || !(await accountFacts(env, auth))?.tester) return { status: 403, body: { error: 'Bunu yapma yetkin yok.' } };
  return limitedTry(testTries(env), 'sifre', ip, async () => (await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).request('testerPass', tok.secret, { pass })) as ApiResult);
}

/**
 * Hesap anahtarı doğrulanırsa odaya giden bilgiler (§64 R1): test oyuncusu mu, oyunun yapımcısı mı
 * (OWNER_IDS), kayıtlı oyun adı. Anahtar tutmazsa null.
 */
async function accountFacts(env: Env, auth: string | null): Promise<{ tester: boolean; owner: boolean; name: string | null; id: string; registered: boolean; masa?: MasaView; guestGames?: number; ciftOkey?: number; ciftOkeyMor?: number; ucretli?: string[]; ifade?: string[]; yuz?: string[]; seri?: SeriView } | null> {
  const tok = parseToken(auth);
  if (!tok) return null;
  const r = (await env.ACCOUNTS.get(env.ACCOUNTS.idFromName(tok.id)).request('tester', tok.secret, null)) as ApiResult;
  if (r.status !== 200) return null;
  const b = r.body as { tester?: boolean; name?: string; registered?: boolean; masa?: MasaView; guestGames?: number; ciftOkey?: number; ciftOkeyMor?: number; ucretli?: string[]; ifade?: string[]; yuz?: string[]; seri?: SeriView };
  return { tester: !!b.tester, owner: ownerIdsOf(env.OWNER_IDS).includes(tok.id), name: typeof b.name === 'string' ? b.name : null, id: tok.id, registered: !!b.registered, masa: b.masa, guestGames: b.guestGames, ciftOkey: b.ciftOkey, ciftOkeyMor: b.ciftOkeyMor, ucretli: b.ucretli, ifade: b.ifade, yuz: b.yuz, seri: b.seri };
}

function newCode(): string {
  const b = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
}

/** `GET /v1/surum`: derleme kodu + protokol yetenekleri. Köken denetimi yok, gizli bilgi yok, önbelleğe alınmaz. */
export function versionResponse(caps: readonly string[] = []): Response {
  return new Response(JSON.stringify(versionInfo(DERLEME, caps)), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'no-store' },
  });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    // Sürüm (yetkisiz, yalnız okuma): yayından sonra canlı sunucunun hangi commit'i ve protokolü taşıdığı görülür.
    if (url.pathname === VERSION_PATH && req.method === 'GET') return versionResponse([...loginCaps(env), ...boxCaps(env), ...(env.HAZIR_MESAJ === '1' ? [CAP_HAZIR] : []), ...(adresTasimaAcik(env) ? [CAP_TASI] : []), ...parcaCaps(parcaOf(env)), ...ucretliCaps(ucretliAyarOf(env)), ...ilkCaps(ilkOf(env)), ...sureliCaps(sureliAyarOf(env))]);
    if (url.pathname.startsWith('/v1/')) return accountApi(req, env, url);
    // K30: AdMob SSV geri çağrısı (iskelet; ADMOB_SSV=on olmadıkça 404, ödül yazma bağlı değil)
    if (url.pathname === '/ssv/admob') return handleAdmobSsv(req, env);
    if (req.headers.get('Upgrade') !== 'websocket') {
      return new Response('kut-server ok (cloudflare)\n', { headers: { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*' } });
    }
    const allowed = allowedOrigins(env);
    const origin = req.headers.get('Origin') ?? '';
    if (allowed.length && !allowed.includes(origin)) return new Response('origin not allowed', { status: 403 });
    if (agSinirda(req, env, 'baglanti')) return new Response('too many requests', { status: 429 });

    if (url.pathname === '/mm') return env.MATCH.get(env.MATCH.idFromName('global')).fetch(req);
    if (url.pathname === '/presence') return env.PRESENCE.get(env.PRESENCE.idFromName('global')).fetch(req);
    const code = url.searchParams.get('new') ? newCode() : normalizeCode(url.searchParams.get('code') ?? '');
    if (code.length !== CODE_LENGTH) return new Response('bad room code', { status: 400 });
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    const fwd = new Request(req, { headers: new Headers(req.headers) });
    fwd.headers.set('x-room-code', code);
    return stub.fetch(fwd);
  },
};

class SocketClient implements Client {
  constructor(
    readonly ws: WebSocket,
    readonly ip = '',
  ) {}
  send(msg: ServerMsg) {
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {
      /* kapanmış */
    }
  }
  close() {
    try {
      this.ws.close(1000, KAPANIS_TASINDI);
    } catch {
      /* zaten kapalı */
    }
  }
}

const MAX_MSG = 8 * 1024;

/** Odanın deposundaki tek anahtar (RoomSnapshot). */
const ROOM_KEY = 'room';

/** Oyuncunun kapattığı bağlantı sunucudan da kapatılır; yoksa oyuncunun tarafında "kapanıyor" durumunda kalır. */
function answerClose(ws: WebSocket) {
  try {
    ws.close(1000, 'bye');
  } catch {
    /* zaten kapalı */
  }
}

/**
 * Bir oda. WebSocket'ler açık kaldıkça bellekte yaşar. Kayıt noktalarında (sıra değişimi, el sonu,
 * lobi değişikliği…; bkz. Room.onPersist) deposuna yazılır; her yayında Durable Object yeniden
 * başlar, istemcinin yeniden bağlanması onu uyandırır ve oda kayıttan aynen kurulur. Zamanlayıcılar
 * kayıttaki mutlak anlardan yeniden kurulduğu için alarm kullanılmaz (her setAlarm bir yazmadır).
 * Oyun bitip herkes ayrılınca ya da lobide kimse kalmayınca kayıt silinir.
 */
export class RoomDO extends DurableObject<Env> {
  private room: Room | null = null;
  private code = '';

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      const raw = await ctx.storage.get(ROOM_KEY);
      if (raw === undefined) return;
      const room = Room.restore(raw, DEFAULT_TIMING, () => this.unlist(), Date.now(), true);
      if (!room) {
        // bilinmeyen sürüm / eski / bozuk kayıt: güvenle atılır
        await ctx.storage.delete(ROOM_KEY);
        return;
      }
      this.code = room.code;
      // oda listesine, oyuncular yeniden bağlandıkça (lobi yayınıyla) kendiliğinden yeniden yazılır
      this.room = this.wire(room);
    });
  }

  /** Maç bulma bu odayı maç odası olarak hazırlar; oyuncuların biletlerini döner. */
  async prepareMatch(code: string, players: RoomPlayer[], pref: MatchPref = 'short', table: MasaId = 'caylak', tempo?: KadroTempo): Promise<string[]> {
    if (this.room && (this.room.humans > 0 || this.room.game)) throw new Error('oda dolu');
    this.code = code;
    this.room?.dispose();
    this.room = this.wire(
      new Room(code, 'solo', 'classic', DEFAULT_TIMING, () => this.unlist()),
    );
    const o = prefGameOptions(pref);
    return this.room.prepareMatch(players, o.length, MATCH_JOIN_MS, o.fixedOrder, tableFee(table), table, tempo);
  }

  async fetch(req: Request): Promise<Response> {
    this.code = req.headers.get('x-room-code') ?? this.code;
    const pair = new WebSocketPair();
    const [clientSide, serverSide] = Object.values(pair) as [WebSocket, WebSocket];
    serverSide.accept();
    const client = new SocketClient(serverSide, clientIp(req));
    let closed = false;
    // misafir sınırı kayıt şartının yerine geçer: arkadaş odası serbest, maç odasına zaten biletle girilir
    const gate = loginOpen(this.env) && !guestLimit(this.env)
      ? new LoginGate<ClientMsg>(
          (t) => isRegisteredToken(this.env, t),
          () => !closed,
          (m) => this.onMessage(client, m),
          () => client.send({ t: 'error', message: NEED_ACCOUNT, fatal: true, reason: 'kayit' }),
        )
      : null;
    const sayac = new IletiSayaci();
    serverSide.addEventListener('message', (e) => {
      if (sayac.fazla(this.env)) return;
      const data = typeof e.data === 'string' ? e.data : '';
      if (!data || data.length > MAX_MSG) return;
      let msg: ClientMsg;
      try {
        msg = JSON.parse(data);
      } catch {
        return;
      }
      try {
        if (gate) void gate.receive(msg);
        else this.onMessage(client, msg);
      } catch (err) {
        console.error('mesaj hatası', err);
        client.send({ t: 'error', message: 'Sunucuda bir sorun oldu, biraz sonra yeniden dene.' });
      }
    });
    const gone = () => {
      closed = true;
      this.room?.disconnect(client);
    };
    serverSide.addEventListener('close', gone);
    serverSide.addEventListener('close', () => answerClose(serverSide));
    serverSide.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: clientSide });
  }

  /**
   * Oda listesi (test oyuncuları, §28 A): bekleme aşamasında, lobi değişince ve her el değişiminde
   * kaydol; bağlı kimse kalmayınca düş.
   */
  private wire(room: Room): Room {
    room.onUpdate = (r) => {
      const sm = r.connected > 0 ? r.summary() : null;
      const mm = this.env.MATCH.get(this.env.MATCH.idFromName('global'));
      void (sm ? mm.listRoom(sm) : mm.unlistRoom(r.code)).catch(() => {});
    };
    // kalıcılık: bu odanın kaydı tek anahtarda (eski / değiştirilmiş oda nesneleri yazamaz)
    room.onPersist = (r, snap) => {
      if (this.room !== r) return;
      const st = this.ctx.storage;
      void (snap ? st.put(ROOM_KEY, snap) : st.delete(ROOM_KEY)).catch((err) => console.error('oda kaydı yazılamadı', err));
    };
    // §61 Faz B: oyun bitti → koltuktaki doğrulanmış hesapların online oyun sayacı (en çok 4 alt istek)
    // §72 B: aynı çağrıyla oyun özeti (pass puanı; aynı yazma)
    room.onGuestGame = (accts, game) => {
      for (const id of accts) {
        const send = () => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(id)).guestGame(game);
        void send().catch(send).catch(() => {});
      }
    };
    if (sayacAcik(this.env)) room.onGiris = (tur) => this.ctx.waitUntil(sayacStub(this.env).sayacArt([[trDayNum(Date.now()), tur]]).catch(() => {}));
    room.onGiftCharge = (acct, key, kp) => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(acct)).giftSpend(key, kp);
    const parca = parcaOf(this.env);
    room.ucretliDenetim = !!ucretliAyarOf(this.env);
    if (parca && parca.mod !== 'dur') room.onKutu = (acct, oyun) => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(acct)).oyunKutusu(oyun);
    if (this.env.BILDIR === '1')
      room.onReport = async (from, target, neden, oda) => {
        const hak = await this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(from)).bildirHak();
        if (hak === 'ok' && target) await kutuStub(this.env).kutuBildir({ from, ...target, neden, oda });
        return hak;
      };
    room.kopukOdul = kopukOdulOf(this.env);
    room.hamleSure = hamleSureOf(this.env);
    room.adsizSoru = this.env.ADSIZ_SORU === '1';
    if (odulSinirOf(this.env)) room.onOdulKalan = (acct) => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(acct)).odulKalan();
    if (kpDefterAcik(this.env))
      room.onKp = (acct, x) => {
        const yaz = () => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(acct)).kpOyun(x);
        this.ctx.waitUntil(yaz().catch(yaz).catch(() => {})); // kimlikli: ikinci kez yazılmaz
      };
    if (oyunSayiAcik(this.env))
      room.onSayi = (acct, x) => {
        const yaz = () => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(acct)).sayiCikis(x);
        this.ctx.waitUntil(yaz().catch(yaz).catch(() => {})); // kimlikli: ikinci kez sayılmaz
      };
    room.onSeri = (acct, x) => {
      const yaz = () => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(acct)).seriYarim(x);
      this.ctx.waitUntil(yaz().catch(yaz).catch(() => {})); // kimlikli: ikinci kez sayılmaz
    };
    room.onGameOver = (results) => {
      for (const { id, ...game } of results) {
        const send = () => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(id)).gameDone(id, game);
        // okey ödülü, masa sayacı ya da ödül sınırı varsa bildirim kimliklidir: ulaşmadıysa bir kez daha denenir, ikinci kez sayılmaz
        void send().catch(() => (game.mail || game.masa || game.odul || game.seri || game.sayi ? send() : undefined)).catch(() => {});
      }
    };
    return room;
  }

  private unlist() {
    if (this.code) void this.env.MATCH.get(this.env.MATCH.idFromName('global')).unlistRoom(this.code, this.room?.finished ?? true).catch(() => {});
  }

  /** Süren oyunu izleme: yalnız yapımcı hesabı, test şifresiyle. */
  private async spectate(client: SocketClient, msg: { token?: unknown; pass?: unknown; caps?: unknown }) {
    const auth = `Bearer ${String(msg.token ?? '')}`;
    const t = await testerPass(this.env, auth, msg.pass, client.ip).catch(() => null);
    if (t?.status === 200 && !isOwnerToken(this.env, auth)) return client.send({ t: 'error', message: 'Bunu yapma yetkin yok.', fatal: true });
    if (t?.status !== 200) return client.send({ t: 'error', message: t?.status === 429 ? String((t.body as { error?: unknown }).error) : 'Bunu yapma yetkin yok.', fatal: true });
    if (!this.room) return client.send({ t: 'error', message: 'Oda bulunamadı.', fatal: true });
    const err = this.room.spectate(client, msg.caps);
    if (err) client.send({ t: 'error', message: err, fatal: true });
  }

  /**
   * Hesap doğrulama (şifresiz, yalnız AccountDO; §28 B3, §64 R1): anahtar tutarsa odaya test oyuncusu,
   * yapımcı ve kayıtlı ad bildirilir. Mesaj adı eski istemcilerle aynı kalır (`tester`).
   */
  private async markTester(client: SocketClient, msg: { token?: unknown }) {
    if (typeof msg.token !== 'string' || !msg.token) return;
    const facts = await accountFacts(this.env, `Bearer ${msg.token}`).catch(() => null);
    if (facts) this.room?.markAccount(client, facts);
  }

  private onMessage(client: SocketClient, msg: ClientMsg) {
    if (msg.t !== 'oyunSor' && msg.t !== 'ping') this.room?.uyandir();
    switch (msg.t) {
      case 'oyunSor':
        client.send({ t: 'oyunDurumu', ...(this.room?.oyunDurumu(msg.token) ?? { durum: 'yok' }) });
        return;
      case 'spectate':
        void this.spectate(client, msg);
        return;
      case 'tester':
        void this.markTester(client, msg);
        return;
      case 'ping':
        client.send({ t: 'pong' });
        return;
      case 'create': {
        if (this.room && this.room.humans > 0) {
          // çok nadir: üretilen kod dolu bir odaya denk geldi
          client.send({ t: 'error', message: 'Oda kurulamadı, yeniden dene.', fatal: true });
          return;
        }
        const cr = roomCreateRules(msg);
        if ('error' in cr) return client.send({ t: 'error', message: cr.error, fatal: true });
        this.room?.dispose();
        // herkes çıkınca Durable Object kendiliğinden uyur; kayıt (varsa) yeni odanınkiyle değişir
        this.room = this.wire(
          new Room(this.code, msg.mode === 'team' ? 'team' : 'solo', msg.ruleOrder === 'random' ? 'random' : 'classic', DEFAULT_TIMING, () => this.unlist()),
        );
        this.room.customs = cr.customs;
        this.room.rules = cr.rules;
        if (this.room.rules) this.room.ruleOrder = 'classic';
        this.room.join(client, msg.name, msg);
        return;
      }
      case 'join': {
        if (!this.room) return client.send({ t: 'error', message: noRoomText(msg.ticket), fatal: true });
        const r = this.room.join(client, msg.name, msg, typeof msg.ticket === 'string' ? msg.ticket : undefined);
        if (typeof r === 'string') client.send({ t: 'error', message: r, fatal: true });
        return;
      }
      case 'rejoin': {
        const seat = this.room?.rejoin(client, String(msg.token ?? ''), msg.caps);
        if (typeof seat === 'string') client.send({ t: 'error', message: seat, fatal: true });
        else if (seat === null || seat === undefined) client.send({ t: 'error', message: 'Oda bulunamadı ya da süresi doldu.', fatal: true });
        return;
      }
      default:
        this.room?.handle(client, msg);
    }
  }
}

/** Dış kimlik dizininde ödül izi: alan hesap (silindiyse boş) ve izin silineceği an. */
type ExtOdul = { h: string; until: number };

/**
 * Bir oyuncu hesabı: profilin bulut yedeği. Her hesap kendi Durable Object'idir (kimliğe göre),
 * bu yüzden aynı hesaba gelen istekler sırayla işlenir ve kayıtlar birbirini ezmez.
 */
export class AccountDO extends DurableObject<Env> {
  /** Silinen hesabın henüz haber verilemeyen karşı hesapları (wipe ile birlikte yazılır). */
  private kalan: SilmeKalan | null = null;

  private store(): AccountStore {
    const st = this.ctx.storage;
    return {
      load: async () => (await st.get<AccountRecord>('account')) ?? null,
      save: async (r) => st.put('account', r),
      wipe: async () => {
        const kalan = this.kalan;
        this.kalan = null;
        await st.deleteAlarm();
        await st.deleteAll();
        // hesap kaydı gitti; yalnız haber listesi, alarm onu bitirene kadar kalır
        if (kalan) {
          await st.put('silme', kalan);
          await st.setAlarm(Date.now() + 500);
        }
      },
    };
  }

  async create(id: string, secret: string): Promise<ApiResult> {
    const r = await createAccount(this.store(), id, secret);
    if (r.status === 201) this.say(() => sayacYeni(this.store()));
    return r;
  }

  /** Günlük sayaç: asıl iş bittikten sonra, yanıtı bekletmeden; hatası oyuncuya yansımaz. Ayar kapalıyken hiçbir şey yapmaz. */
  private say(is: () => Promise<SayacArtis[]>): void {
    if (!sayacAcik(this.env)) return;
    this.ctx.waitUntil(
      is()
        .then((art) => (art.length ? sayacStub(this.env).sayacArt(art) : undefined))
        .catch(() => {}),
    );
  }

  // Yalnız `sayac:gunluk` nesnesi: `g:<gün>` → o günün sayıları.
  private sayacDepo(): SayacDeposu {
    const st = this.ctx.storage;
    return {
      get: async (gun) => (await st.get<SayacGun>(`g:${gun}`)) ?? null,
      put: async (gun, satir) => st.put(`g:${gun}`, satir),
      all: async () => [...(await st.list<SayacGun>({ prefix: 'g:' }))].map(([k, v]): [number, SayacGun] => [Number(k.slice(2)), v]),
    };
  }

  /** Yalnız Worker içinden (hesap ve oda nesneleri). */
  async sayacArt(art: SayacArtis[]): Promise<void> {
    await sayacEkle(this.sayacDepo(), art);
  }

  async sayacOku(): Promise<{ gun: number; satir: SayacGun }[]> {
    return (await this.sayacDepo().all()).map(([gun, satir]) => ({ gun, satir }));
  }

  /** Yapımcı tarafı: yetki burada, sayılar `sayac:gunluk` nesnesinde. */
  async ownerSayac(id: string, secret: string): Promise<ApiResult> {
    return ownerSayac(this.store(), id, secret, ownerIdsOf(this.env.OWNER_IDS), secretMatches, async () => (await sayacStub(this.env).sayacOku()).map((x): [number, SayacGun] => [x.gun, x.satir]));
  }

  /**
   * `id`: jetondaki kimlik (bu nesne o kimlikle adlandırıldı); silmede arkadaşlara haber, profil
   * yazımında ad eşitlemesi (§61) için. Eski çağrılarda yok.
   */
  async request(op: AccountOp, secret: string, body: unknown, id?: string): Promise<ApiResult> {
    const aenv = this.authEnv();
    if (op === 'delete') {
      const rec = await this.store().load();
      const stop = rec && (await secretMatches(rec, secret)) ? await deleteAllowed(rec, body, aenv) : null;
      if (stop) return stop;
    }
    const izle = op === 'put' && sayacAcik(this.env) ? yazimIzle(this.store()) : null;
    const r = await accountRequest(
      izle?.store ?? this.store(),
      op,
      secret,
      body,
      Date.now(),
      id
        ? async (rec) => {
            await dropTesterDir(rec, id, this.testers()).catch(() => {});
            await dropRevoked(rec, id, this.revoked()).catch(() => {});
            await dropNameAudit(rec, id, this.audits()).catch(() => {});
            await kutuStub(this.env).kutuForget(id).catch(() => {});
            this.kalan = await socialCleanup(rec, id, this.social());
            if (aenv) await authCleanup(rec, id, aenv);
          }
        : undefined,
      id ? (b) => syncName(this.store(), id, this.social(), b) : undefined,
      testSecrets(this.env),
      parcaOf(this.env),
      ucretliAyarOf(this.env),
      ilkOf(this.env),
      kpDefterAcik(this.env),
    );
    // K10 dizini: test kodu kabulünde hemen; profil yazımında ad değiştiyse ya da saatte bir
    if (id && r.status === 200 && (op === 'put' || op === 'redeem')) {
      const rb = r.body as { reward?: { tester?: boolean }; already?: boolean };
      const joined = op === 'redeem' && !!rb.reward?.tester && !rb.already;
      if (op === 'put' || joined) await syncTesterDir(this.store(), id, this.testers(), Date.now(), joined).catch(() => false);
    }
    // hareketsiz misafir hesap: son açılış ve ilk denetim anı (günde en çok bir yazma)
    if (id && (op === 'get' || op === 'put') && r.status === 200 && (await hesapGoruldu(this.store(), id).catch(() => false))) await this.alarmAt(Date.now() + HAREKETSIZ.denetMs);
    // eski sürümün Google'dan alıp yazdığı e-posta adresi silinir (bir kez yazar)
    if (id && op === 'get' && r.status === 200 && aenv) await dropExtMail(this.store(), id, aenv).catch(() => false);
    // §64 kuru sayım: profil okununca kayıtlı ad süzgece takılıyor mu (yazım yalnız durum değişince)
    if (id && op === 'get' && r.status === 200) await syncNameAudit(this.store(), id, this.audits(), ownerIdsOf(this.env.OWNER_IDS).includes(id)).catch(() => false);
    if (id && (op === 'get' || op === 'put') && r.status === 200) this.say(() => sayacGeldi(this.store(), id, ownerIdsOf(this.env.OWNER_IDS), izle?.yazim()));
    if (gizlilikAcik(this.env) && (op === 'get' || op === 'put') && r.status === 200) return { ...r, body: { ...(r.body as object), ...gizlilikView(await this.store().load()) } };
    return r;
  }

  /** Gizlilik bilgilendirmesi görüldü (onay değildir): metin sürümü ve zaman. */
  async gizlilikOp(secret: string, body: unknown): Promise<ApiResult> {
    return gizlilikRequest(this.store(), secret, body, secretMatches);
  }

  /** §64 kuru sayım dizini: tek MatchmakerDO('global') deposunda `nameaudit:<id>`. */
  private audits(): NameAuditDir {
    const mm = () => this.env.MATCH.get(this.env.MATCH.idFromName('global'));
    return {
      put: (e) => mm().auditPut(e),
      remove: (id) => mm().auditRemove(id),
      list: () => mm().auditList(),
    };
  }

  /** Test oyuncusu dizini: tek MatchmakerDO('global') deposunda `tester:<id>` (K10). */
  private testers(): TesterDir {
    const mm = () => this.env.MATCH.get(this.env.MATCH.idFromName('global'));
    return {
      upsert: (u, now) => mm().testerUpsert(u, now),
      remove: (id) => mm().testerRemove(id),
      list: () => mm().testerList(),
    };
  }

  /** §65 "Kaldırılanlar": tek MatchmakerDO('global') deposunda `revoked:<id>`. */
  private revoked(): RevokedDir {
    const mm = () => this.env.MATCH.get(this.env.MATCH.idFromName('global'));
    return {
      put: (e) => mm().revokedPut(e),
      remove: (id) => mm().revokedRemove(id),
      list: () => mm().revokedList(),
    };
  }

  /** Sahibin test oyuncusu listesi (K10). OWNER_IDS burada da denetlenir. */
  async ownerTesters(id: string, secret: string, seen: boolean): Promise<ApiResult> {
    const owners = ownerIdsOf(this.env.OWNER_IDS);
    return ownerRequest(this.store(), id, secret, owners, this.testers(), seen, Date.now(), async () => nameAuditRows(await this.audits().list(), owners), this.revoked());
  }

  /** §65 yapımcı tarafı: yetki + ref burada (sahibin nesnesi); hedef hesabın nesnesi işi yapar. */
  async ownerTesterAction(action: TesterAction, id: string, secret: string, body: unknown): Promise<ApiResult> {
    return ownerTesterAction(this.store(), id, secret, ownerIdsOf(this.env.OWNER_IDS), this.testers(), this.revoked(), action, body, (target) =>
      this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(target)).testerRevoke(action, target),
    );
  }

  /** N40 yapımcı tarafı: yetki, ad eşleşmesi, önizleme / onay burada; hedef hesabın nesnesi siler. */
  async ownerAccountRemove(id: string, secret: string, body: unknown): Promise<ApiResult> {
    const acc = (name: string) => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(name));
    return ownerAccountRemove(this.store(), id, secret, body, {
      ownerIds: ownerIdsOf(this.env.OWNER_IDS),
      lookup: (key) => acc(`name:${key}`).nameLookup(),
      peek: (target) => acc(target).ownerPeek(target),
      wipe: (target) => acc(target).ownerWipe(target),
      dropName: (key, target) => acc(`name:${key}`).nameDrop(target),
    });
  }

  /** N23: ödül alma / ödüllü mesajı silme (genel mesaj, tek kayıttan doğrulanır). */
  async posta(op: 'al' | 'sil', secret: string, body: unknown): Promise<ApiResult> {
    if (op === 'sil') return postaDrop(this.store(), secret, body, { generals: async () => (await generalStub(this.env).generalRead()).list });
    return postaTake(this.store(), secret, body, { general: (mid) => generalStub(this.env).generalFind(mid), parca: parcaOf(this.env) });
  }

  /** N23 yapımcı tarafı: yetki ve işlem kaydı burada, genel kayıt `posta:genel` nesnesinde. */
  async ownerPosta(op: OwnerPostaOp, id: string, secret: string, body: unknown): Promise<ApiResult> {
    const g = generalStub(this.env);
    return ownerPosta(this.store(), id, secret, ownerIdsOf(this.env.OWNER_IDS), op, body, {
      list: () => g.generalRead(),
      create: (input) => g.generalCreate(input),
      off: (mid) => g.generalOff(mid),
    });
  }

  // ---------------------------------------------------------------- yapımcının gelen kutusu (core/destek.ts)

  /** Oyuncu tarafı: yapımcıya mesaj ya da arkadaş listesinden bildirme. */
  async destek(op: DestekOp, id: string, secret: string, body: unknown): Promise<ApiResult> {
    if (op === 'mesaj') return destekGonder(this.store(), id, secret, body, (is) => kutuStub(this.env).kutuMesaj(is));
    return bildirArkadas(this.store(), id, secret, body, (g) => kutuStub(this.env).kutuBildir(g));
  }

  /** Odadan bildirme: kimliği oda doğruladı; yalnız hak düşer. */
  async bildirHak(): Promise<BildirHak> {
    return bildirHak(this.store());
  }

  /** Yapımcı tarafı: yetki ve işlem kaydı burada, işler `destek:kutu` nesnesinde, uyarı ve ad hedef hesapta. */
  async ownerKutu(op: OwnerKutuOp, id: string, secret: string, body: unknown): Promise<ApiResult> {
    const acc = (name: string) => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(name));
    const kutu = kutuStub(this.env);
    return ownerKutu(this.store(), id, secret, op, body, {
      ownerIds: ownerIdsOf(this.env.OWNER_IDS),
      list: (f) => kutu.kutuList(f),
      get: (ref) => kutu.kutuGet(ref),
      isle: (ref, x) => kutu.kutuIsle(ref, x),
      forget: (a) => kutu.kutuForget(a),
      peek: (a, sayilar) => acc(a).kutuPeek(sayilar),
      mail: (a, item) => acc(a).kutuMail(item),
      takeName: (a, key) => acc(a).kutuAd(a, key),
    });
  }

  // Hedef hesabın tarafı: yalnız Worker içinden, yapımcı nesnesi yetkiyi denetledikten sonra çağrılır.
  async kutuPeek(sayilar = false): Promise<{ name: string; sayi?: SayiView } | null> {
    return kutuPeek(this.store(), sayilar && oyunSayiAcik(this.env) && this.env.BILDIR === '1');
  }

  async kutuMail(item: { id: string; title: string; text: string }): Promise<boolean> {
    return kutuMail(this.store(), item);
  }

  async kutuAd(id: string, key: string): Promise<'ok' | 'gone' | 'changed'> {
    const r = await takeBackName(this.store(), id, this.social(), key);
    if (r === 'ok') await syncTesterDir(this.store(), id, this.testers()).catch(() => false);
    return r;
  }

  // Yalnız `destek:kutu` nesnesi: `is:<ref>` → iş. Süresi dolanları alarm siler.
  private kutu(): KutuStore {
    const st = this.ctx.storage;
    return {
      all: async () => [...(await st.list<IsRec>({ prefix: 'is:' })).values()],
      get: async (ref) => (await st.get<IsRec>(`is:${ref}`)) ?? null,
      put: async (is) => st.put(`is:${is.ref}`, is),
      // tek çağrıda en çok 128 anahtar silinir
      del: async (refs) => {
        for (let i = 0; i < refs.length; i += 100) await st.delete(refs.slice(i, i + 100).map((r) => `is:${r}`));
      },
    };
  }

  /** Alarm yoksa kurulur: hiçbir işin süresi bundan önce dolamaz. */
  private async kutuArm(): Promise<void> {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + Math.min(DESTEK.mesajMs, DESTEK.bildirimMs));
  }

  async kutuMesaj(is: MesajRec): Promise<boolean> {
    return kutuMesaj(this.kutu(), is);
  }

  async kutuBildir(g: BildirimGirdi): Promise<void> {
    await kutuBildir(this.kutu(), g);
    await this.kutuArm();
  }

  async kutuList(f: KutuFiltre): Promise<KutuSayfa> {
    return kutuList(this.kutu(), f);
  }

  async kutuGet(ref: string): Promise<IsRec | null> {
    return this.kutu().get(ref);
  }

  async kutuIsle(ref: string, x: KutuIslem): Promise<IsRec | null> {
    const is = await kutuIsle(this.kutu(), ref, x);
    if (is?.kapandi !== undefined) await this.kutuArm();
    return is;
  }

  async kutuForget(acct: string): Promise<void> {
    return kutuForget(this.kutu(), acct);
  }

  // Yalnız `posta:genel` nesnesi: bütün genel mesajlar tek kayıtta.
  async generalRead(): Promise<GeneralData> {
    return (await this.ctx.storage.get<GeneralData>('genel')) ?? emptyGeneral();
  }

  async generalFind(mid: string): Promise<GeneralMail | null> {
    return (await this.generalRead()).list.find((m) => m.id === mid) ?? null;
  }

  async generalCreate(input: unknown): Promise<ApiResult> {
    const now = Date.now();
    const cur = await this.generalRead();
    const r = createGeneral(cur, input, newGeneralId(now), now);
    if (r.data !== cur) await this.ctx.storage.put('genel', r.data);
    return r.result;
  }

  async generalOff(mid: unknown): Promise<ApiResult> {
    const cur = await this.generalRead();
    const r = offGeneral(cur, mid);
    if (r.data !== cur) await this.ctx.storage.put('genel', r.data);
    return r.result;
  }

  /** N40 hedef tarafı (özet): yalnız Worker içinden, yapımcı nesnesi yetkiyi denetledikten sonra çağrılır. */
  async ownerPeek(id: string): Promise<OwnerRemovePreview | null> {
    return ownerPeekOf(await this.store().load(), id);
  }

  /** N40 hedef tarafı (silme): kendi isteğiyle silmedeki temizliğin aynısı, sonra depo boşaltılır. */
  async ownerWipe(id: string): Promise<void> {
    return ownerWipe(this.store(), async (rec) => {
      await dropTesterDir(rec, id, this.testers()).catch(() => {});
      await dropRevoked(rec, id, this.revoked()).catch(() => {});
      await dropNameAudit(rec, id, this.audits()).catch(() => {});
      await kutuStub(this.env).kutuForget(id).catch(() => {});
      this.kalan = await socialCleanup(rec, id, this.social());
      const aenv = this.authEnv();
      if (aenv) await authCleanup(rec, id, aenv);
    });
  }

  /** §65 hedef tarafı: yalnız Worker içinden (sahip nesnesi yetkiyi denetledikten sonra) çağrılır. */
  async testerRevoke(action: TesterAction, id: string): Promise<ApiResult> {
    return revokeTester(this.store(), id, action, this.testers(), this.revoked());
  }

  // ---------------------------------------------------------------- giriş sistemi

  private authEnv(): AuthEnv | null {
    const keep = keepOpen(this.env);
    const send = mailerFor(this.env) ?? (keep ? noMail : null);
    if ((this.env.GIRIS !== '1' && !keep) || !this.env.AUTH_PEPPER || !send) return null;
    const acc = (name: string) => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(name));
    return {
      pepper: this.env.AUTH_PEPPER,
      users: {
        claim: (u, id) => acc(`user:${u}`).userClaim(id),
        lookup: (u) => acc(`user:${u}`).userLookup(),
        release: (u, id) => acc(`user:${u}`).userRelease(id),
      },
      mails: {
        add: (k, id, max) => acc(`mail:${k}`).mailAdd(id, max),
        list: (k) => acc(`mail:${k}`).mailList(),
        remove: (k, id) => acc(`mail:${k}`).mailRemove(id),
        codeHit: (k) => acc(`mail:${k}`).mailCodeHit(),
      },
      ...(providerConfig(this.env) ? { exts: extIndex(this.env) } : {}),
      names: this.social().names,
      send,
    };
  }

  /** Kullanıcı adı canlı denetimi: hesap başına dakikada 30 (bellekte). */
  private userChecks = new RateWindow(AUTH_LIMITS.checksPerMinute, 60_000);
  /** Taşıma bağlantısı alma (bellekte); anahtar oturumdur: başkasının geçersiz istekleri hesabın hakkını harcamaz. */
  private moves = new RateWindow(AUTH_LIMITS.movesPerMinute, 60_000);

  /** `who`: yalnız `link` için, Worker'ın doğruladığı dış kimlik. */
  async authOp(op: AuthTokenOp, id: string, secret: string, body: unknown, who?: ExternalId): Promise<ApiResult> {
    const env = this.authEnv();
    if (!env) return AUTH_CLOSED;
    if (op === 'check' && !this.userChecks.hit('me')) return { status: 429, body: { error: 'Adı çok sık denetledin, biraz bekle.' } };
    if (op === 'move' && !this.moves.hit(secret)) return TOO_FAST;
    const r = await authRequest(this.store(), id, secret, op, body, env, secretMatches, Date.now(), who);
    if (r.status === 200 && (op === 'logout' || op === 'password')) this.kickPresence(id);
    return r;
  }

  /** Oturumlar değişti: açık çevrimiçi bağlantıları kapanır (geçerli olanlar yeniden bağlanır). */
  private kickPresence(id: string) {
    void this.env.PRESENCE.get(this.env.PRESENCE.idFromName('global')).kick(id).catch(() => {});
  }

  /** Jetonsuz işlemin hesap tarafı (giriş, sıfırlama kodu, yeni parola). */
  async authPublicOp(op: 'login' | 'forgot' | 'reset', id: string, user: string, body: unknown): Promise<ApiResult> {
    const env = this.authEnv();
    if (!env) return AUTH_CLOSED;
    if (op === 'login') return authLogin(this.store(), id, user, body, env);
    if (op === 'reset') {
      const r = await authReset(this.store(), id, user, body, env);
      if (r.status === 200) this.kickPresence(id);
      return r;
    }
    await authForgot(this.store(), id, user, env);
    return { status: 200, body: { ok: true } };
  }

  async authExtLogin(id: string, who: ExternalId, body: unknown): Promise<ApiResult | null> {
    return this.authEnv() ? authExtLogin(this.store(), id, who, body) : AUTH_CLOSED;
  }

  async authExtAttach(id: string, who: ExternalId): Promise<void> {
    const env = this.authEnv();
    if (env) await authExtAttach(this.store(), who);
  }

  async authMoveInfo(secret: string): Promise<ApiResult> {
    return this.authEnv() ? authMoveInfo(this.store(), secret) : AUTH_CLOSED;
  }

  async authMoveEnd(id: string, secret: string, who: ExternalId, body: unknown): Promise<ApiResult> {
    const env = this.authEnv();
    if (!env) return AUTH_CLOSED;
    const r = await authMoveEnd(this.store(), id, secret, who, body, env);
    if (r.status === 200) this.kickPresence(id);
    return r;
  }

  /** Adres taşıma: kod alma, oturum başına (taşıma bağlantısıyla ortak sayaç). */
  async tasiBas(id: string, secret: string): Promise<ApiResult> {
    if (!this.moves.hit(secret)) return TOO_FAST;
    return tasiBas(this.store(), id, secret, secretMatches);
  }

  async tasiSon(op: 'bilgi' | 'bitir', id: string, kod: string, body: unknown): Promise<ApiResult> {
    return op === 'bilgi' ? tasiBilgi(this.store(), kod) : tasiBitir(this.store(), id, kod, (body as { anahtar?: unknown } | null)?.anahtar);
  }

  // Dış kimlik dizini: `ext:<HMAC>` adlı nesne hesap kimliğini ve kullanılmış tek kullanımlık değerleri tutar.
  async extClaim(id: string): Promise<boolean> {
    const cur = await this.ctx.storage.get<string>('ext');
    if (cur && cur !== id) return false;
    if (!cur) await this.ctx.storage.put('ext', id);
    return true;
  }

  async extLookup(): Promise<string | null> {
    return (await this.ctx.storage.get<string>('ext')) ?? null;
  }

  async extRelease(id: string): Promise<void> {
    if ((await this.extLookup()) !== id) return;
    await this.ctx.storage.delete('ext');
    const odul = await this.ctx.storage.get<ExtOdul>('odul');
    if (odul) await this.ctx.storage.put('odul', { h: '', until: odul.until }); // izde hesap kimliği kalmaz
    await this.extSweep();
  }

  /** Bu kimlikle ödül bir kez alınır; hesap silinse de iz program bitene kadar kalır. */
  async extOdul(id: string, until: number): Promise<boolean> {
    const cur = await this.ctx.storage.get<ExtOdul>('odul');
    if (cur && izSonu(cur.until, ilkOf(this.env)) > Date.now() && cur.h !== id) return false;
    await this.ctx.storage.put('odul', { h: id, until });
    return true;
  }

  async extUse(nonce: string, until: number): Promise<boolean> {
    const now = Date.now();
    const used = ((await this.ctx.storage.get<[string, number][]>('used')) ?? []).filter(([, t]) => t > now);
    if (used.some(([n]) => n === nonce)) return false;
    await this.ctx.storage.put('used', [...used, [nonce, until]]);
    await this.extSweep();
    return true;
  }

  /** Hesaba bağlı olmayan dizin nesnesi, son değerin ve ödül izinin süresi geçince tamamen boşaltılır. */
  private async extSweep(): Promise<void> {
    if (await this.extLookup()) return;
    const odul = await this.ctx.storage.get<ExtOdul>('odul');
    const iz = odul ? izSonu(odul.until, ilkOf(this.env)) : 0;
    if (odul && iz > odul.until) await this.ctx.storage.put('odul', { ...odul, until: iz }); // program uzatılmış
    const last = Math.max(iz, ...((await this.ctx.storage.get<[string, number][]>('used')) ?? []).map(([, t]) => t));
    if (last > Date.now()) await this.ctx.storage.setAlarm(last + 1000);
    else await this.ctx.storage.deleteAll();
  }

  async authUserFor(email: string): Promise<string | null> {
    return authUserFor(this.store(), email);
  }

  // Kullanıcı adı dizini: `user:<ad>` adlı nesne yalnız tek anahtar tutar.
  async userClaim(id: string): Promise<boolean> {
    const cur = await this.ctx.storage.get<string>('user');
    if (cur && cur !== id) return false;
    if (!cur) await this.ctx.storage.put('user', id);
    return true;
  }

  async userLookup(): Promise<string | null> {
    return (await this.ctx.storage.get<string>('user')) ?? null;
  }

  async userRelease(id: string): Promise<void> {
    if ((await this.ctx.storage.get<string>('user')) === id) await this.ctx.storage.deleteAll();
  }

  /** Olmayan ada yanlış giriş (bellekte): 15 dk'da 5'ten sonra kilitli gibi; kalan süre. */
  private misses: { n: number; since: number } | null = null;

  async userMiss(): Promise<number> {
    const now = Date.now();
    const lock = AUTH_LIMITS.lockSteps[0];
    if (!this.misses || now - this.misses.since >= lock) this.misses = { n: 0, since: now };
    this.misses.n++;
    return this.misses.n >= AUTH_LIMITS.lockAfter ? this.misses.since + lock - now : 0;
  }

  // E-posta dizini: `mail:<HMAC>` adlı nesne en çok 3 hesap kimliği tutar (düz adres yok).
  async mailAdd(id: string, max: number): Promise<boolean> {
    const cur = (await this.ctx.storage.get<string[]>('mail')) ?? [];
    if (cur.includes(id)) return true;
    if (cur.length >= max) return false;
    await this.ctx.storage.put('mail', [...cur, id]);
    return true;
  }

  async mailList(): Promise<string[]> {
    return (await this.ctx.storage.get<string[]>('mail')) ?? [];
  }

  async mailRemove(id: string): Promise<void> {
    const rest = ((await this.ctx.storage.get<string[]>('mail')) ?? []).filter((x) => x !== id);
    if (rest.length) await this.ctx.storage.put('mail', rest);
    else await this.ctx.storage.deleteAll();
  }

  /** "Kullanıcı adımı unuttum": bu adrese saatte 3 (bellekte). */
  private reminds = new RateWindow(AUTH_LIMITS.remindsPerHour);

  async mailHit(): Promise<boolean> {
    return this.reminds.hit('me');
  }

  /** Bu adrese doğrulama kodu: saatte 6 (bellekte). */
  private mailCodes = new RateWindow(AUTH_LIMITS.mailCodesPerHour);

  async mailCodeHit(): Promise<boolean> {
    return this.mailCodes.hit('me');
  }

  /** Kayıt başlatılamadı: yalnız hiç kullanılmamış (kayıtsız, profilsiz) yeni hesap silinir. */
  async authDiscard(id: string): Promise<void> {
    const rec = await this.store().load();
    if (!rec || rec.profile || rec.auth?.user) return;
    const env = this.authEnv();
    if (env && rec.auth) await authCleanup(rec, id, env);
    await kutuStub(this.env).kutuForget(id).catch(() => {});
    await this.store().wipe();
  }

  // Yalnız yerel geliştirme (DEV_MAIL=1): `dev:outbox` nesnesinin belleğinde son 50 e-posta.
  private outbox: Mail[] = [];

  async outboxPut(m: Mail): Promise<void> {
    if (this.env.DEV_MAIL !== '1') return;
    this.outbox.push(m);
    if (this.outbox.length > 50) this.outbox.shift();
  }

  async outboxList(to: string): Promise<Mail[]> {
    if (this.env.DEV_MAIL !== '1') return [];
    return this.outbox.filter((m) => !to || m.to === to);
  }

  // ---------------------------------------------------------------- arkadaşlar (§54 K8)

  private social(): SocialEnv {
    const acc = (name: string) => this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(name));
    return {
      peer: (id, op) => acc(id).peer(op),
      notify: (to, from, n) => this.ctx.waitUntil(this.env.PRESENCE.get(this.env.PRESENCE.idFromName('global')).request(to, from, n).catch(() => {})),
      owners: ownerIdsOf(this.env.OWNER_IDS),
      codes: {
        claim: (code, id) => acc(`code:${code}`).codeClaim(id),
        lookup: (code) => acc(`code:${code}`).codeLookup(),
        release: (code, id) => acc(`code:${code}`).codeRelease(id),
      },
      // §61 ad dizini: anahtar başına tek kayıt (yeni sınıf / göç yok)
      names: {
        claim: async (key, a) => {
          const r = await acc(`name:${key}`).nameClaim(a);
          if (r.r !== 'taken' && eslesmeOf(this.env) && !DEFAULT_NAME_RE.test(key) && !SUGGESTED_NAME_RE.test(key)) {
            const haber = () => this.env.MATCH.get(this.env.MATCH.idFromName('global')).adAlindi(key);
            this.ctx.waitUntil(haber().catch(haber).catch(() => {}));
          }
          return r;
        },
        lookup: (key) => acc(`name:${key}`).nameLookup(),
        release: (key, id) => acc(`name:${key}`).nameRelease(id),
        ayrilmis: async (key) => (eslesmeOf(this.env) ? this.env.MATCH.get(this.env.MATCH.idFromName('global')).adKarti(key) : null),
      },
      // kart iletimi: bu nesnenin alarmı 20'şerli parçalarla gönderir (Free: çağrı başına 50 alt istek)
      schedule: async () => {
        await this.alarmAt(Date.now() + 500);
      },
    };
  }

  /** Kart iletim kuyruğundan bir parça; kalan varsa alarm yeniden kurulur. */
  async alarm() {
    const kalan = await this.ctx.storage.get<SilmeKalan>('silme');
    if (kalan) {
      const next = await silmeParca(kalan, this.social());
      if (!next) return this.ctx.storage.deleteAll();
      await this.ctx.storage.put('silme', next);
      return this.ctx.storage.setAlarm(Date.now() + (next.tur > kalan.tur ? 60 * 60_000 : 1000));
    }
    const ad = await this.ctx.storage.get<NameIndexRec>('name');
    if (ad) return this.nameSweep(ad);
    if ((await this.ctx.storage.get('used')) || (await this.ctx.storage.get('odul'))) return this.extSweep(); // dış kimlik dizini nesnesi
    if ((await this.ctx.storage.list({ prefix: 'is:', limit: 1 })).size) {
      const next = await kutuSweep(this.kutu());
      if (next !== null) await this.ctx.storage.setAlarm(Math.max(next, Date.now()) + 1000);
      return;
    }
    const more = await pushCardBatch(this.store(), this.social());
    if (more) return this.ctx.storage.setAlarm(Date.now() + 1000);
    const d = await hareketsizDenet(this.store(), this.env.HAREKETSIZ_SIL === '1', ownerIdsOf(this.env.OWNER_IDS));
    if (d && 'sil' in d) return this.ownerWipe(d.sil);
    // günlük oyun sayılarında süresi dolan satırlar; ayar kapansa da silinir
    const sayi = await sayiTemizle(this.store());
    const sonra = Math.min(d ? d.sonra : Infinity, sayi === null ? Infinity : sayi + 1000);
    if (sonra !== Infinity) await this.alarmAt(sonra);
  }

  /** Nesnenin tek alarmı: daha erken kurulmuş bir alarm varsa ona dokunmaz (o çalışınca kalan işler yeniden bakılır). */
  private async alarmAt(t: number): Promise<void> {
    const cur = await this.ctx.storage.getAlarm();
    if (cur === null || cur > t) await this.ctx.storage.setAlarm(t);
  }

  /** Canlı ad denetimi: hesap başına saatte 120 (bellekte sayılır). */
  private checks = new RateWindow(NAME_LIMITS.checksPerHour);

  /** Oyun adı işlemi (§61). Yöntem adı `name` olamaz: DO stub'ında `name` nesnenin adıdır. */
  async gameName(op: NameOp, id: string, secret: string, body: unknown): Promise<ApiResult> {
    if (op === 'check' && !this.checks.hit('me')) return { status: 429, body: { error: 'Adı çok sık denetledin, biraz bekle.' } };
    const r = await nameRequest(this.store(), id, secret, op, body, this.social(), secretMatches);
    // K10: test oyuncusu adını değiştirdiyse dizin hemen güncellenir
    if (op === 'set' && r.status === 200) await syncTesterDir(this.store(), id, this.testers()).catch(() => false);
    return r;
  }

  async parca(op: ParcaOp, secret: string, body: unknown): Promise<ApiResult> {
    return parcaRequest(this.store(), secret, op, body, parcaOf(this.env), secretMatches);
  }

  /** İlk oyuncu ödülü: bileti alma ve kullanma. */
  async ilkOdul(op: IlkOp, id: string, secret: string, body: unknown): Promise<ApiResult> {
    return ilkRequest(this.store(), id, secret, op, body, { ayar: ilkOf(this.env), ucretli: ucretliAyarOf(this.env), parca: parcaOf(this.env), env: this.authEnv() }, secretMatches);
  }

  /** Yalnız RoomDO'dan: biten oyunun parça kutusu (istemci çağıramaz). Çıktıysa kutunun kimliği, verilemediyse nedeni. */
  async oyunKutusu(oyun: KutuOyun): Promise<string | { yok: KutuYok } | null> {
    return oyunKutusu(this.store(), oyun, parcaOf(this.env));
  }

  async hazirMesaj(op: HazirOp, id: string, secret: string, body: unknown): Promise<ApiResult> {
    const notify = (to: string, n: HazirNotice) => this.ctx.waitUntil(this.env.PRESENCE.get(this.env.PRESENCE.idFromName('global')).hazir(to, n).catch(() => {}));
    return hazirRequest(this.store(), id, secret, op, body, { peer: this.social().peer, notify }, secretMatches);
  }

  async friends(op: FriendsOp, id: string, secret: string, body: unknown): Promise<ApiResult> {
    return friendsRequest(this.store(), id, secret, op, body, this.social(), secretMatches);
  }

  /** §61 Faz B: davet kaydı / bekleyen ödül onayı. `ip`: isteğin ağ özeti (claim). */
  async referral(op: ReferralOp, id: string, secret: string, body: unknown, ip?: string): Promise<ApiResult> {
    const r = await referralRequest(this.store(), id, secret, op, body, this.social(), secretMatches, ip);
    if (op === 'claim' && r.status === 200) this.say(() => sayacDavet(this.store(), id, ownerIdsOf(this.env.OWNER_IDS)));
    return r;
  }

  /** §61 Faz B: yalnız RoomDO'dan — bu hesabın oturduğu online oyun bitti (istemci çağıramaz). §72 B: `game` pass puanı. */
  async gameDone(id: string, game?: PassGame & { mail?: OkeyMail; cifts?: number; masa?: MasaGame; odul?: OdulOyunu; kopuk?: true; seri?: SeriOyunu; sayi?: BitenSayi }): Promise<void> {
    await onlineGameDone(this.store(), id, this.social(), Date.now(), game, odulSinirOf(this.env));
    if (game?.sayi) await this.sayiAlarm();
  }

  /** Yalnız RoomDO'dan: oyuncu Maç Ara maçını yarıda bıraktı (core/oyunSayi.ts). */
  async sayiCikis(x: CikisSayi): Promise<void> {
    await sayiCikis(this.store(), x);
    await this.sayiAlarm();
  }

  /** En eski günlük satırın silineceği an için alarm. */
  private async sayiAlarm(): Promise<void> {
    const t = sayiSonraki(await this.store().load());
    if (t !== null) await this.alarmAt(t + 1000);
  }

  /** Yalnız RoomDO'dan: bu hesabın Maç Ara oyunu yarıda kaldı (core/seri.ts). */
  async seriYarim(x: SeriYarim): Promise<void> {
    await seriYarim(this.store(), x);
  }

  /** Yalnız RoomDO'dan: bugün kalan ödül hakkı (ayar kapalıysa ya da hesap yoksa null). */
  async odulKalan(): Promise<OdulKalan | null> {
    const a = odulSinirOf(this.env);
    const rec = a && (await this.store().load());
    return a && rec ? odulKalan(rec, a, Date.now()) : null;
  }

  /** Yalnız RoomDO'dan: misafirin maçı hakkından sayılır (`game` tekil; istemci çağıramaz). */
  async guestGame(game: string): Promise<void> {
    await guestGameDone(this.store(), game);
  }

  /** Yalnız RoomDO'dan: masa ücreti, pot, iade (istemci çağıramaz). */
  async kpOyun(x: KpOyunu): Promise<void> {
    if (kpDefterAcik(this.env)) await kpOyunYaz(this.store(), x, Date.now());
  }

  /** Yalnız RoomDO'dan: masada gönderilen hediyenin KP'si (istemci çağıramaz; anahtar tekil). */
  async giftSpend(key: string, kp: number): Promise<GiftResult> {
    return giftCharge(this.store(), key, kp, Date.now());
  }

  /** Başka bir hesabın işlemi bu hesaba (istek, kabul, çıkarma…). */
  async peer(op: PeerOp): Promise<PeerReply> {
    return applyPeerOp(this.store(), op);
  }

  /** PresenceDO: jeton doğrulama; istemcinin kartı gelirse yazılır. */
  async presenceHello(id: string, secret: string, card: unknown): Promise<PresenceInfo | null> {
    const st = this.store();
    const rec = await st.load();
    if (!rec || !(await secretMatches(rec, secret))) return null;
    // §61: kayıtlı oyun adı varsa kart onunla yazılır
    const c = regCard(rec, hesapKarti(rec, card));
    if (c && JSON.stringify(c) !== JSON.stringify(rec.card)) await st.save({ ...rec, card: c });
    return presenceInfo({ ...rec, card: c ?? rec.card }, id);
  }

  /** PresenceDO: kimliği zaten doğrulanmış bağlantının güncel bilgisi. */
  async presenceRefresh(id: string): Promise<PresenceInfo | null> {
    const rec = await this.store().load();
    return rec ? presenceInfo(rec, id) : null;
  }

  // Kod dizini: `code:XXXXXXXX` adlı nesne yalnız tek anahtar tutar (hesap kaydı yok).
  async codeClaim(id: string): Promise<boolean> {
    const cur = await this.ctx.storage.get<string>('owner');
    if (cur && cur !== id) return false;
    await this.ctx.storage.put('owner', id);
    return true;
  }

  async codeLookup(): Promise<string | null> {
    return (await this.ctx.storage.get<string>('owner')) ?? null;
  }

  async codeRelease(id: string): Promise<void> {
    if ((await this.ctx.storage.get<string>('owner')) === id) await this.ctx.storage.deleteAll();
  }

  // Ad dizini (§61): `name:<anahtar>` adlı nesne yalnız tek kayıt tutar. Al / bırak tek nesnede tek adım.
  async nameClaim(a: { id: string; created: number; display: string; legacy: boolean }): Promise<NameClaim> {
    const r = indexClaim((await this.ctx.storage.get<NameIndexRec>('name')) ?? null, a, Date.now());
    if (r.next) await this.ctx.storage.put('name', r.next);
    return r.reply;
  }

  async nameLookup(): Promise<NameIndexRec | null> {
    const cur = (await this.ctx.storage.get<NameIndexRec>('name')) ?? null;
    if (cur && cur.owner === null) await this.nameSweep(cur);
    return nameExpired(cur, Date.now()) ? null : cur;
  }

  /** Bırakılmış ad: bekletme dolduysa kayıt silinir, dolmadıysa dolacağı ana alarm kurulur. Alınmış ada dokunmaz. */
  private async nameSweep(cur: NameIndexRec): Promise<void> {
    if (nameExpired(cur, Date.now())) return this.ctx.storage.deleteAll();
    if (cur.owner === null && (await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(cur.until! + 1000);
  }

  /** N40: kayıt bu hesabınsa (ya da ondan yeni bırakıldıysa) tamamen kaldırılır; ad hemen alınabilir. */
  async nameDrop(id: string): Promise<void> {
    if (nameDroppable((await this.ctx.storage.get<NameIndexRec>('name')) ?? null, id)) await this.ctx.storage.deleteAll();
  }

  async nameRelease(id: string): Promise<void> {
    const next = indexRelease((await this.ctx.storage.get<NameIndexRec>('name')) ?? null, id, Date.now());
    if (!next) return;
    await this.ctx.storage.put('name', next);
    await this.ctx.storage.setAlarm(next.until! + 1000);
  }

  // IP sayacı (§61 adla ekleme): `ip:<adres>` adlı nesnede yalnız bellekte; depoya yazmaz.
  private ipWin: RateWindow | null = null;

  async ipHit(max: number): Promise<boolean> {
    this.ipWin ??= new RateWindow(max);
    return this.ipWin.hit('ip');
  }

  /** Türüne göre IP sayacı (giriş denemesi / kod gönderimi). */
  private ipWins = new Map<string, RateWindow>();

  async ipLimit(kind: string, max: number, windowMs: number): Promise<boolean> {
    let w = this.ipWins.get(kind);
    if (!w) this.ipWins.set(kind, (w = new RateWindow(max, windowMs)));
    return w.hit(kind);
  }

  /** Genel sınırın yeni hesap sayacı: yalnız Worker içinden, ağ nesnesinin belleğinde. */
  private genelSayac = new PencereSayaci();

  async genelSay(max: number, ms: number): Promise<SayimSonucu> {
    return this.genelSayac.say('', { max, ms });
  }

  /** Test girişi denemeleri: ağ sayacı yalnız bellekte; genel sayaç depoda (nesne uyusa da sıfırlanmaz). */
  private testIp = new Map<TestTry, TryCount>();

  async testTake(kind: TestTry, scope: 'ip' | 'all'): Promise<boolean> {
    const cur = scope === 'ip' ? this.testIp.get(kind) : await this.ctx.storage.get<TryCount>(`test:${kind}`);
    const next = takeTry(cur, TEST_LIMITS[scope][kind], Date.now());
    if (!next) return false;
    if (scope === 'ip') this.testIp.set(kind, next);
    else await this.ctx.storage.put(`test:${kind}`, next);
    return true;
  }

  async testGive(kind: TestTry, scope: 'ip' | 'all'): Promise<void> {
    const next = giveTry(scope === 'ip' ? this.testIp.get(kind) : await this.ctx.storage.get<TryCount>(`test:${kind}`));
    if (!next) return;
    if (scope === 'ip') this.testIp.set(kind, next);
    else await this.ctx.storage.put(`test:${kind}`, next);
  }
}

/**
 * Çevrimiçi durum ve çağrılar (§54 K8): tek küresel nesne, Hibernation API. Bağlantı durumu
 * bağlantı ekinde (serializeAttachment); bekleyen bağlantı süre yazmaz, ping'e nesne uyanmadan
 * otomatik yanıt verilir. Depoya yazma yok.
 */
export class PresenceDO extends DurableObject<Env> {
  private hub: PresenceHub;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PRESENCE_PING, PRESENCE_PONG));
    const acc = (id: string) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id));
    this.hub = new PresenceHub({
      sockets: () => this.ctx.getWebSockets().map((ws) => this.wrap(ws)),
      hello: async (token, card) => {
        const tok = parseToken(`Bearer ${token}`);
        return tok ? acc(tok.id).presenceHello(tok.id, tok.secret, card) : null;
      },
      info: (id) => acc(id).presenceRefresh(id),
    });
  }

  /** Hesabın oturumları değişti (çıkış / yeni parola). */
  async kick(id: string): Promise<void> {
    this.hub.kick(id);
  }

  /** Yalnız AccountDO'dan: `to` hesabına yeni arkadaşlık isteği yazıldı (istemci çağıramaz). */
  async request(to: string, from: string, n: RequestNotice): Promise<void> {
    this.hub.request(to, from, n);
  }

  async hazir(to: string, n: HazirNotice): Promise<void> {
    this.hub.hazir(to, n);
  }

  private wrap(ws: WebSocket): PresenceSocket {
    return {
      att: () => (ws.deserializeAttachment() as PresenceAtt | null) ?? null,
      setAtt: (a) => ws.serializeAttachment(a),
      send: (m) => {
        try {
          ws.send(JSON.stringify(m));
        } catch {
          /* kapanmış */
        }
      },
      close: (code, reason) => {
        try {
          ws.close(code ?? 1000, reason ?? '');
        } catch {
          /* zaten kapalı */
        }
      },
    };
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket gerekli', { status: 426 });
    const pair = new WebSocketPair();
    const [clientSide, serverSide] = Object.values(pair) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(serverSide);
    return new Response(null, { status: 101, webSocket: clientSide });
  }

  /** Bağlantı başına ileti sayacı; nesne uyursa sıfırlanır (uyuyan bağlantı zaten ileti göndermiyordur). */
  private iletiler = new WeakMap<WebSocket, IletiSayaci>();

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    let sayac = this.iletiler.get(ws);
    if (!sayac) this.iletiler.set(ws, (sayac = new IletiSayaci()));
    if (sayac.fazla(this.env)) return;
    if (typeof data !== 'string' || data.length > MAX_MSG) return;
    await this.hub.message(this.wrap(ws), data);
  }

  async webSocketClose(ws: WebSocket, code: number) {
    this.gone(ws);
    try {
      ws.close(code === 1005 ? 1000 : code, 'bye');
    } catch {
      /* zaten kapalı */
    }
  }

  async webSocketError(ws: WebSocket) {
    this.gone(ws);
  }

  private gone(ws: WebSocket) {
    // kapanan bağlantı hariç (sarmalayıcı her seferinde yeni nesne; karşılaştırma WebSocket'le)
    const rest = this.ctx.getWebSockets().filter((x) => x !== ws);
    this.hub.close(this.wrap(ws), rest.map((x) => this.wrap(x)));
  }
}

/** Eşleşme kadrosunun kullanım kaydı (KadroDefteri). */
const DEFTER_KEY = 'kadro';
/** Kadronun görünen adları (KadroAdKaydi). */
const AD_KEY = 'kadroAd';

/** Maç bulma sırası: tek bir küresel Durable Object (bağlantılar açık kaldıkça bellekte). */
export class MatchmakerDO extends DurableObject<Env> {
  private mm = new Matchmaker(
    async (players, pref, table, tempo) => {
      const code = newCode();
      const tickets = await this.env.ROOMS.get(this.env.ROOMS.idFromName(code)).prepareMatch(code, players, pref, table, tempo);
      return { code, tickets };
    },
    undefined,
    undefined,
    () => eslesmeOf(this.env),
  );

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    if (!eslesmeOf(env)) return; // ayar yokken depoya hiç bakılmaz
    this.mm.onDefter = (d) => void ctx.storage.put(DEFTER_KEY, d).catch(() => {});
    const adlar = new KadroAdlari(
      () => eslesmeOf(this.env),
      async (key) => nameFreeFor(await this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName(`name:${key}`)).nameLookup(), '', Date.now()),
    );
    adlar.onKayit = (k) => void ctx.storage.put(AD_KEY, k).catch(() => {});
    this.mm.adlar = adlar;
    void ctx.blockConcurrencyWhile(async () => {
      this.mm.defter = (await ctx.storage.get<KadroDefteri>(DEFTER_KEY)) ?? {};
      adlar.kayit = (await ctx.storage.get<KadroAdKaydi>(AD_KEY)) ?? {};
    });
  }

  /**
   * Açık odalar (test oyuncusu listesi, §28 A1/A5). Depoda da tutulur: bu DO uyuyup uyandığında
   * (bağlantısı yokken bellekten atılınca) liste boşalmaz. Eski kayıtlar ROOM_SUMMARY_TTL_MS'te düşer.
   */
  private rooms: Map<string, RoomSummary> | null = null;

  private async roomMap(): Promise<Map<string, RoomSummary>> {
    if (!this.rooms) {
      const stored = await this.ctx.storage.list<RoomSummary>({ prefix: 'room:' });
      this.rooms = new Map([...stored.values()].map((v) => [v.code, v]));
    }
    return this.rooms;
  }

  /** Yalnız AccountDO'dan: bir hesap bu adı aldı. */
  async adAlindi(key: string): Promise<void> {
    await this.mm.adlar?.alindi(key);
  }

  /** Yalnız AccountDO'dan: sahibi olmayan ama Maç Ara'da görünen adın kartı. */
  async adKarti(key: string): Promise<PublicCard | null> {
    const ek = eslesmeOf(this.env);
    const u = this.mm.adlar?.bul(key);
    return ek && u ? kadroKarti(ek, u) : null;
  }

  async listRoom(sm: RoomSummary) {
    (await this.roomMap()).set(sm.code, sm);
    await this.ctx.storage.put(`room:${sm.code}`, sm);
  }

  async unlistRoom(code: string, bitti = true) {
    this.mm.birak(code, bitti ? 0 : KADRO_DONUS_MS);
    const m = await this.roomMap();
    if (!m.delete(code)) return;
    await this.ctx.storage.delete(`room:${code}`);
  }

  // Test oyuncusu dizini (K10): `tester:<id>` → TesterEntry. Yalnız AccountDO'lar yazar, sahip okur.
  async testerUpsert(u: TesterUpdate, now: number): Promise<void> {
    const key = `tester:${u.id}`;
    await this.ctx.storage.put(key, mergeTester((await this.ctx.storage.get<TesterEntry>(key)) ?? null, u, now));
  }

  async testerRemove(id: string): Promise<void> {
    await this.ctx.storage.delete(`tester:${id}`);
  }

  async testerList(): Promise<TesterEntry[]> {
    return [...(await this.ctx.storage.list<TesterEntry>({ prefix: 'tester:' })).values()];
  }

  // §65 "Kaldırılanlar": `revoked:<id>` → RevokedEntry. Yalnız AccountDO'lar yazar, yapımcı okur.
  async revokedPut(e: RevokedEntry): Promise<void> {
    await this.ctx.storage.put(`revoked:${e.id}`, e);
  }

  async revokedRemove(id: string): Promise<void> {
    await this.ctx.storage.delete(`revoked:${id}`);
  }

  async revokedList(): Promise<RevokedEntry[]> {
    return [...(await this.ctx.storage.list<RevokedEntry>({ prefix: 'revoked:' })).values()];
  }

  // §64 kuru sayım: `nameaudit:<id>` → NameAuditEntry. Yalnız AccountDO'lar yazar, yapımcı okur.
  async auditPut(e: NameAuditEntry): Promise<void> {
    await this.ctx.storage.put(`nameaudit:${e.id}`, e);
  }

  async auditRemove(id: string): Promise<void> {
    await this.ctx.storage.delete(`nameaudit:${id}`);
  }

  async auditList(): Promise<NameAuditEntry[]> {
    return [...(await this.ctx.storage.list<NameAuditEntry>({ prefix: 'nameaudit:' })).values()];
  }

  async listRooms(): Promise<RoomSummary[]> {
    const now = Date.now();
    const m = await this.roomMap();
    const old = [...m.values()].filter((v) => now - v.updatedAt > ROOM_SUMMARY_TTL_MS || v.phase === 'gameOver').map((v) => v.code);
    for (const k of old) m.delete(k);
    if (old.length) await this.ctx.storage.delete(old.map((k) => `room:${k}`));
    return [...m.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket gerekli', { status: 426 });
    const pair = new WebSocketPair();
    const [clientSide, serverSide] = Object.values(pair) as [WebSocket, WebSocket];
    serverSide.accept();
    const client = {
      send: (m: MMServerMsg) => {
        try {
          serverSide.send(JSON.stringify(m));
        } catch {
          /* kapanmış */
        }
      },
    };
    let closed = false;
    // giriş sistemi açıksa kayıtlı hesap, kilitli masada koşul aranır (Çaylak'ta hesap okunmaz)
    const gate = new QueueGate({
      login: loginOpen(this.env),
      guests: guestLimit(this.env),
      ekMasa: ekMasaAcik(this.env.EK_MASA),
      tekYer: this.env.SIRA_TEK === '1',
      facts: (t) => accountFacts(this.env, `Bearer ${t}`),
      alive: () => !closed,
      run: (m, guest, acct, seri) => this.mm.handle(client, m, guest, acct, seri),
      send: client.send,
    });
    const sayac = new IletiSayaci();
    serverSide.addEventListener('message', (e) => {
      if (sayac.fazla(this.env)) return;
      const data = typeof e.data === 'string' ? e.data : '';
      if (!data || data.length > MAX_MSG) return;
      try {
        const m = JSON.parse(data) as MMClientMsg;
        if (!m || typeof m !== 'object') return;
        void gate.receive(m);
      } catch {
        /* bozuk mesaj */
      }
    });
    const gone = () => {
      closed = true;
      this.mm.disconnect(client);
    };
    serverSide.addEventListener('close', gone);
    serverSide.addEventListener('close', () => answerClose(serverSide));
    serverSide.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: clientSide });
  }
}
