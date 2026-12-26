import { type Action, CIFT_OPEN_PAIRS, type FinishType, Game, type GameState, type Requirement, type Tile, combos } from '@kut/core';

/**
 * Test araçları (§50, yalnız botlu oyun): eli istenen hâle getirir, bitişi oyunun kendi hamleleriyle (`game.act`)
 * yaptırır. Taş çoğalmaz ve kaybolmaz: istenen taş, bulunduğu yerdekiyle değiş tokuş edilir. Buradaki hiçbir işlev
 * çevrim içi masaya bağlı değildir; çağıran yalnız LocalController'dır.
 */
export type TestEl = 'okey' | 'ciftOkey' | 'kural' | 'sonTas';
export type TestYer = 'birinci' | 'sonuncu';

const OKEY_YOK = 'Okeyler yere inmiş: bu elde olmaz';

/** Taşın bulunduğu liste (el ya da deste); yerdeki per ve atılan taşlar sayılmaz. */
function yeri(s: GameState, t: Tile): Tile[] | null {
  return [s.deck, ...s.players.map((p) => p.hand)].find((l) => l.includes(t)) ?? null;
}

/** Koltuğun eline istenen taşları koyar; elin boyu değişmez (el küçükse büyür). `boy`: fazlası destenin altına iner. */
function elKur(s: GameState, seat: number, istenen: Tile[], boy?: number) {
  const el = s.players[seat].hand;
  for (const t of istenen) {
    if (el.includes(t)) continue;
    const kaynak = yeri(s, t);
    if (!kaynak) continue;
    const i = kaynak.indexOf(t);
    const k = el.findIndex((x) => !istenen.includes(x) && !x.joker);
    const cik = k >= 0 ? k : el.findIndex((x) => !istenen.includes(x));
    if (cik >= 0) [kaynak[i], el[cik]] = [el[cik], t];
    else {
      kaynak.splice(i, 1);
      if (kaynak !== s.deck && s.deck.length) kaynak.push(s.deck.pop()!);
      el.push(t);
    }
  }
  if (boy !== undefined)
    while (el.length > boy) {
      const k = el.findIndex((x) => !istenen.includes(x));
      if (k < 0) break;
      s.deck.unshift(el.splice(k, 1)[0]);
    }
  s.sideTaken = null;
  if (s.current === seat) s.turnJokers = el.filter((t) => t.joker).length;
}

/** Bu elin açılışında istenen perler; Elden Bitme'de elin tamamı (14 taş). */
function istekler(game: Game): Requirement[] {
  const c = game.contract;
  if (c.mode === 'ciftEli') return Array.from({ length: CIFT_OPEN_PAIRS }, () => ({ kind: 'cift', size: 2 }));
  if (c.mode === 'eldenBitme') return [{ kind: 'seri', size: 4 }, { kind: 'kut', size: 4 }, { kind: 'seri', size: 3 }, { kind: 'kut', size: 3 }];
  return c.reqs;
}

/** Kuralı açan perler: önce koltuğun kendi taşları, sonra deste, en son başkalarının eli. Okey kullanılmaz. */
export function kuralTaslari(game: Game, seat: number): Tile[][] | null {
  const s = game.state;
  const havuz = [s.players[seat].hand, s.deck, ...s.players.filter((_, i) => i !== seat).map((p) => p.hand)];
  const kul = new Set<Tile>();
  const renkler = ['red', 'yellow', 'blue', 'black'] as const;
  /** Taşın en yakın kopyası ve uzaklığı. */
  const bul = (color: string, value: number, alinan: Tile[]): { t: Tile; uzak: number } | null => {
    for (let u = 0; u < havuz.length; u++) {
      const t = havuz[u].find((x) => !x.joker && x.color === color && x.value === value && !kul.has(x) && !alinan.includes(x));
      if (t) return { t, uzak: Math.min(u, 2) };
    }
    return null;
  };
  const perler: Tile[][] = [];
  for (const r of istekler(game)) {
    const adaylar: [string, number][][] = [];
    if (r.kind === 'seri') for (const c of renkler) for (let v = 1; v + r.size <= 14; v++) adaylar.push(Array.from({ length: r.size }, (_, i) => [c, v + i]));
    else
      for (let v = 1; v <= 13; v++) {
        if (r.kind === 'cift') for (const c of renkler) adaylar.push([[c, v], [c, v]]);
        else for (const k of combos(renkler, r.size)) adaylar.push(k.map((c) => [c, v]));
      }
    let iyi: { per: Tile[]; uzak: number } | null = null;
    for (const a of adaylar) {
      const per: Tile[] = [];
      let uzak = 0;
      for (const [c, v] of a) {
        const b = bul(c, v, per);
        if (!b) break;
        per.push(b.t);
        uzak += b.uzak;
      }
      if (per.length === a.length && (!iyi || uzak < iyi.uzak)) iyi = { per, uzak };
    }
    if (!iyi) return null;
    iyi.per.forEach((t) => kul.add(t));
    perler.push(iyi.per);
  }
  return perler;
}

/** Eldeki ve destedeki okeyler; önce koltuğun kendi elindekiler, sonra deste. */
function okeyler(s: GameState, seat: number): Tile[] {
  return [s.players[seat].hand, s.deck, ...s.players.filter((_, i) => i !== seat).map((p) => p.hand)].flatMap((l) => l.filter((t) => t.joker));
}

/** Sırayı koltuğa verir, oynama anına getirir. Yarım kalan yan taş sorusu düşer (taş atılan yerde kalır). */
function siraVer(s: GameState, seat: number) {
  const once = s.players[s.current].hand;
  // elinde fazladan taş varken sırası alınan koltuk onu geri verir
  if (s.phase === 'action' && s.current !== seat && once.length > 1) s.deck.unshift(once.pop()!);
  s.claim = null;
  s.pendingDiscard = null;
  s.sideTaken = null;
  s.current = seat;
  s.phase = 'action';
  s.players[seat].openedThisTurn = false;
  s.laidThisTurn = [];
  s.addsThisTurn = {};
  s.turnJokers = s.players[seat].hand.filter((t) => t.joker).length;
}

/** Koltuğu bitişe hazırlar; dönen hamleler sırayla oynanınca el o koltukla biter. Yazı: neden olmaz. */
export function bitisHazirla(game: Game, seat: number, tur: FinishType): Action[] | string {
  const s = game.state;
  const okey = okeyler(s, seat).slice(0, tur === 'ciftOkey' ? 2 : tur === 'okey' ? 1 : 0);
  if (tur !== 'normal' && okey.length < (tur === 'ciftOkey' ? 2 : 1)) return OKEY_YOK;
  const perler = s.players[seat].opened ? [] : kuralTaslari(game, seat);
  if (!perler) return 'Kuralı açacak taş kalmadı';
  siraVer(s, seat);
  const diz = perler.flat();
  const son = okey.length ? okey : [[...s.players[seat].hand, ...s.deck].find((t) => !t.joker && !diz.includes(t))!];
  elKur(s, seat, [...diz, ...son], diz.length + son.length);
  return [
    ...(perler.length ? [{ type: 'lay', melds: perler.map((p) => p.map((t) => t.id)) } as Action] : []),
    tur === 'ciftOkey' ? { type: 'finishDoubleOkey' } : { type: 'discard', tileId: son[0].id },
  ];
}

/** Ortada taş bırakmaz: destedekiler atılan taşların altına girer, sıradaki taşını atınca el berabere biter. */
export function desteBitir(game: Game): { seat: number; hamleler: Action[] } {
  const s = game.state;
  const seat = s.current;
  const el = s.players[seat].hand;
  const cek = s.phase !== 'action' || el.length < 2;
  siraVer(s, seat);
  if (cek && s.deck.length) el.push(s.deck.pop()!);
  s.deck.forEach((t, i) => s.players[i % s.players.length].discards.unshift(t));
  s.deck = [];
  const uygun = game.legalDiscards(seat);
  return { seat, hamleler: [{ type: 'discard', tileId: (uygun.find((t) => !game.isIslek(t)) ?? uygun[0]).id }] };
}

/**
 * Bu eli son el yapar ve bitişi hazırlar: birinci için ben, sonuncu için rakip bot bitirir. Önceki ellerin puanı
 * yetmiyorsa fark, oyundaki işlek cezasıyla kapanır (puan tablosu toplamı tutsun).
 */
export function oyunBitisi(game: Game, yer: TestYer): { seat: number; hamleler: Action[] } | string {
  const s = game.state;
  const seat = yer === 'birinci' ? 0 : 1;
  const hamleler = bitisHazirla(game, seat, 'normal');
  if (typeof hamleler === 'string') return hamleler;
  s.lastRound = s.roundIndex;
  const kopya = Game.restore(JSON.parse(JSON.stringify(s)) as GameState);
  for (const h of hamleler) kopya.act(seat, h);
  const puan = kopya.state.players.map((p) => p.score);
  const ceza = (i: number, fark: number) => {
    if (fark < 0) return;
    const ek = 50 * (Math.floor(fark / 50) + 1);
    s.extraPenalties[i] += ek;
    if (s.penaltyParts) s.penaltyParts.islek[i] += ek;
  };
  // eşli oyunda takımın puanı ortak: ceza rakip takımdan bir kişiye yazılır
  const rakip = s.mode === 'team' ? [1] : [1, 2, 3];
  if (yer === 'birinci') for (const i of rakip) ceza(i, puan[0] - puan[i]);
  else ceza(0, Math.max(...rakip.map((i) => puan[i])) - puan[0]);
  return { seat, hamleler };
}

/** Elime taş ver. Dönen yazı: neden olmaz. */
export function elVer(game: Game, ne: TestEl): string | null {
  const s = game.state;
  const ben = s.players[0];
  if (ne === 'okey' || ne === 'ciftOkey') {
    const n = ne === 'okey' ? 1 : 2;
    if (ben.hand.filter((t) => t.joker).length >= n) return n === 1 ? 'Elinde zaten okey var' : 'Elinde zaten iki okey var';
    const o = okeyler(s, 0).slice(0, n);
    if (o.length < n) return OKEY_YOK;
    elKur(s, 0, o);
    return null;
  }
  if (ne === 'kural') {
    if (ben.opened) return 'Kuralı zaten açtın';
    const perler = kuralTaslari(game, 0);
    if (!perler) return 'Kuralı açacak taş kalmadı';
    // Elden Bitme: perlerin dışında yalnız atılacak taş kalabilir
    const oynuyorum = s.phase === 'action' && s.current === 0;
    elKur(s, 0, perler.flat(), game.contract.mode === 'eldenBitme' ? perler.flat().length + (oynuyorum ? 1 : 0) : undefined);
    return null;
  }
  // son taş: kural açılmış, sıra bende, elde tek taş; "Bitir!" düğmesine oyuncu basar
  const h = bitisHazirla(game, 0, 'normal');
  if (typeof h === 'string') return h;
  if (h.length > 1) {
    const r = game.act(0, h[0]);
    if (!r.ok) return r.error;
  }
  return null;
}
