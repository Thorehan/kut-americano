import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const d = { status: 'off', login: null as string | null, moved: false, dropped: false, sync: 'synced', tester: false, shown: ['google'], linked: [] as string[] };
vi.mock('../src/account', () => ({
  authStatus: () => d.status,
  loginName: () => d.login,
  movedAway: () => d.moved,
  sessionDropped: () => d.dropped,
  shortAccountId: () => 'K-TEST',
  syncState: () => d.sync,
}));
vi.mock('../src/layout', () => ({ UI: { goldHex: 'sari', greenHex: 'yesil', muted: 'soluk', cream: 'krem', red: 1 } }));
vi.mock('../src/profile', () => ({ profile: () => ({ tester: d.tester }) }));
vi.mock('../src/update', () => ({ VERSION_LABEL: 'v0' }));
vi.mock('../src/ui/saglayici', () => ({ linkedProviders: () => d.linked, shownProviders: () => d.shown, providerName: (p: string) => (p === 'google' ? 'Google' : 'Apple') }));

import { type SettingsHooks, TELIF, aboutRows, accountDoor, accountRows, helpRows, listHeights } from '../src/ui/settingsPlan';

const cagri: string[] = [];
const k = new Proxy({}, { get: (_, ad: string) => () => void cagri.push(ad) }) as SettingsHooks;
const hesap = () => accountRows(k, () => void cagri.push('hesabim'));
const adlar = (r: { title: string }[]) => r.map((x) => x.title);
const satir = (t: string) => hesap().find((r) => r.title === t)!;

beforeEach(() => {
  Object.assign(d, { status: 'off', login: null, moved: false, dropped: false, sync: 'synced', tester: false, shown: ['google'], linked: [] });
  cagri.length = 0;
});

describe('Ayarlar: hiçbir satır kaybolmaz', () => {
  it('Hesap: koruma açık, kapalı ve bağlı', () => {
    expect(adlar(hesap())).toEqual(['Bulut yedeği', 'İlerlemeni koru', 'Hediye kodu', 'Arkadaş gizliliği', 'Hesabı sil']);
    d.linked = ['google'];
    expect(adlar(hesap())[1]).toBe('İlerlemen korunuyor');
    d.linked = [];
    d.shown = [];
    expect(adlar(hesap())).toEqual(['Bulut yedeği', 'Hediye kodu', 'Arkadaş gizliliği', 'Hesabı sil']);
  });

  it('Hesabım satırı: tam girişte var, parolasız hesabın oturumu kapanınca yok', () => {
    for (const status of ['guest', 'registered']) {
      d.status = status;
      expect(adlar(hesap())).toEqual(['Hesabım', 'Bulut yedeği', 'Hediye kodu', 'Arkadaş gizliliği', 'Hesabı sil']);
    }
    expect(satir('Hesabım').sub).toBe('Bağlı hesabın, oyun adın, çıkış');
    expect(satir('Hesabı sil').sub).not.toContain('parolan');
    d.login = 'ali';
    expect(satir('Hesabım').sub).toBe('Giriş adı, e-posta, parola, çıkış');
    expect(satir('Hesabı sil').sub).toContain('parolan istenir');
    d.status = 'signedOut';
    expect(adlar(hesap())[0]).toBe('Hesabım');
    d.login = null;
    expect(adlar(hesap())[0]).toBe('Bulut yedeği');
  });

  it('Yardım ve Hakkında; test araçları yalnız test oyuncusuna', () => {
    expect(adlar(helpRows(k, () => {}))).toEqual(['Nasıl Oynanır', 'Öğretici', 'Deneyim', 'İpuçlarını yeniden göster']);
    expect(adlar(aboutRows(k))).toEqual(['Sürüm']);
    d.tester = true;
    expect(adlar(aboutRows(k))).toEqual(['Sürüm', 'Test araçları']);
    const ac = vi.fn();
    const satirlar = aboutRows(k, null, ac);
    expect(adlar(satirlar)).toEqual(['Sürüm', 'Gizlilik metni', 'Test araçları']);
    satirlar[1].run!();
    expect(ac).toHaveBeenCalledOnce();
  });

  it('telif satırı yalnız oyunun adını taşır, Hakkında listesine satır eklemez', () => {
    expect(TELIF).toBe('© 2026 Küt: Kural Okey · Tüm hakları saklıdır');
    expect(adlar(aboutRows(k))).not.toContain(TELIF);
    expect(readFileSync(new URL('../src/ui/settings.ts', import.meta.url), 'utf8')).toContain("page === 'hakkinda' ? TELIF_H : 0");
  });

  it('her satır kendi işini açar', () => {
    d.status = 'registered';
    d.tester = true;
    const basilan = [...hesap(), ...helpRows(k, () => void cagri.push('tipsAgain')), ...aboutRows(k)];
    for (const r of basilan) (r.run ?? (r.right?.kind === 'button' ? r.right.run : undefined))?.();
    expect(cagri).toEqual(['hesabim', 'giftCode', 'friendPrivacy', 'deleteAccount', 'howTo', 'tutorial', 'experience', 'tipsAgain', 'testTools']);
  });

  it('ilk ekranda altı aç/kapa kutusu', () => {
    const oku = (ad: string) => readFileSync(new URL(`../src/ui/${ad}.ts`, import.meta.url), 'utf8');
    // ortak tanımlar (oyun içi menü de kullanır) ve pencerenin listesi
    const ortak = oku('ayarSecenek');
    for (const [k, ad] of [['SES', 'Ses'], ['ANIMASYON', 'Animasyon'], ['IFADELER', 'İfadeler'], ['HEDIYELER', 'Hediyeler']]) expect(ortak).toMatch(new RegExp(`export const ${k}: Secenek = {\\s+name: '${ad}'`));
    const s = oku('settings');
    const liste = s.slice(s.indexOf('const tiles: Secenek[] = ['));
    expect(liste).toMatch(/^.*\[\s+SES,\s+ANIMASYON,\s+IFADELER,\s+\{ \.\.\.HEDIYELER, name: 'Masada\\nhediyeler' \},/);
    for (const ad of ["'Yakından\\nbakma'", '"Usta\'nın\\nipuçları"']) expect(liste).toContain(`name: ${ad}`);
    expect(oku('oyunMenu')).toContain('[SES, IFADELER, HEDIYELER, ANIMASYON]');
  });
});

describe('Hesap kutusu ve yedek satırı aynı hâli söyler', () => {
  it('yedek durunca ikisi de uyarır ve doğru yere götürür', () => {
    d.dropped = true;
    expect(accountDoor()).toMatchObject({ text: 'Yedek durdu', warn: true });
    expect(satir('Bulut yedeği').right).toMatchObject({ text: 'Durdu' });
    expect(adlar(hesap())).not.toContain('İlerlemeni koru');
    satir('Bulut yedeği').run!();
    d.moved = true;
    expect(accountDoor()).toMatchObject({ text: 'Yedek durdu', warn: true });
    satir('Bulut yedeği').run!();
    Object.assign(d, { moved: false, dropped: false, status: 'signedOut' });
    expect(accountDoor()).toMatchObject({ text: 'Giriş yap', warn: true });
    satir('Bulut yedeği').run!();
    expect(cagri).toEqual(['droppedInfo', 'signIn', 'signIn']);
  });

  it('yedek çalışırken uyarı yok', () => {
    expect(accountDoor()).toEqual({ text: 'Yedek açık ✓', color: 'yesil', warn: false });
    d.sync = 'offline';
    expect(accountDoor()).toMatchObject({ text: 'Bağlantı yok', warn: false });
    d.sync = 'pending';
    expect(accountDoor()).toMatchObject({ text: 'Yedekleniyor', warn: false });
  });
});

describe('liste boyu', () => {
  const topla = (a: number[]) => a.reduce((x, y) => x + y, 0);
  it('sığınca her satır rahat', () => expect(listHeights([42, 72, 100])).toEqual([88, 98, 126]));
  it('sığmayınca eşit sıkışır, içeriği kesmez', () => {
    const ic = [72, 100, 42, 72, 100];
    const hs = listHeights(ic, 470);
    expect(topla(hs)).toBeLessThanOrEqual(470);
    hs.forEach((h, i) => expect(h).toBeGreaterThanOrEqual(ic[i] + 8));
  });
});

describe('Ayarlar: mesaj formu ve gelen kutusu', () => {
  it('kapalıyken satırları yok', () => {
    expect(adlar(helpRows(k, () => {}))).not.toContain('Yapımcıya yaz');
    expect(adlar(aboutRows(k))).toEqual(['Sürüm']);
  });

  it('açıkken Yardım ve Hakkında listelerinin sonunda; sayı yalnız yeni iş varsa yazar', () => {
    const y = helpRows(k, () => {}, true);
    expect(adlar(y).at(-1)).toBe('Yapımcıya yaz');
    y.at(-1)!.run!();
    const kutu = (yeni: number | null) => aboutRows(k, { yeni, onYeni: () => {} }).at(-1)!;
    expect(kutu(3)).toMatchObject({ title: 'Gelen kutusu', right: { kind: 'status', text: '3 yeni' } });
    expect([kutu(0).right, kutu(null).right]).toEqual([undefined, undefined]);
    kutu(3).run!();
    expect(cagri).toEqual(['yapimciyaYaz', 'gelenKutusu']);
  });
});
