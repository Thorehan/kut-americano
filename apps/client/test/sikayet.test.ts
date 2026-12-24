import { describe, expect, it, vi } from 'vitest';
import { BILDIR_NEDEN } from '@kut/core';
import { NEDENLER } from '../src/ui/destekPlan';
import { SIRA, type SikayetHal, koltukSikayeti, sikayetAkisi } from '../src/ui/sikayetPlan';

const bekle = () => new Promise((r) => setTimeout(r));

describe('şikâyet', () => {
  it('sunucunun bütün nedenleri bir kez, hepsinin adı var', () => {
    expect([...SIRA].sort()).toEqual([...BILDIR_NEDEN].sort());
    for (const n of SIRA) expect(NEDENLER.find((q) => q[0] === n)?.[1]).toBeTruthy();
  });

  it('nedene dokununca bir kez gider; gittikten sonra yeniden gitmez', async () => {
    const haller: SikayetHal[] = [];
    const gonder = vi.fn(async () => ({ ok: true as const }));
    const a = sikayetAkisi(gonder, (h) => haller.push(h));
    expect(a.hal()).toEqual({ ad: 'sec' });
    a.sec('taciz');
    a.sec('hile');
    await bekle();
    a.sec('ad');
    a.yeniden();
    expect(gonder.mock.calls).toEqual([['taciz']]);
    expect(haller).toEqual([{ ad: 'bekle', neden: 'taciz' }, { ad: 'gitti', neden: 'taciz' }]);
  });

  it('gönderilemezse sunucunun yazısı kalır, aynı neden yeniden denenir; beklenmeyen hatada da takılmaz', async () => {
    const gonder = vi.fn().mockResolvedValueOnce({ ok: false, message: 'Çok sık' }).mockRejectedValueOnce(new Error('x')).mockResolvedValue({ ok: true });
    const a = sikayetAkisi(gonder, () => {});
    a.sec('bekletme');
    await bekle();
    expect(a.hal()).toEqual({ ad: 'hata', neden: 'bekletme', mesaj: 'Çok sık' });
    a.sec('hile'); // hata ekranında neden seçilmez
    expect(gonder).toHaveBeenCalledTimes(1);
    a.yeniden();
    await bekle();
    expect(a.hal()).toMatchObject({ ad: 'hata', neden: 'bekletme' });
    a.yeniden();
    await bekle();
    expect(a.hal()).toEqual({ ad: 'gitti', neden: 'bekletme' });
    expect(gonder.mock.calls).toEqual([['bekletme'], ['bekletme'], ['bekletme']]);
  });

  it('düğme: kapalıyken, internetsiz oyunda, kendi koltuğunda ve botta yok; oyundan çıkan oyuncuda var', () => {
    const o = { acik: true, online: true, koltuk: 1, bot: false, oyuncuydu: true };
    expect(koltukSikayeti(o)).toBe(true);
    expect(koltukSikayeti({ ...o, acik: false })).toBe(false);
    expect(koltukSikayeti({ ...o, online: false })).toBe(false);
    expect(koltukSikayeti({ ...o, koltuk: 0 })).toBe(false);
    expect(koltukSikayeti({ ...o, bot: true })).toBe(true);
    expect(koltukSikayeti({ ...o, bot: true, oyuncuydu: false })).toBe(false);
  });
});

describe('şikâyet kapalıyken', () => {
  it('gizlilik metni yayınlanmadan ya da sunucuda ayarı açılmadan açılmaz', async () => {
    const d = { yayinda: false, bildir: true };
    vi.doMock('../src/gizlilik', () => ({ get GIZLILIK_YAYINDA() { return d.yayinda; } }));
    vi.doMock('../src/net/destek', () => ({ destekAcik: async () => ({ destek: true, bildir: d.bildir }) }));
    vi.doMock('../src/layout', () => ({ UI: {}, GAME_W: 1280, GAME_H: 720 }));
    for (const m of ['Button', 'icons', 'parcaGeri', 'text']) vi.doMock(`../src/ui/${m}`, () => ({ Button: class {}, icon: () => '', parcaPencere: () => () => {}, fitText: 0, header: 0, panel: 0, popIn: 0, popOut: 0, txt: 0 }));
    const { sikayetAcik } = await import('../src/ui/sikayet');
    expect(await sikayetAcik()).toBe(false);
    d.yayinda = true;
    expect(await sikayetAcik()).toBe(true);
    d.bildir = false;
    expect(await sikayetAcik()).toBe(false);
  });
});
