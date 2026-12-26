import { beforeEach, describe, expect, it, vi } from 'vitest';

const p = vi.hoisted(() => ({ tasks: { daily: [] as { id: string; progress: number; claimed: boolean }[], weekly: [] as { id: string; progress: number; claimed: boolean }[] } }));
const d = vi.hoisted(() => ({ yenile: () => {} }));
vi.mock('../src/profile', () => ({ profile: () => p }));
vi.mock('../src/progress', () => ({
  refreshTasks: () => d.yenile(),
  taskDef: (id: string) => ({ a: { id: 'a', text: '2 elde kuralı aç', target: 2 }, b: { id: 'b', text: 'Okeyle bit', target: 1 } })[id],
}));

import type { TaskDef } from '../src/progress';
import { gorevBirakildi, gorevNotlariAl } from '../src/gorevNotu';

const A = { id: 'a' } as TaskDef;
const B = { id: 'b' } as TaskDef;
const YAZI = { a: "Görev tamamlandı: 2 elde kuralı aç · ödülünü Görevler'den al", b: "Görev tamamlandı: Okeyle bit · ödülünü Görevler'den al" };

beforeEach(() => {
  gorevNotlariAl();
  d.yenile = () => {};
  p.tasks = { daily: [{ id: 'a', progress: 2, claimed: false }], weekly: [{ id: 'b', progress: 1, claimed: false }] };
});

describe('el yarıda bırakılınca görev bildirimi', () => {
  it('dönülen ekranda sırayla, bir kez çıkar', () => {
    expect(gorevNotlariAl()).toEqual([]);
    gorevBirakildi([B, A]);
    gorevBirakildi([A]);
    expect(gorevNotlariAl()).toEqual([YAZI.b, YAZI.a]);
    expect(gorevNotlariAl()).toEqual([]);
  });

  it('ödülü alınmış, tamamlanmamış ya da günü geçmiş görev çıkmaz', () => {
    p.tasks.daily[0].claimed = true;
    gorevBirakildi([A, B]);
    expect(gorevNotlariAl()).toEqual([YAZI.b]);
    p.tasks.weekly[0].progress = 0;
    gorevBirakildi([B]);
    expect(gorevNotlariAl()).toEqual([]);
    p.tasks.daily[0].claimed = false;
    d.yenile = () => void (p.tasks.daily = []); // gün değişti: liste yenilendi
    gorevBirakildi([A]);
    expect(gorevNotlariAl()).toEqual([]);
  });
});
