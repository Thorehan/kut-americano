import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * §63 siyah taş: Phaser'ın GPU efektleri (preFX/postFX) bazı Android GPU'larında nesneyi düz siyah dikdörtgene
 * çeviriyordu; `preFX.clear()` da nesneyi FX boru hattından çıkarmıyor. Parıltılar tuval dokusudur (ui/glow.ts).
 * Bu bekçi test, istemci kodunda yeniden preFX/postFX kullanılmasını önler.
 */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
}

describe('§63 GPU efekti yok', () => {
  it('istemci kodunda .preFX / .postFX / setPipeline / setPostPipeline kullanılmaz', () => {
    const src = join(__dirname, '..', 'src');
    const hits = files(src).flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .map((line, i) => ({ f, i: i + 1, line }))
        .filter(({ line }) => /\.(preFX|postFX)\b|\b(setPostPipeline|setPipeline)\s*\(/.test(line)),
    );
    expect(hits.map((h) => `${h.f}:${h.i}: ${h.line.trim()}`)).toEqual([]);
  });
});
