import { mergeConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import base from './vite.config';

// İstemci testlerinde süre sınırı vitest varsayılanıydı (5 sn): makine yüklüyken ağır testler düşüyordu.
// Çekirdek ve sunucu gibi geniş sınır; yalnız başarısızlıkta dolar. vite.config.ts aynen kullanılır.
export default mergeConfig(base, defineConfig({ test: { testTimeout: 30_000, hookTimeout: 30_000 } }));
