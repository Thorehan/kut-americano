import { expect, it } from 'vitest';
import { BOT_RACKS, PARCA_ESYA, SURELI_ESYA, cleanRackId, isPaidPassItem, sureliAyarOf, sureliCaps, sureliField } from '../src';

const [A, B] = SURELI_ESYA;
const ist = (y: number, m: number, d: number, h = 0) => Date.UTC(y, m - 1, d, h - 3);
const ayar = (x: unknown) => sureliAyarOf({ SURELI_SATIS: JSON.stringify(x) });

it('süreli eşya: sunucu tanır, botlara ve parça havuzuna girmez, ücretli Pass eşyası değildir', () => {
  for (const id of SURELI_ESYA) expect([cleanRackId(id), (BOT_RACKS as readonly string[]).includes(id), id in PARCA_ESYA, isPaidPassItem(id)]).toEqual([id, false, false, false]);
});

it('ayar yoksa alan yok; bozuk ayar ve bozuk satır hiçbir şey satmaz', () => {
  expect(sureliField(sureliAyarOf({}), 0)).toEqual({});
  expect(sureliAyarOf({ SURELI_SATIS: 'x' })).toEqual([]);
  for (const x of [{}, [null], [{ id: A }], [{ id: 'rack-tombak', bas: '2030-03-01', son: '2030-03-02' }], [{ id: A, bas: '2030-02-30', son: '2030-03-02' }], [{ id: A, bas: '2030-03-02', son: '2030-03-01' }]]) expect(ayar(x), JSON.stringify(x)).toEqual([]);
  expect(sureliField([], 0)).toEqual({ sureli: [] });
  // sürüm listesi yalnız geçerli satırları sayar
  const iyi = { id: A, bas: '2030-03-01', son: '2030-03-02' };
  expect([null, ayar('x'), ayar([iyi, { ...iyi, id: 'x' }]), ayar([iyi, { ...iyi, id: B }])].map(sureliCaps)).toEqual([[], ['sureliSatis:0'], ['sureliSatis:1'], ['sureliSatis:2']]);
});

it('İstanbul günüyle başlar ve son günün sonunda biter; çakışan satışlar birlikte görünür', () => {
  const a = ayar([{ id: A, bas: '2030-03-05', son: '2030-03-10' }, { id: B, bas: '2030-03-10', son: '2030-03-12' }]);
  const ids = (t: number) => sureliField(a, t).sureli!.map((x) => x.id);
  const son = ist(2030, 3, 11);
  expect([ist(2030, 3, 5) - 1, ist(2030, 3, 5), son - 1, son, ist(2030, 3, 13)].map(ids)).toEqual([[], [A], [A, B], [B], []]);
  expect(sureliField(a, son - 60_000).sureli![0]).toEqual({ id: A, son, kalan: 60_000 });
});
