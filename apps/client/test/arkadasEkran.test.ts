import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Arkadaşlar penceresi, menüdeki düğme ve masadaki sayı; ekran yok, çizim çağrıları yazılır.
 * `kapalı` örnekleri (__snapshots__) hazır mesajlardan önceki kodla üretildi: özellik kapalıyken pencere aynı kalmalı.
 */
type Dugme = { yazi: string; bas: () => void; acik: boolean; kap: Oge | null };
interface Oge {
  ad: string;
  x: number;
  width: number;
  active: boolean;
  dinle: Map<string, () => void>;
  cocuk: Oge[];
  [k: string]: unknown;
}

const h = vi.hoisted(() => ({ gunluk: [] as string[], dugmeler: [] as unknown[], ogeler: [] as unknown[], uyari: [] as string[], sikayet: false }));

const yazdir = (a: unknown): unknown => (typeof a === 'function' ? 'fn' : a && typeof a === 'object' && 'ad' in a ? `<${(a as Oge).ad}>` : a);
function oge(ad: string, arg: unknown[] = []): Oge {
  h.gunluk.push(`${ad} ${JSON.stringify(arg.map(yazdir))}`);
  const o = { ad, x: Number(arg[0]) || 0, y: Number(arg[1]) || 0, width: 0, depth: 0, active: true, cocuk: [] as Oge[], dinle: new Map<string, () => void>() } as unknown as Oge;
  const p: Oge = new Proxy(o, {
    get(t, k: string) {
      if (k in t || typeof k === 'symbol') return t[k];
      return (...a: unknown[]) => {
        if (k === 'on' || k === 'once') t.dinle.set(String(a[0]), a[1] as () => void);
        else if (k !== 'getData') h.gunluk.push(`  ${ad}.${k} ${JSON.stringify(a.flat().map(yazdir))}`);
        if (k === 'add') for (const c of a.flat() as Oge[]) (t.cocuk as Oge[]).push(c), (c.kap = p);
        if (k === 'setDepth') t.depth = a[0];
        if (k === 'removeAll' || k === 'destroy') {
          const sil = (q: Oge) => (q.cocuk.forEach(sil), (q.active = false));
          (t.cocuk as Oge[]).forEach(sil);
          t.cocuk = [];
          if (k === 'destroy') (t.active = false), t.dinle.get('destroy')?.();
        }
        if (k === 'setText') (t.metin = a[0]), (t.width = String(a[0]).split('\n').reduce((n, s) => Math.max(n, s.length * 9), 0));
        if (k === 'getData') return a[0] === 'width' ? 80 : undefined;
        return p;
      };
    },
  });
  h.ogeler.push(p);
  return p;
}
const uret = new Proxy({} as Record<string, (...a: unknown[]) => Oge>, {
  get: (_t, tur: string) => (...a: unknown[]) => {
    const o = oge(tur, a);
    if (tur === 'text') (o.metin = a[2]), (o.width = String(a[2]).length * 9);
    if (tur === 'container') for (const c of (a[2] as Oge[]) ?? []) o.cocuk.push(c), (c.kap = o);
    return o;
  },
});
const sahne = () => {
  const kapan: (() => void)[] = [];
  return { add: uret, make: { graphics: () => oge('make') }, input: { on: () => {}, off: () => {} }, time: { now: 0, delayedCall: () => {} }, tweens: { add: () => {}, killTweensOf: () => {} }, events: { once: (_: string, f: () => void) => kapan.push(f) }, kapan: () => kapan.forEach((f) => f()) };
};

vi.mock('phaser', () => ({ default: { Math: { Clamp: (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)) } } }));
vi.mock('../src/ui/Button', () => ({
  Button: function (_s: unknown, x: number, y: number, w: number, hh: number, yazi: string, bas: () => void, renk: number, boy?: number) {
    const o = oge('dugme', [x, y, w, hh, yazi, renk, boy]);
    o.setEnabled = (v: boolean) => ((o.acik = v), h.gunluk.push(`  acik ${v}`), o);
    Object.assign(o, { yazi, bas, acik: true });
    h.dugmeler.push(o);
    return o;
  },
}));
vi.mock('../src/ui/text', () => {
  const kon = (t: Oge, s: string) => (t as unknown as { setText: (s: string) => Oge }).setText(s);
  return {
    txt: (s: { add: typeof uret }, ...a: unknown[]) => s.add.text(...a),
    fitText: kon,
    fitName: kon,
    header: (_s: unknown, ...a: unknown[]) => oge('baslik', a),
    panel: (_g: unknown, ...a: unknown[]) => void h.gunluk.push(`panel ${JSON.stringify(a)}`),
    popIn: () => {},
    popOut: (_s: unknown, c: { destroy: () => void }, f?: () => void) => (c.destroy(), f?.()),
  };
});
vi.mock('../src/ui/hud', () => ({ avatar: (_s: unknown, _g: unknown, ...a: unknown[]) => oge('yuz', a) }));
vi.mock('../src/ui/icons', () => ({ icon: (n: string) => n }));
vi.mock('../src/ui/ownerMark', () => ({ ownerPill: (_s: unknown, ...a: unknown[]) => oge('muhur', a), ownerSeal: (_s: unknown, ...a: unknown[]) => oge('muhur', a) }));
vi.mock('../src/ui/ciftOkeyRozet', () => ({ ciftOkeySeal: (_s: unknown, ...a: unknown[]) => oge('rozet', a) }));
vi.mock('../src/ui/notice', () => ({ noticeMs: () => 0, showNotice: (_s: unknown, _k: string, m: string) => void h.uyari.push(m) }));
vi.mock('../src/ui/anlatici', () => ({ ustaIpucu: () => {} }));
vi.mock('../src/ui/htmlPrompt', () => ({ promptText: (o: { iptal: (f: () => void) => void }) => new Promise((r) => o.iptal(() => (h.gunluk.push('AD KUTUSU KAPANDI'), r(null)))), shareLink: async () => 'failed' }));
vi.mock('../src/ui/sikayet', () => ({ sikayetAcik: async () => h.sikayet, sikayetPenceresi: () => void h.gunluk.push('SIKAYET') }));
vi.mock('../src/ui/internetsiz', () => ({ NET_GRI: 1, NET_SOLUK: 0.6 }));
vi.mock('../src/net/online', () => ({ isOffline: () => false }));
vi.mock('../src/net/destek', () => ({ yeniAnahtar: () => `anahtar${++n.anahtar}`, bildirRef: async () => ({ ok: true }) }));
vi.mock('../src/profile', () => ({ KP: 'KP', profile: () => ({ name: 'Ali' }) }));

const n = vi.hoisted(() => ({
  anahtar: 0,
  mesaj: null as null | { kapali: boolean; list: { ref: string; m: string; at: number; ben?: true }[]; yeni: Record<string, number> },
  okundu: [] as string[],
  gonderilen: [] as string[][],
  yanit: null as null | ((r: object) => void),
  duyur: new Set<() => void>(),
}));
vi.mock('../src/net/hazirmesaj', () => ({
  hazirMesajlar: () => n.mesaj,
  hazirYeni: (r: string) => n.mesaj?.yeni[r] ?? 0,
  hazirOkundu: async (r: string) => {
    if (!n.mesaj?.yeni[r]) return;
    n.okundu.push(r);
    delete n.mesaj.yeni[r];
    n.duyur.forEach((f) => f());
  },
  hazirGonder: (...a: string[]) => (n.gonderilen.push(a), new Promise((r) => (n.yanit = r))),
  hazirAyar: async (k: boolean) => ((n.mesaj!.kapali = k), { ok: true }),
  onHazir: (f: () => void) => (n.duyur.add(f), () => n.duyur.delete(f)),
}));
vi.mock('../src/net/friends', () => {
  const kart = (name: string, level: number) => ({ name, level, badges: 9, games: 120, wins: 41 });
  const rows = [
    { ref: 'r1', card: kart('Ayşe 07', 12), since: 1, state: 'on', prev: 'Ayşe' },
    { ref: 'r2', card: kart('Kerem', 8), since: 1, state: 'room', owner: true },
    { ref: 'r3', card: null, since: 1, state: 'game' },
    { ref: 'r4', card: kart('Murat Usta', 21), since: 1, state: 'off' },
    { ref: 'r5', card: kart('Zeynep', 3), since: 1, state: 'off' },
  ];
  const tamam = async () => ({ ok: true });
  return {
    friendRows: () => rows,
    socialView: () => ({ code: 'ABCD2345', friends: rows, incoming: [{ ref: 'q1', at: 1, card: kart('Deniz', 4) }], outgoing: [{ ref: 'q2', at: 1, card: null }], hidden: false, noInvites: true, limits: { requestsPerDay: 20 } }),
    friendsAvailable: () => true,
    onFriends: () => () => {},
    refreshFriends: tamam,
    blockPlayer: tamam,
    inviteFriend: tamam,
    removeFriend: tamam,
    renewCode: tamam,
    respond: tamam,
    sendRequest: tamam,
    setFriendSettings: tamam,
    withdraw: tamam,
  };
});

const bekle = () => new Promise((r) => setTimeout(r));
const canli = () => (h.dugmeler as (Oge & Dugme)[]).filter((d) => d.active);
/** Ekrandaki yazılar (silinenler hariç). */
const yazilar = () => (h.ogeler as Oge[]).filter((o) => o.active && o.ad === 'text');
const dugme = (yazi: string) => canli().filter((d) => d.yazi === yazi).at(-1);
const metin = (o: Oge) => String(o.metin).replace('\n', ' ');
const goruyor = (t: string) => yazilar().some((o) => metin(o) === t);
/** Yazısı düğmenin içine ayrı konan hazır mesaj düğmesi. */
const mesajDugmesi = (t: string) => canli().find((d) => d.cocuk.some((c) => c.ad === 'text' && metin(c) === t));
const ac = async (o: object = { mode: 'menu' }) => {
  const { openFriends } = await import('../src/ui/friends');
  const s = sahne();
  const w = openFriends(s as never, o as never);
  await bekle();
  return { s, w };
};

beforeEach(() => {
  vi.stubGlobal('location', { origin: 'https://ornek', pathname: '/' });
  vi.spyOn(Date, 'now').mockReturnValue(3 * 3600_000);
  Object.assign(h, { gunluk: [], dugmeler: [], ogeler: [], uyari: [], sikayet: false });
  Object.assign(n, { anahtar: 0, mesaj: null, okundu: [], gonderilen: [], yanit: null });
  n.duyur.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const ODA = { mode: 'room', room: { code: 'AAAA', mode: 'solo', length: 'full', n: 2 } };
const HALLER: [string, object][] = [
  ['liste', { mode: 'menu' }],
  ['istekler', { mode: 'menu', tab: 'requests' }],
  ['ekle', { mode: 'menu', tab: 'add' }],
  ['oda listesi', ODA],
  ['odadan ekle', { ...ODA, tab: 'add' }],
];

describe('hazır mesajlar kapalı', () => {
  it.each(HALLER)('pencere önceki koddakiyle birebir aynı çizilir: %s', async (_ad, o) => {
    await ac(o);
    expect(h.gunluk.join('\n')).toMatchSnapshot();
  });
});

describe('hazır mesajlar açık', () => {
  const mesajlar = () => ({
    kapali: false,
    list: [
      { ref: 'r1', m: 'selam', at: 10 },
      { ref: 'r2', m: 'aksam', at: 20 },
      { ref: 'r1', m: 'tamam', at: 30, ben: true },
    ],
    yeni: { r2: 1 } as Record<string, number>,
  });
  const satir = (i: number) => (h.ogeler as Oge[]).filter((o) => o.active && o.ad === 'zone' && o.x === 94)[i];
  const dokun = (z: Oge) => (z.dinle.get('pointerdown')!(), z.dinle.get('pointerup')!());

  it('oda kipinde pencere değişmez', async () => {
    await ac(ODA);
    const once = h.gunluk.join('\n');
    h.gunluk = [];
    n.mesaj = mesajlar();
    await ac(ODA);
    expect(h.gunluk.join('\n')).toBe(once);
    expect(n.okundu).toEqual([]);
  });

  it('okunmamış mesajın kişisiyle açılır ve yalnız o konuşma okundu sayılır; satıra dokununca kişi değişir', async () => {
    n.mesaj = mesajlar();
    n.mesaj.yeni.r1 = 2;
    n.mesaj.list.push({ ref: 'r2', m: 'mac', at: 40 });
    await ac();
    expect(n.okundu).toEqual(['r2']);
    expect(mesajDugmesi('Birazdan geliyorum')).toBeTruthy();
    expect(goruyor('Sen: Tamam')).toBe(true);
    dokun(satir(0));
    expect(n.okundu).toEqual(['r2', 'r1']);
    expect(yazilar().filter((o) => metin(o) === 'Ayşe 07')).toHaveLength(2); // solda ve başlıkta
    dokun(satir(3));
    expect(goruyor('Henüz mesaj yok')).toBe(true);
  });

  it('parmak başka yerde basıldıysa satıra ve ada dokunulmuş sayılmaz', async () => {
    n.mesaj = mesajlar();
    await ac();
    satir(3).dinle.get('pointerup')!();
    expect(goruyor('Henüz mesaj yok')).toBe(false);
  });

  it('dokunulan mesaj seçili arkadaşa bir kez gider; gidene kadar düğmeler kapalı', async () => {
    n.mesaj = mesajlar();
    await ac();
    const d = mesajDugmesi('Tamam')!;
    d.bas();
    d.bas();
    expect(n.gonderilen).toEqual([['r2', 'tamam', 'anahtar1']]);
    expect(goruyor('Gidiyor')).toBe(true);
    expect(mesajDugmesi('Birazdan geliyorum')!.acik).toBe(false);
    n.yanit!({ ok: true });
    await bekle();
    expect(goruyor('Gidiyor')).toBe(false);
    // hemen ardından gelen ikinci dokunuş sayılmaz, biraz sonraki sayılır ve yeni anahtarla gider
    mesajDugmesi('Tamam')!.bas();
    expect(n.gonderilen).toHaveLength(1);
    vi.mocked(Date.now).mockReturnValue(4 * 3600_000);
    mesajDugmesi('Tamam')!.bas();
    expect(n.gonderilen[1]).toEqual(['r2', 'tamam', 'anahtar2']);
  });

  it('gitmezse nedeni yazılır; aynı mesaj aynı anahtarla yeniden gider', async () => {
    n.mesaj = mesajlar();
    await ac();
    mesajDugmesi('Tamam')!.bas();
    n.yanit!({ ok: false, message: 'Arkadaşın şu an mesaj almıyor.' });
    await bekle();
    expect(h.uyari).toEqual(['Arkadaşın şu an mesaj almıyor.']);
    vi.mocked(Date.now).mockReturnValue(4 * 3600_000);
    mesajDugmesi('Tamam')!.bas();
    expect(n.gonderilen.map((g) => g[2])).toEqual(['anahtar1', 'anahtar1']);
  });

  it('"Tümü" on iki mesajı gösterir, Geri konuşmaya döner; mesajlar görünmezken gelen okundu sayılmaz', async () => {
    n.mesaj = mesajlar();
    await ac();
    dugme('Tümü')!.bas();
    const { HAZIR_MESAJLAR } = await import('@kut/core');
    for (const m of HAZIR_MESAJLAR) expect(mesajDugmesi(m.text), m.text).toBeTruthy();
    n.okundu = [];
    n.mesaj.yeni.r2 = 1;
    n.duyur.forEach((f) => f());
    expect(n.okundu).toEqual([]);
    dugme('Geri')!.bas();
    expect(n.okundu).toEqual(['r2']);
  });

  it('kişi penceresi: engelle ve arkadaşlıktan çıkar hep var, şikâyet yalnız açıksa', async () => {
    n.mesaj = mesajlar();
    await ac();
    dugme('⋯')!.bas();
    expect([!!dugme('Şikâyet et'), !!dugme('Engelle'), !!dugme('Arkadaşlıktan çıkar')]).toEqual([false, true, true]);
    dugme('Engelle')!.bas();
    expect(goruyor('Kerem engellensin mi? Arkadaşlıktan çıkar; senden haberi olmaz, istek ve çağrı gönderemez.')).toBe(true);
    h.sikayet = true;
    await ac();
    dugme('⋯')!.bas();
    dugme('Şikâyet et')!.bas();
    expect(h.gunluk).toContain('SIKAYET');
  });

  it('Ekle sekmesinde dördüncü ayar: "Mesaj al"', async () => {
    n.mesaj = mesajlar();
    await ac({ mode: 'menu', tab: 'add' });
    for (const t of ['Çevrimiçi görün: Açık', 'Adla istek al: Açık', 'Çağrı al: Kapalı']) expect(dugme(t), t).toBeTruthy();
    dugme('Mesaj al: Açık')!.bas();
    await bekle();
    expect(n.mesaj.kapali).toBe(true);
    expect(dugme('Mesaj al: Kapalı')).toBeTruthy();
  });

  it('pencere kapanınca dinleme biter', async () => {
    n.mesaj = mesajlar();
    const { w } = await ac();
    expect(n.duyur.size).toBe(1);
    w.close();
    expect(n.duyur.size).toBe(0);
  });
});

describe('Android geri tuşu', () => {
  const kur = async (o: object = { mode: 'menu' }) => {
    const onClose = vi.fn();
    return { ...(await ac({ ...o, onClose })), onClose };
  };

  it.each([['menü', { mode: 'menu' }], ['oda', ODA]])('pencere kapanır, sonraki basış pencereye takılmaz: %s', async (_ad, o) => {
    const { w, onClose } = await kur(o);
    expect(w.geri()).toBe(true);
    expect([w.c.active, onClose.mock.calls.length]).toEqual([false, 1]);
    expect(w.geri()).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('önce "⋯" menüsü, sonra pencere', async () => {
    const { w } = await kur();
    dugme('⋯')!.bas();
    expect(dugme('Engelle')).toBeTruthy();
    expect(w.geri()).toBe(true);
    expect([!!dugme('Engelle'), w.c.active]).toEqual([false, true]);
    w.geri();
    expect(w.c.active).toBe(false);
  });

  it('önce onay penceresi (eylem yapılmaz), sonra pencere', async () => {
    const engel = vi.spyOn(await import('../src/net/friends'), 'blockPlayer');
    const { w } = await kur();
    dugme('⋯')!.bas();
    dugme('Engelle')!.bas();
    expect(dugme('Vazgeç')).toBeTruthy();
    w.geri();
    expect([!!dugme('Vazgeç'), w.c.active, engel.mock.calls.length]).toEqual([false, true, 0]);
    w.geri();
    expect(w.c.active).toBe(false);
  });

  it('önce ad yazma kutusu, sonra pencere', async () => {
    const { w } = await kur({ mode: 'menu', tab: 'add' });
    const alan = (h.ogeler as Oge[]).find((o) => o.active && o.ad === 'zone' && o.dinle.has('pointerup'))!;
    alan.dinle.get('pointerup')!();
    expect(w.geri()).toBe(true);
    expect(h.gunluk).toContain('AD KUTUSU KAPANDI');
    expect(w.c.active).toBe(true);
    await bekle();
    w.geri();
    expect(w.c.active).toBe(false);
  });

  it('"Tümü" açıksa önce konuşmaya döner', async () => {
    n.mesaj = { kapali: false, list: [], yeni: {} };
    const { w } = await kur();
    dugme('Tümü')!.bas();
    expect(dugme('Geri')).toBeTruthy();
    w.geri();
    expect([!!dugme('Geri'), !!dugme('Tümü'), w.c.active]).toEqual([false, true, true]);
    w.geri();
    expect(w.c.active).toBe(false);
  });
});

describe('menüdeki düğme ve masadaki sayı', () => {
  const kur = async () => {
    const { masaMesajSayisi, mesajlarDugmesi } = await import('../src/ui/mesajDugme');
    const s = sahne();
    const ac2 = vi.fn();
    const boya = mesajlarDugmesi(s as never, 146, 604, ac2);
    masaMesajSayisi(s as never, 1245, 16, 81);
    return { s, ac2, boya };
  };
  const duyur = () => n.duyur.forEach((f) => f());

  it('özellik kapalıyken hiçbir şey çizilmez', async () => {
    const { boya } = await kur();
    boya(true);
    duyur();
    expect(h.gunluk).toEqual([]);
  });

  it('konuşma varken düğme çıkar; sayı artar, dokuzdan sonra "+9", okununca iki yerde de kalkar', async () => {
    const { s, ac2 } = await kur();
    n.mesaj = { kapali: false, list: [{ ref: 'r1', m: 'selam', at: 1 }], yeni: { r1: 3 } };
    duyur();
    expect(yazilar().map((o) => o.metin)).toEqual(['Mesajlar', '3', '3']);
    canli()[0].bas();
    expect(ac2).toHaveBeenCalledTimes(1);
    n.mesaj.yeni.r1 = 12;
    duyur();
    expect(yazilar().map((o) => o.metin)).toEqual(['Mesajlar', '+9', '+9']);
    n.mesaj.yeni = {};
    duyur();
    expect(yazilar().map((o) => o.metin)).toEqual(['Mesajlar']);
    s.kapan();
    expect(n.duyur.size).toBe(0);
  });

  it('arkadaşlığı biten kişinin mesajı ne düğme ne sayı çıkarır', async () => {
    await kur();
    n.mesaj = { kapali: false, list: [{ ref: 'eski', m: 'selam', at: 1 }], yeni: { eski: 2 } };
    duyur();
    expect(h.gunluk).toEqual([]);
  });
});
