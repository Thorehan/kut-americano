import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '../src');
const dosyalar = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dosyalar(join(d, e.name)) : e.name.endsWith('.ts') ? [join(d, e.name)] : []));

describe('kapatma düğmeleri', () => {
  it('yazısız her çarpının dokunma alanı elle büyütülmüş (telefonda en az 44 px yükseklik)', () => {
    const satirlar = dosyalar(SRC).flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .filter((s) => /setIcon\(icon\('close'\)/.test(s))
        .map((s) => ({ yer: f.slice(SRC.length + 1), s: s.trim(), alan: /setHitSize\(([^,]+), ([^,)]+)/.exec(s) })),
    );
    expect(satirlar.length).toBeGreaterThan(20);
    expect(satirlar.filter((x) => !x.alan || Number(x.alan[2]) < 86)).toEqual([]);
  });
});
