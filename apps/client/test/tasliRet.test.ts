import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/tutorial', () => ({ setupTutorialGame: () => {}, tutorialBotAction: () => null }));
vi.mock('../src/savegame', () => ({ writeSave: () => {} }));

import { Game, asSeri, type ServerMsg, type Tile } from '@kut/core';
import { LocalController, OnlineController } from '../src/controller';
import type { Connection } from '../src/net/connection';

const t = (id: number, value: number, color: Tile['color'] = 'red'): Tile => ({ id, color, value, joker: false });

describe('ret nedeninde taş resmi işareti', () => {
  it('yerelde: işlenemeyen taş işaretli döner', () => {
    const c = new LocalController({ mode: 'solo', vitrin: true });
    const s = c.game.state;
    s.phase = 'action';
    s.current = 0;
    s.players[0].opened = true;
    s.players[0].hand.push(t(9001, 7, 'black'));
    s.melds.push({ ...asSeri([t(9002, 4), t(9003, 5), t(9004, 6)])!, id: 901, owner: 1 });
    expect(c.act({ type: 'addToMeld', tileId: 9001, meldId: 901 })).toBe('{y7} bu pere işlenemez.');
    c.destroy();
  });

  it('online: parçalı ret işaretli, parçasız (eski sunucu) ret olduğu gibi gelir', () => {
    let gonder: (m: ServerMsg) => void = () => {};
    const conn = { on: (fn: (m: ServerMsg) => void) => ((gonder = fn), () => {}), send: () => {} } as unknown as Connection;
    const view = new Game({ mode: 'solo', names: ['A', 'B', 'C', 'D'], seed: 7 }).state;
    const c = new OnlineController(conn, { view, online: [true, true, true, true] });
    const gelen: string[] = [];
    c.onError((m) => gelen.push(m));
    gonder({ t: 'error', message: 'Siyah 7 bu pere işlenemez.', parts: [{ color: 'black', value: 7 }, ' bu pere işlenemez.'] });
    gonder({ t: 'error', message: 'Siyah 7 bu pere işlenemez.' });
    expect(gelen).toEqual(['{y7} bu pere işlenemez.', 'Siyah 7 bu pere işlenemez.']);
    c.destroy();
  });
});

describe('online oyun sonunda Küt Pass puanı', () => {
  it('sunucunun bildirdiği sayı okunur; bildirmediyse yok (istemci kendisi hesaplamaz)', () => {
    let gonder: (m: ServerMsg) => void = () => {};
    const conn = { on: (fn: (m: ServerMsg) => void) => ((gonder = fn), () => {}), send: () => {} } as unknown as Connection;
    const view = new Game({ mode: 'solo', names: ['A', 'B', 'C', 'D'], seed: 7 }).state;
    const online = [true, true, true, true];
    const c = new OnlineController(conn, { view, online });
    expect(c.passPts).toBeUndefined();
    // dinleyen (masa sahnesi) olayı işlerken sayı yerinde olmalı
    const gorulen: (number | undefined)[] = [];
    c.onChange(() => gorulen.push(c.passPts));
    gonder({ t: 'state', view, events: [], online, passPts: 30 });
    gonder({ t: 'state', view, events: [], online });
    expect(gorulen).toEqual([30, undefined]);
    c.destroy();
  });
});
