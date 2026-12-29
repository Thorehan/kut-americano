import type { Action, Game } from './game';
import type { Aralik, KadroTempo } from './kadro';
import { mulberry32 } from './rng';
import type { Tile } from './tiles';

/**
 * Eşleşme kadrosunun oyun temposu. Bütün süreler ve olasılıklar sunucu ayarındandır (KadroTempo); burada yalnız yapı var.
 * Bir hamlenin süresi: türünün aralığı × kararın zorluğu × kişi × bu el × elin içindeki dalga; ara sıra uzun düşünme ya da
 * hemen oynama. Kişinin temposu adından türer: aynı ad her masada aynı huydadır.
 */
export type HamleTuru = 'istek' | 'yan' | 'cek' | 'ac' | 'isle' | 'ara' | 'at';
const TURLER: readonly HamleTuru[] = ['istek', 'yan', 'cek', 'ac', 'isle', 'ara', 'at'];

/** Taş eldekilerden biriyle yan yana gelir mi (almaya değer mi diye bakılır). */
const yakin = (hand: readonly Tile[], t: Tile) =>
  t.joker || hand.some((o) => !o.joker && (o.value === t.value || (o.color === t.color && Math.abs(o.value - t.value) <= 2)));

/** Hamlenin süre türü. `surer`: bu sırada zaten bir hamle yaptı (art arda dizme / işleme). */
export function hamleTuru(game: Game, seat: number, a: Action, surer: boolean): HamleTuru {
  const s = game.state;
  switch (a.type) {
    case 'claim':
      return 'istek';
    case 'takeDiscard':
      return 'yan';
    case 'drawDeck':
      return s.pendingDiscard && yakin(s.players[seat].hand, s.pendingDiscard.tile) ? 'yan' : 'cek';
    case 'lay':
      return !s.players[seat].opened ? 'ac' : surer ? 'ara' : 'isle';
    case 'addToMeld':
    case 'swapJoker':
      return surer ? 'ara' : 'isle';
    default:
      return 'at';
  }
}

/** Kararın zorluğu (0–1): yalnız oyuncunun gördükleriyle. Okey, son taşlar ve bitmeye yakın rakip düşündürür. */
export function hamleZorlugu(game: Game, seat: number, a: Action): number {
  const s = game.state;
  const p = s.players[seat];
  const okey = p.hand.some((t) => t.joker);
  const son = (s.deck.length <= 20 ? 0.15 : 0) + (s.players.some((q) => q.seat !== seat && q.opened && q.hand.length <= 4) ? 0.2 : 0);
  let z = 0.2 + son;
  if (a.type === 'claim') {
    const t = s.claim?.tile;
    if (t?.joker) return 0.05;
    z = (t && yakin(p.hand, t) ? 0.35 : 0.05) + (a.want ? 0.15 : 0) + son;
  } else if (a.type === 'takeDiscard' || a.type === 'drawDeck') z = (a.type === 'takeDiscard' ? 0.3 : 0.15) + son;
  else {
    if (p.opened && okey) z += 0.3;
    if (p.hand.length <= 5) z += 0.2;
    if (!p.opened && a.type === 'lay') z += 0.25;
    if (a.type === 'finishDoubleOkey') z = 0.1;
  }
  return Math.min(1, z);
}

/**
 * Açılıştan sonra tek hamlede dizilen perler ayrı ayrı dizilir; sonuç aynıdır. Kural açılışı ve Elden Bitme kural gereği
 * tek hamledir, bölünmez.
 */
export function hamleParcala(game: Game, seat: number, a: Action): Action[] {
  if (a.type !== 'lay' || a.melds.length < 2 || !game.state.players[seat].opened || game.contract.mode === 'eldenBitme') return [a];
  return a.melds.map((m, i) => ({ ...a, melds: [m], ...(a.kinds ? { kinds: [a.kinds[i] ?? null] } : {}) }));
}

function adSayisi(ad: string): number {
  let h = 2166136261;
  for (const c of ad) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return h >>> 0;
}

const normal = (rand: () => number) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
/** Ortası 1 olan çarpan; uçlar kırpılır. */
const carpan = (z: number, yayilim: number) => Math.exp(Math.max(-2, Math.min(2, z)) * yayilim);

export class KadroRitmi {
  private readonly temel: number;
  private readonly huy: Record<HamleTuru, number>;
  private readonly dikkat: number;
  private round = -1;
  private el = 1;
  private dalga = 0;
  private bakti = false;
  private sinir = 0;

  constructor(
    private readonly t: KadroTempo,
    tarz: number,
    ad: string,
    private readonly rand: () => number,
  ) {
    const kisi = mulberry32(adSayisi(ad));
    this.temel = t.hiz[(tarz >> 3) & 1] * carpan(normal(kisi), t.kisi);
    this.huy = Object.fromEntries(TURLER.map((k) => [k, carpan(normal(kisi), t.kisi / 2)])) as Record<HamleTuru, number>;
    this.dikkat = tarz & 4 ? 1.2 : 0.85; // dikkatli oyuncu zor kararda daha uzun durur
  }

  /** Aralıktan süre; zor kararda üst uca kayar. */
  private aralik(a: Aralik, zorluk: number): number {
    const u = 1 / (1 + Math.exp(1.7 - 2.6 * Math.min(1, zorluk * this.dikkat) - 0.9 * normal(this.rand)));
    return a[0] + (a[1] - a[0]) * u;
  }

  private yeniEl(round: number) {
    if (round === this.round) return;
    this.round = round;
    this.el = carpan(normal(this.rand), this.t.el);
    this.dalga = 0;
    this.bakti = false;
  }

  /**
   * Hamlenin süresi (ms). `faz`: oyuncunun bu karar için hakkı olan süre, `gecen`: ondan geçen kısım; hakkı hiçbir zaman
   * aşmaz. `yeni`: bu kararın ilk hamlesi. `per`: açılışta sırayla konan per sayısı.
   */
  hamle(tur: HamleTuru, zorluk: number, round: number, faz: number, gecen: number, yeni: boolean, per = 1): number {
    const { t, rand } = this;
    this.yeniEl(round);
    if (yeni) this.sinir = Math.min(t.ust, 0.9 * faz) * (0.6 + 0.4 * rand());
    this.dalga = 0.6 * this.dalga + 0.5 * normal(rand);
    let s = this.aralik(t[tur], zorluk);
    for (let i = 1; i < per; i++) s += this.aralik(t.ara, 0.2);
    s *= this.temel * this.huy[tur] * this.el * carpan(this.dalga, t.el / 2);
    const zar = rand();
    if (zar < t.uzun[0] * (0.4 + 1.2 * zorluk)) s *= 1 + (t.uzun[1] - 1) * (0.4 + 0.6 * rand());
    else if (zar > 1 - t.an[0] * (1 - zorluk)) s = t[tur][0] * t.an[1] * (0.7 + 0.6 * rand());
    // elin ilk hamlesinde önce ıstakasına bakar
    if (!this.bakti && tur !== 'istek') {
      this.bakti = true;
      s += this.aralik(t.bak, 0.4) * this.temel;
    }
    if (tur === 'at' && rand() < t.son) s = Math.max(s, faz * (0.82 + 0.12 * rand()) - gecen);
    else {
      // rakipleri bekletme sınırı: her kararda biraz değişir, aşan süre kalan paya dağılır
      const kalan = this.sinir - gecen;
      if (s > 0.9 * kalan) s = Math.max(0, kalan) * (0.35 + 0.5 * rand());
    }
    return Math.max(0, Math.min(s, 0.97 * faz - gecen));
  }

  /** El sonunda hazır verme süresi. */
  hazir(round: number): number {
    this.yeniEl(round);
    return this.serbest(this.t.hazir);
  }

  /** Oyun bitince masada kalma süresi. */
  cikis(): number {
    return this.serbest(this.t.cikis);
  }

  private serbest(a: Aralik): number {
    const s = this.aralik(a, 0.4) * this.temel * this.el;
    return this.rand() < this.t.uzun[0] ? s * this.t.uzun[1] : s;
  }
}
