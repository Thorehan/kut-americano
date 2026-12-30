import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error düz JS araç dosyası
import { ayikla, girdiOku, kos, otomatikSec, sonucBaglantisi } from '../tools/cihaz-testi/kos.mjs';

const AKIS = readFileSync(resolve(__dirname, '../../../.github/workflows/cihaz-testi.yml'), 'utf8').replace(/\r\n/g, '\n');
const PROJE = 'ornek-proje-1';
const ANAHTAR = JSON.stringify({ project_id: PROJE, client_email: `robot@${PROJE}.iam.gserviceaccount.com`, private_key: 'UYDURMA', private_key_id: 'kimlik99', client_id: '12345' });
const v = (versionId: string, deviceCapacity: string) => ({ versionId, deviceCapacity });
const KATALOG = [
  { id: 'eski', form: 'PHYSICAL', formFactor: 'PHONE', supportedVersionIds: ['34'], tags: ['deprecated=1'], perVersionInfo: [v('34', 'DEVICE_CAPACITY_HIGH')] },
  { id: 'tablet', form: 'PHYSICAL', formFactor: 'TABLET', supportedVersionIds: ['34'] },
  { id: 'az', form: 'PHYSICAL', formFactor: 'PHONE', supportedVersionIds: ['36'], perVersionInfo: [v('36', 'DEVICE_CAPACITY_LOW')] },
  { id: 'bol', form: 'PHYSICAL', formFactor: 'PHONE', supportedVersionIds: ['33', '34', '35'], perVersionInfo: [v('33', 'DEVICE_CAPACITY_HIGH'), v('34', 'DEVICE_CAPACITY_HIGH'), v('35', 'DEVICE_CAPACITY_NONE')] },
  { id: 'Sanal.arm', form: 'VIRTUAL', formFactor: 'PHONE', supportedVersionIds: ['30', '35'] },
];

function dene(env: Record<string, string>, yanit: Record<string, { status: number; stdout?: string; stderr?: string }> = {}) {
  const cagri: string[][] = [];
  let dosya = '';
  let ozet = '';
  const log: string[] = [];
  const kod = kos({
    apk: 'a.apk',
    env: { KUT_TESTLAB_PROJE: PROJE, KUT_TESTLAB_ANAHTAR: ANAHTAR, ...env },
    gcloud: (a: string[]) => {
      cagri.push(a);
      const f = a.find((x) => x.startsWith('--key-file='));
      if (f) {
        dosya = f.slice(11);
        expect(existsSync(dosya)).toBe(true);
      }
      const is = a.includes('run') ? 'run' : a.includes('list') ? 'list' : 'auth';
      return { stdout: is === 'list' ? JSON.stringify(KATALOG) : '', stderr: '', ...(yanit[is] ?? { status: 0 }) };
    },
    yaz: (s: string) => (ozet += s),
    bas: (s: string) => log.push(s),
  });
  return { kod, cagri, dosya, ozet, log: log.filter((x) => !x.startsWith('::add-mask::')).join('\n') };
}

describe('cihaz testi iş akışı', () => {
  it('yalnız elle başlar, canlı sunucuya bağlanmaz, anahtar yoksa her adım atlanır', () => {
    const on = AKIS.slice(AKIS.indexOf('\non:'), AKIS.indexOf('\npermissions:'));
    expect(on.match(/^ {2}\S+:/gm)).toEqual(['  workflow_dispatch:']);
    expect(AKIS).toContain('VITE_SERVER_URL: wss://cihaz-testi.invalid');
    const adimlar = AKIS.slice(AKIS.indexOf('    steps:\n')).split(/\n {6}- /).slice(1);
    expect(adimlar.length).toBeGreaterThan(6);
    expect(adimlar[0]).toContain("if: env.HAZIR != 'true'");
    for (const a of adimlar.slice(1)) expect(a).toContain("if: env.HAZIR == 'true'");
  });
});

describe('cihaz testi betiği', () => {
  it('girdi: varsayılan otomatik; bozuk, fazla ya da yinelenen cihaz geçmez', () => {
    expect(girdiOku(undefined, undefined)).toEqual({ cihazlar: null, dk: 3 });
    expect(girdiOku(' a.arm:34, b:30 ', '5')).toEqual({ cihazlar: [{ model: 'a.arm', surum: '34' }, { model: 'b', surum: '30' }], dk: 5 });
    for (const x of ['a', 'a:3', '--x:34', 'a:34,b:34,c:34,d:34,e:34', 'a:34,a:34', 'a,version=1:34', ',']) expect(() => girdiOku(x, '3')).toThrow();
    for (const s of ['0', '45', 'x']) expect(() => girdiOku('otomatik', s)).toThrow();
  });

  it('otomatik seçim: bir gerçek bir sanal telefon; eski, tablet ve boşta olmayan sürüm alınmaz', () => {
    expect(otomatikSec(KATALOG)).toEqual([{ model: 'bol', surum: '34' }, { model: 'Sanal.arm', surum: '35' }]);
    expect(otomatikSec([])).toEqual([]);
  });

  it('geçen koşu: komut, tablo, bağlantı; kimlik açığa çıkmaz, anahtar dosyası silinir', () => {
    const r = dene({}, {
      run: {
        status: 0,
        stdout: JSON.stringify([{ axis_value: 'bol-34-en-landscape', outcome: 'Passed', test_details: '--' }]),
        stderr: `streamed to [ https://console.firebase.google.com/project/${PROJE}/testlab/histories/bh.1a/matrices/77 ]`,
      },
    });
    expect(r.kod).toBe(0);
    const run = r.cagri.at(-1)!;
    expect(run).toEqual(expect.arrayContaining(['--type=robo', '--app=a.apk', '--timeout=3m', '--device=model=bol,version=34,orientation=landscape', '--device=model=Sanal.arm,version=35,orientation=landscape']));
    expect(r.ozet).toContain('| bol-34-en-landscape | Passed |');
    expect(r.ozet).toContain('https://console.firebase.google.com/project/_/testlab/histories/bh.1a/matrices/77');
    expect(r.ozet + r.log).not.toMatch(/ornek-proje|kimlik99|UYDURMA|gserviceaccount/);
    expect(existsSync(r.dosya)).toBe(false);
  });

  it('çökme, kota ve yetki hatası koşuyu kırar; hata metni ayıklanır', () => {
    expect(dene({ CIHAZLAR: 'a:34' }, { run: { status: 10 } })).toMatchObject({ kod: 1, ozet: expect.stringContaining('KALDI') });
    for (const is of ['auth', 'list', 'run']) {
      const r = dene({}, { [is]: { status: 1, stderr: `robot@${PROJE}.iam.gserviceaccount.com için izin yok: ${PROJE}` } });
      expect(r.kod).toBe(1);
      expect(r.ozet).toContain('izin yok');
      expect(r.ozet).not.toContain(PROJE);
      expect(existsSync(r.dosya)).toBe(false);
    }
  });

  it('anahtar JSON değilse gcloud hiç çağrılmaz', () => {
    const r = dene({ KUT_TESTLAB_ANAHTAR: 'yanlış' });
    expect([r.kod, r.cagri.length]).toEqual([1, 0]);
    expect(r.ozet).not.toContain('yanlış');
  });

  it('bağlantı bulunamazsa Test Lab sayfası; e-posta her zaman ayıklanır', () => {
    expect(sonucBaglantisi('')).toBe('https://console.firebase.google.com/project/_/testlab/histories');
    expect(ayikla('x a@b.com y', [])).toBe('x *** y');
  });
});
