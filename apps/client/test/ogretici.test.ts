import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/profile', () => ({ profile: () => ({}), saveProfile: () => {}, award: () => null }));
vi.mock('../src/sfx', () => ({ haptic: () => {}, sfx: {} }));
vi.mock('../src/ui/ogreticiWin', () => ({ ogreticiBitis: () => {} }));
vi.mock('../src/ui/Button', () => ({ Button: class {} }));
vi.mock('../src/ui/tasliYazi', () => ({ TasliYazi: class {} }));
vi.mock('../src/ui/ustaCiz', () => ({ ustaBust: () => {} }));
vi.mock('../src/ui/text', () => ({ panel: () => {}, txt: () => {} }));
vi.mock('../src/ui/icons', () => ({ icon: (n: string) => n }));

import { Game, addPosition, asKut, asSeri, type Action, type Color } from '@kut/core';
import { BOLUMLER, EK_KONULAR, bitenler, ogreticiBasladi, ogreticiSifirla, parcaBitti, siradaki, type OgreticiParca } from '../src/ogretici';
import { GOREV_SAYISI, ogreticiEsli, ogreticiMasasi, ogreticiTuru, setupTutorialGame, tutorialBotAction, type TutorialStage } from '../src/tutorial';

describe('öğretici ilerlemesi', () => {
  it('sıradaki bölüm: bitmeyen ilk bölüm; bitirdiğinden sonrakine öncelik verilir', () => {
    const p: { tutorialLong?: number; tutorialParts?: string[] } = {};
    expect([siradaki(p), ogreticiBasladi(p)]).toEqual([0, false]);
    expect(parcaBitti(p, 'b3')).toBe(false);
    expect([siradaki(p), siradaki(p, 2), ogreticiBasladi(p)]).toEqual([0, 3, true]);
    for (const b of ['b4', 'b5', 'b1'] as OgreticiParca[]) expect(parcaBitti(p, b)).toBe(false);
    expect(siradaki(p, 4)).toBe(1);
    expect(parcaBitti(p, 'ozel')).toBe(false);
    expect(parcaBitti(p, 'b2')).toBe(true); // beşincisi
    expect([siradaki(p), parcaBitti(p, 'b2')]).toEqual([null, false]);
    expect(p.tutorialParts).toEqual(['b3', 'b4', 'b5', 'b1', 'ozel', 'b2']);
  });

  it('12 bölümlük eski ilerleme kaybolmaz: yarıda kalan ilgili bölümden sürer, bitiren bitmiş görünür', () => {
    const say = (n: number) => [siradaki({ tutorialLong: n }), bitenler({ tutorialLong: n }).size];
    expect([0, 1, 2, 5, 6, 8, 10, 12].map(say)).toEqual([[0, 0], [0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [null, 5], [null, 8]]);
    const p = { tutorialLong: 9, tutorialParts: undefined as string[] | undefined };
    expect(parcaBitti(p, 'b5')).toBe(true);
    expect(p.tutorialLong).toBe(9);
  });

  it('Sıfırla: eski ve yeni kayıt birlikte silinir, ilk bölümden başlanır', () => {
    const p = { tutorialLong: 9, tutorialParts: ['b5', 'ozel'], kp: 5 };
    ogreticiSifirla(p);
    expect(p).toEqual({ kp: 5 });
    expect([siradaki(p), bitenler(p).size, ogreticiBasladi(p)]).toEqual([0, 0, false]);
  });

  it('bozuk kayıt öğreticiyi açmayı engellemez', () => {
    expect(siradaki({ tutorialParts: 'b1' as unknown as string[] })).toBe(0);
  });
});

/** Oyuncunun taşları: `r7` gibi; J okey. */
const RENK: Record<string, Color> = { r: 'red', y: 'yellow', b: 'blue', k: 'black' };
const kur = (stage: TutorialStage, section = 0, seed = 7) => {
  const game = new Game({ mode: ogreticiEsli(stage, section) ? 'team' : 'solo', names: ['Sen', 'A', 'B', 'C'], seed, startRound: 0, endRound: 0 });
  setupTutorialGame(game, stage, section);
  const s = game.state;
  const kullan = (spec: string) => {
    const secili = new Set<number>();
    return spec.split(' ').map((x) => {
      const t = s.players[0].hand.find((q) => !secili.has(q.id) && (x === 'J' ? q.joker : !q.joker && q.color === RENK[x[0]] && q.value === Number(x.slice(1))));
      if (!t) throw new Error(`elde yok: ${x}`);
      secili.add(t.id);
      return t.id;
    });
  };
  const ben = (a: Action) => {
    const r = game.act(0, a);
    if (!r.ok) throw new Error(JSON.stringify([a, r]));
  };
  /** Sıra bana (ya da bana sorulan isteğe) gelene kadar botları oynatır. */
  const botlar = () => {
    for (let i = 0; i < 60 && s.phase !== 'roundOver'; i++) {
      const kim = s.phase === 'claim' ? s.claim!.queue[0] : s.current;
      if (kim === 0) return;
      const r = game.act(kim, tutorialBotAction(game, kim, new Map()));
      if (!r.ok) throw new Error(JSON.stringify(r));
    }
  };
  /** Ortadan çeker: almadığım yan taş önce ötekilere sorulur, sonra taş gelir. */
  const cek = () => {
    ben({ type: 'drawDeck' });
    botlar();
  };
  const at = (x: string) => ben({ type: 'discard', tileId: kullan(x)[0] });
  const diz = (x: string) => ben({ type: 'lay', melds: [kullan(x)] });
  const isle = (x: string, meldId: number) => ben({ type: 'addToMeld', tileId: kullan(x)[0], meldId });
  const okeyAl = (x: string, meldId: number) => ben({ type: 'swapJoker', tileId: kullan(x)[0], meldId });
  return { game, s, ben, botlar, cek, kullan, at, diz, isle, okeyAl, el: () => s.players[0].hand.length };
};

describe('bölümlerin elleri gerçek kurallarla sonuna kadar oynanır', () => {
  it('2. bölüm: yan taşı al, at, ortadan çek, at', () => {
    const o = kur('long', 1);
    o.ben({ type: 'takeDiscard' });
    o.kullan('y4 y5 y6');
    o.at('k13');
    o.botlar();
    expect([o.s.phase, o.s.current]).toEqual(['draw', 0]);
    o.cek();
    o.at('r13');
  });

  it('3. bölüm: kuralı aç, sonraki sırada gelen taşla per diz', () => {
    const o = kur('long', 2);
    expect(o.game.isIslek(o.s.players[0].hand.find((t) => t.id === o.kullan('r4')[0])!)).toBe(true);
    o.diz('r7 b7 k7');
    expect(o.s.players[0].opened).toBe(true);
    o.at('r13');
    o.botlar();
    o.cek();
    o.diz('y9 y10 y11');
    o.kullan('r4');
  });

  it('4. bölüm: rakibe işle, kendine işle, okeyi al (kaptırana +50)', () => {
    const o = kur('long', 3);
    o.isle('r4', 901);
    o.isle('y12', 922);
    o.okeyAl('b9', 902);
    o.kullan('J');
    expect(o.s.extraPenalties[1]).toBe(50);
    o.at('k11');
    expect(o.s.extraPenalties[0]).toBe(0);
  });

  it('5. bölüm: iste, seri, okeyle seri, ortaya vur: el biter ve −50', () => {
    const o = kur('long', 4);
    o.botlar();
    expect([o.s.phase, o.s.claim?.queue[0]]).toEqual(['claim', 0]);
    o.ben({ type: 'claim', want: true });
    o.kullan('y5 y6 y7 y8');
    o.botlar();
    expect([o.s.phase, o.s.current]).toEqual(['draw', 0]);
    o.cek();
    o.diz('y5 y6 y7 y8');
    o.diz('J r12 r13');
    expect(o.el()).toBe(1);
    o.at('k2');
    expect(o.s.history.at(-1)).toMatchObject({ winner: 0, finishType: 'normal' });
    expect(o.s.players[0].score).toBe(-50);
  });

  it('eşli oyun: masa takımlı kurulur, ortağın perine işlenir; anlatılan puanlar motorla aynı', () => {
    expect(ogreticiMasasi('ek', 2)).toEqual({ mode: 'team', tutorial: 'ek', tutorialSection: 2 });
    expect([ogreticiMasasi('long', 0).mode, ogreticiMasasi('basic').mode, ogreticiTuru(true), ogreticiTuru('okey')]).toEqual(['solo', 'solo', 'basic', 'okey']);
    const o = kur('ek', 2);
    expect([o.s.mode, o.s.melds.find((m) => m.id === 901)?.owner]).toEqual(['team', 2]);
    o.isle('r4', 901);
    expect([o.game.isOpponent(0, 2), o.game.isOpponent(0, 1)]).toEqual([false, true]);
  });
});

describe('"Almıyoruz" denen yan taş gerçekten işe yaramaz', () => {
  type Masa = ReturnType<typeof kur>;
  const isteyip = (o: Masa) => {
    o.botlar();
    o.ben({ type: 'claim', want: true });
    o.botlar();
  };
  const YOL: [string, TutorialStage, number, (o: Masa) => void][] = [
    ['kısa', 'basic', 0, (o) => (o.diz('r7 b7 k7'), o.at('k1'), isteyip(o))],
    ['okeyle bitiş', 'okey', 0, (o) => (o.at('k12'), o.botlar())],
    ['2. bölüm', 'long', 1, (o) => (o.ben({ type: 'takeDiscard' }), o.at('k13'), o.botlar())],
    ['3. bölüm', 'long', 2, (o) => (o.diz('r7 b7 k7'), o.at('r13'), o.botlar())],
    ['5. bölüm', 'long', 4, isteyip],
  ];
  /** Yan taş: yerdeki pere uymaz, eldeki hiçbir iki taşla (okey dahil) per olmaz. */
  const yanTas = (o: Masa) => {
    expect([o.s.phase, o.s.current]).toEqual(['draw', 0]);
    const x = o.s.pendingDiscard!.tile;
    const el = o.s.players[0].hand;
    expect(x.joker || o.s.melds.some((m) => addPosition(m, x))).toBe(false);
    for (const a of el) for (const b of el) if (a.id < b.id) expect(asKut([x, a, b]) ?? asSeri([x, a, b]), `${x.color} ${x.value}`).toBeNull();
    return `${x.color} ${x.value}`;
  };

  it.each(YOL)('%s', (_ad, stage, section, oyna) => {
    const o = kur(stage, section);
    oyna(o);
    yanTas(o);
  });

  it('yazıda adı geçen ya da eli bitirtebilecek taş destenin sırasına bağlı değildir', () => {
    for (let seed = 1; seed <= 40; seed++)
      for (const [i, tas] of [[0, 'black 11'], [4, 'black 10']] as const) {
        const [, stage, section, oyna] = YOL[i];
        const o = kur(stage, section, seed);
        oyna(o);
        expect(yanTas(o), `deste ${seed}`).toBe(tas);
      }
  });

  it('kısa öğretici gerçek kurallarla sonuna kadar oynanır', () => {
    const o = kur('basic');
    YOL[0][3](o);
    o.cek();
    o.diz('y3 y4 y5 y6');
    o.isle('r4', 901);
    o.isle('r5', 901);
    o.okeyAl('b9', 902);
    o.diz('J y12 y13');
    expect(o.el()).toBe(1);
    o.at('k2');
    expect(o.s.history.at(-1)).toMatchObject({ winner: 0, finishType: 'normal' });
  });
});

describe('öğreticinin yazıları', () => {
  const src = readFileSync(new URL('../src/tutorial.ts', import.meta.url), 'utf8');
  const adimlar = src.slice(src.indexOf('const waitStep'), src.indexOf('export const GOREV_SAYISI'));
  const uzun = (s: string) => s.replace(/\{[ksmy]\d+\}/g, '##').replace(/\\/g, '').length;
  const al = (re: RegExp) => [...adimlar.matchAll(re)].map((m) => m[2]);

  it('her adım kısa: cümle iki, gerekçe dört satırı geçmez', () => {
    const cumle = [...al(/ text: (["'])(.*)\1,$/gm), ...al(/waitStep\((["'])(.*?)\1, /g)];
    const neden = al(/ why: (["'])(.*)\1,$/gm);
    // satır biçimi değişirse sayılar düşer ve bu test uyarır
    expect(cumle.length).toBeGreaterThan(50);
    expect(neden.length).toBeGreaterThan(40);
    expect(cumle.filter((x) => uzun(x) > 104)).toEqual([]);
    expect(neden.filter((x) => uzun(x) > 190)).toEqual([]);
  });

  it('hiçbir konu kaybolmaz: eski 12 bölümün anlattığı her şey yeni bölümlerde ya da ek konularda', () => {
    const yeni = adimlar.slice(adimlar.indexOf('const LONG: Section[]'));
    for (const konu of [
      '4 renktir', 'ikişer tane', 'bu taş OKEY', 'ıstakada boş bir yere', 'KÜT: aynı sayı', 'SERİ: aynı renk', "13'ten 1'e dönmez", 'en fazla 5 taş', 'en fazla 4 taş', // 1–2
      'yan taşın', 'bir taş al, oyna, bir taş at', 'ortadaki desteye dokun', 'her zaman bir taş atarsın', // 3
      'KURALI var', 'KURALI AÇMAK', 'İŞLEK taş', '+50 ceza yersin', 'İki kez dokun, yan dönsün', 'Açtığın sırada başka per inmez', 'Per Ekle → Yere Koy', 'istediğin kadar per', // 4–6
      'İŞLEMEK denir', 'senin {s9}{s10}{s11} serine', 'Gerçek {m9} sende', 'Okeyi kaptırana +50', // 7–8
      'ortadan 1 taş daha alır', "Okey eksik {k11}'in yerine", 'ortaya vurulur', '−50 puan', // 9–10
      '10 ve üstü 10', 'en DÜŞÜK puan', '+50 ek ceza', 'puanları ×2', // 11
      '14. el ÇİFT ELİ, 15. el ELDEN BİTME', 'tam 5 çiftle', 'Çifti bende', 'Elden Bit', 'ipucu yok', 'menüdeki "Kurallar"', // 12
    ])
      expect(yeni.toLocaleLowerCase('tr'), konu).toContain(konu.toLocaleLowerCase('tr'));
  });

  it('görevler: her bölümde en az üç; bölüm ve konu listeleri adımlarla aynı boyda', () => {
    expect(GOREV_SAYISI).toEqual([3, 3, 3, 3, 4]);
    expect([BOLUMLER.length, EK_KONULAR.length]).toEqual([5, 4]);
  });
});
