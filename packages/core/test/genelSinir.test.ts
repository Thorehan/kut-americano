import { describe, expect, it } from 'vitest';
import { PencereSayaci, agAnahtari, genelSinirOku } from '../src';

describe('ayar', () => {
  it('yok ya da bozuksa kapalı', () => {
    const bozuk = [undefined, null, '', 'x', '1', '[]', 'null', '{}', '{"izle":true}', '{"istek":5}', '{"istek":[5]}', '{"istek":[0,9]}', '{"istek":[5,-1]}', '{"istek":[1.5,9]}', '{"istek":["5",9]}', '{"baska":[5,9]}', '{"istek":[5,9],"izle":1}', '{"istek":[5,9],"hesap":null}'];
    for (const x of bozuk) expect(genelSinirOku(x), String(x)).toBeNull();
  });

  it('yazılan türler okunur, yazılmayan sınırsız kalır', () => {
    expect(genelSinirOku('{"istek":[5,9]}')).toEqual({ izle: false, istek: { max: 5, ms: 9000 } });
    expect(genelSinirOku('{"ileti":[7,2],"hesap":[1,3],"izle":true}')).toEqual({ izle: true, ileti: { max: 7, ms: 2000 }, hesap: { max: 1, ms: 3000 } });
  });
});

describe('ağ anahtarı', () => {
  it('IPv4 olduğu gibi; IPv6 aynı ön ekte tek anahtar', () => {
    expect(agAnahtari('192.0.2.7')).toBe('192.0.2.7');
    expect(agAnahtari('yerel')).toBe('yerel');
    const k = agAnahtari('2001:db8:1:2:3:4:5:6');
    for (const x of ['2001:0DB8:0001:0002::9', '2001:db8:1:2::', '2001:db8:1:2:ffff:0:0:1']) expect(agAnahtari(x)).toBe(k);
    expect(agAnahtari('2001:db8:1:3::9')).not.toBe(k);
    expect(agAnahtari('2001:db8::1')).toBe(agAnahtari('2001:db8:0:0:5::'));
    expect(agAnahtari('::1')).toBe('0:0:0:0');
  });
});

describe('sayaç', () => {
  const d = { max: 2, ms: 1000 };
  it('sınıra kadar geçer, ilk aşan ayrı bildirilir, pencere bitince sıfırlanır', () => {
    const s = new PencereSayaci();
    expect([0, 1, 2, 3, 999].map((t) => s.say('a', d, t))).toEqual(['gec', 'gec', 'ilk', 'asti', 'asti']);
    expect(s.say('b', d, 999)).toBe('gec');
    expect(s.say('a', d, 1000)).toBe('gec');
  });

  it('yer dolunca yeni ağ geri çevrilmez, sayılanlar sayılmayı sürdürür', () => {
    const s = new PencereSayaci(1);
    s.say('a', d, 0);
    for (let i = 0; i < 5; i++) expect(s.say('b', d, i)).toBe('gec');
    expect([s.say('a', d, 6), s.say('a', d, 7)]).toEqual(['gec', 'ilk']);
  });
});
