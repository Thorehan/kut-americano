import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTRACTS, asKut, asSeri, createTileSet, layoffRefusalMsg, type Color, type Tile } from '@kut/core';
import { cardDescription } from '../src/ui/roomRules';
import { isaretle, satirla, tasIsareti, tasVar } from '../src/view/tasliYazi';

const olc = (s: string) => s.length * 10;
const yaz = (l: ReturnType<typeof satirla>) => l.map((s) => s.ogeler.map((o) => ('yazi' in o ? o.yazi : tasIsareti({ ...o.tas, joker: false }))).join(''));
const t = (color: Color, value: number, id = value): Tile => ({ id, color, value, joker: false });
const RENK = /kırmızı|sarı|mavi|siyah/i;

describe('yazı içinde taş resmi: metin', () => {
  it('her taş işarete ve geri çevrilir; okey yazı kalır', () => {
    for (const x of createTileSet()) {
      const s = tasIsareti(x);
      if (x.joker) expect(s).toBe('Okey');
      else expect(satirla(s, olc, 20, 500)[0].ogeler).toEqual([{ tas: { color: x.color, value: x.value }, x: 0, w: 20 }]);
    }
    expect(tasVar('İki {k8}')).toBe(true);
    expect(tasVar('İki sekiz {x}')).toBe(false);
  });
  it('çekirdeğin ret metinlerinde renk adı kalmaz', () => {
    const perler = [asSeri([t('red', 3), t('red', 4), t('red', 5)])!, asKut([t('red', 9, 1), t('blue', 9, 2), t('black', 9, 3)])!];
    let n = 0;
    for (const m of perler)
      for (const x of createTileSet()) {
        const why = layoffRefusalMsg(m, x);
        if (!why) continue;
        n++;
        const s = isaretle(why.parts);
        expect(s).not.toMatch(RENK);
        if (!x.joker) expect(s.startsWith(tasIsareti(x))).toBe(true);
      }
    expect(n).toBeGreaterThan(50);
  });
  it('öğreticinin ekrana çıkan yazılarında renk adıyla taş kalmaz', () => {
    const src = readFileSync(new URL('../src/tutorial.ts', import.meta.url), 'utf8');
    const kod = src.replace(/^\s*(\/\/|\*|\/\*).*$/gm, '').replace(/ \/\/ .*$/gm, '');
    expect(kod.match(/(kırmızı|sarı|mavi|siyah)[ ,-]+(\d|ve|kırmızı|sarı|mavi|siyah)/gi)).toBeNull();
    for (const [, v] of kod.matchAll(/\{[ksmy](\d+)\}/g)) expect(Number(v)).toBeLessThanOrEqual(13);
    expect(kod).toContain('Taşlar 4 renktir: {k3}{s3}{m3}{y3}.');
  });
  it('kural kartının örneği taşla yazılır, açıklamanın kalanı aynıdır; özel elde taş yoktur', () => {
    expect(cardDescription(CONTRACTS[0])).toBe('Aynı sayıdan 3 farklı renk taş aç (ör. {k7}{s7}{m7}).');
    for (const c of CONTRACTS) {
      const s = cardDescription(c);
      expect(tasVar(s)).toBe(c.description.includes('ör.'));
      expect(s).not.toMatch(RENK);
      expect(s.split(' (ör.')[0]).toBe(c.description.split(' (ör.')[0]);
    }
  });
});

describe('yazı içinde taş resmi: satırlar', () => {
  it('sığan yazı tek satır; taşlar yazının arasında, boşluklar korunur', () => {
    const [s, ...kalan] = satirla('{y7} bu seriye {k3} ya da {k7} işlenir.', olc, 20, 1000);
    expect(kalan).toEqual([]);
    expect(yaz([s])).toEqual(['{y7} bu seriye {k3} ya da {k7} işlenir.']);
    expect(s.ogeler.map((o) => o.x)).toEqual([0, 20, 130, 150, 220, 240]);
    expect(s.w).toBe(20 + 110 + 20 + 70 + 20 + 90);
  });
  it('taş ve eki aynı satırda kalır, hiçbir satır genişliği aşmaz', () => {
    const metin = "Yan çevirdiğin {k4}'ü, sonra {k5}'i Bot 1'in {k1}{k2}{k3} serisine işle: seç → seriye dokun.";
    for (let w = 120; w <= 600; w += 20) {
      const l = satirla(metin, olc, 20, w);
      const y = yaz(l);
      expect(y.join(' ')).toBe(metin);
      expect(y.some((x) => /^'|^[,.]/.test(x))).toBe(false);
      expect(y.some((x) => x.includes('{k1}{k2}{k3}'))).toBe(true);
      for (const s of l) expect(s.w).toBeLessThanOrEqual(w);
    }
  });
  it('satır sonu işareti yeni satır açar', () => {
    expect(yaz(satirla('Okey {m6} yerine geçecek.\nKilitli.', olc, 20, 1000))).toEqual(['Okey {m6} yerine geçecek.', 'Kilitli.']);
  });
});
