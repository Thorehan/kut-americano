import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/layout', () => ({ UI: { goldHex: 'sari', muted: 'soluk' } }));

import { oyunMenuRows } from '../src/ui/oyunMenuPlan';

const cagri: string[] = [];
const f = (ad: string) => () => void cagri.push(ad);
const durdur = (o = {}) => ({ row: { label: 'Oyunu Durdur', note: 'Masadakilere sorulur', on: true, op: 'ask' as const, ...o }, run: f('durdur') });
beforeEach(() => void (cagri.length = 0));

describe('oyun içi menü: hiçbir satır kaybolmaz', () => {
  it('botlu oyunda yalnız Maçtan Çık; hepsi varken sıra eskisi gibi', () => {
    expect(oyunMenuRows({ cik: f('cik') }).map((r) => r.title)).toEqual(['Maçtan Çık']);
    const rows = oyunMenuRows({ cik: f('cik'), ogretici: f('ogretici'), durdur: durdur(), test: f('test') });
    expect(rows.map((r) => r.title)).toEqual(['Öğreticiyi baştan başlat', 'Maçtan Çık', 'Oyunu Durdur', 'Test']);
    rows.forEach((r) => r.run!());
    expect(cagri).toEqual(['ogretici', 'cik', 'durdur', 'test']);
    expect(rows.filter((r) => r.danger).map((r) => r.title)).toEqual(['Maçtan Çık']);
  });

  it('durdurma kapalıysa satır nedeniyle durur, dokunulmaz', () => {
    const [, row] = oyunMenuRows({ cik: f('cik'), durdur: durdur({ on: false, note: 'Bu elde oyun zaten durduruldu' }) });
    expect(row).toMatchObject({ title: 'Oyunu Durdur', sub: 'Bu elde oyun zaten durduruldu', subColor: 'sari' });
    expect(row.run).toBeUndefined();
  });
});
