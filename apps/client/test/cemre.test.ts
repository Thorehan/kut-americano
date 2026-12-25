import { describe, expect, it } from 'vitest';
import { EMOTES, PASS, PASS_THEMES, freeReward, isPaidPassItem, ucretliKademeler, ucretliOdul, type PassView } from '@kut/core';
import { CEMRE_ISTAKA_IDS, cemreIstaka } from '../src/cemreEsya';
import type { ThemeKind } from '../src/profile';
import { BACK_STYLES, FELT_DECO, FELT_STYLES, TILE_STYLES, rackVar } from '../src/textures';
import { CEMRE_CERCEVE } from '../src/ui/cemreCerceve';
import { WINTER_NAME, isWinter } from '../src/ui/kisCiz';
import { PASS_FACES } from '../src/ui/yuzler';

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;
const { SETS, THEMES, magazaSetleri, magazaTemalari, profile, resetProfile } = await import('../src/profile');
const { applyPassView } = await import('../src/pass');

const cemre = PASS_THEMES.cemre;
const ad = (id: string) => THEMES.find((t) => t.id === id)?.name;
/** Eşyanın bu istemcide kendi çizimi var mı. */
const cizimi = (id: string): boolean => {
  if (id.startsWith('tile-')) return !!TILE_STYLES[id]?.ciz;
  if (id.startsWith('back-')) return !!BACK_STYLES[id]?.ciz;
  if (id.startsWith('felt-')) return !!FELT_STYLES[id] && !!FELT_DECO[id];
  if (id.startsWith('rack-')) return cemreIstaka(id) && rackVar(id);
  if (id.startsWith('frame-')) return !!CEMRE_CERCEVE[id];
  if (id.startsWith('yuz-')) return PASS_FACES.some((f) => f.item === id);
  return isWinter(id.replace('emote-', ''));
};

describe('Küt Pass · Cemre', () => {
  it('ücretsiz yol onaylanan adlarla, hepsinin çizimi var', () => {
    expect(Object.values(cemre.set).map(ad)).toEqual(['Eriyen Kar', 'Düşen Cemre', 'İlk Cemre', 'Bahar Çayırı', 'Cemre Halkası']);
    expect(cemre.emotes.map((e) => WINTER_NAME[e])).toEqual(['Filizlenen', 'Cemre']);
    expect(Object.entries(cemre.ekler!).map(([k, id]) => [+k, ad(id) ?? PASS_FACES.find((f) => f.item === id)?.ad])).toEqual([[1, 'Yağmurluklu'], [14, 'Çiçekçi'], [20, 'Filiz'], [23, 'Bahçıvan']]);
    for (const id of [...Object.values(cemre.set), ...cemre.emotes, ...Object.values(cemre.ekler!)]) expect(cizimi(id), id).toBe(true);
    for (let t = 1; t <= PASS.tiers; t++) expect(freeReward(cemre, t).kind).toBe(freeReward(PASS_THEMES.kis, t).kind);
  });

  it('ücretli yolda boş kademe yok; her eşyanın adı ve çizimi var, KP ile satılmaz', () => {
    expect(ucretliKademeler(cemre)).toHaveLength(30);
    const adlar = Object.fromEntries(Object.entries(cemre.paid.esyalar!).map(([k, id]) => [k, ad(id) ?? WINTER_NAME[id.replace('emote-', '')]]));
    expect(adlar).toEqual({ 5: 'Çiğ Damlası', 6: 'Çiçek veren', 10: 'Kelebek', 13: 'Kardelen', 14: 'Yağmur', 18: 'Hapşıran', 19: 'Kırlangıç', 22: 'Gökkuşağı', 25: 'Nergis', 26: 'Dere Kenarı', 27: 'Üç Cemre', 29: 'Leylek' });
    expect(ad(cemre.paid.ana!.item)).toBe('Kardelen Vakti');
    for (const id of [...Object.values(cemre.paid.set), ...Object.values(cemre.paid.esyalar!), cemre.paid.ana!.item]) {
      expect([cizimi(id), isPaidPassItem(id)], id).toEqual([true, true]);
      if (!id.startsWith('emote-')) expect(THEMES.find((t) => t.id === id), id).toMatchObject({ price: 0, pass: 'cemre', ucretli: true });
    }
    for (const t of [4, 28]) expect(ucretliOdul(cemre, t)).toMatchObject({ tur: 'ana', urun: 'rack-cemre-kardelen' });
  });

  it('mağazadaki her Cemre eşyası Pass tablosunda bir kez geçer', () => {
    const tablo = [...Object.values(cemre.set), ...Object.values(cemre.ekler!), ...Object.values(cemre.paid.set), ...Object.values(cemre.paid.esyalar!), cemre.paid.ana!.item].filter((i) => !/^(yuz|emote)-/.test(i));
    expect(new Set(tablo).size).toBe(tablo.length);
    expect(THEMES.filter((t) => t.pass === 'cemre').map((t) => t.id).sort()).toEqual([...tablo].sort());
    expect([...SETS.find((s) => s.id === 'set-cemre')!.items].sort()).toEqual(Object.values(cemre.set).sort());
    expect([...CEMRE_ISTAKA_IDS].sort()).toEqual(tablo.filter((i) => i.startsWith('rack-')).sort());
  });

  it('ayı gelmeden mağazada görünmez; ayında ücretsiz eşyaları, sahibine her zaman görünür', () => {
    const TUR: ThemeKind[] = ['tile', 'back', 'rack', 'felt', 'frame'];
    const gorunen = () => TUR.flatMap((k) => magazaTemalari(k)).filter((t) => t.pass === 'cemre').map((t) => t.id);
    const set = () => magazaSetleri().some((s) => s.id === 'set-cemre');
    const ay = (theme: string, m: string) => applyPassView({ m, active: true, theme, name: '', pts: 0, tier: 0, claimed: [], items: [], ends: 0, bot: 0, botCap: 120 } as unknown as PassView);
    resetProfile();
    ay('kis', '2027-01');
    expect([gorunen(), set(), magazaSetleri().some((s) => s.id === 'set-kis')]).toEqual([[], false, true]);
    profile().ownedThemes.push('rack-cemre', 'frame-cemre-nergis');
    expect([gorunen().sort(), set()]).toEqual([['frame-cemre-nergis', 'rack-cemre'], true]);
    resetProfile();
    ay('cemre', '2027-02');
    expect([gorunen().sort(), set()]).toEqual([[...Object.values(cemre.set), 'frame-cemre-filiz'].sort(), true]);
  });

  it('on söz balona sığacak boyda (Ocak’ın en uzunu 16 harf)', () => {
    const soz = [...Object.values(cemre.sozler!), ...Object.values(cemre.paid.sozler!)].map((id) => EMOTES.find((e) => e.id === id)!.text);
    expect(soz).toHaveLength(10);
    for (const s of soz) expect(s.length, s).toBeLessThanOrEqual(16);
  });
});
