/**
 * Canlı sunucuda kural doğrulama (yalnız okur, oyun dışında bir şey değiştirmez):
 * bir oda kurar, 1 oyuncu (bu betik) + 3 sunucu botuyla ilk eli oynar ve ortada 5 ya da daha az
 * taş kaldığında hiç yan taş isteği (claim aşaması) açılmadığını kontrol eder.
 * Çalıştır: npx tsx packages/core/sim/liveCheck.ts [wss://api.kuralokey.com]
 */
import { createRequire } from 'node:module';
import { Game, GameState, ServerMsg, decideBotAction } from '../src';

// ws paketi (köken başlığı gönderebilmek için; sunucu yalnız izinli kökenleri kabul eder)
const WS = createRequire(import.meta.url)('ws');

const url = (process.argv[2] ?? 'wss://api.kuralokey.com').replace(/\/$/, '') + '/ws?new=1';
const ws = new WS(url, { headers: { Origin: 'https://kuralokey.com' } });
let lowDeckClaims = 0;
let claimsSeen = 0;
let minDeck = 99;
let acted = '';
const done = (code: number, msg: string) => {
  console.log(msg);
  try {
    ws.send(JSON.stringify({ t: 'leave' }));
  } catch {
    /* kapalı */
  }
  setTimeout(() => process.exit(code), 300);
};
setTimeout(() => done(2, `ZAMAN AŞIMI · en düşük deste ${minDeck} · istek ${claimsSeen} · son 5'te istek ${lowDeckClaims}`), 9 * 60_000);

ws.onopen = () => ws.send(JSON.stringify({ t: 'create', name: 'Kural Kontrol', mode: 'solo', ruleOrder: 'classic' }));
ws.onmessage = (e: { data: unknown }) => {
  const m = JSON.parse(String(e.data)) as ServerMsg;
  if (m.t === 'joined') {
    ws.send(JSON.stringify({ t: 'ready', ready: true }));
    ws.send(JSON.stringify({ t: 'start' }));
    return;
  }
  if (m.t === 'error') return done(1, 'HATA ' + m.message);
  if (m.t !== 'state') return;
  const s: GameState = m.view;
  minDeck = Math.min(minDeck, s.deck.length);
  if (s.phase === 'claim') {
    claimsSeen++;
    if (s.deck.length <= 5) lowDeckClaims++;
  }
  if (s.phase === 'roundOver' || s.phase === 'gameOver') {
    // eşiğe inilmeden biten el bir şey kanıtlamaz: sonraki ele geç
    if (minDeck > 5 && s.phase === 'roundOver') {
      const key = `next|${s.history.length}`;
      if (key !== acted) {
        acted = key;
        console.log(`el ${s.history.length} destede ${minDeck} taşla bitti, sonraki el…`);
        ws.send(JSON.stringify({ t: 'act', action: { type: 'nextRound' } }));
      }
      return;
    }
    return done(lowDeckClaims ? 1 : 0, `${lowDeckClaims ? 'BAŞARISIZ' : 'TAMAM'} · el bitti · en düşük deste ${minDeck} · istek ${claimsSeen} · son 5'te istek ${lowDeckClaims}`);
  }
  // sıra bizdeyse (ya da istek bize soruluyorsa) bot mantığıyla hamle yap
  const mine = (s.phase === 'claim' && s.claim?.queue[0] === 0) || ((s.phase === 'draw' || s.phase === 'action') && s.current === 0);
  if (!mine) return;
  const key = `${s.phase}|${s.deck.length}|${s.players[0].hand.length}|${s.melds.length}`;
  if (key === acted) return;
  acted = key;
  const g = Game.fromState(s);
  ws.send(JSON.stringify({ t: 'act', action: decideBotAction(g, 0) }));
};
ws.onerror = () => done(1, 'bağlantı hatası');
