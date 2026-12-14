import type { GameMode, Phase } from './game';
import type { RuleOrder } from './contracts';
import { REDEEM_CODES } from './redeem';
import type { Tile } from './tiles';

/**
 * Test oyuncusu araçları (İstişare §24): gizli izleme. Yalnız test oyuncusu hesabı + şifre ile.
 * Şifrenin kendisi depoda durmaz; yalnız SHA-256 özeti (küçük harf, NFC, baştaki/sondaki boşluk yok).
 */
export const TESTER_PASS_HASH = '1a2617c9af5c308674e1eafcc0b0f24fc6d83a8d5c5eac996c194f60cc8d2915';

export function normalizeTesterPass(s: unknown): string {
  return String(s ?? '')
    .trim()
    .normalize('NFC')
    .toLocaleLowerCase('tr')
    .slice(0, 64);
}

/**
 * Hesap kaydı test oyuncusu kodunu kullanmış mı (sunucu tarafı doğrulama). §65: yapımcı yetkiyi
 * kaldırdıysa (`testerRevoked`) değil; sunucudaki bütün test ayrıcalıkları bu tek kapıdan düşer.
 */
export function isTesterRecord(rec: { redeemed?: string[]; testerRevoked?: unknown } | null | undefined): boolean {
  if (!rec || rec.testerRevoked) return false;
  return !!rec.redeemed?.some((h) => REDEEM_CODES.find((c) => c.hash === h)?.reward.tester);
}

/** §65: kaldırılan hesap test kodunu yeniden girince (açık ret metni; kullanıcı kararı). */
export const TESTER_REVOKED_TEXT = 'Bu hesabın test oyunculuğu yapımcı tarafından kaldırıldı — kod kullanılamaz';

/**
 * Bir oyuncunun ıstaka dizilimi: satır başına `cols` yuva, 2 satır; boş yuva null.
 * `step`: ıstaka eklentisi (§39 A, arka ray; üçüncü sıra, el 22 taşı bulunca takılır). Opsiyonel:
 * eski istemciler göndermez, eski sunucular yok sayar; eklentide taş yoksa hiç yazılmaz.
 */
export interface RackLayout {
  cols: number;
  slots: (number | null)[];
  step?: (number | null)[];
}

/** Eklentinin yuva sayısı (istemci 15 kullanır; gelen dizilim için üst sınır). */
export const RACK_STEP_MAX = 40;

/** Gelen dizilimi temizler: yalnız eldeki taşlar, makul boyut. */
export function cleanRack(r: unknown, hand: readonly Tile[]): RackLayout | null {
  if (!r || typeof r !== 'object') return null;
  const o = r as { cols?: unknown; slots?: unknown; step?: unknown };
  const cols = typeof o.cols === 'number' && Number.isInteger(o.cols) && o.cols >= 8 && o.cols <= 40 ? o.cols : 0;
  if (!cols || !Array.isArray(o.slots) || o.slots.length > cols * 2) return null;
  const ids = new Set(hand.map((t) => t.id));
  const seen = new Set<number>();
  const keep = (x: unknown) => {
    if (typeof x !== 'number' || !ids.has(x) || seen.has(x)) return null;
    seen.add(x);
    return x;
  };
  const slots = o.slots.map(keep);
  // eklenti bozuksa (dizi değil, çok uzun) yalnız eklenti düşer; üst sıralar korunur
  const step = Array.isArray(o.step) && o.step.length <= RACK_STEP_MAX ? o.step.map(keep) : null;
  return step?.some((x) => x !== null) ? { cols, slots, step } : { cols, slots };
}

/** Dizilimi güncel ele göre süzer (elde olmayan taş boş yuva olur). */
export function rackForHand(r: RackLayout | null, hand: readonly Tile[]): RackLayout | null {
  if (!r) return null;
  const ids = new Set(hand.map((t) => t.id));
  const keep = (x: number | null) => (x !== null && ids.has(x) ? x : null);
  const step = r.step?.map(keep);
  return step?.some((x) => x !== null) ? { cols: r.cols, slots: r.slots.map(keep), step } : { cols: r.cols, slots: r.slots.map(keep) };
}

/**
 * Test oyuncusunun oda listesinde görünen özet (§28 A). Bekleyen odalar da listelenir:
 * status 'waiting' (oyun yok ya da bitti, koltuklar bekliyor) · 'playing' (el sürüyor).
 */
export interface RoomSummary {
  code: string;
  mode: GameMode;
  match: boolean;
  table?: string;
  /** Eski sunucular göndermez: yoksa oynanıyor sayılır. */
  status?: 'waiting' | 'playing';
  /** Bekleyen odada boş koltuk: name '' ve human false (oyun başlarken bot oturur). */
  players: { name: string; human: boolean; online: boolean; score: number }[];
  /** Bekleyen odada 0. */
  round: number;
  total: number;
  /** Bekleyen odada ''. */
  contract: string;
  /** Yalnız oynanan odada. */
  phase?: Phase;
  /** Kurucunun seçtiği eller (null = tümü) ve kural sırası (bekleme ekranı için). */
  rules?: number[] | null;
  ruleOrder?: RuleOrder;
  /** Odada özel el tanımı var (§82): "özel elli oda" rozeti için. Tanım taşınmaz; `rules` yalnız hazır elleri taşır. */
  custom?: true;
  updatedAt: number;
}

/** Şifre doğru mu (yalnız özet karşılaştırılır). */
export async function testerPassOk(pass: unknown): Promise<boolean> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalizeTesterPass(pass)));
  const hex = Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
  return hex === TESTER_PASS_HASH;
}

/** Oda listesindeki eski kayıtlar (güncellenmeyen oda) bu süreden sonra düşer. */
export const ROOM_SUMMARY_TTL_MS = 2 * 60 * 60_000;
