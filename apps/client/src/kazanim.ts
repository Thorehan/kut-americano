import { PASS } from '@kut/core';
import { type Profile, levelOf, xpForLevel } from './profile';
import { taskDef } from './progress';

/**
 * Oyun sonu penceresindeki kazanım sayaçları: seviye · Küt Pass · bu oyunda ilerleyen görev.
 * Yalnız gösterim; ödülleri ve puanı değiştirmez (çizim: ui/kazanimCiz.ts).
 */
export interface Sayac {
  tur: 'seviye' | 'pass' | 'gorev';
  sol: string;
  sag: string;
  /** Çubuğun oyundan önceki ve sonraki doluluğu (0–1). */
  once: number;
  sonra: number;
}

/** Görevlerin (günlük ve haftalık) ilerlemesi: kimlik → sayı. */
export type GorevIzi = Record<string, number>;

export function gorevIzi(p: Pick<Profile, 'tasks'>): GorevIzi {
  const iz: GorevIzi = {};
  for (const t of [...p.tasks.daily, ...p.tasks.weekly]) iz[t.id] = t.progress;
  return iz;
}

/** Seviye atlanan oyunda çubuk dolu biter ("Seviye 13!"). */
export function seviyeSayaci(xpOnce: number, xp: number): Sayac | null {
  if (xp <= 0) return null;
  const n = levelOf(xpOnce);
  const son = levelOf(xpOnce + xp);
  const oran = (x: number) => (x - xpForLevel(n)) / (xpForLevel(n + 1) - xpForLevel(n));
  return { tur: 'seviye', sol: son > n ? `Seviye ${son}!` : `Seviye ${n}`, sag: `+${xp} XP`, once: oran(xpOnce), sonra: son > n ? 1 : oran(xpOnce + xp) };
}

/** `toplam`: oyundan sonraki pass puanı; bilinmiyorsa null (çubuk boş kalır). */
export function passSayaci(toplam: number | null, puan: number): Sayac | null {
  if (puan <= 0) return null;
  const sag = `+${puan}`;
  if (toplam === null) return { tur: 'pass', sol: 'Küt Pass', sag, once: 0, sonra: 0 };
  const son = PASS.tiers * PASS.step;
  const t = Math.min(son, toplam);
  const ilk = Math.max(0, Math.min(son, toplam - puan));
  const kademe = Math.floor(t / PASS.step);
  const onceki = Math.floor(ilk / PASS.step);
  const atladi = kademe > onceki;
  const oran = (x: number) => (x - onceki * PASS.step) / PASS.step;
  if (onceki >= PASS.tiers) return { tur: 'pass', sol: `Küt Pass · kademe ${PASS.tiers}`, sag, once: 1, sonra: 1 };
  return { tur: 'pass', sol: `Küt Pass · kademe ${kademe}${atladi ? '!' : ''}`, sag, once: oran(ilk), sonra: atladi ? 1 : oran(t) };
}

/** Bu oyunda ilerleyen görevlerden biri: önce tamamlanan, yoksa bitmeye en yakın olan (eşitlikte günlük). */
export function gorevSayaci(p: Pick<Profile, 'tasks'>, basta: GorevIzi): Sayac | null {
  let en: Sayac | null = null;
  for (const t of [...p.tasks.daily, ...p.tasks.weekly]) {
    const d = taskDef(t.id);
    const once = basta[t.id] ?? 0;
    if (!d || t.claimed || t.progress <= once) continue;
    const sonra = Math.min(1, t.progress / d.target);
    if (en && en.sonra >= sonra) continue;
    en = { tur: 'gorev', sol: d.text, sag: sonra >= 1 ? 'Tamam ✓' : `${t.progress} / ${d.target}`, once: once / d.target, sonra };
  }
  return en;
}
