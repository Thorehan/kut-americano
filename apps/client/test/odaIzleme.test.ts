import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('oda izleme listesi yalnız yapımcı hesabında çizilen satırdan açılır', () => {
  const kod = readFileSync(new URL('../src/ui/tester.ts', import.meta.url), 'utf8');
  expect(kod.match(/showRoomList\(/g)).toHaveLength(2); // satır ve işlevin kendisi
  expect(kod).toMatch(/\.\.\.\(isOwnerAccount\(\)\s*\? \[\s*\{\s*title: 'Odaları gizlice izle',[^\]]*showRoomList\(/);
});
