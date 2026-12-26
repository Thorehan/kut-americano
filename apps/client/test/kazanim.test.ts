import { beforeEach, describe, expect, it } from 'vitest';
import type { PassView } from '@kut/core';

// Oyun sonu penceresindeki sayaçlar: seviye, Küt Pass ve bu oyunda ilerleyen görev (yalnız gösterim).

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;

const K = await import('../src/kazanim');
const I = await import('../src/oyunIzi');
const Pass = await import('../src/pass');

beforeEach(() => mem.clear());

describe('seviye sayacı', () => {
  it('seviye içindeki yeri oyundan önce ve sonra verir', () => {
    // 3. seviye 300, 4. seviye 600 XP
    expect(K.seviyeSayaci(330, 60)).toEqual({ tur: 'seviye', sol: 'Seviye 3', sag: '+60 XP', once: 0.1, sonra: 0.3 });
  });
  it('seviye atlanınca yeni seviye yazar, çubuk dolu biter', () => {
    expect(K.seviyeSayaci(570, 60)).toMatchObject({ sol: 'Seviye 4!', once: 0.9, sonra: 1 });
    expect(K.seviyeSayaci(540, 60)).toMatchObject({ sol: 'Seviye 4!', sonra: 1 });
  });
  it('XP yoksa sayaç yok', () => expect(K.seviyeSayaci(100, 0)).toBeNull());
});

describe('pass sayacı', () => {
  it('kademe içindeki ilerleme', () => expect(K.passSayaci(1340, 20)).toEqual({ tur: 'pass', sol: 'Küt Pass · kademe 13', sag: '+20', once: 0.2, sonra: 0.4 }));
  it('kademe atlandı', () => expect(K.passSayaci(1410, 30)).toMatchObject({ sol: 'Küt Pass · kademe 14!', once: 0.8, sonra: 1 }));
  it('son kademe ve sonrası', () => {
    expect(K.passSayaci(3010, 30)).toMatchObject({ sol: 'Küt Pass · kademe 30!', sonra: 1 });
    expect(K.passSayaci(3200, 30)).toMatchObject({ sol: 'Küt Pass · kademe 30', once: 1, sonra: 1 });
  });
  it('puan yoksa sayaç yok; toplam bilinmiyorsa çubuk boş', () => {
    expect(K.passSayaci(1340, 0)).toBeNull();
    expect(K.passSayaci(null, 20)).toMatchObject({ sol: 'Küt Pass', sag: '+20', sonra: 0 });
  });
  it('bot oyununda sunucuya gitmemiş puan bir kez eklenir; çevrimiçinde oyunun puanı eklenir', () => {
    expect(Pass.passToplam(20, true)).toBeNull();
    Pass.applyPassView({ m: '2027-01', active: true, theme: 'kis', name: 'Kış Masalı', pts: 500, tier: 5, claimed: [], items: [], ends: Date.now() + 1e9, bot: 10, botCap: 120 } satisfies PassView);
    expect(Pass.passToplam(20, true)).toBe(520);
    Pass.passBotPoints(30, 'o1');
    expect(Pass.passToplam(30, false)).toBe(520);
  });
});

describe('görev sayacı', () => {
  const g = (id: string, progress: number, claimed = false) => ({ id, progress, claimed });
  const p = (daily: ReturnType<typeof g>[], weekly: ReturnType<typeof g>[] = []) => ({ tasks: { day: '', daily, week: '', weekly } }) as Parameters<typeof K.gorevSayaci>[0];
  it('ilerlemeyen ve ödülü alınan görev sayılmaz', () => {
    expect(K.gorevSayaci(p([g('d-add4', 2), g('d-game1', 1, true)]), { 'd-add4': 2 })).toBeNull();
  });
  it('bitmeye en yakın olan; tamamlanan önce gelir', () => {
    expect(K.gorevSayaci(p([g('d-rounds3', 1), g('d-add4', 3)]), { 'd-add4': 1 })).toEqual({ tur: 'gorev', sol: '4 taş işle', sag: '3 / 4', once: 0.25, sonra: 0.75 });
    expect(K.gorevSayaci(p([g('d-add4', 3)], [g('w-okey', 1)]), {})).toMatchObject({ sol: 'Okeyle bit', sag: 'Tamam ✓', sonra: 1 });
  });
  it('sürdürülen oyunda baştaki ilerleme kalır, biten oyunda silinir', () => {
    expect(I.gorevBasi('a', { x: 1 })).toEqual({ x: 1 });
    expect(I.gorevBasi('a', { x: 3 })).toEqual({ x: 1 });
    expect(I.gorevBasi('b', { x: 4 })).toEqual({ x: 4 });
    I.clearIslek();
    expect(I.gorevBasi('b', { x: 5 })).toEqual({ x: 5 });
  });
});
