import { describe, expect, it } from 'vitest';
import { AccountStore, dropNameAudit, memoryAccounts, memoryNameAudit, nameAuditReason, nameAuditRows, routeAccountApi, syncNameAudit } from '../src';

describe('§64 kuru sayım: eski kayıtlı adlar', () => {
  it('süzgece takılan ad: ayrılmış/yapımcı taklidi ve uygunsuz; yapımcının kendi adı ve masum adlar takılmaz', () => {
    expect(nameAuditReason('Thorehan')).toBe('reserved');
    expect(nameAuditReason('Th0rehan')).toBe('reserved');
    expect(nameAuditReason('Thorehan', true)).toBeNull();
    expect(nameAuditReason('Göt Kafa')).toBe('bad');
    expect(nameAuditReason('a m k')).toBe('bad');
    expect(nameAuditReason('Bot 2')).toBe('reserved');
    for (const ok of ['Oyuncu 57612', 'Oyuncu', 'Kerem Usta', 'Sıkı Oyuncu', 'Sikke Ustası', 'Ali 907', ''])
      expect(nameAuditReason(ok), ok).toBeNull();
  });

  it('yazım yalnız durum değişince; ad değişmez; temizlenince listeden düşer; silmede düşer', async () => {
    const acc = memoryAccounts();
    const c = (await routeAccountApi('POST', '/v1/account', null, null, (id) => acc.store(id)))!;
    const { id } = c.body as { id: string };
    let saves = 0;
    const base = acc.store(id);
    const store: AccountStore = { ...base, save: async (r) => (saves++, base.save(r)) };
    const dir = memoryNameAudit();
    let dirWrites = 0;
    const counted = { ...dir, put: async (e: Parameters<typeof dir.put>[0]) => (dirWrites++, dir.put(e)), remove: async (x: string) => (dirWrites++, dir.remove(x)) };
    const setName = (display: string) => acc.map.set(id, { ...acc.map.get(id)!, nameReg: { key: display.toLowerCase(), display, at: 0 } });

    // temiz ad: hiç yazım yok
    setName('Kerem Usta');
    expect(await syncNameAudit(store, id, counted, false, 1000)).toBe(false);
    expect([saves, dirWrites]).toEqual([0, 0]);
    // eski kayıtlı uygunsuz ad: bir kez yazılır, ad değişmez
    setName('Göt Kafa');
    expect(await syncNameAudit(store, id, counted, false, 2000)).toBe(true);
    expect([saves, dirWrites]).toEqual([1, 1]);
    expect(acc.map.get(id)!.nameReg!.display).toBe('Göt Kafa');
    expect(acc.map.get(id)!.nameLost).toBeUndefined();
    expect(dir.map.get(id)).toMatchObject({ name: 'Göt Kafa', reason: 'bad', at: 2000 });
    // sonraki açılışlar: yazım yok
    for (let i = 0; i < 5; i++) await syncNameAudit(store, id, counted, false, 3000 + i);
    expect([saves, dirWrites]).toEqual([1, 1]);
    // oyuncu adını değiştirdi (temiz): listeden düşer
    setName('Kerem Usta');
    expect(await syncNameAudit(store, id, counted, false, 9000)).toBe(true);
    expect(dir.map.size).toBe(0);
    expect(acc.map.get(id)!.nameAudit).toBeUndefined();
    // yeniden takılır, sonra hesap silinir
    setName('Th0rehan');
    await syncNameAudit(store, id, counted, false, 10_000);
    expect(dir.map.get(id)?.reason).toBe('reserved');
    await dropNameAudit(acc.map.get(id)!, id, dir);
    expect(dir.map.size).toBe(0);
  });

  it('yapımcının listesi: kısa kimlik, tam kimlik yok, yapımcı(lar) hariç, en yeni önce', () => {
    const rows = nameAuditRows(
      [
        { id: 'aaaaaaaaaaaaaaaaaaaa', name: 'Göt Kafa', reason: 'bad', at: 1 },
        { id: 'bbbbbbbbbbbbbbbbbbbb', name: 'Th0rehan', reason: 'reserved', at: 5 },
        { id: 'cccccccccccccccccccc', name: 'Thorehan', reason: 'reserved', at: 9 },
      ],
      ['cccccccccccccccccccc'],
    );
    expect(rows.map((r) => r.name)).toEqual(['Th0rehan', 'Göt Kafa']);
    expect(rows[0].short).toBe('K-BBBB');
    expect(JSON.stringify(rows)).not.toContain('bbbbbbbbbbbbbbbbbbbb');
  });
});
