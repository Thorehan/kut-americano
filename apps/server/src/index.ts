import { ownerIdsOf, setPassPreview } from '@kut/core';
import { startServer } from './server';

const port = Number(process.env.PORT ?? 2567);
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

// K10: sahip hesap kimlikleri (Worker'daki gizli değişkenin eşi; depoya yazılmaz)
const ownerIds = ownerIdsOf(process.env.OWNER_IDS);

// §72 B: yalnız yerel deneme — pass her ay bu temayla açık (ör. KUT_PASS_PREVIEW=kis). Worker'da yok.
if (process.env.KUT_PASS_PREVIEW) setPassPreview(process.env.KUT_PASS_PREVIEW);

startServer({ port, allowedOrigins, ownerIds }).then((s) => {
  console.log(`Küt sunucusu çalışıyor: ws://localhost:${s.port}${allowedOrigins.length ? ` · izinli kökenler: ${allowedOrigins.join(', ')}` : ''}`);
});
