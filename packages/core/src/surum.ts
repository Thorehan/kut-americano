import { CAP_CUSTOM, CAP_FRIEND_LIVE, CAP_GIFT, CAP_OKEY_MAIL, CAP_PAUSE, CAP_TABLE_LOCK } from './protocol';

/**
 * Sunucunun bildiği protokol yetenekleri (istemci `caps` adlarıyla aynı). Yeni bir protokol yeteneği
 * eklenince buraya da eklenir: yayından sonra `GET /v1/surum` ile canlı sunucunun onu aldığı görülür.
 */
export const SERVER_CAPS: readonly string[] = [CAP_CUSTOM, CAP_PAUSE, CAP_OKEY_MAIL, CAP_GIFT, CAP_FRIEND_LIVE, CAP_TABLE_LOCK];

/** Giriş sistemi açıksa (GIRIS bayrağı) protokol listesine eklenir. */
export const CAP_LOGIN = 'giris';

/** Google / Apple ile giriş açıksa protokol listesine eklenir. */
export const CAP_PROVIDER = { google: 'googleGiris', apple: 'appleGiris' } as const;

/** Misafirin online maç sınırı açıksa (MISAFIR_MAC) protokol listesine eklenir. */
export const CAP_GUEST = 'misafirMac';

/** Yapımcıya mesaj formu (DESTEK) ve bildirme (BILDIR) açıksa protokol listesine eklenir. */
export const CAP_DESTEK = 'destek';
export const CAP_BILDIR = 'bildir';
/** Arkadaşlar arası hazır mesajlar (HAZIR_MESAJ) açıksa listeye eklenir. */
export const CAP_HAZIR = 'hazirmesaj';
/** Misafir hesabını oyunun yeni adresine taşıma (ADRES_TASIMA) açıksa listeye eklenir. */
export const CAP_TASI = 'adresTasima';

/** Derleme kodu bilinmiyorsa (yerel çalıştırma, elle yayın). */
export const BUILD_UNKNOWN = 'yerel';

export interface VersionInfo {
  /** Yayınlanan commit'in kısa kodu (7 onaltılık hane) ya da "yerel". */
  derleme: string;
  /** Sunucunun bildiği protokol yetenekleri. */
  protokol: string[];
}

/** Ham derleme değerinden güvenli kısa kod: yalnız onaltılık commit kodu geçer, gerisi "yerel". */
export function buildCode(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return /^[0-9a-f]{7,40}$/.test(s) ? s.slice(0, 7) : BUILD_UNKNOWN;
}

/**
 * `GET /v1/surum` yanıtı: yetki gerektirmez, yalnız bu iki alan. Gizli hiçbir şey taşımaz
 * (köken listesi, yapımcı kimlikleri, oda / hesap sayısı YOK); worker ve yerel sunucu aynısını döndürür.
 */
export function versionInfo(raw: unknown, extra: readonly string[] = []): VersionInfo {
  return { derleme: buildCode(raw), protokol: [...SERVER_CAPS, ...extra] };
}

/** Sürüm ucunun yolu. */
export const VERSION_PATH = '/v1/surum';
