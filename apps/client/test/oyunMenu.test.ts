import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/layout', () => ({ UI: { goldHex: 'sari', muted: 'soluk' } }));

import { cikisBilgisi, oyunMenuRows } from '../src/ui/oyunMenuPlan';

const cagri: string[] = [];
const f = (ad: string) => () => void cagri.push(ad);
const durdur = (o = {}) => ({ row: { label: 'Oyunu Durdur', note: 'Masadakilere sorulur', on: true, op: 'ask' as const, ...o }, run: f('durdur') });
beforeEach(() => void (cagri.length = 0));

describe('oyun içi menü: hiçbir satır kaybolmaz', () => {
  it('botlu oyunda yalnız Maçtan Çık; hepsi varken çıkış en altta; öğretici bir maç değil', () => {
    expect(oyunMenuRows({ cik: f('cik') }).map((r) => r.title)).toEqual(['Maçtan Çık']);
    const rows = oyunMenuRows({ cik: f('cik'), ogretici: f('ogretici'), durdur: durdur(), test: f('test') });
    expect(rows.map((r) => r.title)).toEqual(['Öğreticiyi baştan başlat', 'Oyunu Durdur', 'Test', 'Öğreticiden Çık']);
    rows.forEach((r) => r.run!());
    expect(cagri).toEqual(['ogretici', 'durdur', 'test', 'cik']);
    expect(rows.filter((r) => r.danger).map((r) => r.title)).toEqual(['Öğreticiden Çık']);
  });

  it('durdurma kapalıysa satır nedeniyle durur, dokunulmaz', () => {
    const [row] = oyunMenuRows({ cik: f('cik'), durdur: durdur({ on: false, note: 'Bu elde oyun zaten durduruldu' }) });
    expect(row).toMatchObject({ title: 'Oyunu Durdur', sub: 'Bu elde oyun zaten durduruldu', subColor: 'sari' });
    expect(row.run).toBeUndefined();
  });
});

describe('çıkış onayı: her durumda ne olacağını söyler', () => {
  it('ceza yazısı kesilen KP ve süreyle; muaf, ilk el, öğretici ve botlu ayrı', () => {
    const ceza = cikisBilgisi({ tur: 'ceza', kp: '40 KP', dk: 5 });
    expect(ceza).toContain('• 40 KP kesilir');
    expect(ceza).toContain('• 5 dakika online oyuna giremezsin');
    expect(cikisBilgisi({ tur: 'muaf' })).toContain('ceza almazsın');
    expect(cikisBilgisi({ tur: 'ilkEl' })).toContain('maç bozulur');
    expect(cikisBilgisi({ tur: 'ogretici' })).toContain('ana menüden yeniden');
    expect(cikisBilgisi({ tur: 'botlu' })).toContain('ilerlemen kaybolur');
  });
});
