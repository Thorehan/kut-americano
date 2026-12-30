import { DEFAULT_MATCH_TIMING, onlineXpForLevel, ownerIdsOf, setPassPreview } from '@kut/core';
import { startServer } from './server';

const port = Number(process.env.PORT ?? 2567);
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

// K10: sahip hesap kimlikleri (Worker'daki gizli değişkenin eşi; depoya yazılmaz)
const ownerIds = ownerIdsOf(process.env.OWNER_IDS);

// Test girişi: Worker'daki gizli değişkenlerin eşi (depoya yazılmaz; yoksa kapalı)
const test = { code: process.env.TEST_KODU, pass: process.env.TEST_SIFRESI };

// §72 B: yalnız yerel deneme — pass her ay bu temayla açık (ör. KUT_PASS_PREVIEW=kis), yeni hesap KUT_PASS_KADEME'de başlar. Worker'da yok.
if (process.env.KUT_PASS_PREVIEW) setPassPreview(process.env.KUT_PASS_PREVIEW, Number(process.env.KUT_PASS_KADEME ?? 0));

// Giriş sistemi (varsayılan KAPALI): GIRIS=1 ile yerelde açılır; e-postalar GET /v1/dev/outbox'ta
const login = process.env.GIRIS === '1' ? { pepper: process.env.AUTH_PEPPER ?? 'yerel-gelistirme-biberi' } : undefined;

// Yalnız yerel deneme: KUT_DENEME_MASA=1 ile yeni hesapta bütün online masalar açık gelir ve tek oyuncuya 5 sn'de botlu maç kurulur. Worker'da yok.
const deneme = process.env.KUT_DENEME_MASA === '1'
  ? { denemeMasa: { xp: onlineXpForLevel(20), tables: { aga: { games: 10, wins: 10 } } }, matchTiming: { ...DEFAULT_MATCH_TIMING, minHumans: 1, botFillMs: 5000 } }
  : {};

startServer({ port, allowedOrigins, ownerIds, login, test, ...deneme, ekMasa: process.env.EK_MASA, destek: process.env.DESTEK === '1', bildir: process.env.BILDIR === '1', hazirMesaj: process.env.HAZIR_MESAJ === '1', parca: { PARCA: process.env.PARCA, PARCA_KUTU: process.env.PARCA_KUTU, PARCA_AYAR: process.env.PARCA_AYAR }, ucretliPass: process.env.UCRETLI_PASS, ilk: { ILK_ODUL: process.env.ILK_ODUL, ILK_ODUL_AYAR: process.env.ILK_ODUL_AYAR }, sureliSatis: process.env.SURELI_SATIS, eslesme: { ESLESME_EK: process.env.ESLESME_EK, ESLESME_KADRO: process.env.ESLESME_KADRO, ESLESME_SERI: process.env.ESLESME_SERI }, gizlilikKayit: process.env.GIZLILIK_KAYIT === '1', adresTasima: process.env.ADRES_TASIMA === '1' }).then((s) => {
  console.log(`Küt sunucusu çalışıyor: ws://localhost:${s.port}${allowedOrigins.length ? ` · izinli kökenler: ${allowedOrigins.join(', ')}` : ''}`);
});
