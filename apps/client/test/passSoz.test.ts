import { describe, expect, it } from 'vitest';
import { EMOTES, PASS, PASS_THEMES, freeReward, type PassReward } from '@kut/core';
import { ikiSatir, oyuncununSozleri, passSozSayisi, passSozu, sozSekmeleri, sozSutunu } from '../src/passSoz';

const kp = (soz?: unknown) => ({ kind: 'kp', kp: 60, ...(soz ? { soz } : {}) }) as PassReward;

describe('Küt Pass ay sözleri', () => {
  it('KP yanındaki söz okunur; söz yoksa, bozuksa ya da bu sürüm tanımıyorsa kademe yalnız KP kalır', () => {
    expect(passSozu(kp({ item: 'emote-luck', emote: 'luck' }))).toEqual({ id: 'luck', text: 'Bol şans' });
    for (const s of [undefined, {}, { emote: 'yarinki-soz' }]) expect(passSozu(kp(s))).toBeNull();
    expect(passSozu(freeReward(PASS_THEMES.kis, 6))).toBeNull(); // set parçası
  });

  it('Kış Masalı: dört kademe KP ile söz verir, kutulu kademelerle çakışmaz; tanıtımdaki sayı dörttür', () => {
    const yol = Array.from({ length: PASS.tiers }, (_, i) => [i + 1, freeReward(PASS_THEMES.kis, i + 1)] as const).filter(([, r]) => passSozu(r));
    expect(yol.map(([t, r]) => [t, r.kind === 'kp' && r.kp, passSozu(r)!.text])).toEqual([[8, 60, 'Sobayı yakın!'], [11, 80, 'Elim dondu'], [17, 80, 'Kestaneler hazır'], [26, 100, 'Kar tatili!']]);
    expect(yol.filter(([t]) => PASS_THEMES.kis.kutu!.includes(t))).toEqual([]);
    expect(passSozSayisi(PASS_THEMES.kis)).toBe(4);
  });

  it('Pass sözü yalnız sahibinde ve listenin sonunda; ay ifadesi sözlere karışmaz', () => {
    const temel = EMOTES.filter((e) => e.kind === 'say' && !e.pass).map((e) => e.id);
    expect(oyuncununSozleri([]).map((e) => e.id)).toEqual(temel);
    expect(oyuncununSozleri(['emote-kardan', 'emote-soba']).map((e) => e.id)).toEqual([...temel, 'soba']);
  });

  it('sözler üç satırı aşmaz; bugünkü 16 söz altı sütunda kalır', () => {
    expect(sozSutunu(16)).toBe(6);
    expect(sozSutunu(18)).toBe(6);
    expect(sozSutunu(20)).toBe(7);
    for (let n = 1; n <= 30; n++) expect(Math.ceil(n / sozSutunu(n))).toBeLessThanOrEqual(3);
  });

  it('21 söze kadar tek sekme; fazlasında Pass sözleri kendi sekmesinde, hiçbiri kaybolmaz', () => {
    const hepsi = EMOTES.filter((e) => e.kind === 'say');
    const yirmi = hepsi.slice(0, 20);
    expect(sozSekmeleri(yirmi)).toEqual({ soz: yirmi, pass: [] });
    const s = sozSekmeleri(hepsi);
    expect(hepsi.length).toBeGreaterThan(21);
    expect([...s.soz, ...s.pass]).toEqual(hepsi);
    expect(s.soz.some((e) => e.pass)).toBe(false);
    expect(s.pass.every((e) => e.pass)).toBe(true);
  });

  it('uzun söz en dengeli yerinden bölünür', () => {
    expect(ikiSatir('Olur böyle şeyler')).toBe('Olur böyle\nşeyler');
    expect(ikiSatir('Kestaneler hazır')).toBe('Kestaneler\nhazır');
    expect(ikiSatir('Selam!')).toBe('Selam!');
  });
});
