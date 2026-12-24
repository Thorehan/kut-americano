import { describe, expect, it } from 'vitest';
import { EMOTES, PASS, PASS_THEMES, freeReward, type Emote, type PassReward } from '@kut/core';
import { ikiSatir, oyuncununSozleri, passSozSayisi, passSozu, sozSutunu } from '../src/passSoz';

const kp = (soz?: unknown) => ({ kind: 'kp', kp: 60, ...(soz ? { soz } : {}) }) as PassReward;

describe('Küt Pass ay sözleri', () => {
  it('KP yanındaki söz okunur; söz yoksa, bozuksa ya da bu sürüm tanımıyorsa kademe yalnız KP kalır', () => {
    expect(passSozu(kp({ item: 'emote-luck', emote: 'luck' }))).toEqual({ id: 'luck', text: 'Bol şans' });
    for (const s of [undefined, {}, { emote: 7 }, { emote: 'yarinki-soz' }]) expect(passSozu(kp(s))).toBeNull();
    expect(passSozu(freeReward(PASS_THEMES.kis, 6))).toBeNull(); // set parçası
  });

  it('kapalı ay tanıtımındaki sayı yoldaki sözlerle aynı', () => {
    const n = Array.from({ length: PASS.tiers }, (_, i) => passSozu(freeReward(PASS_THEMES.kis, i + 1))).filter(Boolean).length;
    expect(passSozSayisi(PASS_THEMES.kis)).toBe(n);
  });

  it('Pass sözü yalnız sahibinde ve listenin sonunda; ay ifadesi sözlere karışmaz', () => {
    const list: Emote[] = [...EMOTES.filter((e) => !e.pass || e.kind === 'emoji'), { id: 'soba', text: 'Sobayı yakın!', kind: 'say', pass: true }];
    const temel = EMOTES.filter((e) => e.kind === 'say' && !e.pass).map((e) => e.id);
    expect(oyuncununSozleri([], list).map((e) => e.id)).toEqual(temel);
    expect(oyuncununSozleri(['emote-kardan', 'emote-soba'], list).map((e) => e.id)).toEqual([...temel, 'soba']);
  });

  it('sözler üç satırı aşmaz; bugünkü 16 söz altı sütunda kalır', () => {
    expect(sozSutunu(16)).toBe(6);
    expect(sozSutunu(18)).toBe(6);
    expect(sozSutunu(20)).toBe(7);
    for (let n = 1; n <= 30; n++) expect(Math.ceil(n / sozSutunu(n))).toBeLessThanOrEqual(3);
  });

  it('uzun söz en dengeli yerinden bölünür', () => {
    expect(ikiSatir('Olur böyle şeyler')).toBe('Olur böyle\nşeyler');
    expect(ikiSatir('Kestaneler hazır')).toBe('Kestaneler\nhazır');
    expect(ikiSatir('Selam!')).toBe('Selam!');
  });
});
