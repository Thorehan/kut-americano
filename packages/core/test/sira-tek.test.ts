import { describe, expect, it, vi } from 'vitest';
import { type MMClientMsg, type MMServerMsg, Matchmaker, QueueGate, type RoomPlayer, SIRA_BASKA_YER } from '../src';

function dunya(tekYer = true) {
  const kurulan: RoomPlayer[][] = [];
  const kur = vi.fn(async (players: RoomPlayer[]) => (kurulan.push(players), { code: 'ABCD', tickets: players.map((_, i) => `t${i}`) }));
  const mm = new Matchmaker(kur, { acceptMs: 10_000, botFillMs: 30_000, minHumans: 2, tickMs: 60_000 }, () => 0);
  const facts = vi.fn(async (t: string) => (t === 'yok' ? null : { id: `hesap-${t}`, registered: true }));
  const oyuncu = () => {
    const msgs: MMServerMsg[] = [];
    const c = { send: (m: MMServerMsg) => void msgs.push(m) };
    const gate = new QueueGate({ login: false, tekYer, facts, alive: () => true, run: (m, guest, acct) => mm.handle(c, m, guest, acct), send: c.send });
    const ara = (acc?: string, ek: Partial<Extract<MMClientMsg, { t: 'queue' }>> = {}) => gate.receive({ t: 'queue', name: acc ?? 'x', ...(acc ? { acc } : {}), ...ek });
    return { c, msgs, ara, de: (t: 'accept' | 'leaveQueue') => gate.receive({ t }), durdu: () => msgs.some((m) => m.t === 'matchFailed' && !m.requeued && m.message === SIRA_BASKA_YER) };
  };
  return { mm, kur, kurulan, facts, oyuncu };
}

describe('Maç Ara sırasında hesap başına tek yer', () => {
  it('ikinci arama birinciyi bitirir, başka masada ya da türde olsa da; öbür oyuncular etkilenmez', async () => {
    const d = dunya();
    const [bir, iki, uc, diger] = [d.oyuncu(), d.oyuncu(), d.oyuncu(), d.oyuncu()];
    await diger.ara('b');
    await bir.ara('a');
    await iki.ara('a', { pref: 'full' });
    expect([bir.durdu(), iki.durdu()]).toEqual([true, false]);
    await uc.ara('a');
    expect([iki.durdu(), uc.durdu(), diger.durdu()]).toEqual([true, false, false]);
    expect(d.mm.queue.map((e) => e.client)).toEqual([diger.c, uc.c]);
    // duran yerin geç gelen çıkışı yeni aramayı bozmaz
    await bir.de('leaveQueue');
    d.mm.disconnect(iki.c);
    expect(d.mm.queue).toHaveLength(2);
    d.mm.dispose();
  });

  it('aynı hesap dört yerden girse maç kurulmaz; ayrı hesaplarla kurulur ve hesap kimliği odaya, oyuncuya gitmez', async () => {
    const d = dunya();
    const ayni = [0, 1, 2, 3].map(() => d.oyuncu());
    for (const o of ayni) await o.ara('a');
    expect(d.mm.pending).toHaveLength(0);
    const uc = ['b', 'c', 'd'].map((x) => ({ x, o: d.oyuncu() }));
    for (const { x, o } of uc) await o.ara(x);
    expect(d.mm.pending).toHaveLength(1);
    const hepsi = [ayni[3], ...uc.map((y) => y.o)];
    for (const o of hepsi) await o.de('accept');
    await vi.waitFor(() => expect(hepsi.every((o) => o.msgs.some((m) => m.t === 'matchReady'))).toBe(true));
    expect(d.kurulan).toHaveLength(1);
    expect(JSON.stringify([d.kurulan, hepsi.map((o) => o.msgs)])).not.toContain('hesap-');
    d.mm.dispose();
  });

  it('"maç bulundu" sorusundayken başka yerden arama: soru düşer, öbürleri sıraya döner', async () => {
    const d = dunya();
    const o = ['a', 'b', 'c', 'd'].map((x) => ({ x, o: d.oyuncu() }));
    for (const { x, o: y } of o) await y.ara(x);
    expect(d.mm.pending).toHaveLength(1);
    const yeni = d.oyuncu();
    await yeni.ara('a', { pref: 'full' });
    expect(d.mm.pending).toHaveLength(0);
    expect(o[0].o.durdu()).toBe(true);
    expect(o.slice(1).every(({ o: y }) => y.msgs.some((m) => m.t === 'matchFailed' && m.requeued))).toBe(true);
    expect(d.mm.queue).toHaveLength(4);
    d.mm.dispose();
  });

  it('kurulmakta olan maça dokunulmaz', async () => {
    const d = dunya();
    let ac = () => {};
    d.kur.mockImplementationOnce(() => new Promise((r) => (ac = () => r({ code: 'ABCD', tickets: ['1', '2', '3', '4'] }))));
    const o = ['a', 'b', 'c', 'd'].map((x) => ({ x, o: d.oyuncu() }));
    for (const { x, o: y } of o) await y.ara(x);
    for (const { o: y } of o) await y.de('accept');
    await d.oyuncu().ara('a');
    ac();
    await vi.waitFor(() => expect(o.every(({ o: y }) => y.msgs.some((m) => m.t === 'matchReady'))).toBe(true));
    expect(o[0].o.durdu()).toBe(false);
    d.mm.dispose();
  });

  it('hesabı okunamayan ya da anahtar göndermeyen oyuncu yine sıraya girer', async () => {
    const d = dunya();
    await d.oyuncu().ara('yok');
    await d.oyuncu().ara();
    d.facts.mockRejectedValueOnce(new Error('ulaşılamadı'));
    await d.oyuncu().ara('a');
    expect(d.mm.queue).toHaveLength(3);
    d.mm.dispose();
  });

  it('ayar kapalıyken eskisi gibi: hesap okunmaz, iki arama birlikte durur', async () => {
    const d = dunya(false);
    const [bir, iki] = [d.oyuncu(), d.oyuncu()];
    await bir.ara('a');
    await iki.ara('a');
    expect(d.facts).not.toHaveBeenCalled();
    expect(d.mm.queue).toHaveLength(2);
    expect(bir.durdu()).toBe(false);
    d.mm.dispose();
  });
});
