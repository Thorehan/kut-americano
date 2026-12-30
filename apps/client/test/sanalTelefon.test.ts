import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error düz JS araç dosyası
import { izliDosyalar } from '../tools/cihaz-testi/paket-denetle.mjs';
// @ts-expect-error düz JS araç dosyası
import { ciktiOku, karar, ozetYaz, PROFILLER } from '../tools/cihaz-testi/sanal.mjs';

const AKISLAR = resolve(__dirname, '../../../.github/workflows');
const oku = (f: string) => readFileSync(join(AKISLAR, f), 'utf8').replace(/\r\n/g, '\n');
const TAM = { surum: 1, durum: 'bitti', asama: 'sonuc', el: 5, toplamEl: 5, hamle: 320, hatalar: [] as string[], neden: '', sureSn: 400, enUzunDurgunSn: 9 };
const yazi = (s: object, son = 'OK (1 test)') => `INSTRUMENTATION_STATUS_CODE: 1\r\nINSTRUMENTATION_STATUS: kutSonuc=${JSON.stringify(s)}\r\nINSTRUMENTATION_STATUS_CODE: 0\r\n\r\n${son}\r\n`;
const nedenler = (s: object, son?: string, kayit?: string) => karar(ciktiOku(yazi(s, son)), kayit);

describe('sanal telefonda oyun testi', () => {
  it('baştan sona oynanan oyun geçer', () => {
    expect(nedenler(TAM)).toEqual([]);
    expect(ozetYaz('eski-kucuk', { sonuc: TAM }, [])).toContain('Geçti');
  });

  it('yarım, takılan, hatalı ya da sonuçsuz koşu geçmez', () => {
    expect(nedenler({ ...TAM, el: 3 })).toEqual(['Eller eksik: 3/5']);
    expect(nedenler({ ...TAM, el: 0, toplamEl: 0 })).toHaveLength(1);
    expect(nedenler({ ...TAM, hatalar: ['x'] })).toEqual(['Sayfada 1 hata']);
    expect(nedenler({ ...TAM, durum: 'oynuyor', asama: 'masa', neden: 'Oyun takıldı' })).toHaveLength(2);
    expect(nedenler(TAM, 'FAILURES!!!')).toEqual(['Android testi geçmedi']);
    expect(nedenler(TAM, undefined, 'E ActivityManager: ANR in com.kuralokey.app')).toHaveLength(1);
    expect(karar(ciktiOku('INSTRUMENTATION_RESULT: shortMsg=Process crashed.'))).toEqual(['Uygulama oyun sırasında kapandı', 'Test sonuç bildirmedi']);
    expect(karar(ciktiOku(''))).toEqual(['Test sonuç bildirmedi']);
  });

  it('iş akışı yalnız elle başlar, sunucuya bağlanmaz, gizli değer istemez, bütün profilleri koşar', () => {
    const a = oku('sanal-telefon.yml');
    expect(/\non:\n([\s\S]*?)\n\n/.exec(a)![1].trim()).toBe('workflow_dispatch:');
    expect(a).toContain('VITE_SERVER_URL: wss://cihaz-testi.invalid');
    expect(a).not.toMatch(/secrets\.|vars\./);
    expect(/profil: \[(.*)\]/.exec(a)![1].split(', ')).toEqual(Object.keys(PROFILLER));
  });

  it('bayrağı başka hiçbir iş akışı vermez; yayın derlemeleri paketi denetler', () => {
    for (const f of readdirSync(AKISLAR)) {
      const a = oku(f);
      if (f !== 'sanal-telefon.yml') expect(a, f).not.toContain('VITE_KENDI_OYNA');
    }
    for (const f of ['test.yml', 'deploy.yml', 'android.yml', 'ios.yml']) expect(oku(f), f).toContain('paket-denetle.mjs yok apps/client/dist');
  });

  it('paket denetimi izi bulur; boş klasör temiz sayılmaz', () => {
    const d = mkdtempSync(join(tmpdir(), 'kut-paket-'));
    try {
      expect(() => izliDosyalar(d)).toThrow();
      writeFileSync(join(d, 'a.js'), 'let x=1');
      expect(izliDosyalar(d)).toEqual([]);
      writeFileSync(join(d, 'b.js'), 'window.__kutOyna={}');
      expect(izliDosyalar(d)).toEqual(['b.js']);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });
});
