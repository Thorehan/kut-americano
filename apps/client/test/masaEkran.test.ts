import { TABLES, TABLE_LOCKS, masaView, tableLock, type TableId } from '@kut/core';
import { describe, expect, it } from 'vitest';
import { kosullar, masaAcilis, masaDurum, potEnCok } from '../src/view/masaKilit';

const v = (xp: number, wins: Partial<Record<TableId, number>> = {}) => masaView({ xp, tables: Object.fromEntries(Object.entries(wins).map(([k, w]) => [k, { games: w!, wins: w! }])) });

describe('masa kartı', () => {
  it('kilitli masada iki koşul yazar; değer koşulu aşmaz', () => {
    const k = kosullar(tableLock('esnaf', v(300, { caylak: 9 })));
    expect(k).toEqual([
      { kisa: 'Masa seviyesi', uzun: 'Masa seviyesi', var: 3, gerek: 5 },
      { kisa: "Çaylak'ta kazan", uzun: "Çaylak'ta galibiyet", var: 3, gerek: 3 },
    ]);
  });
  it('her kilitli masanın koşulları çekirdekteki eşiklerden gelir, adı eksiksizdir', () => {
    for (const { id } of TABLES) {
      const l = TABLE_LOCKS[id];
      const k = kosullar(tableLock(id, v(0)));
      expect(k.map((x) => x.gerek)).toEqual(l ? [l.level, l.wins] : []);
      if (l) expect(k[1].uzun.startsWith(TABLES.find((t) => t.id === l.table)!.name)).toBe(true);
    }
  });
  it('kilit ile KP yetmezliği karışmaz: kilitli masada KP söylenmez, açık masada kilit yok', () => {
    const kapali = tableLock('esnaf', v(0));
    const acik = tableLock('esnaf', v(1000, { caylak: 3 }));
    expect(acik.open).toBe(true);
    expect(masaDurum(500, 0, kapali)).toBe('kilitli');
    expect(masaDurum(500, 499, acik)).toBe('kpaz');
    expect(masaDurum(500, 500, acik)).toBe('acik');
    expect(masaDurum(500, 0, { open: true })).toBe('kpaz'); // kilidi bilmeyen sunucu
  });
});

it('"Pot en çok" dört girişin toplamıdır (sunucunun potu: oyuncu sayısı × giriş)', () => {
  expect(TABLES.map((t) => potEnCok(t.fee))).toEqual([400, 2000, 8000, 40000]);
});

describe('yeni açılan masa', () => {
  const acik = (...t: TableId[]) => (id: TableId) => t.includes(id);
  it('ilk kayıtta ve başka hesapta kutlama yok', () => {
    const r = masaAcilis(null, 'a', acik('caylak', 'esnaf'));
    expect(r).toEqual({ kayit: { id: 'a', acik: ['caylak', 'esnaf'], yeni: [] }, kutla: null });
    expect(masaAcilis(r.kayit, 'b', acik('caylak', 'esnaf', 'usta')).kutla).toBeNull();
  });
  it('açılan masa bir kez kutlanır, seçilene kadar yeni kalır', () => {
    const ilk = masaAcilis(null, 'a', acik('caylak')).kayit;
    const r = masaAcilis(ilk, 'a', acik('caylak', 'esnaf'));
    expect(r.kutla).toBe('esnaf');
    expect(r.kayit.yeni).toEqual(['esnaf']);
    const s = masaAcilis(r.kayit, 'a', acik('caylak', 'esnaf'));
    expect(s.kutla).toBeNull();
    expect(s.kayit.yeni).toEqual(['esnaf']);
  });
  it('sayılar geçici olarak eksik gelirse masa yeniden kutlanmaz', () => {
    const k = { id: 'a', acik: ['caylak', 'esnaf'] as TableId[], yeni: [] };
    const r = masaAcilis(k, 'a', acik('caylak'));
    expect(masaAcilis(r.kayit, 'a', acik('caylak', 'esnaf')).kutla).toBeNull();
  });
});
