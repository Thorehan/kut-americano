import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareLink } from '../src/ui/htmlPrompt';

afterEach(() => vi.unstubAllGlobals());

const kur = (share?: () => Promise<void>, kopya = true) => {
  const writeText = vi.fn(() => (kopya ? Promise.resolve() : Promise.reject(new Error('izin yok'))));
  vi.stubGlobal('navigator', { ...(share ? { share: vi.fn(share) } : {}), clipboard: { writeText } });
  return writeText;
};
const paylas = () => shareLink('Küt', 'Gel!', 'https://ornek.test/?oda=ABCD');
const hata = (name: string) => () => Promise.reject(Object.assign(new Error(name), { name }));

describe('bağlantı paylaşma', () => {
  it('paylaşım menüsünde vazgeçilince bağlantı kopyalanmaz', async () => {
    const w = kur(hata('AbortError'));
    expect(await paylas()).toBe('cancelled');
    expect(w).not.toHaveBeenCalled();
  });
  it('paylaşılınca kopyalanmaz', async () => {
    const w = kur(() => Promise.resolve());
    expect(await paylas()).toBe('shared');
    expect(w).not.toHaveBeenCalled();
  });
  it('paylaşım menüsü yoksa ya da açılamazsa kopyalar', async () => {
    const w = kur();
    expect(await paylas()).toBe('copied');
    expect(w).toHaveBeenCalledWith('Gel! https://ornek.test/?oda=ABCD');
    kur(hata('NotAllowedError'));
    expect(await paylas()).toBe('copied');
    kur(undefined, false);
    expect(await paylas()).toBe('failed');
  });
});

describe('oyun sayfasının paylaşım kartı', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const og = (k: string) => new RegExp(`<meta property="og:${k}" content="([^"]*)"`).exec(html)?.[1];
  it('başlık, açıklama ve görsel var; asıl adres yazmaz (oda kodu düşmesin)', () => {
    expect(og('title')).toBe('Küt: Kural Okey');
    expect(og('description')).toBeTruthy();
    expect(og('image')).toBe('https://kuralokey.com/paylasim.jpg');
    expect(og('url')).toBeUndefined();
    expect(html).not.toContain('rel="canonical"');
  });
  it('görsel dosyası sitede duruyor', () => {
    expect(readFileSync(new URL('../../site/public/paylasim.jpg', import.meta.url)).length).toBeGreaterThan(10_000);
  });
});
