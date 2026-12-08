import { afterEach, describe, expect, it } from 'vitest';
import { ThemeFields, setThemePreview, textureParts, textureSig, themePreviewActive, withThemePreview } from '../src/themePreview';

// §70 mağaza önizlemesi: önizleme profile yazmaz; kapanınca oyuncunun kendi görünümü (doku imzası) aynen geri gelir.
const mine: ThemeFields = { tileTheme: 'tile-klasik', feltTheme: 'felt-yesil', backTheme: 'back-cini', rackTheme: 'rack-ceviz', frame: 'frame-yok' };

afterEach(() => setThemePreview(null));

describe('§70 tema önizlemesi', () => {
  it('önizleme yokken oyuncunun kendi seçimleri', () => {
    expect(themePreviewActive()).toBe(false);
    expect(withThemePreview(mine)).toEqual(mine);
  });

  it('önizlenen öğe yalnız kendi alanını değiştirir; profil nesnesi değişmez', () => {
    const before = JSON.stringify(mine);
    setThemePreview({ rackTheme: 'rack-sedef' });
    const v = withThemePreview(mine);
    expect(v.rackTheme).toBe('rack-sedef');
    expect({ ...v, rackTheme: mine.rackTheme }).toEqual(mine);
    expect(JSON.stringify(mine)).toBe(before);
  });

  it('kapanınca doku imzası öncesi = sonrası (her tür için)', () => {
    const sig0 = textureSig(withThemePreview(mine));
    for (const o of [{ tileTheme: 'tile-mermer' }, { feltTheme: 'felt-bordo' }, { backTheme: 'back-altin' }, { rackTheme: 'rack-sedef' }, { frame: 'frame-altin' }]) {
      setThemePreview(o);
      const during = withThemePreview(mine);
      if (!('frame' in o)) expect(textureSig(during)).not.toBe(sig0);
      setThemePreview(null);
      expect(textureSig(withThemePreview(mine))).toBe(sig0);
      expect(withThemePreview(mine)).toEqual(mine);
    }
  });

  it('verilen nesne sonradan değişse de önizleme değişmez (kopya tutulur)', () => {
    const o: Partial<ThemeFields> = { feltTheme: 'felt-bordo' };
    setThemePreview(o);
    o.feltTheme = 'felt-mor';
    expect(withThemePreview(mine).feltTheme).toBe('felt-bordo');
  });

  it('yalnız değişen doku grubu yeniden çizilir (açık mağazanın dokuları yerinde kalır)', () => {
    const none = { tile: false, back: false, felt: false, rack: false };
    expect(textureParts(null, mine)).toEqual({ tile: true, back: true, felt: true, rack: true });
    expect(textureParts(mine, mine)).toEqual(none);
    expect(textureParts(mine, { ...mine, rackTheme: 'rack-sedef' })).toEqual({ ...none, rack: true });
    expect(textureParts(mine, { ...mine, feltTheme: 'felt-bordo' })).toEqual({ ...none, felt: true });
    expect(textureParts(mine, { ...mine, backTheme: 'back-altin' })).toEqual({ ...none, back: true });
    // taş arkası taşın gövdesini taşır: taş değişince arka da çizilir
    expect(textureParts(mine, { ...mine, tileTheme: 'tile-mermer' })).toEqual({ ...none, tile: true, back: true });
    // çerçeve doku değil
    expect(textureParts(mine, { ...mine, frame: 'frame-altin' })).toEqual(none);
  });

  it('aç → kapat: geri dönüşte yalnız önizlenen grup yeniden çizilir', () => {
    setThemePreview({ tileTheme: 'tile-mermer' });
    const during = withThemePreview(mine);
    setThemePreview(null);
    expect(textureParts(during, withThemePreview(mine))).toEqual({ tile: true, back: true, felt: false, rack: false });
  });
});
