import { beforeEach, expect, it, vi } from 'vitest';

const KEY = 'kut-yakin-bak';
const mem = new Map<string, string>();
let kapali = false;
vi.stubGlobal('localStorage', {
  getItem: (k: string) => {
    if (kapali) throw new Error('kapalı');
    return mem.get(k) ?? null;
  },
  setItem: (k: string, v: string) => {
    if (kapali) throw new Error('kapalı');
    mem.set(k, v);
  },
  removeItem: (k: string) => void mem.delete(k),
});

/** Yeni açılış: modül belleği boş, cihaz kaydı duruyor. */
const ac = async () => {
  vi.resetModules();
  return import('../src/yakinBak');
};

beforeEach(() => {
  mem.clear();
  kapali = false;
});

it('hiç seçilmemişse açık; eski "açık" kaydı açık; "kapalı" kaydı kapalı', async () => {
  expect((await ac()).yakinBakOn()).toBe(true);
  mem.set(KEY, '1');
  expect((await ac()).yakinBakOn()).toBe(true);
  mem.set(KEY, '0');
  expect((await ac()).yakinBakOn()).toBe(false);
});

it('kapatan sonraki açılışta da kapalı görür; yeniden açabilir', async () => {
  (await ac()).setYakinBak(false);
  expect(mem.get(KEY)).toBe('0');
  const Y = await ac();
  expect(Y.yakinBakOn()).toBe(false);
  Y.setYakinBak(true);
  expect((await ac()).yakinBakOn()).toBe(true);
});

it('cihaz depolaması kapalıyken varsayılan açık, seçim oturum boyunca tutulur', async () => {
  kapali = true;
  const Y = await ac();
  expect(Y.yakinBakOn()).toBe(true);
  Y.setYakinBak(false);
  expect(Y.yakinBakOn()).toBe(false);
});

it('kayıt sonradan silinirse (sıfırlama) aynı oturumda da varsayılan açık', async () => {
  const Y = await ac();
  Y.setYakinBak(false);
  expect(Y.yakinBakOn()).toBe(false);
  mem.delete(KEY);
  expect(Y.yakinBakOn()).toBe(true);
});

it('uzun basış: seçili taş yokken yakından bakar, seçili taş varken bakmaz (taş işlenir)', async () => {
  const Y = await ac();
  expect(Y.uzunBasisBakar(0)).toBe(true);
  expect(Y.uzunBasisBakar(1)).toBe(false);
  expect(Y.uzunBasisBakar(3)).toBe(false);
});
