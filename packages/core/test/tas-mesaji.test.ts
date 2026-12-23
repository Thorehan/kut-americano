import { expect, it } from 'vitest';
import { COLORS, Client, Game, Meld, MeldShape, MsgPart, Room, ServerMsg, asCift, asKut, asSeri, createTileSet, layoffRefusal, layoffRefusalMsg, meldProblem } from '../src';
import { tiles } from './helpers';

const shape = (spec: string, kind: 'kut' | 'seri' | 'cift') => (kind === 'seri' ? asSeri(tiles(spec)) : kind === 'kut' ? asKut(tiles(spec)) : asCift(tiles(spec)))!;
const P = (spec: string, kind: 'kut' | 'seri' | 'cift', tile: string) => layoffRefusalMsg(shape(spec, kind), tiles(tile)[0])!.parts;
const red = (value: number) => ({ color: 'red', value });

it('ret nedeni parçaları: taş ayrı, renk adı yok', () => {
  expect(P('r4 r5 r6', 'seri', 'b7')).toEqual([{ color: 'blue', value: 7 }, ' bu seriye girmez: bu seriye ', red(3), ' ya da ', red(7), ' işlenir.']);
  expect(P('r2 r3 J', 'seri', 'r9')).toEqual([red(9), ' bu seriye girmez: bu seriye ', red(1), ' ya da ', red(5), ' ya da ', red(4), ' (okeyin yerine) işlenir.']);
  expect(P('b12 k12 J', 'kut', 'r11')).toEqual([red(11), " bu küte girmez: küt 12'lerden oluşuyor."]);
  expect(P('r5 y5 b5 J', 'kut', 'r5')).toEqual([red(5), ' bu küte girmez: kütte ', red(5), ' zaten var.']);
  expect(P('r5 y5 b5 k5', 'kut', 'J')).toEqual([{ joker: true }, ' bu küte girmez: küt dolu (4 taş).']);
  expect(P('r5 J', 'cift', 'r6')).toEqual([red(6), ' bu çifte işlenmez: çifte taş eklenmez; okeyin yerine yalnız ', red(5), ' geçer.']);
  expect(meldProblem(tiles('r4 r4 J'), true).parts).toEqual(['Kütte her taş farklı renk olmalı: iki ', red(4), ' aynı küte girmez. İkisini çift olarak koyabilirsin.']);
  expect(meldProblem(tiles('r4 b5 k7'))).not.toHaveProperty('parts');
});

it('bütün taşlar × örnek perler: düz metin var, parçalarda renk adı ve bitişik yazı yok', () => {
  const melds: MeldShape[] = [shape('r1 r2 r3', 'seri'), shape('y11 y12 y13', 'seri'), shape('b4 J b6 b7', 'seri'), shape('k5 r5 J', 'kut'), shape('r5 y5 b5 k5', 'kut'), shape('b8 J', 'cift'), shape('b8 b8', 'cift')];
  let n = 0;
  for (const m of melds)
    for (const t of createTileSet())
      for (const lim of [{}, { used: { start: 2, end: 2 } }, { fresh: true }]) {
        const r = layoffRefusalMsg(m, t, lim);
        expect(layoffRefusal(m, t, lim)).toBe(r?.text ?? null);
        if (!r) continue;
        n++;
        const words = r.parts.filter((p) => typeof p === 'string');
        expect(words.join('')).not.toMatch(/kırmızı|sarı|mavi|siyah|undefined|\[object/i);
        expect(r.parts.every((p, i) => i === 0 || typeof p !== 'string' || typeof r.parts[i - 1] !== 'string')).toBe(true);
        expect(r.parts[0]).toEqual(t.joker ? { joker: true } : { color: t.color, value: t.value });
        for (const p of r.parts) if (typeof p !== 'string' && 'color' in p) expect(COLORS.includes(p.color) && p.value >= 1 && p.value <= 13).toBe(true);
      }
  expect(n).toBeGreaterThan(1000);
});

it('hamle hatası parçaları taşır; taş geçmeyen hatada alan yok', () => {
  const g = new Game({ seed: 5, bots: [false, false, false, false] });
  const s = g.state;
  s.phase = 'action';
  s.current = 0;
  const me = s.players[0];
  me.hand = tiles('b9 r1 J k2');
  me.opened = true;
  me.openedThisTurn = false;
  s.melds = [{ ...shape('r5 r6 J', 'seri'), id: 900, owner: 1 } as Meld];
  const [b9] = me.hand;
  expect(g.layoffRefusalMsg(b9, s.melds[0])!.text).toBe(g.layoffRefusal(b9, s.melds[0]));
  const blue9: MsgPart = { color: 'blue', value: 9 };
  expect(g.act(0, { type: 'addToMeld', tileId: b9.id, meldId: 900 })).toEqual({ ok: false, error: 'Mavi 9 bu pere işlenemez.', parts: [blue9, ' bu pere işlenemez.'] });
  expect(g.act(0, { type: 'swapJoker', tileId: b9.id, meldId: 900 })).toEqual({ ok: false, error: 'Mavi 9 bu perdeki okeyin yerine geçmez.', parts: [blue9, ' bu perdeki okeyin yerine geçmez.'] });
  expect(g.act(0, { type: 'addToMeld', tileId: 5555, meldId: 900 })).toEqual({ ok: false, error: 'Bu taş elinde değil.' });
});

it('çevrimiçi: sunucunun hata iletisinde parts gider', () => {
  const room = new Room('TASM', 'solo', 'classic', { scale: 1, turnMs: 60_000, claimMs: 60_000, nextRoundMs: 60_000, roundHoldMs: 10, disconnectGraceMs: 1000 });
  const got: ServerMsg[] = [];
  const c: Client = { send: (m) => void got.push(JSON.parse(JSON.stringify(m))), close() {} };
  room.join(c, 'Ali');
  room.start();
  const s = room.game!.state;
  s.phase = 'action';
  s.current = 0;
  const me = s.players[0];
  me.hand = tiles('b9 r1 k2');
  me.opened = true;
  me.openedThisTurn = false;
  s.melds = [{ ...shape('r5 r6 r7', 'seri'), id: 900, owner: 1 } as Meld];
  room.handle(c, { t: 'act', action: { type: 'addToMeld', tileId: me.hand[0].id, meldId: 900 } });
  room.handle(c, { t: 'act', action: { type: 'addToMeld', tileId: 5555, meldId: 900 } });
  room.dispose();
  expect(got.filter((m) => m.t === 'error')).toEqual([
    { t: 'error', message: 'Mavi 9 bu pere işlenemez.', parts: [{ color: 'blue', value: 9 }, ' bu pere işlenemez.'] },
    { t: 'error', message: 'Bu taş elinde değil.' },
  ]);
});
