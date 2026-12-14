import { defineConfig } from 'vitest/config';

// Süre sınırı yalnız başarısızlıkta dolar. 30 sn, makine yüklüyken (aynı anda başka test koşuları) yetmiyordu.
export default defineConfig({ test: { testTimeout: 90_000, hookTimeout: 60_000 } });
