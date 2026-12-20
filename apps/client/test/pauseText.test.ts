import { expect, it } from 'vitest';
import { clockText, pauseMenuRow, pauseWindow, voteLine } from '../src/view/pauseText';

const can = (o = {}) => ({ stop: false, ask: true, team: 2, round: false, ...o });
const on = { paused: false, humans: 4 };
const names = ['Ali', 'Banu', 'Cem', 'Derya'];
const four = { names, humans: [0, 1, 2, 3], stop: false };
const P = { by: 1, staff: false, left: 272_000, go: null, ready: [false, true, false, true] };

it('menü satırı: takımın hakkı sunucudan, teklide oyuncuda yok, tester her yerde', () => {
  expect(pauseMenuRow(null, on)).toBeNull();
  expect(pauseMenuRow(can({ ask: false, why: 'tekli', team: 0 }), on)).toBeNull();
  expect(pauseMenuRow(can(), { ...on, paused: true })).toBeNull();
  expect(pauseMenuRow(can(), on)).toMatchObject({ on: true, op: 'ask', note: 'Masadakilere sorulur · takımının 2 hakkı var' });
  const kapali = (why: string) => pauseMenuRow(can({ ask: false, why }), on)!;
  expect(kapali('hak')).toMatchObject({ on: false, note: 'Takımının durdurma hakkı bitti' });
  expect(kapali('el')).toMatchObject({ on: false, note: 'Bu elde oyun zaten durduruldu' });
  expect(kapali('oylama').on).toBe(false);
  // tester: teklide de, oylama sürerken de
  for (const why of ['tekli', 'oylama']) expect(pauseMenuRow(can({ stop: true, ask: false, why }), on)).toMatchObject({ on: true, op: 'stop', label: 'Durdur' });
});

it('durmuş masa: süre, hazır sayısı, düğmeler', () => {
  const w = pauseWindow(P, four);
  expect([w.big, w.note, w.who]).toEqual(['4:32', '2/4 hazır · herkes hazır olunca hemen başlar', 'Banu istedi · masa kabul etti']);
  expect(w.buttons.map((b) => b.op)).toEqual(['ready']);
  expect(pauseWindow({ ...P, ready: [true, true, false, false] }, four).buttons.map((b) => b.op)).toEqual(['unready']);
  expect(pauseWindow(P, { ...four, stop: true }).buttons.map((b) => b.op)).toEqual(['ready', 'go', 'stop']);
});

it('3-2-1: vazgeç yalnız herkesin hazırıyla başlayan sayımda; 0 yazılmaz', () => {
  const all = [true, true, true, true];
  expect(pauseWindow({ ...P, go: 2100, ready: all }, four)).toMatchObject({ big: '3', who: 'Herkes hazır', buttons: [{ op: 'unready' }] });
  expect(pauseWindow({ ...P, go: 0 }, four)).toMatchObject({ big: '1', buttons: [] });
  expect(pauseWindow({ ...P, staff: true, go: 2100 }, { ...four, stop: true }).buttons.map((b) => b.op)).toEqual(['stop']);
});

it('tester durdurunca "tester" yazmaz; masada kalmadıysa süre yazar', () => {
  const s = { by: 1, staff: true, left: null, go: null, ready: [false, false, false, false] };
  const w = pauseWindow(s, four);
  expect([w.who, w.note, w.buttons.length]).toEqual(['Banu durdurdu', 'Banu başlatınca\noyun kaldığı yerden sürer', 0]);
  expect(JSON.stringify(w).toLowerCase()).not.toContain('tester');
  expect(pauseWindow({ ...s, left: 105_000 }, four).note).toContain('1:45');
  expect(pauseWindow({ ...s, by: 0 }, { ...four, stop: true }).buttons.map((b) => b.op)).toEqual(['go']);
});

it('oylama şeridi ve saat', () => {
  const v = { by: 1, yes: [false, true, false, false], no: [false, false, false, false] };
  expect(voteLine(v)).toBeNull();
  expect(voteLine({ ...v, yes: [true, true, false, false] })).toBe('Kabul ettin');
  expect(voteLine({ ...v, no: [true, false, false, false] })).toBe('Reddettin');
  expect(voteLine({ ...v, by: 0 })).toBe('Durdurma isteğin');
  expect([clockText(300_000), clockText(61_001), clockText(-5)]).toEqual(['5:00', '1:02', '0:00']);
});
