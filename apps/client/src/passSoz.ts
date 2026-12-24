import { EMOTES, PASS, emoteText, freeReward, type PassReward, type PassTheme } from '@kut/core';

/**
 * Küt Pass ay sözleri: ücretsiz yolda bazı kademeler KP'nin yanında, masada gönderilebilen kısa bir söz verir.
 * Hangi kademede hangi söz olduğu çekirdekteki temadan gelir. Phaser yok (testler kullanır).
 */

/** Kademenin sözü; yoksa ya da bu sürüm sözü tanımıyorsa null (ekran o kademeyi yalnız KP gibi çizer). */
export function passSozu(r: PassReward): { id: string; text: string } | null {
  if (r.kind !== 'kp') return null;
  const id = (r as { soz?: { emote?: unknown } }).soz?.emote;
  if (typeof id !== 'string') return null;
  const text = emoteText(id);
  return text ? { id, text } : null;
}

/** Temanın ücretsiz yolundaki söz sayısı. */
export const passSozSayisi = (theme: PassTheme): number => Array.from({ length: PASS.tiers }, (_, i) => freeReward(theme, i + 1)).filter((r) => passSozu(r)).length;

/** Tepsideki sözler: herkesinkiler ve oyuncunun Pass'te kazandıkları (eşya "emote-<kimlik>"). */
export const oyuncununSozleri = (owned: readonly string[], list = EMOTES) => list.filter((e) => e.kind === 'say' && (!e.pass || owned.includes(`emote-${e.id}`)));

/** Söz sütunu: üç satırı aşmasın diye 18'den çok söz yedi sütuna dizilir (dördüncü satır durum yazısına iner). */
export const sozSutunu = (n: number): number => Math.max(6, Math.ceil(n / 3));

/** Sözü en dengeli yerinden iki satıra böler; tek sözcük aynen kalır. */
export function ikiSatir(s: string): string {
  const w = s.split(' ');
  if (w.length < 2) return s;
  let iyi = s;
  let boy = Infinity;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' ');
    const b = w.slice(i).join(' ');
    const n = Math.max(a.length, b.length);
    if (n < boy) [iyi, boy] = [`${a}\n${b}`, n];
  }
  return iyi;
}
