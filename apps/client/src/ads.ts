import { Capacitor } from '@capacitor/core';
import { accountId } from './account';
import { sfx } from './sfx';

/**
 * Ödüllü reklam soyutlaması (K30 adım 1). Tek arayüz, iki uygulama:
 *  - web (ve bayrak kapalıyken mobil): bugünkü simülasyon (ui/videoAd.ts), hiçbir şey değişmez;
 *  - mobil + VITE_ADS=admob: AdMob ödüllü reklamı (@capacitor-community/admob), önce UMP izni, iOS'ta ardından ATT.
 *
 * Birim kimlikleri derleme anındaki ortamdan gelir, depoda yoktur:
 *   VITE_ADMOB_REWARDED_ANDROID, VITE_ADMOB_REWARDED_IOS
 * Verilmezse Google'ın herkese açık TEST birimleri kullanılır ve istek test olarak işaretlenir.
 * Uygulama kimliği (APPLICATION_ID) yerel projededir: Android manifestPlaceholders, iOS xcconfig.
 *
 * Sunucuda ödül (SSV): reklam isteğine hesap kimliği + istek nonce'u eklenir; Google, Worker'daki
 * /ssv/admob ucuna imzalı geri çağrı yollar (apps/worker/src/ssv.ts). O uç açılana kadar ödül
 * bugünkü gibi istemcide verilir; SSV açılınca istemci ödülü kendisi yazmaz, hesap eşitlemesiyle alır.
 */

export interface RewardRequest {
  /** Ödülün ne için olduğu (SSV custom_data'ya gider): ör. 'kp', 'ikiye-katla', 'isim'. */
  reason: string;
}

export interface RewardedAds {
  readonly kind: 'web' | 'admob';
  /** Reklam gösterilebilir mi (izin + yükleme). Web'de her zaman true (simülasyon). */
  ready(): Promise<boolean>;
  /** Ödüllü reklamı gösterir; kullanıcı ödülü kazandıysa true. */
  showRewarded(req: RewardRequest): Promise<boolean>;
  /** Gizlilik seçenekleri düğmesi gerekiyor mu (AB/UMP). Ayarlar'a düğme eklemek için. */
  privacyOptionsRequired(): Promise<boolean>;
  showPrivacyOptions(): Promise<void>;
}

/** Google'ın herkese açık test birimleri (AdMob belgeleri, "test ads" sayfası). */
export const ADMOB_TEST_REWARDED = {
  android: 'ca-app-pub-3940256099942544/5224354917',
  ios: 'ca-app-pub-3940256099942544/1712485313',
} as const;

const FLAG = import.meta.env.VITE_ADS as string | undefined;

/** AdMob yolu açık mı: yalnız yerel uygulama + derleme bayrağı. Web'de her zaman false. */
export const nativeAdsEnabled = FLAG === 'admob' && Capacitor.isNativePlatform();

export function rewardedUnitId(platform: string): { id: string; testing: boolean } {
  const env = import.meta.env;
  const real = (platform === 'ios' ? env.VITE_ADMOB_REWARDED_IOS : env.VITE_ADMOB_REWARDED_ANDROID) as string | undefined;
  if (real) return { id: real, testing: false };
  return { id: platform === 'ios' ? ADMOB_TEST_REWARDED.ios : ADMOB_TEST_REWARDED.android, testing: true };
}

/** SSV custom_data: ne için + tek kullanımlık nonce (sunucu aynı işlemi iki kez saymaz). */
export function ssvCustomData(reason: string): string {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  const nonce = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${reason.replace(/[^a-z0-9-]/gi, '').slice(0, 24)}:${nonce}`;
}

let admob: Promise<RewardedAds> | null = null;

/** Etkin reklam uygulaması; web'de null (çağıran simülasyonu kullanır). */
export function nativeAds(): Promise<RewardedAds> | null {
  if (!nativeAdsEnabled) return null;
  admob ??= createAdmob();
  return admob;
}

async function createAdmob(): Promise<RewardedAds> {
  // Dinamik: web derlemesinde bayrak kapalı olduğundan bu dal (ve eklenti) pakete hiç girmez.
  const { AdMob, AdmobConsentStatus, RewardAdPluginEvents } = await import('@capacitor-community/admob');
  const platform = Capacitor.getPlatform();
  const unit = rewardedUnitId(platform);

  let consent: Promise<boolean> | null = null;
  /** Bir kez: SDK başlat → UMP bilgisi → gerekiyorsa izin formu. Reklam isteyebiliyor muyuz döner. */
  const ensureConsent = () =>
    (consent ??= (async () => {
      await AdMob.initialize({ initializeForTesting: unit.testing });
      let info = await AdMob.requestConsentInfo();
      if (info.status === AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) info = await AdMob.showConsentForm();
      // iOS ATT (istişare kararı: UMP'den sonra). Reddedilirse yalnız kişiselleştirilmemiş reklam gelir; oyun aynı.
      if (platform === 'ios' && (await AdMob.trackingAuthorizationStatus()).status === 'notDetermined') await AdMob.requestTrackingAuthorization();
      return info.canRequestAds;
    })().catch(() => {
      consent = null; // ağ hatası: bir sonraki denemede yeniden sor
      return false;
    }));

  return {
    kind: 'admob',
    ready: ensureConsent,
    async showRewarded(req) {
      if (!(await ensureConsent())) return false;
      const uid = accountId();
      try {
        await AdMob.prepareRewardVideoAd({
          adId: unit.id,
          isTesting: unit.testing,
          ...(uid ? { ssv: { userId: uid, customData: ssvCustomData(req.reason) } } : {}),
        });
      } catch {
        return false; // yüklenemedi (dolgu yok / ağ): ödül yok, çağıran "şu an reklam yok" der
      }
      let earned = false;
      const handles: { remove: () => Promise<void> }[] = [];
      const closed = new Promise<void>((done) => {
        void AdMob.addListener(RewardAdPluginEvents.Rewarded, () => (earned = true)).then((h) => handles.push(h));
        void AdMob.addListener(RewardAdPluginEvents.Dismissed, () => done()).then((h) => handles.push(h));
        void AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => done()).then((h) => handles.push(h));
        // showRewardVideoAd yalnız ödül kazanılınca çözülür; kapanışı olaylardan bekliyoruz
        AdMob.showRewardVideoAd().then(
          () => (earned = true),
          () => done(),
        );
      });
      sfx.suspend();
      await closed;
      sfx.resume();
      await Promise.all(handles.map((h) => h.remove()));
      return earned;
    },
    async privacyOptionsRequired() {
      if (!(await ensureConsent())) return false;
      const info = await AdMob.requestConsentInfo();
      // PrivacyOptionsRequirementStatus paketin kökünden dışa verilmiyor; değer dizgesi 'REQUIRED'
      return String(info.privacyOptionsRequirementStatus) === 'REQUIRED';
    },
    showPrivacyOptions: () => AdMob.showPrivacyOptionsForm(),
  };
}
