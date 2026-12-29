import { describe, expect, it } from 'vitest';
import { profile } from '../src/profile';
import { GORUNUM_PAKETLERI, ILK_ALIM, KP_AL_ACIK, KP_PAKETLERI, fazlaYuzde, kpAlGorunur, kpAlOnizle, kpBirTl, paketTemasi, sendeOlan, tekTekToplam, tlYaz } from '../src/paketler';

describe('KP Al paketleri', () => {
  it('sekme gizli: yalnız test oyuncusu, kendisi açınca görür', () => {
    const p = profile();
    const eski = p.tester;
    expect(KP_AL_ACIK).toBe(false);
    p.tester = false;
    kpAlOnizle(true);
    expect(kpAlGorunur()).toBe(false);
    p.tester = true;
    expect(kpAlGorunur()).toBe(true);
    kpAlOnizle(false);
    expect(kpAlGorunur()).toBe(false);
    p.tester = eski;
  });
  it('KP paketleri: miktar, fiyat ve "fazla" oranı onaylı levhadaki gibi', () => {
    expect(KP_PAKETLERI.map((p) => [p.kp, tlYaz(p.kurus), fazlaYuzde(p), kpBirTl(p)])).toEqual([
      [5000, '29,99 TL', 0, 166],
      [12000, '59,99 TL', 19, 200],
      [30000, '129,99 TL', 38, 230],
    ]);
  });
  it('"En avantajlı" son pakette doğru kalır', () => {
    const oran = KP_PAKETLERI.map(kpBirTl);
    expect(Math.max(...oran)).toBe(oran[oran.length - 1]);
  });
  it('görünümlü paketler: fiyat ve tek tek toplam', () => {
    expect(GORUNUM_PAKETLERI.map((p) => [p.ad, p.kp, tlYaz(p.kurus), tekTekToplam(p)])).toEqual([
      ['Merhaba Paketi', 4000, '29,99 TL', 11000],
      ['Keyif Paketi', 12000, '79,99 TL', 35000],
      ['Şölen Paketi', 20000, '134,99 TL', 57000],
    ]);
  });
  it('paketteki her görünüm mağazada KP ile alınabilen bir temadır', () => {
    for (const id of [ILK_ALIM.tema, ...GORUNUM_PAKETLERI.flatMap((p) => p.temalar)]) {
      const t = paketTemasi(id);
      expect(t.price, id).toBeGreaterThan(0);
      expect(t.requires, id).toBeUndefined();
    }
  });
  it('sende olan parçanın yerine mağaza fiyatı kadar KP yazılır', () => {
    const [merhaba] = GORUNUM_PAKETLERI;
    expect(sendeOlan(merhaba, () => false)).toEqual({ adet: 0, kp: 0 });
    expect(sendeOlan(merhaba, (id) => id !== 'rack-mese')).toEqual({ adet: 2, kp: 4500 });
  });
});
