import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { paylasAdresi } from '../src/paylasAdresi';

const yer = (u: string) => new URL(u) as unknown as Location;
const CANLI = yer('https://thorehan.github.io/kut-americano/');
const YENI = yer('https://oyna.kuralokey.com/');
const YEREL = yer('http://localhost:5173/');
const kok = join(__dirname, '..');

describe('paylaşım adresleri', () => {
  it('canlı oyunda kısa adres; oda ile arkadaş ayrı kalır', () => {
    for (const adres of [CANLI, YENI]) {
      expect(paylasAdresi('oda', 'ABCD', adres, false)).toBe('https://kuralokey.com/oda/ABCD');
      expect(paylasAdresi('davet', 'KOD23456', adres, false)).toBe('https://kuralokey.com/davet/KOD23456');
    }
  });

  it('telefon uygulamasında da kısa adres (sayfanın adresi telefonun içini gösterir)', () => {
    expect(paylasAdresi('oda', 'ABCD', yer('https://localhost/'), true)).toBe('https://kuralokey.com/oda/ABCD');
  });

  it('benzer alan adı canlı sayılmaz', () => {
    expect(paylasAdresi('oda', 'ABCD', yer('https://oyna.kuralokey.com.ornek.test/'), false)).toBe('https://oyna.kuralokey.com.ornek.test/?oda=ABCD');
  });

  it('yerel denemede ve ağdaki telefonda sayfanın kendi adresi', () => {
    expect(paylasAdresi('oda', 'ABCD', YEREL, false)).toBe('http://localhost:5173/?oda=ABCD');
    expect(paylasAdresi('davet', 'KOD', yer('http://192.168.1.5:5173/oyun/'), false)).toBe('http://192.168.1.5:5173/oyun/?davet=KOD');
  });

  it('site iki yolu da oyunun okuduğu adrese çevirir', () => {
    const y = readFileSync(join(kok, '../site/public/_redirects'), 'utf8');
    for (const t of ['oda', 'davet']) expect(y).toMatch(new RegExp(`^/${t}/:kod (${CANLI.href}|${YENI.href})\\?${t}=:kod 302\\r?$`, 'm'));
    const menu = readFileSync(join(kok, 'src/scenes/MenuScene.ts'), 'utf8');
    expect(menu).toContain(".get('oda')");
    expect(menu).toContain("params.get('davet') ?? params.get('arkadas')");
  });

  it('paylaşım adresi yalnız ortak dosyada kurulur', () => {
    const dosyalar = readdirSync(join(kok, 'src'), { recursive: true }).map(String).filter((f) => f.endsWith('.ts') && f !== 'paylasAdresi.ts');
    const elle = dosyalar.filter((f) => /\$\{location\.(origin|pathname)\}[^`]*\?(oda|davet)=/.test(readFileSync(join(kok, 'src', f), 'utf8')));
    expect(elle).toEqual([]);
  });
});
