import { describe, expect, it } from 'vitest';
import { insertBlock, rackMoved } from '../src/rackBlock';

// 2 sıra × 6 sütun küçük ıstaka: yuva i → sıra floor(i/6)
const C = 6;
const rows = [Array.from({ length: C }, (_, c) => c), Array.from({ length: C }, (_, c) => C + c)];
const rack = (top: string, bottom = '......') => [...top, ...bottom].map((ch) => (ch === '.' ? null : ch.charCodeAt(0)));
const show = (slots: (number | null)[]) => {
  const s = slots.map((x) => (x === null ? '.' : String.fromCharCode(x))).join('');
  return [s.slice(0, C), s.slice(C, 2 * C)];
};
const ids = (s: string) => [...s].map((ch) => ch.charCodeAt(0));

describe('N13 — seçili blok bırakılan yere girer (A: araya girsin)', () => {
  it('blok bırakılan sütuna girer, komşular en yakın boşluğa kayar', () => {
    const slots = rack('ab.c.d');
    insertBlock(slots, rows, 0, 1, 0, ids('XY'));
    // a yerinde; b ve c sağa, ilk boşlukları doldurarak
    expect(show(slots)).toEqual(['aXYbcd', '......']);
  });

  it('öndeki taş (lead) bırakılan sütuna gelir', () => {
    const slots = rack('......');
    insertBlock(slots, rows, 0, 3, 1, ids('XYZ'));
    expect(show(slots)[0]).toBe('..XYZ.');
  });

  it('sağda yer yoksa yerinden çıkan taşlar sola kayar', () => {
    const slots = rack('.a.bcd');
    insertBlock(slots, rows, 0, 3, 0, ids('XY'));
    expect(show(slots)).toEqual(['abcXYd', '......']);
  });

  it('sıra doluysa uçtaki taş öbür sıraya, aynı uca; blok bölünmez (kullanıcının şikâyeti)', () => {
    const slots = rack('abcde.', 'fg....');
    insertBlock(slots, rows, 0, 1, 0, ids('XYZ'));
    const [top, bottom] = show(slots);
    expect(top).toBe('aXYZbc');
    // d ve e sağ uçtan alt sıranın sağ ucuna, sıraları korunarak
    expect(bottom).toBe('fg..de');
  });

  it('blok sağ uçtaysa taş sol uçtan alınır, öbür sıranın soluna', () => {
    const slots = rack('abcde.', '.....f');
    insertBlock(slots, rows, 0, 5, 1, ids('XY'));
    expect(show(slots)).toEqual(['bcdeXY', 'a....f']);
  });

  it('sıranın ucunda blok sıraya sığacak kadar içeri alınır', () => {
    const slots = rack('a.....');
    insertBlock(slots, rows, 0, 5, 0, ids('XYZ'));
    expect(show(slots)[0]).toBe('a..XYZ');
  });

  it('rastgele 500 durumda: blok bitişik, hiçbir taş kaybolmaz ya da çoğalmaz', () => {
    let seed = 13;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let k = 0; k < 500; k++) {
      const n = 1 + Math.floor(rnd() * 4);
      const block = ids('WXYZ'.slice(0, n));
      const others = ids('abcdefghij').slice(0, Math.floor(rnd() * (2 * C - n + 1)));
      const slots: (number | null)[] = Array(2 * C).fill(null);
      const free = slots.map((_, i) => i).sort(() => rnd() - 0.5);
      others.forEach((id, i) => (slots[free[i]] = id));
      const row = rnd() < 0.5 ? 0 : 1;
      const col = Math.floor(rnd() * C);
      const lead = Math.floor(rnd() * n);
      insertBlock(slots, rows, row, col, lead, block);
      const placed = slots.filter((x): x is number => x !== null);
      expect(placed.sort()).toEqual([...others, ...block].sort());
      const at = rows[row].map((i) => slots[i]);
      const p = at.indexOf(block[0]);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(at.slice(p, p + n)).toEqual(block);
      expect(p).toBe(Math.max(0, Math.min(col - lead, C - n)));
    }
  });
});

describe('ıstaka sesi — yalnız taş yer değiştirdiyse', () => {
  it('aynı yerleşim: oynamadı', () => {
    expect(rackMoved(rack('ab.c'), rack('ab.c'))).toBe(false);
  });

  it('sondaki boş yuvalar farkı hareket sayılmaz', () => {
    expect(rackMoved([1, null, 2], [1, null, 2, null, null])).toBe(false);
    expect(rackMoved([1, null, 2, null], [1, null, 2])).toBe(false);
  });

  it('taş kaydı, iki taş yer değiştirdi, taş eklendi: oynadı', () => {
    expect(rackMoved(rack('ab.c'), rack('abc.'))).toBe(true);
    expect(rackMoved(rack('ab'), rack('ba'))).toBe(true);
    expect(rackMoved([1, 2], [1, 2, null, 3])).toBe(true);
  });

  it('blok kendi yerine bırakıldı: oynamadı; bir sütun yana: oynadı', () => {
    for (const [col, moved] of [[1, false], [2, true]] as const) {
      const before = rack('aXYb..');
      const slots = before.map((x) => (x !== null && ids('XY').includes(x) ? null : x));
      insertBlock(slots, rows, 0, col, 0, ids('XY'));
      expect(rackMoved(before, slots)).toBe(moved);
    }
  });
});
