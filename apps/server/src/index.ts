import { ownerIdsOf } from '@kut/core';
import { startServer } from './server';

const port = Number(process.env.PORT ?? 2567);
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

// K10: sahip hesap kimlikleri (Worker'daki gizli değişkenin eşi; depoya yazılmaz)
const ownerIds = ownerIdsOf(process.env.OWNER_IDS);

startServer({ port, allowedOrigins, ownerIds }).then((s) => {
  console.log(`Küt sunucusu çalışıyor: ws://localhost:${s.port}${allowedOrigins.length ? ` · izinli kökenler: ${allowedOrigins.join(', ')}` : ''}`);
});
