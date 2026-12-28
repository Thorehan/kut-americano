import { describe, expect, it } from 'vitest';
import {
  EK_MASALAR,
  EK_MASA_KAPALI,
  type MMClientMsg,
  type MMServerMsg,
  type MasaId,
  type MasaView,
  Matchmaker,
  QueueGate,
  TABLES,
  TUM_MASALAR,
  applyMasaGame,
  cleanTable,
  ekMasaAcik,
  lockText,
  masaView,
  onlineXpForLevel,
  tableFee,
  tableLock,
} from '../src';

const at = (level: number, wins: Partial<Record<MasaId, number>> = {}): MasaView =>
  masaView({ xp: onlineXpForLevel(level), tables: Object.fromEntries(Object.entries(wins).map(([k, w]) => [k, { games: w, wins: w }])) });
const acik = (t: MasaId, v: MasaView) => tableLock(t, v).open;

describe('ek masalar', () => {
  it('eski dört masa yerinde; ek masalar ücret sırasına girer', () => {
    expect(TABLES.map((t) => [t.id, t.fee])).toEqual([['caylak', 100], ['esnaf', 500], ['usta', 2000], ['aga', 10000]]);
    expect(TUM_MASALAR.map((t) => [t.id, t.fee])).toEqual([['caylak', 100], ['esnaf', 500], ['usta', 2000], ['ustabasi', 5000], ['aga', 10000], ['pasa', 25000]]);
    for (const m of EK_MASALAR) {
      expect(cleanTable(m.id)).toBe(m.id);
      expect(tableFee(m.id)).toBe(m.fee);
      expect(lockText(m.id, at(1))).toContain(`${m.name} masası kilitli`);
    }
    expect(cleanTable('yok')).toBe('caylak');
  });

  it('koşullar: iki şart birden', () => {
    expect(acik('ustabasi', at(13, { usta: 4 }))).toBe(true);
    expect(acik('ustabasi', at(12, { usta: 4 }))).toBe(false);
    expect(acik('ustabasi', at(13, { usta: 3 }))).toBe(false);
    expect(acik('pasa', at(20, { aga: 10 }))).toBe(true);
    expect(acik('pasa', at(19, { aga: 10 }))).toBe(false);
    expect(acik('pasa', at(20, { aga: 9, ustabasi: 50 }))).toBe(false);
  });

  it('üst masadaki galibiyet alt masanın koşuluna sayılır, tersi sayılmaz', () => {
    expect(tableLock('aga', at(15, { usta: 4, ustabasi: 4 }))).toMatchObject({ open: true, wins: { table: 'usta', need: 8, have: 8 } });
    expect(acik('usta', at(10, { aga: 5 }))).toBe(true);
    expect(acik('usta', at(10, { caylak: 99, esnaf: 4 }))).toBe(false);
  });

  it('kilit yazısı, arada masa varsa üstteki galibiyetin de sayıldığını söyler', () => {
    expect(lockText('aga', at(15, { usta: 1, ustabasi: 2 }))).toBe('Ağa masası kilitli: Usta masasında ya da üstünde galibiyet 3/8 · Çaylak masasını seçebilirsin');
    for (const id of ['esnaf', 'usta', 'ustabasi', 'pasa'] as const) expect(lockText(id, at(1))).not.toContain('üstünde');
  });

  it('eskiden açık olan hiçbir masa kapanmaz', () => {
    const eski: [MasaId, number, MasaId, number][] = [['esnaf', 5, 'caylak', 3], ['usta', 10, 'esnaf', 5], ['aga', 15, 'usta', 8]];
    for (const [id, level, table, n] of eski)
      for (let l = 1; l <= 22; l++) for (let w = 0; w <= 12; w++) if (l >= level && w >= n) expect(acik(id, at(l, { [table]: w }))).toBe(true);
  });

  it('ek masa sayacı olmayan eski kayıtta hata yok, eksik sayaç 0', () => {
    const eski = { xp: 0, level: 20, tables: Object.fromEntries(TABLES.map((t) => [t.id, { games: 9, wins: 9 }])) } as MasaView;
    expect(TUM_MASALAR.map((t) => acik(t.id, eski))).toEqual([true, true, true, true, true, false]);
    expect(tableLock('pasa', eski).wins).toEqual({ table: 'aga', need: 10, have: 9 });
  });

  it('yanıtta ek masa yalnız orada oynanmışsa bulunur', () => {
    expect(Object.keys(masaView(undefined).tables)).toEqual(TABLES.map((t) => t.id));
    expect(masaView({ xp: 0, tables: { pasa: { games: 2, wins: 1 } } }).tables).toMatchObject({ aga: { games: 0, wins: 0 }, pasa: { games: 2, wins: 1 } });
    expect(masaView({ xp: 0, tables: { pasa: { games: 2, wins: 1 } } }).tables).not.toHaveProperty('ustabasi');
  });

  it('ek masa oyunu yalnız kendi sayacını ekler, ötekilere dokunmaz', () => {
    const once = { xp: 50, tables: { usta: { games: 7, wins: 4 } } };
    expect(applyMasaGame(once, { id: 'a', table: 'ustabasi', win: true, xp: 10 })).toEqual({ xp: 60, tables: { usta: { games: 7, wins: 4 }, ustabasi: { games: 1, wins: 1 } }, last: 'a' });
  });

  it('ek masanın kendi sırası var; maç o masayla kurulur', async () => {
    const kuruldu: string[] = [];
    const mm = new Matchmaker(async (p, _pref, table) => (kuruldu.push(table), { code: 'ABCD', tickets: p.map(() => 't') }));
    const oyuncu = () => ({ got: [] as MMServerMsg[], send(m: MMServerMsg) { this.got.push(m); } });
    const [a, b] = [[1, 2, 3, 4].map(oyuncu), oyuncu()];
    mm.handle(b, { t: 'queue', name: 'B', table: 'aga' });
    a.forEach((c, i) => mm.handle(c, { t: 'queue', name: `A${i}`, table: 'pasa' }));
    a.forEach((c) => mm.handle(c, { t: 'accept' }));
    await new Promise((r) => setTimeout(r));
    expect(kuruldu).toEqual(['pasa']);
    expect(b.got.some((m) => m.t === 'match')).toBe(false);
    mm.dispose();
  });

  it("kapatma ayarı: yalnız 'dur' kapatır; kapalıyken ek masa Çaylak'a düşmeden geri çevrilir, eski masalar işler", async () => {
    expect([undefined, '', '1', 'dur', ' dur '].map(ekMasaAcik)).toEqual([true, true, true, false, false]);
    const kos = async (ekMasa: boolean | undefined, table: MasaId) => {
      const girdi: MMClientMsg[] = [];
      const yanit: MMServerMsg[] = [];
      const kapi = new QueueGate({ login: false, ekMasa, facts: async () => ({ registered: true, masa: at(20, { aga: 10 }) }), alive: () => true, run: (m) => void girdi.push(m), send: (m) => void yanit.push(m) });
      await kapi.receive({ t: 'queue', name: 'A', table, acc: 'x' });
      return { girdi: girdi.length, yanit };
    };
    for (const m of EK_MASALAR) {
      expect(await kos(false, m.id)).toEqual({ girdi: 0, yanit: [{ t: 'matchFailed', requeued: false, message: EK_MASA_KAPALI }] });
      expect(await kos(undefined, m.id)).toEqual({ girdi: 1, yanit: [] });
    }
    for (const t of TABLES) expect((await kos(false, t.id)).girdi).toBe(1);
  });
});
