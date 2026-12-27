import { TABLES, TABLE_LOCKS, TUM_MASALAR, masaView, tableLock, type MasaId } from '@kut/core';
import { describe, expect, it } from 'vitest';
import { kosullar, masaAcilis, masaDurum, potEnCok } from '../src/view/masaKilit';

const v = (xp: number, wins: Partial<Record<MasaId, number>> = {}) => masaView({ xp, tables: Object.fromEntries(Object.entries(wins).map(([k, w]) => [k, { games: w!, wins: w! }])) });

describe('masa kartı', () => {
  it('kilitli masada iki koşul yazar; değer koşulu aşmaz', () => {
    const k = kosullar('esnaf', tableLock('esnaf', v(300, { caylak: 9 })), TABLES);
    expect(k).toEqual([
      { kisa: 'Masa seviyesi', uzun: 'Masa seviyesi', var: 3, gerek: 5 },
      { kisa: "Çaylak'ta kazan", uzun: "Çaylak'ta galibiyet", var: 3, gerek: 3 },
    ]);
  });
  it('her kilitli masanın koşulları çekirdekteki eşiklerden gelir, adı eksiksizdir', () => {
    for (const { id } of TUM_MASALAR) {
      const l = TABLE_LOCKS[id];
      const k = kosullar(id, tableLock(id, v(0)), TUM_MASALAR);
      expect(k.map((x) => x.gerek)).toEqual(l ? [l.level, l.wins] : []);
      if (l) expect(k[1].uzun.startsWith(TUM_MASALAR.find((t) => t.id === l.table)!.name)).toBe(true);
    }
  });
  it('arada başka masa varsa oradaki galibiyetin de sayıldığını söyler', () => {
    const yaz = (id: MasaId, liste = TUM_MASALAR) => kosullar(id, tableLock(id, v(0)), liste)[1];
    expect(yaz('aga')).toMatchObject({ kisa: "Usta'da ya da\nüstünde kazan", uzun: "Usta'da ya da üstünde galibiyet" });
    expect(yaz('aga', TABLES)).toMatchObject({ kisa: "Usta'da kazan", uzun: "Usta'da galibiyet" }); // ek masalar gösterilmiyor
    expect(yaz('ustabasi').kisa).toBe("Usta'da kazan");
    expect(yaz('pasa').kisa).toBe("Ağa'da kazan");
    // Ustabaşı'ndaki galibiyet Ağa'nın koşuluna sayılır
    expect(kosullar('aga', tableLock('aga', v(0, { usta: 2, ustabasi: 3 })), TUM_MASALAR)[1].var).toBe(5);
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
  const acik = (...t: MasaId[]) => (id: MasaId) => t.includes(id);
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
  it('eski cihaz kaydında olmayan ek masa açıksa bir kez kutlanır; birden çoksa en üstteki', () => {
    const k = { id: 'a', acik: ['caylak', 'esnaf', 'usta', 'aga'] as MasaId[], yeni: [] };
    const hepsi = acik('caylak', 'esnaf', 'usta', 'ustabasi', 'aga', 'pasa');
    const r = masaAcilis(k, 'a', hepsi);
    expect([r.kutla, r.kayit.yeni]).toEqual(['pasa', ['ustabasi', 'pasa']]);
    expect(masaAcilis(r.kayit, 'a', hepsi).kutla).toBeNull();
    // ek masalar bir süre gösterilmezse geri gelince yeniden kutlanmaz
    const ara = masaAcilis(r.kayit, 'a', acik('caylak', 'esnaf', 'usta', 'aga'));
    expect(ara.kutla).toBeNull();
    expect(masaAcilis(ara.kayit, 'a', hepsi).kutla).toBeNull();
  });
  it('sayılar geçici olarak eksik gelirse masa yeniden kutlanmaz', () => {
    const k = { id: 'a', acik: ['caylak', 'esnaf'] as MasaId[], yeni: [] };
    const r = masaAcilis(k, 'a', acik('caylak'));
    expect(masaAcilis(r.kayit, 'a', acik('caylak', 'esnaf')).kutla).toBeNull();
  });
});
