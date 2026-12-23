/**
 * Misafirin online maç hakkı (sunucudaki MISAFIR_MAC ayarı; yoksa hiçbiri çalışmaz). Kayıtsız hesap o kadar eşleşmeli
 * maç oynar, sonra "Maç Ara" kayıt ister. Botlarla oyun ve arkadaş odası her zaman serbesttir, sayılmaz.
 *
 * - Sayaç hesap kaydındadır (AccountRecord.guest), yalnız sunucu yazar; ayar açılmadan önceki maçlar sayılmaz.
 * - Sayılan maç: masada başka bir gerçek oyuncu varken ilk eli biten maç (sonradan çıkılsa ya da kopulsa da).
 * - Kayıtlı hesap (parola ya da Google / Apple) hiç sayılmaz ve durdurulmaz.
 */
import { type AccountStore, isRegistered } from './account';

/** Hesap kaydındaki sayaç. */
export interface GuestData {
  games: number;
  /** Son sayılan maçın kimliği: aynı bildirim iki kez gelirse ikinci kez sayılmaz. */
  last?: string;
}

/** İstemciye giden hak: profil yanıtındaki ve kayıt isteyen yanıttaki `misafir`. Kayıtlı hesapta yoktur. */
export interface GuestView {
  limit: number;
  left: number;
}

export const GUEST_OVER = 'Misafir maçların bitti. Online devam etmek için hesabını bağla, ilerlemen aynen kalır.';
/** Hesap anahtarı gelmedi (eski sürüm) ya da tanınmadı. */
export const GUEST_NO_ACCOUNT = 'Hesabın okunamadı — sayfayı yenileyip tekrar dene.';

/** Ayarın değeri: 1-99; başka her şey 0 (sınır yok). `canRegister`: en az bir kayıt yolu açık; değilse sınır da yok. */
export function guestLimitOf(raw: unknown, canRegister: boolean): number {
  const s = String(raw ?? '').trim();
  return canRegister && /^[1-9]\d?$/.test(s) ? Number(s) : 0;
}

export const guestView = (limit: number, games = 0): GuestView => ({ limit, left: Math.max(0, limit - games) });

/** Profil yanıtı: hesabın ham sayısı (`guestGames`, yalnız kayıtsızda) çıkar; sınır varsa yerine `misafir` konur. */
export function withGuest(body: object, limit: number): object {
  const { guestGames, ...rest } = body as { guestGames?: number };
  return limit && guestGames !== undefined ? { ...rest, misafir: guestView(limit, guestGames) } : rest;
}

/** Oda → hesap (yalnız sunucu içinden): misafirin sayılan maçı. */
export async function guestGameDone(store: AccountStore, game: string): Promise<void> {
  const rec = await store.load();
  if (!rec || isRegistered(rec) || rec.guest?.last === game) return;
  await store.save({ ...rec, guest: { games: Math.min((rec.guest?.games ?? 0) + 1, 1e6), last: game } });
}
