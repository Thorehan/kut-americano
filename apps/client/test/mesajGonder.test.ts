import { expect, it, vi } from 'vitest';

// Mesaj formu "bağlantı yok" ile "sınır doldu"yu ayırabilsin: hata sunucunun yanıt kodunu taşır.
let yanit: { status: number; body: Record<string, unknown> } | null = null;
vi.mock('../src/account', () => ({ accountApi: async () => yanit }));
vi.mock('../src/native', () => ({ isNative: true }));
vi.mock('../src/update', () => ({ APP_ID: 'deneme' }));
vi.mock('../src/net/connection', () => ({ connection: {} }));
vi.mock('../src/net/yetenek', () => ({ sunucuYetenek: async () => [] }));
const { mesajGonder } = await import('../src/net/destek');

it('hata yanıt kodunu, ulaşılamama 0 verir', async () => {
  const gonder = () => mesajGonder('oneri', 'Merhaba', 'k');
  expect(await gonder()).toMatchObject({ ok: false, status: 0 });
  yanit = { status: 429, body: { error: 'Bugünlük sınır doldu.' } };
  expect(await gonder()).toEqual({ ok: false, status: 429, message: 'Bugünlük sınır doldu.' });
  yanit = { status: 200, body: {} };
  expect(await gonder()).toEqual({ ok: true });
});
