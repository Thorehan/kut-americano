import { asKut, asSeri, type Tile } from '@kut/core';
import { expect, it } from 'vitest';
import { kindNote, kindNoteSize, kindTitle, kindsField } from '../src/view/meldKind';

let id = 1;
const t = (color: 'red' | 'blue' | 'black', value: number): Tile => ({ id: id++, color, value, joker: false });
const J = (): Tile => ({ id: id++, color: null, value: 0, joker: true }) as Tile;

it('yazı yalnız tek gerçek taş + okeyli perde çıkar', () => {
  expect(kindNote(asSeri([t('red', 6), J(), J()])!)).toBe('seri');
  expect(kindNote(asKut([t('red', 6), J(), J()])!)).toBe('küt');
  expect(kindNote(asSeri([t('red', 5), J(), t('red', 7), t('red', 8)])!)).toBeNull();
  expect(kindNote(asKut([t('red', 7), t('blue', 7), J(), J()])!)).toBeNull();
  expect(kindNote(asKut([t('red', 1), t('black', 1), J()])!)).toBeNull();
  expect(kindNote({ kind: 'cift', tiles: [t('red', 5), J()] })).toBeNull();
});

it('kart adları', () => {
  expect(kindTitle(asKut([t('blue', 12), J(), J()])!)).toBe("12'li Küt");
  expect(kindTitle(asKut([t('blue', 6), J(), J()])!)).toBe("6'lı Küt");
  expect(kindTitle(asSeri([t('blue', 12), J(), J()])!)).toBe('11 · 12 · 13 Seri');
  expect(kindTitle(asSeri([t('blue', 6), J(), J()])!)).toBe('6 · 7 · 8 Seri');
});

it('seçim yoksa hamle bugünkü gibi; yazı 13 ile 17 arasında', () => {
  expect(kindsField(2, [])).toEqual({});
  expect(kindsField(2, [null, null])).toEqual({});
  expect(kindsField(3, [null, 'kut'])).toEqual({ kinds: [null, 'kut', null] });
  expect([0.2, 0.3, 0.4, 0.6].map((s) => kindNoteSize(s).font)).toEqual([13, 13, 17, 17]);
});
