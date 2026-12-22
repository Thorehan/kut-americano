import { Capacitor } from '@capacitor/core';
import { accountId } from './account';

/**
 * Satın alma soyutlaması (K30 adım 1, İSKELET). Henüz hiçbir ekrana bağlı değil.
 *  - web: satın alma yok (bugünkü "Web sürümünde satın alma yok" metni aynen kalır);
 *  - mobil + VITE_STORE=revenuecat + anahtar: RevenueCat (@revenuecat/purchases-capacitor).
 *
 * Anahtar derleme anındaki ortamdan gelir, depoda yoktur:
 *   VITE_RC_KEY_ANDROID, VITE_RC_KEY_IOS (RevenueCat "public SDK key"; gizli değil ama depoya yazılmaz)
 * Anahtar yoksa ya da bayrak kapalıysa her şey "yok" döner.
 *
 * Ürün kimlikleri TASLAK (docs/MOBIL-HAZIRLIK.md, ürün tablosu); fiyatlar kullanıcının kararı.
 * Satılanlar (kullanıcı kararı): Küt Pass'in ücretli yolu ve kozmetik paketleri. "Reklamsız" ürünü YOK.
 * KP satışı da kararlaştırıldı (21 Aralık 2026), ürünleri henüz tanımlı değil.
 * Hak (entitlement) sunucuda da doğrulanmalı: RevenueCat webhook → Worker (adım 2).
 */

export const PRODUCTS = {
  /** Kozmetik paketler (taş arkası + çerçeve), kalıcı. */
  paket1: 'kut_paket_1',
  paket2: 'kut_paket_2',
  /** Ücretli Küt Pass yolu, bir sezon/ay (yenilenmeyen; abonelik mi olacağı karar). */
  passAy: 'kut_pass_ay',
} as const;
export type ProductKey = keyof typeof PRODUCTS;

/** RevenueCat hak kimlikleri (taslak). */
export const ENTITLEMENTS = { paket1: 'paket_1', paket2: 'paket_2', pass: 'pass' } as const;
export type EntitlementKey = keyof typeof ENTITLEMENTS;

export interface StoreProduct {
  key: ProductKey;
  id: string;
  /** Mağazanın yerelleştirilmiş fiyat metni (ör. "₺49,99"). */
  price: string;
  title: string;
}

export type BuyResult = { ok: true; entitlements: EntitlementKey[] } | { ok: false; cancelled: boolean };

export interface Store {
  readonly kind: 'none' | 'revenuecat';
  products(): Promise<StoreProduct[]>;
  buy(key: ProductKey): Promise<BuyResult>;
  /** Etkin haklar (ör. ücretli pass yolu). */
  entitlements(): Promise<EntitlementKey[]>;
  /** "Satın alımları geri yükle" (iOS'ta zorunlu düğme). */
  restore(): Promise<EntitlementKey[]>;
}

const none: Store = {
  kind: 'none',
  products: async () => [],
  buy: async () => ({ ok: false, cancelled: false }),
  entitlements: async () => [],
  restore: async () => [],
};

function apiKey(): string | undefined {
  const env = import.meta.env;
  return (Capacitor.getPlatform() === 'ios' ? env.VITE_RC_KEY_IOS : env.VITE_RC_KEY_ANDROID) as string | undefined;
}

/** Mağaza yolu açık mı: yerel uygulama + bayrak + anahtar. Web'de her zaman false. */
export const storeEnabled = import.meta.env.VITE_STORE === 'revenuecat' && Capacitor.isNativePlatform();

let current: Promise<Store> | null = null;

export function getStore(): Promise<Store> {
  current ??= storeEnabled && apiKey() ? createRevenueCat(apiKey()!).catch(() => none) : Promise.resolve(none);
  return current;
}

function activeOf(info: { entitlements: { active: Record<string, unknown> } }): EntitlementKey[] {
  return (Object.keys(ENTITLEMENTS) as EntitlementKey[]).filter((k) => ENTITLEMENTS[k] in info.entitlements.active);
}

async function createRevenueCat(key: string): Promise<Store> {
  const { Purchases } = await import('@revenuecat/purchases-capacitor');
  // Uygulama kullanıcı kimliği = hesap kimliği: hak cihazdan bağımsız, hesapla gelir.
  await Purchases.configure({ apiKey: key, appUserID: accountId() });
  const byId = new Map<string, ProductKey>(Object.entries(PRODUCTS).map(([k, id]) => [id, k as ProductKey]));

  const packages = async () => {
    const { current: offering } = await Purchases.getOfferings();
    return (offering?.availablePackages ?? []).filter((p) => byId.has(p.product.identifier));
  };

  return {
    kind: 'revenuecat',
    async products() {
      return (await packages()).map((p) => ({
        key: byId.get(p.product.identifier)!,
        id: p.product.identifier,
        price: p.product.priceString,
        title: p.product.title,
      }));
    },
    async buy(k) {
      const pkg = (await packages()).find((p) => p.product.identifier === PRODUCTS[k]);
      if (!pkg) return { ok: false, cancelled: false };
      try {
        const r = await Purchases.purchasePackage({ aPackage: pkg });
        return { ok: true, entitlements: activeOf(r.customerInfo) };
      } catch (e) {
        return { ok: false, cancelled: !!(e as { userCancelled?: boolean }).userCancelled };
      }
    },
    entitlements: async () => activeOf((await Purchases.getCustomerInfo()).customerInfo),
    restore: async () => activeOf((await Purchases.restorePurchases()).customerInfo),
  };
}
