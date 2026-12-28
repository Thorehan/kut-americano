import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Maç sonundaki "Yeniden ara": aynı tür ve masayla arama (gerçek `sonArama`, `yenidenAra`, `onlineTap`, `tekrarAra`). */
const d = vi.hoisted(() => ({ kp: 5000, kilitli: false, internet: true, ceza: 0, hesap: true, guncel: false, hak: 5 }));
vi.mock('phaser', () => {
  const bos: unknown = new Proxy(class {}, { get: (t, k) => (k === 'prototype' ? t.prototype : k === Symbol.toPrimitive ? () => 0 : bos), apply: () => bos });
  return { default: bos };
});
vi.mock('../src/ui/internetsiz', async (asil) => ({ ...(await asil<object>()), netYok: () => !d.internet }));
vi.mock('../src/ui/notice', async (asil) => ({ ...(await asil<object>()), showNotice: vi.fn() }));
vi.mock('../src/masalar', async (asil) => ({ ...(await asil<object>()), masaKilidi: () => ({ open: !d.kilitli }), masalariOgren: async () => false }));
vi.mock('../src/profile', async (asil) => ({ ...(await asil<object>()), profile: () => ({ kp: d.kp, name: 'Ali', avatar: 'a', color: 1 }), onlineLockLeft: () => d.ceza, playerCard: () => ({}) }));

type Menu = Record<string, unknown> & { onlineTap: (t?: object) => void; whenFree: (ms: number, f: () => void) => void; tekrarGeldi: boolean };
let depo: Record<string, string>;
let m: Menu;
let katil: ReturnType<typeof vi.spyOn>;
let queue: typeof import('../src/net/matchmaking').matchQueue;

beforeEach(async () => {
  Object.assign(d, { kp: 5000, kilitli: false, internet: true, ceza: 0, hesap: true, guncel: false });
  depo = {};
  vi.stubGlobal('location', { hostname: 'localhost', search: '', href: 'http://localhost/' });
  vi.stubGlobal('window', { addEventListener: () => {} });
  vi.stubGlobal('localStorage', { getItem: (k: string) => depo[k] ?? null, setItem: (k: string, v: string) => void (depo[k] = v), removeItem: (k: string) => void delete depo[k] });
  queue = (await import('../src/net/matchmaking')).matchQueue;
  Object.assign(queue, { active: false, since: 0, pref: 'short', table: 'caylak' });
  katil = vi.spyOn(queue, 'join').mockImplementation(() => {}) as never;
  const { connection } = await import('../src/net/connection');
  vi.spyOn(connection, 'available', 'get').mockReturnValue(true);
  m = new ((await import('../src/scenes/MenuScene')).MenuScene as unknown as new () => Menu)();
  Object.assign(m, {
    sys: { isActive: () => true },
    modalOpen: () => false,
    renderOnline: vi.fn(),
    showOnlinePicker: vi.fn(),
    showPenalty: vi.fn(),
    guestOver: vi.fn(),
    updateFirst: () => d.guncel,
    askAccount: vi.fn(() => !d.hesap),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const son = () => new Promise((r) => setTimeout(r, 0));
const T = { pref: 'elden', table: 'usta' };

describe('Yeniden ara', () => {
  it('biten maçın türü sıradan, masası sunucudan gelir; sayfa yenilendiyse cihazdaki seçim kullanılır', async () => {
    const { sonArama } = await import('../src/tekrarAra');
    Object.assign(depo, { 'kut-online-pref': 'full', 'kut-online-table': 'usta' });
    expect(sonArama('esnaf')).toEqual({ pref: 'full', table: 'esnaf' });
    expect(sonArama()).toEqual({ pref: 'full', table: 'usta' });
    // bozulan maçtan sonra başka masada aranmıştı: oynanan masa
    Object.assign(queue, { since: 5, pref: 'cift', table: 'caylak' });
    expect(sonArama()).toEqual({ pref: 'cift', table: 'caylak' });
    depo = {};
    queue.since = 0;
    expect(sonArama()).toEqual({ pref: 'short', table: 'caylak' });
  });

  it('pencere açılmadan aynı tür ve masayla aranır, seçim saklanır', async () => {
    m.onlineTap(T);
    await son();
    expect(katil).toHaveBeenCalledOnce();
    expect(katil.mock.calls[0].slice(1)).toEqual(['elden', 'usta']);
    expect(m.showOnlinePicker).not.toHaveBeenCalled();
    expect(depo).toMatchObject({ 'kut-online-pref': 'elden', 'kut-online-table': 'usta' });
  });

  it('KP yetmiyorsa ya da masa kilitliyse masa seçimi aynı türle açılır, aranmaz', async () => {
    d.kp = 100;
    m.onlineTap(T);
    await son();
    Object.assign(d, { kp: 5000, kilitli: true });
    m.onlineTap(T);
    await son();
    expect(katil).not.toHaveBeenCalled();
    expect((m.showOnlinePicker as ReturnType<typeof vi.fn>).mock.calls).toEqual(Array(2).fill([{ ...T, adim: 'masa', secti: true }, true]));
  });

  it('masa öğrenilirken pencere açıldıysa arama düşmez, pencere kapanınca başlar', async () => {
    let acik = true;
    const sira: (() => void)[] = [];
    Object.assign(m, { modalOpen: () => acik, time: { delayedCall: (_: number, f: () => void) => sira.push(f) } });
    m.onlineTap(T);
    await son();
    sira.splice(0).forEach((f) => f());
    expect(katil).not.toHaveBeenCalled();
    acik = false;
    sira.splice(0).forEach((f) => f());
    await son();
    expect(katil).toHaveBeenCalledOnce();
  });

  it('menüdeki denetimler geçerli: internet, ceza, güncelleme, hesap; süren arama durdurulmaz', async () => {
    const dur = vi.spyOn(queue, 'stop').mockImplementation(() => {});
    d.internet = false;
    m.onlineTap(T);
    Object.assign(d, { internet: true, ceza: 5000 });
    m.onlineTap(T);
    expect(m.showPenalty).toHaveBeenCalledOnce();
    Object.assign(d, { ceza: 0, guncel: true });
    m.onlineTap(T);
    Object.assign(d, { guncel: false, hesap: false });
    m.onlineTap(T);
    queue.active = true;
    m.onlineTap(T);
    await son();
    expect(katil).not.toHaveBeenCalled();
    expect(dur).not.toHaveBeenCalled();
    // hesap tamamlanınca aynı arama sürer
    Object.assign(d, { hesap: true });
    queue.active = false;
    (m.askAccount as ReturnType<typeof vi.fn>).mock.calls[0][0]();
    await son();
    expect(katil.mock.calls[0].slice(1)).toEqual(['elden', 'usta']);
  });

  it('normal dokunuş bugünkü gibi pencereyi açar', () => {
    m.onlineTap();
    expect((m.showOnlinePicker as ReturnType<typeof vi.fn>).mock.calls).toEqual([[]]);
  });

  it('bu arama sürerken açılış pencereleri bekler; menüden başlatılan aramada bugünkü gibi', () => {
    const sira: (() => void)[] = [];
    Object.assign(m, { time: { delayedCall: (_: number, f: () => void) => sira.push(f) } });
    const gec = () => sira.splice(0).forEach((f) => f());
    const pencere = vi.fn();
    queue.active = true;
    m.tekrarGeldi = true;
    m.whenFree(900, pencere);
    gec();
    expect(pencere).not.toHaveBeenCalled();
    queue.active = false;
    gec();
    expect(pencere).toHaveBeenCalledOnce();
    queue.active = true;
    m.tekrarGeldi = false;
    m.whenFree(900, pencere);
    gec();
    expect(pencere).toHaveBeenCalledTimes(2);
  });

  it('sonuç ekranından: internet varsa seçim bırakılıp menüye çıkılır, yoksa ekranda kalınır', async () => {
    const { TEKRAR_KEY } = await import('../src/tekrarAra');
    const t = new ((await import('../src/scenes/TableScene')).TableScene as unknown as new () => Record<string, unknown> & { yenidenAra: () => void })();
    const set = vi.fn();
    Object.assign(t, { registry: { set }, exitToMenu: vi.fn(), ctrl: { game: { state: { masa: { seviye: 'aga' } } } } });
    d.internet = false;
    t.yenidenAra();
    expect(t.exitToMenu).not.toHaveBeenCalled();
    d.internet = true;
    t.yenidenAra();
    expect(set).toHaveBeenCalledWith(TEKRAR_KEY, { pref: 'short', table: 'aga' });
    expect(t.exitToMenu).toHaveBeenCalledOnce();
  });
});
