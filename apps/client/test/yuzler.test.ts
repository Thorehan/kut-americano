import { describe, expect, it } from 'vitest';
import { type Client, PASS_YUZLERI, PROFIL_RESIMLERI, Room, type ServerMsg, cleanAvatar, cleanPublicCard, isPassYuzu } from '@kut/core';
import { FACES, FACE_ROWS, PASS_FACES, faceIndex, isOldFace, newFace, secilebilirYuzler } from '../src/ui/yuzler';

// K13 profil resimleri: saklanan değer, eski 16 resmin karşılığı, sunucu ve eski sürüm uyumu.

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
} as Storage;
const P = await import('../src/profile');

/** Yayındaki eski liste (main 1929c03): sıra ve değerler değişmez. */
const OLD = ['🦊', '🐺', '🦁', '🐯', '🐻', '🐼', '🐸', '🦉', '🐙', '🦄', '🐢', '🐝', '😎', '🤠', '👑', '🎩'];

describe('profil resimleri (K13)', () => {
  it('8 karakterin her birinin çizimi var; değerler benzersiz', () => {
    expect(new Set(FACES).size).toBe(8);
    expect(FACE_ROWS).toHaveLength(8 + PASS_FACES.length);
    for (const f of FACES) expect(FACE_ROWS[faceIndex(f)!].length).toBeGreaterThan(5);
  });

  it('eski 16 resmin hepsi bir karaktere çizilir, hepsi yeni değere geçer', () => {
    for (const o of OLD) {
      expect(isOldFace(o)).toBe(true);
      expect(FACES).toContain(newFace(o));
      expect(faceIndex(o)).toBe(faceIndex(newFace(o)));
    }
    for (const f of FACES) expect([isOldFace(f), newFace(f)]).toEqual([false, f]);
  });

  it('Pass resimleri: çizimi var, değeri kısa ve kimseninkiyle çakışmaz; yalnız sahibi seçebilir', () => {
    expect(PASS_FACES.map((f) => f.ad)).toEqual(['Kar Bereli', 'Atkılı', 'Kestaneci', 'Kış Sultanı', 'Yağmurluklu', 'Çiçekçi', 'Bahçıvan']);
    PASS_FACES.forEach((f, i) => {
      expect(faceIndex(f.deger)).toBe(8 + i);
      expect(FACE_ROWS[8 + i].length).toBeGreaterThan(5);
      expect(f.deger.length).toBeLessThanOrEqual(8);
      expect([...FACES, ...OLD]).not.toContain(f.deger);
      expect([isOldFace(f.deger), newFace(f.deger)]).toEqual([false, f.deger]);
    });
    expect(secilebilirYuzler([])).toEqual([...FACES]);
    expect(secilebilirYuzler(['emote-soba', 'yuz-atkili'])).toEqual([...FACES, '👨‍🦰']);
  });

  it('bot yüzü, harf ve boş değer karakter sayılmaz (bugünkü çizimiyle kalır)', () => {
    for (const x of ['🤖', '👾', '🎲', '🎮', '🤝', 'A', '', 'toString', undefined]) expect([faceIndex(x), isOldFace(x)]).toEqual([null, false]);
  });

  it('yeni oyuncu sekizden biriyle başlar; kayıtlı eski resim kendiliğinden değişmez', () => {
    mem.clear();
    P.resetProfile();
    expect(FACES).toContain(P.profile().avatar);
    P.resetProfile();
    mem.clear();
    mem.set('kut-profile', JSON.stringify({ badgeVersion: 2, avatar: '🦉' }));
    expect(P.profile().avatar).toBe('🦉');
  });

  it('sunucunun listesi istemcininkiyle aynı; başka değer düşer', () => {
    expect([...PROFIL_RESIMLERI].sort()).toEqual([...FACES, ...OLD, ...PASS_FACES.map((f) => f.deger)].sort());
    expect(Object.fromEntries(PASS_FACES.map((f) => [f.item, f.deger]))).toEqual(PASS_YUZLERI);
    for (const f of PROFIL_RESIMLERI) expect(cleanAvatar(f)).toBe(f);
    for (const x of ['🤖', 'yazı', '👑👑', '', 7, null, undefined]) expect(cleanAvatar(x)).toBeUndefined();
    const kart = { name: 'Ada', level: 1, badges: 0, games: 0, wins: 0 };
    expect(cleanPublicCard({ ...kart, avatar: '🧕' })?.avatar).toBe('🧕');
    expect(cleanPublicCard({ ...kart, avatar: 'yazı' })).toEqual(kart);
  });

  it('sunucu yeni ve eski değerleri aynen iletir', () => {
    for (const f of PROFIL_RESIMLERI.filter((x) => !isPassYuzu(x))) {
      const msgs: ServerMsg[] = [];
      const c: Client = { send: (m) => void msgs.push(m), close: () => {} };
      const room = new Room('YUZL', 'solo', 'classic', { scale: 1, turnMs: 45_000, claimMs: 8_000, nextRoundMs: 6_000, roundHoldMs: 3_500, disconnectGraceMs: 4_000, restoreGraceMs: 20_000 });
      room.join(c, 'Ali', { avatar: f, color: 1 });
      expect(JSON.stringify(msgs)).toContain(`"avatar":${JSON.stringify(f)}`);
      room.dispose();
    }
  });
});
