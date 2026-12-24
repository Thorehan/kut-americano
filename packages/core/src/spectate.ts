import type { GameMode, Phase } from './game';
import type { RuleOrder } from './contracts';
import type { Tile } from './tiles';

/**
 * Test araçları (İstişare §24). Süren oyunu izleme yalnız YAPIMCI hesabına açıktır (OWNER_IDS + test şifresi, sunucuda
 * doğrulanır; testGate.ts); test oyuncusu izleyemez, oda listesi ona boş döner.
 */
/** Test kodunu kullanmış hesabın kaydındaki işaret (`redeemed`). */
export const TESTER_MARK = 'test';
/** Eski test kodunu kullanmış hesapların işareti: yalnız yetkilerini korumak için; bu kod artık kabul edilmez. */
const OLD_TESTER_MARK = 'f00da4215d5389f7ec89172949e86aaabab1e77c948f8fa35d107870fae6acf5';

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
  return !!rec.redeemed?.some((h) => h === TESTER_MARK || h === OLD_TESTER_MARK);
}

/** §65: kaldırılan hesap test kodunu yeniden girince (açık ret metni; kullanıcı kararı). */
export const TESTER_REVOKED_TEXT = 'Yapımcı bu hesabın test yetkisini kaldırdı, kod artık kullanılamaz.';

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

let passCheck: ((pass: string) => Promise<boolean>) | null = null;
/** İstemci: şifreyi sunucuya soran işlev (account.ts bağlar). */
export function bindTesterPass(fn: (pass: string) => Promise<boolean>) {
  passCheck = fn;
}
/** İstemci: şifre doğru mu (sunucuya sorulur). Nedeni de isteyen ekran account.ts `checkTesterPass`'ı kullanır. */
export async function testerPassOk(pass: unknown): Promise<boolean> {
  return passCheck ? passCheck(String(pass ?? '')) : false;
}

/** Oda listesindeki eski kayıtlar (güncellenmeyen oda) bu süreden sonra düşer. */
export const ROOM_SUMMARY_TTL_MS = 2 * 60 * 60_000;
