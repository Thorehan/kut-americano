import { describe, expect, it } from 'vitest';
import { HAREKETSIZ, TESTER_MARK, createAccount, hareketsizDenet, hesapGoruldu, memoryAccounts } from '../src';

const DAY = 86_400_000;
const ID = 'kaaaaaaaaaaaaaaaaaaa';
const T0 = Date.UTC(2026, 11, 24);

async function world() {
  const acc = memoryAccounts();
  const st = acc.store(ID);
  await createAccount(st, ID, 'S'.repeat(40), T0);
  await hesapGoruldu(st, ID, T0);
  const denet = (now: number, acik = true, owners: string[] = []) => hareketsizDenet(st, acik, owners, now);
  return { acc, st, denet, rec: () => acc.map.get(ID)! };
}

describe('hareketsiz misafir hesap', () => {
  it('son açılış günde en çok bir kez yazılır; olmayan hesapta kayıt açılmaz', async () => {
    const { st, rec, acc } = await world();
    expect(rec().gorulme).toEqual({ id: ID, at: T0 });
    expect(await hesapGoruldu(st, ID, T0 + DAY / 2)).toBe(false);
    expect(await hesapGoruldu(st, ID, T0 + DAY)).toBe(true);
    expect(rec().gorulme!.at).toBe(T0 + DAY);
    expect(await hesapGoruldu(acc.store('yok'), 'yok', T0)).toBe(false);
    expect(acc.map.has('yok')).toBe(false);
  });

  it('24 ay dolmadan silinmez; önce uyarı, en az 30 gün sonra silme', async () => {
    const { denet, rec } = await world();
    const uyariAt = T0 + HAREKETSIZ.silMs - HAREKETSIZ.uyariMs;
    // denetimleri kendi söylediği anlarda yürüt
    let now = T0;
    for (let i = 0; i < 50 && now < uyariAt; i++) {
      const d = await denet(now);
      expect(d).toHaveProperty('sonra');
      now = (d as { sonra: number }).sonra;
      expect(rec().mail?.items ?? []).toEqual([]);
    }
    expect(now).toBe(uyariAt);
    expect(await denet(now)).toEqual({ sonra: T0 + HAREKETSIZ.silMs });
    expect(rec().mail!.items).toHaveLength(1);
    expect(await denet(T0 + HAREKETSIZ.silMs - 1)).toEqual({ sonra: T0 + HAREKETSIZ.silMs });
    expect(await denet(T0 + HAREKETSIZ.silMs)).toEqual({ sil: ID });
    expect(rec().mail!.items).toHaveLength(1);
  });

  it('alarm çok geç çalışsa bile uyarısız silinmez', async () => {
    const { denet } = await world();
    const gec = T0 + 4 * 365 * DAY;
    expect(await denet(gec)).toEqual({ sonra: gec + HAREKETSIZ.uyariMs });
    expect(await denet(gec + HAREKETSIZ.uyariMs - 1)).toHaveProperty('sonra');
    expect(await denet(gec + HAREKETSIZ.uyariMs)).toEqual({ sil: ID });
  });

  it('uyarıdan sonra açılan hesap silinmez, süre baştan başlar', async () => {
    const { st, denet, rec } = await world();
    const t = T0 + HAREKETSIZ.silMs - HAREKETSIZ.uyariMs;
    await denet(t);
    expect(await hesapGoruldu(st, ID, t + 100)).toBe(true);
    expect(rec().gorulme).toEqual({ id: ID, at: t + 100 });
    expect(await denet(T0 + HAREKETSIZ.silMs)).toHaveProperty('sonra');
    expect(await denet(T0 + 2 * HAREKETSIZ.silMs - HAREKETSIZ.uyariMs - DAY)).toHaveProperty('sonra');
  });

  it('ayar kapalıyken uyarı da silme de yok', async () => {
    const { denet, rec } = await world();
    const gec = T0 + 10 * 365 * DAY;
    expect(await denet(gec, false)).toEqual({ sonra: gec + HAREKETSIZ.denetMs });
    expect(rec().gorulme!.uyari).toBeUndefined();
    expect(rec().mail).toBeUndefined();
  });

  it('kayıtlı hesap, test oyuncusu, yapımcı ve henüz açılışı yazılmamış eski hesap kapsam dışı', async () => {
    const { acc, st, denet, rec } = await world();
    const gec = T0 + 10 * 365 * DAY;
    const base = rec();
    expect(await denet(gec, true, [ID])).toBeNull();
    acc.map.set(ID, { ...base, redeemed: [TESTER_MARK] });
    expect(await denet(gec)).toBeNull();
    const { gorulme: _, ...eski } = base;
    acc.map.set(ID, eski);
    expect(await denet(gec)).toBeNull();
    acc.map.set(ID, { ...base, auth: { ids: [{ p: 'google', h: 'x', at: T0 }] } as never });
    expect(await denet(gec)).toBeNull();
    expect(await hesapGoruldu(st, ID, gec)).toBe(false);
    expect(rec().gorulme).toBeUndefined();
  });
});
