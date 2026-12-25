import { PASS, freeReward, type PassReward, type PassTheme } from '@kut/core';
import { THEMES } from './profile';
import { PASS_FACES } from './ui/yuzler';

/**
 * Küt Pass ek eşyaları: ücretsiz yolda bazı kademeler KP'nin yanında, set dışı kalıcı bir eşya da verir
 * (profil resmi ya da çerçeve); ücretli yolda bazı kademeler yalnız böyle bir eşya verir (profil resmi, çerçeve, taş arkası, masa). Hangi kademede hangisi olduğu çekirdekteki temadan gelir. Phaser yok.
 */
export interface PassEki {
  /** Hesaptaki eşya kimliği. */
  item: string;
  ad: string;
  /** Profil resminin saklanan değeri; öbürlerinde yok. */
  yuz?: string;
  /** Taş arkası ya da masa; profil resminde ve çerçevede yok. */
  tur?: 'back' | 'felt';
}

/** Kademenin ek eşyası; yoksa ya da bu sürüm eşyayı tanımıyorsa null (ekran o kademeyi yalnız KP gibi çizer). */
export function passEki(r: PassReward): PassEki | null {
  const item = r.kind === 'kp' ? r.ek?.item : r.kind === 'paid' && (r.tur === 'yuz' || r.tur === 'cerceve' || r.tur === 'arka' || r.tur === 'masa') ? r.item : undefined;
  if (!item) return null;
  const f = PASS_FACES.find((x) => x.item === item);
  if (f) return { item, ad: f.ad, yuz: f.deger };
  const t = THEMES.find((x) => x.id === item);
  if (r.kind === 'paid' && (r.tur === 'arka' || r.tur === 'masa')) return t?.kind === 'back' || t?.kind === 'felt' ? { item, ad: t.name, tur: t.kind } : null;
  return t?.kind === 'frame' ? { item, ad: t.name } : null;
}

/** Kapalı ay tanıtımında ücretsiz yolun içeriği: setin yanında ek eşyalar, ifadeler ve sözler (0 olan yazılmaz). */
export function passIcerik(theme: PassTheme, soz: number): string[] {
  const ek = Array.from({ length: PASS.tiers }, (_, i) => passEki(freeReward(theme, i + 1))).filter((e) => e !== null);
  const yuz = ek.filter((e) => e.yuz).length;
  const yaz = (l: [number, string][]) => l.filter(([n]) => n > 0).map(([n, s]) => `${n} ${s}`).join(' + ');
  const ust = yaz([[5, 'eşya'], [yuz, 'profil resmi'], [ek.length - yuz, 'çerçeve']]);
  const alt = yaz([[theme.emotes.length, 'ay ifadesi'], [soz, 'ay sözü']]);
  return ek.length ? [ust, alt] : [`${ust} + ${alt}`];
}
